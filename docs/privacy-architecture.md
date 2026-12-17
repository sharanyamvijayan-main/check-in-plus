# Check-in+ · Proposed privacy architecture

This document is part of the Check-in+ capstone. It sets out:
- the privacy commitment Check-in+ **proposes**;
- how temporary AI data would be kept separate from the medical intake a clinic keeps;
- what the public prototype **actually does today**;
- how feasible each safeguard is.

Nothing here describes a production system. The prototype uses made-up data only (patient "Shruthi Jainav", clinic "Riverbend Family Medicine").

---

## 1. The commitment (proposed)

> **Your medical information is never for sale.**
> Never sold · Never used for advertising · Never used to train AI models

This sits at the top of the welcome screen with a **"Proposed commitment"** label. A note under it says: "This prototype isn't run by a clinic, so it can't promise it yet."

The commitment would bind any clinic that deploys Check-in+ and any vendor it uses. It only becomes real through the contracts and controls in section 5.

## 2. Two kinds of data

| | **Confirmed intake** (kept by the clinic) | **Temporary AI session data** (deleted) |
|---|---|---|
| What | The answers the patient confirms and submits, plus items flagged for staff with their notes | The conversation, voice audio, speech-to-text transcripts, the assistant's working notes and extracted drafts, and undo history |
| Purpose | Care, billing, the health record | Only to fill in the form during this check-in |
| Who sees it | Clinic staff who need it for the visit | No one at the clinic. Staff never see the conversation. |
| Kept | Under the clinic's record policy and its Notice of Privacy Practices | Deleted once the check-in is submitted, or when it times out or is abandoned |
| Shown to the patient | The "What Riverbend receives" list on the review screen | The "What stays behind" box on the review screen, and "Temporary assistant data" after submitting |

## 3. Proposed data flow

```
Patient ──speech/typing──▶ [Speech-to-text]  ──text──▶ [Check-in session]  ──prompt──▶ [AI model]
                            temporary                    temporary,                    no retention,
                            delete after use             in memory only                no training
                                                               │
                                          patient confirms each answer
                                                               ▼
                                                     [Confirmed intake] ──submit──▶ [Clinic record system]
                                                                                    kept by the clinic

On submit / timeout / abandon:  session memory wiped · per-session key destroyed · vendors bound to delete
```

**Design rules:**
1. **Kept apart.** The conversation never goes into the intake record. Only confirmed field values and staff flags do.
2. **Shortest life.** Temporary data lives only in session memory. If it ever has to touch storage, it is encrypted with a key unique to that session. Destroying the key on submit makes the data unreadable even in backups. This technique is called crypto-shredding.
3. **Least data to the AI.** The model gets the current question, the relevant record fields and the patient's words. It doesn't get the whole chart.
4. **Visible provenance.** Every field shows where it came from: On your record, Matches card, or You said. After it's confirmed, a line says "Added by the assistant from what you said" or "Was: …".

## 4. Precedent: Hoag's AI scribe consent

Hoag's *Consent to Use of AI Scribe* (Form #8168, 01/24/25, [PDF](https://www.hoag.org/hoag-assets/8168-Consent-to-Use-of-AI-Scribe-012425-1.pdf)) is a real health system telling patients that recordings are temporary:

> "The AI scribe tool creates a temporary recording of the conversation to generate a draft note. Once finalized, the note will become part of your medical record. The recording will be destroyed after the note is finalized; no recording will be maintained by Hoag or used by anyone outside of Hoag."

It makes the same split Check-in+ proposes:

| Hoag | Check-in+ |
|---|---|
| Temporary recording | Temporary AI session data |
| "draft note" reviewed by the provider | Assistant-filled answers the patient confirms |
| Finalized note becomes part of the medical record | Confirmed intake goes to the clinic |
| Recording destroyed after the note is finalized | Session data deleted after submit |

UChicago Medicine also says that "Audio recordings made by the tool are used solely to produce the clinical notes before being deleted — often on the same day" ([page](https://www.uchicagomedicine.org/forefront/patient-care-articles/2025/january/ai-ambient-clinical-documentation-what-to-know), Jan 2, 2025).

**The important difference:** Hoag and UChicago make these statements as organizations that operate their systems and are accountable for them. Check-in+ is a student prototype with no operator, so it can only **propose** the same commitment. That's why every such statement in the interface carries a "Proposed" label.

## 5. What the prototype supports vs. what is proposed

| Safeguard | **Prototype today** (verified in the code) | **Proposed for a real clinic** |
|---|---|---|
| Synthetic data | Built. The whole record is fictional (`demo/data/scenario.js`), and a "Prototype" note asks people not to enter real health information. | — |
| No server and no storage | Built. No network requests, no localStorage, sessionStorage or IndexedDB. Closing or refreshing the page clears everything. | — |
| Clear the conversation on submit | Built. Submitting clears quotes, drafts and undo history from page memory. | Delete session data on every server and vendor. |
| Voice | The browser's own speech service does it (in Chrome, Google's). **The prototype can't control or delete this audio.** It only receives text. | A speech service under contract with the clinic that deletes audio after transcription, or speech recognition on the device. |
| Never sold, no ads, no training | Nothing is collected, so nothing can be sold. This isn't a policy, just the absence of data. | Contract terms plus the controls in section 6. |
| Restricted access | Not applicable, since there are no staff accounts. | Role-based access and audit logs. |
| Record integration | **Not connected.** It's labeled "Proposed integration · not connected." | FHIR write-back after the nurse reconciles. |
| HIPAA compliance, security certification | **Not claimed.** | Needs a clinic, contracts, a risk assessment and an audit. |

## 6. Technical feasibility

This is my design analysis, not a vendor claim. Each safeguard is rated for whether it can be built, and the right-hand column says what still can't be promised.

| Safeguard | How | Feasibility | What can't be guaranteed |
|---|---|---|---|
| **Restricted access** | Staff sign in. Access depends on role: front desk sees demographics and insurance, nurses see clinical sections. Conversation data is never sent to staff screens at all. Every view is logged. This follows HIPAA's "minimum necessary" principle. | **High.** These are standard controls in health record systems and web apps. | Misuse by authorized staff can only be detected through audit logs, not prevented. |
| **Deleting temporary data** | Keep session data in memory with an automatic expiry. If it is stored, use encryption with a per-session key and destroy the key on submit or timeout. Turn off logging of prompts and transcripts. Have vendors agree to delete data or keep none. | **High** for systems the clinic runs. **Medium** for third parties: it depends on contract terms and the vendor's settings. Some AI providers offer zero-data-retention arrangements to eligible customers, which must be confirmed contract by contract. | Deletion by a vendor can be agreed in a contract and audited, but the clinic can't check it directly. Backups need crypto-shredding. Browser speech services in the current prototype are out of reach. |
| **No secondary commercial use** (sale, ads, training) | Business associate agreements limit what vendors may do with the data. Phreesia, for example, says it acts as a "business associate" of providers. Contracts forbid training and any retention of data. No advertising or tracking code on the check-in device. No sponsored content. Analytics only as de-identified totals, or none. | **Medium-high.** The technical side, keeping trackers off and sending as little data as possible, is straightforward. The rest depends on contracts and governance. | No technology alone can enforce "never sold." It depends on contracts, audits and accountability. That's why the interface calls it a *proposed commitment*, not a guarantee. |
| **Patient-visible provenance** | Each field stores where it came from (record, card, assistant or patient) and its record value. The interface shows them. | **Built in the prototype.** | — |
| **One acknowledgment** | Choosing "Use the assistant" is the opt-in. "Continue without the assistant" is equally available. Treatment consent and the Notice of Privacy Practices stay separate, in section 11. | **Built in the prototype.** | Legal sufficiency for a given state or clinic needs review by the clinic's privacy officer. |

**For a clinic to verify before launch:**
- HIPAA rules on the sale of protected health information;
- state consumer-health-data laws;
- whether the "one acknowledgment" model meets local consent requirements.

These are listed for review. They are not claims in this project.
