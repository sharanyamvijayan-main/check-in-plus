# Check-in+ · AI disclosure traceability

How the redesigned **Welcome and privacy** screen (prototype step `welcome.start`, gallery states `f01` and `f01b`) traces to real healthcare disclosures and human–AI interaction research.

Sources were read on 2026-12-13. Quotes are copied exactly. Anything I couldn't open and read is marked as not verified.

---

## 1. Source audit

| # | Source | What was read | Status |
|---|---|---|---|
| S1 | **Hoag**, *Consent to Use of AI Scribe*, Form #8168, 01/24/25. [PDF](https://www.hoag.org/hoag-assets/8168-Consent-to-Use-of-AI-Scribe-012425-1.pdf) | Full form (1 page) | Verified |
| S1b | **Hoag**, *AI Transparency*. [Page](https://www.hoag.org/hoag-ai-transparency/) | Full page | Verified |
| S2 | **Orchid Health**, *New Patient Welcome Packet – Adult*, v26.6. [PDF](https://orchidhealth.org/learn/_ADULT%20English%20NP%20Packet%2026.6.pdf), linked from the [Oakridge clinic page](https://orchidhealth.org/oakridge.html) | All 12 pages | Verified, but see the note on page 15 below |
| S2b | **Orchid Health**, *Patient Consent Form for AI Scribe Recording*, AI v.25.2. [PDF](https://orchidhealth.org/learn/English%20AI%20Scribe%20Consent%20(3_2026).pdf), on the same clinic page | Full form (1 page) | Verified |
| S3 | **UChicago Medicine**, *AI in the exam room: 5 things to know about UChicago Medicine's new note-taking tool*, Jan 2, 2025. [Page](https://www.uchicagomedicine.org/forefront/patient-care-articles/2025/january/ai-ambient-clinical-documentation-what-to-know) | Full page | Verified |
| S4 | **UCLA Health**, *Using AI to Improve Patient Care* ([page](https://www.uclahealth.org/health-ai/using-ai-improve-patient-care)) and *Automating Patient Communication with AI*, Jan 28, 2024 ([page](https://it.uclahealth.org/automating-patient-communication-with-ai)) | Both pages in full | Verified, but **no chatbot disclosure wording found** (see gaps) |
| S5 | **Phreesia**, *Our Commitment to Privacy* ([page](https://www.phreesia.com/our-commitment-to-privacy/)) and *Platform Privacy Policy*, effective May 12, 2026 ([page](https://www.phreesia.com/privacy-policy/)) | Both pages in full | Verified |
| S6 | **Amershi, S. et al.** (2019). *Guidelines for Human-AI Interaction.* CHI 2019, Glasgow. Microsoft Research. https://doi.org/10.1145/3290605.3300233 | Paper, Table 1 (G1–G18) | Verified |
| S7 | **HHS Office for Civil Rights**, *Model Notices of Privacy Practices*. [Page](https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/model-notices-privacy-practices/index.html) and [layered-notice FAQ](https://www.hhs.gov/hipaa/for-professionals/faq/334/are-covered-entities-permitted-to-give-individuals-a-layered-notice/index.html) | hhs.gov blocked automated reading (HTTP 403). Only hhs.gov search listings were seen. | **Partly verified.** Open these pages yourself before citing. |

**Notes on the sources**

- **Orchid "page 15."** The current adult packet (v26.6) is 12 pages and contains nothing about AI. Its AI wording is in a separate one-page *AI Scribe Consent* form (S2b), listed on the same clinic page. Your page-15 reference may come from an older or combined version of the packet. Check which copy you cited.
- **UCLA.** Neither page has patient-facing chatbot disclosure wording. What they show is human review of AI-drafted messages. If you have a specific UCLA chatbot disclosure, send me the link and I'll add it.
- **HHS.** From the hhs.gov search listings: the provider model notice is titled "Your Information. Your Rights. Our Responsibilities." It is offered in a layered version, with a summary on the first page and the full content after. HHS's FAQ asks "Are covered entities permitted to give individuals a 'layered' notice?" I couldn't read the full pages, so confirm these before quoting them.

---

## 2. Traceability matrix

**Status key:**
- **Built:** works in the prototype.
- **Simulated:** behaves as designed, with scripted responses.
- **Proposed:** a real clinic would have to set it up and check it.

| ID | Disclosure requirement | Supporting evidence (exact quotes) | Interface element | Status |
|---|---|---|---|---|
| **D1** | **Identity:** it's AI, not a person | S1b: "Hoag provides notice when generative AI is used in patient‑facing digital experiences." S6 G1: "Make clear what the system can do." | Assistant's first line: "Hi, I'm Riverbend's check-in assistant. I'm an AI tool, not a person." Layer 1 row **What it is**. "Simulated assistant" badge in the assistant header. | Built |
| **D2** | **Purpose** | S1 has its own section, "Purpose of AI Scribe." S2b: "uses artificial intelligence and associated workflows to generate documentation…" | Layer 1 **What it is**: "An AI assistant that helps you fill in this check-in form." | Built |
| **D3** | **Capabilities:** natural language, filling several fields, remembering context, fewer physical actions | S6 G1: "Help the user understand what the AI system is capable of doing." S6 G12: "Remember recent interactions." S6 G4: "Show contextually relevant information." S1b lists patient intake and symptom collection among Hoag's AI uses (paraphrased from a list). | Layer 1 **What it does**. **How it helps** example: one spoken answer fills Emergency contact, Relationship, and Their phone. The "With the assistant" choice description. | Simulated (scripted understanding) |
| **D4** | **Limitations:** it can be wrong, gives no medical advice, makes no decisions | S6 G2: "Help the user understand how often the AI system may make mistakes." S3: "it does not make decisions about your care." S1b: "AI systems do not independently diagnose medical conditions or determine treatment." | Layer 1 **What it can't do**: "It can get things wrong, so you check every answer. It doesn't give medical advice or make decisions about your care." | Built |
| **D5** | **Human review** | S3: "Doctors thoroughly review, edit and approve each note before it is saved to your medical record." S2b: "All documentation is reviewed, corrected, and approved by your clinician." S4: "The doctors then review the messages and edit them as necessary." | "You check every answer" (Layer 1). Every field shows a status. Review and submit step. "Nurse will review" and "Front desk will check" flags. | Built |
| **D6** | **Data access:** what the assistant sees | S7: "Your Information. Your Rights. Our Responsibilities." (title only, partly verified). S6 G11: "Make clear why the system did what it did." | Layer 1 **What it uses**. Layer 2 **What the assistant sees**. Source labels on each field: "On your record", "You said", "Matches card". | Built (sample record) |
| **D7** | **Privacy practices,** stated honestly | S7: layered notice, summary first (partly verified). S5 runs a separate *Platform Privacy Policy* that "does not cover any HIPAA-regulated PHI that we hold on behalf of covered entities." | Layer 2: **Where your answers go** (nothing leaves the browser), **If you use voice** (the browser's speech service), **In a real clinic**, tagged "Proposed · not in effect". | Built (prototype facts) and Proposed (clinic policy) |
| **D8** | **Patient control and correction** | S6 G9: "Make it easy to edit, refine, or recover when the AI system is wrong." S6 G17: "Provide global controls." | Layer 1 **Your control**. Pencil edits on fields. Back and Forward. A clickable section list. Accessibility settings. | Built |
| **D9** | **Voluntary,** and care is the same either way | S1: "Your participation is completely voluntary. Your consent and participation may be withdrawn at any time without affecting the quality of your care." S2b: "This consent is voluntary, and your care will not be conditioned on providing consent." S3: "If you decline, your visit will proceed just as before, with no change in your care." S5: "If patients don't sign the HIPAA authorization, it has no impact on their visit." | Layer 1 **Your choice**: "The assistant is optional… Your visit is the same either way." | Built |
| **D10** | **Switch or withdraw at any time** | S2b: "I understand that I may revoke my consent to the recording of future visits at any time." S5: "Patients can revoke their authorization at any time." S6 G8: "Support efficient dismissal." | "Switch to manual check-in" on every screen. Manual mode has "Turn the assistant on." Question hint: "you can switch at any time." | Built |
| **D11** | **No preselection, no pressure** | S2b gives consent and opt-out as two parallel checkboxes ("I hereby do not consent… and choose to opt-out"). S5: "There are no negative repercussions, ever." | Neutral question: "How would you like to check in today?" Two choices of **equal size and style**, nothing selected by default, no "recommended" label. The old design showed "Yes, start check-in" as the filled primary button. | Built |
| **D12** | **Separate from treatment consent and the Notice of Privacy Practices** | S2: the packet's Consent Form (CF v26.6) covers "Consent for Treatment" and the "Notice of Privacy Practices" acknowledgement. The AI consent is a separate form (S2b). S1 is also a standalone form (#8168). | Layer 2 **What this choice is not**: "Choosing the assistant is not consent to treatment, and it doesn't replace Riverbend's Notice of Privacy Practices." Link to the notice. Treatment consent and the notice acknowledgement stay in section 11. | Built |
| **D13** | **Human help and emergencies** | S1b: "Patients may request human support or in‑person care when appropriate." S1b: "For emergencies, call 911 or go to the nearest emergency department." | "Ask staff for help" and "Emergency? Call 911" on every screen. "Ask staff a question." Layer 2 **Questions**. | Simulated (staff alert) |
| **D14** | **Simulated vs real; made-up data** | S6 G1 and G2 (accurate expectations). Project requirement. | "Prototype" strip: "The assistant is simulated, and Jordan Lee is a made-up patient." "Simulated assistant" badge. "Proposed integration · not connected" on the handoff. | Built |
| **D15** | **Layered disclosure** | S7: layered notice with a summary first and full content after (partly verified). | Layer 1 is always visible (6 plain-language rows plus an example). Layer 2, **Privacy details**, opens on request through a button with `aria-expanded`. "What can the assistant do?" moves focus to Layer 1 and opens Layer 2. | Built |

---

## 3. Claims deliberately **not** made

Some of the sources make these claims about their own systems. Check-in+ hasn't built or verified any of them, so the interface doesn't say them.

| Claim | Where it appears | What Check-in+ says instead |
|---|---|---|
| HIPAA compliance | S1 ("adheres strictly to all State and Federal laws, including HIPAA guidelines"), S1b | Nothing about HIPAA. **In a real clinic** says compliance would have to be set up and checked. |
| Security guarantees | S1 ("your protected health information is secure and protected") | Nothing. Security is listed as something the clinic would set up and check before launch. |
| Audio deletion and retention | S1 ("The recording will be destroyed after the note is finalized"), S3 ("never kept for more than one week") | Voice goes through the browser's own speech service, and "this prototype only receives the text." Nothing about deletion. |
| Data never sold | S5 ("Phreesia does not sell patient data.") | Removed from the old welcome screen ("Your information is never sold"), because no policy backs it. |
| Not used for AI training | S1b | Not stated. |
| Live health record integration | — | "No clinic or health record system is connected." The handoff is labeled "Proposed integration · not connected." |

The review screen hint used to say "This conversation stays private and is not added to your record." That's a retention claim, so it now says "You can still change any answer before you submit."

---

## 4. Open items

- **Copy to review:** everything in `demo/data/flow.js` → `WELCOME` and the `welcome.start` step is marked **NEW**.
- **Figma:** frame F-01 on page 181:2 still shows the old welcome screen.
- **Sources to check:** confirm the Orchid page-15 citation, add the UCLA chatbot source if you have one, and open the HHS pages yourself to confirm them.
