/* Check-in+ · optional live AI for the prototype (Vercel serverless function)
 *
 * The demo works without this. Deploy it only to show a real model filling in the form.
 * It reads ANTHROPIC_API_KEY from the environment; the key never reaches the browser.
 * ALLOWED_ORIGIN (comma-separated) limits which sites may call it.
 *
 * Request  { question, text, answers: [{ i, label }], fields: [{ fid, label, value }], history: [{ role, text }] }
 * Response { updates: [{ fid, value }], answer: number | null, confidence: 'high' | 'low', clarify: string | null, intent }
 *
 * A question about a consent document (kind: 'docQuestion'):
 * Request  { kind: 'docQuestion', text, doc: { title, summary } }
 * Response { answer: string | null, needsStaff: boolean }
 * The model answers only from the document's summary; anything else goes to staff.
 *
 * The browser never saves a result directly: a confident one is shown to the patient to confirm,
 * a low-confidence one lets the patient save their exact words for staff.
 *
 * Fictional patient only. Not for real health information.
 */
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

const SYSTEM = `You help a patient check in for a clinic visit by turning what they say into form answers.
This is a design prototype with a fictional patient. Treat everything as fictional.

You receive the question the patient was asked, its answer options (if any), the form fields you may fill (id, label, current value), the recent conversation, and the patient's reply.

Rules:
- Fill a field only with what the patient actually said. Never guess, infer, or add detail they didn't give.
- Never assume a unit, dose, date, or surname. If one is needed and missing or unclear, leave the field and ask about it.
- Use plain, short values a nurse can read at a glance (for example "Propranolol 40 mg, twice a day").
- Only use field ids from the list you were given.
- If something important is missing or ambiguous, set "clarify" to ONE short, friendly question. Otherwise set it to null.
- Ask about one thing at a time. Don't use pronouns for the patient; use their name or "you".
- Never give medical advice or interpret symptoms. If the patient describes an emergency, set clarify to: "If this is an emergency, call 911 or tell the front desk now."
- answer: if the question has answer options and the reply clearly means one of them, even in different words, set "answer" to that option's "i". Read negation carefully: "I'm not allergic anymore" means no, "I still get hives" means yes. If the reply could mean more than one option, or none fits, set "answer" to null.
- Don't force a reply onto an option that only roughly fits. If the patient gave a specific answer that isn't one of the options (for example "about a year ago" when the options are "A few weeks ago" and "A few months ago"), set "answer" to null and put their answer, in their terms, in the matching field (for example "About a year ago").
- Keep the patient's own hedges in the value: if they said "I think" or "not sure", write it, for example "About a year ago (not sure)". Never make an answer sound more certain than they did.
- For consent questions, choose an option that gives agreement only if the patient clearly and explicitly agreed.
- confidence: "high" if you are confident you understood what the patient meant. "low" if the reply is unclear, contradicts itself, or you would be guessing. When it is "low", the app saves the patient's exact words for staff to go over with them instead of using your answer, so choose "low" rather than guess.
- intent: "confirm" if they said everything is correct, "change" if they gave new or different information, "unsure" if they're not sure, "other" otherwise.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['updates', 'answer', 'confidence', 'clarify', 'intent'],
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
    answer: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    confidence: { type: 'string', enum: ['high', 'low'] },
    clarify: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    intent: { type: 'string', enum: ['confirm', 'change', 'unsure', 'other'] },
  },
};

const EMPTY = { updates: [], answer: null, confidence: 'low', clarify: null, intent: 'other' };

/* Questions about a consent document: answer only from the summary the clinic wrote */
const DOC_SYSTEM = `A patient checking in for a clinic visit has a question about one document they're asked to agree to.
This is a design prototype with a fictional patient and sample documents.

You receive the document's title, a short summary of it written by the clinic, and the patient's question.

Rules:
- Answer only with what the summary says. Never add facts that aren't in it: no laws or regulations, no amounts or costs, no time limits, no rights or options it doesn't mention.
- If the summary doesn't answer the question, set "answer" to null and "needsStaff" to true. Don't guess.
- If the summary answers it only in part, give that part and set "needsStaff" to true.
- Keep the answer to one or two short, plain sentences. Speak to the patient as "you".
- Don't encourage or discourage agreeing. Don't give legal, financial or medical advice.
- If the patient describes an emergency, set "answer" to "If this is an emergency, call 911 or tell the front desk now." and "needsStaff" to true.`;

const DOC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['answer', 'needsStaff'],
  properties: {
    answer: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    needsStaff: { type: 'boolean' },
  },
};

async function docQuestion(body, res) {
  const text = str(body.text, 600).trim();
  const doc = body.doc || {};
  const title = str(doc.title, 120);
  const summary = str(doc.summary, 800);
  if (!text || !title || !summary) return res.status(400).json({ error: 'Missing question or document' });
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 1000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: DOC_SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: DOC_SYSTEM,
      messages: [{ role: 'user', content: `Document: ${title}\n\nSummary: ${summary}\n\nPatient's question: ${text}` }],
    });
    const none = { answer: null, needsStaff: true };
    if (response.stop_reason === 'refusal') return res.status(200).json(none);
    const block = response.content.find((b) => b.type === 'text');
    if (!block) return res.status(200).json(none);
    const out = JSON.parse(block.text);
    return res.status(200).json({ answer: typeof out.answer === 'string' ? out.answer.slice(0, 600) : null, needsStaff: !!out.needsStaff || typeof out.answer !== 'string' });
  } catch (err) {
    console.error('docQuestion error', err && err.status, err && err.message);
    return res.status(502).json({ error: 'The live AI is unavailable.' });
  }
}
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
  if (body.kind === 'docQuestion') return docQuestion(body, res);
  const text = str(body.text, 1500).trim();
  if (!text) return res.status(400).json({ error: 'No text' });
  const fields = (Array.isArray(body.fields) ? body.fields : []).slice(0, 80)
    .map((f) => ({ fid: str(f && f.fid, 60), label: str(f && f.label, 80), value: f && f.value != null ? str(String(f.value), 200) : null }))
    .filter((f) => f.fid);
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .map((m) => `${m && m.role === 'user' ? 'Patient' : 'Assistant'}: ${str(m && m.text, 600)}`).join('\n');
  const allowed = new Set(fields.map((f) => f.fid));
  const answers = (Array.isArray(body.answers) ? body.answers : []).slice(0, 8)
    .map((a) => ({ i: Number.isInteger(a && a.i) ? a.i : -1, label: str(a && a.label, 120) }))
    .filter((a) => a.i >= 0 && a.label);

  const prompt = [
    `Question asked: ${str(body.question, 400)}`,
    answers.length ? `Answer options:\n${JSON.stringify(answers)}` : 'Answer options: none (set "answer" to null)',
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
    if (!answers.some((a) => a.i === out.answer)) out.answer = null;
    return res.status(200).json(out);
  } catch (err) {
    console.error('intake error', err && err.status, err && err.message);
    return res.status(502).json({ error: 'The live AI is unavailable.' });
  }
}
