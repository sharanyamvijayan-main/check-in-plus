# Check-in+ design direction: "The amended chart"

Written 2026-12-15 using the `frontend-design` skill. The brief from Sharanya: restrained, editorial and focused on the product.

## Brief

- **Subject:** the check-in tablet at Riverbend Family Medicine, used by a returning patient before an annual visit.
- **Audience:** adults who may be older, have a tremor, or have low vision. Many will have someone helping them.
- **Primary job:** confirm what the clinic already has, record what changed since the last visit, with as little tapping and typing as possible.

## Where the visual choices come from

The source material is the medical record itself. When a clinician corrects a paper chart, they never erase the old entry. They draw a single line through it and write the new entry beside it, so the history stays readable. Check-in+ does the same work: it shows what was on file and what changed. That practice is the one bold idea in the design. Everything else stays quiet.

## Tokens

### Color (one accent)

| Name | Hex | Role |
|---|---|---|
| Paper | `#FFFFFF` | Page and every surface. No tinted panels. |
| Ink | `#16222E` | Questions, values and body text |
| Graphite | `#55636F` | Labels, captions, struck-through old values |
| Rule | `#D3DAE0` | 1px dividers between record rows |
| Riverbend blue | `#0A5C8F` | Primary buttons, links, the current step, focus ring |
| Wash | `#F2F5F7` | Only the composer bar, so the input area reads as the place you act |

Status colors (staff will fix, doesn't match) stay functional. They're used as text with an icon, never as tinted boxes.

### Type

- **Atkinson Hyperlegible Next** for the interface: labels, values, buttons, body text. The Braille Institute designed it for readers with low vision, which matches this audience.
- **Source Serif 4** only for the question on each screen, the assistant's one sentence. It's the single editorial voice.
- **Scale** (Tailwind steps): 14 caption, 16 label, 18 body (28 line height), 20 value, 24 screen title, 30 question (36). Serif lines get the extra line height.
- Sentence case everywhere. No all caps labels. No word accented inside a heading.

### Layout

One left-aligned column, 720px max (about 70 characters at 18px). The question leads each screen. The record reads like a chart: label on the left, value on the right, a rule between rows, no box around it.

```
Riverbend Family Medicine                   Use the form  Ask staff  Emergency? Call 911  [Accessibility]
Annual visit on Thu, Dec 17 at 9:30 AM
  (1) Start — (2) What's changed — (3) Your record — (4) A few questions — (5) Consents — (6) Review
──────────────────────────────────────────────────────────────────────────────────────────────
  < Back   Forward >

  Assistant (AI)
  Added: reason for visit, 2 symptoms, 3 medicine changes, new emergency contact.

  What is Molene's last name?                                <- serif, 30px

  From your last visit on Jun 3
  ─────────────────────────────────────────────────────────
  Emergency contact      Molene, last name needed               you said
                         Sam Jainav (spouse)                    <- struck through
  ─────────────────────────────────────────────────────────
  Relationship           Daughter                               you said
                         Spouse
  ─────────────────────────────────────────────────────────
┌────────────────────────────── wash ───────────────────────────────┐
│ [ Enter her last name ]   [ Confirm with staff later ]            │
│ [ Speak ]  [ Type a message ...................... ]  [ Send ]     │
└───────────────────────────────────────────────────────────────────┘
```

### Principles

1. **The amendment is the signature.** A changed value shows the old one beneath it, struck through with a single line. That's true in the record cards and in "What changed since June".
2. **Structure carries information, not decoration.** Numbered steps stay because check-in really is a sequence. Eyebrow labels above questions go, because the question already says what it's about.
3. **One accent, one serif line.** Blue means "you can act here". The serif means "the assistant is asking".
4. **Big targets stay.** Buttons stay 56px tall and the 200% text setting still works. Accessibility is not traded for restraint.
5. **AI is labelled in words, not ornaments.** "Assistant (AI)" in plain text. No sparkle icon, no pill.

## Review against the brief

First draft, and what I changed:

- **Background.** I first reached for a warm off-white "paper" background with a serif for every heading. That's the generic editorial look (cream, serif display, hairlines). I changed it to pure white with the serif on the question only.
- **"Changed" color.** I considered an ochre color for changed values. I cut it: a second accent adds decoration without new information, and the strike-through already shows the change.
- **Labels.** I considered small capitals for the record labels. I cut them: all caps labels are a template tell and harder to read for low vision.
- **Corners.** Hairline rows with zero corner radius tip into the broadsheet cliché. Buttons and inputs keep an 8px radius so controls read as controls. Only the record rows are flat.

What is removed from the current build:

- the sparkle icon;
- the "AI" pill;
- "You said", "Simulated assistant" and "Proposed" pills;
- the eyebrow labels;
- the boxed assistant card;
- the green and yellow tinted boxes;
- the check icons in the choose cards;
- middle dot meta strings.
