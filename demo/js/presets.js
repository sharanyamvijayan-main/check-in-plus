/* Check-in+ · state presets
 * Each preset opens the prototype in one exact state: demo/?state=<id>
 * Used by the state gallery (states.html) and to export final mockups.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.presets = (function () {
  const E = () => CHECKIN.engine;
  const P = [];
  const add = (group, id, title, to, setup) => P.push({ group, id, title, to, setup });

  /* Main path (matches Figma F-01..F-15) */
  add('Main path', 'f01', 'Welcome and privacy', 'welcome.start');
  add('Main path', 'f01b', 'Welcome: privacy details open', 'welcome.start', (e) => { window.__lastToggle = 'privacyOpen'; e.toggleTree('privacyOpen'); });
  add('Main path', 'f02', 'Personal information', 'personal.confirm');
  add('Main path', 'f03', 'Emergency contact: missing last name', 'contact.ecLast');
  add('Main path', 'f04', 'Insurance: group number unreadable', 'insurance.group');
  add('Main path', 'f05', 'Reason for visit: when it started', 'reason.onset');
  add('Main path', 'f06', 'Symptoms: daily life', 'symptoms.daily');
  add('Main path', 'f07', 'Health history: hospital stays', 'history.hospital');
  add('Main path', 'f08', 'Allergies: doesn’t match record', 'allergies.conflict');
  add('Main path', 'f09', 'Medications: described out loud', 'meds.listen', (e) => e.sample(0));
  add('Main path', 'f10', 'Medications: confirm the list', 'meds.confirm');
  add('Main path', 'f11', 'Family history: one reply, 4 answers', 'family.siblings');
  add('Main path', 'f12', 'Consent to treatment', 'consents.treatment');
  add('Main path', 'f13', 'Review and submit', 'review.submit');
  add('Main path', 'f14', 'Checked in', 'done');
  add('Main path', 'f15', 'Manual check-in (assistant off)', 'contact.ecLast', (e) => { e.setManual(true); e.editField('contact.ecName'); e.setDraft('Maya Lee'); e.emit('edit'); });

  /* Moving around: back, forward, any section */
  add('Moving around', 'm1', 'Back: the previous question, answer undone', 'contact.confirm', (e) => e.back());
  add('Moving around', 'm2', 'Forward: return to where you were', 'insurance.group', (e) => { e.back(); e.back(); });
  add('Moving around', 'm3', 'All sections shown', 'meds.confirm', (e) => { e.toggleTree('showDone'); e.toggleTree('showAll'); });
  add('Moving around', 'm4', 'Revisiting a finished section', 'meds.ask', (e) => e.jumpTo('contact'));
  add('Moving around', 'm5', 'Jumped ahead: earlier sections not checked', 'personal.confirm', (e) => e.jumpTo('meds'));
  add('Moving around', 'm6', 'Submit stopped: sections not checked yet', 'insurance.photo', (e) => { e.jumpTo('review'); e.answer(0); });
  add('Moving around', 'm7', 'Forward: move on in a finished section', 'insurance.photo', (e) => e.jumpTo('contact'));

  /* Where answers came from */
  add('Labels', 'l1', 'After confirming: what the assistant added or changed', 'meds.confirm', (e) => { e.answer(0); e.jumpTo('meds'); });
  add('Labels', 'l2', 'What the labels mean (key)', 'contact.confirm', (e) => e.openDoc('labels'));

  /* Medicines: answered row by row */
  add('Medicines', 'md1', 'Medicines: one row each, nothing answered yet', 'meds.ask');
  add('Medicines', 'md2', 'Medicines: dose changed, details open', 'meds.ask', (e) => { e.setMed('meds.lisinopril', 'listed'); e.setMed('meds.metformin', 'listed'); e.setMed('meds.propranolol', 'changed'); e.setMedChange('meds.propranolol', 'dose', '40 mg'); e.setMedChange('meds.propranolol', 'often', 'Twice a day'); e.setMedChange('meds.propranolol', 'since', 'About 2 weeks ago'); e.emit('med'); });
  add('Medicines', 'md3', 'Medicines: filled by the assistant from one spoken answer', 'meds.confirm');
  add('Medicines', 'md4', 'Add a medicine: search by first letters', 'meds.ask', (e) => { e.addMed(); e.setMedQuery('ator'); e.emit('addMed'); });
  add('Medicines', 'md5', 'Add a medicine: tap form, strength, how often', 'meds.ask', (e) => { e.addMed(); e.pickMed('drug', 'atorvastatin'); e.pickMed('strength', '20 mg'); e.pickMed('often', 'At bedtime'); });

  /* Health history and family history: choose from a list */
  add('History lists', 'h1', 'Health history: still have it, or not', 'history.confirm', (e) => { e.setCond('history.cond2', 'gone'); });
  add('History lists', 'h2', 'Add a condition: search by first letters', 'history.confirm', (e) => { e.openPicker('condition'); e.setMedQuery('asth'); e.emit('addMed'); });
  add('History lists', 'h3', 'Add a surgery: side and when', 'history.confirm', (e) => { e.openPicker('surgery'); e.pickItem('item', 'knee'); e.pickItem('side', 'Left'); e.pickItem('when', '1–5 years ago'); });
  add('History lists', 'h4', 'Hospital stay: what for, and when', 'history.hospital', (e) => e.answer(1));
  add('History lists', 'fh1', 'Family history: tap conditions for each parent', 'family.ask', (e) => { e.toggleFam('family.mother', 'diabetes2'); e.toggleFam('family.mother', 'highbp'); e.toggleFam('family.father', 'heartattack'); });
  add('History lists', 'fh2', 'Family history: another condition by search', 'family.ask', (e) => { e.openPicker('famcond', 'family.father'); e.setMedQuery('park'); e.emit('addMed'); });
  add('History lists', 'fh3', 'Smoking and alcohol: tap answers', 'family.ask', (e) => { e.setHabit('family.tobacco', 'use', 'Used to'); e.setHabit('family.tobacco', 'quit', '5–10 years ago'); });

  /* Updating something */
  add('Updating something', 'u1', 'What would you like to update?', 'personal.confirm', (e) => e.answer(1));
  add('Updating something', 'u2', 'Editing a field', 'personal.confirm', (e) => { e.answer(1); e.chooseField('personal.language'); e.setDraft('Spanish'); e.emit('edit'); });
  add('Updating something', 'u3', 'Updated: anything else?', 'personal.confirm', (e) => { e.answer(1); e.chooseField('personal.language'); e.saveEdit('Spanish'); });
  add('Updating something', 'u4', 'Change by conversation: new emergency contact', 'contact.confirm', (e) => { e.answer(1); e.chooseField('contact.ecName'); });
  add('Updating something', 'u5', 'Changing a finished section', 'insurance.group', (e) => e.editSection('personal'));
  add('Updating something', 'u6', 'Medicine dose: never assume the unit', 'meds.unit');

  /* Not sure */
  add('Not sure', 'n1', 'After “I’m not sure”: front desk will check', 'personal.confirm', (e) => e.answer(2));
  add('Not sure', 'n2', 'After “I’m not sure”: nurse will review', 'meds.ask');
  add('Not sure', 'n3', 'Confirm with staff later (no guessed surname)', 'contact.ecLast', (e) => e.answer(1));

  /* Voice and typing */
  add('Voice and typing', 'v1', 'Sample answer chips', 'reason.ask');
  add('Voice and typing', 'v2', 'Listening', 'personal.confirm', (e) => e.setVoice('listening', 'Yes, that’s all still'));
  add('Voice and typing', 'v3', 'Reading your answer', 'personal.confirm', (e) => e.setVoice('processing', 'Yes, that’s all still right.'));
  add('Voice and typing', 'v4', 'Heard: fields filled from speech', 'meds.listen', (e) => e.sample(0));
  add('Voice and typing', 'v5', 'Typing a response', 'contact.confirm', (e) => { e.openComposer(); e.state.ui.draft = 'My daughter Maya is my emergency contact now.'; e.emit('composer'); });
  add('Voice and typing', 'v6', 'After a spoken answer', 'symptoms.daily');

  /* Errors and recovery */
  add('Errors and recovery', 'e1', 'Didn’t understand the answer', 'personal.confirm', (e) => e.setError('notUnderstood', { quote: 'The blue one, I think' }));
  add('Errors and recovery', 'e2', 'Didn’t hear anything', 'personal.confirm', (e) => e.setError('noSpeech'));
  add('Errors and recovery', 'e3', 'Microphone turned off', 'personal.confirm', (e) => e.setError('micDenied'));
  add('Errors and recovery', 'e4', 'Voice not available in this browser', 'personal.confirm', (e) => e.setError('voiceUnsupported'));
  add('Errors and recovery', 'e5', 'Field error: phone number', 'contact.confirm', (e) => { e.answer(1); e.chooseField('contact.phone'); e.saveEdit('541-555'); });
  add('Errors and recovery', 'e6', 'Camera not available', 'insurance.photo', (e) => { e.state.sim.cameraError = true; e.answer(0); });
  add('Errors and recovery', 'e7', 'Offline', 'symptoms.daily', (e) => { e.state.ui.offline = true; e.emit(); });
  add('Errors and recovery', 'e8', 'Are you still there? (timeout)', 'history.hospital', (e) => { e.state.ui.timeout = { left: 42 }; e.emit('timeout'); });
  add('Errors and recovery', 'e9', 'Check-in couldn’t be sent', 'review.submit', (e) => { e.state.sim.submitError = true; e.answer(0); });
  add('Errors and recovery', 'e10', 'Assistant unavailable: continue on the form', 'contact.confirm', (e) => { e.setManual(true); e.setError('assistantDown'); });

  /* Other states */
  add('Other states', 'o1', 'Taking a card photo (simulated camera)', 'insurance.photo', (e) => e.answer(0));
  add('Other states', 'o2', 'Ask staff for help', 'personal.confirm', (e) => e.askStaff());
  add('Other states', 'o3', 'Read the full text', 'consents.treatment', (e) => e.answer(1));
  add('Other states', 'o4', 'Intro: your role', 'welcome.start', (e) => { e.state.ui.intro = true; e.emit(); });

  /* Accessibility */
  add('Accessibility', 'a1', 'Settings: display and readability', 'personal.confirm', (e) => e.openSettings(true, 'display'));
  add('Accessibility', 'a2', 'Settings: motor and touch', 'personal.confirm', (e) => e.openSettings(true, 'motor'));
  add('Accessibility', 'a3', 'Settings: voice and audio', 'personal.confirm', (e) => e.openSettings(true, 'voice'));
  add('Accessibility', 'a4', 'Settings: layout and navigation', 'personal.confirm', (e) => e.openSettings(true, 'layout'));
  add('Accessibility', 'a5', 'Text size: larger (150%)', 'contact.ecLast', (e) => e.setSetting('text', '150'));
  add('Accessibility', 'a6', 'Text size: largest (200%)', 'contact.ecLast', (e) => e.setSetting('text', '200'));
  add('Accessibility', 'a7', 'High contrast', 'allergies.conflict', (e) => e.setSetting('contrast', 'high'));
  add('Accessibility', 'a8', 'Large buttons and wide spacing', 'insurance.group', (e) => { e.setSetting('buttons', 'large'); e.setSetting('spacing', 'wide'); });
  add('Accessibility', 'a9', 'Assistant on the left', 'meds.confirm', (e) => e.setSetting('side', 'left'));
  add('Accessibility', 'a10', 'Simplified form', 'meds.confirm', (e) => e.setSetting('simplified', 'on'));
  add('Accessibility', 'a11', 'Read questions aloud', 'symptoms.daily', (e) => e.setSetting('readAloud', 'on'));
  add('Accessibility', 'a12', 'Speak your answers turned off', 'symptoms.daily', (e) => e.setSetting('voiceInput', 'off'));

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
