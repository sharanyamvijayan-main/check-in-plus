# Check-in+ · every question and all the text

Written for: Sharanya, to review and edit the wording. Generated from the demo itself (`demo/data/flow.js`, `scenario.js`, `vocab.js`, `medications.js`, and the few lines written straight into `ui.js`), so it matches what the demo shows today.

**How to use it.** Edit the wording right here, or write your change next to it. Each item has an ID in grey (like `chat.open`) so I can find it in the code. Text in [square brackets] is filled in by the demo (a name, a number). Lines in *italics* are notes about when something shows; they are not on screen.

**Contents**
1. The fictional patient and visit
2. Start screen and privacy
3. Progress bar
4. The assistant conversation, step by step
5. The form: sections and fields
6. Pick lists (options you choose from)
7. Messages used across screens
8. Labels and status words
9. Documents and what the clinic receives
10. Accessibility settings
11. Text written directly in the screen code

## 1. The fictional patient and visit

- Clinic: Riverbend Family Medicine (short: Riverbend)
- Visit: Annual visit, Thu, Dec 17 at 9:30 AM, with Dr. Ana Ortiz. Last visit: Jun 3.
- Patient: Shruthi Jainav
- Patient scenario page (shown first, and from the "Patient scenario" link in the top bar): **Meet Shruthi Jainav**
  - Born Mar 14, 1967
  - For this demo, you’re Shruthi, checking in before her appointment.
  - Your appointment (sheet on the right): Annual visit with Dr. Ana Ortiz
  - Since your last visit on Jun 3:
    - Your hand tremors have been getting worse.
    - Your daughter, Molene Jainav, is now your emergency contact.
    - There are some updates to your medications.
  - What to do: Confirm what’s still right, change what’s different, or say you’re not sure.
  - No need to memorize this. Open Patient scenario at the top of any screen.
  - Button: Continue to check-in options
  - Fine print: This is a fictional patient scenario. Please don’t enter real medical information.
  - Reopened: title “Your patient scenario”, button “Back to check-in”

## 2. Start screen and privacy

### Choice screen `CHOOSE`
- *Title:* How would you like to check in today?
- *Intro:* Hi, Shruthi. Both ways cover the same questions, and you can switch at any time.
- *Assistant card:*
  - *Title:* Check-in assistant
  - *Tag:* AI
  - *Button:* Use the Check-in assistant
  - *Intro:* Guided, with fewer taps and less typing
  - `desc` Tap, speak, or type. You confirm every change.
- *Form card:*
  - *Title:* Traditional form
  - *Button:* Use the traditional form
  - *Intro:* The same check-in, section by section
  - `desc` Fill in each answer yourself, without AI.
- `agree`
  - *Title:* Before you use the assistant
  - *Intro:* Please read how the assistant works and handles your information. You only agree once.
  - `yes` I agree, use the assistant
  - `back` Go back
  - `fine` You can switch to the form at any time, even after you agree.

### Page after choosing the assistant (`onboard` = what shows first; the rest opens in pop-ups from “How the assistant works” and “Privacy details”) `WELCOME`
Shown only after tapping With the assistant, under the heading in `agree` above. Not shown before the choice.
- *Prototype notice:*
  - *Tag:* Prototype
  - *Text:* This is a prototype using fictional patient information. Please don’t enter real medical information.
- *Commitment:*
  - *Title:* Your medical information is never for sale.
  - *Bullet points:*
    - Never sold
    - Never used for advertising
    - Never used to train AI models
  - *Tag:* Proposed commitment
  - *Note:* Check-in+ proposes this as a rule for any clinic that uses it. This prototype isn’t run by a clinic, so it can’t promise it yet.
- `onboard`
  - `back` Back to choices
  - `kicker` Check-in assistant
  - `ai` AI
  - *Title:*
    - Check in using
    - your own words
  - *Intro:* Tell the assistant what’s changed since your last visit, and it drafts your check-in for you.
  - `yes` I agree, use the assistant
  - `form` Use the form instead
  - `fine` You can switch to the form at any time, even after you agree.
  - *Example:*
    - *Heading:* For example
    - `fills` Check-in assistant suggests
    - `confirm` You confirm each answer before it’s saved
    - `not` It’s an AI tool, not a doctor, nurse or staff member. It doesn’t give medical advice.
  - `uses`
    - *Heading:* What it looks at
    - *Text:* Your Riverbend record and what you tell it.
  - `control`
    - *Heading:* You stay in control
    - *Intro:* Nothing is sent until you’ve checked every answer.
    - *Text:* It can get things wrong, so change anything or ask staff.
  - `data`
    - *Heading:* Your information
    - `proposed` Proposed
    - *Text:* Never sold or used to train AI. Only the answers you submit are kept.
    - `actual` In this demo
    - `actualText` Made-up patient only. What you type stays on this device. If you speak, your browser’s speech service turns it into text. Live AI is off.
    - `actualLive` Live AI is on: what you type or say is sent to Anthropic, the company behind Claude, to suggest answers. Use the made-up patient only.
  - `howLabel` How the assistant works
- *Title:* About the check-in assistant
- *Main points:*
  - What it is · An AI assistant that helps you fill in this form. It is not a doctor, nurse, or staff member.
  - What it does · It understands answers in your own words, fills in several fields at once, and remembers what you’ve said.
  - What it can’t do · It may misunderstand an answer. You can review and correct proposed updates before submitting. It doesn’t give medical advice or make decisions about your care.
  - What it uses · Your Riverbend record from your last visit, and what you say or type here.
  - Your control · Every answer shows where it came from. Change anything, go back a step, or ask staff. Nothing is sent until you submit.
  - Your choice · The assistant is optional. You can check in without it, or switch at any time. Your visit is the same either way.
- *Data:*
  - *Title:* What’s kept and what’s deleted
  - *Tag:* Proposed
  - *Kept:*
    - *Heading:* Kept by Riverbend
    - *Text:* The answers you confirm and submit. They become part of your health record, like a paper form.
  - *Temporary:*
    - *Heading:* Temporary, then deleted
    - *Text:* This conversation, voice recordings, and the assistant’s working notes. Used only to fill in your form, then deleted once you submit.
- *Example:*
  - *Title:* How it helps
  - *Example answer:* My daughter, Molene Jainav, is my new emergency contact.
  - *Fields it fills:*
    - Emergency contact · Molene Jainav
    - Relationship · Daughter
    - Their phone · Not given yet. Staff will ask
  - *Caption:* One answer fills two fields and notes what’s still needed. Later questions build on it, so you don’t repeat yourself or tap into each box.
- *Details link (opens a pop-up):* Privacy details
- *Details:*
  - **What the assistant sees**
    - *Text:* Your clinic record from your last visit and what you share during check-in. In this prototype, the record is made up.
  - **Who sees your answers**
    - *Tag:* Proposed
    - *Text:* Only Riverbend staff who need them for your visit. Staff see your confirmed answers, not this conversation.
  - **If you use voice**
    - *Text:* Your browser turns speech into text with its own online speech service (in Chrome, Google’s). In a real clinic, that service would need a contract with Riverbend that requires deleting recordings after use. You can type or tap instead.
  - **What this prototype actually does**
    - *Text:* It runs only in your browser. Nothing is saved or sent to a server, except speech-to-text if you use voice, and what you type or say if Live AI is turned on in Accessibility settings (it then goes to Anthropic, the company behind Claude). Closing or refreshing the page clears everything. Submitting is simulated, and no health record system is connected.
  - **What this choice is not**
    - *Text:* Choosing the assistant is not consent to treatment, and it doesn’t replace Riverbend’s Notice of Privacy Practices. You’ll see both in section 11.
    - *Link:*
      - *Label:* Read the Notice of Privacy Practices
      - *Opens document:* privacy
  - **Questions**
    - *Text:* Ask staff at any time. For an emergency, call 911.

## 3. Step list (the assistant screen)

*The form sections in order, each with an icon. Finished ones are grayed above, the current one is open, later ones are grayed below.*

1. Getting started  ·  2. Personal information  ·  3. Contact  ·  4. Insurance  ·  5. Reason for visit  ·  6. Symptoms and screening  ·  7. Health history  ·  8. Allergies  ·  9. Medications  ·  10. Family and social history  ·  11. Consents and documents  ·  12. Review and submit

## 4. The assistant conversation, step by step

*In the order a patient goes through them. Steps marked “Only when needed” are skipped unless an earlier answer calls for them. “Choices” are the buttons in the answer area; “Links” are the smaller text links under them. “Sample answer” is the demo-only chip that stands in for speaking.*

### Getting started

#### 4.1 Welcome · `welcome.start`
*not shown on screen: the choice screen in section 2 replaces this wording*

- **Before the question:** Hi, I’m Riverbend’s check-in assistant. I’m an AI tool, not a person.
- **Question:** How would you like to check in today?
- **Hint:** Choosing the assistant means you agree to how it works. You only need to agree once.
- **Choices:**
  - Use the assistant — *I agree to how it works. I’ll answer in my own words and confirm what it fills in.*
  - Continue without the assistant — *I’ll fill in the form myself. Same questions, no AI.*
- **Links:**
  - What can the assistant do?
  - Ask staff a question

#### 4.2 Getting started · `chat.who`

- **Question:** Are you completing this check-in yourself or with someone’s help?
- **Hint:** If someone is helping you, I’ll note who answered. Only Shruthi can agree to consents.
- **Choices:**
  - I’m Shruthi
  - I’m helping someone
- **You could say (shown while speaking):** “It’s me, Shruthi.” · “I’m Molene. I’m helping my mom.”

#### 4.3 Getting started · `chat.helper`
*only if you pick the choice that leads here*

- **Question:** What is your name, and how are you related to Shruthi?
- **Hint:** Tap one, or tell me your name and how you know them.
- **Choices:**
  - Son or daughter
  - Spouse or partner
  - Caregiver
  - Other family or friend
- **You could say (shown while speaking):** “I’m Molene, Shruthi’s daughter.” · “I’m her daughter.”
- **Sample answer (demo):** “I’m Molene, Shruthi’s daughter.”

#### 4.4 What’s changed · `chat.open`
*text box shown: needs your own words*

- **Question:** What’s changed since your last visit on Jun 3, and what brings you in today?
  - *If someone is helping:* What’s changed for Shruthi since the last visit on Jun 3, and what brings them in today?
- **Hint:** Say it in your own words, all at once if you like. I’ll fill in the form and only ask about what isn’t clear.
- **Choices:**
  - Nothing’s changed. Just my checkup
- **Links:**
  - I’m not sure what’s changed
    - *Then the assistant says:* No problem. I’ll show you your record so you can check it.
- **You could say (shown while speaking):** “My hand tremors have been getting worse.” · “I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.” · “My daughter, Molene Jainav, is my new emergency contact.”
- **Sample answer (demo):** “My hand tremors have been getting worse. I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen. And my daughter, Molene Jainav, is my new emergency contact.”
  - *And:* Next, let’s go through your record. Each update is marked where it belongs.
  - *Record note:* On your record: 20 mg, twice a day. You said “40.”
  - *Record note:* On record: Sam Jainav (spouse). Staff will update your record after check-in.
  - *Record note:* You didn’t give Molene’s phone number. The front desk will ask for it.

### Personal information

#### 4.5 Personal information · `record.details`

- **Question:** Is your personal information still correct?
- **Hint:** If anything changed, tap Something changed or tell me. If something’s wrong, staff can fix it for you.
- **Choices:**
  - All correct
  - Something changed
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “Yes, that’s all still correct.” · “I’m not really sure.”

### Contact

#### 4.6 Emergency contact · `contact.ecLast`
*Only when needed · follow-up question*

- **Question:** You mentioned Molene as your new emergency contact. What’s her last name?
- **Hint:** I just need her last name before you review the change.
- **Choices:**
  - Enter her last name
  - Confirm with staff later
- **Notes that can appear on the record after an answer:**
  - Last name still needed. The front desk will ask.
- **You could say (shown while speaking):** “Her last name is Jainav.” · “Let staff confirm it later.”

#### 4.7 Contact · `contact.check`

- **Question:** Is your contact information still correct?
- **Hint:** If anything changed, tap Something changed or tell me.
- **Choices:**
  - All correct
  - Something changed
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):**
  - *Before the change is reported:* “My daughter, Molene Jainav, is my new emergency contact.” · “I’m not really sure.”
  - *Once it’s reported:* “Yes, that’s all right now. I don’t have Molene’s phone number with me.” · “I’m not really sure.”
- **Sample answer (demo):** “My daughter, Molene Jainav, is my new emergency contact.”
  - *Record note:* On record: Sam Jainav (spouse). Staff will update your record after check-in.
  - *Record note:* You didn’t give Molene’s phone number. The front desk will ask for it.
- **Sample answer (demo):** “Yes, that’s all right now. I don’t have Molene’s phone number with me.”

#### 4.8 Emergency contact · `contact.ecWho`
*only if you pick the choice that leads here · follow-up question · text box shown: needs your own words*

- **Question:** Who is your new emergency contact?
- **Hint:** Tell me their name, how they’re related to you, and their phone number.
- **Links:**
  - Keep my current contact
- **You could say (shown while speaking):** “My daughter, Molene Jainav, is my new emergency contact.” · “It’s my daughter, Molene Jainav.”
- **Sample answer (demo):** “My daughter, Molene Jainav, is my new emergency contact.”
  - *Record note:* On record: Sam Jainav (spouse). Staff will update your record after check-in.
  - *Record note:* You didn’t give Molene’s phone number. The front desk will ask for it.

### Insurance

#### 4.9 Insurance · `insurance.check`

- **Question:** Is your insurance information still correct?
- **Hint:** If you have a new insurance card, you can scan it.
- **Choices:**
  - All correct
  - Something changed
- **Links:**
  - Scan my new insurance card
  - I’m not sure
- **You could say (shown while speaking):** “Yes, it’s all still correct.” · “I’m not really sure.”

#### 4.10 Group number · `insurance.group`
*only if you pick the choice that leads here · follow-up question*

- **Before the question:** Your insurance plan and member ID match the information on file.
- **Question:** Is NW-20418 still your group number?
- **Hint:** Your insurance card photo is unclear. Please confirm the group number from your last visit.
- **Choices:**
  - Yes, that’s correct
  - No, update group number
- **Links:**
  - Retake photo
  - I’m not sure
- **You could say (shown while speaking):** “Yes, that’s still my group number.” · “I’m not really sure.”

### Reason for visit

#### 4.11 When it started · `reason.onset`
*Only when needed · follow-up question*

- **Question:** When did you first notice the shaking getting worse?
- **Hint:** This helps Dr. Ana Ortiz understand how it has changed.
- **Note:** Also added to Symptoms and screening.
- **Choices:**
  - A few weeks ago
  - A few months ago
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “Sometime since my last visit in June. I’m not sure exactly when.” · “I don’t know exactly when.”
- **Sample answer (demo):** “Sometime since my last visit in June. I’m not sure exactly when.”

### Symptoms and screening

#### 4.12 Daily life · `symptoms.daily`
*Only when needed · follow-up question*

- **Question:** How much does the shaking get in the way of everyday things, like dressing or eating?
- **Choices:**
  - A little, now and then
  - Some, most days
  - A lot, every day
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “I’m not sure how much.” · “I’d like to talk to the doctor about it.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

#### 4.13 Falls · `symptoms.falls`

- **Question:** Have you fallen in the past year?
- **Hint:** We ask everyone at yearly visits.
- **Choices:**
  - No falls
  - Yes, I’ve fallen
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “I don’t remember.” · “I’d rather talk to the nurse about that.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

#### 4.14 Mood · `symptoms.mood`

- **Question:** Over the past 2 weeks, how often have you felt down or lost interest in things?
- **Hint:** We ask everyone at yearly visits. Your answer goes only to your care team.
- **Choices:**
  - Not at all
  - Several days
  - More than half the days
  - Nearly every day
- **Links:**
  - I’d rather talk to my nurse
- **You could say (shown while speaking):** “I’d rather talk to my nurse about that.” · “I don’t know.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

### Health history

#### 4.15 Your record · `history.confirm`

- **Question:** Does everything in your health history look correct?
- **Hint:** Tell me about anything new since your last visit: conditions, surgeries or hospital stays. Or tap “Something’s new or different” to update it.
- **Choices:**
  - Yes, it’s correct
  - Something’s new or different
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “Yes, that’s all still right. Nothing new since my last visit.” · “I’m not really sure.”
- **Sample answer (demo):** “Yes, that’s all still right. Nothing new since my last visit.”

#### 4.16 Hospital stays · `history.hospital`
*Only when needed · follow-up question*

- **Question:** Apart from that surgery, have you stayed overnight in a hospital?
- **Choices:**
  - No hospital stays
  - Yes, I have
- **Links:**
  - I don’t remember
- **You could say (shown while speaking):** “I don’t remember.” · “I’m not really sure.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

### Allergies

#### 4.17 Penicillin · `allergies.conflict`
*Only when needed · follow-up question*

- **Question:** Your record lists a penicillin allergy that caused hives, but you said you have no allergies. Does this allergy still apply to you?
- **Hint:** Allergies decide which medicines are safe for you. If anything changed, a nurse will go over it with you.
- **Choices:**
  - Yes, I’m still allergic
  - No, not anymore
- **Links:**
  - I’m not sure
- **Notes that can appear on the record after an answer:**
  - You said it no longer applies. Your record is unchanged until your nurse reviews it.
  - You weren’t sure it still applies.
- **You could say (shown while speaking):** “Yes, I’m still allergic to penicillin.” · “I’m not really sure.”

#### 4.18 Allergies · `allergies.check`

- **Question:** Does your allergy list look correct?
- **Hint:** Tell me about any new allergies, or tap “Something’s new or different” to update the list.
- **Choices:**
  - Yes, it’s correct
  - Something’s new or different
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “Still just the penicillin.” · “I’m not really sure.”

### Medications

#### 4.19 Propranolol · `meds.unit`
*Only when needed · follow-up question*

- **Question:** You mentioned taking “40” of propranolol. Did you mean 40 mg?
- **Hint:** Your record lists 20 mg. Please confirm the dose you currently take. Your care team will review any difference.
- **Choices:**
  - Yes, 40 mg
  - No, a different dose
- **Links:**
  - I’m not sure
- **Notes that can appear on the record after an answer:**
  - On your record: 20 mg, twice a day. How often you take it now wasn’t given.
  - On your record: 20 mg. You weren’t sure of the new dose.
- **You could say (shown while speaking):** “Yes, 40 milligrams.” · “I’m not really sure.”

#### 4.20 New medicines · `meds.doses`
*Only when needed · follow-up question*

- **Question:** How much vitamin D and ibuprofen do you take?
- **Hint:** Check the bottles if you have them with you.
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “I’m not sure of the doses. I don’t have the bottles with me.” · “I don’t know the doses.”
- **Sample answer (demo):** “I’m not sure of the doses. I don’t have the bottles with me.”
  - *Record note:* Dose not given yet. Your nurse will check it with you.

#### 4.21 Your medicines · `meds.ask`

- **Question:** Does this list match what you take now, including your changes?
- **Hint:** Tell me what changed and anything else you take, including vitamins. Or tap “Some things changed” to update the list.
- **Choices:**
  - Yes, the list is right
  - Some things changed
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):**
  - *Before the change is reported:* “I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.” · “I’m not really sure.”
  - *Once it’s reported:* “Yes, that’s everything I take now.” · “I’m not really sure.”
- **Sample answer (demo):** “I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.”
  - *Record note:* On your record: 20 mg, twice a day. You said “40.”

### Family and social history

#### 4.22 Family and social history · `family.ask`

- **Question:** Do either of your parents or any siblings have health conditions you’d like to report?
- **Choices:**
  - None that I know of
- **Links:**
  - I’m not sure
- **Notes that can appear on the record after an answer:**
  - You weren’t sure of your family’s health history. Your nurse will go over it with you.
- **You could say (shown while speaking):** “I don’t know my family history.” · “I’m not really sure.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

#### 4.23 Smoking and alcohol · `family.habits`
*only if you pick the choice that leads here · Only when needed · follow-up question*

- **Question:** Do you smoke or drink alcohol?
- **Hint:** Include anything you used to do.
- **Choices:**
  - Neither
- **Links:**
  - I’d rather not say
- **You could say (shown while speaking):** “I’d rather not say.” · “I’m not really sure.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

#### 4.24 Brothers or sisters · `family.siblings`
*Only when needed · follow-up question*

- **Question:** Do any of your brothers or sisters have health conditions?
- **Choices:**
  - None that I know of
- **Links:**
  - I don’t have siblings
  - I’m not sure
- **You could say (shown while speaking):** “I don’t know.” · “I’m not really sure.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

### Consents and documents

#### 4.25 Consents and documents · `consents.agree`

- **Question:** Please review each document.
- **Hint:** Open each one to read it, then agree to it or ask a question first. Each document needs its own answer.
  - *If someone is helping:* Only Shruthi can agree to these. Shruthi, open each one and tap “I agree”.
- **Documents listed:**
  - {"fid":"consents.privacy","doc":"privacy","ack":true,"text":"How Riverbend uses and protects your health information. You’re confirming you’ve read it."}
  - {"fid":"consents.treatment","doc":"treatment","text":"You agree to be examined and treated at today’s visit. You can still say no to any test or treatment."}
  - {"fid":"consents.financial","doc":"financial","text":"You agree to pay costs your insurance doesn’t cover, such as copays. Staff can explain your options."}
  - {"fid":"consents.release","doc":"release","text":"Riverbend can share the health information needed for your care and billing with your insurance and other providers treating you."}
- **Choices:**
  - Continue
- **You could say (shown while speaking):** “I’ve agreed to each one. Let’s continue.” · “I have a question about one of these.”

#### 4.26 Advance directive · `consents.directive`
*Only when needed*

- **Before the question:** Since this is your yearly checkup, Riverbend also asks about planning ahead for your care.
- **Question:** Do you have an advance directive?
- **Choices:**
  - Yes, I have one
  - No, I don’t
  - Continue
- **Links:**
  - I’d like information about it
- **You could say (shown while speaking):** “I’m not sure. I’d like some information about it.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

#### 4.27 Behavioral health sharing · `consents.behavioral`

- **Before the question:** Last question before you review. It’s optional.
- **Question:** Do you see a therapist, counselor or psychiatrist outside Riverbend?
- **Choices:**
  - Yes, I do
  - No
  - Yes, share my records
    - *Then the assistant says:* Sharing approved. Staff will confirm the details with you at your visit.
  - No, don’t share
    - *Then the assistant says:* Not shared. Your care here isn’t affected.
  - Continue
- **Links:**
  - Ask staff a question
- **You could say (shown while speaking):** “I’d like to ask staff about this first.” *(with the note: Shruthi’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.)*

### Review and submit

#### 4.28 Review and submit · `review.submit`

- **Before the question:** All sections checked.
- **Question:** Please check your answers before you submit.
- **Hint:** Here’s what changed since your last visit. Everything else is the same.
- **Choices:**
  - Submit to Riverbend
  - Review a section first

#### 4.29 Next step · `done`
*last screen*

- **Before the question:** Demo check-in complete.
- **Question:** No information has been sent to Riverbend.
- **Hint:** You can review the summary or finish.
- **Choices:**
  - Done
  - View my answers

### Steps in the code that the current flow never reaches

*Older or alternate versions. They never show in the demo right now, so you can skip them, or tell me to delete them.*

#### 4.30 Medications · `meds.listen`

- **Question:** Are you taking your medicines as listed?
- **Hint:** Tell me what changed and anything else you take, including vitamins.
- **Caption:** From your clinic record. Updating as you speak.
- **Choices:**
  - I’m done
- **You could say (shown while speaking):** “I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.” · “I’m done.”
- **Sample answer (demo):** “I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.”
  - *Record note:* On your record: 20 mg, twice a day. You said “40.”

#### 4.31 Propranolol · `meds.unitB`
*Only when needed · follow-up question*

- **Question:** You mentioned taking “40” of propranolol. Did you mean 40 mg?
- **Hint:** Your record lists 20 mg. Please confirm the dose you currently take. Your care team will review any difference.
- **Choices:**
  - Yes, 40 mg
  - No, a different dose
- **Links:**
  - I’m not sure
- **Notes that can appear on the record after an answer:**
  - On your record: 20 mg, twice a day. How often you take it now wasn’t given.
  - On your record: 20 mg. You weren’t sure of the new dose.
- **You could say (shown while speaking):** “Yes, 40 milligrams.” · “I’m not really sure.”

#### 4.32 New medicines · `meds.dosesB`
*Only when needed · follow-up question*

- **Question:** How much vitamin D and ibuprofen do you take?
- **Hint:** Check the bottles if you have them with you.
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “I’m not sure of the doses. I don’t have the bottles with me.” · “I don’t know the doses.”
- **Sample answer (demo):** “I’m not sure of the doses. I don’t have the bottles with me.”
  - *Record note:* Dose not given yet. Your nurse will check it with you.

#### 4.33 Medications · `meds.confirm`
*Only when needed · follow-up question*

- **Question:** Is this list of 3 medicines correct?
- **Hint:** 
- **Caption:** Your nurse will also review this list.
- **Choices:**
  - Yes, confirm all 3 medicines
  - I need to change a medicine
- **Links:**
  - I’m not sure
- **You could say (shown while speaking):** “Yes, that’s everything I take now.” · “I’m not really sure.”

## 5. The form: sections and fields

*The same record is shown as cards in the assistant and as pages in the form. Values are the fictional patient’s record from the last visit; “(empty)” means nothing on file.*

### 1. Welcome and privacy `welcome`
- **Caption:** Annual visit on Thu, Dec 17 at 9:30 AM with Dr. Ana Ortiz

### 2. Personal information `personal`
- **Caption:** From your Jun 3 visit.
- **When finished:** Personal information confirmed.
- **Summary line (review screen):** Shruthi Jainav, Mar 14, 1967, English
- **Fields:**
  - Legal first name: Shruthi
  - Legal last name: Jainav
  - Date of birth: Mar 14, 1967
  - Sex assigned at birth: Female
  - Preferred language: English
  - Interpreter needed: No
  - Preferred name: (empty) *(optional)*

### 3. Contact `contact`
- **Caption:** From your Jun 3 visit.
- **When finished:** Contact information confirmed.
- **Summary line (review screen):** Emergency contact: Sam Jainav (spouse)
- **Fields:**
  - Home address: 418 Alder Street, Riverbend, OR 97401
  - Mobile phone: (541) 555-0142
  - Email: (empty) *(optional)*
  - Emergency contact: Sam Jainav
  - Relationship: Spouse
  - Their phone: (541) 555-0187

### 4. Insurance and billing `insurance`
- **Caption:** From your Jun 3 visit, checked against your new card.
- **When finished:** Insurance confirmed.
- **Summary line (review screen):** Northwind Health, Choice PPO
- **Fields:**
  - Insurance company: Northwind Health
  - Plan: Choice PPO
  - Member ID: NWH 4482 1937 06
  - Policyholder: Shruthi Jainav (you)
  - Group number: NW-20418

### 5. Reason for visit `reason`
- **Caption:** Visit type from your booking.
- **When finished:** Reason for visit added.
- **Summary line (review screen):** Annual physical, hand tremor
- **Fields:**
  - Visit type: Annual physical
  - Reason, in your words: (empty)
  - Symptom: (empty)
  - Symptom: (empty)
  - When it started: (empty)

### 6. Symptoms and screening `symptoms`
- **Caption:** From your reason for visit.
- **When finished:** Symptoms and screening done.
- **Summary line (review screen):** Hand tremor, [when it started]
- **Fields:**
  - Symptom: (empty) *(shown only once added)*
  - Symptom: (empty) *(shown only once added)*
  - When it started: (empty) *(shown only once added)*
  - Effect on daily life: (empty)
  - Falls in the past year: (empty)
  - Mood in the past 2 weeks: (empty)

### 7. Health history `history`
- **Caption:** Conditions from your clinic record.
- **When finished:** Health history confirmed.
- **Summary line (review screen):** 0 conditions
- **Fields:**
  - Condition: Type 2 diabetes
  - Condition: Essential tremor
  - Condition: High blood pressure
  - Surgery: (empty)
  - Hospital stays: (empty)

### 8. Allergies `allergies`
- **Caption:** Allergies are only saved after you confirm them.
- **When finished:** Allergies done.
- **Summary line (review screen):** Penicillin
- **Fields:**
  - Other allergies (medicine, latex or tape, metal, food): (empty)
  - On your record: Penicillin, causes hives

### 9. Medications `meds`
- **Caption:** From your clinic record.
- **When finished:** Medications confirmed.
- **Summary line (review screen):** 3 medicines
- **Fields:**
  - On your record: Lisinopril 10 mg, once a day
  - On your record: Metformin 500 mg, twice a day
  - On your record: Propranolol 20 mg, twice a day
  - New: (empty) *(shown only once added)*
  - New: (empty) *(shown only once added)*

### 10. Family and social history `family`
- **Caption:** Family history and habits.
- **When finished:** Family and social history added.
- **Summary line (review screen):** Mother, father, lifestyle
- **Fields:**
  - Mother: (empty)
  - Father: (empty)
  - Tobacco: (empty)
  - Alcohol: (empty)
  - Brothers or sisters: (empty)

### 11. Consents and documents `consents`
- **Caption:** Only you can agree to these.
- **When finished:** Consents done.
- **Summary line (review screen):** 0 of 4 documents agreed
- **Fields:**
  - Notice of privacy practices: (empty)
  - Consent to treatment: (empty)
  - Financial responsibility: (empty)
  - Release of health information: (empty)
  - Advance directive: (empty)
  - Behavioral health sharing (optional): (empty) *(optional)*

### 12. Review and submit `review`

## 6. Pick lists (options you choose from)

- **note:** Sample list for this prototype
- **conditions:** Atrial fibrillation · Alzheimer’s disease or dementia · Anxiety · Osteoarthritis · Asthma · Breast cancer · Colon cancer · Lung cancer · Prostate cancer · Skin cancer · Kidney disease · COPD · Depression · Type 1 diabetes · Type 2 diabetes · Seizures or epilepsy · Acid reflux · Glaucoma · Heart attack · Heart disease · Heart failure · High blood pressure · High cholesterol · Underactive thyroid · Migraine · Osteoporosis · Parkinson’s disease · Sleep apnea · Stroke · Essential tremor
- **surgeries:** Appendix removal · Heart bypass surgery · Carpal tunnel release · Cataract surgery · C-section · Gallbladder removal · Hernia repair · Hip replacement · Hysterectomy · Knee replacement · Rotator cuff repair · Back or spine surgery · Heart stent · Tonsil removal
- **allergens:** Amoxicillin · Aspirin · Codeine · Contrast dye · Eggs · Ibuprofen · Latex · Milk · Peanuts · Penicillin · Pollen · Shellfish · Insect stings · Sulfa drugs · Medical tape · Tree nuts
- **reactions:** Rash or hives · Swelling · Trouble breathing · Upset stomach · Not sure
- **sides:** Left · Right · Both
- **when:** This year · 1–5 years ago · 5–10 years ago · More than 10 years ago · Not sure
- **hospitalReasons:** Surgery · Heart problem · Breathing problem · Infection · Injury or accident · Childbirth · Mental health · Something else
- **familyCommon:** heartdisease · heartattack · highbp · highchol · stroke · diabetes2 · cancer_breast · cancer_colon · alzheimers · depression
- **relatives:** Mother · Father · Brothers or sisters
- **tobacco:** Never · Used to · Yes, now
- **quit:** Less than a year ago · 1–5 years ago · 5–10 years ago · More than 10 years ago
- **alcohol:** None · Weekends only · A few days a week · Most days · I’d rather not say

**Medicines**
- **note:** Sample list for this prototype
- **often:** Once a day · Twice a day · Three times a day · Every morning · At bedtime · When needed
- **since:** This week · About 2 weeks ago · About a month ago · A few months ago · Not sure
- **Searchable medicines (24):** Acetaminophen · Albuterol · Amlodipine · Amoxicillin · Aspirin · Atorvastatin · Fish oil · Furosemide · Gabapentin · Hydrochlorothiazide · Ibuprofen · Levothyroxine · Lisinopril · Losartan · Melatonin · Metformin · Metoprolol · Multivitamin · Omeprazole · Prednisone · Propranolol · Sertraline · Simvastatin · Vitamin D3

## 7. Messages used across screens `COPY`

*Shared wording: errors, confirmations, the Speak panel, edit prompts, the review screen and so on. Grouped as they are in the code.*

### `chat`
- `assistant` Check-in assistant
- `ai` AI
- `you` You
- `helperName` Helper
- `helping` Helping: [name], [relationship]
- `placeholder` Type your answer or a question
- `send` Enter (was Send until 12/18)
- `speak` Speak
- `stop` Stop
- `typeInstead` Type instead
- `closeType` Close
- `voiceTitle` Listening…
- `voiceReading` Reading what you said…
- `voiceEmpty` Start talking. Your words will show here.
- `sayLabel` You could say
- `sayOpen` [first]’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.
- `voiceDone` Done
- `voiceCancel` Cancel
- `focusPick` Tap what’s new or different below, or tell me.
- `changesTitle` What’s changed since Jun 3
- `updated` Updated
- `added` New
- `visit` Today’s visit
- `forStaff` For staff
- `same` Everything else is the same as Jun 3.
- `answered` You also answered [n] questions about screening, family history and consents.
- `change` Change
- `seeAll` Show everything I entered
- `hideAll` Hide
- `receives` What Riverbend would receive and what stays behind
- `helpedBy` Answered with help from [name] ([relationship]).
- `cleared` This conversation was cleared from the device when you submitted.
- `stageNext` Step [n] of [of]
- `liveNothing` Live AI didn’t find anything to fill in. You can say it another way or choose an answer.

### `card`
- `fromVisit` From your last visit on Jun 3
- `wrong` This information isn’t correct
- `wrongNote` You said this isn’t right. Staff will update it with you.
- `chooseHint` Tap what changed
- `useAssistant` Use the Check-in assistant instead
- `useForm` Switch to the form
- `sections` All sections
- `closeSections` Close
- `handsFree` Hands-free is on
- `handsFreeHint` Listening after each question

### `list`
- `label` Check-in steps
- `titles`
  - `welcome` Getting started
  - `personal` Personal information
  - `contact` Contact
  - `insurance` Insurance
  - `reason` Reason for visit
  - `symptoms` Symptoms and screening
  - `history` Health history
  - `allergies` Allergies
  - `meds` Medications
  - `family` Family and social history
  - `consents` Consents and documents
  - `review` Review and submit
- `stepOf` Step [n] of [of]
- `change` Change
- `notYet` Not started yet
- `selfAnswering` Answering: Shruthi
- `forStaff` [n] for staff to check

### `progress`
- `label` Check-in progress
- `of` Section [n] of [total]
- `next` Next: [t]
- `last` Last section
- `state`
  - `complete` complete
  - `staff` saved, with answers for staff
  - `check` saved, with answers still to check
  - `now` you are here
  - `todo` not started

### `transition`
- `complete` [t] complete
- `saved` [t] saved
- `answers` [n] answers

### `receipt`
- `title` Added to your check-in: [n] items
- `check` [n] need a closer look. I’ll ask about them as we go.
- `record` You reported these today. Your medical record changes only after staff review them.
- `was` Was
- `added` New
- `changed` Changed
- `missing` Still needed: [what]
- `asked` I’m asking about this below.

### `reported`
- `rest` Yes, everything else is correct
- `more` Something else changed
- `done` That’s everything for now
- `staff` I can’t say more. Ask staff
- `staffNote` You couldn’t give more detail. Your words are saved for staff to go over with you.
- `staffDone` Saved as you said it. The front desk will go over the details with you.

### `heard`
- `title` Does this match what you meant?
- `iHeard` I heard
- `willPut` Proposed answer
- `unclearTitle` I’m not sure which answer you meant
- `unclear` Did you mean one of these? You can also say it another way.
- `youWrote` You wrote
- `retype` Change what I wrote
- `liveDown` The live AI didn’t respond, so I couldn’t read this answer.
- `byLive` Read by the live AI (Claude)
- `bySim` Read by the simulated assistant (your exact words matched an answer)
- `bySimFallback` The live AI didn’t respond, so the simulated assistant read this answer
- `keepNote` I can save your exact words with this question. The front desk will go over it with you. Nothing on your record changes.
- `keep` Save my answer for staff
- `orPick` Did you mean one of these?
- `note` I’ll include this as your reported answer after you select “That’s right.”
- `still` Still right
- `staff` Staff will check
- `answer` Your answer
- `somethingChanged` Something changed
- `andMore` [list] and [n] more
- `was` Was: [v]
- `yes` That’s right
- `again` Say it again
- `type` Type it instead
- `cancel` Cancel

### `kept`
- `value` “[q]”
- `inWords` In your own words. Staff will go over it with you.
- `note` You said: “[q]” Staff will go over it with you. Nothing on your record changed.
- `outcome`
  - `desk` I saved your answer for the front desk to go over with you.
  - `nurse` I saved your answer for your nurse to go over with you.

### `pick`
- `sex`
  - Female
  - Male
  - Prefer not to say
- `directive`
  - Has one
  - Doesn’t have one
  - Would like information
- `behavioral`
  - Agreed
  - Declined
- `dobPlaceholder` For example: Mar 14, 1967
- `dobLists` Or choose the month, day and year
- `month` Month
- `day` Day
- `year` Year
- `dobError` Enter a date like Mar 14, 1967, or choose the month, day and year.
- `sexError` Choose Female, Male or Prefer not to say, or type one of them.
- `orType` Or type it
- `hint`
  - `personal.dob` Type the date, choose the month, day and year, or say it.
  - `personal.sex` Choose one, type it, or say it.
- `question`
  - `personal.dob` What is your correct date of birth?
  - `personal.sex` What should your sex assigned at birth say?

### `update`
- `eyebrow` Update
- `question` What would you like to update?
- `hint` Choose a detail, or tell me what changed.
- `cancel` Never mind, it’s correct
- `editQuestion` What is your new [label]?
- `editHint` Type it in the box, or tap Speak and say it.
- `save` Save
- `cancelEdit` Cancel
- `saved` Your reported change to your [label] is ready for review.
- `anythingElse` Is anything else in [section] different?
- `noMore` No, that’s everything
- `another` Update another detail

### `unsure`
- `desk` No problem. The front desk will check this with you.
- `nurse` No problem. Your nurse will go over this with you.

### `errors`
- `notUnderstood`
  - `title` I didn’t catch that.
  - `text` You can choose an answer, or say it another way.
- `empty`
  - `title` Your response is empty.
  - `text` Enter a response, or choose an answer.
- `voiceUnsupported`
  - `title` Voice isn’t available in this browser.
  - `text` You can type your response or choose an answer.
- `micDenied`
  - `title` The microphone is turned off.
  - `text` To speak your answers, allow the microphone in your browser settings. You can also type or choose an answer.
- `noMic`
  - `title` No microphone found.
  - `text` You can type your response or choose an answer.
- `noSpeech`
  - `title` I didn’t hear anything.
  - `text` Try again when you’re ready, or type or choose an answer.
  - `action` Try again
- `voiceNetwork`
  - `title` Voice needs an internet connection.
  - `text` You can type your response or choose an answer.
- `liveFailed`
  - `title` I couldn’t process that answer.
  - `text` Nothing was changed. Try again, choose an answer, or continue without AI.
- `voiceFailed`
  - `title` Voice stopped working.
  - `text` Try again, or type or choose an answer.
  - `action` Try again
- `camera`
  - `title` The camera isn’t available.
  - `text` You can use the insurance on file instead, or show your card at the front desk.
- `incomplete`
  - `title` Some sections aren’t checked yet.
  - `text` Finish them before you submit, or ask staff for help.
- `submit`
  - `title` Your check-in couldn’t be sent.
  - `text` Try again, or ask staff for help.
  - `action` Try again
- `assistantDown`
  - `title` The assistant isn’t available right now.
  - `text` You can continue using the form or ask for help.

### `timeout`
- `title` Do you need more time?
- `text` For your privacy, this session will end in [n] seconds. Select “I’m still here” to keep working.
- `stay` I’m still here
- `restart` Start over

### `camera`
- `eyebrow` Insurance card
- `question` Hold the front of your card inside the frame.
- `take` Take photo
- `cancel` Cancel
- `sim` Simulated camera

### `manual`
- `eyebrow` Manual check-in
- `question` The assistant is off.
- `hint` You’re filling in the form yourself. Nothing is sent until you submit. If you turn the assistant back on, it picks up where you left off.
- `turnOn` Turn the assistant on
- `status` Assistant off

### `prov`
- `assistant` Added by the Check-in assistant from what you said
- `helper` Added by the Check-in assistant from what [n] said
- `you` You entered this
- `card` Read from your card
- `was` Was: [v]

### `meds`
- `listed` Still taking as listed
- `changed` Dose or schedule changed
- `stopped` No longer taking
- `stoppedNote` You reported that you’re no longer taking this medication. Your care team will review the change.
- `whatChanged` What changed?
- `notSure` Not sure? Leave it blank instead of guessing. It will be marked for your nurse to review.
- `dose` New dose
- `often` How often
- `since` Since when
- `sinceNote` Changed [v].
- `blankNote` You said the dose or schedule changed.
- `noOften` How often you take it now wasn’t given.
- `add` Add a medicine
- `addTitle` Add a medicine
- `search` Search by name
- `searchHint` Type the first few letters. Brand names work too.
- `noMatch` No match. Check the first few letters, or tell your nurse.
- `notFound` I can’t find my medicine
- `notFoundValue` A medicine not on the list
- `notFoundNote` You couldn’t find it on the list. Your nurse will ask you about it.
- `alsoCalled` Also called [n]
- `change` Change
- `form` Form
- `strength` Strength
- `unsureChip` Not sure
- `unsureDose` You weren’t sure of the dose.
- `startedNote` Started [v].
- `save` Add medicine
- `cancel` Cancel
- `optional` optional
- `remove` Remove
- `newTag` New
- `hintForm` Tap an answer for each medicine, or tell me what changed.

### `hist`
- `conditions` Conditions
- `surgeries` Surgeries
- `hospital` Hospital stays
- `have` Still have this
- `gone` No longer have this
- `goneNote` You said you no longer have this.
- `empty` None added
- `add`
  - `condition` Add a condition
  - `surgery` Add a surgery
  - `hospital` Add a hospital stay
  - `allergy` Add an allergy
- `title`
  - `condition` Add a condition
  - `surgery` Add a surgery
  - `hospital` Add a hospital stay
  - `allergy` Add an allergy
  - `famcond` Another condition for: [who]
- `search`
  - `condition` Search conditions
  - `surgery` Search surgeries
  - `allergy` Search allergies
  - `famcond` Search conditions
- `searchHint` Type the first few letters. Everyday names and medical names both work.
- `tryLabel` Examples to try:
- `examples`
  - `condition`
    - Asthma
    - Hypertension
    - Heartburn
    - Migrane
  - `surgery`
    - Knee
    - Appendectomy
    - Wrist surgery
    - Cataract
  - `allergy`
    - Latex
    - Advil
    - Shrimp
    - Penicilin
  - `famcond`
    - Stroke
    - Dementia
    - Cholesterol
    - Parkinson
- `typos`
  - Migrane
  - Penicilin
- `typoTag` typo
- `noMatch` No match. Check the first few letters, or tell your nurse.
- `notFound` I can’t find it on the list
- `notFoundValue` A condition not on the list
- `notFoundSurgery` A surgery not on the list
- `notFoundNote` You couldn’t find it on the list. Your nurse will ask you about it.
- `alsoCalled` Also called [n]
- `side` Which side?
- `when` When?
- `started` When did it start?
- `reason` What was it for?
- `save`
  - `condition` Add condition
  - `surgery` Add surgery
  - `hospital` Add hospital stay
  - `allergy` Add allergy
  - `famcond` Add condition
- `hospitalAdded` Hospital stay added.
- `change` Change
- `cancel` Cancel
- `remove` Remove
- `optional` optional
- `famHint` Tap any that apply. You can choose more than one.
- `allergies` Allergies
- `still` Still allergic
- `notAnymore` Not anymore
- `reaction` What happens?
- `allergyNote` New allergy. Your nurse will confirm it with you.
- `noneKnown` None known
- `unsure` Not sure
- `noSiblings` No siblings
- `other` Another condition
- `famUnsure` You weren’t sure. Your nurse can go over it with you.
- `tobacco` Do you smoke or use tobacco?
- `quit` When did you quit?
- `alcohol` How often do you drink alcohol?
- `notAnswered` Not answered
- `choose` Choose

### `review`
- `sentTitle` What Riverbend would receive
- `sentText` In a real clinic, the information you confirm would be sent for your care team to review, including [flags] items needing follow-up. Nothing is sent to a clinic in this demo.
- `tempTitle` What stays behind
- `tempTag` Proposed
- `tempItems`
  - This conversation
  - Voice recordings
  - The assistant’s working notes
- `tempText` Not sent to Riverbend in this demo. Local conversation data are cleared as described in this prototype; processing by external AI or speech services is explained separately.
- `proto` In this prototype, nothing is sent anywhere. Submitting clears the conversation from this page.

### `doneTemp`
- `title` Temporary assistant data
- `now` The conversation was cleared from this page.
- `proposed` In a real clinic, voice recordings and the assistant’s working notes would be deleted now.

### Other single messages
- `product` Check-in+
- `panelTitle` Check-in assistant
- `switchManual` Switch to manual check-in
- `speak` Speak your response
- `type` Type your response
- `sampleLabel` Sample answer
- `seeExample` See an example answer
- `progressLabel` Check-In
- `lastVisitCaption` From your Jun 3 visit.
- `fromLastVisit` From your last visit
- `sectionsDone` Sections 1–[n]
- `allConfirmed` All confirmed
- `allChecked` All checked
- `forNurse` [n] for your nurse
- `forDesk` [n] for the front desk
- `minutesLeft` About [m] minutes left
- `youSaid` You said: “[q]”
- `onRecord` On record: [v].
- `staffUpdates` Staff will update your record after check-in.
- `back` Back
- `forward` Forward
- `forwardOff` Answer this question to go forward.
- `revisit` You checked this section already. Change anything that isn’t right.
- `showSections` Show sections 1–[n]
- `hideSections` Hide
- `moreSections` [n] more sections
- `notChecked` Not checked yet
- `goToSection` Go to [title]
- `staff` For help, please speak with someone at the front desk. This demo does not send staff notifications.
- `offline` You’re offline. You can keep going. Check-in can be sent when you’re back online.
- `voicePrivacy` Voice input uses your browser’s speech service. This is a demo: please don’t say real health details.
- `listening` Listening…
- `processing` Reading your answer…
- `stopListening` Stop listening
- `simulatedBadge` Simulated assistant
- `simulatedNote` Responses are scripted for this prototype. Nothing you enter leaves your browser.
- `liveBadge` Live AI demo · sends text to Anthropic’s API · use the fictional patient only
- `liveNote` Live AI is on: what you type or say is sent to Anthropic’s API to fill in the form. Use the fictional patient only. Never enter real health information.
- `proposedBadge` Proposed integration, not connected
- `labelKey` What the labels mean

## 8. Labels and status words

### Status words `STATUS`
- `record` On your record
- `said` Just added
- `card` Matches card
- `unreadable` Unclear
- `check` Please check
- `conflict` Doesn’t match record
- `desk` Front desk will check
- `nurse` Nurse will review
- `confirmed` Confirmed
- `optional` Optional
- `empty` Not answered

### What the labels mean `LABELS`
- **Where it came from**
  - On your record: From your record at your last visit. These answers have no label until you confirm them.
  - Matches card: Read from the photo of your insurance card.
  - Just added: New since your last visit: suggested by the Check-in assistant from what you said or typed, or just entered by you. A line under it says which.
- **Needs your check**
  - Please check: Look at this before you confirm it.
  - Unclear: The Check-in assistant couldn’t read or understand this clearly. Check it or say it another way.
  - Doesn’t match record: What you said is different from your record.
- **Confirmed**
  - Confirmed: You approved this. If the assistant added or changed it, a line under the answer says so.
- **For staff**
  - Front desk will check: You weren’t sure. The front desk will go over it with you.
  - Nurse will review: Your nurse will go over it with you.
- **Still to do**
  - Not answered: There’s no answer yet.

## 9. Documents and what the clinic receives

- **Notice of privacy practices** `privacy`: Sample document. In a real clinic, the full notice of privacy practices would appear here.
- **Consent to treatment** `treatment`: Sample document. In a real clinic, the full consent to treatment would appear here.
- **Financial responsibility** `financial`: Sample document. In a real clinic, the full financial policy would appear here.
- **Release of health information** `release`: Sample document. In a real clinic, the full release form would appear here.
- **Behavioral health sharing** `behavioral`: Sample document. In a real clinic, the full sharing agreement would appear here.

### What the clinic would receive
- Illustrative mapping to HL7 FHIR US Core. Each entry is tagged as patient-entered, with the time. The conversation is not sent. Simulated data.
  - Allergies · AllergyIntolerance · Nurse reconciles, then saves
  - Medications · MedicationRequest · Nurse reconciles, then saves
  - Reason, symptoms · Encounter · Shown to Dr. Ana Ortiz first
  - Consents · Consent · Stored with time agreed

### Reviewing each document and asking questions `DOCQ`
*Each document is opened and answered on its own. A question gets an answer from the document summary when possible; otherwise a next step that depends on where the patient is (Accessibility > Demo).*

- `progress` [n] of [t] agreed · [w] questions saved, not agreed yet
- `open` Open and review
- `reopen` Open again
- `close` Close
- `sample` Sample document for this prototype. In a real clinic, the full text would appear here.
- `summary` In short
- `agree` I agree
- `ack` I’ve read it
- `question` I have a question
- `agreed` Agreed
- `read` Read
- `undo` Change my answer
- `remaining` Still to review: [list]. Open each one to agree to it or ask a question.
- `oneEach` Each document needs its own answer. Open one to read it, then tap “I agree”.
- `openFirst` Open the document you have a question about, then tap “I have a question”.
- `ask` What’s your question about the [title]?
- `askHint`
  - `assistant` Tap a common question, or type yours. You can also tap Speak.
  - `form` Tap a common question, or type yours.
- `common` Common questions
- `askLabel` Your question
- `askSend` Ask
- `cancel` Cancel
- `youAsked` You asked: “[q]”
- `thinking` Reading the document…
- `noAnswer` I can’t answer that from this document. Staff can.
- `formNoAnswer` Staff can answer this one.
- `by`
  - `sim` Simulated assistant · from this document’s summary
  - `live` Live AI (Claude) · from this document’s summary
  - `liveDown` The live AI didn’t respond, so this is the simulated answer.
  - `form` From the clinic’s summary of this document
- `answered` That answers my question
- `another` Ask something else
- `back` Back to the documents
- `staff`
  - `home`
    - `btn` Save my question for staff
    - `next` Staff will go over it with you when you arrive. Until then, this document isn’t agreed. You can keep going with the rest of check-in.
    - `pill` Question saved
    - `row` Not agreed yet. Staff will go over your question when you arrive.
    - `note` Saved for when you arrive.
  - `clinic`
    - `btn` Ask staff to come help
    - `next` Someone from the front desk will come to you. Until then, this document isn’t agreed. You can keep going with the rest of check-in while you wait.
    - `pill` Staff asked
    - `row` Not agreed yet. Someone from the front desk is coming to help.
    - `note` Staff were asked to come help.
    - `demo` Demo: no one is actually notified.
- `notAgreed` Not agreed yet

#### Suggested questions and written answers, per document
*Answers come only from each document’s summary. “Staff” means the answer also offers the staff next step.*
- **Notice of privacy practices**
  - Suggested questions: Am I agreeing to anything? · Who can see my information?
  - Answer: No. This one only asks you to confirm you’ve read it. It doesn’t ask for your permission.
  - Answer: This notice explains how Riverbend uses and protects your health information. The details are in the full notice, and staff can walk you through it.
- **Consent to treatment**
  - Suggested questions: Can I still say no to a test? · What am I agreeing to?
  - Answer: Yes. Agreeing lets the clinic examine and treat you at today’s visit, and you can still say no to any test or treatment.
  - Answer: It lets the clinic examine and treat you at today’s visit. You can still say no to any test or treatment.
- **Financial responsibility**
  - Suggested questions: What will I have to pay? · What if I can’t afford it?
  - Answer (staff): Staff can explain your options. This summary doesn’t list them, so it’s a good one to ask staff.
  - Answer: You agree to pay costs your insurance doesn’t cover, such as copays. This summary doesn’t list amounts, so staff can tell you what applies to you.
- **Release of health information**
  - Suggested questions: Who will you share it with? · Can I limit what’s shared?
  - Answer: Riverbend can share the health information needed for your care and billing with your insurance and other providers treating you.
  - Any question it can’t answer from the summary: the no-answer message and the staff next step above.

### Advance directive `AD`
*Asked at yearly checkups, and skipped when the record already says the patient has one. “I’d like information” opens the panel below; nothing is recorded until the patient saves a request or a question for staff.*

- `lead` Since this is your yearly checkup, Riverbend also asks about planning ahead for your care.
- `question` Do you have an advance directive?
- `what` An advance directive is a document that says what care you’d want, and who can decide for you, if you couldn’t speak for yourself.
- `why` Riverbend asks so your care team can follow your wishes. You don’t need one to be seen today.
- `value` Would like information
- `flagTitle` Advance directive information
- `info`
  - `title` About advance directives
  - `points`
    - It can name a person to make health decisions for you if you can’t.
    - It can say which treatments you would or wouldn’t want.
    - Having one is your choice. You can decide later.
  - `more` Learn more
  - `morePoints`
    - Two common kinds are a living will (the care you’d want) and a health care power of attorney (the person who decides for you).
    - If you already have one, bring a copy so it can be added to your record.
    - Staff can give you information and explain what applies where you live.
  - `save` Save my request for staff
  - `ask` Ask staff a question
- `next`
  - `home` When you save it, it stays with your check-in, and staff will give you information when you arrive.
  - `clinic` When you save it, it stays with your check-in, and someone from the front desk will bring you information before your visit.
- `askNext`
  - `home` When you save it, staff will answer it when you arrive.
  - `clinic` When you save it, someone from the front desk will answer it before your visit.
- `demo` Demo: no one is actually notified.
- `askQ` What would you like to ask about advance directives?
- `askHint`
  - `assistant` The assistant doesn’t answer these. Staff will. Tap a common question, type yours, or tap Speak.
  - `form` Staff will answer it. Tap a common question or type yours.
- `chips`
  - Do I need one?
  - How do I make one?
  - Can my family decide for me?
- `askLabel` Your question
- `askSave` Save my question for staff
- `cancel` Cancel
- `saved` Saved for staff
- `yourQ` Your question: “[q]”
- `savedNext`
  - `home` Staff will give you information when you arrive.
  - `homeQ` Staff will answer it and give you information when you arrive.
  - `clinic` Someone from the front desk will bring you information before your visit.
  - `clinicQ` Someone from the front desk will answer it and bring you information before your visit.
- `listed` It’s listed under “For staff” on your summary.
- `undo` Change my answer
- `notSaved` Your request isn’t saved yet. Tap “Save my request for staff”, or choose an answer.
- `note` Asked: “[q]” Give information on arrival.

### Behavioral health sharing `BH`
*Everyone gets the quick first question. “Yes, I do” shows what would be shared, with whom and why, then a separate approve / decline. Nothing is preselected.*

- `lead` Last question before you review. It’s optional.
- `tag` Optional · Your choice
- `question` Do you see a therapist, counselor or psychiatrist outside Riverbend?
- `what` If you do, Riverbend can share your records from this clinic with them, so your care is coordinated. Nothing is shared unless you approve it.
- `why` Saying no doesn’t affect your care here.
- `noValue` No outside provider
- `review`
  - `title` Before you decide
  - `rows`
    - **What would be shared:** Your records from Riverbend: visit notes, diagnoses, medicines and test results.
    - **With whom:** [the provider’s name, or whoDefault]
    - **Why:** So they and your Riverbend care team can coordinate your care.
    - **Your choice:** It’s optional. Saying no doesn’t affect your care here.
  - `whoDefault` The therapist, counselor or psychiatrist you see outside Riverbend.
  - `nameLabel` Who do you see? (optional)
  - `nameHint`
    - `assistant` Type or say their name or practice. Staff will confirm it.
    - `form` Their name or practice. Staff will confirm it.
  - `namePh` For example: Lakeside Counseling
  - `nameAdd` Add
  - `nameChange` Change
  - `next` If you approve, staff will confirm the details with you at your visit. Staff can also tell you how to change it later.
- `whoShort` the therapist, counselor or psychiatrist you see
- `approved` You approved sharing your Riverbend records with [who].
- `approvedNext` Staff will confirm the details with you at your visit.
- `declined` Not shared.
- `declinedNext` Your care here isn’t affected.
- `undo` Change my answer
- `notDecided` Choose whether to share your records, or answer “No” above.
- `typedUnsure` To decide, tap “Yes, share my records” or “No, don’t share”. To add who you see, type their name. Staff can also answer questions at your visit.
- `flagTitle` Behavioral health sharing approved
- `note` With [who]. Confirm the details with the patient.

## 10. Accessibility settings

- `button` Accessibility
- `done` Done
- `reset` Reset to default
- `footer` Changes apply right away. Your answers are kept. Settings reset when check-in ends.
### Display and readability
- **Text size**
  - Options: Default · Large · Larger · Largest
- **Contrast** — Darker text and stronger lines.
  - Options: Standard · High
- **Color theme** *(not built yet)* — Dark is easier on the eyes in bright rooms for some people.
  - Options: Light · Dark · Match device
### Motor and touch
- **Button size** — Bigger targets need less precision.
  - Options: Standard · Large
- **Spacing** — More room between answers and lines of text.
  - Options: Standard · Wide
- **Extra time** — Doubles the time before check-in asks if you’re still there.
  - Options: Off · On
### Voice and audio
- **Read questions aloud** — The assistant reads each question out loud.
  - Options: Off · On
- **Speaking speed**
  - Options: Slower · Normal
- **Speak your answers** — Show or hide the Speak button.
  - Options: On · Off
- **Live AI (demo)** — Sends what you type or say to Anthropic’s API so a real model fills in the form. Use the fictional patient only.
  - Options: Off · On
### Demo
- **Checking in from (demo)** — A real system would know this from the device. It changes what happens when you have a question about a document.
  - Options: Before arriving · At the clinic
### Layout and navigation
- **Assistant side** *(not built yet)* — Put the assistant on the side that’s easier to reach.
  - Options: Right · Left
- **Simplified form** — Show only the section you’re on.
  - Options: Off · On
- **Reduce motion** — Turns off animations.
  - Options: Off · On

## 11. Text written directly in the screen code (`ui.js`)

*These few lines are not in the copy file yet. If you change any, I’ll move them into the copy file at the same time.*

- Ask staff for help
- Assistant on
- Choose a section to change.
- Close
- December
- Declined
- Demo
- Demo check-in complete.
- Doesn’t remember
- February
- No new allergies
- Not answered
- November
- Proposed
- Save and continue
- September
- The front desk will check
- Use the insurance on file
- When you’re ready, submit your check-in.
- You say
- Your nurse will go over
