/* Check-in+ · engine
 * Holds the check-in state and every action. The UI only reads state and calls actions.
 * Simulated: understanding speech/typing (keyword matching), card reading, the record.
 * Real: form state, branching, validation, browser speech (if available), settings.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.engine = (function () {
  const S = CHECKIN.scenario;
  const F = CHECKIN.flow;
  const STEP = Object.fromEntries(F.STEPS.map((s) => [s.id, s]));
  const SEC = Object.fromEntries(F.SECTIONS.map((s) => [s.id, s]));
  const SEC_ORDER = F.SECTIONS.map((s) => s.id);

  const DEFAULT_SETTINGS = {
    text: '100', contrast: 'standard', theme: 'light',
    buttons: 'standard', spacing: 'standard', extraTime: 'off',
    readAloud: 'off', rate: 'normal', voiceInput: 'on',
    side: 'right', simplified: 'off', motion: 'standard', liveAI: 'off', where: 'home',
  };

  const FLAG_TITLES = {
    'allergies.penicillin': 'Penicillin allergy',
    'meds.ibuprofen': 'Ibuprofen dose',
    'meds.propranolol': 'Propranolol dose',
    'contact.ecName': 'Emergency contact’s last name',
    'consents.directive': 'Advance directive information',
  };

  const IDLE_MS = 180000;     // 3 minutes without activity → "Are you still there?"
  const WARN_SECONDS = 60;

  let st;
  let listeners = [];
  let idleTimer = null;
  let warnTimer = null;
  let streamTimer = null;
  let instant = false;        // presets: apply without animation or delays

  /* ── State ─────────────────────────────────────────────── */
  function freshFields() {
    const out = {};
    for (const [sec, fields] of Object.entries(S.record)) {
      for (const [key, f] of Object.entries(fields)) {
        out[`${sec}.${key}`] = {
          sec, key, label: f.label, half: !!f.half, optional: !!f.optional, hidden: !!f.hidden,
          value: f.value, record: f.value, origin: f.value != null ? 'record' : null, status: f.value != null ? 'record' : (f.optional ? 'optional' : null),
          note: null, group: null, flagGroup: null, flagTitle: null,
          kind: sec === 'history' ? (key.startsWith('cond') ? 'condition' : key) : null,
        };
      }
    }
    return out;
  }

  function fresh(keepSettings) {
    return {
      stepId: 'welcome.start',
      fields: freshFields(),
      done: {},               // section id → true
      mode: 'assistant',      // or 'manual'
      chat: [], chatKey: null,  // the conversation (temporary: cleared on submit)
      answeredBy: null,         // { who: 'self' } or { who: 'helper', name, rel }
      returnTo: null,
      leadOutcome: null, leadQuote: null, leadExtra: null, sectionOutcome: null,
      leadUpdates: null,      // what the last reply added, shown once as “Added to your check-in”
      sectionDone: null,      // { sec, at }: the section just finished, shown above the next one
      history: [], future: [],   // Back / Forward
      submitted: false,
      flash: [],
      settings: keepSettings ? { ...st.settings } : { ...DEFAULT_SETTINGS },
      sim: {},                // simulated failures: submitError, cameraError, assistantDown
      ui: {
        intro: true, sub: null, voice: null, transcript: '', composer: false, draft: '',
        notice: null, error: null, modal: null, review: false, camera: null,
        settings: false, settingsTab: 'display', timeout: null, offline: typeof navigator !== 'undefined' && navigator.onLine === false,
        reading: false, showDone: false, showAll: false, privacyOpen: false, adding: null, open: {}, focusPick: null,
      },
    };
  }

  /* ── Read helpers (also passed to flow functions) ──────── */
  const H = {
    v: (fid) => st.fields[fid] && st.fields[fid].value,
    status: (fid) => st.fields[fid] && st.fields[fid].status,
    list: (sec) => Object.values(st.fields).filter((f) => f.sec === sec),
    count: (sec) => Object.values(st.fields).filter((f) => f.sec === sec && f.value != null && !(f.hidden && f.value == null)).length,
    answered: (sec, keys) => keys.filter((k) => st.fields[`${sec}.${k}`].value != null).length,
    flagged: () => flagged(),
    missing: () => SEC_ORDER.filter((id) => id !== 'review' && !st.done[id]),
    touched: (fids) => fids.some((fid) => st.fields[fid] && st.fields[fid].touched),
    // Editing is open once you said something changed, or after you already edited this card
    unlocked: () => { const s = STEP[st.stepId] || {}; const secs = [s.section, ...(s.covers || [])]; return !!st.ui.unlocked || Object.values(st.fields).some((f) => secs.includes(f.sec) && (f.touched || f.origin === 'you')); },
    secTouched: (sec) => Object.values(st.fields).some((f) => f.sec === sec && f.touched),
    rec: (fid) => st.fields[fid] && st.fields[fid].record,
    visitType: () => st.visitType || S.visit.type,
    has: (fid) => { const v = st.fields[fid] && st.fields[fid].value; return v != null && v !== 'None'; },
    helper: () => (st.answeredBy && st.answeredBy.who === 'helper' ? st.answeredBy : null),
    mode: () => st.mode,
    changes: () => changes(),
    medsTouched: () => Object.values(st.fields).some((f) => f.sec === 'meds' && f.medState && f.status !== 'record'),
  };
  const val = (x) => (typeof x === 'function' ? x(H) : x);

  /* "What's changed since June": only what's different from the record, in plain words */
  const PLAIN = ['None', 'None known', 'No new allergies', 'Never smoked', 'Doesn’t remember', 'No siblings'];
  function changes() {
    const updated = [], added = [], visit = [];
    let answered = 0;
    for (const [fid, f] of Object.entries(st.fields)) {
      if (f.value == null) continue;
      const short = (v) => String(v).replace(/\s+·\s+last name\?/, ' (last name to come)');
      if (f.record != null) {
        if (f.condState === 'gone') updated.push({ fid, text: `No longer have: ${f.record}` });
        else if (f.allergyState === 'gone') updated.push({ fid, text: `${f.record}: you said it no longer applies` });
        else if (f.value !== f.record) updated.push({ fid, text: `${f.label === 'On your record' ? '' : `${f.label}: `}${short(f.value)}`, was: f.record });
      } else if (['contact', 'personal', 'insurance', 'history', 'allergies', 'meds'].includes(f.sec)) {
        if (!PLAIN.includes(f.value)) added.push({ fid, text: f.value });
      } else if (f.sec === 'reason' && ['inWords', 'onset'].includes(f.key)) visit.push({ fid, text: `${f.key === 'onset' ? 'Started: ' : ''}${f.value}` });
      else if (['symptoms', 'family', 'consents'].includes(f.sec)) answered++;
    }
    // One line for the emergency contact instead of three
    const ec = updated.filter((x) => /^contact\.ec/.test(x.fid));
    if (ec.length > 1) {
      const F_ = (k) => st.fields['contact.' + k] || {};
      const now = (f) => String(f.value || '').replace(/\s+·\s+last name\?/, ' (last name to come)');
      const line = (n, r, p) => [n, r ? ` (${String(r).toLowerCase()})` : '', p === F.NO_PHONE ? ', phone number not given yet' : p ? `, ${p}` : ''].filter(Boolean).join('');
      const merged = { fid: 'contact.ecName', text: `Emergency contact: ${line(now(F_('ecName')), F_('ecRel').value, F_('ecPhone').value)}`,
        was: line(F_('ecName').record, F_('ecRel').record, F_('ecPhone').record) };
      const at = updated.indexOf(ec[0]);
      for (const x of ec) updated.splice(updated.indexOf(x), 1);
      updated.splice(at, 0, merged);
    }
    return { updated, added, visit, staff: flagged(), answered };
  }

  function flagged() {
    const seen = new Map();
    for (const [fid, f] of Object.entries(st.fields)) {
      if (f.status !== 'nurse' && f.status !== 'desk') continue;
      const key = f.flagGroup || fid;
      if (seen.has(key)) continue;
      seen.set(key, { id: fid, sec: f.sec, to: f.status, title: f.flagTitle || FLAG_TITLES[fid] || f.label, note: f.note, pending: !!f.docQ });
    }
    return [...seen.values()];
  }
  const sectionFlags = (sec) => flagged().filter((x) => x.sec === sec);
  /* Is a finished section really complete? Only when nothing in it is left for staff or still to check. */
  const OPEN_STATES = ['check', 'unreadable', 'conflict'];
  function sectionState(sec) {
    const fl = sectionFlags(sec);
    if (fl.length) return { state: 'staff', n: fl.length, to: fl.some((x) => x.to === 'nurse') ? 'nurse' : 'desk' };
    const open = Object.values(st.fields).filter((f) => f.sec === sec && OPEN_STATES.includes(f.status)).length;
    if (open) return { state: 'check', n: open };
    return { state: 'complete', n: 0 };
  }

  /* ── Subscriptions ─────────────────────────────────────── */
  let muted = false;   // a dry run (preview of a spoken answer) changes nothing on screen
  function emit(reason) { if (muted) return; syncChat(); for (const fn of listeners) fn(st, reason || 'change'); }

  /* ── The conversation (assistant mode) ──────────────────
   * Each new prompt from the assistant is added once; replies are added where they happen. */
  function promptKey() {
    const u = st.ui || {};
    const sub = u.sub;
    return [st.stepId, sub ? sub.type : '', sub && sub.fid ? sub.fid : '', u.camera ? 'cam' : '', u.promptNote || ''].join('|');
  }
  function promptText() {
    const step = STEP[st.stepId];
    const u = st.ui;
    const sub = u.sub;
    if (u.camera) return F.COPY.camera.question;
    if (sub && sub.type === 'chooser') return F.COPY.update.question;
    if (sub && sub.type === 'edit') return sub.prefix ? val(step.question) : (F.COPY.pick.question[sub.fid] || F.COPY.update.editQuestion(st.fields[sub.fid].label));
    if (sub && sub.type === 'more') return F.COPY.update.anythingElse(SEC[step.section].title);
    if (u.promptNote) return u.promptNote;
    return val(step.question);
  }
  function syncChat() {
    if (!st || st.mode === 'manual' || st.stepId === 'welcome.start' || st.ui.intro) return;
    const key = promptKey();
    const ups = st.leadUpdates;
    st.leadUpdates = null;
    if (key === st.chatKey) {
      // Same question still showing: what was just added goes on its message
      if (ups) { const last = [...st.chat].reverse().find((e) => e.role === 'a'); if (last) Object.assign(last, { updates: ups, outcome: null, extra: null }); }
      return;
    }
    st.chatKey = key;
    st.chat.push({ role: 'a', id: st.stepId, text: promptText(), outcome: ups ? null : st.leadOutcome || null, extra: st.leadExtra || null, updates: ups || null });
  }
  function pushUser(text) {
    if (!text || st.mode === 'manual' || st.stepId === 'welcome.start') return;
    const h = H.helper();
    st.chat.push({ role: 'u', text, by: h ? { name: h.name || null, rel: h.rel } : null });
    st.ui.replied = true;   // the sample answer folds away once they've answered in their own words
  }
  let skipUser = false;
  function subscribe(fn) { listeners.push(fn); }

  /* ── Back and forward ──────────────────────────────────
   * Every change to the step or the answers is saved, so Back restores the previous
   * question AND undoes what the answer changed. Forward returns to where you were,
   * until you answer something differently. */
  const SNAP_KEYS = ["stepId", "fields", "done", "leadOutcome", "leadQuote", "leadExtra", "sectionOutcome", "leadUpdates", "sectionDone", "leadAge", "mode", "chat", "chatKey", "answeredBy", "returnTo"];
  const snap = () => JSON.parse(JSON.stringify(Object.fromEntries(SNAP_KEYS.map((k) => [k, st[k]]))));
  const keyOf = () => JSON.stringify([st.stepId, st.fields, st.done, st.mode]);
  function restore(s) { for (const k of SNAP_KEYS) st[k] = s[k]; clearTransient(); st.chatKey = promptKey(); }
  let depth = 0;
  function tx(fn) {
    if (depth > 0) return fn();
    depth++;
    const before = snap(); const k = keyOf();
    try { return fn(); } finally {
      depth--;
      if (st.submitted) { st.history = []; st.future = []; }
      else if (keyOf() !== k) { st.history.push(before); if (st.history.length > 200) st.history.shift(); st.future = []; }
    }
  }
  function canBack() {
    const u = st.ui;
    return !st.submitted && !!(u.sub || u.camera || st.history.length);
  }
  /* Forward = redo if you went Back; otherwise, in a section you already
     finished, it moves on without changing your answer. */
  function skipTarget() {
    if (st.submitted || st.mode !== 'manual') return null;
    const step = STEP[st.stepId];
    if (step.final || !st.done[step.section] || step.section === 'review') return null;
    const n = resolve(step.next || (step.answers && step.answers[0] && step.answers[0].next));
    if (n && STEP[n] && STEP[n].section === step.section) return n;
    const open = SEC_ORDER.find((s) => !st.done[s]);
    return !open || open === 'review' ? 'review.submit' : firstStepOf(open);
  }
  const canForward = () => !st.submitted && (st.future.length > 0 || !!skipTarget());
  function back() {
    touch();
    const u = st.ui;
    if (u.sub || u.camera) { u.sub = null; u.camera = null; u.error = null; emit("answer"); return; }
    if (!st.history.length || st.submitted) return;
    st.future.push(snap());
    restore(st.history.pop());
    emit("answer");
  }
  function forward() {
    touch();
    if (!st.future.length) {
      const t = skipTarget();
      if (!t) return;
      tx(() => {
        const same = STEP[t].section === STEP[st.stepId].section;
        st.stepId = t;
        st.leadOutcome = null; st.leadQuote = null; st.sectionOutcome = null; st.sectionDone = null; st.leadAge = 0;
        st.leadExtra = same ? null : (st.done[STEP[t].section] ? F.COPY.revisit : null);
        clearTransient();
      });
      emit("answer");
      return;
    }
    st.history.push(snap());
    restore(st.future.pop());
    emit("answer");
  }

  /* ── Effects ───────────────────────────────────────────── */
  function setField(fid, patch) {
    const f = st.fields[fid];
    if (!f) return;
    for (const [k, v] of Object.entries(patch)) f[k] = v;
    // Where the value came from (D19): record, card, the assistant (from what you said), or you (typed on the form)
    if (patch.value !== undefined && !patch.origin) f.origin = patch.value == null ? null : ['card', 'unreadable'].includes(patch.status) ? 'card' : patch.status === 'record' ? 'record' : 'assistant';
    if (patch.value !== undefined && patch.value != null) f.hidden = false;
    // Who said it, when someone is helping (shown as “from what Molene said”)
    if (patch.value !== undefined) f.saidBy = f.origin === 'assistant' && st.answeredBy && st.answeredBy.who === 'helper' ? (st.answeredBy.name || '') : null;
    st.flash.push(fid);
  }

  function confirmFields(fids) {
    for (const fid of fids) {
      const f = st.fields[fid];
      if (!f || f.value == null) continue;
      if (['record', 'said', 'card', 'check', 'unreadable', null].includes(f.status)) f.status = 'confirmed';
      if (f.sec === 'meds' && f.record != null && !f.medState) f.medState = 'listed';
      if (f.sec === 'history' && f.record != null && !f.condState) f.condState = 'have';
      if (f.sec === 'allergies' && f.record != null && f.status === 'confirmed' && !f.allergyState) f.allergyState = 'still';
    }
  }

  function run(effects, step, ans) {
    let result = 'go';
    for (const e of (typeof effects === 'function' ? effects(H) : effects) || []) {
      if (e === 'confirm') confirmFields(step.focus || []);
      else if (e === 'unsure') {
        const to = SEC[step.section].staff;
        const fids = (step.focus || []).filter((fid) => st.fields[fid].value != null);
        for (const fid of (fids.length ? fids : step.focus || [])) {
          setField(fid, { status: to, flagGroup: step.id, flagTitle: step.eyebrow, note: fids.length > 1 ? null : 'You weren’t sure this is still correct.' });
        }
        // one note for the group
        if (fids.length > 1) st.fields[fids[0]].note = 'You weren’t sure this is still correct.';
        st.sectionOutcome = F.COPY.unsure[to];
      } else if (e === 'update') { st.ui.sub = { type: 'chooser' }; result = 'stay'; }
      else if (e === 'staff') { st.ui.notice = { kind: 'staff', text: F.COPY.staff }; result = 'stay'; }
      else if (e === 'bhGate') { st.ui.bh = { stage: 'review', name: st.fields['consents.behavioral'].bhTo || '' }; st.ui.bhFocus = 'bh-h'; result = 'stay'; }
      else if (e === 'bhClear') { const f = st.fields['consents.behavioral']; f.bhTo = null; f.note = null; f.flagTitle = null; st.ui.bh = null; st.ui.bhNote = null; }
      else if (e === 'bhApprove') { bhApproveNow(); }
      else if (e === 'adInfo') { st.ui.ad = { stage: 'info' }; st.ui.adFocus = 'ad-h'; result = 'stay'; }
      else if (e === 'adClear') { const f = st.fields['consents.directive']; f.adReq = null; f.note = null; f.flagTitle = null; st.ui.ad = null; st.ui.adNote = null; }
      else if (e === 'adDone') { if (!st.fields['consents.directive'].adReq) { st.ui.adNote = F.AD.notSaved; st.ui.adFocus = 'ad-note'; result = 'stay'; } }
      else if (e === 'docsDone') { const left = docsLeft(); if (left.length) { st.ui.docsNote = F.DOCQ.copy.remaining(left.map((d) => st.fields[d.fid].label).join(', ')); result = 'stay'; } }
      else if (e === 'manual') {
        st.mode = 'manual';
        if (step.section === 'welcome') { st.done.welcome = true; st.stepId = firstStepOf('personal'); }
        result = 'stay';
      }
      else if (e.fill) { for (const [fid, v] of Object.entries(e.fill)) if (st.fields[fid] && st.fields[fid].value == null) setField(fid, { value: v, status: 'confirmed', origin: 'you' }); }
      else if (e.pick) { openPicker(e.pick, e.target || null); result = 'stay'; }
      else if (e.focusPick) { for (const fid of [].concat(e.open || e.focusPick)) st.ui.open[fid] = true; st.ui.focusPick = e.focusPick; st.ui.promptNote = F.COPY.chat.focusPick; st.ui.unlocked = true; result = 'stay'; }
      else if (typeof e === 'object' && 'helper' in e) st.answeredBy = e.helper ? Object.assign({}, st.answeredBy && st.answeredBy.who === 'helper' ? st.answeredBy : {}, e.helper, { who: 'helper' }) : { who: 'self' };
      else if (e === 'about') { st.ui.agree = true; result = 'stay'; }
      else if (e === 'retake') {
        if (st.sim.cameraError) { st.ui.error = { kind: 'camera' }; result = 'stay'; }
        else if (instant) applyCard();
        else { st.ui.camera = { next: (ans && ans.next) || step.next }; result = 'stay'; }
      } else if (e === 'submit') {
        const missing = SEC_ORDER.filter((id) => id !== 'review' && !st.done[id]);
        if (missing.length) { st.ui.error = { kind: 'incomplete', missing }; result = 'stay'; }
        else if (st.sim.submitError || st.ui.offline) { st.ui.error = { kind: 'submit' }; result = 'stay'; }
        else { st.submitted = true; clearTempData(); }
      } else if (e === 'reviewMode') { st.ui.review = true; result = 'stay'; }
      else if (e === 'restart') { restart(); return 'stop'; }
      else if (e.set) for (const [fid, patch] of Object.entries(e.set)) setField(fid, patch);
      else if (e.flag) {
        for (const fid of e.flag) setField(fid, { status: e.to, note: e.note || null, flagTitle: FLAG_TITLES[fid] || null });
        st.sectionOutcome = F.COPY.unsure[e.to];
      } else if (e.edit) {
        st.ui.sub = { type: 'edit', fid: e.edit, prefix: e.prefix || '', placeholder: e.placeholder || '', direct: true,
          next: (ans && ans.next) || step.next, draft: '' };
        result = 'stay';
      } else if (e.modal) { st.ui.modal = { doc: e.modal }; result = 'stay'; }
    }
    return result;
  }

  function applyCard() {
    setField('insurance.company', { status: 'card' });
    setField('insurance.plan', { status: 'card' });
    setField('insurance.memberId', { status: 'card' });
    setField('insurance.policyholder', { status: 'card' });
    setField('insurance.group', { status: 'unreadable', note: `From your ${S.visit.lastVisit} visit.` });
  }

  /* ── Navigation ────────────────────────────────────────── */
  function resolve(id) {
    let guard = 0;
    while (id && STEP[id] && STEP[id].when && !STEP[id].when(H) && guard++ < 50) id = STEP[id].next;
    return id;
  }

  function firstStepOf(sec) {
    const ok = (x) => !x.when || x.when(H);
    // The assistant reviews some sections together; the form keeps one page per section.
    if (st.mode !== 'manual') {
      const c = F.STEPS.find((x) => !x.clarify && (x.section === sec || (x.covers || []).includes(sec)) && ok(x));
      if (c) return c.id;
    }
    const s = F.STEPS.find((x) => x.section === sec && ok(x)) || F.STEPS.find((x) => x.section === sec);
    return s && s.id;
  }

  function advance(nextId) {
    const cur = STEP[st.stepId];
    let id = resolve(nextId);
    if (!id) return;
    const chat = st.mode !== 'manual';
    if (chat && st.returnTo && !STEP[id].clarify && !STEP[id].final) id = st.returnTo;
    if (id === st.returnTo) st.returnTo = null;
    // A section counts as done by where it sits in the step list (the opening question fills
    // reason for visit, but it belongs to Getting started; reason is only done once it's reviewed).
    if (chat) for (const c of [cur.listSec || cur.section, ...(cur.covers || [])]) if (c !== 'review') st.done[c] = true;
    // Step list (form order): a section with nothing to ask is passed over, so it counts as done
    if (chat) { const a = SEC_ORDER.indexOf(cur.listSec || cur.section), b = SEC_ORDER.indexOf(STEP[id].listSec || STEP[id].section); for (let k = a + 1; k < b; k++) if (SEC_ORDER[k] !== 'review') st.done[SEC_ORDER[k]] = true; }
    if (STEP[id].section !== cur.section) {
      st.done[cur.listSec || cur.section] = true;
      for (const c of cur.covers || []) if (c !== STEP[id].section) st.done[c] = true;
      if (!chat && st.done[STEP[id].section] && !STEP[id].final) {
        const open = SEC_ORDER.find((s) => !st.done[s]);
        id = open ? (open === 'review' ? 'review.submit' : firstStepOf(open)) : 'review.submit';
      }
      // The finished section gets its own status above the next one (complete, or what's left for staff).
      // A message the assistant still needs to say (like what it found in your answer) stays as a lead.
      st.leadOutcome = sectionFlags(cur.section).length ? null : st.sectionOutcome || null;
      st.sectionOutcome = null;
      st.leadAge = 0;
      const fromList = cur.listSec || cur.section, toList = STEP[id].listSec || STEP[id].section;
      st.sectionDone = fromList !== toList ? { sec: fromList, at: id } : null;
    } else {
      // The previous section's outcome stays for one more step, then clears (fewer words).
      st.leadAge = (st.leadAge || 0) + 1;
      st.leadOutcome = st.sectionOutcome || (st.leadAge < 2 ? st.leadOutcome : null);
      st.sectionOutcome = null;
    }
    st.stepId = id;
    clearTransient();
    if (STEP[id].final) { st.done.review = true; st.leadOutcome = null; st.leadQuote = null; }
  }

  /* Temporary assistant data (D17): what was said, drafts, undo history. Confirmed answers stay. */
  function clearTempData() {
    st.leadQuote = null; st.leadOutcome = null; st.leadExtra = null; st.history = []; st.future = [];
    Object.assign(st.ui, { transcript: '', draft: '' });
    st.chat = []; st.chatKey = null;
    st.tempCleared = true;
  }

  function clearTransient() {
    Object.assign(st.ui, { sub: null, voice: null, transcript: '', composer: false, draft: '', notice: null, error: null, camera: null, review: false, adding: null, open: {}, focusPick: null, secMenu: false, promptNote: null, unlocked: false, doc: null, docsNote: null, ad: null, adNote: null, adMore: false, bh: null, bhNote: null, reported: null, replied: false, samplesOpen: false });
  }

  const cur = () => STEP[st.stepId];

  /* ── What a reply added (12/17) ─────────────────────────
   * After the assistant reads a reply, it lists what went on the check-in, each with its field
   * state (Just added, Please check…). A value it still needs something for is marked Please check.
   * These are what the patient reported; the medical record itself changes only after staff review. */
  function receiptRows(before) {
    const R = F.COPY.receipt;
    const rows = [], seen = new Set();
    for (const fid of Object.keys(st.fields)) {
      const f = st.fields[fid], b = before[fid] || {};
      if (f.value == null || f.value === b.value || f.hidden) continue;
      let value = String(f.value), status = f.status || 'said', note = null;
      const m = value.match(/\s*\(([^)]*?) needed\)\s*$/);
      if (m) { value = value.slice(0, m.index); status = 'check'; note = R.missing(m[1]); }
      if (seen.has(value)) continue;    // e.g. a symptom that's also the reason for the visit
      seen.add(value);
      // Medicines are labeled by what kind of change it is; a record row ("On your record") by nothing else
      const label = f.group ? (f.group === 'New' ? R.added : R.changed) : f.label === 'On your record' ? R.changed : f.label;
      rows.push({ fid, sec: f.sec, label, value, status,
        was: b.value != null && f.record != null && b.value !== f.value ? String(b.value) : null, note });
    }
    return rows;
  }
  // Runs a reply's changes and keeps the list of what it added. If the question stays on screen
  // (a follow-up), the step is marked as "reported" so the answer buttons can change to match.
  function withReceipt(fn) {
    const before = JSON.parse(JSON.stringify(st.fields));
    const at = st.stepId;
    const out = fn();
    const rows = receiptRows(before);
    if (rows.length) {
      st.leadUpdates = rows;
      if (st.stepId === at && st.mode !== 'manual' && !st.ui.sub) st.ui.reported = { step: at, fids: rows.map((r) => r.fid) };
    }
    return out;
  }
  const reportedHere = () => !!(st.ui.reported && st.ui.reported.step === st.stepId);
  /* Answer buttons that fit what was just said. Once a change is reported, "Nothing's changed"
   * and "I'm not sure what's changed" no longer make sense: they become "That's everything for now",
   * "Yes, everything else is correct" or "Something else changed", or are hidden. */
  function ansFor(step, i) {
    const a = step.answers && step.answers[i];
    if (!a || !reportedHere()) return a;
    if (a.reported === false) return Object.assign({}, a, { hidden: true });
    if (a.reported) return Object.assign({}, a, a.reported);
    const R = F.COPY.reported;
    if (step.yesNo && i === step.yesNo.yes) return Object.assign({}, a, { label: R.rest });
    if (step.yesNo && i === step.yesNo.no) return Object.assign({}, a, { label: R.more });
    return a;
  }
  // "I can't say more": what they said is kept as they said it, and staff go over it with them.
  function reportStaff() {
    touch();
    if (!reportedHere()) return;
    tx(() => {
      const step = cur();
      const to = SEC[step.section].staff || 'desk';
      for (const fid of st.ui.reported.fids) {
        const f = st.fields[fid];
        if (!f) continue;
        if (!['nurse', 'desk'].includes(f.status)) f.status = to;
        f.note = F.COPY.reported.staffNote;
        f.flagTitle = FLAG_TITLES[fid] || f.flagTitle || null;
      }
      pushUser(F.COPY.reported.staff);
      st.leadQuote = null;
      st.sectionOutcome = F.COPY.reported.staffDone(to);
      advance(step.next);
    });
    emit('answer');
  }
  function showSamples() { st.ui.samplesOpen = true; emit('samples'); }

  /* ── Actions: answering ────────────────────────────────── */
  const answer = (...a) => tx(() => _answer(...a));
  function _answer(i) {
    touch();
    const step = cur();
    const ans = ansFor(step, i);
    if (!ans || (ans.hidden && ans !== step.answers[i])) return;   // hidden because a change was just reported
    // Choosing the assistant first shows the disclosure pop-up; it goes ahead only after "I agree"
    if (step.id === 'welcome.start' && ans.intent === 'yes' && !agreeing && !instant) {   // preset replays (instant) skip the pop-up
      // a typed or spoken "yes" already added a reply bubble; drop it until they agree
      if (skipUser && st.chat.length && st.chat[st.chat.length - 1].role === 'u') st.chat.pop();
      st.leadQuote = null; st.ui.agree = true; st.ui.error = null; emit('agree'); return;
    }
    st.ui.error = null; st.ui.notice = null;
    st.leadQuote = null; st.leadExtra = null;
    if (!skipUser) pushUser(val(ans.label));
    dryAns = val(ans.label);
    const r = run(ans.do, step, ans);
    if (r === 'go') advance(ans.next || step.next);
    if (ans.leadAfter && r === 'go') st.leadExtra = ans.leadAfter;
    emit('answer');
  }

  function sample(i, opts) {
    touch();
    const step = cur();
    const sm = step.samples && step.samples[i];
    if (!sm) return;
    const go = () => applySample(sm, sm.text);
    if (instant || (opts && opts.instant)) { hear(sm.text, go, opts); return; }
    hear(sm.text, () => propose(sm.text, go), opts);
  }

  /* ── Check before saving (spoken answers) ────────────────
   * After you speak, nothing is saved yet. The listening panel shows what was heard and
   * what will go on the record; "That's right" saves it, "Say it again" throws it away. */
  let pendingApply = null;
  let dryAns = null;
  function dryRun(fn) {
    const before = snap();
    const ui = JSON.parse(JSON.stringify(st.ui));
    const hist = st.history.slice(), fut = st.future.slice(), flash = (st.flash || []).slice();
    dryAns = null; muted = true;
    let out;
    try {
      fn();
      out = { fields: JSON.parse(JSON.stringify(st.fields)), stepId: st.stepId, sub: st.ui.sub ? st.ui.sub.type : null,
        failed: !!(st.ui.error || (st.ui.sub && st.ui.sub.error)), ans: dryAns };
    } finally {
      muted = false;
      for (const k of SNAP_KEYS) st[k] = before[k];
      for (const k of Object.keys(st.ui)) delete st.ui[k];
      Object.assign(st.ui, ui);
      st.history = hist; st.future = fut; st.flash = flash;
    }
    return { before: before.fields, ...out };
  }
  // What the answer will put on the record, in plain lines.
  function heardLines(r) {
    const C = F.COPY.heard;
    const lines = [], still = [], staff = [];
    for (const fid of Object.keys(r.fields)) {
      const a = r.fields[fid], b = r.before[fid];
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      const label = a.label || fid;
      // Rows labeled "On your record" are named by what they are (e.g. "Penicillin allergy")
      const named = a.label === 'On your record' ? (FLAG_TITLES[fid] || a.record || label) : label;
      if (!b || a.value !== b.value) {
        if (a.value && !lines.some((l) => l.label === label && l.value === a.value)) lines.push({ label, value: a.value, was: b && b.value && b.value !== a.value ? b.value : null });
        else if (['nurse', 'desk'].includes(a.status)) staff.push(label);
      } else if (a.status === 'confirmed') still.push(named);
      else if (['nurse', 'desk', 'check', 'conflict'].includes(a.status)) staff.push(named);
    }
    if (still.length) lines.push({ label: C.still, value: still.length > 3 ? C.andMore(still.slice(0, 3), still.length - 3) : still.join(', ') });
    if (staff.length) lines.push({ label: C.staff, value: staff.join(', ') });
    // The answer it matched comes first, so the patient sees how their words were read
    if (r.ans) lines.unshift({ label: C.answer, value: r.ans });
    if (!lines.length && r.sub === 'chooser') lines.push({ label: C.answer, value: C.somethingChanged });
    return lines;
  }
  function propose(quote, fn, src, by, liveDown) {
    const r = dryRun(fn);
    if (r.failed) { fn(); return; }    // e.g. a phone number that isn't valid: show the usual error, nothing saved
    pendingApply = fn;
    st.ui.voice = 'confirm';
    st.ui.transcript = quote;
    st.ui.heard = { quote, lines: heardLines(r), src: src || 'voice', by: by || 'sim', liveDown: !!liveDown };
    emit('voice');
  }
  // Couldn't tell which answer was meant. The words stay on screen; the patient can save them
  // for staff, pick the answer they meant, or say it another way. Nothing is changed yet.
  function unclear(quote, src, opts) {
    pendingApply = null;
    const step = cur();
    const sub = st.ui.sub;
    st.ui.voice = 'confirm';
    st.ui.transcript = quote;
    st.ui.heard = { quote, lines: [], unclear: true, src: src || 'voice', keep: canKeep(step), liveDown: !!(opts && opts.liveDown), by: (opts && opts.by) || 'sim',
      to: SEC[step.section].staff || 'desk',
      picks: sub ? [] : (step.answers || []).map((a, i) => ({ i, label: val(a.label) })) };
    emit('voice');
  }
  function confirmHeard() {
    touch();
    const fn = pendingApply;
    pendingApply = null;
    st.ui.voice = null; st.ui.heard = null; st.ui.transcript = '';
    if (fn) fn(); else emit('voice');
  }
  function dropHeard() { pendingApply = null; st.ui.heard = null; st.ui.voice = null; st.ui.transcript = ''; }

  const applySample = (...a) => tx(() => _applySample(...a));
  function _applySample(sm, quote) {
    const step = cur();
    st.leadQuote = F.COPY.youSaid(quote);
    if (!skipUser) pushUser(quote);
    withReceipt(() => run(sm.do, step, sm));
    if (sm.outcome) st.sectionOutcome = sm.outcome;
    st.leadExtra = sm.leadAfter || null;
    if (sm.next === 'stay') { /* the question stays, with what was just added (e.g. Contact after the new emergency contact) */ }
    else if (sm.next) advance(sm.next);
    else if (!step.listening) advance(step.next);
    else { st.ui.voice = 'heard'; }
    emit('answer');
  }

  /* "Hearing" a reply: words stream in, then a short processing state, then apply. */
  // hearTok: a newer hear() or a cancel makes older timers do nothing.
  let hearTok = 0;
  let hearSkip = null;
  function hear(text, then, opts) {
    clearInterval(streamTimer);
    const tok = ++hearTok;
    hearSkip = null;
    if (instant || (opts && opts.instant)) { st.ui.transcript = text; then(); return; }
    const reduce = st.settings.motion === 'reduce';
    const words = text.split(' ');
    st.ui.voice = 'listening'; st.ui.transcript = ''; st.ui.composer = false;
    emit('voice');
    let n = 0;
    let finished = false;
    const finish = () => {
      if (tok !== hearTok || finished) return;
      finished = true; hearSkip = null;
      st.ui.voice = 'processing'; emit('voice');
      setTimeout(() => { if (tok !== hearTok) return; st.ui.voice = null; then(); }, reduce ? 300 : 900);
    };
    // "Done" while the words are still coming: show them all and go on.
    hearSkip = () => { clearInterval(streamTimer); st.ui.transcript = text; finish(); };
    if (reduce) { st.ui.transcript = text; emit('voice'); setTimeout(finish, 400); return; }
    streamTimer = setInterval(() => {
      if (tok !== hearTok) { clearInterval(streamTimer); return; }
      n++; st.ui.transcript = words.slice(0, n).join(' ');
      emit('voice');
      if (n >= words.length) { clearInterval(streamTimer); setTimeout(finish, 500); }
    }, 140);
  }
  function cancelVoice() {
    hearTok++; hearSkip = null; clearInterval(streamTimer);
    dropHeard(); emit('voice');
  }
  function skipVoice() { if (hearSkip) hearSkip(); }

  /* ── Understanding typed or spoken text (simulated) ──────
   * Each reply is read against the CURRENT question: what each answer means (flow.js `means`),
   * yes / no with negation ("I'm not allergic anymore" is a no), "nothing changed", "not sure".
   * Every answer gets a score; only a clear winner is used. Anything else is "unclear": the
   * words are kept, never thrown away, and can be saved with the question for staff (keep). */
  const normT = (t) => ' ' + String(t).toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"]/g, '').replace(/[^a-z0-9'\s-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const UNSURE = /\b(not (really |totally |entirely |completely |quite )?sure|unsure|don'?t know|do not know|no idea|don'?t remember|can'?t remember|cannot remember|idk|not certain|i forget|i forgot|rather not( say)?|prefer not( to say)?|talk to (my|a|the) (nurse|doctor))\b/;
  const STAFF = /\b(staff|front desk|a person|real person|human|someone|have a question|ask a question|questions?)\b/;
  const ABOUT = /\b(what can|what is|what does|how does|explain|privacy|tell me more)\b/;
  const CHANGE = /\b(change|changed|changes|update|updated|different|wrong|incorrect|out of date|outdated|moved|switched|new|fix|edit|missing|not right|isn'?t right)\b/;
  const LEAD_YES = /^ (yes|yeah|yep|yup|ya|yes please|correct|that'?s right|right|i think so|i believe so|sure|of course|definitely|absolutely|uh huh|ok|okay)\b/;
  const LEAD_NO = /^ (no|nope|nah|not really|negative)\b|\b(i don'?t think so|i don'?t believe so|not that i (know|remember|recall|know of))\b/;
  const POS = /\b(yes|yeah|yep|yup|correct|still|true|definitely|absolutely|certainly|i do|i am|it does|it is|i think so)\b/;
  const NEG = /\b(no|not|never|nope|nah|none|isn'?t|aren'?t|wasn'?t|weren'?t|don'?t|doesn'?t|didn'?t|haven'?t|hasn'?t|hadn'?t|won'?t|can'?t|cannot|anymore|any more|no longer|outgrew|grew out)\b/;
  const NOCHANGE = /\b(nothing|no|not|none|haven'?t|hasn'?t|didn'?t|same)\b[\w\s']*\b(change|changed|changes|new|different)\b|\b(all|everything)\b[\w\s']*\b(same|good|right|correct|fine)\b/;
  const BUT = /\b(but|except|although|however|though|apart from|other than)\b/;
  // Short natural answers for questions whose buttons have no yes/no meaning (index = answer position).
  const ALIASES = {
    'welcome.start': [[0, /\b(assistant|with (the )?(ai|help))\b/], [1, /\b(on my own|myself|manual|without|the form|by myself)\b/]],
    'chat.who': [[0, new RegExp(`^ (it'?s )?(just )?(me|myself)\\b|\\b${S.patient.first.toLowerCase()}\\b|\\bi'?m the patient\\b|\\bfor myself\\b`)], [1, /\b(help|helping|for (my|her|him|them)|daughter|son|spouse|wife|husband|partner|caregiver|someone else|family|friend)\b/]],
    'chat.helper': [[0, /\b(son|daughter|child|kid)\b/], [1, /\b(spouse|wife|husband|partner)\b/], [2, /\b(caregiver|carer|aide|nurse)\b/], [3, /\b(friend|sister|brother|niece|nephew|cousin|aunt|uncle|grand\w*|neighbou?r|other)\b/]],
    'chat.open': [[0, /\b(nothing|no|none|same|checkup|check-up|check up|annual|physical|routine|yearly)\b/]],
    'reason.onset': [[0, /\b(a (few|couple( of)?) weeks|weeks ago|last week|days? ago|recently)\b/], [1, /\b(a (few|couple( of)?) months|months ago|last month)\b/]],
    'symptoms.daily': [[2, /\b(a lot|lots|every day|always|constantly|severe|bad|really)\b/], [1, /\b(some|most days|moderate|often)\b/], [0, /\b(little|now and then|sometimes|rarely|mild|bit|not much)\b/]],
    'symptoms.mood': [[3, /\b(nearly every|every day|always|all the time|daily)\b/], [2, /\b(more than half|often|most days|a lot)\b/], [1, /\b(several|some days|sometimes|few days|a few|couple|occasionally)\b/], [0, /\b(not at all|no|never|none|fine|good|not really|nope)\b/]],
    'symptoms.falls': [[0, /\b(no|never|haven'?t|not|none)\b/], [1, /\b(fell|fallen|fall|falls|tripped|slipped|yes)\b/]],
    'history.hospital': [[0, /\b(no|never|haven'?t|none)\b/], [1, /\b(yes|once|twice|stayed|was in|admitted)\b/]],
    'history.confirm': [[0, /^ (no,? nothing( new)?|nothing new|nothing( has)? changed) $/]],
    'family.siblings': [[1, /\b(no siblings|only child|don'?t have)\b/]],
    'consents.directive': [[2, /\b(info|information|what is|tell me|learn)\b/]],
  };
  const STOP = new Set(['the', 'and', 'that', 'this', 'with', 'have', 'just', 'what', 'from', 'your', 'they', 'them', 'yes', 'not', 'for', 'are', 'its', "it's", 'all', "i'm", "i've", "i'd", "don't", 'one', 'you', 'can', 'any']);
  const words = (t) => (t.toLowerCase().match(/[a-z0-9']+/g) || []).filter((w) => w.length > 3);
  const sampleWords = (t) => (t.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z0-9']+/g) || []).filter((w) => (w.length > 2 || /^\d+$/.test(w)) && !['the', 'and', 'for', 'but', 'that', 'this', 'with', 'i\'m', 'now'].includes(w));
  const NUMW = /^(\d[\d,]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred|thousand)$/;

  // Which answer is "yes" and which is "no" for this question (flow.js `yesNo` overrides)
  function yesNoOf(step, answers) {
    if (step.yesNo) return { y: step.yesNo.yes ?? -1, n: step.yesNo.no ?? -1 };
    const lab = answers.map((a) => normT(val(a.label)));
    let y = lab.findIndex((l) => /^ yes\b/.test(l)), n = lab.findIndex((l) => /^ no\b/.test(l));
    if (y < 0) y = answers.findIndex((a) => a.intent === 'yes');
    if (n < 0) n = answers.findIndex((a) => a.intent === 'no');
    if (y === n) y = -1;
    return { y, n };
  }

  /* Scores every answer of the current question. Returns { i, scores } or { i: -1 } when unclear. */
  function interpret(text, step) {
    step = step || cur();
    const answers = step.answers || [];
    const t = normT(text);
    const nw = t.trim().split(' ').length;
    const long = step.freeText && nw > 8;
    const sc = answers.map(() => 0);
    const add = (i, n) => { if (i >= 0 && i < sc.length) sc[i] += n; };
    const lab = answers.map((a) => normT(val(a.label)));
    // 1 · Said the button's own words, or "the first one"
    lab.forEach((l, i) => {
      if (t === l) add(i, 20);
      else if (l.trim().length > 4 && t.includes(l)) add(i, 10);
      else if (!long && nw >= 2 && t.trim().length >= 6 && l.includes(t)) add(i, 10);
    });
    const ord = t.match(/^ (?:the |option |number )?(1|2|3|4|one|two|three|four|first|second|third|fourth)(?: one| option)? $/);
    if (ord) add({ 1: 0, one: 0, first: 0, 2: 1, two: 1, second: 1, 3: 2, three: 2, third: 2, 4: 3, four: 3, fourth: 3 }[ord[1]], 20);
    // 2 · What each answer means, in other words (flow.js) and short replies (ALIASES)
    answers.forEach((a, i) => { if ((a.means || []).some((re) => re.test(t))) add(i, 6); });
    if (!long) for (const [i, re] of (ALIASES[step.id] || [])) if (re.test(t)) add(i, 6);
    // 3 · Not sure / ask staff / something changed / what is this
    const unsure = UNSURE.test(t);
    answers.forEach((a, i) => {
      // A short "not sure" is the answer; in a longer reply it's a hedge on something else ("not sure, maybe a year ago")
      if (a.intent === 'unsure' && unsure) add(i, nw <= 6 || /\b(rather not|prefer not|talk to)\b/.test(t) ? 8 : 2);
      if (a.intent === 'staff' && STAFF.test(t)) add(i, 5);
      if (a.intent === 'about' && ABOUT.test(t)) add(i, 8);
    });
    const hasChange = answers.some((a) => a.intent === 'change');
    const nothing = NOCHANGE.test(t) && !BUT.test(t);
    if (nothing) {
      let k = hasChange ? answers.findIndex((a) => a.intent === 'yes') : answers.findIndex((a) => a.intent === 'no');
      if (k < 0) k = answers.findIndex((a) => a.intent === 'yes');
      add(k, 8);
      answers.forEach((a, i) => { if (a.intent === 'change') add(i, -8); });
    } else if (CHANGE.test(t)) answers.forEach((a, i) => { if (a.intent === 'change') add(i, 5); });
    // 4 · Yes or no, with negation. "Not sure" is taken out first so its "not" isn't a no.
    const pen = new Set();
    const { y, n } = yesNoOf(step, answers);
    if (!long && (y >= 0 || n >= 0)) {
      const p = t.replace(UNSURE, ' ');
      const lead = LEAD_NO.test(p) ? 'no' : LEAD_YES.test(p) ? 'yes' : null;
      const pos = POS.test(p), neg = NEG.test(p);
      const pol = lead || (pos && !neg ? 'yes' : neg && !pos ? 'no' : null);
      const [hit, miss] = pol === 'yes' ? [y, n] : pol === 'no' ? [n, y] : [-1, -1];
      if (pol) {
        add(hit, lead ? 8 : 3);
        if (hit >= 0 && miss >= 0) { add(miss, lead ? -6 : -5); pen.add(miss); }
      }
    }
    // 5 · A word only one answer uses ("retake", "siblings"), unless that answer was just ruled out
    if (!long) {
      const tw = new Set((t.match(/[a-z']+/g) || []).filter((w) => w.length > 2 && !STOP.has(w)));
      const sets = lab.map((l) => new Set((l.match(/[a-z']+/g) || []).filter((w) => w.length > 2 && !STOP.has(w))));
      sets.forEach((s, i) => {
        if (pen.has(i)) return;
        const own = [...s].filter((w) => tw.has(w) && sets.every((o, j) => j === i || !o.has(w)));
        add(i, Math.min(4, own.length * 2));
      });
    }
    const order = sc.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
    const best = order[0], second = order[1] || [-99, -1];
    const ok = best && best[0] >= 6 && best[0] - second[0] >= 3;
    return { i: ok ? best[1] : -1, scores: sc };
  }

  const tag = (fn, how) => { fn.how = how; return fn; };
  function understand(text) {
    const step = cur();
    const t = text.trim();
    if (!t) return null;
    const sub = st.ui.sub;
    if (sub && sub.type === 'edit') return tag(() => saveEdit(t), 'edit');
    if (sub && sub.type === 'chooser') {
      const fid = (step.focus || []).find((id) => t.toLowerCase().includes(st.fields[id].label.toLowerCase()));
      return fid ? tag(() => chooseField(fid), 'label') : null;
    }
    if (/^(go )?back\.?$/i.test(t) || /^previous( question)?\.?$/i.test(t)) return tag(() => back(), 'back');
    if (step.understandsLastName) {
      const m = t.match(/^(?:(?:it['’]?s|it is|her last name is|the last name is|last name is|she['’]?s|molene)\s+)?([A-Za-zÀ-ÿ'’-]{2,})\.?$/i);
      if (m && !/^(yes|no|nope|yeah|okay|ok|sure|later|staff)$/i.test(m[1])) return tag(() => { run(step.answers[0].do, step, step.answers[0]); saveEdit(m[1].charAt(0).toUpperCase() + m[1].slice(1)); }, 'interpreted');
    }
    // Said (nearly) the demo's scripted sample? Only a close copy counts, and every number in
    // the sample must be there: "about a year ago" is not the sample "About two months ago".
    // A sample marked `byParts` is understood only through its `part` samples, so a reply gets
    // exactly the changes it mentioned (one, two or all three), never one it didn't (12/17).
    // `preset` samples exist only for the state gallery and are never matched.
    if (step.samples) {
      const tw = new Set(sampleWords(t));
      const parts = [];
      for (const sm of step.samples) {
        if (sm.preset || sm.byParts || (sm.when && !sm.when(H))) continue;
        const sw = [...new Set(sampleWords(sm.text))];
        if (!sw.length) continue;
        const hit = sw.filter((w) => tw.has(w)).length;
        const nums = sw.filter((w) => NUMW.test(w)).every((w) => tw.has(w));
        if (!(nums && hit / sw.length >= (sw.length < 6 ? 0.75 : 0.5))) continue;
        if (!sm.part) return tag(() => applySample(sm, t), 'interpreted');
        parts.push(sm);
      }
      if (parts.length) {
        const sm = parts.length === 1 ? parts[0] : { do: parts.flatMap((p) => p.do), leadAfter: parts[0].leadAfter, next: parts[0].next };
        return tag(() => applySample(sm, t), 'interpreted');
      }
    }
    const answers = step.answers || [];
    // Exactly a button's words
    const exact = answers.findIndex((a) => normT(val(a.label)) === normT(t));
    if (exact >= 0) return tag(() => answer(exact), 'label');
    // Consent needs a clear yes; never read agreement into anything else
    if (step.id === 'consents.agree') {
      const note = (n) => tag(() => { st.ui.promptNote = n; emit(); }, 'interpreted');
      if (/\b(question|ask|staff|explain|what does)\b/i.test(t)) return note(F.DOCQ.copy.openFirst);
      if (/\b(continue|next|move on|go on|done)\b/i.test(t)) return tag(() => answer(0), 'interpreted');
      if (/\b(agree|yes|yeah|yep|accept|i do|okay|ok|all)\b/i.test(t)) return note(F.DOCQ.copy.oneEach);
      return null;
    }
    // Family list: a plain yes means 'let me pick'
    if (/^family\.(ask|habits|siblings)$/.test(step.id) && /^\s*(yes|yeah|yep|some|a few)\b/i.test(t)) return tag(() => { st.ui.promptNote = 'Tap each one below that applies, then tap Done.'; emit(); }, 'interpreted');
    const r = interpret(t, step);
    if (r.i >= 0) { const i = r.i; return tag(() => answer(i), 'interpreted'); }
    return null;
  }

  /* Unclear: the words are kept with the question. Saving them flags the question for staff;
   * a field with nothing on record can hold the patient's own words. A record value is never replaced. */
  const canKeep = (step) => !!step && !step.noKeep && !step.final && st.mode !== 'manual';
  const keep = (...a) => tx(() => _keep(...a));
  function _keep(quote) {
    const step = cur();
    const C = F.COPY.kept;
    const to = SEC[step.section].staff || 'desk';
    st.ui.error = null; st.ui.notice = null;
    pushUser(quote);
    const own = [].concat(step.keepAs || []).filter((fid) => st.fields[fid] && st.fields[fid].record == null);
    if (own.length) for (const fid of own) setField(fid, { value: C.value(quote), status: to, note: C.inWords, flagGroup: step.id, flagTitle: step.eyebrow, kept: quote });
    else {
      const fids = (step.focus || []).filter((fid) => st.fields[fid]);
      fids.forEach((fid, k) => setField(fid, { status: to, flagGroup: step.id, flagTitle: step.eyebrow, note: k === 0 ? C.note(quote) : null, kept: quote }));
    }
    st.sectionOutcome = C.outcome[to];
    st.leadQuote = F.COPY.youSaid(quote);
    advance(step.next || (step.answers && step.answers[0] && step.answers[0].next));
    st.leadQuote = F.COPY.youSaid(quote);
    emit('answer');
  }
  function keepHeard() {
    touch();
    const h = st.ui.heard;
    if (!h || !h.keep) return;
    dropHeard();
    keep(h.quote);
  }
  // From the unclear sheet: the answer they meant
  function pickHeard(i) {
    touch();
    dropHeard();
    answer(i);
  }

  const SENSITIVE = new Set(['meds', 'allergies', 'history']);
  function submitText(text, source) {
    touch();
    const t = (text || '').trim();
    if (!t) { st.ui.error = { kind: source === 'voice' ? 'noSpeech' : 'empty' }; emit(); return; }
    if (st.ui.doc && st.ui.doc.stage === 'ask') { st.ui.composer = false; st.ui.draft = ''; askDoc(t, source); return; }
    if (st.ui.ad && st.ui.ad.stage === 'ask') { st.ui.composer = false; st.ui.draft = ''; adSave(t); return; }
    // Behavioral health: on the approve step, a yes / no decides; anything else is the provider's name
    if (st.ui.bh && st.ui.bh.stage === 'review') {
      st.ui.composer = false; st.ui.draft = '';
      const lo = ' ' + t.toLowerCase().replace(/[’‘]/g, "'") + ' ';
      // Unsure or a question: never guess; say what the choices are
      if (/\?|\b(not sure|don't know|unsure|maybe|what|why|how|who)\b/.test(lo)) { st.ui.bhNote = F.BH.typedUnsure; st.ui.bhFocus = 'bh-note'; emit('bh'); return; }
      if (/^\s*(no|nope)\b|\b(don't share|do not share|decline|rather not|no thanks|not share)\b/.test(lo)) { bhDecide('no'); return; }
      if (/^\s*(yes|yeah|yep|ok|okay)\b|\b(approve|share (them|it|my records)|go ahead)\b/.test(lo)) { bhDecide('yes'); return; }
      setBhName(t); return;
    }
    const act = understand(t);
    st.ui.composer = false; st.ui.draft = '';
    const how = act && act.how;
    const apply = () => tx(() => { st.leadQuote = F.COPY.youSaid(t); pushUser(t); skipUser = true; try { (how === 'back' ? act() : withReceipt(act)); } finally { skipUser = false; } if (!st.leadQuote && !st.ui.error) st.leadQuote = F.COPY.youSaid(t); emit('answer'); });
    // Live AI on: the model reads everything except a button's exact words (and Back / typed edits).
    // The simulated reading is kept only as a fallback if the live AI doesn't respond.
    if (liveOn() && st.mode !== 'manual' && (!act || how === 'interpreted')) { liveAsk(t, source, act ? apply : null); return; }
    // Spoken answers, and typed answers the assistant interpreted about medicines, allergies or
    // health history, are checked with the patient before anything is saved.
    const check = !instant && how !== 'back' && st.mode !== 'manual' &&
      (source === 'voice' || (how === 'interpreted' && SENSITIVE.has(cur().section)));
    if (!act && !instant && st.mode !== 'manual') { unclear(t, source); return; }
    if (act && check) { propose(t, apply, source); return; }
    if (!act) {
      st.ui.voice = null;
      if (source === 'type') st.ui.composer = true;   // keep the box open so they can try again
      st.ui.error = { kind: 'notUnderstood', quote: t };
      emit();
      return;
    }
    if (instant || (st.ui.sub && st.ui.sub.type === 'edit')) { tx(() => { pushUser(t); skipUser = true; try { (st.ui.sub || how === 'back' ? act() : withReceipt(act)); } finally { skipUser = false; } }); return; }
    st.ui.voice = 'processing'; st.ui.transcript = t; st.ui.error = null;
    emit('voice');
    setTimeout(() => {
      st.ui.voice = null;
      st.leadQuote = F.COPY.youSaid(t);
      tx(() => { pushUser(t); skipUser = true; try { (how === 'back' ? act() : withReceipt(act)); } finally { skipUser = false; } });
      if (!st.leadQuote && !st.ui.error) { st.leadQuote = F.COPY.youSaid(t); emit(); }
    }, st.settings.motion === 'reduce' ? 200 : 700);
  }

  /* ── Actions: update path ──────────────────────────────── */
  const chooseField = (...a) => tx(() => _chooseField(...a));
  function _chooseField(fid) {
    touch();
    const step = cur();
    if (fid.startsWith('history.') && st.fields[fid]) {
      st.ui.sub = null;
      const f = st.fields[fid];
      if (f.record != null) { st.ui.focusPick = fid; emit('med'); return; }
      openPicker(f.kind === 'hospital' ? 'hospital' : f.kind === 'surgery' ? 'surgery' : 'condition'); emit('addMed'); return;
    }
    if (fid.startsWith('allergies.') && st.fields[fid]) {
      st.ui.sub = null;
      if (st.fields[fid].record != null) { st.ui.focusPick = fid; emit('med'); return; }
      openPicker('allergy'); emit('addMed'); return;
    }
    if (fid.startsWith('family.') && st.fields[fid]) { st.ui.sub = null; st.ui.open[fid] = true; st.ui.focusPick = fid; emit('med'); return; }
    // Medicines are changed with the row's own answers, not a text box
    if (fid.startsWith('meds.') && st.fields[fid]) {
      st.ui.sub = null;
      if (st.fields[fid].record != null) { _setMed(fid, 'changed'); return; }
      addMed(fid); return;
    }
    if (step.updateRoutes && step.updateRoutes[fid]) {
      st.stepId = step.updateRoutes[fid];
      clearTransient(); st.leadQuote = null;
      emit('answer');
      return;
    }
    st.ui.sub = { type: 'edit', fid, from: st.ui.sub && st.ui.sub.type === 'chooser' ? 'chooser' : 'pencil', draft: '' };
    st.ui.error = null;
    emit('edit');
  }

  function editField(fid) { // pencil on a field
    if (st.mode === 'manual') { st.ui.sub = { type: 'edit', fid, from: 'manual', draft: '' }; emit('edit'); return; }
    chooseField(fid);
  }

  const PHONE = new Set(['contact.phone', 'contact.ecPhone']);
  const NAME = new Set(['personal.legalFirst', 'personal.legalLast', 'personal.preferred', 'contact.ecName']);

  /* Dates: "Mar 14, 1967", "March 14 1967", "14 March 1967", "03/14/1967", "1967-03-14" → "Mar 14, 1967" */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function parseDate(raw) {
    const t = String(raw || '').trim();
    const mi = (s) => MON.findIndex((m) => m.toLowerCase() === s.slice(0, 3).toLowerCase()) + 1;
    let m, d, y, x;
    if ((x = t.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/))) [m, d, y] = [+x[1], +x[2], +x[3]];
    else if ((x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
    else if ((x = t.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/))) [m, d, y] = [mi(x[1]), +x[2], +x[3]];
    else if ((x = t.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,})\.?,?\s+(\d{4})$/))) [d, m, y] = [+x[1], mi(x[2]), +x[3]];
    else return null;
    const dt = new Date(y, m - 1, d);
    if (!m || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d || y < 1900 || dt > new Date()) return null;
    return { m, d, y, text: `${MON[m - 1]} ${d}, ${y}` };
  }
  // "female" before "male": the word contains it
  function parseSex(t) {
    const s = t.toLowerCase();
    if (/\b(prefer not|rather not|not say|skip|don'?t want to say)\b/.test(s)) return 'Prefer not to say';
    if (/\b(female|woman|girl)\b/.test(s) || /^\s*f\.?\s*$/.test(s)) return 'Female';
    if (/\b(male|man|boy)\b/.test(s) || /^\s*m\.?\s*$/.test(s)) return 'Male';
    return null;
  }

  function validate(fid, raw) {
    const t = raw.trim();
    if (!t) return { error: 'Enter an answer, or choose Cancel.' };
    if (fid === 'personal.dob') { const p = parseDate(t); return p ? { value: p.text } : { error: F.COPY.pick.dobError }; }
    if (fid === 'personal.sex') { const v = parseSex(t); return v ? { value: v } : { error: F.COPY.pick.sexError }; }
    if (PHONE.has(fid)) {
      const d = t.replace(/\D/g, '');
      if (d.length !== 10) return { error: 'Enter a 10-digit phone number, like (541) 555-0110.' };
      return { value: `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` };
    }
    if (NAME.has(fid) && !/^[A-Za-zÀ-ÿ'’ .-]+$/.test(t)) return { error: 'Use letters only. Spaces, hyphens and apostrophes are fine.' };
    if (fid === 'contact.email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return { error: 'Enter an email address, like name@example.com.' };
    return { value: t };
  }

  const saveEdit = (...a) => tx(() => _saveEdit(...a));
  function _saveEdit(raw) {
    touch();
    const sub = st.ui.sub;
    if (!sub || sub.type !== 'edit') return;
    const input = raw != null ? raw : sub.draft || '';
    const res = validate(sub.fid, input);
    if (res.error) { sub.error = res.error; sub.draft = input; emit('editError'); return; }
    const f = st.fields[sub.fid];
    const old = f.record;
    const value = (sub.prefix || '') + res.value;
    const note = sub.prefix ? f.note
      : (old != null && old !== value ? `${F.COPY.onRecord(old)} ${F.COPY.staffUpdates}` : null);
    if (raw == null && !skipUser) pushUser(value);
    setField(sub.fid, { value, status: 'said', note, origin: raw != null && st.mode !== 'manual' ? 'assistant' : 'you' });
    if (st.mode === 'manual') { st.ui.sub = null; emit('saved'); return; }
    const step = cur();
    if (sub.direct) {
      st.leadQuote = null;
      if (!sub.prefix) st.sectionOutcome = F.COPY.update.saved(f.label);
      advance(sub.next || step.next);
    } else {
      st.leadOutcome = F.COPY.update.saved(f.label);
      st.leadQuote = null;
      st.ui.sub = { type: 'more' };
    }
    emit('saved');
  }

  function cancelEdit() {
    const sub = st.ui.sub;
    st.ui.sub = sub && sub.from === 'chooser' ? { type: 'chooser' } : null;
    emit('edit');
  }
  function setDraft(text) { if (st.ui.sub) st.ui.sub.draft = text; }
  // One tap on a set choice (e.g. Female / Male / Prefer not to say) saves it as the patient's own answer
  function saveChoice(v) { if (!st.ui.sub || st.ui.sub.type !== 'edit') return; st.ui.sub.draft = v; saveEdit(); }
  const cancelChooser = (...a) => tx(() => _cancelChooser(...a));
  function _cancelChooser() { // "Never mind, it's correct"
    const step = cur();
    st.ui.sub = null;
    confirmFields(step.focus || []);
    advance(step.next);
    emit('answer');
  }
  const moreDone = (...a) => tx(() => _moreDone(...a));
  function _moreDone() {
    const step = cur();
    confirmFields((step.focus || []).filter((fid) => st.fields[fid].status !== 'said'));
    st.ui.sub = null;
    advance(step.next);
    emit('answer');
  }
  function moreAnother() { st.ui.sub = { type: 'chooser' }; emit('edit'); }

  /* ── Camera (simulated) ────────────────────────────────── */
  const capture = (...a) => tx(() => _capture(...a));
  function _capture() {
    const next = st.ui.camera && st.ui.camera.next;
    st.ui.camera = null;
    applyCard();
    if (STEP[st.stepId].id === 'insurance.group') st.leadOutcome = 'The group number still isn’t readable.';
    advance(next || 'insurance.group');
    emit('answer');
  }
  function cancelCamera() { st.ui.camera = null; emit(); }

  /* ── Medicines: one row each, answered directly on the form ──
     Still taking as listed / Dose or schedule changed / No longer taking.
     A tap on the form is the patient's own answer, so it counts as confirmed. */
  const drugName = (v) => (v || '').split(/\s\d/)[0];
  function syncMed(f) {
    if (f.medState === 'listed') { f.value = f.record; f.status = 'confirmed'; f.note = null; }
    else if (f.medState === 'stopped') { f.value = f.record; f.status = 'confirmed'; f.note = F.COPY.meds.stoppedNote; }
    else if (f.medState === 'changed') {
      const c = f.change || {};
      if (c.dose) {
        // never borrow how often from the old prescription: only what the patient gave
        f.value = `${drugName(f.record)} ${c.dose}${c.often ? ', ' + c.often.toLowerCase() : ''}`;
        if (f.origin !== 'assistant') f.status = 'confirmed';   // the patient typed it: their own answer
        else if (f.status === 'nurse') f.status = 'said';
        f.note = `${F.COPY.onRecord(f.record)}${c.since ? ' ' + F.COPY.meds.sinceNote(c.since) : ''}${c.often ? '' : ' ' + F.COPY.meds.noOften}`.replace('..', '.');
      } else { f.status = 'nurse'; f.note = F.COPY.meds.blankNote; f.flagTitle = `${drugName(f.record)} dose`; }
    }
  }
  const setMed = (...a) => tx(() => _setMed(...a));
  function _setMed(fid, v) {
    touch();
    const f = st.fields[fid];
    if (!f || f.record == null) return;
    f.medState = f.medState === v && v !== 'changed' ? f.medState : v;
    if (v === 'changed') f.change = f.change || { dose: '', often: '', since: '' };
    else f.change = null;
    f.origin = v === 'listed' ? 'record' : 'you';
    syncMed(f);
    st.flash.push(fid);
    emit('med');
  }
  // Typing in the "What changed?" boxes: saved quietly (no redraw while typing)
  function setMedChange(fid, key, val) {
    const f = st.fields[fid];
    if (!f || f.medState !== 'changed') return;
    f.change = Object.assign({}, f.change, { [key]: val.trim() });
    f.origin = 'you';
    syncMed(f);
  }
  const removeMed = (...a) => tx(() => _removeMed(...a));
  function _removeMed(fid) {
    touch();
    const f = st.fields[fid];
    if (!f || f.record != null) return;
    Object.assign(f, { value: null, hidden: true, status: null, note: null, origin: null, group: null });
    emit('med');
  }
  /* ── Add a medicine by choosing, not typing ──────────────
     Search a few letters (brand names and small typos work), then tap
     form, strength and how often. Only names and doses from the list. */
  const MEDS = () => CHECKIN.medications;
  const norm = (t) => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function lev(a, b) {
    const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function searchMeds(q) {
    const t = norm(q);
    if (t.length < 2) return [];
    const out = [];
    for (const d of MEDS().drugs) {
      let best = null;
      for (const n of [d.name, ...d.aka]) {
        const k = norm(n);
        const score = k.startsWith(t) ? 0 : k.includes(t) ? 1
          : t.length >= 4 && (lev(t, k.slice(0, t.length)) <= 1 || lev(t, k) <= 2) ? 2 : null;
        if (score != null && (!best || score < best.score)) best = { score, alias: n === d.name ? null : n };
      }
      if (best) out.push({ drug: d, ...best });
    }
    return out.sort((a, b) => a.score - b.score || a.drug.name.localeCompare(b.drug.name)).slice(0, 6);
  }
  function searchList(items, q) {
    const t = norm(q);
    if (t.length < 2) return [];
    const out = [];
    for (const d of items) {
      let best = null;
      for (const n of [d.name, ...d.aka]) {
        const k = norm(n);
        const score = k.startsWith(t) ? 0 : k.includes(t) ? 1
          : t.length >= 4 && (lev(t, k.slice(0, t.length)) <= 1 || lev(t, k) <= 2) ? 2 : null;
        if (score != null && (!best || score < best.score)) best = { score, alias: n === d.name ? null : n };
      }
      if (best) out.push({ item: d, ...best });
    }
    return out.sort((a, b) => a.score - b.score || a.item.name.localeCompare(b.item.name)).slice(0, 6);
  }
  const V = () => CHECKIN.vocab;
  const listFor = (kind) => (kind === 'surgery' ? V().surgeries : kind === 'allergy' ? V().allergens : V().conditions);
  const searchVocab = (kind, q) => searchList(listFor(kind), q);
  const vocabName = (id) => { const c = [...V().conditions, ...V().surgeries, ...V().allergens].find((x) => x.id === id); return c ? c.name : id; };

  /* Health history and family history: choose, don't type */
  function openPicker(kind, target, replace) {
    touch();
    st.ui.adding = { kind, target: target || null, replace: replace || null, q: '', item: null, side: null, when: null, reason: null, reaction: null };
    st.ui.sub = null; st.ui.pickFocus = true;
  }
  function pickItem(key, v) {
    touch();
    const a = st.ui.adding; if (!a) return;
    a[key] = a[key] === v && key !== 'item' ? null : v;
    if (key === 'item') { a.side = null; a.when = null; a.reaction = null; }
    emit('pickMed');
  }
  function addField(sec, prefix, patch) {
    const n = Object.keys(st.fields).filter((k) => k.startsWith(`${sec}.${prefix}`)).length + 1;
    const fid = `${sec}.${prefix}${n}`;
    st.fields[fid] = Object.assign({ sec, key: `${prefix}${n}`, label: patch.label || '', half: false, optional: false, record: null, group: null, flagGroup: null, hidden: false, note: null, flagTitle: null }, patch);
    st.flash.push(fid);
    return fid;
  }
  function famValue(f) {
    const names = (f.picks || []).map((id) => (id === 'none' ? 'None known' : id === 'unsure' ? 'Not sure' : id === 'nosib' ? 'No siblings' : vocabName(id)));
    return names.length ? names.join(', ') + (f.detail ? ` ${f.detail}` : '') : null;
  }
  const saveItem = (...a) => tx(() => _saveItem(...a));
  function _saveItem() {
    touch();
    const a = st.ui.adding; if (!a) return;
    const C = F.COPY.hist;
    const when = a.when && a.when !== 'Not sure' ? a.when.toLowerCase() : null;
    if (a.kind === 'famcond') {
      const f = st.fields[a.target]; if (!f || !a.item) return;
      f.picks = (f.picks || []).filter((x) => x !== 'none' && x !== 'unsure').concat(a.item);
      f.detail = null; f.value = famValue(f); f.status = 'confirmed'; f.origin = 'you'; f.touched = true; f.note = null;
      st.flash.push(a.target);
    } else if (a.kind === 'allergy') {
      const item = V().allergens.find((x) => x.id === a.item); if (!item) return;
      const value = `${item.name}${a.reaction && a.reaction !== 'Not sure' ? `, ${a.reaction.toLowerCase()}` : ''}`;
      const other = st.fields['allergies.other'];
      if (other.value === 'No new allergies' || other.value === 'None') Object.assign(other, { value: null, status: null, origin: null, note: null });
      addField('allergies', 'added', { label: 'Allergy', kind: 'allergy', value, status: 'nurse', origin: 'you', touched: true,
        note: F.COPY.hist.allergyNote, flagTitle: `New allergy: ${item.name}` });
    } else if (a.kind === 'hospital') {
      if (!a.reason) return;
      const value = `${a.reason}${when ? ` (${when})` : ''}`;
      const slot = st.fields['history.hospital'];
      if (slot.value == null || slot.value === 'None' || slot.value === 'Doesn’t remember') Object.assign(slot, { value, status: 'confirmed', origin: 'you', note: null, touched: true }), st.flash.push('history.hospital');
      else addField('history', 'hospital', { label: 'Hospital stay', kind: 'hospital', value, status: 'confirmed', origin: 'you', touched: true });
      st.ui.adding = null;
      if (cur().id === 'history.hospital') { st.sectionOutcome = C.hospitalAdded; advance(cur().next); emit('answer'); return; }
    } else {
      const item = listFor(a.kind).find((x) => x.id === a.item); if (!item) return;
      if (a.kind === 'surgery' && item.side && !a.side) return;
      const value = a.kind === 'surgery'
        ? `${item.name}${a.side ? `, ${a.side.toLowerCase()} side` : ''}${when ? ` (${when})` : ''}`
        : `${item.name}${when ? `, started ${when}` : ''}`;
      const slot = a.kind === 'surgery' && st.fields['history.surgery'].value == null ? st.fields['history.surgery'] : null;
      if (slot) { Object.assign(slot, { value, status: 'confirmed', origin: 'you', note: null, touched: true }); st.flash.push('history.surgery'); }
      else addField('history', a.kind === 'surgery' ? 'surgery' : 'added', { label: a.kind === 'surgery' ? 'Surgery' : 'Condition', kind: a.kind, value, status: 'confirmed', origin: 'you', touched: true });
    }
    st.ui.adding = null;
    emit('med');
  }
  // Allergies on your record: still allergic / not anymore (not anymore goes to the nurse)
  const setAllergy = (...a) => tx(() => _setAllergy(...a));
  function _setAllergy(fid, v) {
    touch();
    const f = st.fields[fid]; if (!f) return;
    f.allergyState = v; f.touched = true;
    if (v === 'still') Object.assign(f, { status: 'confirmed', note: null, flagTitle: null, origin: 'record' });
    else Object.assign(f, { status: 'nurse', origin: 'you', note: 'You said it no longer applies. Your record is unchanged until your nurse reviews it.' });
    st.flash.push(fid);
    emit('med');
  }
  // "This isn't right": staff fix it, nothing to type
  const flagWrong = (...a) => tx(() => _flagWrong(...a));
  function _flagWrong(fid) {
    touch();
    const f = st.fields[fid]; if (!f) return;
    Object.assign(f, { status: SEC[f.sec].staff, note: F.COPY.card.wrongNote, flagTitle: f.label, origin: 'you', touched: true });
    st.ui.sub = null;
    st.flash.push(fid);
    emit('saved');
  }

  const itemNotFound = (...a) => tx(() => _itemNotFound(...a));
  function _itemNotFound() {
    touch();
    const a = st.ui.adding; if (!a) return;
    const C = F.COPY.hist;
    if (a.kind === 'famcond') {
      const f = st.fields[a.target];
      Object.assign(f, { picks: (f.picks || []).filter((x) => x !== 'none'), status: 'nurse', note: C.notFoundNote, touched: true, flagTitle: `${f.label}: condition not on the list` });
      f.value = famValue(f) || C.notFoundValue;
    } else {
      addField('history', a.kind === 'surgery' ? 'surgery' : 'added', { label: a.kind === 'surgery' ? 'Surgery' : 'Condition', kind: a.kind,
        value: a.kind === 'surgery' ? C.notFoundSurgery : C.notFoundValue, status: 'nurse', origin: 'you', touched: true, note: C.notFoundNote, flagTitle: a.kind === 'surgery' ? C.notFoundSurgery : C.notFoundValue });
    }
    st.ui.adding = null;
    emit('med');
  }
  // Family: tap conditions for each relative (several allowed)
  const toggleFam = (...a) => tx(() => _toggleFam(...a));
  function _toggleFam(fid, id) {
    touch();
    const f = st.fields[fid]; if (!f) return;
    let p = (f.picks || []).slice();
    const solo = ['none', 'unsure', 'nosib'];
    if (solo.includes(id)) p = p.includes(id) ? [] : [id];
    else p = p.includes(id) ? p.filter((x) => x !== id) : p.filter((x) => !solo.includes(x)).concat(id);
    st.ui.open[fid] = true;
    Object.assign(f, { picks: p, detail: null, touched: true, origin: 'you' });
    f.value = famValue(f);
    f.status = !p.length ? null : p.includes('unsure') ? 'nurse' : 'confirmed';
    f.note = p.includes('unsure') ? F.COPY.hist.famUnsure : null;
    f.flagTitle = p.includes('unsure') ? `${f.label} health history` : null;
    emit('med');
  }
  // Smoking and alcohol: tap answers
  const setHabit = (...a) => tx(() => _setHabit(...a));
  function _setHabit(fid, key, v) {
    touch();
    const f = st.fields[fid]; if (!f) return;
    const h = Object.assign({}, f.habit);
    h[key] = h[key] === v ? null : v;
    if (key === 'use' && h.use !== 'Used to') h.quit = null;
    f.habit = h; f.touched = true; f.origin = 'you'; st.ui.open[fid] = true;
    if (fid === 'family.tobacco') f.value = !h.use ? null : h.use === 'Never' ? 'Never smoked' : h.use === 'Yes, now' ? 'Smokes now' : `Former smoker${h.quit ? `, quit ${h.quit.toLowerCase()}` : ''}`;
    else f.value = h.use || null;
    f.status = f.value ? 'confirmed' : null;
    f.note = null;
    emit('med');
  }
  // Conditions on your record: still have it / no longer have it
  const setCond = (...a) => tx(() => _setCond(...a));
  function _setCond(fid, v) {
    touch();
    const f = st.fields[fid]; if (!f) return;
    f.condState = v; f.status = 'confirmed'; f.touched = true; f.origin = v === 'have' ? 'record' : 'you';
    f.note = v === 'gone' ? F.COPY.hist.goneNote : null;
    st.flash.push(fid);
    emit('med');
  }
  const removeItem = (...a) => tx(() => _removeItem(...a));
  function _removeItem(fid) {
    touch();
    const f = st.fields[fid]; if (!f || f.record != null) return;
    if (fid === 'history.surgery' || fid === 'history.hospital') Object.assign(f, { value: null, status: null, note: null, origin: null, touched: true });
    else delete st.fields[fid];
    emit('med');
  }

  function openRow(fid) { touch(); st.ui.open[fid] = true; st.ui.focusPick = fid; emit('med'); }

  const findDrug = (text) => MEDS().drugs.find((d) => [d.name, ...d.aka].some((n) => norm(text).startsWith(norm(n))));

  function addMed(replace) {
    touch();
    const f = replace && st.fields[replace];
    const drug = f ? findDrug(f.value) : null;
    st.ui.adding = { q: '', drug: drug ? drug.id : null, form: null, strength: null, often: null, since: null, replace: replace || null };
    if (drug) { const forms = Object.keys(drug.forms); if (forms.length === 1) st.ui.adding.form = forms[0]; }
    st.ui.sub = null;
    emit('addMed');
  }
  function setMedQuery(q) { if (st.ui.adding) st.ui.adding.q = q; }
  function pickMed(key, v) {
    touch();
    const a = st.ui.adding; if (!a) return;
    a[key] = a[key] === v && key !== 'drug' ? null : v;   // tap again to clear
    if (key === 'drug') {
      Object.assign(a, { form: null, strength: null });
      const d = v && MEDS().drugs.find((x) => x.id === v);
      if (d) { const forms = Object.keys(d.forms); if (forms.length === 1) a.form = forms[0]; }
    }
    if (key === 'form') a.strength = null;
    emit('pickMed');
  }
  function cancelAdd() { st.ui.adding = null; emit('addMed'); }
  function newMedField(patch, replace) {
    const n = Object.keys(st.fields).filter((k) => k.startsWith('meds.added')).length + 1;
    const fid = replace || `meds.added${n}`;
    st.fields[fid] = Object.assign(st.fields[fid] || { sec: 'meds', key: fid.split('.')[1], label: 'New', half: false, optional: false, record: null, group: null, flagGroup: null }, { hidden: false, note: null, flagTitle: null }, patch);
    st.flash.push(fid);
  }
  const saveNewMed = (...a) => tx(() => _saveNewMed(...a));
  function _saveNewMed() {
    touch();
    const a = st.ui.adding; if (!a) return;
    const d = MEDS().drugs.find((x) => x.id === a.drug);
    if (!d || !a.form || !a.strength || !a.often) return;
    const form = a.form.toLowerCase();
    const unsure = a.strength === 'unsure';
    newMedField({
      value: unsure ? `${d.name} ${form}, ${a.often.toLowerCase()}` : `${d.name} ${a.strength} ${form}, ${a.often.toLowerCase()}`,
      status: unsure ? 'nurse' : 'confirmed', origin: 'you',
      note: [unsure ? F.COPY.meds.unsureDose : '', a.since && a.since !== 'Not sure' ? F.COPY.meds.startedNote(a.since) : ''].filter(Boolean).join(' ') || null,
      flagTitle: unsure ? `${d.name} dose` : null,
      med: { id: d.id, form: a.form, strength: unsure ? null : a.strength, often: a.often, since: a.since },
    }, a.replace);
    st.ui.adding = null;
    emit('med');
  }
  const medNotFound = (...a) => tx(() => _medNotFound(...a));
  function _medNotFound() {
    touch();
    newMedField({ value: F.COPY.meds.notFoundValue, status: 'nurse', origin: 'you', note: F.COPY.meds.notFoundNote, flagTitle: F.COPY.meds.notFoundValue });
    st.ui.adding = null;
    emit('med');
  }
  // Dose-change chips on a medicine you already take
  const chooseMedChange = (...a) => tx(() => { setMedChange(...a); const f = st.fields[a[0]]; if (f) st.flash.push(a[0]); emit('med'); });

  /* ── Go to any section from the list on the left ─────── */
  const jumpTo = (...a) => tx(() => _jumpTo(...a));
  function _jumpTo(sec) {
    touch();
    if (st.submitted) return;
    const target = sec === 'review' ? 'review.submit' : firstStepOf(sec);
    if (!target || (STEP[st.stepId].section === sec && !st.ui.review)) { st.ui.review = false; emit('answer'); return; }
    // Assistant: after changing an earlier section, come back to where you were
    if (st.mode !== 'manual' && sec !== 'review') st.returnTo = STEP[st.stepId].section === 'review' ? 'review.submit' : (st.returnTo || st.stepId);
    st.stepId = target;
    st.leadOutcome = null; st.leadQuote = null; st.sectionOutcome = null; st.sectionDone = null; st.leadAge = 0;
    st.leadExtra = st.done[sec] && sec !== 'review' ? F.COPY.revisit : null;
    clearTransient();
    st.ui.showDone = false; st.ui.showAll = false;
    emit('answer');
  }
  const editSection = jumpTo;
  function toggleTree(which) { st.ui[which] = !st.ui[which]; emit('tree'); }

  /* ── Manual mode ───────────────────────────────────────── */
  const setManual = (...a) => tx(() => _setManual(...a));
  function _setManual(on) {
    touch();
    st.mode = on ? 'manual' : 'assistant';
    clearTransient();
    if (!on) {
      // Back to the conversation: continue with the first section that isn't checked yet
      st.done.welcome = true;
      const open = SEC_ORDER.find((s) => !st.done[s]);
      st.stepId = !open || open === 'review' ? 'review.submit' : open === 'reason' ? 'chat.open' : firstStepOf(open);
    }
    emit('mode');
  }
  const manualNext = (...a) => tx(() => _manualNext(...a));
  function _manualNext() {
    touch();
    const sec = cur().section;
    if (sec === 'consents' && docsLeft().length) { st.ui.docsNote = F.DOCQ.copy.remaining(docsLeft().map((d) => st.fields[d.fid].label).join(', ')); emit('docsNote'); return; }
    if (sec === 'consents' && st.ui.bh && st.ui.bh.stage === 'review') { st.ui.bhNote = F.BH.notDecided; st.ui.bhFocus = 'bh-note'; emit('bh'); return; }
    if (sec === 'consents' && adPending()) { st.ui.adNote = F.AD.notSaved; st.ui.adFocus = 'ad-note'; emit('ad'); return; }
    const fids = Object.keys(st.fields).filter((fid) => st.fields[fid].sec === sec);
    confirmFields(fids);
    st.done[sec] = true;
    const open = SEC_ORDER.find((s) => !st.done[s]) || 'review';
    st.stepId = open === 'review' ? 'review.submit' : firstStepOf(open);
    st.sectionDone = { sec, at: st.stepId };
    clearTransient();
    emit('answer');
  }

  /* ── Consents: each document on its own (12/16) ─────────────
   * A document is done when it's agreed (or, for the privacy notice, read), or when a question
   * about it was saved for staff. A saved question never counts as agreement. */
  const DOCS_OF = () => STEP['consents.agree'].docs;
  const docOf = (id) => DOCS_OF().find((d) => d.doc === id);
  const docsLeft = () => DOCS_OF().filter((d) => st.fields[d.fid].value == null && !st.fields[d.fid].docQ);
  function openDocRow(id) { touch(); st.ui.doc = st.ui.doc && st.ui.doc.id === id && st.ui.doc.stage === 'open' ? null : { id, stage: 'open' }; st.ui.docsNote = null; emit('doc'); }
  function closeDocRow() { const id = st.ui.doc && st.ui.doc.id; st.ui.doc = null; st.ui.docBack = id; emit('docClose'); }
  const agreeDoc = (id) => tx(() => {
    touch();
    const d = docOf(id); if (!d) return;
    setField(d.fid, { value: d.ack ? F.DOCQ.copy.read : F.DOCQ.copy.agreed, status: 'confirmed', origin: 'you', note: null, flagTitle: null });
    st.fields[d.fid].docQ = null;
    st.ui.doc = null; st.ui.docsNote = null; st.ui.docBack = id;
    emit('docDone');
  });
  const undoDoc = (id) => tx(() => {
    const d = docOf(id); if (!d) return;
    setField(d.fid, { value: null, status: null, note: null, flagTitle: null });
    st.fields[d.fid].docQ = null;
    st.ui.doc = { id, stage: 'open' };
    emit('doc');
  });
  function askDocStart(id) { touch(); st.ui.doc = { id, stage: 'ask', draft: '' }; emit('docAsk'); }
  function docBackToOpen() { if (st.ui.doc) st.ui.doc = { id: st.ui.doc.id, stage: 'open' }; emit('doc'); }
  function docAnother() { if (st.ui.doc) st.ui.doc = { id: st.ui.doc.id, stage: 'ask', draft: '' }; emit('docAsk'); }
  function setDocDraft(v) { if (st.ui.doc) st.ui.doc.draft = v; }
  // The simulated answer: only what the document's summary says
  function simDocAnswer(id, q) {
    const t = ' ' + q.toLowerCase().replace(/[’‘]/g, "'") + ' ';
    const d = docOf(id); const QA = F.DOCQ[id] || { answers: [] };
    for (const [re, a, staff] of QA.answers) if (re.test(t)) return { a, staff: !!staff };
    for (const [re] of F.DOCQ.any) if (re.test(t)) return { a: d.text, staff: false };
    return null;
  }
  // chip: a common question tapped from the list (the form shows its written answer; no AI)
  function askDoc(text, source, chip) {
    touch();
    const q = (text || '').trim(); const id = st.ui.doc && st.ui.doc.id;
    if (!q || !id) return;
    const manual = st.mode === 'manual';
    if (manual) {
      const r = chip ? simDocAnswer(id, q) : null;
      st.ui.doc = { id, stage: 'answer', q, a: r && r.a, staff: !r || r.staff, by: 'form' };
      emit('docAnswer'); return;
    }
    if (liveOn()) { liveDocAsk(id, q); return; }
    const r = simDocAnswer(id, q);
    st.ui.doc = { id, stage: 'answer', q, a: r && r.a, staff: !r || r.staff, by: 'sim' };
    emit('docAnswer');
  }
  async function liveDocAsk(id, q) {
    const d = docOf(id);
    st.ui.doc = { id, stage: 'thinking', q }; emit('docThinking');
    let data;
    try {
      const res = await fetch(CHECKIN.config.liveUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'docQuestion', text: q, doc: { title: st.fields[d.fid].label, summary: d.text } }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) { data = null; }
    if (!st.ui.doc || st.ui.doc.id !== id || st.ui.doc.stage !== 'thinking') return;   // they moved on
    if (!data) { const r = simDocAnswer(id, q); st.ui.doc = { id, stage: 'answer', q, a: r && r.a, staff: !r || r.staff, by: 'sim', liveDown: true }; }
    else {
      const a = typeof data.answer === 'string' && data.answer.trim() ? data.answer.trim().slice(0, 600) : null;
      st.ui.doc = { id, stage: 'answer', q, a, staff: !a || !!data.needsStaff, by: 'live' };
    }
    emit('docAnswer');
  }
  // Save the question for staff (before arriving) or ask staff to come (at the clinic). Not agreed.
  const deferDoc = () => tx(() => {
    const u = st.ui.doc; if (!u || !u.q) return;
    const d = docOf(u.id); const where = st.settings.where === 'clinic' ? 'clinic' : 'home';
    const C = F.DOCQ.copy;
    setField(d.fid, { value: null, status: 'desk', flagTitle: st.fields[d.fid].label, note: `${C.notAgreed}. ${C.youAsked(u.q)} ${C.staff[where].note}` });
    st.fields[d.fid].docQ = { q: u.q, where };
    st.ui.doc = { id: u.id, stage: 'deferred' };
    st.ui.docsNote = null;
    emit('docDeferred');
  });

  /* ── Advance directive (12/16) ──────────────────────────────
   * "I'd like information" opens an explanation. Nothing is recorded until the patient saves a
   * request (or a question) for staff, and the saved state says exactly what happens next. */
  const AD_FID = 'consents.directive';
  const adPending = () => !!(st.ui.ad && st.ui.ad.stage !== 'saved' && !st.fields[AD_FID].adReq);
  // The form's choices: Has one / Doesn't have one / Would like information
  const adPick = (v) => tx(() => {
    touch(); st.ui.adNote = null;
    if (v === F.AD.value) { if (!st.fields[AD_FID].adReq) { st.ui.ad = { stage: 'info' }; st.ui.adFocus = 'ad-h'; } emit('ad'); return; }
    setField(AD_FID, { value: v, status: 'confirmed', origin: 'you', note: null, flagTitle: null });
    st.fields[AD_FID].adReq = null; st.ui.ad = null;
    emit('ad');
  });
  function adAskStart() { touch(); st.ui.ad = { stage: 'ask', draft: '' }; st.ui.adNote = null; st.ui.adFocus = 'ad-qin'; emit('ad'); }
  function adAskCancel() { st.ui.ad = { stage: 'info' }; st.ui.adFocus = 'ad-h'; emit('ad'); }
  function setAdDraft(v) { if (st.ui.ad) st.ui.ad.draft = v; }
  // Save the request (with the patient's question, if they asked one) for staff
  const adSave = (q) => tx(() => {
    touch();
    q = (q || '').trim();
    const where = st.settings.where === 'clinic' ? 'clinic' : 'home';
    setField(AD_FID, { value: F.AD.value, status: 'desk', origin: 'you', flagTitle: F.AD.flagTitle, note: F.AD.note(q, where) });
    st.fields[AD_FID].adReq = { q: q || null, where };
    st.ui.ad = { stage: 'saved' }; st.ui.adNote = null; st.ui.adFocus = 'ad-done';
    emit('ad');
  });
  const adUndo = () => tx(() => {
    setField(AD_FID, { value: null, status: null, note: null, flagTitle: null });
    st.fields[AD_FID].adReq = null; st.ui.ad = null; st.ui.adNote = null; st.ui.adFocus = st.mode === 'manual' ? 'ad-opts' : 'q';
    emit('ad');
  });

  /* ── Behavioral health sharing (12/16) ─────────────────────
   * A quick first question for everyone. "Yes, I do" shows what would be shared, with whom and why,
   * then a separate approve / decline. An approval is listed for staff to confirm the details. */
  const BH_FID = 'consents.behavioral';
  function bhApproveNow() {
    const who = (st.ui.bh && st.ui.bh.name || '').trim();
    setField(BH_FID, { value: 'Agreed', status: 'desk', origin: 'you', flagTitle: F.BH.flagTitle, note: F.BH.note(who || F.BH.whoShort) });
    st.fields[BH_FID].bhTo = who || null;
    st.ui.bh = null; st.ui.bhNote = null;
  }
  // The form's first question: Yes, I do / No
  const bhGatePick = (v) => tx(() => {
    touch(); st.ui.bhNote = null;
    if (v === 'yes') { st.ui.bh = { stage: 'review', name: st.fields[BH_FID].bhTo || '' }; st.ui.bhFocus = 'bh-h'; emit('bh'); return; }
    setField(BH_FID, { value: F.BH.noValue, status: 'confirmed', origin: 'you', note: null, flagTitle: null });
    st.fields[BH_FID].bhTo = null; st.ui.bh = null;
    emit('bh');
  });
  // Approve or decline: in the assistant it's an answer (moves on); in the form it stays on the page
  function bhDecide(v) {
    if (st.mode !== 'manual') { answer(v === 'yes' ? 3 : 4); return; }
    tx(() => {
      touch();
      if (v === 'yes') bhApproveNow();
      else { setField(BH_FID, { value: 'Declined', status: 'confirmed', origin: 'you', note: null, flagTitle: null }); st.fields[BH_FID].bhTo = null; st.ui.bh = null; st.ui.bhNote = null; }
      st.ui.bhFocus = 'bh-done';
      emit('bh');
    });
  }
  function setBhName(v) { if (!st.ui.bh) return; touch(); st.ui.bh.name = (v || '').trim().slice(0, 80); st.ui.bh.editing = false; st.ui.bh.draft = ''; st.ui.bhFocus = st.ui.bh.name ? 'bh-who' : 'bh-name'; emit('bh'); }
  function bhEditName() { if (!st.ui.bh) return; st.ui.bh.editing = true; st.ui.bh.draft = st.ui.bh.name || ''; st.ui.bhFocus = 'bh-name'; emit('bh'); }
  function setBhDraft(v) { if (st.ui.bh) st.ui.bh.draft = v; }
  const bhUndo = () => tx(() => {
    setField(BH_FID, { value: null, status: 'optional', note: null, flagTitle: null });
    st.fields[BH_FID].bhTo = null; st.ui.bh = null; st.ui.bhNote = null; st.ui.bhFocus = st.mode === 'manual' ? 'bh-opts' : 'q';
    emit('bh');
  });

  /* ── Staff, submit, restart ────────────────────────────── */
  function askStaff() { touch(); st.ui.notice = { kind: 'staff', text: F.COPY.staff }; emit(); }
  function retrySubmit() { st.sim.submitError = false; st.ui.error = null; answer(0); }
  function restart() {
    stopTimers();
    st = fresh(false);
    st.ui.intro = true;
    applySettings();
    emit('restart');
  }

  /* ── Errors and notices ────────────────────────────────── */
  function setError(kind, extra) { st.ui.error = kind ? { kind, ...(extra || {}) } : null; st.ui.voice = null; emit(); }
  function dismiss() { st.ui.error = null; st.ui.notice = null; emit(); }
  /* Closing a pop-up opened from another pop-up (the privacy notice inside "Privacy details")
   * goes back to that one. Closing the last one returns focus to the button that opened it (12/18). */
  function closeModal() { const m = st.ui.modal; st.ui.modal = (m && m.prev) || null; st.ui.modalReturn = (m && m.from) || null; emit('modal'); }
  /* The assistant disclosure pop-up (welcome.start) */
  let agreeing = false;
  function openAgree() { touch(); st.ui.agree = true; emit('agree'); }
  function closeAgree() { st.ui.agree = false; st.ui.agreeDetails = false; st.ui.agreeHow = false; emit('agreeClose'); }
  function agreeAssistant() { st.ui.agree = false; st.ui.agreeDetails = false; st.ui.agreeHow = false; agreeing = true; try { answer(0); } finally { agreeing = false; } }
  // "Use the form instead" from the assistant page: straight to the form
  function agreeForm() { st.ui.agree = false; st.ui.agreeDetails = false; st.ui.agreeHow = false; answer(1); }
  // from = data-k of the button that opened it; prev = a pop-up this one was opened from
  function openDoc(doc, from) { touch(); st.ui.modal = { doc, from: from || null, prev: st.ui.modal || null }; emit('modal'); }

  /* ── Composer and voice state (UI calls these) ─────────── */
  function openComposer() { touch(); st.ui.composer = true; st.ui.error = null; emit('composer'); }
  function closeComposer() { st.ui.composer = false; emit('composer'); }
  function setVoice(state, transcript) { st.ui.voice = state; if (transcript != null) st.ui.transcript = transcript; emit('voice'); }

  /* ── Settings ──────────────────────────────────────────── */
  function applySettings() {
    const r = document.documentElement;
    const s = st.settings;
    r.dataset.text = s.text;
    r.dataset.contrast = s.contrast;
    r.dataset.theme = s.theme;
    r.dataset.buttons = s.buttons;
    r.dataset.spacing = s.spacing;
    r.dataset.side = s.side;
    r.dataset.motion = s.motion;
    r.dataset.simplified = s.simplified;
  }
  function setSetting(k, v) { st.settings[k] = v; applySettings(); touch(); emit('settings'); }
  function resetSettings() { st.settings = { ...DEFAULT_SETTINGS }; applySettings(); emit('settings'); }
  function openSettings(open, tab) { st.ui.settings = open; if (tab) st.ui.settingsTab = tab; emit('settingsPanel'); }

  /* ── Inactivity timeout (WCAG 2.2.1: warn, allow more time) ── */
  function stopTimers() { clearTimeout(idleTimer); clearInterval(warnTimer); clearInterval(streamTimer); }
  let noTimers = false;
  function setStatic(v) { noTimers = v; if (v) stopTimers(); }
  function touch() {
    if (instant || noTimers || !st) return;
    clearTimeout(idleTimer);
    if (st.ui.intro || st.ui.timeout) return;
    const ms = IDLE_MS * (st.settings.extraTime === 'on' ? 2 : 1);
    idleTimer = setTimeout(warn, ms);
  }
  function warn() {
    st.ui.timeout = { left: WARN_SECONDS };
    emit('timeout');
    clearInterval(warnTimer);
    warnTimer = setInterval(() => {
      if (!st.ui.timeout) { clearInterval(warnTimer); return; }
      st.ui.timeout.left -= 1;
      if (st.ui.timeout.left <= 0) { clearInterval(warnTimer); restart(); return; }
      emit('tick');
    }, 1000);
  }
  function stillHere() { clearInterval(warnTimer); st.ui.timeout = null; touch(); emit('timeout'); }

  /* ── Live AI (optional, off by default) ─────────────────
   * Only when CHECKIN.config.liveUrl is set AND the person turned on “Live AI (demo)”.
   * Used only for replies the simulated assistant doesn't recognize. The model may fill
   * fields shown on this card (or, on the opening question, the visit and history fields);
   * every value arrives as “You said” and still needs the person's confirmation. */
  const LIVE_SECS = ['reason', 'symptoms', 'contact', 'history', 'allergies', 'meds', 'family'];
  function liveOn() { return st.settings.liveAI === 'on' && !!(window.CHECKIN.config && CHECKIN.config.liveUrl); }
  function liveFields() {
    const step = cur();
    const ok = (fid) => st.fields[fid] && !(st.fields[fid].hidden && st.fields[fid].value == null);
    const ids = (step.focus || []).filter(ok);
    if (ids.length) return ids;
    return Object.keys(st.fields).filter((fid) => LIVE_SECS.includes(st.fields[fid].sec) && ok(fid)).slice(0, 80);
  }
  /* The model can also say which answer button the reply means, and how sure it is.
   * Sure: the usual "Does this match what you meant?" check, nothing saved until confirmed.
   * Not sure, nothing usable, or no response: the unclear sheet, where the words can be saved for staff. */
  async function liveAsk(t, source, fallback) {
    const allowed = liveFields();
    const step = cur();
    const stepAt = st.stepId;
    const offer = st.ui.sub ? [] : (step.answers || []).map((a, i) => ({ i, label: val(a.label) }));
    st.ui.voice = 'processing'; st.ui.transcript = t; st.ui.error = null;
    emit('voice');
    let data;
    try {
      const res = await fetch(CHECKIN.config.liveUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: promptText(), text: t, answers: offer,
          fields: allowed.map((fid) => ({ fid, label: st.fields[fid].label, value: st.fields[fid].value == null ? null : String(st.fields[fid].value) })),
          history: st.chat.slice(-6).map((m) => ({ role: m.role === 'u' ? 'user' : 'assistant', text: m.text })),
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) {
      st.ui.voice = null; st.ui.transcript = '';
      if (st.stepId !== stepAt) return;
      if (fallback) propose(t, fallback, source, 'sim', true);
      else unclear(t, source, { liveDown: true, by: 'live' });
      return;
    }
    st.ui.voice = null; st.ui.transcript = '';
    if (st.stepId !== stepAt) { emit(); return; }   // they moved on while waiting
    const ups = (Array.isArray(data.updates) ? data.updates : [])
      .filter((u) => u && allowed.includes(u.fid) && typeof u.value === 'string' && u.value.trim())
      .slice(0, 20);
    const clarify = typeof data.clarify === 'string' && data.clarify.trim() ? data.clarify.trim().slice(0, 300) : null;
    const ai = Number.isInteger(data.answer) && offer.some((o) => o.i === data.answer) ? data.answer : null;
    if (data.confidence === 'low' || (ai == null && !ups.length && !clarify)) { unclear(t, source, { by: 'live' }); return; }
    // Only a follow-up question: nothing to save yet, so just ask it
    if (ai == null && !ups.length) { tx(() => { pushUser(t); st.ui.promptNote = clarify; }); emit('answer'); return; }
    const apply = () => tx(() => {
      st.leadQuote = F.COPY.youSaid(t);
      pushUser(t);
      withReceipt(() => {
      for (const u of ups) setField(u.fid, { value: u.value.trim().slice(0, 200), status: 'said', note: null });
      // When it started is shown in two sections
      const on = ups.find((u) => u.fid === 'reason.onset');
      if (on && st.fields['symptoms.onset']) setField('symptoms.onset', { value: on.value.trim().slice(0, 200), status: 'said', note: null });
      if (ai != null) { skipUser = true; try { _answer(ai); } finally { skipUser = false; } }
      else if (clarify) st.ui.promptNote = clarify;
      // A one-question step whose answer is now filled in (e.g. "About a year ago"): move on
      else if ((step.focus || []).length <= 2 && (step.focus || []).every((fid) => st.fields[fid] && st.fields[fid].value != null)) advance(step.next);
      });
      // The item the follow-up asks about is marked Please check, not Just added
      if (clarify && st.leadUpdates) {
        const q = clarify.toLowerCase();
        for (const r of st.leadUpdates) {
          const words = r.value.toLowerCase().match(/[a-z]{5,}/g) || [];
          if (words.some((w) => q.includes(w))) { r.status = 'check'; r.note = r.note || F.COPY.receipt.asked; }
        }
      }
      emit('answer');
    });
    propose(t, apply, source, 'live');
  }

  /* ── Start ─────────────────────────────────────────────── */
  function start() { st.ui.intro = false; touch(); emit('start'); }
  /* "Patient scenario" in the top bar: reopen the scenario at any time */
  function openScenario(on) { st.ui.scenario = on !== false; touch(); emit(on === false ? 'scenarioClose' : 'modal'); }
  function init() {
    st = fresh(false);
    applySettings();
    window.addEventListener('online', () => { st.ui.offline = false; emit(); });
    window.addEventListener('offline', () => { st.ui.offline = true; emit(); });
  }

  /* Presets: fast-forward along the main path for screenshots and the state gallery. */
  const GOLDEN = {
    'welcome.start': 0, 'chat.who': 0, 'chat.helper': 0, 'chat.open': 's', 'contact.ecLast': ['edit', 'Jainav'], 'contact.ecWho': 0,
    'reason.onset': 's', 'symptoms.daily': 1, 'meds.unit': 0, 'meds.doses': 's', 'record.details': 0, 'contact.check': 0, 'insurance.check': 2, 'insurance.group': 0, 'allergies.check': 0,
    'history.confirm': 's', 'history.hospital': 0, 'allergies.conflict': 2, 'meds.ask': 0, 'meds.listen': ['s', 0], 'meds.unitB': 0, 'meds.dosesB': 's', 'meds.confirm': 0,
    'symptoms.falls': 0, 'symptoms.mood': 0, 'family.ask': 1, 'family.habits': 0, 'family.siblings': 0,
    'consents.agree': 'docs', 'consents.directive': 1, 'consents.behavioral': 1, 'review.submit': 0,
  };
  function goTo(target) {
    instant = true;
    st.ui.intro = false;
    let guard = 0;
    while (st.stepId !== target && guard++ < 80) {
      // A clarifying question that Shruthi's own answers never lead to (e.g. the last-name question)
      // is reached through a preset-only sample made for it (flow.js `presetFor`)
      const detour = (STEP[st.stepId].samples || []).findIndex((sm) => (sm.presetFor || []).includes(target));
      const how = detour >= 0 ? ['s', detour] : GOLDEN[st.stepId];
      const before = st.stepId;
      if (how === undefined) break;
      const steps = detour >= 0 ? [['sample', detour]] : Array.isArray(how) && how[0] === 's' ? ['s', how[1]] : [how];
      for (const h of steps) {
        if (h === 'docs') { for (const d of STEP['consents.agree'].docs) agreeDoc(d.doc); answer(0); }
        else if (Array.isArray(h) && h[0] === 'sample') sample(h[1]);
        else if (h === 's') sample(0);
        else if (Array.isArray(h) && h[0] === 'edit') { answer(0); saveEdit(h[1]); }
        else answer(h);
      }
      if (st.stepId === before) break;
    }
    instant = false;
  }
  function setInstant(v) { instant = v; }

  return {
    init, start, subscribe, liveOn, get state() { return st; }, H, val, STEP, SEC, SEC_ORDER, DEFAULT_SETTINGS,
    cur, flagged, sectionFlags, sectionState, ansFor, reportStaff, showSamples, reportedHere, openDoc, setMed, setMedChange, chooseMedChange, removeMed, addMed, searchMeds, setMedQuery, pickMed, cancelAdd, saveNewMed, medNotFound,
    searchVocab, openPicker: (k, t) => { openPicker(k, t); emit('addMed'); }, pickItem, saveItem, itemNotFound, toggleFam, setHabit, setCond, removeItem, vocabName, openRow, setAllergy, flagWrong, back, forward, canBack, canForward, jumpTo, toggleTree, answer, sample, submitText, chooseField, editField, saveEdit, cancelEdit, setDraft, saveChoice, parseDate,
    cancelChooser, moreDone, moreAnother, capture, cancelCamera, editSection, setManual, manualNext, askStaff,
    bhGatePick, bhDecide, setBhName, bhEditName, setBhDraft, bhUndo,
    adPick, adAskStart, adAskCancel, setAdDraft, adSave, adUndo, adPending,
    openDocRow, closeDocRow, agreeDoc, undoDoc, askDocStart, askDoc, docBackToOpen, docAnother, setDocDraft, deferDoc, docsLeft,
    retrySubmit, restart, setError, dismiss, closeModal, openAgree, agreeForm, closeAgree, agreeAssistant, openComposer, closeComposer, setVoice, cancelVoice, skipVoice, confirmHeard, keepHeard, pickHeard, interpret, understand, setSetting,
    resetSettings, openSettings, openScenario, stillHere, warn, touch, goTo, setInstant, setStatic, applySettings, emit,
  };
})();
