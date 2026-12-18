/* Check-in+ · state presets
 * Each preset opens the prototype in one exact state: demo/?state=<id>
 * Used by the state gallery (states.html) and to export final mockups.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.presets = (function () {
  const E = () => CHECKIN.engine;
  const P = [];
  const add = (group, id, title, to, setup) => P.push({ group, id, title, to, setup });

  /* Main path: choose, then the assistant chat */
  add('Main path', 'f01', 'Choose: assistant or form', 'welcome.start');
  add('Main path', 'f01b', 'Before you use the assistant (page you agree to)', 'welcome.start', (e) => e.openAgree());
  add('Main path', 'f01c', 'Before you use the assistant: Privacy details pop-up', 'welcome.start', (e) => { e.openAgree(); e.openDoc('aiPrivacy', 'info-aiPrivacy'); });
  add('Main path', 'f01d', 'Before you use the assistant: How the assistant works pop-up', 'welcome.start', (e) => { e.openAgree(); e.openDoc('aiHow', 'info-aiHow'); });
  add('Main path', 'f02', 'Who’s answering today?', 'chat.who');
  add('Main path', 'f03', 'Opening question: what’s changed?', 'chat.open');
  add('Main path', 'f04', 'One answer filled many fields; clarifying: last name', 'contact.ecLast');
  add('Main path', 'f05', 'Clarifying: when it started', 'reason.onset');
  add('Main path', 'f06', 'Clarifying: daily life', 'symptoms.daily');
  add('Main path', 'f07', 'Clarifying: never assume the unit', 'meds.unit');
  add('Main path', 'f08', 'Clarifying: vitamin D dose', 'meds.doses');
  add('Main path', 'f09', 'Personal information', 'record.details');
  add('Main path', 'f09d', 'Personal information: date of birth, typed or chosen from lists', 'record.details', (e) => { e.answer(1); e.chooseField('personal.dob'); });
  add('Main path', 'f09e', 'Personal information: sex assigned at birth, 3 choices', 'record.details', (e) => { e.answer(1); e.chooseField('personal.sex'); });
  add('Main path', 'f09b', 'Contact, with the new emergency contact', 'contact.check');
  add('Main path', 'f09c', 'Insurance', 'insurance.check');
  add('Main path', 'f10', 'Insurance: group number unreadable', 'insurance.group');
  add('Main path', 'f11', 'Health history', 'history.confirm');
  add('Main path', 'f11b', 'Allergies', 'allergies.check');
  add('Main path', 'f12', 'Clarifying: hospital stays', 'history.hospital');
  add('Main path', 'f13', 'Allergies: doesn’t match record', 'allergies.conflict');
  add('Main path', 'f14', 'Medicines: what you said, ready to confirm', 'meds.ask');
  add('Main path', 'f15', 'Falls', 'symptoms.falls');
  add('Main path', 'f16', 'Family history', 'family.ask');
  add('Main path', 'f17', 'Consents: each document reviewed on its own', 'consents.agree');
  /* Consents (12/16): each document on its own; questions get an answer or a next step */
  add('Consents', 'k1', 'A document open: read it, then agree or ask', 'consents.agree', (e) => e.openDocRow('treatment'));
  add('Consents', 'k2', 'Asking a question about a document', 'consents.agree', (e) => { e.openDocRow('financial'); e.askDocStart('financial'); });
  add('Consents', 'k3', 'Question answered from the document', 'consents.agree', (e) => { e.askDocStart('treatment'); e.askDoc('Can I still say no to a test?', 'tap', true); });
  add('Consents', 'k4', 'Question for staff (before arriving)', 'consents.agree', (e) => { e.askDocStart('release'); e.askDoc('Can I limit what’s shared?', 'tap', true); });
  add('Consents', 'k5', 'Question for staff (at the clinic)', 'consents.agree', (e) => { e.setSetting('where', 'clinic'); e.askDocStart('release'); e.askDoc('Can I limit what’s shared?', 'tap', true); });
  add('Consents', 'k6', 'Question saved; it stays not agreed', 'consents.agree', (e) => { e.askDocStart('release'); e.askDoc('Can I limit what’s shared?', 'tap', true); e.deferDoc(); });
  add('Consents', 'k7', 'Back on the list: 3 agreed, 1 question saved', 'consents.agree', (e) => { e.agreeDoc('privacy'); e.agreeDoc('treatment'); e.agreeDoc('financial'); e.askDocStart('release'); e.askDoc('Can I limit what’s shared?', 'tap', true); e.deferDoc(); e.closeDocRow(); });
  add('Consents', 'k8', 'Continue before every document has an answer', 'consents.agree', (e) => { e.agreeDoc('privacy'); e.answer(0); });
  add('Consents', 'k9', 'Review: a document not agreed yet', 'consents.agree', (e) => { e.agreeDoc('privacy'); e.agreeDoc('treatment'); e.agreeDoc('financial'); e.askDocStart('release'); e.askDoc('Can I limit what’s shared?', 'tap', true); e.deferDoc(); e.closeDocRow(); e.answer(0); e.answer(1); e.answer(1); });
  add('Consents', 'k10', 'Form: each document on its own', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); e.openDocRow('privacy'); });
  add('Consents', 'k11', 'Form: a common question, written answer (no AI)', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); e.askDocStart('financial'); e.askDoc('What will I have to pay?', 'tap', true); });
  add('Consents', 'k12', 'Form: typed question goes to staff (at the clinic)', 'welcome.start', (e) => { e.answer(1); e.setSetting('where', 'clinic'); e.jumpTo('consents'); e.askDocStart('treatment'); e.askDoc('Will the doctor explain the risks first?', 'type'); });
  /* Advance directive (12/16): explained first; asked at yearly checkups unless already on file */
  const agreeAll = (e) => ['privacy', 'treatment', 'financial', 'release'].forEach((d) => e.agreeDoc(d));
  add('Advance directive', 'a1', 'The question, explained first', 'consents.directive');
  add('Advance directive', 'a2', '“I’d like information”: what it is, then choose', 'consents.directive', (e) => e.answer(2));
  add('Advance directive', 'a3', 'Learn more open', 'consents.directive', (e) => { e.answer(2); e.toggleTree('adMore'); });
  add('Advance directive', 'a4', 'Asking staff a question', 'consents.directive', (e) => { e.answer(2); e.adAskStart(); });
  add('Advance directive', 'a5', 'Request saved (before arriving)', 'consents.directive', (e) => { e.answer(2); e.adSave(); });
  add('Advance directive', 'a6', 'Question saved (at the clinic)', 'consents.directive', (e) => { e.setSetting('where', 'clinic'); e.answer(2); e.adAskStart(); e.adSave('Can my family decide for me?'); });
  add('Advance directive', 'a7', 'Review: the request is listed for staff', 'consents.directive', (e) => { e.answer(2); e.adSave('How do I make one?'); e.answer(3); e.answer(1); });
  add('Advance directive', 'a8', 'Form: the question, explained first', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); agreeAll(e); });
  add('Advance directive', 'a9', 'Form: “Would like information” opens the panel', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); agreeAll(e); e.adPick('Would like information'); });
  add('Advance directive', 'a10', 'Form: Save and continue before saving the request', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); agreeAll(e); e.adPick('Would like information'); e.manualNext(); });
  add('Advance directive', 'a11', 'Form: request saved', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); agreeAll(e); e.adPick('Would like information'); e.adSave(); });
  add('Advance directive', 'a12', 'Already on file: not asked (goes to the next question)', 'consents.agree', (e) => { Object.assign(e.state.fields['consents.directive'], { record: 'Has one', value: 'Has one', status: 'record', origin: 'record' }); agreeAll(e); e.answer(0); });
  add('Advance directive', 'a13', 'Not a yearly checkup: not asked', 'consents.agree', (e) => { e.state.visitType = 'Sick visit'; agreeAll(e); e.answer(0); });
  /* Behavioral health sharing (12/16): quick first question; explanation and a separate approve / decline */
  add('Behavioral health', 'b1', 'The question: optional, explained', 'consents.behavioral');
  add('Behavioral health', 'b2', '“Yes, I do”: what would be shared, with whom, why', 'consents.behavioral', (e) => e.answer(0));
  add('Behavioral health', 'b3', 'Provider named (optional)', 'consents.behavioral', (e) => { e.answer(0); e.setBhName('Lakeside Counseling'); });
  add('Behavioral health', 'b4', 'Approved: listed for staff to confirm', 'consents.behavioral', (e) => { e.answer(0); e.setBhName('Lakeside Counseling'); e.bhDecide('yes'); });
  add('Behavioral health', 'b5', 'Declined', 'consents.behavioral', (e) => { e.answer(0); e.bhDecide('no'); });
  add('Behavioral health', 'b6', 'Form: the question', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); ['privacy', 'treatment', 'financial', 'release'].forEach((d) => e.agreeDoc(d)); e.adPick('Doesn’t have one'); });
  add('Behavioral health', 'b7', 'Form: what would be shared, then approve or decline', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); ['privacy', 'treatment', 'financial', 'release'].forEach((d) => e.agreeDoc(d)); e.adPick('Doesn’t have one'); e.bhGatePick('yes'); });
  add('Behavioral health', 'b8', 'Form: approved', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); ['privacy', 'treatment', 'financial', 'release'].forEach((d) => e.agreeDoc(d)); e.adPick('Doesn’t have one'); e.bhGatePick('yes'); e.setBhName('Lakeside Counseling'); e.bhDecide('yes'); });
  add('Behavioral health', 'b9', 'Form: Save and continue before deciding', 'welcome.start', (e) => { e.answer(1); e.jumpTo('consents'); ['privacy', 'treatment', 'financial', 'release'].forEach((d) => e.agreeDoc(d)); e.adPick('Doesn’t have one'); e.bhGatePick('yes'); e.manualNext(); });
  add('Main path', 'f18', 'Review: what changed since June', 'review.submit');
  add('Main path', 'f19', 'Done: demo check-in complete', 'done');
  add('Main path', 'f20', 'On my own: the form, full screen', 'welcome.start', (e) => e.answer(1));
  add('Main path', 'f21', 'On my own: emergency contact', 'contact.ecLast', (e) => { e.setManual(true); e.editField('contact.ecName'); e.setDraft('Molene Jainav'); e.emit('edit'); });

  /* A companion answers */
  add('Companion', 'c1', 'Someone helping: relationship', 'chat.who', (e) => e.answer(1));
  add('Companion', 'c2', 'Someone helping: opening question', 'chat.who', (e) => { e.answer(1); e.sample(0); });
  add('Companion', 'c3', 'Someone helping: only the patient agrees to consents', 'chat.who', (e) => { e.answer(1); e.sample(0); e.goTo('consents.agree'); });
  add('Companion', 'c4', 'Someone helping: review', 'chat.who', (e) => { e.answer(1); e.sample(0); e.goTo('review.submit'); });

  /* Moving around: back, forward, any section */
  add('Moving around', 'm1', 'Back: the previous question, answer undone', 'record.details', (e) => e.back());
  add('Moving around', 'm2', 'Forward: return to where you were', 'insurance.group', (e) => { e.back(); e.back(); });
  add('Moving around', 'm3', 'Review: every section shown', 'review.submit', (e) => e.toggleTree('showAll'));
  add('Moving around', 'm4', 'Change from the review, then come back', 'review.submit', (e) => e.jumpTo('contact'));
  add('Moving around', 'm5', 'Form: jumped ahead, earlier sections not checked', 'welcome.start', (e) => { e.answer(1); e.jumpTo('meds'); });
  add('Moving around', 'm7', 'Form: health history page', 'welcome.start', (e) => { e.answer(1); e.jumpTo('history'); });
  add('Moving around', 'm8', 'Form: allergies page', 'welcome.start', (e) => { e.answer(1); e.jumpTo('allergies'); });
  add('Moving around', 'm6', 'Form: submit stopped, sections not checked yet', 'welcome.start', (e) => { e.answer(1); e.jumpTo('review'); e.answer(0); });

  /* Where answers came from */
  add('Labels', 'l1', 'Form after the assistant: what it added or changed', 'symptoms.falls', (e) => { e.setManual(true); e.jumpTo('meds'); });

  /* Medicines: answered row by row */
  add('Medicines', 'md1', 'Medicines in the form: nothing answered yet', 'welcome.start', (e) => { e.answer(1); e.jumpTo('meds'); });
  add('Medicines', 'md2', 'Medicines: dose changed, details open', 'meds.ask', (e) => { e.answer(1); e.setMed('meds.lisinopril', 'listed'); e.setMed('meds.metformin', 'listed'); e.setMed('meds.propranolol', 'changed'); e.setMedChange('meds.propranolol', 'dose', '40 mg'); e.setMedChange('meds.propranolol', 'often', 'Twice a day'); e.setMedChange('meds.propranolol', 'since', 'About 2 weeks ago'); e.emit('med'); });
  add('Medicines', 'md3', 'Medicines: describe the changes out loud', 'meds.ask', (e) => { e.answer(1); });
  add('Medicines', 'md4', 'Add a medicine: search by first letters', 'meds.ask', (e) => { e.answer(1); e.addMed(); e.setMedQuery('ator'); e.emit('addMed'); });
  add('Medicines', 'md5', 'Add a medicine: tap form, strength, how often', 'meds.ask', (e) => { e.answer(1); e.addMed(); e.pickMed('drug', 'atorvastatin'); e.pickMed('strength', '20 mg'); e.pickMed('often', 'At bedtime'); });

  /* Health history and family history: choose from a list */
  add('History lists', 'h1', 'Health history: still have it, or not', 'history.confirm', (e) => { e.answer(1); e.setCond('history.cond2', 'gone'); });
  add('History lists', 'h2', 'Add a condition: search by first letters', 'history.confirm', (e) => { e.answer(1); e.openPicker('condition'); e.setMedQuery('asth'); e.emit('addMed'); });
  add('History lists', 'h3', 'Add a surgery: side and when', 'history.confirm', (e) => { e.answer(1); e.openPicker('surgery'); e.pickItem('item', 'knee'); e.pickItem('side', 'Left'); e.pickItem('when', '1–5 years ago'); });
  add('History lists', 'h4', 'Hospital stay: what for, and when', 'history.hospital', (e) => e.answer(1));
  add('History lists', 'h5', 'Add an allergy: what and the reaction', 'history.confirm', (e) => { e.answer(1); e.openPicker('allergy'); e.pickItem('item', 'latex'); e.pickItem('reaction', 'Rash or hives'); });
  add('History lists', 'fh1', 'Family history: tap conditions for each parent', 'family.ask', (e) => { e.toggleFam('family.mother', 'diabetes2'); e.toggleFam('family.mother', 'highbp'); e.toggleFam('family.father', 'heartattack'); });
  add('History lists', 'fh2', 'Family history: another condition by search', 'family.ask', (e) => { e.openPicker('famcond', 'family.father'); e.setMedQuery('park'); e.emit('addMed'); });
  add('History lists', 'fh3', 'Smoking and alcohol: tap answers', 'family.ask', (e) => { e.setHabit('family.tobacco', 'use', 'Used to'); e.setHabit('family.tobacco', 'quit', '5–10 years ago'); });

  /* Updating something */
  add('Updating something', 'u1', 'Something changed: tap what', 'record.details', (e) => e.answer(1));
  add('Updating something', 'u2', 'Editing a field (or: staff can fix it)', 'record.details', (e) => { e.answer(1); e.chooseField('personal.language'); e.setDraft('Spanish'); e.emit('edit'); });
  add('Updating something', 'u3', 'Updated: anything else?', 'record.details', (e) => { e.answer(1); e.chooseField('personal.language'); e.saveEdit('Spanish'); });
  add('Updating something', 'u4', 'This isn’t right: staff will fix it', 'record.details', (e) => { e.answer(1); e.chooseField('contact.address'); e.flagWrong('contact.address'); });
  add('Updating something', 'u5', 'Change by conversation: new emergency contact', 'record.details', (e) => { e.answer(1); e.chooseField('contact.ecName'); });

  /* Not sure */
  add('Not sure', 'n1', 'After “I’m not sure”: front desk will check', 'record.details', (e) => e.answer(3));
  add('Not sure', 'n2', 'Opening: “I’m not sure what’s changed”', 'chat.open', (e) => e.answer(1));
  add('Not sure', 'n3', 'Confirm with staff later (no guessed surname)', 'contact.ecLast', (e) => e.answer(1));

  /* Voice and typing */
  add('Voice and typing', 'v1', 'Sample answer chips', 'chat.open');
  add('Voice and typing', 'v2', 'Listening', 'record.details', (e) => e.setVoice('listening', 'Yes, that’s all still'));
  add('Voice and typing', 'v3', 'Reading your answer', 'record.details', (e) => { e.setVoice('listening', 'Yes, that’s all still right.'); e.setVoice('processing'); });
  // Check before saving: what the panel shows after you speak (nothing saved yet)
  const heard = (t) => (e) => { e.setInstant(false); e.submitText(typeof t === 'function' ? t(e) : t, 'voice'); };
  add('Voice and typing', 'v6', 'Check before saving: one answer', 'symptoms.falls', heard('No, I haven’t fallen this year.'));
  add('Voice and typing', 'v7', 'Check before saving: record still right', 'record.details', heard('Yes, that’s all still right.'));
  add('Voice and typing', 'v8', 'Check before saving: several changes', 'chat.open', heard((e) => e.STEP['chat.open'].samples[0].text));
  add('Voice and typing', 'v9', 'Not sure what you meant: save for staff', 'record.details', heard('Blue banana on Tuesday.'));
  // Understanding by meaning, not exact button words (12/16)
  add('Voice and typing', 'v10', 'Understood by meaning: “not allergic anymore”', 'allergies.conflict', heard('I’m not allergic anymore.'));
  add('Voice and typing', 'v11', 'Understood by meaning: “still allergic”', 'allergies.conflict', heard('I’m still allergic.'));
  add('Voice and typing', 'v12', 'Unclear allergy answer: save words or pick', 'allergies.conflict', heard('My mom says I was allergic as a kid.'));
  add('Voice and typing', 'v13', 'After saving: words kept for the nurse', 'allergies.conflict', (e) => { heard('My mom says I was allergic as a kid.')(e); e.keepHeard(); });
  add('Voice and typing', 'v14', 'Typed allergy answer: confirm first', 'allergies.conflict', (e) => { e.setInstant(false); e.submitText('I don’t think I’m allergic anymore', 'type'); });
  add('Voice and typing', 'v15', 'Who is answering: unclear, pick one', 'chat.who', heard('Well, sort of both.'));
  add('Voice and typing', 'v5', 'Typing a reply', 'record.details', (e) => { e.state.ui.draft = `My daughter, ${CHECKIN.scenario.newContact.first} ${CHECKIN.scenario.newContact.last}, is my new emergency contact.`; e.emit('composer'); });

  /* Errors and recovery */
  add('Errors and recovery', 'e1', 'Didn’t understand the answer', 'record.details', (e) => e.setError('notUnderstood', { quote: 'The blue one, I think' }));
  add('Errors and recovery', 'e2', 'Didn’t hear anything', 'record.details', (e) => e.setError('noSpeech'));
  add('Errors and recovery', 'e3', 'Microphone turned off', 'record.details', (e) => e.setError('micDenied'));
  add('Errors and recovery', 'e4', 'Voice not available in this browser', 'record.details', (e) => e.setError('voiceUnsupported'));
  add('Errors and recovery', 'e5', 'Field error: phone number', 'record.details', (e) => { e.answer(1); e.chooseField('contact.phone'); e.saveEdit('541-555'); });
  add('Errors and recovery', 'e6', 'Camera not available', 'record.details', (e) => { e.state.sim.cameraError = true; e.answer(2); });
  add('Errors and recovery', 'e7', 'Offline', 'symptoms.daily', (e) => { e.state.ui.offline = true; e.emit(); });
  add('Errors and recovery', 'e8', 'Are you still there? (timeout)', 'history.hospital', (e) => { e.state.ui.timeout = { left: 42 }; e.emit('timeout'); });
  add('Errors and recovery', 'e9', 'Check-in couldn’t be sent', 'review.submit', (e) => { e.state.sim.submitError = true; e.answer(0); });
  add('Errors and recovery', 'e10', 'Assistant unavailable: continue on the form', 'record.details', (e) => { e.setManual(true); e.setError('assistantDown'); });

  /* Other states */
  add('Other states', 'o1', 'Taking a card photo (simulated camera)', 'record.details', (e) => e.answer(2));
  add('Other states', 'o2', 'Ask staff for help', 'record.details', (e) => e.askStaff());
  add('Other states', 'o3', 'Read the full text', 'consents.agree', (e) => e.openDocRow('treatment'));
  add('Other states', 'o4', 'Intro: your role', 'welcome.start', (e) => { e.state.ui.intro = true; e.emit(); });

  /* Accessibility */
  add('Accessibility', 's1', 'Settings: display and readability', 'record.details', (e) => e.openSettings(true, 'display'));
  add('Accessibility', 's2', 'Settings: motor and touch', 'record.details', (e) => e.openSettings(true, 'motor'));
  add('Accessibility', 's3', 'Settings: voice and audio', 'record.details', (e) => e.openSettings(true, 'voice'));
  add('Accessibility', 's4', 'Settings: layout and navigation', 'record.details', (e) => e.openSettings(true, 'layout'));
  add('Accessibility', 's5', 'Text size: larger (150%)', 'contact.ecLast', (e) => e.setSetting('text', '150'));
  add('Accessibility', 's6', 'Text size: largest (200%)', 'contact.ecLast', (e) => e.setSetting('text', '200'));
  add('Accessibility', 's6b', 'Largest text: choose screen', 'welcome.start', (e) => e.setSetting('text', '200'));
  add('Accessibility', 's6c', 'Largest text: review', 'review.submit', (e) => e.setSetting('text', '200'));
  add('Accessibility', 's7', 'High contrast', 'allergies.conflict', (e) => e.setSetting('contrast', 'high'));
  add('Accessibility', 's8', 'Large buttons and wide spacing', 'insurance.group', (e) => { e.setSetting('buttons', 'large'); e.setSetting('spacing', 'wide'); });
  add('Accessibility', 's10', 'Simplified form', 'welcome.start', (e) => { e.answer(1); e.setSetting('simplified', 'on'); });
  add('Accessibility', 's11', 'Read questions aloud', 'symptoms.daily', (e) => e.setSetting('readAloud', 'on'));
  add('Accessibility', 's12', 'Speak your answers turned off', 'symptoms.daily', (e) => e.setSetting('voiceInput', 'off'));
  add('Accessibility', 's13', 'Settings open at 150% text', 'record.details', (e) => { e.setSetting('text', '150'); e.openSettings(true, 'display'); });
  add('Accessibility', 's14', 'Settings open at 200% text', 'record.details', (e) => { e.setSetting('text', '200'); e.openSettings(true, 'motor'); });
  add('Accessibility', 's15', 'Settings open: demo', 'record.details', (e) => e.openSettings(true, 'demo'));
  add('Accessibility', 's16', 'Settings open in high contrast', 'record.details', (e) => { e.setSetting('contrast', 'high'); e.openSettings(true, 'voice'); });

  function apply(id) {
    const p = P.find((x) => x.id === id);
    if (!p) return false;
    const e = E();
    e.setStatic(true);
    window.__noFocus = true;
    e.goTo(p.to);
    e.state.ui.intro = false;
    e.emit('answer');
    if (p.setup) {
      const live = id === 'o1'; // the camera view needs the non-instant path
      if (!live) e.setInstant(true);
      p.setup(e);
      e.setInstant(false);
      e.emit('preset');
    }
    // Only the first paint skips focus (clean screenshots); after that, focus works normally
    window.__noFocus = false;
    return true;
  }

  return { list: P, apply };
})();
