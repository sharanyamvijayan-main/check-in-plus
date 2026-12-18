/* Check-in+ · conversation flow
 * Every question, answer and outcome the assistant can show.
 * Copy follows the 7 voice rules: conversational but professional, concise,
 * contextual, transparent about sources, action-oriented, non-assumptive,
 * input-neutral.
 *
 * Copy marked  NEW  was not on the Figma final screens (F-01..F-15) and needs review.
 * Copy marked  TO CONFIRM  needs a check against the field inventory / sources.
 *
 * ── How a step works ─────────────────────────────────────────────
 *   focus     fields shown in the blue box on the form ("section.field")
 *   eyebrow   small label above the question
 *   question  the one question being asked (string or function of state)
 *   hint      one optional line of context
 *   answers   buttons. style: 'primary' (default) | 'link'
 *             do: what happens (see EFFECTS), next: step to go to after
 *   samples   demo-only "Sample answer" chips that stand in for speaking/typing.
 *             They are labelled as simulated in the interface.
 *   when      skip this step unless when(state) is true
 *
 * ── EFFECTS ──────────────────────────────────────────────────────
 *   'confirm'   every focus field becomes Confirmed (flags are kept)
 *   'unsure'    every focus field is flagged for the section's staff (desk or nurse)
 *   'update'    opens "What would you like to update?" for the focus fields
 *   { set: { 'sec.field': { value, status, note } } }
 *   { flag: ['sec.field'], to: 'nurse' | 'desk', note }
 *   { edit: 'sec.field', prefix }   opens that field for editing on the form
 *   { modal: 'docId' }              shows the full text of a document
 *   'staff'     notifies staff (simulated) and stays on the step
 *   'manual'    switches to manual check-in (assistant off)
 *   'retake'    re-runs the simulated card photo
 *   'submit'    sends the check-in (simulated)
 */
window.CHECKIN = window.CHECKIN || {};

(function () {
  const S = CHECKIN.scenario;

  /* ── Status words (final list) ───────────────────────────────── */
  /* Field states (design system StatusLabel, applied 12/16): fixed words, each with its own icon,
   * so no state relies on colour alone. 'said' = Just added (suggested by the assistant or just entered);
   * 'unreadable' = Unclear (the assistant or the card photo couldn't read it). Where an answer came
   * from is shown on the line under it. */
  const STATUS = {
    record:     'On your record',
    said:       'Just added',
    card:       'Matches card',
    unreadable: 'Unclear',
    check:      'Please check',
    conflict:   'Doesn’t match record',
    desk:       'Front desk will check',
    nurse:      'Nurse will review',
    confirmed:  'Confirmed',
    optional:   'Optional',
    empty:      'Not answered',
  };

  /* ── Copy used by the engine for shared states ───────────────── */
  /* Full-screen choice: assistant or form  NEW (replaces the split welcome) */
  const CHOOSE = {
    title: 'How would you like to check in today?',
    lead: `Hi, ${S.patient.first}. Both ways cover the same questions, and you can switch at any time.`,
    /* Two equal cards (12/16, refined): title, one bold line on effort, one plain line on how.
     * Assistant = action blue; traditional form = muted purple (teal stays for staff states). */
    assist: { title: 'Check-in assistant', tag: 'AI', button: 'Use the Check-in assistant',
      lead: 'Guided, with fewer taps and less typing',
      desc: 'Tap, speak, or type. You confirm every change.' },
    manual: { title: 'Traditional form', button: 'Use the traditional form',
      lead: 'The same check-in, section by section',
      desc: 'Fill in each answer yourself, without AI.' },
    /* Pop-up shown only after choosing the assistant: the AI disclosure you agree to  NEW 12/16 */
    agree: {
      title: 'Before you use the assistant',
      lead: 'Please read how the assistant works and handles your information. You only agree once.',
      yes: 'I agree, use the assistant',
      back: 'Go back',
      fine: 'You can switch to the form at any time, even after you agree.',
    },
  };

  const COPY = {
    product: 'Check-in+',
    chat: {
      assistant: 'Check-in assistant',
      ai: 'AI',
      you: 'You',
      helperName: (h) => (h.name ? `${h.name} (helping)` : 'Helper'),
      helping: (h) => `Helping: ${h.name ? `${h.name}, ` : ''}${h.rel.toLowerCase()}`,
      placeholder: 'Type your answer or a question',
      send: 'Enter',   // 12/18: was 'Send'. Expert feedback (Michelle Novak): 'Enter' makes the button's purpose clearer
      speak: 'Speak',
      stop: 'Stop',
      typeInstead: 'Type instead',
      closeType: 'Close',
      voiceTitle: 'Listening…',
      voiceReading: 'Reading what you said…',
      voiceEmpty: 'Start talking. Your words will show here.',
      sayLabel: 'You could say',   // example phrasings in the listening box  NEW 12/17
      // Shown with the examples when Shruthi's scenario doesn't say what the answer is  NEW 12/17
      sayOpen: (first) => `${first}’s scenario doesn’t cover this. Answer any way you like, or say you’re not sure.`,
      voiceDone: 'Done',
      voiceCancel: 'Cancel',
      focusPick: 'Tap what’s new or different below, or tell me.',
      changesTitle: `What’s changed since ${S.visit.lastVisit}`,
      updated: 'Updated',
      added: 'New',
      visit: 'Today’s visit',
      forStaff: 'For staff',
      same: `Everything else is the same as ${S.visit.lastVisit}.`,
      answered: (n) => `You also answered ${n} questions about screening, family history and consents.`,
      change: 'Change',
      seeAll: 'Show everything I entered',
      hideAll: 'Hide',
      receives: 'What Riverbend would receive and what stays behind',
      helpedBy: (h) => `Answered with help from ${h.name ? `${h.name} (${h.rel.toLowerCase()})` : `a ${h.rel.toLowerCase()}`}.`,
      cleared: 'This conversation was cleared from the device when you submitted.',
      stageNext: (n, of) => `Step ${n} of ${of}`,
      liveNothing: 'Live AI didn’t find anything to fill in. You can say it another way or choose an answer.',
    },
    card: {
      fromVisit: `From your last visit on ${S.visit.lastVisit}`,
      wrong: 'This information isn’t correct',
      wrongNote: 'You said this isn’t right. Staff will update it with you.',
      chooseHint: 'Tap what changed',
      useAssistant: 'Use the Check-in assistant instead',
      useForm: 'Switch to the form',
      sections: 'All sections',
      closeSections: 'Close',
      handsFree: 'Hands-free is on',
      handsFreeHint: 'Listening after each question',
    },
    /* Step list in the assistant (12/16)  NEW */
    list: {
      label: 'Check-in steps',
      titles: { welcome: 'Getting started', personal: 'Personal information', contact: 'Contact', insurance: 'Insurance', reason: 'Reason for visit', symptoms: 'Symptoms and screening', history: 'Health history', allergies: 'Allergies', meds: 'Medications', family: 'Family and social history', consents: 'Consents and documents', review: 'Review and submit' },
      stepOf: (n, of) => `Step ${n} of ${of}`,
      change: 'Change',
      notYet: 'Not started yet',
      selfAnswering: `Answering: ${S.patient.first}`,
      forStaff: (n) => `${n} for staff to check`,
    },
    /* Progress bar and section transitions, both versions (12/17)  NEW */
    progress: {
      label: 'Check-in progress',
      of: (n, total) => `Section ${n} of ${total}`,
      next: (t) => `Next: ${t}`,
      last: 'Last section',
      state: { complete: 'complete', staff: 'saved, with answers for staff', check: 'saved, with answers still to check', now: 'you are here', todo: 'not started' },
    },
    transition: {
      complete: (t) => `${t} complete`,
      saved: (t) => `${t} saved`,
      answers: (n) => `${n} ${n === 1 ? 'answer' : 'answers'}`,
    },
    panelTitle: 'Check-in assistant',
    switchManual: 'Switch to manual check-in',
    speak: 'Speak your response',
    type: 'Type your response',
    sampleLabel: 'Sample answer',             // demo chip, marked simulated
    seeExample: 'See an example answer',       // once they've answered, the sample folds into this link
    /* What a reply added (12/17): shown after every reply the assistant reads */
    receipt: {
      title: (n) => `Added to your check-in: ${n} ${n === 1 ? 'item' : 'items'}`,
      check: (n) => `${n === 1 ? '1 needs' : `${n} need`} a closer look. I’ll ask about ${n === 1 ? 'it' : 'them'} as we go.`,
      record: 'You reported these today. Your medical record changes only after staff review them.',
      was: 'Was',
      added: 'New',
      changed: 'Changed',
      missing: (what) => `Still needed: ${what}`,
      asked: 'I’m asking about this below.',
    },
    /* Answer buttons once something was reported on the question that's still showing */
    reported: {
      rest: 'Yes, everything else is correct',
      more: 'Something else changed',
      done: 'That’s everything for now',
      staff: 'I can’t say more. Ask staff',
      staffNote: 'You couldn’t give more detail. Your words are saved for staff to go over with you.',
      staffDone: (to) => `Saved as you said it. ${to === 'nurse' ? 'Your nurse' : 'The front desk'} will go over the details with you.`,
    },
    progressLabel: 'Check-In',
    lastVisitCaption: `From your ${S.visit.lastVisit} visit.`,
    fromLastVisit: 'From your last visit',
    sectionsDone: (n) => `Sections 1–${n}`,
    allConfirmed: 'All confirmed',
    allChecked: 'All checked',
    forNurse: (n) => `${n} for your nurse`,
    forDesk: (n) => `${n} for the front desk`,
    minutesLeft: (m) => (m <= 1 ? 'About 1 minute left' : `About ${m} minutes left`),
    youSaid: (q) => `You said: “${q}”`,
    /* Check before saving: shown in the listening panel after you speak  NEW 12/15 */
    heard: {
      title: 'Does this match what you meant?',
      iHeard: 'I heard',
      willPut: 'Proposed answer',
      unclearTitle: 'I’m not sure which answer you meant',
      unclear: 'Did you mean one of these? You can also say it another way.',
      youWrote: 'You wrote',
      retype: 'Change what I wrote',
      liveDown: 'The live AI didn’t respond, so I couldn’t read this answer.',
      /* Who read the answer (shown only while live AI is on) */
      byLive: 'Read by the live AI (Claude)',
      bySim: 'Read by the simulated assistant (your exact words matched an answer)',
      bySimFallback: 'The live AI didn’t respond, so the simulated assistant read this answer',
      /* Unclear answers are kept, not thrown away  NEW 12/16 */
      keepNote: (to) => `I can save your exact words with this question. ${to === 'nurse' ? 'Your nurse' : 'The front desk'} will go over it with you. Nothing on your record changes.`,
      keep: 'Save my answer for staff',
      orPick: 'Did you mean one of these?',
      note: 'I’ll include this as your reported answer after you select “That’s right.”',
      still: 'Still right',
      staff: 'Staff will check',
      answer: 'Your answer',
      somethingChanged: 'Something changed',
      andMore: (list, n) => `${list.join(', ')} and ${n} more`,
      was: (v) => `Was: ${v}`,
      yes: 'That’s right',
      again: 'Say it again',
      type: 'Type it instead',
      cancel: 'Cancel',
    },
    /* What a saved, unclear answer looks like afterwards  NEW 12/16 */
    kept: {
      value: (q) => `“${q}”`,
      inWords: 'In your own words. Staff will go over it with you.',
      note: (q) => `You said: “${q}” Staff will go over it with you. Nothing on your record changed.`,
      outcome: { desk: 'I saved your answer for the front desk to go over with you.', nurse: 'I saved your answer for your nurse to go over with you.' },
    },
    onRecord: (v) => `On record: ${v}.`,
    staffUpdates: 'Staff will update your record after check-in.',

    /* Generic "I need to update something" path  NEW */
    /* Personal information: answers with set choices  NEW 12/16 */
    pick: {
      sex: ['Female', 'Male', 'Prefer not to say'],
      // Form: the two other consent questions are choices, not free text
      directive: ['Has one', 'Doesn’t have one', 'Would like information'],
      behavioral: ['Agreed', 'Declined'],
      dobPlaceholder: 'For example: Mar 14, 1967',
      dobLists: 'Or choose the month, day and year',
      month: 'Month', day: 'Day', year: 'Year',
      dobError: 'Enter a date like Mar 14, 1967, or choose the month, day and year.',
      sexError: 'Choose Female, Male or Prefer not to say, or type one of them.',
      orType: 'Or type it',
      hint: { 'personal.dob': 'Type the date, choose the month, day and year, or say it.', 'personal.sex': 'Choose one, type it, or say it.' },
      question: { 'personal.dob': 'What is your correct date of birth?', 'personal.sex': 'What should your sex assigned at birth say?' },
    },
    update: {
      eyebrow: 'Update',
      question: 'What would you like to update?',
      hint: 'Choose a detail, or tell me what changed.',
      cancel: 'Never mind, it’s correct',
      editQuestion: (label) => `What is your new ${label.toLowerCase()}?`,
      editHint: 'Type it in the box, or tap Speak and say it.',
      save: 'Save',
      cancelEdit: 'Cancel',
      saved: (label) => `Your reported change to your ${label.toLowerCase()} is ready for review.`,
      anythingElse: (section) => `Is anything else in ${section.toLowerCase()} different?`,
      noMore: 'No, that’s everything',
      another: 'Update another detail',
    },

    /* Moving around  NEW */
    back: 'Back',
    forward: 'Forward',
    forwardOff: 'Answer this question to go forward.',
    revisit: 'You checked this section already. Change anything that isn’t right.',
    showSections: (n) => `Show sections 1–${n}`,
    hideSections: 'Hide',
    moreSections: (n) => `${n} more sections`,
    notChecked: 'Not checked yet',
    goToSection: (title) => `Go to ${title}`,

    /* Generic "I'm not sure" outcome  NEW */
    unsure: {
      desk: 'No problem. The front desk will check this with you.',
      nurse: 'No problem. Your nurse will go over this with you.',
    },

    /* "Ask staff a question"  NEW */
    staff: 'For help, please speak with someone at the front desk. This demo does not send staff notifications.',

    /* Error and recovery states  NEW
     * Each says what happened, that nothing is lost, and what to do next. */
    errors: {
      notUnderstood:    { title: 'I didn’t catch that.', text: 'You can choose an answer, or say it another way.' },
      empty:            { title: 'Your response is empty.', text: 'Enter a response, or choose an answer.' },
      voiceUnsupported: { title: 'Voice isn’t available in this browser.', text: 'You can type your response or choose an answer.' },
      micDenied:        { title: 'The microphone is turned off.', text: 'To speak your answers, allow the microphone in your browser settings. You can also type or choose an answer.' },
      noMic:            { title: 'No microphone found.', text: 'You can type your response or choose an answer.' },
      noSpeech:         { title: 'I didn’t hear anything.', text: 'Try again when you’re ready, or type or choose an answer.', action: 'Try again' },
      voiceNetwork:     { title: 'Voice needs an internet connection.', text: 'You can type your response or choose an answer.' },
      liveFailed:       { title: 'I couldn’t process that answer.', text: 'Nothing was changed. Try again, choose an answer, or continue without AI.' },
      voiceFailed:      { title: 'Voice stopped working.', text: 'Try again, or type or choose an answer.', action: 'Try again' },
      camera:           { title: 'The camera isn’t available.', text: 'You can use the insurance on file instead, or show your card at the front desk.' },
      incomplete:       { title: 'Some sections aren’t checked yet.', text: 'Finish them before you submit, or ask staff for help.' },
      submit:           { title: 'Your check-in couldn’t be sent.', text: 'Try again, or ask staff for help.', action: 'Try again' },
      assistantDown:    { title: 'The assistant isn’t available right now.', text: 'You can continue using the form or ask for help.' },
    },
    offline: 'You’re offline. You can keep going. Check-in can be sent when you’re back online.',
    timeout: {
      title: 'Do you need more time?',
      text: (n) => `For your privacy, this session will end in ${n} seconds. Select “I’m still here” to keep working.`,
      stay: 'I’m still here',
      restart: 'Start over',
    },
    voicePrivacy: 'Voice input uses your browser’s speech service. This is a demo: please don’t say real health details.',
    listening: 'Listening…',
    processing: 'Reading your answer…',
    stopListening: 'Stop listening',
    camera: {
      eyebrow: 'Insurance card',
      question: 'Hold the front of your card inside the frame.',
      take: 'Take photo',
      cancel: 'Cancel',
      sim: 'Simulated camera',
    },

    /* Manual check-in (F-15) */
    manual: {
      eyebrow: 'Manual check-in',
      question: 'The assistant is off.',
      hint: 'You’re filling in the form yourself. Nothing is sent until you submit. If you turn the assistant back on, it picks up where you left off.',
      turnOn: 'Turn the assistant on',
      status: 'Assistant off',
    },

    /* Simulation and integration labels (shown in the interface) */
    simulatedBadge: 'Simulated assistant',
    simulatedNote: 'Responses are scripted for this prototype. Nothing you enter leaves your browser.',
    liveBadge: 'Live AI demo · sends text to Anthropic’s API · use the fictional patient only',
    liveNote: 'Live AI is on: what you type or say is sent to Anthropic’s API to fill in the form. Use the fictional patient only. Never enter real health information.',
    proposedBadge: 'Proposed integration, not connected',

    /* Where an answer came from, shown under confirmed answers (D19)  NEW */
    prov: {
      assistant: 'Added by the Check-in assistant from what you said',
      helper: (n) => `Added by the Check-in assistant from what ${n || 'your helper'} said`,
      you: 'You entered this',
      card: 'Read from your card',
      was: (v) => `Was: ${v}`,
    },
    labelKey: 'What the labels mean',

    /* Medicines: one row each (from Motor-Accessible Intake, LA-1c v2 Option 3)  NEW */
    meds: {
      listed: 'Still taking as listed',
      changed: 'Dose or schedule changed',
      stopped: 'No longer taking',
      stoppedNote: 'You reported that you’re no longer taking this medication. Your care team will review the change.',
      whatChanged: 'What changed?',
      notSure: 'Not sure? Leave it blank instead of guessing. It will be marked for your nurse to review.',
      dose: 'New dose',
      often: 'How often',
      since: 'Since when',
      sinceNote: (v) => `Changed ${v.toLowerCase()}.`,
      blankNote: 'You said the dose or schedule changed.',
      noOften: 'How often you take it now wasn’t given.',
      add: 'Add a medicine',
      addTitle: 'Add a medicine',
      search: 'Search by name',
      searchHint: 'Type the first few letters. Brand names work too.',
      noMatch: 'No match. Check the first few letters, or tell your nurse.',
      notFound: 'I can’t find my medicine',
      notFoundValue: 'A medicine not on the list',
      notFoundNote: 'You couldn’t find it on the list. Your nurse will ask you about it.',
      alsoCalled: (n) => `Also called ${n}`,
      change: 'Change',
      form: 'Form',
      strength: 'Strength',
      unsureChip: 'Not sure',
      unsureDose: 'You weren’t sure of the dose.',
      startedNote: (v) => `Started ${v.toLowerCase()}.`,
      save: 'Add medicine',
      cancel: 'Cancel',
      optional: 'optional',
      remove: 'Remove',
      newTag: 'New',
      hintForm: 'Tap an answer for each medicine, or tell me what changed.',
    },

    /* Health history and family history: choose from a list, don't type  NEW */
    hist: {
      conditions: 'Conditions',
      surgeries: 'Surgeries',
      hospital: 'Hospital stays',
      have: 'Still have this',
      gone: 'No longer have this',
      goneNote: 'You said you no longer have this.',
      empty: 'None added',
      add: { condition: 'Add a condition', surgery: 'Add a surgery', hospital: 'Add a hospital stay', allergy: 'Add an allergy' },
      title: { condition: 'Add a condition', surgery: 'Add a surgery', hospital: 'Add a hospital stay', allergy: 'Add an allergy', famcond: (who) => `Another condition for: ${who}` },
      search: { condition: 'Search conditions', surgery: 'Search surgeries', allergy: 'Search allergies', famcond: 'Search conditions' },
      searchHint: 'Type the first few letters. Everyday names and medical names both work.',
      tryLabel: 'Examples to try:',
      examples: {
        condition: ['Asthma', 'Hypertension', 'Heartburn', 'Migrane'],
        surgery: ['Knee', 'Appendectomy', 'Wrist surgery', 'Cataract'],
        allergy: ['Latex', 'Advil', 'Shrimp', 'Penicilin'],
        famcond: ['Stroke', 'Dementia', 'Cholesterol', 'Parkinson'],
      },
      typos: ['Migrane', 'Penicilin'],   // misspelled on purpose: shows the search still finds it
      typoTag: 'typo',
      noMatch: 'No match. Check the first few letters, or tell your nurse.',
      notFound: 'I can’t find it on the list',
      notFoundValue: 'A condition not on the list',
      notFoundSurgery: 'A surgery not on the list',
      notFoundNote: 'You couldn’t find it on the list. Your nurse will ask you about it.',
      alsoCalled: (n) => `Also called ${n}`,
      side: 'Which side?',
      when: 'When?',
      started: 'When did it start?',
      reason: 'What was it for?',
      save: { condition: 'Add condition', surgery: 'Add surgery', hospital: 'Add hospital stay', allergy: 'Add allergy', famcond: 'Add condition' },
      hospitalAdded: 'Hospital stay added.',
      change: 'Change',
      cancel: 'Cancel',
      remove: 'Remove',
      optional: 'optional',
      famHint: 'Tap any that apply. You can choose more than one.',
      allergies: 'Allergies',
      still: 'Still allergic',
      notAnymore: 'Not anymore',
      reaction: 'What happens?',
      allergyNote: 'New allergy. Your nurse will confirm it with you.',
      noneKnown: 'None known',
      unsure: 'Not sure',
      noSiblings: 'No siblings',
      other: 'Another condition',
      famUnsure: 'You weren’t sure. Your nurse can go over it with you.',
      tobacco: 'Do you smoke or use tobacco?',
      quit: 'When did you quit?',
      alcohol: 'How often do you drink alcohol?',
      notAnswered: 'Not answered',
      choose: 'Choose',
    },

    /* Review: what is shared and what stays behind (D20, D17)  NEW */
    review: {
      sentTitle: 'What Riverbend would receive',
      sentText: (n, flags) => `In a real clinic, the information you confirm would be sent for your care team to review${flags ? `, including ${flags === 1 ? '1 item' : flags + ' items'} needing follow-up` : ''}. Nothing is sent to a clinic in this demo.`,
      tempTitle: 'What stays behind',
      tempTag: 'Proposed',
      tempItems: ['This conversation', 'Voice recordings', 'The assistant’s working notes'],
      tempText: 'Not sent to Riverbend in this demo. Local conversation data are cleared as described in this prototype; processing by external AI or speech services is explained separately.',
      proto: 'In this prototype, nothing is sent anywhere. Submitting clears the conversation from this page.',
    },
    doneTemp: {
      title: 'Temporary assistant data',
      now: 'The conversation was cleared from this page.',
      proposed: 'In a real clinic, voice recordings and the assistant’s working notes would be deleted now.',
    },
  };

  /* ── Welcome: AI disclosure, layered (F-01, left side)  NEW ──────
   * Every line traces to a source in docs/disclosure-traceability.md (D1–D14).
   * Layer 1 = short plain-language summary. Layer 2 = "Privacy details", opened by the patient.
   * Only says what this prototype actually does. Anything that depends on a real clinic
   * (retention, security, record integration) is labeled "Proposed · not in effect". */
  const WELCOME = {
    prototype: {
      tag: 'Prototype',
      text: 'This is a prototype using fictional patient information. Please don’t enter real medical information.',
    },
    /* The privacy commitment: shown first, labeled as proposed (D16) */
    commitment: {
      title: 'Your medical information is never for sale.',
      points: ['Never sold', 'Never used for advertising', 'Never used to train AI models'],
      tag: 'Proposed commitment',
      note: 'Check-in+ proposes this as a rule for any clinic that uses it. This prototype isn’t run by a clinic, so it can’t promise it yet.',
    },
    /* The page you agree to before using the assistant (12/16, refined): read down, then decide.
     * Heading → the example (the focal point) → three short rows → the buttons. The full text below
     * (layer1, dataKinds, details) sits in "How the assistant works" and "Privacy details". */
    onboard: {
      back: 'Back to choices',
      kicker: 'Check-in assistant',
      ai: 'AI',
      title: ['Check in using', 'your own words'],
      lead: 'Tell the assistant what’s changed since your last visit, and it drafts your check-in for you.',
      yes: 'I agree, use the assistant',
      form: 'Use the form instead',
      fine: 'You can switch to the form at any time, even after you agree.',
      example: {
        h: 'For example',
        fills: 'Check-in assistant suggests',
        confirm: 'You confirm each answer before it’s saved',
        not: 'It’s an AI tool, not a doctor, nurse or staff member. It doesn’t give medical advice.',
      },
      uses: { h: 'What it looks at', p: 'Your Riverbend record and what you tell it.' },
      control: { h: 'You stay in control', lead: 'Nothing is sent until you’ve checked every answer.', p: 'It can get things wrong, so change anything or ask staff.' },
      data: {
        h: 'Your information',
        proposed: 'Proposed',
        p: 'Never sold or used to train AI. Only the answers you submit are kept.',
        actual: 'In this demo',
        actualText: 'Made-up patient only. What you type stays on this device. If you speak, your browser’s speech service turns it into text. Live AI is off.',
        actualLive: 'Live AI is on: what you type or say is sent to Anthropic, the company behind Claude, to suggest answers. Use the made-up patient only.',
      },
      howLabel: 'How the assistant works',
    },
    title: 'About the check-in assistant',
    layer1: [
      ['What it is',       'An AI assistant that helps you fill in this form. It is not a doctor, nurse, or staff member.'],                      // D1 D2
      ['What it does',     'It understands answers in your own words, fills in several fields at once, and remembers what you’ve said.'],        // D3
      ['What it can’t do', 'It may misunderstand an answer. You can review and correct proposed updates before submitting. It doesn’t give medical advice or make decisions about your care.'], // D4 D5
      ['What it uses',     'Your Riverbend record from your last visit, and what you say or type here.'],                                     // D6
      ['Your control',     'Every answer shows where it came from. Change anything, go back a step, or ask staff. Nothing is sent until you submit.'], // D8 D19
      ['Your choice',      'The assistant is optional. You can check in without it, or switch at any time. Your visit is the same either way.'], // D9 D10
    ],
    /* Two kinds of data (D17) */
    dataKinds: {
      title: 'What’s kept and what’s deleted',
      tag: 'Proposed',
      kept: { h: 'Kept by Riverbend', p: 'The answers you confirm and submit. They become part of your health record, like a paper form.' },
      temp: { h: 'Temporary, then deleted', p: 'This conversation, voice recordings, and the assistant’s working notes. Used only to fill in your form, then deleted once you submit.' },
    },
    example: {
      title: 'How it helps',
      // Shruthi's own scenario (12/17): no phone number is given for Molene, so none is filled in
      quote: `My daughter, ${S.newContact.first} ${S.newContact.last}, is my new emergency contact.`,
      fields: [['Emergency contact', `${S.newContact.first} ${S.newContact.last}`], ['Relationship', S.newContact.rel], ['Their phone', 'Not given yet. Staff will ask']],
      caption: 'One answer fills two fields and notes what’s still needed. Later questions build on it, so you don’t repeat yourself or tap into each box.',
    },
    detailsLabel: 'Privacy details',
    details: [
      { h: 'What the assistant sees',
        p: 'Your clinic record from your last visit and what you share during check-in. In this prototype, the record is made up.' },             // D6
      { h: 'Who sees your answers', tag: 'Proposed',
        p: 'Only Riverbend staff who need them for your visit. Staff see your confirmed answers, not this conversation.' },                    // D20
      { h: 'If you use voice',
        p: 'Your browser turns speech into text with its own online speech service (in Chrome, Google’s). In a real clinic, that service would need a contract with Riverbend that requires deleting recordings after use. You can type or tap instead.' }, // D17
      { h: 'What this prototype actually does',
        p: 'It runs only in your browser. Nothing is saved or sent to a server, except speech-to-text if you use voice, and what you type or say if Live AI is turned on in Accessibility settings (it then goes to Anthropic, the company behind Claude). Closing or refreshing the page clears everything. Submitting is simulated, and no health record system is connected.' }, // D14 D21
      { h: 'What this choice is not',
        p: 'Choosing the assistant is not consent to treatment, and it doesn’t replace Riverbend’s Notice of Privacy Practices. You’ll see both in section 11.',
        link: { label: 'Read the Notice of Privacy Practices', doc: 'privacy' } },                                                             // D12
      { h: 'Questions',
        p: 'Ask staff at any time. For an emergency, call 911.' },                                                                            // D13
    ],
  };

  /* ── Label key: where each answer came from and where it stands (D19) ── */
  const LABELS = {
    title: 'What the labels mean',
    groups: [
      { h: 'Where it came from', rows: [
        ['record', 'From your record at your last visit. These answers have no label until you confirm them.'],
        ['card', 'Read from the photo of your insurance card.'],
        ['said', 'New since your last visit: suggested by the Check-in assistant from what you said or typed, or just entered by you. A line under it says which.'],
      ] },
      { h: 'Needs your check', rows: [
        ['check', 'Look at this before you confirm it.'],
        ['unreadable', 'The Check-in assistant couldn’t read or understand this clearly. Check it or say it another way.'],
        ['conflict', 'What you said is different from your record.'],
      ] },
      { h: 'Confirmed', rows: [
        ['confirmed', 'You approved this. If the assistant added or changed it, a line under the answer says so.'],
      ] },
      { h: 'For staff', rows: [
        ['desk', 'You weren’t sure. The front desk will go over it with you.'],
        ['nurse', 'Your nurse will go over it with you.'],
      ] },
      { h: 'Still to do', rows: [
        ['empty', 'There’s no answer yet.'],
      ] },
    ],
  };

  /* ── Sections ────────────────────────────────────────────────── */
  // staff: who checks an "I'm not sure" answer. minutes: shown as "About N minutes left".
  const SECTIONS = [
    { id: 'welcome',   n: 1,  title: 'Welcome and privacy',       minutes: 7, staff: 'desk',
      caption: `${S.visit.type} on ${S.visit.day} at ${S.visit.time} with ${S.visit.clinician}` },
    { id: 'personal',  n: 2,  title: 'Personal information',      minutes: 6, staff: 'desk',
      caption: COPY.lastVisitCaption, done: 'Personal information confirmed.',
      summary: (s) => `${s.v('personal.legalFirst')} ${s.v('personal.legalLast')}, ${s.v('personal.dob')}, ${s.v('personal.language')}` },
    { id: 'contact',   n: 3,  title: 'Contact',                   minutes: 5, staff: 'desk',
      caption: COPY.lastVisitCaption, done: 'Contact information confirmed.',
      summary: (s) => `Emergency contact: ${s.v('contact.ecName')} (${(s.v('contact.ecRel') || '').toLowerCase()})` },
    { id: 'insurance', n: 4,  title: 'Insurance and billing',     minutes: 4, staff: 'desk',
      caption: `From your ${S.visit.lastVisit} visit, checked against your new card.`, done: 'Insurance confirmed.',
      summary: (s) => `${s.v('insurance.company')}, ${s.v('insurance.plan')}` },
    { id: 'reason',    n: 5,  title: 'Reason for visit',          minutes: 4, staff: 'nurse',
      caption: 'Visit type from your booking.', done: 'Reason for visit added.',
      summary: (s) => (s.v('reason.symptom1') ? 'Annual physical, hand tremor' : 'Annual physical') },
    { id: 'symptoms',  n: 6,  title: 'Symptoms and screening',    minutes: 3, staff: 'nurse',
      caption: 'From your reason for visit.', done: 'Symptoms and screening done.',
      summary: (s) => (s.v('symptoms.symptom1') ? `Hand tremor, ${(s.v('symptoms.onset') || '').toLowerCase()}` : 'Screening answered') },
    { id: 'history',   n: 7,  title: 'Health history',            minutes: 3, staff: 'nurse',
      caption: 'Conditions from your clinic record.', done: 'Health history confirmed.',
      summary: (s) => { const c = s.list('history').filter((f) => (f.kind === 'condition') && f.condState !== 'gone' && f.value).length; const g = s.list('history').filter((f) => f.kind === 'surgery' && f.value).length; return `${c} condition${c === 1 ? '' : 's'}${g ? `, ${g} surger${g === 1 ? 'y' : 'ies'}` : ''}`; } },
    { id: 'allergies', n: 8,  title: 'Allergies',                 minutes: 2, staff: 'nurse',
      caption: 'Allergies are only saved after you confirm them.', done: 'Allergies done.',
      summary: () => 'Penicillin' },
    { id: 'meds',      n: 9,  title: 'Medications',               minutes: 2, staff: 'nurse',
      caption: 'From your clinic record.', done: 'Medications confirmed.',
      summary: (s) => `${s.count('meds')} medicines` },
    { id: 'family',    n: 10, title: 'Family and social history', minutes: 1, staff: 'nurse',
      caption: 'Family history and habits.', done: 'Family and social history added.',
      summary: () => 'Mother, father, lifestyle' },
    { id: 'consents',  n: 11, title: 'Consents and documents',    minutes: 1, staff: 'desk',
      caption: 'Only you can agree to these.', done: 'Consents done.',
      summary: (s) => { const d = ['privacy', 'treatment', 'financial', 'release'].map((k) => s.list('consents').find((f) => f.key === k) || {}); const ok = d.filter((f) => f.value != null).length; const wait = d.filter((f) => f.docQ).length; return `${ok} of 4 documents agreed${wait ? ` · ${wait} not agreed yet` : ''}`; } },
    { id: 'review',    n: 12, title: 'Review and submit',         minutes: 0, staff: 'desk' },
  ];

  /* ── Documents for "Read the full text"  TO CONFIRM (sample wording) ── */
  const DOCS = {
    privacy:    { title: 'Notice of privacy practices', body: 'Sample document. In a real clinic, the full notice of privacy practices would appear here.' },
    treatment:  { title: 'Consent to treatment', body: 'Sample document. In a real clinic, the full consent to treatment would appear here.' },
    financial:  { title: 'Financial responsibility', body: 'Sample document. In a real clinic, the full financial policy would appear here.' },
    release:    { title: 'Release of health information', body: 'Sample document. In a real clinic, the full release form would appear here.' },
    behavioral: { title: 'Behavioral health sharing', body: 'Sample document. In a real clinic, the full sharing agreement would appear here.' },
  };

  /* Consents: review each document, and questions about one (12/16).
   * Answers only restate each document's summary above. TO CONFIRM with the clinic. */
  const DOCQ = {
    copy: {
      progress: (n, t, w) => `${n} of ${t} agreed${w ? ` · ${w} question${w === 1 ? '' : 's'} saved, not agreed yet` : ''}`,
      open: 'Open and review',
      reopen: 'Open again',
      close: 'Close',
      sample: 'Sample document for this prototype. In a real clinic, the full text would appear here.',
      summary: 'In short',
      agree: 'I agree',
      ack: 'I’ve read it',
      question: 'I have a question',
      agreed: 'Agreed',
      read: 'Read',
      undo: 'Change my answer',
      remaining: (list) => `Still to review: ${list}. Open each one to agree to it or ask a question.`,
      oneEach: 'Each document needs its own answer. Open one to read it, then tap “I agree”.',
      openFirst: 'Open the document you have a question about, then tap “I have a question”.',
      ask: (title) => `What’s your question about the ${title.charAt(0).toLowerCase() + title.slice(1)}?`,
      askHint: { assistant: 'Tap a common question, or type yours. You can also tap Speak.', form: 'Tap a common question, or type yours.' },
      common: 'Common questions',
      askLabel: 'Your question',
      askSend: 'Ask',
      cancel: 'Cancel',
      youAsked: (q) => `You asked: “${q}”`,
      thinking: 'Reading the document…',
      noAnswer: 'I can’t answer that from this document. Staff can.',
      formNoAnswer: 'Staff can answer this one.',
      by: { sim: 'Simulated assistant · from this document’s summary', live: 'Live AI (Claude) · from this document’s summary',
        liveDown: 'The live AI didn’t respond, so this is the simulated answer.', form: 'From the clinic’s summary of this document' },
      answered: 'That answers my question',
      another: 'Ask something else',
      back: 'Back to the documents',
      staff: {
        home: { btn: 'Save my question for staff', next: 'Staff will go over it with you when you arrive. Until then, this document isn’t agreed. You can keep going with the rest of check-in.',
          pill: 'Question saved', row: 'Not agreed yet. Staff will go over your question when you arrive.', note: 'Saved for when you arrive.' },
        clinic: { btn: 'Ask staff to come help', next: 'Someone from the front desk will come to you. Until then, this document isn’t agreed. You can keep going with the rest of check-in while you wait.',
          pill: 'Staff asked', row: 'Not agreed yet. Someone from the front desk is coming to help.', note: 'Staff were asked to come help.', demo: 'Demo: no one is actually notified.' },
      },
      notAgreed: 'Not agreed yet',
    },
    // Common questions per document, and the answers the simulated assistant gives (from the summary only)
    privacy: { chips: ['Am I agreeing to anything?', 'Who can see my information?'], answers: [
      [/\b(agree|agreeing|sign|consent|permission|have to|must|required)\b/, 'No. This one only asks you to confirm you’ve read it. It doesn’t ask for your permission.'],
      [/\b(who|see|share|sell|use|protect|private|privacy|safe)\b/, `This notice explains how ${S.clinic.short} uses and protects your health information. The details are in the full notice, and staff can walk you through it.`]] },
    treatment: { chips: ['Can I still say no to a test?', 'What am I agreeing to?'], answers: [
      [/\b(say no|refuse|decline|don'?t want|change my mind|stop|optional|skip)\b/, 'Yes. Agreeing lets the clinic examine and treat you at today’s visit, and you can still say no to any test or treatment.'],
      [/\b(what|mean|cover|agreeing|include|for)\b/, 'It lets the clinic examine and treat you at today’s visit. You can still say no to any test or treatment.']] },
    financial: { chips: ['What will I have to pay?', 'What if I can’t afford it?'], answers: [
      [/\b(afford|payment plan|assistance|can'?t pay|struggle)\b/, 'Staff can explain your options. This summary doesn’t list them, so it’s a good one to ask staff.', true],
      [/\b(pay|cost|costs|price|copay|copays|bill|owe|how much|money|insurance)\b/, 'You agree to pay costs your insurance doesn’t cover, such as copays. This summary doesn’t list amounts, so staff can tell you what applies to you.']] },
    release: { chips: ['Who will you share it with?', 'Can I limit what’s shared?'], answers: [
      [/\b(who|share|send|insurance|providers?|see|why)\b/, `${S.clinic.short} can share the health information needed for your care and billing with your insurance and other providers treating you.`]] },
    any: [[/\b(what is this|what does (this|it) mean|explain|in plain|summary)\b/, null]],   // null: answer with the summary
  };

  /* What an answer means in other words (read by the assistant, never shown).
   * Text is lower-case with straight apostrophes. Negation is handled by the engine. */
  const ALLRIGHT = /\b(that'?s (all )?(right|correct)|looks? (right|good|correct|fine)|it'?s (all )?(right|correct|good|fine|accurate)|all (good|set|right|correct)|still (right|correct|good|accurate|the same)|up to date|accurate|perfect|it matches|matches)\b/;
  const CHANGED = /\b(changed|change|different|wrong|incorrect|out of date|outdated|moved|switched|update|fix|not right|isn'?t right|misspelled|typo)\b/;

  /* ── Shruthi's story: what the sample answers may say  NEW 12/17 ──
   * Only what the "Meet Shruthi Jainav" page and her record establish: her hand tremors are
   * getting worse; her daughter Molene Jainav is her new emergency contact; propranolol went
   * from 20 to 40, and she started vitamin D and ibuprofen. Anything the scenario doesn't give
   * (Molene's phone number, the new doses, falls, mood, family history…) is never invented:
   * the samples say she isn't sure, and it goes to staff. Each piece is written once and reused,
   * so a sample never contradicts what she already said. */
  const NC = S.newContact;
  const NO_PHONE = 'Not given yet';
  const STORY = {
    tremor: {
      text: 'My hand tremors have been getting worse.',
      set: {
        'reason.inWords':    { value: 'Yearly checkup. Hand tremors getting worse.', status: 'said' },
        'reason.symptom1':   { value: 'Hand tremor, getting worse', status: 'said' },
        'symptoms.symptom1': { value: 'Hand tremor, getting worse', status: 'said' },
      },
    },
    meds: {
      text: 'I take 40 of propranolol now instead of 20, and I’ve started vitamin D and ibuprofen.',
      set: {
        'meds.propranolol': { value: 'Propranolol 40', status: 'check', group: 'Change you reported', note: 'On your record: 20 mg, twice a day. You said “40.”', medState: 'changed', change: { dose: '40', often: '', since: '' } },
        'meds.vitaminD':    { value: 'Vitamin D', status: 'said', group: 'New' },
        'meds.ibuprofen':   { value: 'Ibuprofen', status: 'said', group: 'New' },
      },
    },
    contact: {
      text: `My daughter, ${NC.first} ${NC.last}, is my new emergency contact.`,
      set: {
        'contact.ecName':  { value: `${NC.first} ${NC.last}`, status: 'said', note: 'On record: Sam Jainav (spouse). Staff will update your record after check-in.' },
        'contact.ecRel':   { value: NC.rel, status: 'said' },
        'contact.ecPhone': { value: NO_PHONE, status: 'desk', note: `You didn’t give ${NC.first}’s phone number. The front desk will ask for it.` },
      },
    },
  };
  const said = (...parts) => [{ set: Object.assign({}, ...parts.map((p) => p.set)) }];
  const VISIT = { fill: { 'reason.inWords': 'Annual checkup' } };   // no symptom given: the visit is the checkup
  const OPEN_AFTER = 'Next, let’s go through your record. Each update is marked where it belongs.';
  // Steps where the scenario doesn't say what the answer is (the listening box says so)
  const SAY_OPEN = ['symptoms.daily', 'symptoms.falls', 'symptoms.mood', 'history.hospital',
    'family.ask', 'family.habits', 'family.siblings', 'consents.directive', 'consents.behavioral'];

  /* Reusable answers */
  const notSure = (label = 'I’m not sure') => ({ label, style: 'link', intent: 'unsure', do: ['unsure'] });
  const askStaff = { label: 'Ask staff a question', style: 'link', intent: 'staff', do: ['staff'] };

  /* Behavioral health sharing (12/16) · TO CONFIRM with the clinic: what is shared, and how approval is confirmed.
   * Everyone gets a quick first question; only "Yes, I do" leads to the explanation and a separate approve / decline. */
  const BH = {
    lead: 'Last question before you review. It’s optional.',
    tag: 'Optional · Your choice',
    question: 'Do you see a therapist, counselor or psychiatrist outside Riverbend?',
    what: 'If you do, Riverbend can share your records from this clinic with them, so your care is coordinated. Nothing is shared unless you approve it.',
    why: 'Saying no doesn’t affect your care here.',
    noValue: 'No outside provider',
    review: {
      title: 'Before you decide',
      rows: [
        ['What would be shared', 'Your records from Riverbend: visit notes, diagnoses, medicines and test results.'],
        ['With whom', ''],
        ['Why', 'So they and your Riverbend care team can coordinate your care.'],
        ['Your choice', 'It’s optional. Saying no doesn’t affect your care here.'],
      ],
      whoDefault: 'The therapist, counselor or psychiatrist you see outside Riverbend.',
      nameLabel: 'Who do you see? (optional)',
      nameHint: { assistant: 'Type or say their name or practice. Staff will confirm it.', form: 'Their name or practice. Staff will confirm it.' },
      namePh: 'For example: Lakeside Counseling',
      nameAdd: 'Add',
      nameChange: 'Change',
      next: 'If you approve, staff will confirm the details with you at your visit. Staff can also tell you how to change it later.',
    },
    whoShort: 'the therapist, counselor or psychiatrist you see',
    approved: (who) => `You approved sharing your Riverbend records with ${who}.`,
    approvedNext: 'Staff will confirm the details with you at your visit.',
    declined: 'Not shared.',
    declinedNext: 'Your care here isn’t affected.',
    undo: 'Change my answer',
    notDecided: 'Choose whether to share your records, or answer “No” above.',
    typedUnsure: 'To decide, tap “Yes, share my records” or “No, don’t share”. To add who you see, type their name. Staff can also answer questions at your visit.',
    flagTitle: 'Behavioral health sharing approved',
    note: (who) => `With ${who}. Confirm the details with the patient.`,
  };

  /* Advance directive (12/16) · TO CONFIRM with the clinic: who is asked, and what staff do with a request.
   * Asked at yearly checkups, and skipped when the record already says the patient has one. */
  const AD = {
    ask: (s) => /annual|yearly|physical|check-?up|wellness/i.test(s.visitType()) && s.rec('consents.directive') !== 'Has one',
    lead: 'Since this is your yearly checkup, Riverbend also asks about planning ahead for your care.',
    question: 'Do you have an advance directive?',
    what: 'An advance directive is a document that says what care you’d want, and who can decide for you, if you couldn’t speak for yourself.',
    why: 'Riverbend asks so your care team can follow your wishes. You don’t need one to be seen today.',
    value: 'Would like information',
    flagTitle: 'Advance directive information',
    info: {
      title: 'About advance directives',
      points: [
        'It can name a person to make health decisions for you if you can’t.',
        'It can say which treatments you would or wouldn’t want.',
        'Having one is your choice. You can decide later.',
      ],
      more: 'Learn more',
      morePoints: [
        'Two common kinds are a living will (the care you’d want) and a health care power of attorney (the person who decides for you).',
        'If you already have one, bring a copy so it can be added to your record.',
        'Staff can give you information and explain what applies where you live.',
      ],
      save: 'Save my request for staff',
      ask: 'Ask staff a question',
    },
    // Before saving: what will happen once they save (nothing is recorded yet)
    next: {
      home: 'When you save it, it stays with your check-in, and staff will give you information when you arrive.',
      clinic: 'When you save it, it stays with your check-in, and someone from the front desk will bring you information before your visit.',
    },
    askNext: {
      home: 'When you save it, staff will answer it when you arrive.',
      clinic: 'When you save it, someone from the front desk will answer it before your visit.',
    },
    demo: 'Demo: no one is actually notified.',
    askQ: 'What would you like to ask about advance directives?',
    askHint: {
      assistant: 'The assistant doesn’t answer these. Staff will. Tap a common question, type yours, or tap Speak.',
      form: 'Staff will answer it. Tap a common question or type yours.',
    },
    chips: ['Do I need one?', 'How do I make one?', 'Can my family decide for me?'],
    askLabel: 'Your question',
    askSave: 'Save my question for staff',
    cancel: 'Cancel',
    saved: 'Saved for staff',
    yourQ: (q) => `Your question: “${q}”`,
    savedNext: {
      home: 'Staff will give you information when you arrive.',
      homeQ: 'Staff will answer it and give you information when you arrive.',
      clinic: 'Someone from the front desk will bring you information before your visit.',
      clinicQ: 'Someone from the front desk will answer it and bring you information before your visit.',
    },
    listed: 'It’s listed under “For staff” on your summary.',
    undo: 'Change my answer',
    notSaved: 'Your request isn’t saved yet. Tap “Save my request for staff”, or choose an answer.',
    note: (q, where) => `${q ? `Asked: “${q}”` : 'Would like information.'} ${where === 'clinic' ? 'Front desk asked to bring information.' : 'Give information on arrival.'}`,
  };

  /* Clarifying questions used from two places */
  const unitStep = (id, next) => ({ id, inline: true, section: 'meds', clarify: true,
    when: (s) => s.status('meds.propranolol') === 'check',
    focus: ['meds.propranolol'],
    eyebrow: 'Propranolol',
    question: 'You mentioned taking “40” of propranolol. Did you mean 40 mg?',
    hint: 'Your record lists 20 mg. Please confirm the dose you currently take. Your care team will review any difference.',
    answers: [
      { label: 'Yes, 40 mg', intent: 'yes', means: [/\b(40|forty)\b(?! ?(mcg|micro|units?))/, /\b(mg|milligrams?)\b/], do: [{ set: { 'meds.propranolol': { value: 'Propranolol 40 mg', status: 'said', note: 'On your record: 20 mg, twice a day. How often you take it now wasn’t given.', change: { dose: '40 mg', often: '', since: '' } } } }] },
      { label: 'No, a different dose', intent: 'change', means: [/\b(different dose|micrograms?|mcg|units?|(?!40\b)\d{1,4})\b/], do: [{ edit: 'meds.propranolol', placeholder: 'Dose and how often' }] },
      { label: 'I’m not sure', style: 'link', intent: 'unsure', do: [{ flag: ['meds.propranolol'], to: 'nurse', note: 'On your record: 20 mg. You weren’t sure of the new dose.' }] },
    ],
    next,
  });
  const dosesStep = (id, next) => ({ id, section: 'meds', clarify: true,
    when: (s) => !!s.v('meds.vitaminD') && !/\d/.test(s.v('meds.vitaminD')),
    focus: ['meds.vitaminD', 'meds.ibuprofen'],
    eyebrow: 'New medicines',
    question: 'How much vitamin D and ibuprofen do you take?',
    hint: 'Check the bottles if you have them with you.',
    answers: [notSure()],
    // The scenario gives no doses for the new medicines: the sample says so, and the nurse checks (12/17)
    samples: [
      { text: 'I’m not sure of the doses. I don’t have the bottles with me.',
        do: [{ flag: ['meds.vitaminD', 'meds.ibuprofen'], to: 'nurse', note: 'Dose not given yet. Your nurse will check it with you.' }] },
    ],
    next,
  });

  /* ── Steps, in order ─────────────────────────────────────────── */
  const STEPS = [

    /* 1 · Welcome and privacy (F-01)  NEW wording: AI disclosure redesign.
     * ONE acknowledgment (D18): choosing the assistant is the explicit opt-in.
     * Two equal choices, nothing preselected, no "recommended" styling (D9, D11). */
    { id: 'welcome.start', section: 'welcome', noKeep: true,
      lead: ['Hi, I’m Riverbend’s check-in assistant. I’m an AI tool, not a person.'],
      eyebrow: 'Welcome',
      question: 'How would you like to check in today?',
      hint: 'Choosing the assistant means you agree to how it works. You only need to agree once.',
      choices: true,
      answers: [
        { label: 'Use the assistant', desc: 'I agree to how it works. I’ll answer in my own words and confirm what it fills in.', intent: 'yes', next: 'chat.who' },
        { label: 'Continue without the assistant', desc: 'I’ll fill in the form myself. Same questions, no AI.', intent: 'no', do: ['manual'] },
        { label: 'What can the assistant do?', style: 'link', intent: 'about', do: ['about'] },
        askStaff,
      ],
    },

    /* Chat · who is answering (companion)  NEW */
    { id: 'chat.who', inline: true, section: 'welcome', noKeep: true,
      eyebrow: 'Getting started',
      question: 'Are you completing this check-in yourself or with someone’s help?',
      hint: `If someone is helping you, I’ll note who answered. Only ${S.patient.first} can agree to consents.`,
      answers: [
        { label: `I’m ${S.patient.first}`, intent: 'yes', do: [{ helper: null }], next: 'chat.open' },
        { label: 'I’m helping someone', intent: 'change', next: 'chat.helper' },
      ],
      next: 'chat.open',
    },
    { id: 'chat.helper', inline: true, section: 'welcome', noKeep: true,
      eyebrow: 'Getting started',
      question: `What is your name, and how are you related to ${S.patient.first}?`,
      hint: 'Tap one, or tell me your name and how you know them.',
      answers: [
        { label: 'Son or daughter', do: [{ helper: { rel: 'Son or daughter' } }] },
        { label: 'Spouse or partner', do: [{ helper: { rel: 'Spouse or partner' } }] },
        { label: 'Caregiver', do: [{ helper: { rel: 'Caregiver' } }] },
        { label: 'Other family or friend', do: [{ helper: { rel: 'Family or friend' } }] },
      ],
      samples: [{ text: `I’m ${NC.first}, ${S.patient.first}’s daughter.`, do: [{ helper: { name: NC.first, rel: NC.rel } }] }],
      next: 'chat.open',
    },

    /* Chat · one open question first. One answer can fill many fields; then only what's unclear is asked.  NEW */
    { id: 'chat.open', section: 'reason', listSec: 'welcome', freeText: true, keepAs: 'reason.inWords',
      eyebrow: 'What’s changed',
      question: (s) => (s.helper() ? `What’s changed for ${S.patient.first} since the last visit on ${S.visit.lastVisit}, and what brings them in today?`
        : `What’s changed since your last visit on ${S.visit.lastVisit}, and what brings you in today?`),
      hint: 'Say it in your own words, all at once if you like. I’ll fill in the form and only ask about what isn’t clear.',
      answers: [
        // After they've told me what changed, these become "That's everything for now" (and the link is hidden)
        { label: 'Nothing’s changed. Just my checkup', intent: 'no', do: [{ set: { 'reason.inWords': { value: 'Annual checkup', status: 'said' } } }],
          reported: { label: 'That’s everything for now', do: [] } },
        { label: 'I’m not sure what’s changed', style: 'link', intent: 'unsure', do: [{ set: { 'reason.inWords': { value: 'Annual checkup', status: 'said' } } }],
          leadAfter: 'No problem. I’ll show you your record so you can check it.', reported: false },
      ],
      // One chip with all three scenario changes (12/17). The `part` samples are never shown as chips:
      // they let the simulated assistant understand one or two of the changes said on their own.
      // The whole sample is understood by its parts, so a reply never gets a change it didn't mention.
      samples: [
        { text: `${STORY.tremor.text} ${STORY.meds.text} And ${STORY.contact.text.charAt(0).toLowerCase()}${STORY.contact.text.slice(1)}`,
          stream: true, byParts: true,
          do: said(STORY.tremor, STORY.meds, STORY.contact),
          leadAfter: OPEN_AFTER },
        { part: true, text: STORY.tremor.text, do: said(STORY.tremor), leadAfter: OPEN_AFTER },
        { part: true, text: STORY.meds.text, do: [...said(STORY.meds), VISIT], leadAfter: OPEN_AFTER },
        { part: true, text: STORY.contact.text, do: [...said(STORY.contact), VISIT], leadAfter: OPEN_AFTER },
        // Never shown or matched: lets the state gallery reach the last-name question (no surname given)
        { preset: true, presetFor: ['contact.ecLast'], text: `${STORY.tremor.text} And ${NC.first} is my new emergency contact.`,
          do: [...said(STORY.tremor), { set: { 'contact.ecName': Object.assign({}, STORY.contact.set['contact.ecName'], { value: `${NC.first} (last name needed)` }),
            'contact.ecRel': STORY.contact.set['contact.ecRel'], 'contact.ecPhone': STORY.contact.set['contact.ecPhone'] } }],
          leadAfter: OPEN_AFTER },
      ],
      next: 'record.details',
    },

    /* 3 · Who is the new emergency contact?  NEW */
    { id: 'contact.ecWho', section: 'contact', clarify: true, freeText: true,
      focus: ['contact.ecName', 'contact.ecRel', 'contact.ecPhone'],
      eyebrow: 'Emergency contact',
      question: 'Who is your new emergency contact?',
      hint: 'Tell me their name, how they’re related to you, and their phone number.',
      answers: [
        { label: 'Keep my current contact', style: 'link', intent: 'no', do: ['confirm'], next: 'insurance.check', means: [/\b(keep|same|sam|current|no change)\b/] },
      ],
      samples: [
        { text: STORY.contact.text, do: said(STORY.contact), next: 'contact.ecLast' },
      ],
      next: 'contact.ecLast',
    },

    /* 3 · Missing last name (F-03). No guessed surname. */
    { id: 'contact.ecLast', section: 'contact', clarify: true,
      when: (s) => /last name( needed|\?)/.test(s.v('contact.ecName') || ''),
      focus: ['contact.ecName', 'contact.ecRel', 'contact.ecPhone'],
      eyebrow: 'Emergency contact',
      question: 'You mentioned Molene as your new emergency contact. What’s her last name?',
      hint: 'I just need her last name before you review the change.',
      answers: [
        { label: 'Enter her last name', intent: 'change', do: [{ edit: 'contact.ecName', prefix: 'Molene ', placeholder: 'Last name' }] },
        { label: 'Confirm with staff later', intent: 'unsure', means: [/\b(staff|front desk)\b/],
          do: [{ flag: ['contact.ecName'], to: 'desk', note: 'Last name still needed. The front desk will ask.' }] },
      ],
      // Typing a single word here is treated as the last name.
      understandsLastName: true,
      next: 'contact.check',
    },

    /* 4 · Group number unreadable (F-04) */
    { id: 'insurance.group', section: 'insurance', clarify: true,
      lead: ['Your insurance plan and member ID match the information on file.'],
      focus: ['insurance.group'],
      cardCrop: 'Group number on your insurance card',
      eyebrow: 'Group number',
      question: `Is ${S.record.insurance.group.value} still your group number?`,
      hint: 'Your insurance card photo is unclear. Please confirm the group number from your last visit.',
      answers: [
        { label: 'Yes, that’s correct', intent: 'yes', do: ['confirm'], means: [ALLRIGHT] },
        { label: 'No, update group number', intent: 'change', do: [{ edit: 'insurance.group' }], means: [CHANGED] },
        { label: 'Retake photo', style: 'link', intent: 'retry', do: ['retake'], next: 'insurance.group', means: [/\b(retake|take (another|a new|it again|a picture|a photo)|photo|picture|scan)\b/] },
        notSure(),
      ],
      next: 'reason.onset',
    },

    /* 5 · When it started (F-05) */
    { id: 'reason.onset', inline: true, section: 'reason', clarify: true, keepAs: ['reason.onset', 'symptoms.onset'],
      when: (s) => !!s.v('symptoms.symptom1') && !s.v('reason.onset'),
      focus: ['reason.onset'],
      note: 'Also added to Symptoms and screening.',
      eyebrow: 'When it started',
      question: 'When did you first notice the shaking getting worse?',
      hint: `This helps ${S.visit.clinician} understand how it has changed.`,
      answers: [
        { label: 'A few weeks ago', do: [{ set: { 'reason.onset': { value: 'A few weeks ago', status: 'said' }, 'symptoms.onset': { value: 'A few weeks ago', status: 'said' } } }] },
        { label: 'A few months ago', do: [{ set: { 'reason.onset': { value: 'A few months ago', status: 'said' }, 'symptoms.onset': { value: 'A few months ago', status: 'said' } } }] },
        { label: 'I’m not sure', style: 'link', intent: 'unsure',
          do: [{ set: { 'reason.onset': { value: 'Not sure', status: 'said' }, 'symptoms.onset': { value: 'Not sure', status: 'said' } } }] },
      ],
      samples: [
        // The scenario says only that it got worse since the last visit: no invented date (12/17)
        { text: `Sometime since my last visit in June. I’m not sure exactly when.`,
          do: [{ set: { 'reason.onset': { value: `Since the last visit (${S.visit.lastVisit}), not sure exactly when`, status: 'said' }, 'symptoms.onset': { value: `Since the last visit (${S.visit.lastVisit}), not sure exactly when`, status: 'said' } } }] },
      ],
      next: 'symptoms.daily',
    },

    /* 6 · Daily life (F-06). Only if a symptom was mentioned. */
    { id: 'symptoms.daily', inline: true, section: 'symptoms', clarify: true, keepAs: 'symptoms.daily',
      when: (s) => !!s.v('symptoms.symptom1') && !s.v('symptoms.daily'),
      focus: ['symptoms.daily'],
      eyebrow: 'Daily life',
      question: 'How much does the shaking get in the way of everyday things, like dressing or eating?',
      answers: [
        { label: 'A little, now and then', do: [{ set: { 'symptoms.daily': { value: 'A little, now and then', status: 'said' } } }] },
        { label: 'Some, most days', do: [{ set: { 'symptoms.daily': { value: 'Some, most days', status: 'said' } } }] },
        { label: 'A lot, every day', do: [{ set: { 'symptoms.daily': { value: 'A lot, every day', status: 'said' } } }] },
        notSure(),
      ],
      next: 'symptoms.falls',
    },

    /* 6 · Falls  NEW · TO CONFIRM against the field inventory */
    { id: 'symptoms.falls', inline: true, section: 'symptoms', keepAs: 'symptoms.falls',
      focus: ['symptoms.falls'],
      eyebrow: 'Falls',
      question: 'Have you fallen in the past year?',
      hint: 'We ask everyone at yearly visits.',
      answers: [
        { label: 'No falls', intent: 'no', do: [{ set: { 'symptoms.falls': { value: 'No falls', status: 'said' } } }] },
        { label: 'Yes, I’ve fallen', intent: 'yes', do: [{ set: { 'symptoms.falls': { value: 'Yes', status: 'said' } } }] },
        notSure(),
      ],
      next: 'symptoms.mood',
    },

    /* 6 · Mood  NEW · TO CONFIRM against the field inventory */
    { id: 'symptoms.mood', inline: true, section: 'symptoms', keepAs: 'symptoms.mood',
      focus: ['symptoms.mood'],
      eyebrow: 'Mood',
      question: 'Over the past 2 weeks, how often have you felt down or lost interest in things?',
      hint: 'We ask everyone at yearly visits. Your answer goes only to your care team.',
      answers: [
        { label: 'Not at all', do: [{ set: { 'symptoms.mood': { value: 'Not at all', status: 'said' } } }] },
        { label: 'Several days', do: [{ set: { 'symptoms.mood': { value: 'Several days', status: 'said' } } }] },
        { label: 'More than half the days', do: [{ set: { 'symptoms.mood': { value: 'More than half the days', status: 'said' } } }] },
        { label: 'Nearly every day', do: [{ set: { 'symptoms.mood': { value: 'Nearly every day', status: 'said' } } }] },
        { label: 'I’d rather talk to my nurse', style: 'link', intent: 'unsure', do: ['unsure'] },
      ],
      next: 'history.confirm',
    },

    /* 7–8 · Your health record: conditions, allergies, surgeries, hospital stays  NEW
     * One answer when nothing is new. Follow-ups only for what's missing or doesn't match. */
    { id: 'history.confirm', section: 'history', yesNo: { yes: 0, no: 1 },
      focus: ['history.cond1', 'history.cond2', 'history.cond3', 'history.surgery', 'history.hospital'],
      eyebrow: 'Your record',
      question: 'Does everything in your health history look correct?',   // the section heading gives the context (12/17)
      hint: 'Tell me about anything new since your last visit: conditions, surgeries or hospital stays. Or tap “Something’s new or different” to update it.',
      answers: [
        { label: (s) => (s.unlocked() ? 'Done with my health record' : 'Yes, it’s correct'), intent: 'yes',
          do: ['confirm', { fill: { 'history.surgery': 'None', 'history.hospital': 'None' } }], means: [ALLRIGHT] },
        { label: 'Something’s new or different', intent: 'change', do: [{ focusPick: 'history' }],
          means: [CHANGED, /\b(diagnosed|surgery|operation|had (my|a|an) [a-z]+ (out|removed|replaced)|new condition|hospital|broke|broken|fracture)\b/] },
        notSure(),
      ],
      samples: [
        { text: 'Yes, that’s all still right. Nothing new since my last visit.',
          do: ['confirm', { fill: { 'history.surgery': 'None', 'history.hospital': 'None' } }] },
        // Not shown as a chip, and not in Shruthi's story: used only by the f13 preset, to show what
        // happens when an answer doesn't match the record (12/17)
        { preset: true, presetFor: ['allergies.conflict'], text: 'Nothing new. And I don’t have any allergies.',
          do: ['confirm', { set: {
            'allergies.other': { value: 'None', status: 'said' },
            'allergies.penicillin': { status: 'conflict', note: 'You said “no allergies,” but your record lists this one.' } } }],
          next: 'history.hospital' },
        // Preset only (f12): the conditions confirmed, hospital stays not answered yet
        { preset: true, presetFor: ['history.hospital'], text: 'Yes, my conditions are still right.', do: ['confirm'], next: 'history.hospital' },
      ],
      next: 'history.hospital',
    },

    /* 7 · Hospital stays (F-07). Only if not answered yet. */
    { id: 'history.hospital', inline: true, section: 'history', clarify: true, keepAs: 'history.hospital',
      when: (s) => !s.v('history.hospital'),
      focus: ['history.hospital'],
      eyebrow: 'Hospital stays',
      question: (s) => (s.v('history.surgery') && s.v('history.surgery') !== 'None'
        ? 'Apart from that surgery, have you stayed overnight in a hospital?'
        : 'Have you ever stayed overnight in a hospital?'),
      answers: [
        { label: 'No hospital stays', intent: 'no', do: [{ set: { 'history.hospital': { value: 'None', status: 'said' } } }] },
        { label: 'Yes, I have', intent: 'yes', do: [{ pick: 'hospital' }] },
        { label: 'I don’t remember', style: 'link', intent: 'unsure', do: [{ set: { 'history.hospital': { value: 'Doesn’t remember', status: 'said' } } }] },
      ],
      next: 'allergies.conflict',
    },

    /* 8 · Answer doesn't match the record (F-08). Only when it doesn't. */
    { id: 'allergies.conflict', inline: true, section: 'allergies', clarify: true,
      when: (s) => s.status('allergies.penicillin') === 'conflict',
      focus: ['allergies.penicillin'],
      eyebrow: 'Penicillin',
      question: 'Your record lists a penicillin allergy that caused hives, but you said you have no allergies. Does this allergy still apply to you?',
      hint: 'Allergies decide which medicines are safe for you. If anything changed, a nurse will go over it with you.',
      answers: [
        { label: 'Yes, I’m still allergic', intent: 'yes', do: [{ set: { 'allergies.penicillin': { status: 'confirmed', note: null, allergyState: 'still' } } }],
          means: [/\bstill\b/, /\b(i'?m|i am) allergic\b/, /\b(it|that) (still )?(applies|is right|is correct)\b/, /\b(get|break out in|got) hives\b/] },
        { label: 'No, not anymore', intent: 'no', do: [{ flag: ['allergies.penicillin'], to: 'nurse', note: 'You said it no longer applies. Your record is unchanged until your nurse reviews it.' }],
          means: [/\b(not allergic|no longer|anymore|any more|outgrew|grew out|tested (negative|clear|fine)|doesn'?t apply|not anymore|was a mistake|wasn'?t really)\b/] },
        { label: 'I’m not sure', style: 'link', intent: 'unsure', do: [{ flag: ['allergies.penicillin'], to: 'nurse', note: 'You weren’t sure it still applies.' }] },
      ],
      next: 'allergies.check',
    },

    /* Allergies  NEW 12/16 (was part of history.confirm) */
    { id: 'allergies.check', section: 'allergies', yesNo: { yes: 0, no: 1 },
      focus: ['allergies.penicillin', 'allergies.other'],
      eyebrow: 'Allergies',
      question: 'Does your allergy list look correct?',
      hint: 'Tell me about any new allergies, or tap “Something’s new or different” to update the list.',
      answers: [
        { label: (s) => (s.unlocked() ? 'Done with allergies' : 'Yes, it’s correct'), intent: 'yes',
          do: (s) => (s.v('allergies.other') ? ['confirm'] : ['confirm', { fill: { 'allergies.other': 'No new allergies' } }]),
          means: [ALLRIGHT, /\b(no (new |other )?allergies|nothing new|same allergies|just (the )?penicillin|only (the )?penicillin)\b/] },
        { label: 'Something’s new or different', intent: 'change', do: [{ focusPick: 'history-allergy' }],
          means: [CHANGED, /\b(allergic to|allergy to|reaction to|reacted to|new allerg|rash from|hives from)\b/] },
        notSure(),
      ],
      next: 'meds.unit',
    },

    /* 9 · Medications (F-09, before listening) */
    { id: 'meds.ask', section: 'meds', yesNo: { yes: 0, no: 1 },
      focus: ['meds.lisinopril', 'meds.metformin', 'meds.propranolol', 'meds.vitaminD', 'meds.ibuprofen'],
      eyebrow: 'Your medicines',
      question: (s) => (s.v('meds.vitaminD') ? 'Does this list match what you take now, including your changes?' : 'Are you taking your medicines as listed?'),
      hint: 'Tell me what changed and anything else you take, including vitamins. Or tap “Some things changed” to update the list.',
      answers: [
        { label: (s) => (s.unlocked() ? 'Done with medicines' : s.v('meds.vitaminD') ? 'Yes, the list is right' : 'Yes, all as listed'), intent: 'yes', do: ['confirm'], next: 'family.ask',
          means: [ALLRIGHT, /\b(that'?s (everything|all of them|all)|as listed)\b/] },
        { label: 'Some things changed', intent: 'change', do: [{ focusPick: 'meds' }],
          means: [CHANGED, /\b(stopped|quit|started|no longer take|don'?t take|missing|forgot|also take|i take)\b/] },
        notSure(),
      ],
      // Only while the medicine changes haven't been reported yet (12/17); then the follow-ups ask what's unclear
      samples: [
        { text: STORY.meds.text, when: (s) => !s.v('meds.vitaminD'), do: said(STORY.meds), next: 'meds.unit' },
      ],
      next: 'family.ask',
    },

    /* 9 · Listening (F-09). The sample plays back a spoken answer. */
    { id: 'meds.listen', section: 'meds',
      focus: ['meds.lisinopril', 'meds.metformin', 'meds.propranolol', 'meds.vitaminD', 'meds.ibuprofen'],
      caption: 'From your clinic record. Updating as you speak.',
      listening: true,
      eyebrow: 'Medications',
      question: 'Are you taking your medicines as listed?',
      hint: 'Tell me what changed and anything else you take, including vitamins.',
      answers: [
        { label: 'I’m done', intent: 'yes', next: 'meds.unitB' },
      ],
      samples: [
        { text: STORY.meds.text,
          stream: true, // words appear one by one; fields fill in as they're heard
          do: said(STORY.meds) },
      ],
    },

    /* 9 · Unit check: never assume mg  NEW */
    unitStep('meds.unit', 'meds.doses'),
    unitStep('meds.unitB', 'meds.dosesB'),

    /* 9 · Doses of the new medicines  NEW */
    dosesStep('meds.doses', 'meds.ask'),
    dosesStep('meds.dosesB', 'meds.confirm'),

    /* Personal information (step list, form order 12/16). Contact and insurance follow as their own steps. */
    { id: 'record.details', section: 'personal', yesNo: { yes: 0, no: 1 },
      focus: ['personal.legalFirst', 'personal.legalLast', 'personal.dob', 'personal.sex', 'personal.language', 'personal.interpreter', 'personal.preferred'],
      eyebrow: 'Personal information',
      question: 'Is your personal information still correct?',
      hint: 'If anything changed, tap Something changed or tell me. If something’s wrong, staff can fix it for you.',
      answers: [
        { label: 'All correct', intent: 'yes', do: ['confirm'], means: [ALLRIGHT] },
        { label: 'Something changed', intent: 'change', do: ['update'], means: [CHANGED] },
        notSure(),
      ],
      next: 'contact.ecLast',
    },

    /* Contact  NEW 12/16 (was part of record.details) */
    { id: 'contact.check', section: 'contact', yesNo: { yes: 0, no: 1 },
      focus: ['contact.address', 'contact.phone', 'contact.email', 'contact.ecName', 'contact.ecRel', 'contact.ecPhone'],
      eyebrow: 'Contact',
      question: (s) => (s.v('contact.ecRel') === 'Daughter' ? 'Is your contact information correct, including your new emergency contact?' : 'Is your contact information still correct?'),
      hint: 'If anything changed, tap Something changed or tell me.',
      answers: [
        { label: 'All correct', intent: 'yes', do: ['confirm'], means: [ALLRIGHT] },
        { label: 'Something changed', intent: 'change', do: ['update'], means: [CHANGED] },
        notSure(),
      ],
      updateRoutes: { 'contact.ecName': 'contact.ecWho' },
      samples: [
        // Not reported yet: the new contact. Already reported: everything else is right; the phone is for the desk.
        { text: STORY.contact.text, when: (s) => s.v('contact.ecRel') !== NC.rel,
          do: ['confirm', ...said(STORY.contact)], next: 'stay' },
        { text: `Yes, that’s all right now. I don’t have ${NC.first}’s phone number with me.`,
          when: (s) => s.v('contact.ecRel') === NC.rel && s.v('contact.ecPhone') === NO_PHONE,
          do: ['confirm'] },
      ],
      next: 'insurance.check',
    },

    /* Insurance  NEW 12/16 (was part of record.details) */
    { id: 'insurance.check', section: 'insurance', yesNo: { yes: 0, no: 1 },
      focus: ['insurance.company', 'insurance.plan', 'insurance.memberId', 'insurance.policyholder', 'insurance.group'],
      eyebrow: 'Insurance',
      question: 'Is your insurance information still correct?',
      hint: 'If you have a new insurance card, you can scan it.',
      answers: [
        { label: 'All correct', intent: 'yes', do: ['confirm'], means: [ALLRIGHT] },
        { label: 'Something changed', intent: 'change', do: ['update'], means: [CHANGED] },
        { label: 'Scan my new insurance card', style: 'link', intent: 'retry', do: ['confirm', 'retake'], next: 'insurance.group',
          means: [/\b(scan|new (insurance )?card|different card|take a (picture|photo)|photo of (my|the) card)\b/] },
        notSure(),
      ],
      next: 'reason.onset',
    },

    /* 9 · Confirm the list (F-10) */
    { id: 'meds.confirm', section: 'meds', clarify: true, yesNo: { yes: 0, no: 1 },
      when: (s) => !!s.v('meds.vitaminD'),
      caption: 'Your nurse will also review this list.',
      focus: ['meds.lisinopril', 'meds.metformin', 'meds.propranolol', 'meds.vitaminD', 'meds.ibuprofen'],
      eyebrow: 'Medications',
      question: (s) => `Is this list of ${s.count('meds')} medicines correct?`,
      hint: (s) => (s.status('meds.ibuprofen') === 'nurse' ? 'The ibuprofen dose is marked for your nurse to check.' : null),
      answers: [
        { label: (s) => `Yes, confirm all ${s.count('meds')} medicines`, intent: 'yes', do: ['confirm'] },
        { label: 'I need to change a medicine', intent: 'change', do: ['update'] },
        notSure(),
      ],
      next: 'symptoms.falls',
    },

    /* 10 · Family and social history  NEW (question before F-11) */
    { id: 'family.ask', section: 'family',
      focus: ['family.mother', 'family.father', 'family.siblings', 'family.tobacco', 'family.alcohol'],
      eyebrow: 'Family and social history',
      question: 'Do either of your parents or any siblings have health conditions you’d like to report?',
      answers: [
        { label: (s) => (s.touched(['family.mother', 'family.father', 'family.tobacco', 'family.alcohol']) ? 'Done' : 'None that I know of'), intent: 'no',
          do: (s) => (s.touched(['family.mother', 'family.father', 'family.tobacco', 'family.alcohol']) ? ['confirm']
            : [{ set: { 'family.mother': { value: 'None known', status: 'said', picks: ['none'] }, 'family.father': { value: 'None known', status: 'said', picks: ['none'] }, 'family.siblings': { value: 'None known', status: 'said', picks: ['none'] } } }]),
          next: 'family.habits' },
        // Not sure: only the family history goes to the nurse; smoking and alcohol are still asked (12/17)
        { label: 'I’m not sure', style: 'link', intent: 'unsure',
          do: [{ flag: ['family.mother', 'family.father', 'family.siblings'], to: 'nurse', note: 'You weren’t sure of your family’s health history. Your nurse will go over it with you.' }],
          next: 'family.habits' },
      ],
      // No sample answer: Shruthi's scenario doesn't give her family history (12/17)
      next: 'family.siblings',
    },

    /* 10 · Habits, if not already answered  NEW */
    { id: 'family.habits', section: 'family', clarify: true,
      when: (s) => !s.v('family.tobacco'),
      focus: ['family.tobacco', 'family.alcohol'],
      eyebrow: 'Smoking and alcohol',
      question: 'Do you smoke or drink alcohol?',
      hint: 'Include anything you used to do.',
      answers: [
        { label: (s) => (s.touched(['family.tobacco', 'family.alcohol']) ? 'Done' : 'Neither'), intent: 'no',
          do: (s) => (s.touched(['family.tobacco', 'family.alcohol']) ? ['confirm']
            : [{ set: { 'family.tobacco': { value: 'Never smoked', status: 'said', habit: { use: 'Never' } }, 'family.alcohol': { value: 'None', status: 'said', habit: { use: 'None' } } } }]) },
        notSure('I’d rather not say'),
      ],
      next: 'family.siblings',
    },

    /* 10 · Siblings (F-11). Doesn't assume Shruthi has any. */
    { id: 'family.siblings', section: 'family', clarify: true,
      when: (s) => !s.v('family.siblings') && s.status('family.siblings') !== 'nurse',
      focus: ['family.siblings'],
      eyebrow: 'Brothers or sisters',
      question: 'Do any of your brothers or sisters have health conditions?',
      answers: [
        { label: (s) => (s.touched(['family.siblings']) ? 'Done' : 'None that I know of'), intent: 'no',
          do: (s) => (s.touched(['family.siblings']) ? ['confirm'] : [{ set: { 'family.siblings': { value: 'None known', status: 'said', picks: ['none'] } } }]) },
        { label: 'I don’t have siblings', style: 'link', do: [{ set: { 'family.siblings': { value: 'No siblings', status: 'said', picks: ['nosib'] } } }] },
        notSure(),
      ],
      next: 'consents.agree',
    },

    /* 11 · Four documents, each reviewed on its own (12/16). No blanket agreement: each one is opened
     * and gets its own "I agree" (privacy notice: "I've read it", an acknowledgement, not a consent),
     * or a question. A question the assistant can't answer is saved for staff (before arriving) or
     * staff are asked to come (at the clinic); that document stays not agreed. TO CONFIRM with the clinic. */
    { id: 'consents.agree', section: 'consents',
      focus: ['consents.privacy', 'consents.treatment', 'consents.financial', 'consents.release'],
      eyebrow: 'Consents and documents',
      question: 'Please review each document.',
      hint: (s) => (s.helper() ? `Only ${S.patient.first} can agree to these. ${S.patient.first}, open each one and tap “I agree”.`
        : 'Open each one to read it, then agree to it or ask a question first. Each document needs its own answer.'),
      docs: [
        { fid: 'consents.privacy', doc: 'privacy', ack: true, text: `How ${S.clinic.short} uses and protects your health information. You’re confirming you’ve read it.` },
        { fid: 'consents.treatment', doc: 'treatment', text: 'You agree to be examined and treated at today’s visit. You can still say no to any test or treatment.' },
        { fid: 'consents.financial', doc: 'financial', text: 'You agree to pay costs your insurance doesn’t cover, such as copays. Staff can explain your options.' },
        { fid: 'consents.release', doc: 'release', text: `${S.clinic.short} can share the health information needed for your care and billing with your insurance and other providers treating you.` },
      ],
      // Continue only checks that every document has its own answer; it never agrees to anything
      answers: [
        { label: 'Continue', intent: 'yes', do: ['docsDone'] },
      ],
      next: 'consents.directive',
    },

    /* 11 · Advance directive  NEW · TO CONFIRM wording */
    { id: 'consents.directive', inline: true, section: 'consents', ad: true,
      when: AD.ask,
      focus: ['consents.directive'],
      lead: [AD.lead],
      eyebrow: 'Advance directive',
      question: AD.question,
      answers: [
        { label: 'Yes, I have one', intent: 'yes', do: [{ set: { 'consents.directive': { value: 'Has one', status: 'said' } } }, 'adClear'],
          means: [/\b(living will|power of attorney|health ?care proxy|have one|i do)\b/] },
        { label: 'No, I don’t', intent: 'no', do: [{ set: { 'consents.directive': { value: 'Doesn’t have one', status: 'said' } } }, 'adClear'],
          means: [/\b(don'?t have|do not have|never (made|did|got|had) one|haven'?t (made|done|got) one)\b/] },
        { label: 'I’d like information about it', style: 'link', do: ['adInfo'] },
        // shown only after a request is saved
        { label: 'Continue', hidden: true, do: ['adDone'] },
      ],
      next: 'consents.behavioral',
    },

    /* 11 · Behavioral health sharing (optional)  NEW · TO CONFIRM wording */
    { id: 'consents.behavioral', inline: true, section: 'consents', bh: true,
      focus: ['consents.behavioral'],
      lead: [BH.lead],
      eyebrow: 'Behavioral health sharing',
      question: BH.question,
      answers: [
        { label: 'Yes, I do', intent: 'yes', do: ['bhGate'],
          means: [/\b(i do|i see (one|a|someone)|yes,? i (do|see))\b/] },
        { label: 'No', intent: 'no', do: [{ set: { 'consents.behavioral': { value: BH.noValue, status: 'said' } } }, 'bhClear'],
          means: [/\b(i don'?t|no one|nobody|not seeing|don'?t see)\b/] },
        askStaff,
        // the separate approve / decline step (shown after "Yes, I do")
        { label: 'Yes, share my records', hidden: true, do: ['bhApprove'], leadAfter: 'Sharing approved. Staff will confirm the details with you at your visit.' },
        { label: 'No, don’t share', hidden: true, do: [{ set: { 'consents.behavioral': { value: 'Declined', status: 'confirmed' } } }, 'bhClear'], leadAfter: 'Not shared. Your care here isn’t affected.',
          means: [/\b(rather not|prefer not|don'?t share|keep (it|them|my records) private)\b/] },
        { label: 'Continue', hidden: true, do: [] },
      ],
      next: 'review.submit',
    },

    /* 12 · Review and submit (F-13) */
    { id: 'review.submit', section: 'review', noKeep: true,
      lead: (s) => (s.missing().length ? [] : ['All sections checked.']),
      eyebrow: 'Review and submit',
      question: 'Please check your answers before you submit.',
      hint: (s) => (s.mode() === 'manual' ? 'Check what Riverbend would receive below.' : 'Here’s what changed since your last visit. Everything else is the same.'),
      answers: [
        { label: `Submit to ${S.clinic.short}`, intent: 'yes', do: ['submit'], next: 'done', means: [/\b(submit|send( it)?|go ahead|finish|i'?m done)\b/] },
        { label: 'Review a section first', intent: 'change', do: ['reviewMode'], means: [/\b(review|check|look|wait|hold on|not yet)\b/] },
      ],
    },

    /* Checked in (F-14) */
    { id: 'done', section: 'review', final: true,
      lead: ['Demo check-in complete.'],
      eyebrow: 'Next step',
      question: `No information has been sent to ${S.clinic.short}.`,
      hint: 'You can review the summary or finish.',
      answers: [
        { label: 'Done', intent: 'yes', do: ['restart'] },
        { label: 'View my answers', do: ['reviewMode'] },
      ],
    },
  ];

  /* ── What the clinic would receive (F-14). PROPOSED, not connected. ── */
  const HANDOFF = {
    title: 'What the clinic would receive',
    note: 'Illustrative mapping to HL7 FHIR US Core. Each entry is tagged as patient-entered, with the time. The conversation is not sent. Simulated data.',
    rows: [
      ['Allergies', 'AllergyIntolerance', 'Nurse reconciles, then saves'],
      ['Medications', 'MedicationRequest', 'Nurse reconciles, then saves'],
      ['Reason, symptoms', 'Encounter', `Shown to ${S.visit.clinician} first`],
      ['Consents', 'Consent', 'Stored with time agreed'],
    ],
  };

  /* ── Accessibility settings (4 categories, from spec board P4B-AS) ── */
  const A11Y = {
    title: 'Accessibility settings',
    button: 'Accessibility',
    done: 'Done',
    reset: 'Reset to default',
    footer: 'Changes apply right away. Your answers are kept. Settings reset when check-in ends.',
    tabs: [
      { id: 'display', label: 'Display and readability', settings: [
        { key: 'text', label: 'Text size', options: [['100', 'Default'], ['125', 'Large'], ['150', 'Larger'], ['200', 'Largest']] },
        { key: 'contrast', label: 'Contrast', desc: 'Darker text and stronger lines.', options: [['standard', 'Standard'], ['high', 'High']] },
        { key: 'theme', pending: true /* next step: dark theme tokens */, label: 'Color theme', desc: 'Dark is easier on the eyes in bright rooms for some people.', options: [['light', 'Light'], ['dark', 'Dark'], ['system', 'Match device']] },
      ] },
      { id: 'motor', label: 'Motor and touch', settings: [
        { key: 'buttons', label: 'Button size', desc: 'Bigger targets need less precision.', options: [['standard', 'Standard'], ['large', 'Large']] },
        { key: 'spacing', label: 'Spacing', desc: 'More room between answers and lines of text.', options: [['standard', 'Standard'], ['wide', 'Wide']] },
        { key: 'extraTime', label: 'Extra time', desc: 'Doubles the time before check-in asks if you’re still there.', options: [['off', 'Off'], ['on', 'On']] },
      ] },
      { id: 'voice', label: 'Voice and audio', settings: [
        { key: 'readAloud', label: 'Read questions aloud', desc: 'The assistant reads each question out loud.', options: [['off', 'Off'], ['on', 'On']] },
        { key: 'rate', label: 'Speaking speed', options: [['slow', 'Slower'], ['normal', 'Normal']] },
        { key: 'voiceInput', label: 'Speak your answers', desc: 'Show or hide the Speak button.', options: [['on', 'On'], ['off', 'Off']] },
        { key: 'liveAI', requires: 'liveUrl', label: 'Live AI (demo)', desc: 'Sends what you type or say to Anthropic’s API so a real model fills in the form. Use the fictional patient only.', options: [['off', 'Off'], ['on', 'On']] },
      ] },
      { id: 'demo', label: 'Demo', settings: [
        { key: 'where', label: 'Checking in from (demo)', desc: 'A real system would know this from the device. It changes what happens when you have a question about a document.', options: [['home', 'Before arriving'], ['clinic', 'At the clinic']] },
      ] },
      { id: 'layout', label: 'Layout and navigation', settings: [
        { key: 'side', pending: true /* not needed now each mode is full screen */, label: 'Assistant side', desc: 'Put the assistant on the side that’s easier to reach.', options: [['right', 'Right'], ['left', 'Left']] },
        { key: 'simplified', label: 'Simplified form', desc: 'Show only the section you’re on.', options: [['off', 'Off'], ['on', 'On']] },
        { key: 'motion', label: 'Reduce motion', desc: 'Turns off animations.', options: [['standard', 'Off'], ['reduce', 'On']] },
      ] },
    ],
  };

  const PHASES = [
    { id: 'start', label: 'Start' },
    { id: 'changed', label: 'Changes since last visit' },
    { id: 'record', label: 'Review your information' },
    { id: 'questions', label: 'Additional health questions' },
    { id: 'consents', label: 'Documents and permissions' },
    { id: 'review', label: 'Review and submit' },
  ];
  const PHASE_OF = { welcome: 'start', reason: 'changed', contact: 'changed', insurance: 'record', personal: 'record', history: 'record', allergies: 'record',
    meds: 'record', symptoms: 'questions', family: 'questions', consents: 'consents', review: 'review' };
  for (const st of STEPS) {
    st.phase = st.phase || PHASE_OF[st.section];
    if (['reason.onset', 'symptoms.daily', 'meds.unit', 'meds.doses', 'contact.ecLast', 'contact.ecWho'].includes(st.id)) st.phase = 'changed';
  }

  /* Example phrasings shown in the listening box, so people know how to word an answer.  NEW 12/17
   * In Shruthi's voice and true to her scenario (STORY above): nothing invented, nothing that
   * contradicts what she already said. A function gets the state, so the examples follow what's
   * already been reported. Steps the scenario doesn't cover (SAY_OPEN) say so and offer "not sure".
   * Each one is understood by the simulated assistant (checked by saytest.js); the live AI reads anything. */
  const SAY = {
    'chat.who':           [`It’s me, ${S.patient.first}.`, `I’m ${NC.first}. I’m helping my mom.`],
    'chat.helper':        [`I’m ${NC.first}, ${S.patient.first}’s daughter.`, 'I’m her daughter.'],
    'chat.open':          [STORY.tremor.text, STORY.meds.text, STORY.contact.text],
    'contact.ecWho':      [STORY.contact.text, `It’s my daughter, ${NC.first} ${NC.last}.`],
    'contact.ecLast':     [`Her last name is ${NC.last}.`, 'Let staff confirm it later.'],
    'insurance.group':    ['Yes, that’s still my group number.', 'I’m not really sure.'],
    'reason.onset':       ['Sometime since my last visit in June. I’m not sure exactly when.', 'I don’t know exactly when.'],
    'symptoms.daily':     ['I’m not sure how much.', 'I’d like to talk to the doctor about it.'],
    'symptoms.falls':     ['I don’t remember.', 'I’d rather talk to the nurse about that.'],
    'symptoms.mood':      ['I’d rather talk to my nurse about that.', 'I don’t know.'],
    'history.confirm':    ['Yes, that’s all still right. Nothing new since my last visit.', 'I’m not really sure.'],
    'history.hospital':   ['I don’t remember.', 'I’m not really sure.'],
    'allergies.conflict': ['Yes, I’m still allergic to penicillin.', 'I’m not really sure.'],
    'allergies.check':    ['Still just the penicillin.', 'I’m not really sure.'],
    'meds.ask':           (s) => (s.v('meds.vitaminD') ? ['Yes, that’s everything I take now.', 'I’m not really sure.'] : [STORY.meds.text, 'I’m not really sure.']),
    'meds.listen':        [STORY.meds.text, 'I’m done.'],
    'meds.unit':          ['Yes, 40 milligrams.', 'I’m not really sure.'],
    'meds.unitB':         ['Yes, 40 milligrams.', 'I’m not really sure.'],
    'meds.doses':         ['I’m not sure of the doses. I don’t have the bottles with me.', 'I don’t know the doses.'],
    'meds.dosesB':        ['I’m not sure of the doses. I don’t have the bottles with me.', 'I don’t know the doses.'],
    'record.details':     ['Yes, that’s all still correct.', 'I’m not really sure.'],
    'contact.check':      (s) => (s.v('contact.ecRel') !== NC.rel ? [STORY.contact.text, 'I’m not really sure.']
      : s.v('contact.ecPhone') === NO_PHONE ? [`Yes, that’s all right now. I don’t have ${NC.first}’s phone number with me.`, 'I’m not really sure.']
      : ['Yes, that’s all right now.', 'I’m not really sure.']),
    'insurance.check':    ['Yes, it’s all still correct.', 'I’m not really sure.'],
    'meds.confirm':       ['Yes, that’s everything I take now.', 'I’m not really sure.'],
    'family.ask':         ['I don’t know my family history.', 'I’m not really sure.'],
    'family.habits':      ['I’d rather not say.', 'I’m not really sure.'],
    'family.siblings':    ['I don’t know.', 'I’m not really sure.'],
    'consents.agree':     ['I’ve agreed to each one. Let’s continue.', 'I have a question about one of these.'],
    'consents.directive': ['I’m not sure. I’d like some information about it.'],
    'consents.behavioral':['I’d like to ask staff about this first.'],
    // While a field is open for editing, or a question or name is being asked
    edit:   (label) => `Say only the new ${label.charAt(0).toLowerCase() + label.slice(1)}.`,
    docAsk: ['Do I have to sign this today?', 'What does this cover?'],
    adAsk:  ['Do I need one?', 'How do I make one?'],
    bhName: ['Yes, share my records.', 'No, don’t share them.'],
  };


  CHECKIN.flow = { CHOOSE, PHASES, STATUS, COPY, WELCOME, LABELS, SECTIONS, DOCS, DOCQ, AD, BH, STEPS, HANDOFF, A11Y, SAY, SAY_OPEN, NO_PHONE };
})();
