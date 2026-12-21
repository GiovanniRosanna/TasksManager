/* Party Pooper · Gestione task (bacheca, milestone, team, salvataggio) */
(() => {
'use strict';
const {$, h, ui, saveUi, D, state, store, KEYS, STATUSES, toDay, fromDay, todayStr, fmt, fmtRange, depVar, depName, depOn, uid,
       msStatus, msPeople, avatar, avatars, pill, member, renderFilters, banner, toast, normalize, ghCfg, ghReady, ghRead, ghWrite} = PP;
let dirty = false, openId = null;
const openSubs = new Set();

/* ---------- salvataggio ---------- */
function markDirty(){
  dirty = true; D().updatedAt = new Date().toISOString().slice(0,19);
  store.set(KEYS.draft, {data: D(), savedAt: Date.now(), baseSha: state.sha});
  updateSaveState();
}
function markClean(){ dirty = false; store.del(KEYS.draft); updateSaveState(); }
function updateSaveState(){
  $('#saveState').classList.toggle('dirty', dirty);
  $('#saveText').textContent = dirty ? 'Modifiche non salvate' : (state.source === 'github' ? 'Allineato con GitHub' : 'Nessuna modifica');
  const c = ghCfg();
  $('#ghHint').textContent = !ghReady(c) ? 'Funziona quando il sito è su GitHub Pages' : c.token ? `${c.owner}/${c.repo}` : 'Prima inserisci il token (Impostazioni GitHub)';
}
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

function download(){
  const blob = new Blob([JSON.stringify(D(), null, 2) + '\n'], {type:'application/json'});
  const a = h('a', {href: URL.createObjectURL(blob), download:'data.json'}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('data.json scaricato: caricalo nel repository al posto di quello vecchio');
}
async function saveGitHub(){
  const c = ghCfg();
  if (!ghReady(c) || !c.token) { openSettings(); return; }
  $('#saveText').textContent = 'Salvataggio…';
  try {
    const res = await ghWrite(c, D());
    if (res === 'conflict') { updateSaveState(); conflictBanner(); return; }
    markClean(); toast('Salvato su GitHub: tutti vedono la nuova versione');
  } catch(e){ updateSaveState(); toast('Salvataggio non riuscito: ' + e.message); }
}
function conflictBanner(){
  banner('Qualcun altro ha salvato nel frattempo. Le tue modifiche sono al sicuro in questo browser: scarica data.json per non perderle, poi ricarica la pagina e rifalle sulla versione nuova.',
    [['Scarica le mie modifiche', download], ['Ricarica', () => { dirty = false; store.del(KEYS.draft); location.reload(); }]]);
}
function openSettings(){
  const saved = store.get(KEYS.gh) || {};
  $('#ghToken').value = saved.token || ''; $('#ghName').value = saved.name || '';
  $('#ghOwner').value = saved.owner || ''; $('#ghRepo').value = saved.repo || ''; $('#ghBranch').value = saved.branch || '';
  const auto = PP.detectRepo(); $('#ghOwner').placeholder = auto.owner || 'utente GitHub'; $('#ghRepo').placeholder = auto.repo || 'nome repository';
  $('#ghDialog').showModal();
}
async function applySettings(){
  const before = ghCfg();
  store.set(KEYS.gh, {token:$('#ghToken').value.trim(), name:$('#ghName').value.trim(), owner:$('#ghOwner').value.trim(), repo:$('#ghRepo').value.trim(), branch:$('#ghBranch').value.trim()});
  $('#ghDialog').close(); updateSaveState();
  const c = ghCfg();
  if (ghReady(c) && (c.owner !== before.owner || c.repo !== before.repo || c.branch !== before.branch || !state.sha)) {
    try { const d = await ghRead(c); toast('Collegato a ' + c.owner + '/' + c.repo); if (!dirty) { state.data = normalize(d); state.source = 'github'; renderAll(); } }
    catch(e){ state.sha = null; toast('Non riesco a leggere data.json dal repository (' + e.message + ')'); }
  }
}

/* ---------- render ---------- */
function renderAll(){
  $('#brandName').textContent = D().project.name; document.title = D().project.name + ' · Gestione task';
  renderLede(); renderFilters(renderView); renderView(); updateSaveState();
  if (openId) renderDrawer();
}
function renderLede(){
  const today = toDay(todayStr()); let open = 0, late = 0, mine = 0;
  for (const {t, m, isMs} of items()) {
    const st = isMs ? msStatus(m) : t.status; if (st === 'done') continue;
    open++; if (toDay(t.end || m.end) < today) late++;
    if (ui.member && (isMs ? msPeople(m) : who(t, m)).includes(ui.member)) mine++;
  }
  const l = $('#lede'); l.textContent = '';
  l.append(h('b', null, open), ' task aperte');
  if (late) l.append(' · ', h('b', {style:{color:'var(--st-blocked)'}}, late), ' in ritardo');
  if (ui.member && member(ui.member)) l.append(' · ', h('b', null, mine), ' di ' + member(ui.member).name);
}
function renderView(){
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
  ['board','list','team'].forEach(v => $('#view-' + v).classList.toggle('hidden', v !== ui.view));
  $('#addMs').classList.toggle('hidden', ui.view === 'team');
  if (ui.view === 'board') renderBoard(); else if (ui.view === 'list') renderList(); else renderTeam();
  renderLede();
}

/* sotto-task (o la milestone stessa se non ne ha) */
function items(){
  const out = [];
  for (const m of D().milestones){
    if (m.tasks.length) m.tasks.forEach(t => out.push({t, m, isMs:false}));
    else out.push({t:m, m, isMs:true});
  }
  return out;
}
const who = (t, m) => t.assignees.length ? t.assignees : m.assignees;

/* ---------- bacheca ---------- */
function renderBoard(){
  const k = $('#kanban'); k.textContent = ''; const today = toDay(todayStr()), q = ui.search.toLowerCase();
  const list = items().filter(({t, m, isMs}) => {
    if (!depOn(t.department || m.department)) return false;
    if (ui.member && !(isMs ? msPeople(m) : who(t, m)).includes(ui.member)) return false;
    if (q && !(t.title + ' ' + (t.description||'') + ' ' + m.title).toLowerCase().includes(q)) return false;
    return true;
  }).sort((a,b) => toDay(a.t.end || a.m.end) - toDay(b.t.end || b.m.end));
  for (const s of STATUSES){
    const col = list.filter(({t, m, isMs}) => (isMs ? msStatus(m) : t.status) === s.id);
    const el = h('div', {class:'col'}, h('h3', null, pill(s.id), h('em', null, col.length)));
    for (const {t, m, isMs} of col){
      const end = t.end || m.end, late = s.id !== 'done' && toDay(end) < today;
      const sel = h('select', {'aria-label':'Stato', onclick:e => e.stopPropagation(), onchange:e => { t.status = e.target.value; markDirty(); renderView(); }}, STATUSES.map(x => h('option', {value:x.id}, x.label)));
      sel.value = isMs ? msStatus(m) : t.status;
      el.append(h('div', {class:'card', style:{'--c': depVar(t.department || m.department)}, onclick:() => openDrawer(m.id, isMs ? null : t.id)},
        h('div', {class:'t'}, t.title || '(senza titolo)'),
        h('div', {class:'p'}, isMs ? `Milestone · ${depName(m.department)}` : `${m.title} · ${depName(t.department || m.department)}`),
        h('div', {class:'row'}, h('span', {class:'date' + (late ? ' late' : '')}, (late ? 'scaduta · ' : '') + fmtRange(t.start || m.start, end)), avatars(isMs ? msPeople(m) : who(t, m), 4), sel)));
    }
    k.append(el);
  }
}

/* ---------- elenco milestone ---------- */
function renderList(){
  const box = $('#mlist'); box.textContent = ''; const today = toDay(todayStr()), q = ui.search.toLowerCase();
  box.append(h('div', {class:'mrow head'}, h('span', null, 'Milestone'), h('span', {class:'c-dep'}, 'Reparto'), h('span', {class:'c-date'}, 'Date'), h('span', {class:'c-st'}, 'Stato'), h('span', {class:'c-people'}, 'Persone'), h('span', {class:'c-prog'}, 'Sotto-task')));
  const ms = D().milestones.filter(m => depOn(m.department) && PP.matches(m)).sort((a,b) => toDay(a.start) - toDay(b.start) || toDay(a.end) - toDay(b.end));
  // raggruppate per mese di inizio
  let month = '';
  for (const m of ms){
    const mk = m.start.slice(0,7);
    if (mk !== month){ month = mk; const d = new Date(toDay(m.start)*864e5); box.append(h('div', {class:'mgroup'}, PP.MONTHS_L[d.getUTCMonth()] + ' ' + d.getUTCFullYear())); }
    const st = msStatus(m), n = m.tasks.length, done = m.tasks.filter(t => t.status === 'done').length, late = st !== 'done' && toDay(m.end) < today;
    box.append(h('button', {class:'mrow', style:{'--c': depVar(m.department)}, onclick:() => openDrawer(m.id)},
      h('span', {class:'tt'}, (m.key ? '◆ ' : '') + m.title, m.description ? h('small', null, m.description.split('\n')[0]) : null),
      h('span', {class:'c-dep'}, depName(m.department)),
      h('span', {class:'c-date date' + (late ? ' late' : '')}, fmtRange(m.start, m.end)),
      h('span', {class:'c-st'}, pill(st)),
      h('span', {class:'c-people'}, avatars(msPeople(m), 5)),
      h('span', {class:'c-prog'}, n ? h('span', null, h('span', {class:'bar'}, h('i', {style:{width: done/n*100 + '%'}})), h('span', {class:'frac'}, `${done}/${n}`)) : h('span', {class:'frac'}, '—'))));
  }
  if (!ms.length) box.append(h('p', {style:{padding:'14px',margin:0,color:'var(--muted)'}}, 'Nessuna milestone con questi filtri.'));
}

/* ---------- team ---------- */
function renderTeam(){
  const box = $('#team'); box.textContent = ''; const today = toDay(todayStr());
  for (const mm of D().members){
    let open = 0, late = 0, done = 0, ms = 0;
    for (const m of D().milestones){
      if (msPeople(m).includes(mm.id)) ms++;
      const list = m.tasks.length ? m.tasks.filter(t => who(t, m).includes(mm.id)) : (m.assignees.includes(mm.id) ? [m] : []);
      list.forEach(t => { const st = m.tasks.length ? t.status : msStatus(m); if (st === 'done') done++; else { open++; if (toDay(t.end) < today) late++; } });
    }
    box.append(h('div', {class:'member'},
      avatar(mm.id, true),
      h('div', null,
        h('input', {class:'name', value:mm.name, 'aria-label':'Nome', oninput:e => { mm.name = e.target.value; markDirty(); }, onchange:() => renderAll()}),
        h('input', {value:mm.role || '', placeholder:'Ruolo', 'aria-label':'Ruolo', oninput:e => { mm.role = e.target.value; markDirty(); }})),
      h('div', {style:{display:'flex',flexDirection:'column',gap:'2px'}},
        h('button', {class:'icon-btn', title:'Vedi le sue task', onclick:() => { ui.member = mm.id; ui.view = 'board'; saveUi(); renderAll(); }}, '☰'),
        h('button', {class:'icon-btn', title:'Rimuovi dal team', onclick:() => removeMember(mm)}, '✕')),
      h('div', {class:'deps'}, D().departments.filter(d => d.id !== 'general').map(d => {
        const on = mm.departments.includes(d.id);
        return h('button', {class:'chip' + (on ? '' : ' off'), onclick:() => { mm.departments = on ? mm.departments.filter(x => x !== d.id) : [...mm.departments, d.id]; markDirty(); renderTeam(); }}, h('span', {class:'sw', style:{background:depVar(d.id)}}), d.name);
      })),
      h('div', {class:'load'}, h('span', null, h('b', null, open), ' aperte'), late ? h('span', {style:{color:'var(--st-blocked)'}}, h('b', null, late), ' in ritardo') : null, h('span', null, h('b', null, done), ' fatte'), h('span', null, 'in ', h('b', null, ms), ' milestone'))));
  }
  box.append(h('button', {class:'add-member', onclick:() => {
    D().members.push({id: uid('p'), name:'Nuova persona', role:'', departments:[]}); markDirty(); renderAll();
    const ins = box.querySelectorAll('input.name'); const last = ins[ins.length-1]; if (last) { last.focus(); last.select(); }
  }}, '+ Aggiungi persona'));
}
function removeMember(mm){
  if (!confirm(`Rimuovere ${mm.name} dal team? Verrà tolto anche da tutte le task assegnate.`)) return;
  D().members = D().members.filter(x => x !== mm);
  D().milestones.forEach(m => { m.assignees = m.assignees.filter(a => a !== mm.id); m.tasks.forEach(t => t.assignees = t.assignees.filter(a => a !== mm.id)); });
  if (ui.member === mm.id) ui.member = '';
  markDirty(); renderAll();
}

/* ---------- pannello di modifica ---------- */
function openDrawer(id, taskId){
  openId = id; if (taskId) openSubs.add(taskId);
  renderDrawer(); $('#drawer').classList.add('open'); $('#scrim').classList.add('open'); $('#drawer').setAttribute('aria-hidden','false');
  if (taskId) setTimeout(() => document.querySelector(`[data-tid="${CSS.escape(taskId)}"]`)?.scrollIntoView({block:'center', behavior:'smooth'}), 280);
}
function closeDrawer(){
  openId = null; $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); $('#drawer').setAttribute('aria-hidden','true');
  if (location.hash) history.replaceState(null, '', location.pathname);
  renderAll();
}
function newMilestone(){
  const t = todayStr(); const m = {id: uid('ms'), title:'Nuova milestone', department:'general', start:t, end: fromDay(toDay(t) + 13), status:'todo', assignees:[], description:'', tasks:[]};
  D().milestones.push(m); markDirty(); renderView(); openDrawer(m.id);
  setTimeout(() => { const i = $('#drawer .drawer-head input'); i?.focus(); i?.select(); }, 280);
}
function peoplePicker(list, onChange){
  const box = h('div', {class:'pickers'});
  D().members.forEach(mm => { const on = list.includes(mm.id); box.append(h('button', {class:'pick' + (on ? ' on' : ''), type:'button', onclick:() => onChange(on ? list.filter(x => x !== mm.id) : [...list, mm.id])}, avatar(mm.id), mm.name)); });
  if (!D().members.length) box.append(h('span', {class:'date'}, 'Aggiungi persone nella scheda Team'));
  return box;
}
function dateInputs(o, after){
  return h('div', {class:'daterow'},
    h('input', {type:'date', value:o.start, 'aria-label':'Inizio', onchange:e => { if (!e.target.value) return; o.start = e.target.value; if (toDay(o.end) < toDay(o.start)) o.end = o.start; markDirty(); after(); }}), '→',
    h('input', {type:'date', value:o.end, 'aria-label':'Fine', onchange:e => { if (!e.target.value) return; o.end = e.target.value; if (toDay(o.end) < toDay(o.start)) o.start = o.end; markDirty(); after(); }}));
}
function depSelect(val, onChange, allowEmpty){
  const s = h('select', {onchange:e => onChange(e.target.value)}, allowEmpty ? h('option', {value:''}, 'Come la milestone') : null, D().departments.map(d => h('option', {value:d.id}, d.name)));
  s.value = val || ''; return s;
}
function statusSelect(val, onChange){ const s = h('select', {onchange:e => onChange(e.target.value)}, STATUSES.map(x => h('option', {value:x.id}, x.label))); s.value = val; return s; }

function renderDrawer(){
  const m = D().milestones.find(x => x.id === openId), dr = $('#drawer');
  if (!m) { closeDrawer(); return; }
  const scroll = dr.querySelector('.drawer-body')?.scrollTop || 0;
  dr.textContent = '';
  const refresh = () => { renderView(); renderDrawer(); };
  const tasks = m.tasks, done = tasks.filter(t => t.status === 'done').length;

  dr.append(h('div', {class:'drawer-head'},
    h('span', {class:'sw', style:{background:depVar(m.department)}}),
    h('input', {value:m.title, 'aria-label':'Titolo milestone', oninput:e => { m.title = e.target.value; markDirty(); renderView(); }}),
    h('button', {class:'icon-btn', title:'Chiudi', style:{fontSize:'18px'}, onclick:closeDrawer}, '✕')));

  const body = h('div', {class:'drawer-body'});
  body.append(h('div', {class:'fields'},
    h('label', null, 'Date'), dateInputs(m, refresh),
    h('label', null, 'Reparto'), depSelect(m.department, v => { m.department = v; markDirty(); refresh(); }),
    h('label', null, 'Stato'), tasks.length ? h('span', null, pill(msStatus(m)), h('span', {class:'date', style:{marginLeft:'8px'}}, 'calcolato dalle sotto-task')) : statusSelect(m.status, v => { m.status = v; markDirty(); refresh(); }),
    h('label', null, 'Consegna'), h('label', {style:{display:'flex',gap:'8px',alignItems:'center',color:'var(--fg)'}}, h('input', {type:'checkbox', checked:!!m.key, style:{width:'auto'}, onchange:e => { m.key = e.target.checked; markDirty(); refresh(); }}), 'Build / consegna (linea rossa in timeline)'),
    h('label', null, 'Responsabili'), peoplePicker(m.assignees, v => { m.assignees = v; markDirty(); refresh(); }),
    h('label', {style:{alignSelf:'start',paddingTop:'6px'}}, 'Descrizione'), h('textarea', {value:m.description || '', oninput:e => { m.description = e.target.value; markDirty(); }})));

  const outside = tasks.filter(t => toDay(t.start) < toDay(m.start) || toDay(t.end) > toDay(m.end));
  body.append(h('div', {class:'section-h'}, h('h4', null, `Sotto-task${tasks.length ? ` · ${done}/${tasks.length}` : ''}`),
    h('button', {class:'btn sm', onclick:() => { const t = {id: uid('t'), title:'', department:'', start:m.start, end:m.end, status:'todo', assignees:[], description:''}; tasks.push(t); openSubs.add(t.id); markDirty(); refresh(); setTimeout(() => document.querySelector(`[data-tid="${t.id}"] input.title`)?.focus(), 30); }}, '+ Sotto-task')));
  if (tasks.length) body.append(h('div', {class:'progress'}, h('i', {style:{width: done/tasks.length*100 + '%'}})));
  if (outside.length) body.append(h('p', {class:'warn'}, `${outside.length === 1 ? 'Una sotto-task esce' : outside.length + ' sotto-task escono'} dalle date della milestone (${outside.map(t => t.title).join(', ')}). `,
    h('button', {class:'btn sm', onclick:() => { m.start = fromDay(Math.min(toDay(m.start), ...tasks.map(t => toDay(t.start)))); m.end = fromDay(Math.max(toDay(m.end), ...tasks.map(t => toDay(t.end)))); markDirty(); refresh(); }}, 'Allarga la milestone')));
  if (!tasks.length) body.append(h('p', {class:'date', style:{margin:'0 0 8px', whiteSpace:'normal'}}, 'Nessuna sotto-task: la milestone conta come una task unica nella bacheca.'));

  tasks.forEach((t, i) => {
    const isOpen = openSubs.has(t.id);
    body.append(h('div', {class:'sub' + (isOpen ? ' open' : '') + (t.status === 'done' ? ' done' : ''), 'data-tid':t.id},
      h('div', {class:'sub-row'},
        h('input', {type:'checkbox', checked: t.status === 'done', title:'Fatto', onchange:e => { t.status = e.target.checked ? 'done' : 'todo'; markDirty(); refresh(); }}),
        h('input', {class:'title', value:t.title, placeholder:'Titolo sotto-task', oninput:e => { t.title = e.target.value; markDirty(); }, onchange:() => renderView()}),
        avatars(t.assignees, 3),
        (() => { const s = statusSelect(t.status, v => { t.status = v; markDirty(); refresh(); }); s.style.width = 'auto'; return s; })(),
        h('button', {class:'icon-btn', title: isOpen ? 'Chiudi dettagli' : 'Dettagli', onclick:() => { isOpen ? openSubs.delete(t.id) : openSubs.add(t.id); renderDrawer(); }}, isOpen ? '▴' : '▾')),
      h('div', {class:'sub-more'},
        h('div', {class:'two'},
          h('div', null, h('div', {class:'lbl'}, 'Date'), dateInputs(t, refresh)),
          h('div', null, h('div', {class:'lbl'}, 'Reparto'), depSelect(t.department, v => { t.department = v; markDirty(); refresh(); }, true))),
        h('div', null, h('div', {class:'lbl'}, 'Assegnata a'), peoplePicker(t.assignees, v => { t.assignees = v; markDirty(); refresh(); })),
        h('div', null, h('div', {class:'lbl'}, 'Note'), h('textarea', {value:t.description || '', rows:2, oninput:e => { t.description = e.target.value; markDirty(); }})),
        h('div', {style:{display:'flex',gap:'6px',justifyContent:'flex-end'}},
          i > 0 ? h('button', {class:'btn sm', onclick:() => { [tasks[i-1], tasks[i]] = [tasks[i], tasks[i-1]]; markDirty(); refresh(); }}, '↑ Su') : null,
          i < tasks.length-1 ? h('button', {class:'btn sm', onclick:() => { [tasks[i+1], tasks[i]] = [tasks[i], tasks[i+1]]; markDirty(); refresh(); }}, '↓ Giù') : null,
          h('button', {class:'btn sm danger', onclick:() => { if (t.title && !confirm(`Eliminare "${t.title}"?`)) return; m.tasks = tasks.filter(x => x !== t); markDirty(); refresh(); }}, 'Elimina')))));
  });

  body.append(h('div', {style:{marginTop:'28px',paddingTop:'14px',borderTop:'1px solid var(--border)',display:'flex',justifyContent:'space-between',gap:'8px',flexWrap:'wrap'}},
    h('button', {class:'btn sm', onclick:() => { const c = JSON.parse(JSON.stringify(m)); c.id = uid('ms'); c.title += ' (copia)'; c.tasks.forEach(t => t.id = uid('t')); D().milestones.push(c); markDirty(); renderView(); openDrawer(c.id); }}, 'Duplica'),
    h('button', {class:'btn sm danger', onclick:() => { if (!confirm(`Eliminare la milestone "${m.title}" e le sue ${tasks.length} sotto-task?`)) return; D().milestones = D().milestones.filter(x => x !== m); markDirty(); closeDrawer(); }}, 'Elimina milestone')));
  dr.append(body);
  body.scrollTop = scroll;
}

/* ---------- avvio ---------- */
function wire(){
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { ui.view = b.dataset.view; saveUi(); renderView(); });
  $('#addMs').onclick = newMilestone;
  $('#scrim').onclick = closeDrawer;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openId && !$('#ghDialog').open) closeDrawer(); });
  $('#saveBtn').onclick = e => { e.stopPropagation(); $('#saveMenu').classList.toggle('open'); };
  document.addEventListener('click', () => $('#saveMenu').classList.remove('open'));
  $('#saveMenu').onclick = e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; $('#saveMenu').classList.remove('open');
    ({github: saveGitHub, download, settings: openSettings, import: () => $('#importFile').click()})[b.dataset.act]();
  };
  $('#ghCancel').onclick = () => $('#ghDialog').close();
  $('#ghOk').onclick = applySettings;
  $('#importFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.milestones)) throw new Error('manca "milestones"'); state.data = normalize(d); markDirty(); renderAll(); toast('Importato ' + f.name + ': ricorda di salvarlo'); }
    catch(err){ toast('File non valido: ' + err.message); }
    e.target.value = '';
  };
}
function ready(){
  $('#main').classList.remove('hidden');
  wire();
  const draft = store.get(KEYS.draft);
  if (draft && draft.data) {
    const when = new Date(draft.savedAt);
    banner(`Hai modifiche non salvate in questo browser (${when.toLocaleDateString('it-IT')} ${when.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}).`, [
      ['Ripristina', () => { state.data = normalize(draft.data); if (draft.baseSha) state.sha = draft.baseSha; dirty = true; renderAll(); }],
      ['Scarta', () => store.del(KEYS.draft)],
    ]);
  }
  renderAll();
  const id = decodeURIComponent(location.hash.slice(1));   // arrivo dalla Timeline: tasks.html#id-milestone
  if (id && D().milestones.some(m => m.id === id)) openDrawer(id);
}
(async () => {
  await PP.gate();
  if (await PP.loadData()) ready(); else PP.noDataScreen(ready);
})();
})();
