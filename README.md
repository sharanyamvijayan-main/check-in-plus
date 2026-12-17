# Check-in+

An AI-assisted patient check-in prototype. ARTD 401 capstone by Sharanya Vijayan.

- **Case study:** https://sharanyamvijayan-main.github.io/check-in-plus/
- **Demo:** https://sharanyamvijayan-main.github.io/check-in-plus/demo/

This is a design prototype. The patient, clinic and medical record are fictional. By default the assistant's responses are simulated, and nothing you enter leaves your browser. Please don't enter real health information.

## How it works

The first screen offers two equal choices. Whichever you pick takes the whole screen.

- **With the Check-in assistant:** a conversation. It asks what's changed since your last visit. You answer in your own words, by talking, typing or tapping. One answer can fill many fields. The assistant asks short follow-up questions only about what's unclear or missing. It shows your record as cards that you confirm, change, or hand to staff ("This isn't right. Staff can fix it."). You finish with a summary of what changed since your last visit.
- **Traditional form:** the same questions on a form, section by section, with no AI.

Someone helping the patient can answer for them. The assistant notes who said what, and only the patient can agree to the consent documents.

## Effort, measured

These numbers come from clicking through the demo with the fictional patient (Shruthi Jainav). Taps include pressing Enter to save. A spoken answer counts as one tap on the microphone.

| Path | Taps | Typed characters | Spoken answers |
|---|---|---|---|
| Form, nothing changed | 32 (30 with tap-to-choose questions) | 32 (14) | 0 |
| Assistant, tapping only, nothing changed | 26 | 0 | 0 |
| Assistant, Shruthi's changes, by voice | 33 | 0 | 3 |
| Form, Shruthi's changes | 67 (63 with tap-to-choose questions) | 241 (193) | 0 |

Measured 2026-12-16. The numbers in brackets are a fairer comparison. They assume the form's yes/no questions are one tap each, as they would be on a good form; in this prototype some need typing.

Both versions ask for each consent document on its own: open it, then agree (2 taps each, 8 in all). That is the same in both, so it doesn't change the difference between them. Some of the saving comes from design rather than AI: record cards, and skipping questions that are already answered. The AI's part is turning one spoken answer into many fields, and asking a follow-up question when something is unclear.

## Live AI demo (optional)

The demo is fully simulated unless you set this up. With it, every reply except a button's exact words is sent to Claude (Anthropic's API). Claude can pick the answer the patient meant, fill in fields, or ask one follow-up question, and it says whether it is confident.

- **Confident:** the patient sees "Does this match what you meant?" and nothing is saved until they confirm.
- **Not confident, or no response:** the patient's exact words can be saved with the question for staff to go over. Record values are never replaced.
- A button's exact words ("Yes, I'm still allergic") never leave the browser. If the live AI doesn't respond, the simulated reading is used and the check sheet says so.
- The check sheet says who read each answer: the live AI or the simulated assistant.
- **Questions about a consent document:** Claude answers only from that document's summary. If the summary doesn't cover the question, it says so and the patient gets the staff options. If the live AI doesn't respond, the simulated answer is shown and says so.

**Use the fictional patient only.** When live AI is on, what you type or say is sent to Anthropic's API.

1. Deploy this repository to [Vercel](https://vercel.com). `api/intake.js` becomes a serverless function at `/api/intake`.
2. In the Vercel project settings, add these environment variables:
   - `ANTHROPIC_API_KEY`: an API key from the [Claude Console](https://console.anthropic.com).
   - `ALLOWED_ORIGIN`: the site allowed to call it, for example `https://sharanyamvijayan-main.github.io`.
3. In `demo/js/config.js`, set `liveUrl` to the function's address, for example `https://your-project.vercel.app/api/intake`.
4. In the demo, open **Accessibility > Voice and audio** and turn on **Live AI (demo)**. It's off by default. While it's on, the chat shows "Live AI demo · sends text to Anthropic's API · use the fictional patient only".

The function uses the `claude-opus-5-5` model. Each request costs a small amount on your Anthropic account. Never commit the API key to this repository.
