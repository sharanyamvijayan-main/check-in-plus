/* Check-in+ · optional live AI for the prototype (Vercel serverless function)
 *
 * The demo works without this. Deploy it only to show a real model filling in the form.
 * It reads ANTHROPIC_API_KEY from the environment; the key never reaches the browser.
 * ALLOWED_ORIGIN (comma-separated) limits which sites may call it.
 *
 * Request  { question, text, fields: [{ fid, label, value }], history: [{ role, text }] }
 * Response { updates: [{ fid, value }], clarify: string | null, intent }
 *
 * Fictional patient only. Not for real health information.
 */
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

const SYSTEM = `You help a patient check in for a clinic visit by turning what they say into form answers.
This is a design prototype with a fictional patient. Treat everything as fictional.

You receive the question the patient was asked, the form fields you may fill (id, label, current value), the recent conversation, and the patient's reply.

Rules:
- Fill a field only with what the patient actually said. Never guess, infer, or add detail they didn't give.
- Never assume a unit, dose, date, or surname. If one is needed and missing or unclear, leave the field and ask about it.
- Use plain, short values a nurse can read at a glance (for example "Propranolol 40 mg, twice a day").
- Only use field ids from the list you were given.
- If something important is missing or ambiguous, set "clarify" to ONE short, friendly question. Otherwise set it to null.
- Ask about one thing at a time. Don't use pronouns for the patient; use their name or "you".
- Never give medical advice or interpret symptoms. If the patient describes an emergency, set clarify to: "If this is an emergency, call 911 or tell the front desk now."
- intent: "confirm" if they said everything is correct, "change" if they gave new or different information, "unsure" if they're not sure, "other" otherwise.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['updates', 'clarify', 'intent'],
  properties: {
    updates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['fid', 'value'],
        properties: { fid: { type: 'string' }, value: { type: 'string' } },
      },
    },
    clarify: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    intent: { type: 'string', enum: ['confirm', 'change', 'unsure', 'other'] },
  },
};

const EMPTY = { updates: [], clarify: null, intent: 'other' };
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');

function cors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.origin || '';
  if (allowed.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return allowed.includes(origin);
}

export default async function handler(req, res) {
  const okOrigin = cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!okOrigin) return res.status(403).json({ error: 'Origin not allowed' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const text = str(body.text, 1500).trim();
  if (!text) return res.status(400).json({ error: 'No text' });
  const fields = (Array.isArray(body.fields) ? body.fields : []).slice(0, 80)
    .map((f) => ({ fid: str(f && f.fid, 60), label: str(f && f.label, 80), value: f && f.value != null ? str(String(f.value), 200) : null }))
    .filter((f) => f.fid);
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .map((m) => `${m && m.role === 'user' ? 'Patient' : 'Assistant'}: ${str(m && m.text, 600)}`).join('\n');
  const allowed = new Set(fields.map((f) => f.fid));

  const prompt = [
    `Question asked: ${str(body.question, 400)}`,
    `Fields you may fill:\n${JSON.stringify(fields)}`,
    history ? `Recent conversation:\n${history}` : '',
    `Patient's reply: ${text}`,
  ].filter(Boolean).join('\n\n');

  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      // Short extraction task: low effort keeps replies quick
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      // If the model declines for policy reasons, the API retries on a fallback model in the same call
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    });

    if (response.stop_reason === 'refusal') return res.status(200).json(EMPTY);
    const block = response.content.find((b) => b.type === 'text');
    if (!block) return res.status(200).json(EMPTY);
    const out = JSON.parse(block.text);
    // Never trust ids the browser didn't offer
    out.updates = (out.updates || []).filter((u) => allowed.has(u.fid)).slice(0, 20);
    return res.status(200).json(out);
  } catch (err) {
    console.error('intake error', err && err.status, err && err.message);
    return res.status(502).json({ error: 'The live AI is unavailable.' });
  }
}
