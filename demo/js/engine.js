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
    side: 'right', simplified: 'off', motion: 'standard',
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
      leadOutcome: null, leadQuote: null, leadExtra: null, sectionOutcome: null,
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
    secTouched: (sec) => Object.values(st.fields).some((f) => f.sec === sec && f.touched),
    has: (fid) => { const v = st.fields[fid] && st.fields[fid].value; return v != null && v !== 'None'; },
    medsTouched: () => Object.values(st.fields).some((f) => f.sec === 'meds' && f.medState && f.status !== 'record'),
  };
  const val = (x) => (typeof x === 'function' ? x(H) : x);

  function flagged() {
    const seen = new Map();
    for (const [fid, f] of Object.entries(st.fields)) {
      if (f.status !== 'nurse' && f.status !== 'desk') continue;
      const key = f.flagGroup || fid;
      if (seen.has(key)) continue;
      seen.set(key, { id: fid, sec: f.sec, to: f.status, title: f.flagTitle || FLAG_TITLES[fid] || f.label, note: f.note });
    }
    return [...seen.values()];
  }
  const sectionFlags = (sec) => flagged().filter((x) => x.sec === sec);

  /* ── Subscriptions ─────────────────────────────────────── */
  function emit(reason) { for (const fn of listeners) fn(st, reason || 'change'); }
  function subscribe(fn) { listeners.push(fn); }

  /* ── Back and forward ──────────────────────────────────
   * Every change to the step or the answers is saved, so Back restores the previous
   * question AND undoes what the answer changed. Forward returns to where you were,
   * until you answer something differently. */
  const SNAP_KEYS = ["stepId", "fields", "done", "leadOutcome", "leadQuote", "leadExtra", "sectionOutcome", "leadAge", "mode"];
  const snap = () => JSON.parse(JSON.stringify(Object.fromEntries(SNAP_KEYS.map((k) => [k, st[k]]))));
  const keyOf = () => JSON.stringify([st.stepId, st.fields, st.done, st.mode]);
  function restore(s) { for (const k of SNAP_KEYS) st[k] = s[k]; clearTransient(); }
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
    if (st.submitted || st.mode === 'manual') return null;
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
        st.leadOutcome = null; st.leadQuote = null; st.sectionOutcome = null; st.leadAge = 0;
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
    st.flash.push(fid);
  }

  function confirmFields(fids) {
    for (const fid of fids) {
      const f = st.fields[fid];
      if (!f || f.value == null) continue;
      if (['record', 'said', 'card', 'check', 'unreadable', null].includes(f.status)) f.status = 'confirmed';
      if (f.sec === 'meds' && f.record != null && !f.medState) f.medState = 'listed';
      if (f.sec === 'history' && f.record != null && !f.condState) f.condState = 'have';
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
      else if (e === 'manual') { st.mode = 'manual'; result = 'stay'; }
      else if (e.pick) { openPicker(e.pick, e.target || null); result = 'stay'; }
      else if (e.focusPick) { for (const fid of [].concat(e.open || e.focusPick)) st.ui.open[fid] = true; st.ui.focusPick = e.focusPick; result = 'stay'; }
      else if (e === 'about') { st.ui.privacyOpen = true; st.ui.aboutFocus = true; result = 'stay'; }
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
    const s = F.STEPS.find((x) => x.section === sec && (!x.when || x.when(H)));
    return s && s.id;
  }

  function advance(nextId) {
    const cur = STEP[st.stepId];
    let id = resolve(nextId);
    if (!id) return;
    if (STEP[id].section !== cur.section) {
      st.done[cur.section] = true;
      if (st.done[STEP[id].section] && !STEP[id].final) {
        const open = SEC_ORDER.find((s) => !st.done[s]);
        id = open ? (open === 'review' ? 'review.submit' : firstStepOf(open)) : 'review.submit';
      }
      st.leadOutcome = st.sectionOutcome || (sectionFlags(cur.section).length ? null : SEC[cur.section].done) || null;
      st.sectionOutcome = null;
      st.leadAge = 0;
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
    st.tempCleared = true;
  }

  function clearTransient() {
    Object.assign(st.ui, { sub: null, voice: null, transcript: '', composer: false, draft: '', notice: null, error: null, camera: null, review: false, adding: null, open: {}, focusPick: null });
  }

  const cur = () => STEP[st.stepId];

  /* ── Actions: answering ────────────────────────────────── */
  const answer = (...a) => tx(() => _answer(...a));
  function _answer(i) {
    touch();
    const step = cur();
    const ans = step.answers[i];
    if (!ans) return;
    st.ui.error = null; st.ui.notice = null;
    st.leadQuote = null; st.leadExtra = null;
    const r = run(ans.do, step, ans);
    if (r === 'go') advance(ans.next || step.next);
    emit('answer');
  }

  function sample(i, opts) {
    touch();
    const step = cur();
    const sm = step.samples && step.samples[i];
    if (!sm) return;
    hear(sm.text, () => applySample(sm, sm.text), opts);
  }

  const applySample = (...a) => tx(() => _applySample(...a));
  function _applySample(sm, quote) {
    const step = cur();
    st.leadQuote = F.COPY.youSaid(quote);
    st.leadExtra = sm.leadAfter || null;
    run(sm.do, step, sm);
    if (sm.next) advance(sm.next);
    else if (!step.listening) advance(step.next);
    else { st.ui.voice = 'heard'; }
    emit('answer');
  }

  /* "Hearing" a reply: words stream in, then a short processing state, then apply. */
  function hear(text, then, opts) {
    clearInterval(streamTimer);
    if (instant || (opts && opts.instant)) { st.ui.transcript = text; then(); return; }
    const reduce = st.settings.motion === 'reduce';
    const words = text.split(' ');
    st.ui.voice = 'listening'; st.ui.transcript = ''; st.ui.composer = false;
    emit('voice');
    let n = 0;
    const finish = () => {
      st.ui.voice = 'processing'; emit('voice');
      setTimeout(() => { st.ui.voice = null; then(); }, reduce ? 300 : 900);
    };
    if (reduce) { st.ui.transcript = text; emit('voice'); setTimeout(finish, 400); return; }
    streamTimer = setInterval(() => {
      n++; st.ui.transcript = words.slice(0, n).join(' ');
      emit('voice');
      if (n >= words.length) { clearInterval(streamTimer); setTimeout(finish, 500); }
    }, 140);
  }

  /* ── Understanding typed or spoken text (simulated) ────── */
  const INTENTS = [
    ['about', /\b(what can|what is|what does|how does|explain|privacy|tell me more)\b/i],
    ['no', /\b(on my own|myself|manual|without)\b/i],
    ['unsure', /\b(not sure|unsure|don'?t know|do not know|no idea|don'?t remember|can'?t remember|maybe)\b/i],
    ['staff', /\b(staff|help me|person|human|someone)\b/i],
    ['change', /\b(change|update|different|wrong|edit|fix|new)\b/i],
    ['no', /\b(no|nope|not anymore|none|neither|nothing)\b/i],
    ['yes', /\b(yes|yeah|yep|correct|right|sure|ok|okay|agree|still|all good|that'?s it|done)\b/i],
  ];
  const words = (t) => (t.toLowerCase().match(/[a-z0-9']+/g) || []).filter((w) => w.length > 3);

  function understand(text) {
    const step = cur();
    const t = text.trim();
    if (!t) return null;
    const sub = st.ui.sub;
    if (sub && sub.type === 'edit') return () => saveEdit(t);
    if (sub && sub.type === 'chooser') {
      const fid = (step.focus || []).find((id) => t.toLowerCase().includes(st.fields[id].label.toLowerCase()));
      return fid ? () => chooseField(fid) : null;
    }
    if (step.understandsLastName && /^[A-Za-zÀ-ÿ'’-]{2,}$/.test(t)) {
      return () => { run(step.answers[0].do, step, step.answers[0]); saveEdit(t); };
    }
    // Matches a sample reply? (keyword overlap)
    if (step.samples) {
      const tw = new Set(words(t));
      for (const sm of step.samples) {
        const sw = [...new Set(words(sm.text))];
        const hit = sw.filter((w) => tw.has(w)).length;
        if (hit >= 3 || (sw.length && hit / sw.length >= 0.4)) return () => applySample(sm, t);
      }
    }
    // Matches an answer label?
    const answers = step.answers || [];
    const byLabel = answers.findIndex((a) => {
      const l = val(a.label).toLowerCase().replace(/[’]/g, "'");
      const tt = t.toLowerCase().replace(/[’]/g, "'");
      return tt === l || (tt.length > 6 && l.includes(tt)) || tt.includes(l);
    });
    if (byLabel >= 0) return () => answer(byLabel);
    for (const [intent, re] of INTENTS) {
      if (!re.test(t)) continue;
      const idx = answers.findIndex((a) => a.intent === intent);
      if (idx >= 0) return () => answer(idx);
    }
    return null;
  }

  function submitText(text, source) {
    touch();
    const t = (text || '').trim();
    if (!t) { st.ui.error = { kind: source === 'voice' ? 'noSpeech' : 'empty' }; emit(); return; }
    const act = understand(t);
    st.ui.composer = false; st.ui.draft = '';
    if (!act) {
      st.ui.voice = null;
      st.ui.error = { kind: 'notUnderstood', quote: t };
      emit();
      return;
    }
    if (instant || (st.ui.sub && st.ui.sub.type === 'edit')) { act(); return; }
    st.ui.voice = 'processing'; st.ui.transcript = t; st.ui.error = null;
    emit('voice');
    setTimeout(() => {
      st.ui.voice = null;
      st.leadQuote = F.COPY.youSaid(t);
      tx(act);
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

  function validate(fid, raw) {
    const t = raw.trim();
    if (!t) return { error: 'Enter an answer, or choose Cancel.' };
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
      const how = (f.record || '').split(', ').slice(1).join(', ');
      if (c.dose) {
        f.value = `${drugName(f.record)} ${c.dose}, ${(c.often || how).toLowerCase()}`;
        if (f.origin !== 'assistant') f.status = 'confirmed';   // the patient typed it: their own answer
        else if (f.status === 'nurse') f.status = 'said';
        f.note = `${F.COPY.onRecord(f.record)}${c.since ? ' ' + F.COPY.meds.sinceNote(c.since) : ''}`.replace('..', '.');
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
  const listFor = (kind) => (kind === 'surgery' ? V().surgeries : V().conditions);
  const searchVocab = (kind, q) => searchList(listFor(kind), q);
  const vocabName = (id) => { const c = [...V().conditions, ...V().surgeries].find((x) => x.id === id); return c ? c.name : id; };

  /* Health history and family history: choose, don't type */
  function openPicker(kind, target, replace) {
    touch();
    st.ui.adding = { kind, target: target || null, replace: replace || null, q: '', item: null, side: null, when: null, reason: null };
    st.ui.sub = null; st.ui.pickFocus = true;
  }
  function pickItem(key, v) {
    touch();
    const a = st.ui.adding; if (!a) return;
    a[key] = a[key] === v && key !== 'item' ? null : v;
    if (key === 'item') { a.side = null; a.when = null; }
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
    st.stepId = target;
    st.leadOutcome = null; st.leadQuote = null; st.sectionOutcome = null; st.leadAge = 0;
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
    if (!on && st.stepId === 'welcome.start') { st.done.welcome = true; st.stepId = 'personal.confirm'; }
    emit('mode');
  }
  const manualNext = (...a) => tx(() => _manualNext(...a));
  function _manualNext() {
    touch();
    const sec = cur().section;
    const fids = Object.keys(st.fields).filter((fid) => st.fields[fid].sec === sec);
    confirmFields(fids);
    st.done[sec] = true;
    const open = SEC_ORDER.find((s) => !st.done[s]) || 'review';
    st.stepId = open === 'review' ? 'review.submit' : firstStepOf(open);
    clearTransient();
    emit('answer');
  }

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
  function closeModal() { st.ui.modal = null; emit('modal'); }
  function openDoc(doc) { touch(); st.ui.modal = { doc }; emit('modal'); }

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

  /* ── Start ─────────────────────────────────────────────── */
  function start() { st.ui.intro = false; touch(); emit('start'); }
  function init() {
    st = fresh(false);
    applySettings();
    window.addEventListener('online', () => { st.ui.offline = false; emit(); });
    window.addEventListener('offline', () => { st.ui.offline = true; emit(); });
  }

  /* Presets: fast-forward along the main path for screenshots and the state gallery. */
  const GOLDEN = {
    'welcome.start': 0, 'personal.confirm': 0, 'contact.confirm': 's', 'contact.ecLast': ['edit', 'Lee'],
    'insurance.photo': 0, 'insurance.group': 0, 'reason.ask': 's', 'reason.onset': 's', 'symptoms.daily': 1,
    'symptoms.falls': 0, 'symptoms.mood': 0, 'history.confirm': 's', 'history.hospital': 0, 'allergies.ask': 's',
    'allergies.conflict': 2, 'meds.ask': 1, 'meds.listen': ['s', 0], 'meds.unit': 0, 'meds.doses': 's', 'meds.confirm': 0,
    'family.ask': 's', 'family.siblings': 0, 'consents.privacy': 0, 'consents.treatment': 0, 'consents.financial': 0,
    'consents.release': 0, 'consents.directive': 1, 'consents.behavioral': 1, 'review.submit': 0,
  };
  function goTo(target) {
    instant = true;
    st.ui.intro = false;
    let guard = 0;
    while (st.stepId !== target && guard++ < 80) {
      const how = GOLDEN[st.stepId];
      const before = st.stepId;
      if (how === undefined) break;
      const steps = Array.isArray(how) && how[0] === 's' ? ['s', how[1]] : [how];
      for (const h of steps) {
        if (h === 's') sample(0);
        else if (Array.isArray(h) && h[0] === 'edit') { answer(0); saveEdit(h[1]); }
        else answer(h);
      }
      if (st.stepId === before) break;
    }
    instant = false;
  }
  function setInstant(v) { instant = v; }

  return {
    init, start, subscribe, get state() { return st; }, H, val, STEP, SEC, SEC_ORDER, DEFAULT_SETTINGS,
    cur, flagged, sectionFlags, openDoc, setMed, setMedChange, chooseMedChange, removeMed, addMed, searchMeds, setMedQuery, pickMed, cancelAdd, saveNewMed, medNotFound,
    searchVocab, openPicker: (k, t) => { openPicker(k, t); emit('addMed'); }, pickItem, saveItem, itemNotFound, toggleFam, setHabit, setCond, removeItem, vocabName, openRow, back, forward, canBack, canForward, jumpTo, toggleTree, answer, sample, submitText, chooseField, editField, saveEdit, cancelEdit, setDraft,
    cancelChooser, moreDone, moreAnother, capture, cancelCamera, editSection, setManual, manualNext, askStaff,
    retrySubmit, restart, setError, dismiss, closeModal, openComposer, closeComposer, setVoice, setSetting,
    resetSettings, openSettings, stillHere, warn, touch, goTo, setInstant, setStatic, applySettings, emit,
  };
})();
