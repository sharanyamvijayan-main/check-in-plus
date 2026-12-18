/* Check-in+ · interface
 * Renders the whole screen from engine state. Every control is a real button or input,
 * focus moves to the question when it changes, and changes are announced to screen readers.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.ui = (function () {
  const E = CHECKIN.engine;
  const F = CHECKIN.flow;
  const S = CHECKIN.scenario;
  const V = CHECKIN.voice;
  const I = CHECKIN.icon;
  const C = F.COPY;
  let root, live, liveAlert;
  let lastAnnounced = '';
  let lastChatLen = 0;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const val = E.val;

  /* ── Small pieces ──────────────────────────────────────── */
  /* Field state label: design-system words + icon (never colour alone) */
  const PILL_ICON = { confirmed: 'check', card: 'check', said: 'plus', check: 'alert', unreadable: 'help', conflict: 'notEqual', nurse: 'user', desk: 'user', empty: 'minus', optional: 'minus' };
  function pill(status) {
    if (!status || status === 'record') return '';
    const label = F.STATUS[status];
    return `<span class="pill ${status}">${PILL_ICON[status] ? I(PILL_ICON[status]) : ''}<span>${esc(label)}</span></span>`;
  }

  /* Where an answer came from, once the label no longer says so (D19).
     Before confirming, the pill shows the source; after, this line keeps it visible. */
  function provHTML(f) {
    if (f.value == null) return '';
    const changed = f.record != null && f.value !== f.record && (f.medState === 'changed' || !/on (your )?record/i.test(f.note || ''));
    const showSource = !['card', 'record', 'conflict'].includes(f.status);
    const src = showSource && f.origin && f.origin !== 'record' ? (f.origin === 'assistant' && f.saidBy != null ? C.prov.helper(f.saidBy) : C.prov[f.origin]) : '';
    if (!src && !changed) return '';
    return `${changed ? `<div class="amend"><span class="sr-only">${esc(C.prov.was(''))}</span><s>${esc(f.record)}</s></div>` : ''}${src ? `<div class="prov">${esc(src)}</div>` : ''}`;
  }

  function fieldHTML(fid, opts) {
    const st = E.state;
    const f = st.fields[fid];
    const sub = st.ui.sub;
    const editing = sub && sub.type === 'edit' && sub.fid === fid;
    const label = f.group || f.label;
    if (opts && opts.choose && !editing) {
      return `<button class="field choose ${f.half ? 'half' : ''}" data-act="chooseField" data-id="${fid}" data-k="ch-${fid}" data-fid="${fid}">
        <span class="lab"><span>${esc(label)}</span></span><span class="val ${f.value == null ? 'empty' : ''}">${f.value == null ? pill(f.status === 'optional' ? 'optional' : 'empty') : esc(f.value)}</span>
        <span class="chg">${I('pencil')}<span>${esc(C.chat.change)}</span></span></button>`;
    }
    let body;
    if (editing && CHOICE[fid]) {
      // Set choices: one tap saves. Or type it in the box under them.
      const err = sub.error;
      body = `
        <div class="editwrap">
          <div class="optpick" role="group" aria-label="${esc(f.label)}">${CHOICE[fid]().map((o, k) => `<button class="btn" data-act="saveChoice" data-id="${esc(o)}" data-k="opt-${k}" aria-pressed="${f.value === o}">${f.value === o ? I('check') : ''}${esc(o)}</button>`).join('')}</div>
          ${fid === 'personal.sex' ? `<label class="typelabel" for="edit-input">${esc(C.pick.orType)}</label>
          <div class="inrow typed"><input id="edit-input" data-k="edit-input" autocomplete="off" value="${esc(sub.draft || '')}" ${err ? 'aria-invalid="true" aria-describedby="edit-err"' : ''}>
            <button class="btn primary small" data-act="saveEdit" data-k="save">${esc(C.update.save)}</button></div>` : ''}
          ${err ? `<div class="err" id="edit-err">${I('alert')}<span>${esc(err)}</span></div>` : ''}
          ${opts && opts.noPencil ? '' : `<div class="btns"><button class="btn small quiet" data-act="cancelEdit" data-k="cancel">${esc(C.update.cancelEdit)}</button></div>
          ${f.record != null ? `<button class="linkbtn wrong" data-act="flagWrong" data-id="${fid}" data-k="wrong">${esc(C.card.wrong)}</button>` : ''}`}
        </div>`;
    } else if (editing) {
      const err = sub.error;
      const isDate = fid === 'personal.dob';
      body = `
        <div class="editwrap">
          <label class="sr-only" for="edit-input">${esc(f.label)}</label>
          <div class="inrow">${sub.prefix ? `<span class="prefix">${esc(sub.prefix.trim())}</span>` : ''}
            <input id="edit-input" data-k="edit-input" autocomplete="off" value="${esc(sub.draft || '')}"
              placeholder="${esc(sub.placeholder || (isDate ? C.pick.dobPlaceholder : ''))}" ${err ? 'aria-invalid="true" aria-describedby="edit-err"' : ''}></div>
          ${isDate ? datePickHTML(sub.draft || f.value) : ''}
          ${err ? `<div class="err" id="edit-err">${I('alert')}<span>${esc(err)}</span></div>` : ''}
          ${f.record != null && !sub.prefix ? `<div class="note">${esc(C.onRecord(f.record))}</div>` : ''}
          ${opts && opts.noPencil ? '' : `<div class="btns">
            <button class="btn primary small" data-act="saveEdit" data-k="save">${esc(C.update.save)}</button>
            <button class="btn small quiet" data-act="cancelEdit" data-k="cancel">${esc(C.update.cancelEdit)}</button>
          </div>
          ${f.record != null ? `<button class="linkbtn wrong" data-act="flagWrong" data-id="${fid}" data-k="wrong">${esc(C.card.wrong)}</button>` : ''}`}
        </div>`;
    } else {
      const empty = f.value == null;
      body = `
        <div class="valrow">
          <div class="val ${empty ? 'empty' : ''}">${empty ? (!f.status || f.status === 'optional' ? pill(f.status === 'optional' ? 'optional' : 'empty') : esc(C.notAnswered || 'Not answered')) : esc(f.value)}</div>
          ${opts && opts.noPencil ? '' : `<button class="pencil ${f.status === 'confirmed' ? 'done' : ''}" data-act="editField" data-id="${fid}" data-k="pen-${fid}" aria-label="Edit ${esc(f.label)}">${I('pencil')}</button>`}
        </div>
        ${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}${provHTML(f)}`;
    }
    return `<div class="field ${f.half && !editing ? 'half' : ''}" data-fid="${fid}"><div class="lab"><span>${esc(label)}</span>${editing || (f.value == null && (!f.status || f.status === 'optional')) ? '' : pill(f.status)}</div>${body}</div>`;
  }

  /* Answers with set choices, and the date lists (12/16) */
  const CHOICE = { 'personal.sex': () => C.pick.sex, 'consents.directive': () => C.pick.directive, 'consents.behavioral': () => C.pick.behavioral };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function datePickHTML(cur) {
    const p = E.parseDate(cur) || {};
    const now = new Date().getFullYear();
    const sel = (id, label, opts, v) => `<div class="dp"><label for="${id}">${esc(label)}</label>
      <select id="${id}" data-k="${id}"><option value="">${esc(label)}</option>${opts.map(([val, txt]) => `<option value="${val}"${+val === v ? ' selected' : ''}>${esc(txt)}</option>`).join('')}</select></div>`;
    return `<div class="datepick" role="group" aria-labelledby="dp-label"><p class="dplabel" id="dp-label">${esc(C.pick.dobLists)}</p><div class="dprow">
      ${sel('dob-m', C.pick.month, MONTHS.map((m, i) => [i + 1, m]), p.m)}
      ${sel('dob-d', C.pick.day, Array.from({ length: 31 }, (_, i) => [i + 1, String(i + 1)]), p.d)}
      ${sel('dob-y', C.pick.year, Array.from({ length: now - 1900 + 1 }, (_, i) => [now - i, String(now - i)]), p.y)}
    </div></div>`;
  }

  function sectionFieldIds(sec) {
    return Object.keys(E.state.fields).filter((fid) => {
      const f = E.state.fields[fid];
      return f.sec === sec && (!f.hidden || f.value != null);
    });
  }

  /* ── Left: the form ────────────────────────────────────── */
  /* Progress, both versions (12/17): one segment per section. Done segments show how the section
   * really ended (complete, or answers left for staff / to check); the current one is labelled. */
  function progressHTML(inline) {
    const st = E.state;
    const step = E.cur();
    const P = C.progress;
    const T = st.mode === 'manual' ? Object.fromEntries(F.SECTIONS.map((s) => [s.id, s.title])) : C.list.titles;
    const order = E.SEC_ORDER;
    const cur = step.listSec || step.section;
    const ci = order.indexOf(cur);
    const stateOf = (id) => (id === cur ? 'now' : st.done[id] ? E.sectionState(id).state : 'todo');
    const segs = order.map((id) => `<i class="${stateOf(id)}"></i>`).join('');
    const items = order.map((id) => `<li>${esc(T[id])}: ${esc(P.state[stateOf(id)])}</li>`).join('');
    const nextId = order[ci + 1];
    const right = step.final ? '' : nextId ? P.next(T[nextId]) : P.last;
    return `<div class="progress pbar ${inline ? 'inline' : ''}" role="group" aria-label="${esc(P.label)}">
      <div class="row"><span class="pnow"><span class="pn">${esc(P.of(ci + 1, order.length))}</span><b>${esc(T[cur])}</b></span>${right ? `<span class="pnext">${esc(right)}</span>` : ''}</div>
      <div class="segs" aria-hidden="true">${segs}</div>
      <ol class="sr-only">${items}</ol>
    </div>`;
  }

  /* The section just finished, shown above the next one. "Complete" only when nothing is left open. */
  function transitionHTML() {
    const st = E.state;
    const d = st.sectionDone;
    if (!d || d.at !== st.stepId || E.cur().final) return '';
    const T = C.transition, title = C.list.titles[d.sec];
    const s = E.sectionState(d.sec);
    if (s.state === 'complete') {
      return `<div class="sdone complete" role="status"><span class="sdi">${I('check')}</span><b>${esc(T.complete(title))}</b></div>`;
    }
    const status = s.state === 'staff' ? s.to : 'check';
    return `<div class="sdone ${s.state}" role="status"><span class="sdi">${I(s.state === 'staff' ? 'user' : 'alert')}</span><b>${esc(T.saved(title))}</b>
      <span class="sdx">${esc(T.answers(s.n))}${pill(status)}</span></div>`;
  }

  /* ── Section list on the left: every section can be opened ── */
  function flagStatus(flags) {
    if (!flags.length) return `<span class="st ok">${I('check')}${esc(F.STATUS.confirmed)}</span>`;
    const nurse = flags.filter((x) => x.to === 'nurse').length;
    const desk = flags.length - nurse;
    return `<span class="st staff">${esc(nurse ? C.forNurse(nurse) : C.forDesk(desk))}</span>`;
  }

  function expander(which, label, expanded) {
    return `<button class="treetoggle" data-act="toggleTree" data-id="${which}" aria-expanded="${expanded}" data-k="tg-${which}">${I(expanded ? 'chevUp' : 'chevDown')}<span>${esc(label)}</span></button>`;
  }

  function sectionRow(id) {
    const st = E.state;
    const s = E.SEC[id];
    const flags = E.sectionFlags(id);
    if (st.done[id]) {
      const sub = id === 'welcome' ? (st.mode === 'manual' ? C.manual.status : 'Assistant on') : (s.summary ? s.summary(E.H) : '');
      // The section you just finished stands out, and says how it ended (12/17)
      const just = st.sectionDone && st.sectionDone.at === st.stepId && st.sectionDone.sec === id && !E.cur().final;
      const js = just ? E.sectionState(id).state : '';
      const t = just ? (js === 'complete' ? C.transition.complete(s.title) : C.transition.saved(s.title)) : s.title;
      return `${just ? `<span class="sr-only" role="status">${esc(t)}</span>` : ''}<button class="srow done${just ? ` just ${js}` : ''}" data-act="jump" data-id="${id}" data-k="sec-${id}" aria-label="${esc(C.goToSection(s.title))}, ${esc(flags.length ? 'has items for staff' : 'confirmed')}">
        <span class="dot ${flags.length ? 'flag' : 'done'}">${I('check')}</span>
        <span class="txt"><span class="t">${esc(t)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>
        ${flagStatus(flags)}<span class="pencil done" aria-hidden="true">${I('pencil')}</span></button>`;
    }
    const hasRecord = Object.values(S.record[id] || {}).some((f) => f.value != null);
    const behind = E.SEC_ORDER.indexOf(id) < E.SEC_ORDER.indexOf(E.cur().section);
    const sub = behind ? C.notChecked : hasRecord ? C.fromLastVisit : '';
    return `<button class="srow upcoming ${behind ? 'skipped' : ''}" data-act="jump" data-id="${id}" data-k="sec-${id}" aria-label="${esc(C.goToSection(s.title))}${behind ? ', not checked yet' : ''}">
      <span class="dot">${s.n}</span><span class="txt"><span class="t">${esc(s.title)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>
      <span class="go" aria-hidden="true">${I('chev')}</span></button>`;
  }

  function treeBefore(curSec) {
    const st = E.state;
    const idx = E.SEC_ORDER.indexOf(curSec);
    const before = E.SEC_ORDER.slice(0, idx);
    if (!before.length) return '';
    if (st.settings.simplified === 'on' && !st.ui.showDone) return expander('showDone', C.showSections(idx), false);
    const allDone = before.every((id) => st.done[id]);
    if (allDone && before.length >= 3 && !st.ui.showDone) {
      const grouped = before.slice(0, -1);
      const flags = E.flagged().filter((x) => grouped.includes(x.sec));
      return `<button class="srow done" data-act="toggleTree" data-id="showDone" aria-expanded="false" data-k="grp">
        <span class="dot ${flags.length ? 'flag' : 'done'}">${I('check')}</span>
        <span class="txt"><span class="t">${esc(C.sectionsDone(E.SEC[grouped[grouped.length - 1]].n))}</span><span class="sub">${esc(flags.length ? C.allChecked : C.allConfirmed)}</span></span>
        ${flagStatus(flags)}<span class="go" aria-hidden="true">${I('chevDown')}</span></button>${sectionRow(before[before.length - 1])}`;
    }
    return (st.ui.showDone ? expander('showDone', C.hideSections, true) : '') + before.map(sectionRow).join('');
  }

  function treeAfter(curSec) {
    const st = E.state;
    const idx = E.SEC_ORDER.indexOf(curSec);
    const after = E.SEC_ORDER.slice(idx + 1);
    if (!after.length) return '';
    const shown = st.ui.showAll ? after : after.slice(0, st.settings.simplified === 'on' ? 0 : 2);
    const rest = after.length - shown.length;
    const toggle = rest > 0 ? expander('showAll', C.moreSections(rest), false)
      : st.ui.showAll && after.length > 2 ? expander('showAll', C.hideSections, true) : '';
    return shown.map(sectionRow).join('') + toggle;
  }

  /* Welcome: layered AI disclosure. Layer 1 always shown; layer 2 opened by the patient. */
  function welcomeHTML() {
    const W = F.WELCOME;
    const ex = W.example;
    return `<div class="welcome">
      <p class="proto"><span class="tag">${esc(W.prototype.tag)}</span>${esc(W.prototype.text)}</p>
      <section class="commit" aria-labelledby="commit-title">
        <span class="badge">${esc(W.commitment.tag)}</span>
        <h2 id="commit-title">${esc(W.commitment.title)}</h2>
        <ul>${W.commitment.points.map((x) => `<li>${I('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
        <p>${esc(W.commitment.note)}</p>
      </section>
      <h2 class="wh" id="about-ai" tabindex="-1">${esc(W.title)}</h2>
      <dl class="disclose">${W.layer1.map(([k, v]) => `<div class="drow"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="kinds" role="group" aria-labelledby="kinds-title">
        <h2 class="wh" id="kinds-title">${esc(W.dataKinds.title)} <span class="badge">${esc(W.dataKinds.tag)}</span></h2>
        <div class="kgrid">${[W.dataKinds.kept, W.dataKinds.temp].map((k, i) => `<div class="kind ${i ? 'temp' : 'kept'}"><h3>${esc(k.h)}</h3><p>${esc(k.p)}</p></div>`).join('')}</div>
      </div>
      <figure class="example" aria-labelledby="ex-title">
        <figcaption id="ex-title">${esc(ex.title)}</figcaption>
        <p class="exq"><span class="who">You say</span>“${esc(ex.quote)}”</p>
        <div class="exf">${ex.fields.map(([k, v]) => `<div><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>
        <p class="exc">${esc(ex.caption)}</p>
      </figure>
      <button class="treetoggle details opens" data-act="openDoc" data-id="aiPrivacyMore" aria-haspopup="dialog" data-k="info-aiPrivacyMore"><span>${esc(W.detailsLabel)}</span>${I('chev')}</button>
    </div>`;
  }

  /* Medicines: one row per medicine with three large answers (from her Round 1
     "LA-1c v2 · Option 3"). The assistant fills these rows when you speak;
     you can also answer each row directly. "What changed?" opens only when needed. */
  /* Tap-to-choose options: no typing, large targets */
  function chipGroup(label, opts, selected, data, optional) {
    return `<div class="chips" role="group" aria-label="${esc(label)}"><div class="chl">${esc(label)}${optional ? ` <span>(${esc(C.meds.optional)})</span>` : ''}</div><div class="chrow">${opts.map(([v, l]) =>
      `<button class="chip ${selected === v ? 'on' : ''}" aria-pressed="${selected === v}" ${data(v)}>${selected === v ? I('check') : ''}<span>${esc(l)}</span></button>`).join('')}</div></div>`;
  }
  function medResultsHTML(q) {
    const M = C.meds;
    const res = E.searchMeds(q);
    if ((q || '').trim().length < 2) return '';
    if (!res.length) return `<p class="nomatch" role="status">${esc(M.noMatch)}</p>`;
    return `<p class="sr-only" role="status">${res.length} matches</p><ul class="medresults">${res.map((r) => `<li><button class="medresult" data-act="pickMed" data-id="drug" data-v="${r.drug.id}" data-k="mr-${r.drug.id}">
      <span class="rn">${esc(r.drug.name)}</span><span class="ra">${esc([r.alias || r.drug.aka[0] ? M.alsoCalled(r.alias || r.drug.aka[0]) : '', Object.keys(r.drug.forms).join(', ')].filter(Boolean).join('; '))}</span></button></li>`).join('')}</ul>`;
  }
  function addPanelHTML() {
    const M = C.meds;
    const a = E.state.ui.adding;
    const L = CHECKIN.medications;
    const d = a.drug && L.drugs.find((x) => x.id === a.drug);
    let body;
    if (!d) {
      body = `<label class="ql" for="med-q">${esc(M.search)}</label>
        <input id="med-q" class="medq" data-k="med-q" autocomplete="off" spellcheck="false" value="${esc(a.q)}" aria-describedby="med-q-hint">
        <p class="qhint" id="med-q-hint">${esc(M.searchHint)} <span class="badge">${esc(L.note)}</span></p>
        <div id="med-results">${medResultsHTML(a.q)}</div>
        <button class="linkbtn" data-act="medNotFound" data-k="notfound">${esc(M.notFound)}</button>`;
    } else {
      const forms = Object.keys(d.forms);
      const strengths = a.form ? d.forms[a.form] : [];
      const ready = a.form && a.strength && a.often;
      body = `<div class="picked"><div><span class="rn" id="add-picked" tabindex="-1">${esc(d.name)}</span>${d.aka[0] ? `<span class="ra">${esc(M.alsoCalled(d.aka.join(', ')))}</span>` : ''}</div>
          <button class="linkbtn" data-act="pickMed" data-id="drug" data-v="" data-k="pk-change">${esc(M.change)}</button></div>
        ${chipGroup(M.form, forms.map((f) => [f, f]), a.form, (v) => `data-act="pickMed" data-id="form" data-v="${esc(v)}" data-k="pk-form-${esc(v)}"`)}
        ${a.form ? chipGroup(M.strength, [...strengths.map((s) => [s, s]), ['unsure', M.unsureChip]], a.strength, (v) => `data-act="pickMed" data-id="strength" data-v="${esc(v)}" data-k="pk-strength-${esc(v)}"`) : ''}
        ${a.strength ? chipGroup(M.often, L.often.map((o) => [o, o]), a.often, (v) => `data-act="pickMed" data-id="often" data-v="${esc(v)}" data-k="pk-often-${esc(v)}"`) : ''}
        ${a.often ? chipGroup(M.since, L.since.map((o) => [o, o]), a.since, (v) => `data-act="pickMed" data-id="since" data-v="${esc(v)}" data-k="pk-since-${esc(v)}"`, true) : ''}
        <div class="addbtns"><button class="btn primary small" data-act="saveNewMed" data-k="addsave" ${ready ? '' : 'disabled'}>${esc(M.save)}</button></div>`;
    }
    return `<div class="addpanel" role="group" aria-labelledby="add-title">
      <div class="addhead"><h3 id="add-title">${esc(M.addTitle)}</h3><button class="linkbtn" data-act="cancelAdd" data-k="addcancel">${esc(M.cancel)}</button></div>
      ${body}</div>`;
  }

  function medsHTML(step) {
    const st = E.state;
    const M = C.meds;
    const focus = new Set(step.focus || []);
    const sub = st.ui.sub;
    const rows = sectionFieldIds('meds').map((fid) => {
      const f = st.fields[fid];
      if (sub && sub.type === 'edit' && sub.fid === fid) return `<div class="medrow infocus">${fieldHTML(fid)}</div>`;
      const isNew = f.record == null;
      const shown = isNew || (f.medState === 'changed' && f.value) ? f.value : f.record;
      const [name, ...rest] = (shown || '').split(', ');
      const how = rest.join(', ');
      const ms = f.medState;
      const seg = isNew ? '' : `<div class="seg" role="radiogroup" aria-label="${esc(name)}">${[['listed', M.listed], ['changed', M.changed], ['stopped', M.stopped]].map(([v, l]) =>
        `<button role="radio" aria-checked="${ms === v}" class="${ms === v ? 'on' : ''}" data-act="medState" data-id="${fid}" data-v="${v}" data-k="ms-${fid}-${v}">${ms === v ? I('check') : ''}<span>${esc(l)}</span></button>`).join('')}</div>`;
      const c = f.change || {};
      const drug = CHECKIN.medications.drugs.find((x) => (f.record || '').toLowerCase().startsWith(x.name.toLowerCase()));
      const current = ((f.record || '').match(/\d[\d,.]*\s*(mg|mcg|units)/i) || [''])[0];
      const doses = drug ? Object.values(drug.forms)[0].filter((s) => s !== current) : [];
      const L = CHECKIN.medications;
      const pick = (k) => (v) => `data-act="medChange" data-id="${fid}" data-key="${k}" data-v="${esc(v)}" data-k="mc-${fid}-${k}-${esc(v)}"`;
      const panel = ms === 'changed' ? `<div class="medchange" role="group" aria-labelledby="wc-${fid.replace('.', '-')}">
          <div class="wch"><b id="wc-${fid.replace('.', '-')}">${esc(M.whatChanged)}</b><span>${esc(M.notSure)}</span></div>
          ${chipGroup(M.dose, doses.map((s) => [s, s]), c.dose, pick('dose'))}
          ${chipGroup(M.often, L.often.map((o) => [o, o]), c.often, pick('often'))}
          ${chipGroup(M.since, L.since.map((o) => [o, o]), c.since, pick('since'), true)}
        </div>` : '';
      const note = f.note && !(ms === 'changed' && /^on (your )?record/i.test(f.note)) ? `<div class="note">${esc(f.note)}</div>` : '';
      const status = f.status && f.status !== 'record' && !(f.status === 'confirmed' && ms) ? pill(f.status) : '';
      return `<div class="medrow ${focus.has(fid) ? 'infocus' : ''} ${ms === 'stopped' ? 'stopped' : ''}" data-fid="${fid}">
        <div class="medhead"><div class="medtxt">${isNew ? `<span class="newtag">${esc(M.newTag)}</span>` : ''}<span class="medname">${esc(name)}</span>${how ? `<span class="medhow">${esc(how.charAt(0).toUpperCase() + how.slice(1))}</span>` : ''}</div>
          <div class="medside">${status}${isNew ? `<button class="linkbtn rm" data-act="removeMed" data-id="${fid}" data-k="rm-${fid}">${I('close')}<span>${esc(M.remove)}</span></button>` : ''}</div></div>
        ${seg}${panel}${note}${provHTML(f)}
      </div>`;
    }).join('');
    return `<div class="medlist">${rows}</div>
      ${st.ui.adding && !st.ui.adding.kind ? addPanelHTML() : `<button class="linkbtn addmed" data-act="addMed" data-k="addmed">${I('plus')}<span>${esc(M.add)}</span></button>`}`;
  }

  /* Health history and family history: choose from a list, don't type.
     Search uses the same typo-tolerant matching as medicines. */
  function pickResultsHTML(kind, q) {
    const H = C.hist;
    if ((q || '').trim().length < 2) return '';
    const res = E.searchVocab(kind === 'famcond' ? 'condition' : kind, q);
    if (!res.length) return `<p class="nomatch" role="status">${esc(H.noMatch)}</p>`;
    return `<p class="sr-only" role="status">${res.length} matches</p><ul class="medresults">${res.map((r) => `<li><button class="medresult" data-act="pickItem" data-id="item" data-v="${r.item.id}" data-k="pr-${r.item.id}">
      <span class="rn">${esc(r.item.name)}</span>${r.alias || r.item.aka[0] ? `<span class="ra">${esc(H.alsoCalled(r.alias || r.item.aka[0]))}</span>` : ''}</button></li>`).join('')}</ul>`;
  }
  function pickPanelHTML() {
    const H = C.hist;
    const V = CHECKIN.vocab;
    const a = E.state.ui.adding;
    const k = a.kind;
    const pick = (key) => (v) => `data-act="pickItem" data-id="${key}" data-v="${esc(v)}" data-k="pi-${key}-${esc(v)}"`;
    const who = k === 'famcond' ? E.state.fields[a.target].label : '';
    let body;
    if (k === 'hospital') {
      body = `${chipGroup(H.reason, V.hospitalReasons.map((r) => [r, r]), a.reason, pick('reason'))}
        ${a.reason ? chipGroup(H.when, V.when.map((w) => [w, w]), a.when, pick('when'), true) : ''}
        <div class="addbtns"><button class="btn primary small" data-act="saveItem" data-k="pisave" ${a.reason ? '' : 'disabled'}>${esc(H.save.hospital)}</button></div>`;
    } else if (!a.item) {
      body = `<label class="ql" for="pick-q">${esc(H.search[k])}</label>
        <input id="pick-q" class="medq" data-k="pick-q" autocomplete="off" spellcheck="false" value="${esc(a.q)}" aria-describedby="pick-q-hint">
        <p class="qhint" id="pick-q-hint">${esc(H.searchHint)} <span class="badge">${esc(V.note)}</span></p>
        ${H.examples[k] ? `<div class="tryex" role="group" aria-labelledby="tryex-l"><span class="tl" id="tryex-l">${esc(H.tryLabel)}</span>${H.examples[k].map((x, i) => `<button class="chip" data-act="tryExample" data-v="${esc(x)}" data-k="tx-${i}">${esc(x)}${H.typos.includes(x) ? ` <span class="tt">${esc(H.typoTag)}</span>` : ''}</button>`).join('')}</div>` : ''}
        <div id="pick-results">${pickResultsHTML(k, a.q)}</div>
        <button class="linkbtn" data-act="itemNotFound" data-k="pinotfound">${esc(H.notFound)}</button>`;
    } else {
      const item = (k === 'surgery' ? V.surgeries : k === 'allergy' ? V.allergens : V.conditions).find((x) => x.id === a.item);
      const ready = k !== 'surgery' || !item.side || a.side;
      body = `<div class="picked"><div><span class="rn" id="pick-picked" tabindex="-1">${esc(item.name)}</span>${item.aka[0] ? `<span class="ra">${esc(H.alsoCalled(item.aka.join(', ')))}</span>` : ''}</div>
          <button class="linkbtn" data-act="pickItem" data-id="item" data-v="" data-k="pi-change">${esc(H.change)}</button></div>
        ${k === 'surgery' && item.side ? chipGroup(H.side, V.sides.map((x) => [x, x]), a.side, pick('side')) : ''}
        ${k === 'allergy' ? chipGroup(H.reaction, V.reactions.map((w) => [w, w]), a.reaction, pick('reaction'), true) : ''}
        ${k !== 'famcond' && k !== 'allergy' && ready ? chipGroup(k === 'surgery' ? H.when : H.started, V.when.map((w) => [w, w]), a.when, pick('when'), true) : ''}
        <div class="addbtns"><button class="btn primary small" data-act="saveItem" data-k="pisave" ${ready ? '' : 'disabled'}>${esc(H.save[k])}</button></div>`;
    }
    const title = k === 'famcond' ? H.title.famcond(who) : H.title[k];
    return `<div class="addpanel" role="group" aria-labelledby="add-title">
      <div class="addhead"><h3 id="add-title">${esc(title)}</h3><button class="linkbtn" data-act="cancelAdd" data-k="addcancel">${esc(H.cancel)}</button></div>
      ${body}</div>`;
  }
  const isPicking = (kind, target) => { const a = E.state.ui.adding; return !!(a && a.kind === kind && (!target || a.target === target)); };

  function historyHTML(step, opt) {
    opt = opt || {};
    const st = E.state;
    const H = C.hist;
    const focus = new Set(step.focus || []);
    const ids = sectionFieldIds('history');
    const row = (fid, extra) => {
      const f = st.fields[fid];
      const status = f.status && f.status !== 'record' && !(f.status === 'confirmed' && (f.condState || f.allergyState)) ? pill(f.status) : '';
      const plain = ['None', 'Doesn’t remember', 'No new allergies'].includes(f.value);
      const rm = f.record == null && f.value != null && !plain ? `<button class="linkbtn rm" data-act="removeItem" data-id="${fid}" data-k="rm-${fid}">${I('close')}<span>${esc(H.remove)}</span></button>` : '';
      return `<div class="medrow ${focus.has(fid) ? 'infocus' : ''} ${f.condState === 'gone' || f.allergyState === 'gone' ? 'stopped' : ''}" data-fid="${fid}">
        <div class="medhead"><div class="medtxt">${f.record == null && !plain ? `<span class="newtag">${esc(C.meds.newTag)}</span>` : ''}<span class="medname">${esc(f.record || f.value)}</span></div>
          <div class="medside">${status}${rm}</div></div>
        ${extra || ''}${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}${provHTML(f)}</div>`;
    };
    const seg = (fid) => {
      const f = st.fields[fid];
      return `<div class="seg two" role="radiogroup" aria-label="${esc(f.record)}">${[['have', H.have], ['gone', H.gone]].map(([v, l]) =>
        `<button role="radio" aria-checked="${f.condState === v}" class="${f.condState === v ? 'on' : ''}" data-act="setCond" data-id="${fid}" data-v="${v}" data-k="cs-${fid}-${v}">${f.condState === v ? I('check') : ''}<span>${esc(l)}</span></button>`).join('')}</div>`;
    };
    const group = (kind, title, fids) => {
      const shown = fids.filter((fid) => st.fields[fid].value != null);
      return `<div class="hgroup g-${kind}"><h2 class="wh" data-fp="${kind === 'condition' ? 'history' : 'history-' + kind}" tabindex="-1">${esc(title)}</h2>
        <div class="medlist">${shown.length ? shown.map((fid) => row(fid, st.fields[fid].record != null ? seg(fid) : '')).join('') : `<p class="hempty">${esc(H.empty)}</p>`}</div>
        ${isPicking(kind) ? pickPanelHTML() : `<button class="linkbtn addmed" data-act="openPicker" data-id="${kind}" data-k="add-${kind}">${I('plus')}<span>${esc(H.add[kind])}</span></button>`}</div>`;
    };
    const kindOf = (fid) => st.fields[fid].kind || 'condition';
    // Allergies on record: still allergic / not anymore. New ones are chosen from a list.
    const allergyGroup = (solo) => {
      const aids = sectionFieldIds('allergies').filter((fid) => st.fields[fid].value != null);
      const aseg = (fid) => {
        const f = st.fields[fid];
        return `<div class="seg two" role="radiogroup" aria-label="${esc(f.record)}">${[['still', H.still], ['gone', H.notAnymore]].map(([v, l]) =>
          `<button role="radio" aria-checked="${f.allergyState === v}" class="${f.allergyState === v ? 'on' : ''}" data-act="setAllergy" data-id="${fid}" data-v="${v}" data-k="as-${fid}-${v}">${f.allergyState === v ? I('check') : ''}<span>${esc(l)}</span></button>`).join('')}</div>`;
      };
      return `<div class="hgroup g-allergy${solo ? ' solo' : ''}"><h2 class="wh" data-fp="history-allergy" tabindex="-1">${esc(H.allergies)}</h2>
        <div class="medlist">${aids.map((fid) => row(fid, st.fields[fid].record != null ? aseg(fid) : '')).join('') || `<p class="hempty">${esc(H.empty)}</p>`}</div>
        ${isPicking('allergy') ? pickPanelHTML() : `<button class="linkbtn addmed" data-act="openPicker" data-id="allergy" data-k="add-allergy">${I('plus')}<span>${esc(H.add.allergy)}</span></button>`}</div>`;
    };
    if (opt.only === 'allergy') return allergyGroup(true);   // the page title already says Allergies
    if (opt.only === 'hospital') return group('hospital', H.hospital, ids.filter((x) => kindOf(x) === 'hospital'));
    return group('condition', H.conditions, ids.filter((x) => kindOf(x) === 'condition'))
      + (opt.allergies ? allergyGroup() : '')
      + group('surgery', H.surgeries, ids.filter((x) => kindOf(x) === 'surgery'))
      + group('hospital', H.hospital, ids.filter((x) => kindOf(x) === 'hospital'));
  }

  function familyHTML(step) {
    const st = E.state;
    const H = C.hist;
    const V = CHECKIN.vocab;
    const manual = st.mode === 'manual';
    const focus = new Set(manual ? [] : step.focus || []);
    const expanded = (fid) => st.ui.open[fid] || ((focus.has(fid) || manual) && st.fields[fid].value == null);
    const head = (fid, f) => `<div class="medhead"><div class="medtxt"><span class="medname" data-fp="${fid}" tabindex="-1">${esc(f.label)}</span>
        ${!expanded(fid) ? `<span class="medhow ${f.value == null ? 'empty' : ''}">${f.value == null ? pill('empty') : esc(f.value)}</span>` : ''}</div>
        <div class="medside">${f.status && f.status !== 'confirmed' ? pill(f.status) : ''}${!expanded(fid) ? `<button class="linkbtn" data-act="openRow" data-id="${fid}" data-k="open-${fid}">${esc(f.value == null ? H.choose : H.change)}</button>` : ''}</div></div>`;
    const multi = (fid) => {
      const f = st.fields[fid];
      const picks = f.picks || [];
      const extra = picks.filter((id) => !V.familyCommon.includes(id) && !['none', 'unsure', 'nosib'].includes(id));
      const opts = [...V.familyCommon, ...extra].map((id) => [id, E.vocabName(id)]);
      const solo = [['none', H.noneKnown], ...(fid === 'family.siblings' ? [['nosib', H.noSiblings]] : []), ['unsure', H.unsure]];
      const btn = ([v, l]) => `<button class="chip ${picks.includes(v) ? 'on' : ''}" aria-pressed="${picks.includes(v)}" data-act="toggleFam" data-id="${fid}" data-v="${v}" data-k="fc-${fid}-${v}">${picks.includes(v) ? I('check') : ''}<span>${esc(l)}</span></button>`;
      return `<div class="chips" role="group" aria-label="${esc(f.label)}"><div class="chl">${esc(H.famHint)}</div>
        <div class="chrow">${opts.map(btn).join('')}</div><div class="chrow solo">${solo.map(btn).join('')}</div></div>
        ${isPicking('famcond', fid) ? pickPanelHTML() : `<button class="linkbtn addmed" data-act="openPicker" data-id="famcond" data-target="${fid}" data-k="famother-${fid}">${I('plus')}<span>${esc(H.other)}</span></button>`}`;
    };
    const habit = (fid) => {
      const f = st.fields[fid];
      const h = f.habit || {};
      const pick = (key) => (v) => `data-act="setHabit" data-id="${fid}" data-key="${key}" data-v="${esc(v)}" data-k="hb-${fid}-${key}-${esc(v)}"`;
      const list = fid === 'family.tobacco' ? V.tobacco : V.alcohol;
      return chipGroup(fid === 'family.tobacco' ? H.tobacco : H.alcohol, list.map((x) => [x, x]), h.use, pick('use'))
        + (fid === 'family.tobacco' && h.use === 'Used to' ? chipGroup(H.quit, V.quit.map((x) => [x, x]), h.quit, pick('quit'), true) : '');
    };
    const rows = sectionFieldIds('family').concat(Object.keys(st.fields).filter((fid) => fid.startsWith('family.') && st.fields[fid].hidden && st.fields[fid].value == null && expanded(fid)))
      .filter((v, i, a) => a.indexOf(v) === i).map((fid) => {
        const f = st.fields[fid];
        const body = expanded(fid) ? (fid === 'family.tobacco' || fid === 'family.alcohol' ? habit(fid) : multi(fid)) : '';
        return `<div class="medrow famrow ${focus.has(fid) ? 'infocus' : ''}" data-fid="${fid}">${head(fid, f)}${body}${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}${provHTML(f)}</div>`;
      }).join('');
    return `<div class="medlist">${rows}</div>`;
  }

  function currentHTML(step) {
    const st = E.state;
    const sec = E.SEC[step.section];
    const manual = st.mode === 'manual';
    let inner = '';
    if (['meds', 'history', 'family', 'allergies'].includes(sec.id)) {
      inner = sec.id === 'meds' ? medsHTML(step) : sec.id === 'history' ? historyHTML(step) : sec.id === 'allergies' ? historyHTML(step, { only: 'allergy' }) : familyHTML(step);
      if (manual) inner += `<div style="margin:20px 0 0 46px"><div class="mnav"><button class="btn quiet" data-act="back" data-k="mback" ${E.canBack() ? '' : 'disabled'}>${I('back')}${esc(C.back)}</button><button class="btn primary" data-act="manualNext" data-k="mnext">Save and continue</button></div></div>`;
    } else if (sec.id === 'consents' && manual) {
      inner = `<div class="mdocs">${docsHTML(E.STEP['consents.agree'])}</div>
        ${F.AD.ask(E.H) ? `<div class="mad" data-fid="consents.directive"><h3 class="adh">${esc(E.STEP['consents.directive'].eyebrow)}</h3>
          <p class="adlead">${esc(F.AD.lead)}</p><p class="adq" id="ad-q">${esc(F.AD.question)}</p>${adHTML(true)}</div>`
          : st.fields['consents.directive'].value != null ? `<div class="fields manual">${fieldHTML('consents.directive')}</div>` : ''}
        <div class="mad mbh" data-fid="consents.behavioral"><h3 class="adh">${esc(E.STEP['consents.behavioral'].eyebrow)}</h3>
          <p class="adlead">${esc(F.BH.lead)}</p><p class="adq" id="bh-q">${esc(F.BH.question)}</p>${bhHTML(true)}</div>
        <div style="margin:20px 0 0 46px"><div class="mnav"><button class="btn quiet" data-act="back" data-k="mback" ${E.canBack() ? '' : 'disabled'}>${I('back')}${esc(C.back)}</button><button class="btn primary" data-act="manualNext" data-k="mnext">Save and continue</button></div></div>`;
    } else if (sec.id === 'welcome') {
      inner = welcomeHTML();
    } else if (sec.id === 'review') {
      const R = C.review;
      const secs = E.SEC_ORDER.slice(1, -1);
      const nflags = E.flagged().length;
      inner = `<div class="share"><h2 class="wh">${esc(R.sentTitle)}</h2><p>${esc(R.sentText(secs.length, nflags))}</p></div>
        <div class="reviewlist">${secs.map(sectionRow).join('')}</div>
        <div class="share temp"><h2 class="wh">${esc(R.tempTitle)} <span class="badge">${esc(R.tempTag)}</span></h2>
          <ul>${R.tempItems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <p>${esc(R.tempText)}</p><p class="protonote">${esc(R.proto)}</p></div>`;
      if (manual) inner += `<div style="margin:20px 0 0 46px"><div class="mnav"><button class="btn quiet" data-act="back" data-k="mback" ${E.canBack() ? '' : 'disabled'}>${I('back')}${esc(C.back)}</button><button class="btn primary" data-act="answer" data-i="0" data-k="msubmit">${esc(val(step.answers[0].label))}</button></div></div>`;
    } else {
      const ids = sectionFieldIds(sec.id);
      const sub = st.ui.sub;
      let focus = step.focus || [];
      if (sub && sub.type === 'edit') focus = [sub.fid];
      if (manual) focus = [];
      const inFocus = ids.filter((id) => focus.includes(id));
      const firstFocus = ids.findIndex((id) => focus.includes(id));
      const before = firstFocus < 0 ? ids : ids.slice(0, firstFocus).filter((id) => !focus.includes(id));
      const after = firstFocus < 0 ? [] : ids.slice(firstFocus).filter((id) => !focus.includes(id));
      inner = `<div class="fields ${manual ? 'manual' : ''}">
        ${before.map((id) => fieldHTML(id)).join('')}
        ${inFocus.length ? `<div class="focusbox" aria-label="The assistant is asking about these">${inFocus.map((id) => fieldHTML(id)).join('')}</div>` : ''}
        ${after.map((id) => fieldHTML(id)).join('')}
      </div>`;
      if (step.consent && !manual) inner += `<div class="consent"><div class="card"><div class="ct">${esc(step.eyebrow)}${step.consent.count ? `, ${esc(step.consent.count)}` : ''}</div><p>${esc(step.consent.text)}</p></div></div>`;
      if (step.note && !manual) inner += `<p class="formnote">${esc(step.note)}</p>`;
      if (manual) inner += `<div style="margin:20px 0 0 46px"><div class="mnav"><button class="btn quiet" data-act="back" data-k="mback" ${E.canBack() ? '' : 'disabled'}>${I('back')}${esc(C.back)}</button><button class="btn primary" data-act="manualNext" data-k="mnext">Save and continue</button></div></div>`;
    }
    const caption = (!manual && step.caption) || sec.caption || '';
    return `<section class="current" aria-labelledby="sec-title">
      <div class="head"><span class="dot now">${sec.n}</span><h1 id="sec-title">${esc(sec.title)}</h1></div>
      ${caption ? `<p class="cap">${esc(caption)}</p>` : ''}
      ${inner}
    </section>`;
  }

  function doneScreenHTML() {
    const flags = E.flagged();
    const items = flags.map((x) => `<div class="nitem"><div class="k">${x.to === 'nurse' ? 'Your nurse will go over' : 'The front desk will check'}</div>
      <div class="t"><span>${esc(x.title)}</span>${pill(x.to)}</div>${x.note ? `<div class="n">${esc(x.note)}</div>` : ''}</div>`).join('');
    // in the assistant chat the message above already says this, so only the form shows the heading
    const head = E.state.mode === 'manual' ? `<h1>Demo check-in complete.</h1>
      <p class="meta">No information has been sent to ${esc(S.clinic.short)}.</p>` : '';
    return `<div class="donebig">
      ${head}
      ${items}
      <div class="tempdone"><h2>${esc(C.doneTemp.title)}</h2><p>${I('check')}<span>${esc(C.doneTemp.now)}</span></p><p class="muted">${esc(C.doneTemp.proposed)} <span class="badge">Proposed</span></p></div>
      <div class="handoff">
        <h2>${esc(F.HANDOFF.title)} <span class="badge">${esc(C.proposedBadge)}</span></h2>
        <table><tbody>${F.HANDOFF.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table>
        <p>${esc(F.HANDOFF.note)}</p>
      </div>
    </div>`;
  }

  function formHTML() {
    const st = E.state;
    const step = E.cur();
    const final = step.final;
    return `<main class="form" aria-label="Check-in form">
      ${progressHTML()}
      <div class="scroll" data-scroll="form">
        ${final ? doneScreenHTML() : `<div class="sections">${treeBefore(step.section)}${currentHTML(step)}${treeAfter(step.section)}</div>`}
      </div>
    </main>`;
  }

  /* ── Right: the assistant ──────────────────────────────── */
  function noticeHTML() {
    const st = E.state;
    let out = '';
    if (st.ui.notice) {
      out += `<div class="notice staff" role="status">${I('staff')}<div>${esc(st.ui.notice.text)}
        <div class="act"><button class="linkbtn" data-act="dismiss" data-k="dismiss">OK</button></div></div></div>`;
    }
    const e = st.ui.error;
    if (e) {
      const c = C.errors[e.kind] || C.errors.voiceFailed;
      let action = '';
      if (e.kind === 'submit') action = `<button class="linkbtn" data-act="retrySubmit" data-k="retry">${esc(c.action)}</button><button class="linkbtn" data-act="askStaff">Ask staff for help</button>`;
      else if (e.kind === 'noSpeech' || e.kind === 'voiceFailed') action = `<button class="linkbtn" data-act="speak" data-k="retry">${esc(c.action)}</button><button class="linkbtn" data-act="openComposer">${esc(C.type)}</button>`;
      else if (['voiceUnsupported', 'micDenied', 'noMic', 'voiceNetwork', 'notUnderstood', 'empty'].includes(e.kind)) action = `<button class="linkbtn" data-act="openComposer" data-k="err-type">${esc(C.type)}</button>`;
      else if (e.kind === 'incomplete') action = e.missing.slice(0, 3).map((id) => `<button class="linkbtn" data-act="jump" data-id="${id}">${esc(C.goToSection(E.SEC[id].title))}</button>`).join('');
      else if (e.kind === 'camera') action = `<button class="linkbtn" data-act="answerById" data-id="1" data-k="err-file">Use the insurance on file</button>`;
      out += `<div class="notice error" role="alert">${I('alert')}<div><b>${esc(c.title)}</b>${e.quote ? `<span class="lead quote">${esc(C.youSaid(e.quote))}</span><br>` : ''}${esc(c.text)}
        ${action ? `<div class="act">${action}</div>` : ''}</div></div>`;
    }
    return out;
  }

  function leadHTML(step) {
    const st = E.state;
    const lines = [];
    if (st.leadOutcome) lines.push(`<p class="lead ok">${I('check')}<span>${esc(st.leadOutcome)}</span></p>`);
    if (st.leadQuote) lines.push(`<p class="lead quote">${esc(st.leadQuote)}</p>`);
    if (st.leadExtra) lines.push(`<p class="lead">${esc(st.leadExtra)}</p>`);
    for (const l of val(step.lead) || []) lines.push(`<p class="lead">${esc(l)}</p>`);
    return lines.length ? `<div class="leads">${lines.join('')}</div><div class="divider"></div>` : '';
  }

  function answersHTML(list, actName, choices, skip, extraLink) {
    const main = list.filter((a) => a.style !== 'link' && !a.hidden && !(skip && skip(a)));
    const links = list.filter((a) => a.style === 'link' && !a.hidden && !(skip && skip(a)));
    const idx = (a) => list.indexOf(a);
    if (choices) return `<div class="answers"><div class="choices">${main.map((a) => `<button class="choice" data-act="${actName}" data-i="${idx(a)}" data-k="ans-${idx(a)}"><span class="ct">${esc(val(a.label))}</span><span class="cd">${esc(a.desc || '')}</span></button>`).join('')}</div>
      ${links.length ? `<div class="links">${links.map((a) => `<button class="linkbtn" data-act="${actName}" data-i="${idx(a)}" data-k="ans-${idx(a)}">${esc(val(a.label))}</button>`).join('')}</div>` : ''}</div>`;
    return `<div class="answers">
      ${main.map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="${actName}" data-i="${idx(a)}" data-k="ans-${idx(a)}">${esc(val(a.label))}</button>`).join('')}
      ${links.length || extraLink ? `<div class="links">${links.map((a) => `<button class="linkbtn" data-act="${actName}" data-i="${idx(a)}" data-k="ans-${idx(a)}">${esc(val(a.label))}</button>`).join('')}${extraLink || ''}</div>` : ''}
    </div>`;
  }

  function questionBlock(eyebrow, question, hint, extra) {
    const st = E.state;
    const reading = st.settings.readAloud === 'on'
      ? `<button class="linkbtn" data-act="readAgain" data-k="read" style="margin-left:auto">${I('speaker')} Read again</button>` : '';
    return `${reading ? `<div class="readrow">${reading}</div>` : ''}
      <h2 class="question" id="q" tabindex="-1">${esc(question)}</h2>
      ${hint ? `<p class="hint">${esc(hint)}</p>` : ''}${extra || ''}`;
  }

  /* ── Full-screen views ─────────────────────────────────
   * choose: assistant or form · chat: the assistant · manual: the form */
  /* Riverbend Family Medicine mark (12/17): a river bending through a circle; navy above, blue below.
   * Clinic branding only; the patient has no avatar. Colours come from the design tokens. */
  let rbN = 0;
  function logoMark() {
    const id = 'rbclip' + (++rbN);
    return `<svg class="rbmark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><clipPath id="${id}"><circle cx="16" cy="16" r="16"/></clipPath>
      <g clip-path="url(#${id})"><rect class="rb-sky" width="32" height="32"/><path class="rb-land" d="M0 25C8 25 10 15.8 16.5 15.8C23 15.8 25 19.8 32 15.6V32H0Z"/>
      <path class="rb-river" d="M0 20C7 20 9 12.5 16 12.5C23 12.5 25 17.5 32 14L32 15.6C25 19.8 23 15.8 16.5 15.8C10 15.8 8 25 0 25Z"/></g></svg>`;
  }

  function topbarHTML(view) {
    const step = E.cur();
    const h = E.H.helper();
    const switcher = view === 'chat' && !step.final ? `<button class="linkbtn" data-act="manualOn" data-k="manual">${esc(C.card.useForm)}</button>`
      : view === 'manual' && !step.final ? `<button class="linkbtn" data-act="assistantOn" data-k="on">${esc(C.card.useAssistant)}</button>` : '';
    return `<header class="topbar">
      <div class="clinic">${logoMark()}<div><b>${esc(S.clinic.name)}</b><span>${esc(`${S.visit.type} on ${S.visit.day} at ${S.visit.time}`)}</span></div></div>
      <div class="tspace"></div>
      <div class="tright">
        ${h && view === 'chat' ? `<span class="helping">${esc(C.chat.helping(h))}</span>` : ''}
        ${switcher}
        ${E.state.ui.intro ? '' : `<button class="linkbtn${Date.now() < scnPingUntil ? ' scnping' : ''}" data-act="scenario" data-k="scenario" aria-haspopup="dialog">${esc(S.role.link)}</button>`}
        <button class="linkbtn" data-act="askStaff" data-k="help">Ask staff for help</button>
        <span class="em">Emergency? Call 911</span>
        ${fabHTML()}
      </div>
    </header>`;
  }
  function phasesHTML(step) {
    const P = F.PHASES;
    const now = P.findIndex((p) => p.id === step.phase);
    const final = step.final;
    return `<ol class="phases" aria-label="Progress">${P.map((p, i) => {
      const cls = final || i < now ? 'done' : i === now ? 'now' : '';
      return `<li class="${cls}" ${i === now && !final ? 'aria-current="step"' : ''}><span class="phd">${cls === 'done' ? I('check') : i + 1}</span><span class="pl">${esc(p.label)}</span></li>`;
    }).join('')}</ol>`;
  }

  /* Choose: two equal options, nothing preselected (D9, D11). Layer 1 of the disclosure is on the cards. */
  /* The patient scenario card: appointment + what changed. Used on the intro page and when reopened. */
  /* The patient scenario brief (12/17). On the intro page it is the tinted sheet on the right, and
   * the name lives in the heading beside it; reopened from the top bar, it carries the name itself. */
  function scenarioIdHTML(tag) {
    const R = S.role;
    return `<div class="scnid">${tag === 'h1' ? `<p class="rblock">${logoMark()}<span>${esc(S.clinic.name)}</span></p>` : ''}
      <div><${tag} class="scnname" ${tag === 'h1' ? 'id="intro-title" tabindex="-1"' : ''}>${esc(tag === 'h1' ? R.title : S.patient.first + ' ' + S.patient.last)}</${tag}>
      <p class="scnborn">${esc(R.born(S.record.personal.dob.value))}</p></div></div>`;
  }
  function scenarioCardHTML(withId) {
    const R = S.role;
    return `<section class="scnbrief" aria-label="${esc(R.dialogTitle)}">
      ${withId ? scenarioIdHTML('p') : ''}
      <div class="scnvisit">
        <p class="scnappt">${esc(R.appt)}</p>
        <p class="scnmeta">${I('clock')}<span>${esc(S.visit.day + ' at ' + S.visit.time)}</span></p>
        ${withId ? `<p class="scnmeta">${I('pin')}<span>${esc(S.clinic.name)}</span></p>` : ''}
      </div>
      <h3 class="scnh">${esc(R.changedLabel)}</h3>
      <ul class="scnlist">${R.changes.map(([ic, t], i) => `<li style="--i:${i}"><span class="scnic" aria-hidden="true">${I(ic)}</span><span>${esc(t)}</span></li>`).join('')}</ul>
    </section>`;
  }

  /* Continue: the brief folds into the Patient scenario link in the top bar, so people see where it went.
   * With reduced motion (setting or system) there is no movement; the link is just highlighted. */
  let scnPingUntil = 0;
  function startFromIntro() {
    const sheet = document.querySelector('.introv .scnbrief');
    const from = sheet && sheet.getBoundingClientRect();
    E.start();
    const link = document.querySelector('[data-k="scenario"]');
    if (!link) return;
    // The highlight is kept through re-renders (topbarHTML reads scnPingUntil), then cleared
    const ping = () => { scnPingUntil = Date.now() + 1800; const l = document.querySelector('[data-k="scenario"]'); if (l) l.classList.add('scnping');
      setTimeout(() => { const n = document.querySelector('[data-k="scenario"]'); if (n) n.classList.remove('scnping'); }, 1850); };
    const still = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !from || !from.width || !link.animate) { ping(); return; }
    const to = link.getBoundingClientRect();
    const g = document.createElement('div');
    g.className = 'scnghost';
    g.setAttribute('aria-hidden', 'true');
    Object.assign(g.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
    document.body.appendChild(g);
    const dx = to.left - from.left, dy = to.top - from.top, sx = to.width / from.width, sy = to.height / from.height;
    const a = g.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.75 }, { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0 }],
      { duration: 720, easing: 'cubic-bezier(.45, 0, .2, 1)' });
    a.onfinish = () => { g.remove(); ping(); };
  }

  /* Intro (12/17): who you are in this demo, before the check-in options. Full page.
   * The three changes come in one after another, once, the first time the page shows. */
  let introRevealed = false;
  function introHTML() {
    const R = S.role;
    const reveal = !introRevealed;
    introRevealed = true;
    return `<div class="choosev introv">
      ${topbarHTML('choose')}
      <div class="scroll" data-scroll="intro"><div class="cwrap">
        <div class="ingrid ${reveal ? 'reveal' : ''}">
          <div class="inhead">
            <p class="proto"><span class="tag">Demo</span><span>${esc(R.fine)}</span></p>
            ${scenarioIdHTML('h1')}
            <p class="clead">${esc(R.lead)}</p>
            <p class="inhowtxt">${esc(R.how)}</p>
          </div>
          <div class="incard">${scenarioCardHTML(false)}</div>
          <div class="inact">
            <button class="btn primary" data-act="start" data-k="start">${esc(R.cta)}${I('chev')}</button>
            <p class="inany">${I('info')}<span>${esc(R.anytime)}</span></p>
          </div>
        </div>
      </div></div>
    </div>`;
  }

  function chooseHTML() {
    const W = F.WELCOME;
    const CH = F.CHOOSE;
    /* The whole card is the button. Both cards share one structure, size and button weight;
     * each uses its own identity colour for the icon tile, the bold line and the button. */
    const card = (k, i, icon) => `<button class="mode ${k}" data-act="answer" data-i="${i}" data-k="ans-${i}">
        <span class="mtop"><span class="mico" aria-hidden="true">${I(icon)}</span>${CH[k].tag ? `<span class="mtag">${esc(CH[k].tag)}</span>` : ''}</span>
        <span class="mt">${esc(CH[k].title)}</span>
        <span class="mlead">${esc(CH[k].lead)}</span>
        <span class="mdesc">${esc(CH[k].desc)}</span>
        <span class="mb">${esc(CH[k].button)}${I('chev')}</span></button>`;
    return `<div class="choosev">
      ${topbarHTML('choose')}
      <div class="scroll" data-scroll="choose"><div class="cwrap">
        <p class="proto"><span class="tag">${esc(W.prototype.tag)}</span><span>${esc(W.prototype.text)}</span></p>
        <h1 class="ctitle" id="q" tabindex="-1">${esc(CH.title)}</h1>
        <p class="clead">${esc(CH.lead)}</p>
        ${noticeHTML()}
        <div class="modes" role="group" aria-labelledby="q">${card('assist', 0, 'spark')}${card('manual', 1, 'listcheck')}</div>
      </div></div>
    </div>`;
  }

  /* Manual: the whole form, full screen */
  function manualHTML() {
    const n = noticeHTML();
    return `<div class="manualv">${topbarHTML('manual')}${n ? `<div class="mnotice">${n}</div>` : ''}${formHTML()}</div>`;
  }

  /* Chat: the conversation. The newest assistant message holds the record card. */
  function chatParts(step) {
    const st = E.state;
    const sub = st.ui.sub;
    if (st.ui.review && !step.final) {
      return { top: questionBlock('Review', 'Choose a section to change.', 'When you’re ready, submit your check-in.'),
        bar: `<div class="answers"><button class="btn primary" data-act="answer" data-i="0" data-k="ans-0">${esc(val(step.answers[0].label))}</button></div>` };
    }
    if (st.ui.camera) {
      return { top: questionBlock(C.camera.eyebrow, C.camera.question, null, `
        <div class="camera" aria-label="${esc(C.camera.sim)}"><div class="frame"><div class="icard" aria-hidden="true">
          <b>Northwind Health</b><span>Choice PPO</span><span>Member ID NWH 4482 1937 06</span><span class="blur">Group NW-20418</span></div></div>
          <div class="cap">${esc(C.camera.sim)}</div></div>`),
        bar: `<div class="answers"><button class="btn primary" data-act="capture" data-k="cap">${I('camera')}${esc(C.camera.take)}</button>
          <div class="links"><button class="linkbtn" data-act="cancelCamera">${esc(C.camera.cancel)}</button></div></div>` };
    }
    if (sub && sub.type === 'chooser') {
      return { top: questionBlock(C.update.eyebrow, C.update.question, C.update.hint),
        bar: `<div class="answers"><div class="links"><button class="linkbtn" data-act="cancelChooser" data-k="ch-cancel">${esc(C.update.cancel)}</button></div></div>` };
    }
    if (sub && sub.type === 'edit') {
      const f = st.fields[sub.fid];
      return { top: questionBlock(f.label, sub.prefix ? val(step.question) : (C.pick.question[sub.fid] || C.update.editQuestion(f.label)), C.pick.hint[sub.fid] || C.update.editHint),
        bar: `<div class="answers"><button class="btn primary" data-act="saveEdit" data-k="save">${esc(C.update.save)}</button>
          <div class="links"><button class="linkbtn" data-act="cancelEdit" data-k="cancel">${esc(C.update.cancelEdit)}</button>${f.record != null ? `<button class="linkbtn" data-act="flagWrong" data-id="${sub.fid}" data-k="wrong">${esc(C.card.wrong)}</button>` : ''}</div></div>` };
    }
    if (sub && sub.type === 'more') {
      return { top: questionBlock(E.SEC[step.section].title, C.update.anythingElse(E.SEC[step.section].title), null),
        bar: `<div class="answers"><button class="btn primary" data-act="moreDone" data-k="more-done">${esc(C.update.noMore)}</button>
          <button class="btn" data-act="moreAnother" data-k="more-another">${esc(C.update.another)}</button></div>` };
    }
    const crop = step.cardCrop ? `<div class="crop"><div class="k">${esc(step.cardCrop)}</div><div class="v" aria-label="Unreadable on the photo">NW-20418</div>
      <div class="k" style="margin-top:6px">From your ${esc(S.visit.lastVisit)} visit</div><div class="v2">${esc(S.record.insurance.group.value)}</div></div>` : '';
    const consent = step.consent ? `<div class="consent"><div class="card"><p>${esc(step.consent.text)}</p></div></div>` : '';
    const note = st.ui.promptNote;
    // Once something was reported on this question, the buttons change to fit (E.ansFor)
    const all = (step.answers || []).map((a, i) => E.ansFor(step, i));
    const staffLink = E.reportedHere() && note ? `<button class="linkbtn" data-act="reportStaff" data-k="rep-staff">${esc(C.reported.staff)}</button>` : '';
    if (step.bh && !note) {
      const f = st.fields['consents.behavioral'];
      const decided = !st.ui.bh && ['Agreed', 'Declined'].includes(f.value);
      const btn = (i, cls) => `<button class="btn ${cls}" data-act="answer" data-i="${i}" data-k="ans-${i}">${esc(val(all[i].label))}</button>`;
      const bar = st.ui.bh ? '' : decided ? `<div class="answers">${btn(5, 'primary')}</div>`
        : `<div class="answers equal" role="group" aria-labelledby="q">${btn(0, 'eq')}${btn(1, 'eq')}<div class="links"><button class="linkbtn" data-act="answer" data-i="2" data-k="ans-2">${esc(val(all[2].label))}</button></div></div>`;
      return { top: questionBlock(step.eyebrow, val(step.question), null, bhHTML(false)), bar: st.ui.voice === 'processing' ? '' : bar };
    }
    if (step.ad && !note) {
      const f = st.fields['consents.directive'];
      const stage = st.ui.ad ? st.ui.ad.stage : f.adReq ? 'saved' : null;
      const btn = (i, cls) => `<button class="btn ${cls}" data-act="answer" data-i="${i}" data-k="ans-${i}">${esc(val(all[i].label))}</button>`;
      const bar = stage === 'saved' ? `<div class="answers">${btn(3, 'primary')}</div>`
        : stage === 'ask' ? ''
        : `<div class="answers equal" role="group" aria-labelledby="q">${btn(0, 'eq')}${btn(1, 'eq')}${stage ? '' : `<div class="links"><button class="linkbtn" data-act="answer" data-i="2" data-k="ans-2">${esc(val(all[2].label))}</button></div>`}</div>`;
      return { top: questionBlock(step.eyebrow, val(step.question), null, adHTML(false)), bar: st.ui.voice === 'processing' ? '' : bar };
    }
    if (step.inline && !note) {
      const main = all.filter((a) => a.style !== 'link' && !a.hidden);
      const links = all.filter((a) => a.style === 'link');
      const btns = main.map((a) => { const i = all.indexOf(a); const on = !!(st.ui.adding && st.ui.adding.kind && (a.do || []).some((d) => d && d.pick === st.ui.adding.kind)); return `<button class="btn eq${on ? ' on' : ''}" aria-pressed="${on}" data-act="answer" data-i="${i}" data-k="ans-${i}">${esc(val(a.label))}</button>`; }).join('');
      const lk = links.length ? `<div class="links">${links.map((a) => `<button class="linkbtn" data-act="answer" data-i="${all.indexOf(a)}" data-k="ans-${all.indexOf(a)}">${esc(val(a.label))}</button>`).join('')}</div>` : '';
      return { top: questionBlock(step.eyebrow, val(step.question), val(step.hint), crop + consent),
        bar: st.ui.voice === 'processing' ? '' : `<div class="answers equal" role="group" aria-labelledby="q">${btns}${lk}</div>` };
    }
    return { top: questionBlock(step.eyebrow, note || val(step.question), note ? null : val(step.hint), crop + consent),
      // Once editing is open, "Something changed" has done its job
      bar: st.ui.voice === 'processing' ? '' : answersHTML(all, 'answer', false, (a) => a.intent === 'change' && ['meds.ask', 'history.confirm', 'allergies.check'].includes(step.id) && E.H.unlocked(), staffLink) };
  }

  /* Consents (12/16): each document is opened and answered on its own. A question gets an answer
   * when the document's summary covers it; otherwise it's saved for staff (before arriving) or
   * staff are asked to come (at the clinic). The same rows are used in the assistant and the form. */
  /* Advance directive (12/16): what it is and why the clinic asks, before the answer. "I'd like
   * information" opens an explanation with two next steps; a saved request says what happens next.
   * Shared by the assistant and the form. */
  function adHTML(manual) {
    const st = E.state;
    const A = F.AD;
    const f = st.fields['consents.directive'];
    const where = st.settings.where === 'clinic' ? 'clinic' : 'home';
    const u = st.ui.ad;
    const stage = u ? u.stage : f.adReq ? 'saved' : null;
    const exp = `<div class="consent adexp"><div class="card"><p>${esc(A.what)}</p><p class="adwhy">${esc(A.why)}</p></div></div>`;
    const opts = manual ? `<div class="optpick adopts" id="ad-opts" role="group" aria-labelledby="ad-q">${C.pick.directive.map((o, k) => {
      const on = o === A.value ? !!stage : !stage && f.value === o;
      return `<button class="btn" data-act="adPick" data-id="${esc(o)}" data-k="adopt-${k}" aria-pressed="${on}">${on ? I('check') : ''}${esc(o)}</button>`;
    }).join('')}</div>` : '';
    const demo = where === 'clinic' ? ` <span class="muted">${esc(A.demo)}</span>` : '';
    const note = st.ui.adNote ? `<p class="docsnote" id="ad-note" tabindex="-1" role="alert">${I('alert')}<span>${esc(st.ui.adNote)}</span></p>` : '';
    const list = (xs, id) => `<ul class="adpts"${id ? ` id="${id}"` : ''}>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    let panel = '';
    if (stage === 'info') {
      panel = `<div class="adpanel" role="region" aria-labelledby="ad-h">
        <h3 id="ad-h" tabindex="-1">${esc(A.info.title)}</h3>${list(A.info.points)}
        <button class="treetoggle" data-act="toggleTree" data-id="adMore" aria-expanded="${!!st.ui.adMore}" aria-controls="ad-more" data-k="tg-adMore">${I(st.ui.adMore ? 'chevUp' : 'chevDown')}<span>${esc(A.info.more)}</span></button>
        ${st.ui.adMore ? list(A.info.morePoints, 'ad-more') : ''}
        <div class="dact"><button class="btn primary" data-act="adSave" data-k="ad-save">${esc(A.info.save)}</button>
          <button class="btn" data-act="adAskStart" data-k="ad-ask">${esc(A.info.ask)}</button></div>
        <p class="dnext">${esc(A.next[where])}${demo}</p>${note}</div>`;
    } else if (stage === 'ask') {
      panel = `<div class="adpanel" role="region" aria-labelledby="ad-qh">
        <p class="dqh" id="ad-qh">${esc(A.askQ)}</p><p class="qhint">${esc(A.askHint[manual ? 'form' : 'assistant'])}</p>
        <div class="tryex" role="group" aria-label="${esc(F.DOCQ.copy.common)}">${A.chips.map((c, i) => `<button class="chip" data-act="adSave" data-v="${esc(c)}" data-k="adchip-${i}">${esc(c)}</button>`).join('')}</div>
        <form class="inrow typed" data-form="adq"><label class="sr-only" for="ad-qin">${esc(A.askLabel)}</label>
          <input id="ad-qin" data-k="ad-qin" autocomplete="off" placeholder="${esc(A.askLabel)}" value="${esc(u.draft || '')}">
          <button type="submit" class="btn primary small" data-k="ad-qsend">${esc(A.askSave)}</button></form>
        <p class="dnext">${esc(A.askNext[where])}${demo}</p>
        <button class="linkbtn" data-act="adAskCancel" data-k="ad-cancel">${esc(A.cancel)}</button>${note}</div>`;
    } else if (stage === 'saved') {
      const r = f.adReq || {};
      const w = r.where || where;
      panel = `<div class="adpanel saved">
        <p class="dok" id="ad-done" tabindex="-1">${I('check')}<span><b>${esc(A.saved)}.</b> ${r.q ? esc(A.yourQ(r.q)) + ' ' : ''}${esc(A.savedNext[w + (r.q ? 'Q' : '')])}</span></p>
        <p class="muted">${esc(A.listed)}${w === 'clinic' ? ' ' + esc(A.demo) : ''}</p>
        <button class="linkbtn" data-act="adUndo" data-k="ad-undo">${esc(A.undo)}</button></div>`;
    }
    return exp + opts + panel + (stage ? '' : note);
  }

  /* Behavioral health sharing (12/16): optional and privacy-sensitive. A quick first question; "Yes, I do"
   * shows what would be shared, with whom and why, then a separate approve / decline of equal weight.
   * Shared by the assistant and the form. */
  function bhHTML(manual) {
    const st = E.state;
    const B = F.BH;
    const R = B.review;
    const f = st.fields['consents.behavioral'];
    const u = st.ui.bh;
    const decided = !u && ['Agreed', 'Declined'].includes(f.value);
    const exp = `<div class="consent adexp bhexp"><div class="card"><p class="bhtag">${I('lock')}<span>${esc(B.tag)}</span></p>
      <p>${esc(B.what)}</p><p class="adwhy">${esc(B.why)}</p></div></div>`;
    const opts = manual ? `<div class="optpick adopts" id="bh-opts" role="group" aria-labelledby="bh-q">${[['yes', E.STEP['consents.behavioral'].answers[0].label, !!u || decided], ['no', E.STEP['consents.behavioral'].answers[1].label, !u && f.value === B.noValue]].map(([v, l, on]) =>
      `<button class="btn" data-act="bhGatePick" data-v="${v}" data-k="bhopt-${v}" aria-pressed="${on}">${on ? I('check') : ''}${esc(l)}</button>`).join('')}</div>` : '';
    const note = st.ui.bhNote ? `<p class="docsnote" id="bh-note" tabindex="-1" role="alert">${I('alert')}<span>${esc(st.ui.bhNote)}</span></p>` : '';
    let panel = '';
    if (u) {
      const named = u.name && !u.editing;
      const who = named ? `<span id="bh-who" tabindex="-1">${esc(u.name)}</span> <button class="linkbtn inl" data-act="bhEditName" data-k="bh-edit">${esc(R.nameChange)}<span class="sr-only"> ${esc(R.nameLabel)}</span></button>` : esc(R.whoDefault);
      const rows = R.rows.map(([k, v]) => `<div class="bhrow"><dt>${esc(k)}</dt><dd>${v ? esc(v) : who}</dd></div>`).join('');
      const nameForm = named ? '' : `<form class="bhname" data-form="bhname"><label class="typelabel" for="bh-name">${esc(R.nameLabel)}</label>
          <p class="qhint">${esc(R.nameHint[manual ? 'form' : 'assistant'])}</p>
          <div class="inrow typed"><input id="bh-name" data-k="bh-name" autocomplete="off" placeholder="${esc(R.namePh)}" value="${esc(u.draft || '')}">
          <button type="submit" class="btn small" data-k="bh-add">${esc(R.nameAdd)}</button></div></form>`;
      panel = `<div class="adpanel bhpanel" role="region" aria-labelledby="bh-h">
        <h3 id="bh-h" tabindex="-1">${esc(R.title)}</h3>
        <dl class="bhdl">${rows}</dl>${nameForm}
        <div class="dact"><button class="btn" data-act="bhDecide" data-v="yes" data-k="bh-yes">${esc(E.STEP['consents.behavioral'].answers[3].label)}</button>
          <button class="btn" data-act="bhDecide" data-v="no" data-k="bh-no">${esc(E.STEP['consents.behavioral'].answers[4].label)}</button></div>
        <p class="dnext">${esc(R.next)}</p>${note}</div>`;
    } else if (decided) {
      const yes = f.value === 'Agreed';
      panel = `<div class="adpanel saved">
        <p class="dok" id="bh-done" tabindex="-1">${I('check')}<span><b>${esc(yes ? B.approved(f.bhTo || B.whoShort) : B.declined)}</b> ${esc(yes ? B.approvedNext : B.declinedNext)}</span></p>
        <button class="linkbtn" data-act="bhUndo" data-k="bh-undo">${esc(B.undo)}</button></div>`;
    }
    return exp + opts + panel + (u ? '' : note);
  }

  function docsHTML(step) {
    const st = E.state;
    const D = F.DOCQ.copy;
    const manual = st.mode === 'manual';
    const u = st.ui.doc;
    const where = st.settings.where === 'clinic' ? 'clinic' : 'home';
    const W = D.staff[where];
    const docs = step.docs;
    const done = docs.filter((d) => st.fields[d.fid].value != null).length;
    const waiting = docs.filter((d) => st.fields[d.fid].docQ).length;
    const rows = docs.map((d) => {
      const f = st.fields[d.fid];
      const title = f.label;
      const open = u && u.id === d.doc;
      const state = f.value != null ? 'ok' : f.docQ ? 'wait' : 'todo';
      const tag = state === 'ok' ? `<span class="pill confirmed">${I('check')}${esc(d.ack ? D.read : D.agreed)}</span>`
        : state === 'wait' ? `<span class="pill desk">${esc(D.staff[f.docQ.where].pill)}</span>` : '';
      const sr = `<span class="sr-only">: ${esc(title)}</span>`;
      let body = '';
      if (!open) {
        body = `<p class="dsum">${esc(d.text)}</p>
          ${state === 'wait' ? `<p class="dwait">${esc(D.youAsked(f.docQ.q))} ${esc(D.staff[f.docQ.where].row)}</p>` : ''}
          ${state === 'ok' ? `<button class="linkbtn" data-act="undoDoc" data-id="${d.doc}" data-k="dundo-${d.doc}">${esc(D.undo)}${sr}</button>`
            : `<button class="btn ${state === 'wait' ? 'quiet' : ''} dopen" data-act="openDocRow" data-id="${d.doc}" data-k="dopen-${d.doc}">${esc(state === 'wait' ? D.reopen : D.open)}${sr}</button>`}`;
      } else if (u.stage === 'open') {
        body = `<div class="dfull">
            <p class="dsample">${esc(D.sample)}</p>
            <p class="dsumh">${esc(D.summary)}</p><p>${esc(d.text)}</p>
          </div>
          ${state === 'wait' ? `<p class="dwait">${esc(D.youAsked(f.docQ.q))} ${esc(D.staff[f.docQ.where].row)}</p>` : ''}
          <div class="dact"><button class="btn primary" data-act="agreeDoc" data-id="${d.doc}" data-k="dagree-${d.doc}">${esc(d.ack ? D.ack : D.agree)}${sr}</button>
            <button class="btn" data-act="askDocStart" data-id="${d.doc}" data-k="dask-${d.doc}">${esc(D.question)}${sr}</button></div>
          <button class="linkbtn dclose" data-act="closeDocRow" data-k="dclose-${d.doc}">${esc(D.close)}${sr}</button>`;
      } else if (u.stage === 'ask') {
        const QA = F.DOCQ[d.doc] || { chips: [] };
        body = `<div class="dask">
            <p class="dqh" id="dq-h" tabindex="-1">${esc(D.ask(title))}</p>
            <p class="qhint">${esc(D.askHint[manual ? 'form' : 'assistant'])}</p>
            <div class="tryex" role="group" aria-label="${esc(D.common)}">${QA.chips.map((c, i) => `<button class="chip" data-act="askDocChip" data-v="${esc(c)}" data-k="dchip-${i}">${esc(c)}</button>`).join('')}</div>
            <form class="inrow typed" data-form="docq"><label class="sr-only" for="doc-q">${esc(D.askLabel)}</label>
              <input id="doc-q" data-k="doc-q" autocomplete="off" placeholder="${esc(D.askLabel)}" value="${esc(u.draft || '')}">
              <button type="submit" class="btn primary small" data-k="dq-send">${esc(D.askSend)}</button></form>
            <button class="linkbtn" data-act="docBackToOpen" data-k="dq-cancel">${esc(D.cancel)}</button>
          </div>`;
      } else if (u.stage === 'thinking') {
        body = `<p class="dq">${esc(D.youAsked(u.q))}</p><p class="processing" role="status"><span class="spin"></span>${esc(D.thinking)}</p>`;
      } else if (u.stage === 'answer') {
        const by = u.by === 'live' ? D.by.live : u.by === 'form' ? D.by.form : D.by.sim;
        const ans = u.a ? `<div class="dans">${manual ? '' : aiWho()}<p>${esc(u.a)}</p><p class="vsrc">${esc(by)}</p>${u.liveDown ? `<p class="vsrc">${esc(D.by.liveDown)}</p>` : ''}</div>`
          : `<p class="dans none">${esc(manual ? D.formNoAnswer : D.noAnswer)}</p>`;
        const staffBtn = `<button class="btn ${u.a && !u.staff ? '' : 'primary'}" data-act="deferDoc" data-k="dstaff">${esc(W.btn)}</button>`;
        body = `<p class="dq" id="dq-asked" tabindex="-1">${esc(D.youAsked(u.q))}</p>${ans}
          <div class="dact">${u.a ? `<button class="btn ${u.staff ? '' : 'primary'}" data-act="docBackToOpen" data-k="dq-ok">${esc(D.answered)}</button>` : ''}${staffBtn}</div>
          <p class="dnext">${esc(W.next)}${where === 'clinic' ? ` <span class="muted">${esc(W.demo)}</span>` : ''}</p>
          <button class="linkbtn" data-act="docAnother" data-k="dq-again">${esc(D.another)}</button>`;
      } else if (u.stage === 'deferred') {
        body = `<p class="dok" id="dq-done" tabindex="-1">${I('check')}<span>${esc(W.pill)}. ${esc(W.next)}</span></p>
          ${where === 'clinic' ? `<p class="muted">${esc(W.demo)}</p>` : ''}
          <button class="btn primary" data-act="closeDocRow" data-k="dq-back">${esc(D.back)}</button>`;
      }
      return `<li class="docrow ${state} ${open ? 'open' : ''}" data-fid="${d.fid}"><div class="dt"><h3 id="dt-${d.doc}" tabindex="-1">${esc(title)}</h3>${tag}</div>${body}</li>`;
    });
    const note = st.ui.docsNote ? `<p class="docsnote" role="alert">${I('alert')}<span>${esc(st.ui.docsNote)}</span></p>` : '';
    return `<p class="docsprog" role="status">${esc(D.progress(done, docs.length, waiting))}</p><ul class="docs2">${rows.join('')}</ul>${note}`;
  }

  function recordCardHTML(step) {
    const st = E.state;
    const sub = st.ui.sub;
    if (st.ui.camera) return '';
    const locked = st.mode !== 'manual' && !E.H.unlocked() && ['meds.ask', 'history.confirm', 'allergies.check'].includes(step.id);
    const wrap = (inner, head) => `<div class="rcard ${locked ? 'locked' : ''}">${head ? `<div class="rhead">${head}</div>` : ''}${inner}</div>`;
    if (step.final) return wrap(doneScreenHTML());
    if (st.ui.review) return wrap(`<div class="reviewlist">${E.SEC_ORDER.slice(1, -1).map(sectionRow).join('')}</div>`);
    if (step.id === 'review.submit') return changesHTML();
    if (step.docs) return wrap(docsHTML(step));
    if (step.ad || step.bh) return '';   // the panel already shows what was recorded
    const head = `<span>${esc(C.card.fromVisit)}</span>`;
    if (['meds.ask', 'meds.listen', 'meds.confirm'].includes(step.id)) return wrap(medsHTML(step), head);
    if (step.id === 'history.confirm') return wrap(historyHTML(step), head);
    if (step.id === 'allergies.check') return wrap(historyHTML(step, { only: 'allergy' }), head);
    if (step.id === 'history.hospital') return wrap(historyHTML(step, { only: 'hospital' }));
    if (step.id === 'allergies.conflict') return wrap(historyHTML(step, { only: 'allergy' }), head);
    if (step.section === 'family') return wrap(familyHTML(step));
    const ids = (step.focus || []).filter((fid) => st.fields[fid] && (!st.fields[fid].hidden || st.fields[fid].value != null));
    const editing = sub && sub.type === 'edit';
    if (editing && !ids.includes(sub.fid)) ids.push(sub.fid);
    if (!ids.some((fid) => st.fields[fid].value != null) && !editing) return '';
    const choose = sub && sub.type === 'chooser';
    const groups = [];
    for (const fid of ids) { const sec = st.fields[fid].sec; let g = groups.find((x) => x.sec === sec); if (!g) groups.push(g = { sec, ids: [] }); g.ids.push(fid); }
    return wrap(groups.map((g) => `<div class="rgroup">${groups.length > 1 ? `<h3>${esc(E.SEC[g.sec].title)}</h3>` : ''}<div class="fields">${g.ids.map((fid) => fieldHTML(fid, { choose, noPencil: true })).join('')}</div></div>`).join(''),
      ids.some((fid) => st.fields[fid].record != null) ? head : '');
  }

  /* "What's changed since June" (review) */
  function changesHTML() {
    const st = E.state;
    const X = E.H.changes();
    const CH = C.chat;
    const secOf = (fid) => st.fields[fid] && st.fields[fid].sec;
    const line = (x, tag) => `<li><span class="ctag ${tag}">${esc(tag === 'up' ? CH.updated : tag === 'new' ? CH.added : CH.visit)}</span><span class="ctx">${esc(x.text)}${x.was ? ` <span class="was"><span class="sr-only">${esc(C.prov.was(''))}</span><s>${esc(x.was)}</s></span>` : ''}</span>
      <button class="linkbtn" data-act="jump" data-id="${secOf(x.fid)}" data-k="chg-${x.fid}">${esc(CH.change)}<span class="sr-only"> ${esc(x.text)}</span></button></li>`;
    const staff = X.staff.map((x) => `<li><span class="ctag staff">${esc(x.pending ? F.DOCQ.copy.notAgreed : CH.forStaff)}</span><span class="ctx">${esc(x.title)}${x.note ? ` <span class="was">${esc(x.note)}</span>` : ''}</span>${pill(x.to)}</li>`).join('');
    const h = E.H.helper();
    const R = C.review;
    const secs = E.SEC_ORDER.slice(1, -1);
    return `<div class="rcard changes">
      <h3>${esc(CH.changesTitle)}</h3>
      <ul class="clist">${X.updated.map((x) => line(x, 'up')).join('')}${X.added.map((x) => line(x, 'new')).join('')}${X.visit.map((x) => line(x, 'visit')).join('')}${staff}</ul>
      <p class="same">${I('check')}<span>${esc(CH.same)}</span></p>
      ${X.answered ? `<p class="muted">${esc(CH.answered(X.answered))}</p>` : ''}
      ${h ? `<p class="muted">${esc(CH.helpedBy(h))}</p>` : ''}
      <button class="treetoggle" data-act="toggleTree" data-id="shareOpen" aria-expanded="${!!st.ui.shareOpen}" data-k="tg-shareOpen">${I(st.ui.shareOpen ? 'chevUp' : 'chevDown')}<span>${esc(CH.receives)}</span></button>
      ${st.ui.shareOpen ? `<div class="share"><h2 class="wh">${esc(R.sentTitle)}</h2><p>${esc(R.sentText(secs.length, E.flagged().length))}</p></div>
        <div class="share temp"><h2 class="wh">${esc(R.tempTitle)} <span class="badge">${esc(R.tempTag)}</span></h2><ul>${R.tempItems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p>${esc(R.tempText)}</p><p class="protonote">${esc(R.proto)}</p></div>` : ''}
      <button class="treetoggle" data-act="toggleTree" data-id="showAll" aria-expanded="${!!st.ui.showAll}" data-k="tg-showAll">${I(st.ui.showAll ? 'chevUp' : 'chevDown')}<span>${esc(CH.seeAll)}</span></button>
      ${st.ui.showAll ? `<div class="reviewlist">${secs.map(sectionRow).join('')}</div>` : ''}
    </div>`;
  }

  function aiWho() { return `<div class="who ai"><span class="aispark" aria-hidden="true">${I('spark')}</span><span>${esc(C.chat.assistant)}</span><span class="aitag">(${esc(C.chat.ai)})</span></div>`; }

  /* What the last reply added (12/17): every item with its field state, grouped by section.
   * The title is the confirmation that it was recorded; the last line separates what the patient
   * reported today from the medical record, which staff update after review. */
  function receiptHTML(rows) {
    const R = C.receipt;
    const groups = [];
    for (const r of rows) {
      let g = groups.find((x) => x.sec === r.sec);
      if (!g) groups.push(g = { sec: r.sec, rows: [] });
      g.rows.push(r);
    }
    const secTitle = (id) => (C.list.titles[id] || (E.SEC[id] && E.SEC[id].title) || '');
    // Items the follow-up question below is already about don't need the "closer look" line too
    const open = rows.filter((r) => ['check', 'unreadable', 'conflict'].includes(r.status) && r.note !== R.asked).length;
    const row = (r) => `<li class="rcrow${r.label ? '' : ' bare'}">
        ${r.label ? `<span class="rck">${esc(r.label)}</span>` : ''}<div class="rcv"><span class="rcval">${esc(r.value)}</span>
          ${r.was ? `<span class="rcwas">${esc(R.was)}: ${esc(r.was)}</span>` : ''}${r.note ? `<span class="rcnote">${esc(r.note)}</span>` : ''}</div>
        ${pill(r.status)}</li>`;
    return `<section class="receipt" aria-label="${esc(R.title(rows.length))}">
      <p class="rch">${I('check')}<span>${esc(R.title(rows.length))}</span></p>
      ${groups.map((g) => `<div class="rcg"><p class="rcs">${esc(secTitle(g.sec))}</p><ul class="rcl">${g.rows.map(row).join('')}</ul></div>`).join('')}
      ${open ? `<p class="rcopen">${I('alert')}<span>${esc(R.check(open))}</span></p>` : ''}
      <p class="rcrec">${I('info')}<span>${esc(R.record)}</span></p>
    </section>`;
  }

  function currentMsgHTML(step, entry) {
    const parts = chatParts(step);
    const outcome = entry && entry.updates ? receiptHTML(entry.updates)
      : entry && entry.outcome ? `<p class="lead ok">${I('check')}<span>${esc(entry.outcome)}</span></p>` : '';
    const extra = entry && entry.extra ? `<p class="lead">${esc(entry.extra)}</p>` : '';
    const leads = (val(step.lead) || []).map((l) => `<p class="lead">${esc(l)}</p>`).join('');
    return { html: `<div class="msg ai current" id="cur-msg">${aiWho()}${outcome}${extra}${leads}${noticeHTML()}${parts.top}${recordCardHTML(step)}</div>`, bar: parts.bar };
  }

  function threadHTML(step) {
    const st = E.state;
    const list = st.chat;
    let last = -1;
    list.forEach((e, i) => { if (e.role === 'a') last = i; });
    let bar = '';
    const P = F.PHASES;
    let lastPh = null;
    const stage = (e) => {
      const ph = (E.STEP[e.id] || {}).phase;
      const n = P.findIndex((p) => p.id === ph);
      const show = ph && lastPh && ph !== lastPh && n >= 0;
      if (ph) lastPh = ph;
      return show ? `<div class="stage" role="separator"><span class="sn">${esc(C.chat.stageNext(n + 1, P.length))}</span><b>${esc(P[n].label)}</b></div>` : '';
    };
    const out = list.map((e, i) => {
      if (e.role === 'u') return `<div class="msg user"><div class="who">${esc(e.by ? C.chat.helperName(e.by) : C.chat.you)}</div><div class="bubble">${esc(e.text)}</div></div>`;
      const div = stage(e);
      if (i === last) { const c = currentMsgHTML(step, e); bar = c.bar; return div + c.html; }
      return div + `<div class="msg ai past">${aiWho()}${e.updates ? `<p class="lead ok">${I('check')}<span>${esc(C.receipt.title(e.updates.length))}</span></p>` : ''}${e.outcome ? `<p class="lead ok">${I('check')}<span>${esc(e.outcome)}</span></p>` : ''}${e.extra ? `<p class="lead">${esc(e.extra)}</p>` : ''}<p class="ptext">${esc(e.text)}</p></div>`;
    });
    if (last === -1) { const c = currentMsgHTML(step, null); bar = c.bar; out.push(c.html); }
    if (step.final && st.tempCleared) out.unshift(`<p class="cleared">${I('check')}<span>${esc(C.chat.cleared)}</span></p>`);
    return { html: out.join(''), bar };
  }

  /* The answer area. One place to answer: the step's buttons.
   * The text box appears only when the question needs your own words (step.freeText),
   * when you tap "Type instead", or to try again after a typed answer wasn't understood.
   * Speaking is always the round button in the corner (micDockHTML). */
  function showTyping(step) {
    const st = E.state;
    const sub = st.ui.sub;
    if (step.final || st.ui.camera || (sub && sub.type === 'edit')) return false;
    return !!(step.freeText || st.ui.composer || st.ui.draft);
  }
  function composerHTML(step, bar, inline) {
    const st = E.state;
    const sub = st.ui.sub;
    let samples = '';
    // A follow-up question has no example of its own (the sample answers the first question), so none shows
    const followUp = st.ui.replied && st.ui.promptNote;
    // Chips: only samples that fit what's been said so far (part and preset samples are never chips)
    const shown = (step.samples || []).map((sm, i) => [sm, i]).filter(([sm]) => !sm.part && !sm.preset && !(sm.when && !sm.when(E.H)));
    if (shown.length && !sub && !followUp && !st.ui.review && !st.ui.camera && !['processing', 'listening', 'heard', 'confirm'].includes(st.ui.voice)) {
      // Once they've answered in their own words, the sample folds into a link (it competed with the conversation)
      samples = st.ui.replied && !st.ui.samplesOpen
        ? `<div class="samples folded"><button class="linkbtn seeex" data-act="showSamples" data-k="see-ex">${esc(C.seeExample)}</button></div>`
        : `<div class="samples">${shown.map(([sm, i]) =>
        `<button class="sample" data-act="sample" data-i="${i}" data-k="sm-${i}"><span class="k">${esc(C.sampleLabel)}</span><span>“${esc(sm.text)}”</span></button>`).join('')}</div>`;
    }
    const closable = !step.freeText && st.ui.composer;
    const input = showTyping(step) ? `<form class="chatin" data-form="composer">
        <label class="sr-only" for="composer-input">${esc(C.chat.placeholder)}</label>
        <input id="composer-input" data-k="composer" autocomplete="off" placeholder="${esc(C.chat.placeholder)}" value="${esc(st.ui.draft || '')}">
        <button type="submit" class="btn sendbtn" data-k="send">${I('send')}<span>${esc(C.chat.send)}</span></button>
        ${closable ? `<button type="button" class="linkbtn closetype" data-act="closeComposer" data-k="closetype">${esc(C.chat.closeType)}</button>` : ''}
      </form>` : '';
    const typedReading = st.ui.voice === 'processing' && !window.__spoken ? `<p class="processing" role="status"><span class="spin"></span>${esc(C.processing)}</p>` : '';
    if (inline) return `<div class="cin inline">${typedReading}${samples}<div class="quick">${bar}</div>${input}</div>`;
    return `<div class="composer-wrap"><div class="cin">${typedReading}${samples}<div class="quick">${bar}</div>${input}</div>${micDockHTML(step)}</div>`;
  }

  /* Speak: always in the same corner, on every step of the assistant. "Type instead" sits under it. */
  function micDockHTML(step) {
    const st = E.state;
    if (step.final || st.ui.camera || st.settings.voiceInput !== 'on') return '';
    const canType = !showTyping(step) && !(st.ui.sub && st.ui.sub.type === 'edit');
    return `<div class="micdock">
      <button class="micbtn" data-act="speak" data-k="speak"><span class="c" aria-hidden="true">${I('mic')}</span><span class="ml">${esc(C.chat.speak)}</span></button>
      ${canType ? `<button class="linkbtn typebtn" data-act="openComposer" data-k="typeopen">${esc(C.chat.typeInstead)}</button>` : '<span class="typeslot" aria-hidden="true"></span>'}
    </div>`;
  }

  /* "You could say": example phrasings for what's being asked, inside the listening box */
  function sayHTML() {
    const st = E.state, SAY = F.SAY, u = st.ui, sub = u.sub;
    if (sub && sub.type === 'edit') {
      const f = st.fields[sub.fid];
      return f ? `<p class="vsay-hint">${esc(SAY.edit(f.label))}</p>` : '';
    }
    const list = u.doc && u.doc.stage === 'ask' ? SAY.docAsk
      : u.ad && u.ad.stage === 'ask' ? SAY.adAsk
      : u.bh && u.bh.stage === 'review' ? SAY.bhName
      : SAY[E.cur().id];
    const items = typeof list === 'function' ? list(E.H) : list;   // some follow what's already been said
    if (!items || !items.length) return '';
    // Shruthi's scenario doesn't say: say so, so no one thinks there's a right answer to find
    const open = !(u.doc || u.ad || u.bh) && F.SAY_OPEN.includes(E.cur().id);
    return `<div class="vsay"><p class="vsay-k">${esc(C.chat.sayLabel)}</p>
      ${open ? `<p class="vsay-open">${esc(C.chat.sayOpen(CHECKIN.scenario.patient.first))}</p>` : ''}
      <ul>${items.map((s) => `<li>“${esc(s)}”</li>`).join('')}</ul></div>`;
  }

  /* While listening: a sheet over the screen with the words as they're heard */
  function voiceOverlayHTML() {
    const st = E.state;
    const v = st.ui.voice;
    if (v === 'listening') window.__spoken = true;
    if (!v) window.__spoken = false;
    if (v === 'confirm') return heardHTML();
    if (v !== 'listening' && !(v === 'processing' && window.__spoken)) return '';
    const t = st.ui.transcript;
    const reading = v === 'processing';
    return `<div class="voverlay"><div class="vsheet" role="dialog" aria-modal="true" aria-labelledby="v-title">
      <div class="vtop" id="v-title">${reading ? '' : '<span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'}${esc(reading ? C.chat.voiceReading : C.chat.voiceTitle)}</div>
      <p class="vtx ${t ? '' : 'placeholder'}" aria-live="polite">${t ? `“${esc(t)}”` : esc(C.chat.voiceEmpty)}</p>
      ${reading ? '' : sayHTML()}
      ${reading ? '' : `<div class="vbtns"><button class="btn primary" data-act="voiceDone" data-k="vdone">${esc(C.chat.voiceDone)}</button>
        <button class="btn" data-act="voiceCancel" data-k="vcancel">${esc(C.chat.voiceCancel)}</button></div>`}
    </div></div>`;
  }

  /* After speaking: check before saving. Nothing is on the record until "That's right". */
  function heardHTML() {
    const h = E.state.ui.heard || { quote: '', lines: [] };
    const H = F.COPY.heard;
    const put = !h.unclear && h.lines.length ? `<p class="vlabel">${esc(H.willPut)}</p>
      <dl class="vput">${h.lines.map((l) => `<div><dt>${esc(l.label)}</dt><dd>${esc(l.value)}${l.was ? `<span class="was">${esc(H.was(l.was))}</span>` : ''}</dd></div>`).join('')}</dl>` : '';
    const typed = h.src === 'type';
    // Unclear: the words stay. Save them for staff, or pick the answer that was meant.
    const picks = h.unclear && h.picks && h.picks.length ? `<p class="vlabel">${esc(h.keep ? H.orPick : H.unclear)}</p>
      <div class="vpicks">${h.picks.map((p) => `<button class="btn" data-act="heardPick" data-i="${p.i}" data-k="hpick-${p.i}">${esc(p.label)}</button>`).join('')}</div>` : '';
    const unclearBody = (h.liveDown && h.by === 'live' ? `<p class="vnote">${esc(H.liveDown)}</p>` : '') +
      (h.keep ? `<p class="vnote">${esc(H.keepNote(h.to))}</p>` : (picks ? '' : `<p class="vnote">${esc(H.unclear)}</p>`));
    const again = typed
      ? `<button class="btn" data-act="heardRetype" data-k="hretype">${I('keyboard')}${esc(H.retype)}</button>`
      : `<button class="btn${h.unclear && !h.keep && !picks ? ' primary' : ''}" data-act="heardAgain" data-k="hagain">${I('mic')}${esc(H.again)}</button>`;
    const first = h.unclear
      ? (h.keep ? `<button class="btn primary" data-act="heardKeep" data-k="hkeep">${I('check')}${esc(H.keep)}</button>` : '')
      : `<button class="btn primary" data-act="heardYes" data-k="hyes">${I('check')}${esc(H.yes)}</button>`;
    const links = [typed ? '' : `<button class="linkbtn" data-act="heardType" data-k="htype">${esc(H.type)}</button>`,
      h.unclear && h.keep ? '' : `<button class="linkbtn" data-act="voiceCancel" data-k="vcancel">${esc(H.cancel)}</button>`].join('');
    return `<div class="voverlay"><div class="vsheet vconfirm" role="dialog" aria-modal="true" aria-labelledby="v-title" aria-describedby="v-said">
      <div class="vtop" id="v-title">${esc(h.unclear ? H.unclearTitle : H.title)}</div>
      <p class="vlabel">${esc(typed ? H.youWrote : H.iHeard)}</p>
      <p class="vtx heard" id="v-said">“${esc(h.quote)}”</p>
      ${E.liveOn() ? `<p class="vsrc">${esc(h.by === 'live' ? H.byLive : h.liveDown ? H.bySimFallback : H.bySim)}</p>` : ''}
      ${h.unclear ? unclearBody : put}
      ${picks}
      <div class="vact"><div class="vbtns">${first}${again}</div>
      ${links ? `<div class="vlinks">${links}</div>` : ''}
      ${h.unclear ? '' : `<p class="vfine">${esc(H.note)}</p>`}</div>
    </div></div>`;
  }

  /* Step list (12/16): the intake form's sections in order, centred, each with an icon.
   * Finished sections are grayed above (tap to change), the current one is open with its
   * question and answers together, later ones are grayed below. */
  const SEC_ICON = { welcome: 'chat', personal: 'user', contact: 'phone', insurance: 'card', reason: 'clipboard', symptoms: 'pulse',
    history: 'heart', allergies: 'allergy', meds: 'pill', family: 'staff', consents: 'sign', review: 'listcheck' };
  function stepListHTML(step) {
    const st = E.state;
    const L = C.list;
    const order = E.SEC_ORDER;
    const curSec = step.listSec || step.section;
    const total = order.length;
    const title = (id) => (L.titles[id] || E.SEC[id].title);
    const summary = (id) => {
      if (id === 'welcome') { const h = E.H.helper(); return h ? C.chat.helping(h) : L.selfAnswering; }
      const sec = E.SEC[id];
      const flags = E.flagged().filter((x) => x.sec === id).length;
      let s = ''; try { s = sec.summary ? sec.summary(E.H) : ''; } catch (e) { s = ''; }
      return [s, flags ? L.forStaff(flags) : ''].filter(Boolean).join(' · ');
    };
    const rows = order.map((id, i) => `<li class="sli">${rowHTML(id, i)}</li>`).join('');
    function rowHTML(id, i) {
      const n = i + 1;
      const ic = `<span class="sic">${I(SEC_ICON[id] || 'check')}</span>`;
      if (id === curSec) {
        const entry = [...st.chat].reverse().find((e) => e.role === 'a') || null;
        const c = currentMsgHTML(step, entry);
        const said = st.leadQuote ? `<p class="said">${esc(st.leadQuote)}</p>` : '';
        return `${transitionHTML()}<section class="scur" id="cur-sec" aria-labelledby="sec-h">
          <div class="shead"><span class="sdot now">${step.final ? I('check') : n}</span>${ic}<h2 id="sec-h">${esc(title(id))}</h2></div>
          ${said}${c.html}${composerHTML(step, c.bar, true)}
        </section>`;
      }
      if (st.done[id]) {
        const sum = summary(id);
        const body = `<span class="sdot done">${I('check')}</span>${ic}<span class="stx"><span class="st">${esc(title(id))}</span>${sum ? `<span class="ss">${esc(sum)}</span>` : ''}</span>`;
        // Getting started can't be reopened (it would restart the check-in); the rest can be changed
        if (id === 'welcome' || step.final) return `<div class="srow2 done">${body}</div>`;
        return `<button class="srow2 done" data-act="jump" data-id="${id}" data-k="sl-${id}">${body}<span class="chg">${esc(L.change)}<span class="sr-only"> ${esc(title(id))}</span></span></button>`;
      }
      return `<div class="srow2 upcoming"><span class="sdot">${n}</span>${ic}<span class="stx"><span class="st">${esc(title(id))}</span></span><span class="sr-only">${esc(L.notYet)}</span></div>`;
    }
    const cleared = step.final && st.tempCleared ? `<p class="cleared">${I('check')}<span>${esc(C.chat.cleared)}</span></p>` : '';
    return `${cleared}<ol class="slist" aria-label="${esc(L.label)}">${rows}</ol>`;
  }

  function chatHTML() {
    const step = E.cur();
    return `<div class="chatv listv">
      ${topbarHTML('chat')}
      <div class="subbar"><div class="sbin">${stepNavHTML()}${E.state.ui.intro ? '' : progressHTML(true)}${E.liveOn() ? `<span class="badge live" title="${esc(C.liveNote)}">${esc(C.liveBadge)}</span>` : `<span class="badge" title="${esc(C.simulatedNote)}">${esc(C.simulatedBadge)}</span>`}</div></div>
      <div class="scroll thread" data-scroll="thread"><div class="slwrap" aria-live="off">${stepListHTML(step)}</div></div>
      ${micDockHTML(step)}
      ${voiceOverlayHTML()}
    </div>`;
  }

  function stepNavHTML() {
    const st = E.state;
    if (E.cur().final || st.ui.intro) return '';
    const f = E.canForward();
    return `<nav class="stepnav" aria-label="Question history">
      <button class="navbtn" data-act="back" data-k="nav-back" ${E.canBack() ? '' : 'disabled'}>${I('back')}${esc(C.back)}</button>
      <button class="navbtn" data-act="forward" data-k="nav-fwd" ${f ? '' : 'disabled'} ${f ? '' : `title="${esc(C.forwardOff)}"`}>${esc(C.forward)}${I('chev')}</button>
    </nav>`;
  }

  /* ── Overlays ──────────────────────────────────────────── */
  function settingsHTML() {
    const st = E.state;
    if (!st.ui.settings) return '';
    const A = F.A11Y;
    const tab = A.tabs.find((t) => t.id === st.ui.settingsTab) || A.tabs[0];
    return `<div class="settings" role="dialog" aria-modal="false" aria-labelledby="set-title">
      <header><h2 id="set-title" tabindex="-1">${esc(A.title)}</h2><button class="btn small primary" data-act="closeSettings" data-k="set-done">${esc(A.done)}</button></header>
      <div class="body">
        <nav role="tablist" aria-label="Categories">${A.tabs.map((t) =>
          `<button role="tab" aria-selected="${t.id === tab.id}" data-act="settingsTab" data-id="${t.id}" data-k="tab-${t.id}">${esc(t.label)}</button>`).join('')}</nav>
        <div class="pane" role="tabpanel">${tab.settings.filter((s) => !s.pending && (!s.requires || (CHECKIN.config || {})[s.requires])).map((s) => `
          <div class="setting" role="group" aria-labelledby="sl-${s.key}">
            <div class="sl" id="sl-${s.key}">${esc(s.label)}</div>${s.desc ? `<div class="sd">${esc(s.desc)}</div>` : '<div class="sd"></div>'}
            <div class="setseg n${s.options.length}">${s.options.map(([v, l]) => { const on = st.settings[s.key] === v;
              return `<button aria-pressed="${on}" data-act="setSetting" data-id="${s.key}" data-v="${v}" data-k="set-${s.key}-${v}">${on ? I('check') : ''}<span>${esc(l)}</span></button>`; }).join('')}</div>
          </div>`).join('')}</div>
      </div>
      <footer><button class="linkbtn" data-act="resetSettings" data-k="set-reset">${esc(A.reset)}</button><span>${esc(A.footer)}</span></footer>
    </div>`;
  }

  function dialogsHTML() {
    const st = E.state;
    if (st.ui.scenario && !st.ui.intro) {
      const R = S.role;
      return `<div class="scrim"><div class="dialog scenario" role="dialog" aria-modal="true" aria-labelledby="scn-title">
        <h2 id="scn-title" tabindex="-1">${esc(R.dialogTitle)}</h2>
        ${scenarioCardHTML(true)}
        <p class="scnhow">${esc(R.how)}</p>
        <div class="btns"><button class="btn primary" data-act="scenarioClose" data-k="scn-close">${esc(R.close)}</button></div>
      </div></div>`;
    }
    if (st.ui.timeout) {
      const T = C.timeout;
      return `<div class="scrim"><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="to-title" aria-describedby="to-text">
        <h2 id="to-title" tabindex="-1">${I('clock')} ${esc(T.title)}</h2>
        <p id="to-text">${esc(T.text(st.ui.timeout.left))}</p>
        <div class="btns"><button class="btn primary" data-act="stillHere" data-k="still">${esc(T.stay)}</button>
        <button class="btn" data-act="restart" data-k="over">${esc(T.restart)}</button></div></div></div>`;
    }
    if (st.ui.modal) {
      if (st.ui.modal.doc === 'labels') {
        const L = F.LABELS;
        return `<div class="scrim"><div class="dialog keydlg" role="dialog" aria-modal="true" aria-labelledby="doc-title">
          <h2 id="doc-title" tabindex="-1">${esc(L.title)}</h2>
          ${L.groups.map((g) => `<h3>${esc(g.h)}</h3><dl>${g.rows.map(([k, t]) => `<div><dt>${k === 'record' ? `<span class="pill record">${esc(F.STATUS[k])}</span>` : pill(k)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`).join('')}
          <div class="btns"><button class="btn primary" data-act="closeModal" data-k="doc-close">Close</button></div></div></div>`;
      }
      if (INFO[st.ui.modal.doc]) return infoHTML(st.ui.modal.doc);
      const d = F.DOCS[st.ui.modal.doc];
      return `<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="doc-title">
        <h2 id="doc-title" tabindex="-1">${esc(d.title)}</h2><p>${esc(d.body)}</p>
        <div class="btns"><button class="btn primary" data-act="closeModal" data-k="doc-close">Close</button></div></div></div>`;
    }
    return '';
  }

  /* "How the assistant works" and "Privacy details" (12/18): centred pop-ups instead of
   * expanding the page. Title and X stay at the top, Close at the bottom; only the middle scrolls. */
  const chip = (t) => (t ? ` <span class="obchip proposed">${esc(t)}</span>` : '');
  const detailsList = (W) => W.details.map((d) => `<section class="infosec"><h3>${esc(d.h)}${chip(d.tag)}</h3><p>${esc(d.p)}</p>${d.link ? `<button class="linkbtn" data-act="openDoc" data-id="${d.link.doc}" data-k="agdoc-${d.link.doc}">${esc(d.link.label)}</button>` : ''}</section>`).join('');
  const INFO = {
    aiHow: (W) => ({
      title: W.onboard.howLabel,
      body: `<dl class="disclose infodl">${W.layer1.map(([k, v]) => `<div class="drow"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <section class="infosec infonote"><h3>${esc(W.example.title)}</h3><p>${esc(W.example.caption)}</p></section>`,
    }),
    aiPrivacy: (W) => ({
      title: W.detailsLabel,
      body: `<section class="infosec infolead"><h3>${esc(W.commitment.title)}${chip(W.commitment.tag)}</h3>
          <ul class="infonever">${W.commitment.points.map((x) => `<li>${I('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
          <p class="infomuted">${esc(W.commitment.note)}</p></section>
        <section class="infosec"><h3>${esc(W.dataKinds.title)}${chip(W.dataKinds.tag)}</h3>
          <div class="infokinds">${[W.dataKinds.kept, W.dataKinds.temp].map((k) => `<div><h4>${esc(k.h)}</h4><p>${esc(k.p)}</p></div>`).join('')}</div></section>
        ${detailsList(W)}`,
    }),
    // The form's welcome step already shows the commitment and the two kinds of data
    aiPrivacyMore: (W) => ({ title: W.detailsLabel, body: detailsList(W) }),
  };
  function infoHTML(doc) {
    const m = INFO[doc](F.WELCOME);
    return `<div class="scrim"><div class="dialog info" role="dialog" aria-modal="true" aria-labelledby="doc-title">
      <header class="infohead"><h2 id="doc-title" tabindex="-1">${esc(m.title)}</h2>
        <button class="infox" data-act="closeModal" data-k="doc-x" aria-label="Close ${esc(m.title)}">${I('x')}</button></header>
      <div class="infobody" id="info-body" data-scroll="info-${doc}" tabindex="0" role="region" aria-label="${esc(m.title)}">${m.body}</div>
      <footer class="infofoot"><button class="btn primary" data-act="closeModal" data-k="doc-close">Close</button></footer>
    </div></div>`;
  }

  /* Before you use the assistant (12/16, refined): a full page, read down then decide.
   * DOM/reading order: heading → the example (focal point) → three short rows → buttons → more.
   * On wide screens the example fills the right column; the left column ends with the decision.
   * "Proposed" protections and what this prototype actually does are labelled differently. */
  function onboardHTML() {
    const st = E.state;
    const W = F.WELCOME;
    const O = W.onboard;
    const ex = W.example;
    const P = O.data;
    // 12/18: these open a pop-up instead of expanding the page (chevron after the label = opens elsewhere)
    const tog = (doc, label) => `<button class="treetoggle obtog opens" data-act="openDoc" data-id="${doc}" aria-haspopup="dialog" data-k="info-${doc}"><span>${esc(label)}</span>${I('chev')}</button>`;
    const row = (cls, icon, r, extra = '') => `<section class="obrow ${cls}" aria-labelledby="ob-${cls}">
        <span class="obic" aria-hidden="true">${I(icon)}</span>
        <div><h2 class="obh" id="ob-${cls}">${esc(r.h)}${cls === 'data' ? ` <span class="obchip proposed">${esc(P.proposed)}</span>` : ''}</h2>
        <p>${r.lead ? `<strong>${esc(r.lead)}</strong> ` : ''}${esc(r.p)}</p>${extra}</div>
      </section>`;
    return `<div class="choosev onboardv">
      ${topbarHTML('choose')}
      <div class="scroll" data-scroll="onboard"><div class="obwrap">
        <div class="obgrid">
          <div class="obhead">
            <div class="obtop"><p class="obkick"><span class="obspark">${I('spark')}</span><span>${esc(O.kicker)}</span><span class="obai">${esc(O.ai)}</span></p>
            <button class="linkbtn obback" data-act="agreeBack" data-k="agree-back">${I('back')}<span>${esc(O.back)}</span></button></div>
            <h1 class="obtitle" id="agree-title" tabindex="-1">${O.title.map(esc).join('<br>')}</h1>
            <p class="oblead" id="agree-lead">${esc(O.lead)}</p>
          </div>
          <section class="obexample" aria-labelledby="ob-example">
            <div class="obexmain"><h2 class="obexh" id="ob-example">${esc(O.example.h)}</h2>
            <figure class="obex">
              <blockquote class="obsay"><span class="who">${esc(F.COPY.chat.you)}</span>“${esc(ex.quote)}”</blockquote>
              <figcaption class="obfills"><span class="ln" aria-hidden="true"></span><span class="obwho"><span class="obspark">${I('spark')}</span><span>${esc(O.example.fills)}</span></span><span class="ln arrow" aria-hidden="true"></span></figcaption>
              <div class="obsuggest"><p class="obconfirm">${esc(O.example.confirm)}</p><dl class="obfields">${ex.fields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
            </figure></div>
            <p class="obnot">${I('info')}<span>${esc(O.example.not)}</span></p>
          </section>
          <div class="obrows">
            ${row('uses', 'clipboard', O.uses)}
            ${row('control', 'pencil', O.control)}
            ${row('data', 'lock', P, `<p class="obproto"><span class="obchip actual">${esc(P.actual)}</span> ${esc(E.liveOn() ? P.actualLive : P.actualText)}</p>`)}
          </div>
          <div class="obact">
            <button class="btn primary" data-act="agreeYes" data-k="agree-yes">${esc(O.yes)}</button>
            <button class="btn" data-act="agreeForm" data-k="agree-form">${esc(O.form)}</button>
            <p class="obfine">${esc(O.fine)}</p>
          </div>
          <div class="obmore">
            <div class="obtogs">${tog('aiHow', O.howLabel)}${tog('aiPrivacy', W.detailsLabel)}</div>
          </div>
        </div>
      </div></div>
    </div>`;
  }

  function fabHTML() {
    const open = E.state.ui.settings;
    return `<button class="a11yfab" data-act="${open ? 'closeSettings' : 'openSettings'}" aria-expanded="${open}" data-k="fab">
      <span class="c">${I('person')}</span><span>${esc(F.A11Y.button)}</span></button>`;
  }

  /* ── Render ────────────────────────────────────────────── */
  function render(st, reason) {
    const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    // Headings that take focus (a document's title, a question) have an id, not data-k
    const activeId = !active && document.activeElement && document.activeElement !== document.body ? document.activeElement.id : '';
    const view = E.cur().id === 'welcome.start' && !st.submitted ? 'choose' : st.mode === 'manual' ? 'manual' : 'chat';
    const scrolls = {};
    root.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[el.dataset.scroll] = el.scrollTop; });

    root.innerHTML = `
      ${st.ui.offline ? `<div class="banner" role="status">${I('wifiOff')}<span>${esc(C.offline)}</span></div>` : ''}
      <div class="app view-${view}">${st.ui.intro ? introHTML() : view === 'choose' ? (st.ui.agree ? onboardHTML() : chooseHTML()) : view === 'manual' ? manualHTML() : chatHTML()}</div>
      ${settingsHTML()}${dialogsHTML()}`;

    const stepChanged = ['answer', 'start', 'restart', 'mode', 'saved'].includes(reason);
    root.querySelectorAll('[data-scroll]').forEach((el) => {
      if (scrolls[el.dataset.scroll] != null) el.scrollTop = scrolls[el.dataset.scroll];
    });
    // The conversation: show the newest assistant message from its top
    const th = root.querySelector('[data-scroll="thread"]');
    const grew = st.chat.length !== lastChatLen;
    lastChatLen = st.chat.length;
    if (th && (grew || stepChanged || reason === 'preset')) {
      const cm = th.querySelector('.sdone') || th.querySelector('#cur-sec') || th.querySelector('#cur-msg');
      if (cm && getComputedStyle(th).overflowY === 'visible') window.scrollTo(0, Math.max(0, cm.getBoundingClientRect().top + window.scrollY - 12));
      else if (cm) th.scrollTop = Math.max(0, cm.offsetTop - 12);
    }

    // Keep the current section in view after moving between steps
    if (stepChanged) {
      const fs = root.querySelector('[data-scroll="form"]');
      const cur = fs && (fs.querySelector('.sdone') || fs.querySelector('.focusbox') || fs.querySelector('section.current .head'));
      if (cur) {
        const top = cur.getBoundingClientRect().top - fs.getBoundingClientRect().top;
        const bottom = top + Math.min(cur.offsetHeight, fs.clientHeight - 40);
        if (top < 0 || bottom > fs.clientHeight) fs.scrollTop += top - 16;
      }
    }

    // Highlight fields that just changed
    for (const fid of st.flash) {
      const el = root.querySelector(`[data-fid="${fid}"]`);
      if (el) el.classList.add('glow');
    }
    st.flash.length = 0;

    // Focus
    const q = () => root.querySelector('#q');
    let target = null;
    if (st.ui.aboutFocus) { st.ui.aboutFocus = false; target = root.querySelector('#about-ai'); }
    else if (st.ui.bhFocus) { const id = st.ui.bhFocus; st.ui.bhFocus = null; target = id === 'q' ? q() : id === 'bh-opts' ? root.querySelector('#bh-opts button') : root.querySelector('#' + id); }
    else if (st.ui.adFocus) { const id = st.ui.adFocus; st.ui.adFocus = null; target = id === 'q' ? q() : id === 'ad-opts' ? root.querySelector('#ad-opts button') : root.querySelector('#' + id); }
    else if (st.ui.intro) target = root.querySelector('#intro-title');
    else if (st.ui.scenario && reason === 'modal') target = root.querySelector('#scn-title');
    else if (reason === 'scenarioClose') target = root.querySelector('[data-k="scenario"]');
    else if (st.ui.timeout) target = root.querySelector('[data-k="still"]');
    else if (st.ui.modal) {
      // re-renders while open (timer ticks) keep focus where it was inside the pop-up
      const dlg = root.querySelector('.scrim .dialog');
      const back = reason === 'modal' && st.ui.modalReturn && dlg && dlg.querySelector(`[data-k="${st.ui.modalReturn}"]`); // closed a pop-up opened from this one
      st.ui.modalReturn = null;
      const kept = reason !== 'modal' && dlg && ((active && dlg.querySelector(`[data-k="${active}"]`)) || (activeId && dlg.querySelector('#' + activeId)));
      target = back || kept || root.querySelector('#doc-title');
    }
    else if (reason === 'modal' && st.ui.modalReturn) {
      // back to the button that opened it, without moving the page
      target = root.querySelector(`[data-k="${st.ui.modalReturn}"]`); st.ui.modalReturn = null;
      if (target && !window.__noFocus) { target.focus({ preventScroll: true }); target = null; }
    }
    else if (st.ui.agree && (reason === 'agree' || reason === 'modal')) target = root.querySelector('#agree-title');
    else if (reason === 'agreeClose') target = root.querySelector('[data-k="ans-0"]');
    else if (reason === 'settingsPanel') target = st.ui.settings ? root.querySelector('#set-title') : root.querySelector('[data-k="fab"]');
    else if (reason === 'edit') target = root.querySelector('.optpick [aria-pressed="true"]') || root.querySelector('.optpick button') || root.querySelector('#edit-input') || q();
    else if (reason === 'editError') target = root.querySelector('#edit-input') || q();
    else if (reason === 'doc' && st.ui.doc) target = root.querySelector(`#dt-${st.ui.doc.id}`);
    else if (reason === 'docAsk') target = root.querySelector('#doc-q');
    else if (reason === 'docAnswer') target = root.querySelector('#dq-asked');
    else if (reason === 'docDeferred') target = root.querySelector('#dq-done');
    else if (reason === 'docDone' || reason === 'docClose' || reason === 'docsNote' || (reason === 'answer' && st.ui.docsNote)) {
      // next document still to review, or Continue when they're all done
      target = root.querySelector('.docrow.todo .dopen') || root.querySelector('[data-k="ans-0"]') || root.querySelector('[data-k="mnext"]');
      if (reason === 'docClose' && st.ui.docBack) { target = root.querySelector(`[data-k="dopen-${st.ui.docBack}"]`) || target; }
      st.ui.docBack = null;
    }
    else if (reason === 'samples') target = root.querySelector('.samples .sample');
    else if (reason === 'composer') target = root.querySelector('#composer-input') || root.querySelector('[data-k="speak"]');
    else if (reason === 'voice' && st.ui.voice === 'listening' && !(active && /^v(done|cancel)$/.test(active))) target = root.querySelector('[data-k="vdone"]');
    else if (reason === 'voice' && st.ui.voice === 'confirm') target = root.querySelector('[data-k="hyes"]') || root.querySelector('[data-k="hkeep"]') || root.querySelector('[data-k="hpick-0"]') || root.querySelector('[data-k="hagain"]');
    else if (st.ui.pickFocus) { st.ui.pickFocus = false; target = root.querySelector('#pick-q') || root.querySelector('.addpanel .chip'); }
    else if (st.ui.focusPick) { const fp = st.ui.focusPick; st.ui.focusPick = null; const row = root.querySelector(`[data-fp="${fp}"]`) || root.querySelector(`[data-fid="${fp}"]`); target = (row && row.closest('.medrow') && row.closest('.medrow').querySelector('.chip, [role=radio]')) || row; }
    else if (reason === 'addMed' && st.ui.adding && st.ui.adding.kind) target = root.querySelector('#pick-q') || root.querySelector('.addpanel .chip');
    else if (reason === 'pickMed' && st.ui.adding && st.ui.adding.kind) target = st.ui.adding.item && active && active.startsWith('pr-') ? root.querySelector('#pick-picked') : !st.ui.adding.item && st.ui.adding.kind !== 'hospital' ? root.querySelector('#pick-q') : null;
    else if (reason === 'addMed') target = st.ui.adding ? (root.querySelector('#med-q') || root.querySelector('#add-picked')) : root.querySelector('[data-k="addmed"]');
    else if (reason === 'pickMed' && st.ui.adding && st.ui.adding.drug && active && active.startsWith('mr-')) target = root.querySelector('#add-picked');
    else if (reason === 'pickMed' && st.ui.adding && !st.ui.adding.drug) target = root.querySelector('#med-q');
    else if (reason === 'med' && window.__medFocus) { target = root.querySelector(`[data-k^="${window.__medFocus}"]`); window.__medFocus = null; }
    else if (reason === 'tree') target = root.querySelector(`[data-act="toggleTree"][data-id="${window.__lastToggle}"]`);
    else if (stepChanged) target = q();
    else if (st.ui.error && reason !== 'voice' && reason !== 'tick') target = root.querySelector('.notice.error [data-k]') || q();
    if (!target && active) target = root.querySelector(`[data-k="${active}"]`);
    if (!target && activeId) target = document.getElementById(activeId);
    if (target && !window.__noFocus) target.focus({ preventScroll: false });
    const panelNow = root.querySelector('.addpanel');
    if (panelNow && !window.__hadPanel && !window.__noFocus) panelNow.scrollIntoView({ block: 'nearest' });
    window.__hadPanel = !!panelNow;

    // Announce the question (screen readers) and read aloud (setting)
    if (stepChanged || reason === 'edit') {
      const step = E.cur();
      const qEl = q();
      const text = qEl ? qEl.textContent : '';
      if (text && text !== lastAnnounced) {
        lastAnnounced = text;
        live.textContent = text;
        if (st.settings.readAloud === 'on' && !st.ui.intro) V.read(`${text}. ${val(step.hint) || ''}`);
      }
    }
    if (st.ui.error && reason !== 'tick') {
      const c = C.errors[st.ui.error.kind];
      if (c) liveAlert.textContent = `${c.title} ${c.text}`;
    }
  }

  /* ── Events ────────────────────────────────────────────── */
  function onClick(ev) {
    const b = ev.target.closest('[data-act]');
    if (!b || !root.contains(b)) return;
    const act = b.dataset.act;
    const i = Number(b.dataset.i);
    const id = b.dataset.id;
    switch (act) {
      case 'start': startFromIntro(); break;
      case 'scenario': E.openScenario(true); break;
      case 'scenarioClose': E.openScenario(false); break;
      case 'answer': E.answer(i); break;
      case 'answerById': E.answer(Number(id)); break;
      case 'sample': E.sample(i); break;
      case 'showSamples': E.showSamples(); break;
      case 'reportStaff': E.reportStaff(); break;
      case 'editField': E.editField(id); break;
      case 'chooseField': E.chooseField(id); break;
      case 'cancelChooser': E.cancelChooser(); break;
      case 'saveEdit': {
        const inp = root.querySelector('#edit-input');
        E.saveEdit(inp ? inp.value : '');
        break;
      }
      case 'cancelEdit': E.cancelEdit(); break;
      case 'saveChoice': E.saveChoice(id); break;
      case 'moreDone': E.moreDone(); break;
      case 'moreAnother': E.moreAnother(); break;
      case 'editSection': case 'jump': E.jumpTo(id); break;
      case 'toggleTree': window.__lastToggle = id; E.toggleTree(id); break;
      case 'back': V.stop(); E.back(); break;
      case 'forward': E.forward(); break;
      case 'manualOn': E.setManual(true); break;
      case 'assistantOn': E.setManual(false); break;
      case 'manualNext': E.manualNext(); break;
      case 'askStaff': E.askStaff(); break;
      case 'dismiss': E.dismiss(); break;
      case 'retrySubmit': E.retrySubmit(); break;
      case 'restart': V.stopReading(); E.restart(); break;
      case 'stillHere': E.stillHere(); break;
      case 'closeModal': E.closeModal(); break;
      case 'agreeYes': E.agreeAssistant(); break;
      case 'agreeBack': E.closeAgree(); break;
      case 'agreeForm': E.agreeForm(); break;
      case 'medState': window.__medFocus = b.dataset.v === 'changed' ? `mc-${id}-dose-` : null; E.setMed(id, b.dataset.v); break;
      case 'removeMed': E.removeMed(id); break;
      case 'addMed': E.addMed(); break;
      case 'pickMed': E.pickMed(id, b.dataset.v); break;
      case 'cancelAdd': E.cancelAdd(); break;
      case 'saveNewMed': E.saveNewMed(); break;
      case 'medNotFound': E.medNotFound(); break;
      case 'medChange': { const f = E.state.fields[id]; const k = b.dataset.key; E.chooseMedChange(id, k, f && f.change && f.change[k] === b.dataset.v ? '' : b.dataset.v); break; }
      case 'openDoc': E.openDoc(id, b.dataset.k); break;
      case 'openPicker': E.openPicker(id, b.dataset.target || null); break;
      case 'pickItem': E.pickItem(id, b.dataset.v); break;
      case 'saveItem': { const a = E.state.ui.adding; window.__medFocus = a && a.kind === 'famcond' ? `famother-${a.target}` : `add-${a && a.kind}`; E.saveItem(); break; }
      case 'itemNotFound': E.itemNotFound(); break;
      case 'openDocRow': E.openDocRow(id); break;
      case 'closeDocRow': E.closeDocRow(); break;
      case 'agreeDoc': E.agreeDoc(id); break;
      case 'undoDoc': E.undoDoc(id); break;
      case 'askDocStart': E.askDocStart(id); break;
      case 'askDocChip': E.askDoc(b.dataset.v, 'tap', true); break;
      case 'docBackToOpen': E.docBackToOpen(); break;
      case 'docAnother': E.docAnother(); break;
      case 'deferDoc': E.deferDoc(); break;
      case 'adPick': E.adPick(id); break;
      case 'bhGatePick': E.bhGatePick(b.dataset.v); break;
      case 'bhDecide': E.bhDecide(b.dataset.v); break;
      case 'bhEditName': E.bhEditName(); break;
      case 'bhUndo': E.bhUndo(); break;
      case 'adSave': E.adSave(b.dataset.v || ''); break;
      case 'adAskStart': E.adAskStart(); break;
      case 'adAskCancel': E.adAskCancel(); break;
      case 'adUndo': E.adUndo(); break;
      case 'tryExample': {
        // Demo examples: fill the search box and show what it finds
        const inp = root.querySelector('#pick-q');
        const v = b.dataset.v;
        E.setMedQuery(v);
        if (inp) { inp.value = v; inp.focus(); }
        const r = root.querySelector('#pick-results');
        if (r && E.state.ui.adding) r.innerHTML = pickResultsHTML(E.state.ui.adding.kind, v);
        break;
      }
      case 'removeItem': E.removeItem(id); break;
      case 'setCond': window.__medFocus = `cs-${id}-${b.dataset.v}`; E.setCond(id, b.dataset.v); break;
      case 'toggleFam': window.__medFocus = `fc-${id}-${b.dataset.v}`; E.toggleFam(id, b.dataset.v); break;
      case 'setHabit': window.__medFocus = `hb-${id}-${b.dataset.key}-${b.dataset.v}`; E.setHabit(id, b.dataset.key, b.dataset.v); break;
      case 'openRow': E.openRow(id); break;
      case 'setAllergy': window.__medFocus = `as-${id}-${b.dataset.v}`; E.setAllergy(id, b.dataset.v); break;
      case 'flagWrong': E.flagWrong(id); break;
      case 'capture': E.capture(); break;
      case 'cancelCamera': E.cancelCamera(); break;
      case 'openComposer': E.openComposer(); break;
      case 'closeComposer': E.closeComposer(); break;
      case 'speak': E.dismiss(); V.listen(); break;
      case 'stopListening': V.stop(); break;
      case 'voiceDone': if (V.active()) V.stop(); else E.skipVoice(); break;
      case 'voiceCancel': V.cancel(); break;
      case 'heardYes': E.confirmHeard(); break;
      case 'heardAgain': V.cancel(); V.listen(); break;
      case 'heardKeep': E.keepHeard(); break;
      case 'heardRetype': { const q = (E.state.ui.heard || {}).quote || ''; V.cancel(); E.state.ui.draft = q; E.openComposer(); break; }
      case 'heardPick': E.pickHeard(+b.dataset.i); break;
      case 'heardType': V.cancel(); E.openComposer(); break;
      case 'openComposer': E.openComposer(); break;
      case 'closeComposer': E.state.ui.draft = ''; E.closeComposer(); break;
      case 'openSettings': E.openSettings(true); break;
      case 'closeSettings': E.openSettings(false); break;
      case 'settingsTab': E.openSettings(true, id); break;
      case 'setSetting': E.setSetting(id, b.dataset.v); break;
      case 'resetSettings': E.resetSettings(); break;
      case 'readAgain': { const qEl = root.querySelector('#q'); V.read(qEl ? qEl.textContent : ''); break; }
      default: break;
    }
  }

  function onSubmit(ev) {
    const dq = ev.target.closest('[data-form="docq"]');
    if (dq) { ev.preventDefault(); const i = root.querySelector('#doc-q'); E.askDoc(i ? i.value : '', 'type'); return; }
    const bn = ev.target.closest('[data-form="bhname"]');
    if (bn) { ev.preventDefault(); const i = root.querySelector('#bh-name'); E.setBhName(i ? i.value : ''); return; }
    const aq = ev.target.closest('[data-form="adq"]');
    if (aq) { ev.preventDefault(); const i = root.querySelector('#ad-qin'); if (i && i.value.trim()) E.adSave(i.value); else if (i) i.focus(); return; }
    const form = ev.target.closest('[data-form="composer"]');
    if (!form) return;
    ev.preventDefault();
    const ta = root.querySelector('#composer-input');
    E.submitText(ta ? ta.value : '', 'type');
  }

  function onInput(ev) {
    if (ev.target.id === 'edit-input') E.setDraft(ev.target.value);
    if (ev.target.id === 'doc-q') E.setDocDraft(ev.target.value);
    if (ev.target.id === 'ad-qin') E.setAdDraft(ev.target.value);
    if (ev.target.id === 'bh-name') E.setBhDraft(ev.target.value);
    // Date lists fill the date box (it can still be typed in)
    if (/^dob-[mdy]$/.test(ev.target.id)) {
      const g = (k) => (root.querySelector('#dob-' + k) || {}).value;
      const inp = root.querySelector('#edit-input');
      if (g('m') && g('d') && g('y') && inp) {
        inp.value = `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][g('m') - 1]} ${g('d')}, ${g('y')}`;
        E.setDraft(inp.value);
      }
    }
    if (ev.target.id === 'med-q') { E.setMedQuery(ev.target.value); const r = root.querySelector('#med-results'); if (r) r.innerHTML = medResultsHTML(ev.target.value); }
    if (ev.target.id === 'pick-q') { E.setMedQuery(ev.target.value); const r = root.querySelector('#pick-results'); if (r) r.innerHTML = pickResultsHTML(E.state.ui.adding.kind, ev.target.value); }
    if (ev.target.id === 'composer-input') E.state.ui.draft = ev.target.value;
  }

  function onKey(ev) {
    if (ev.key === 'Enter' && ev.target.id === 'edit-input') { ev.preventDefault(); E.saveEdit(ev.target.value); }
    if (ev.key === 'Enter' && !ev.shiftKey && ev.target.id === 'composer-input') { ev.preventDefault(); E.submitText(ev.target.value, 'type'); }
    if (ev.key === 'Escape') {
      const st = E.state;
      if (st.ui.voice === 'listening' || st.ui.voice === 'confirm') V.cancel();
      else if (st.ui.scenario) E.openScenario(false);
      else if (st.ui.modal) E.closeModal();
      else if (st.ui.agree) E.closeAgree();
      else if (st.ui.settings) E.openSettings(false);
      else if (st.ui.composer) E.closeComposer();
      else if (st.ui.sub && st.ui.sub.type === 'edit') E.cancelEdit();
    }
    if (ev.key === 'Tab') trapFocus(ev);
  }

  function trapFocus(ev) {
    const dlg = root.querySelector('.scrim .dialog');
    if (!dlg) return;
    const items = [...dlg.querySelectorAll('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])')];
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    else if (!dlg.contains(document.activeElement)) { ev.preventDefault(); first.focus(); }
  }

  function mount(el) {
    root = el;
    live = document.createElement('div');
    live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
    liveAlert = document.createElement('div');
    liveAlert.className = 'sr-only'; liveAlert.setAttribute('aria-live', 'assertive');
    document.body.append(live, liveAlert);
    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    E.subscribe(render);
    render(E.state, 'start');
  }

  return { mount, render: () => render(E.state, 'change') };
})();
