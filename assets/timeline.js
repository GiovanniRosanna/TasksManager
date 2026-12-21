/* Party Pooper · Timeline (sola lettura) */
(() => {
'use strict';
const {$, h, ui, saveUi, D, state, store, KEYS, ST, MONTHS, MONTHS_L, toDay, todayStr, fmt, fmtRange, depVar, depName, depOn, matches,
       msStatus, msPeople, avatar, avatars, pill, member, renderFilters, banner} = PP;
const ROW_H = 46, LANE_PAD = 8;
let range = null, firstRender = true;

function renderLede(){
  const t = toDay(todayStr());
  const keys = D().milestones.filter(m => m.key && toDay(m.end) >= t).sort((a,b) => toDay(a.end) - toDay(b.end));
  const open = D().milestones.filter(m => toDay(m.start) <= t && toDay(m.end) >= t && msStatus(m) !== 'done').length;
  const lede = $('#lede'); lede.textContent = '';
  if (keys[0]) { const n = toDay(keys[0].end) - t; lede.append(h('b', null, keys[0].title), ` ${n === 0 ? 'è oggi' : n === 1 ? 'è domani' : 'tra ' + n + ' giorni'} (${fmt(keys[0].end)}) · `); }
  lede.append(`${open} milestone in corso in questo periodo`);
  if (D().updatedAt) lede.append(h('span', {class:'date', style:{marginLeft:'10px'}}, 'agg. ' + new Date(D().updatedAt).toLocaleDateString('it-IT')));
}

function renderTimeline(){
  const grid = $('#grid'), scroller = $('#boardScroll'), keep = scroller.scrollLeft;
  grid.textContent = '';
  const LABEL_W = innerWidth < 640 ? 112 : 170;
  const DW = ui.zoom, today = toDay(todayStr()), ms = D().milestones;
  let min = Math.min(today, ...ms.map(m => toDay(m.start))), max = Math.max(today, ...ms.flatMap(m => [toDay(m.end), ...m.tasks.map(t => toDay(t.end))]));
  if (!isFinite(min)) { min = today; max = today + 60; }
  const dow = d => (new Date(d*864e5).getUTCDay() + 6) % 7;   // 0 = lunedì
  min = min - dow(min) - 7; max = max + (6 - dow(max)) + 15;
  range = {min, max};
  const W = (max - min) * DW, x = s => (toDay(s) - min) * DW;

  const ticks = h('div', {class:'ticks', style:{width: W + 'px'}});
  for (let d = min; d < max; d++){
    const dt = new Date(d*864e5);
    if (dt.getUTCDate() === 1 || d === min) ticks.append(h('div', {class:'month', style:{left:(d-min)*DW + 'px'}}, MONTHS_L[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear()));
    if (dow(d) === 0) ticks.append(h('div', {class:'week' + (today >= d && today < d+7 ? ' now' : ''), style:{left:(d-min)*DW + 'px', width: 7*DW + 'px'}}, DW >= 12 ? `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]}` : String(dt.getUTCDate())));
  }
  ticks.append(h('div', {class:'today-tag', style:{left:(today-min)*DW + DW/2 + 'px'}}, 'oggi'));
  const keys = ms.filter(m => m.key && depOn(m.department));
  keys.forEach(k => ticks.append(h('button', {class:'flag', style:{left: x(k.end) + DW/2 + 'px', opacity: matches(k) ? 1 : .35}, title: k.title + ' · ' + fmt(k.end), onclick:() => openDetail(k.id)}, k.title)));
  grid.append(h('div', {class:'scale'}, h('div', {class:'corner', style:{width:LABEL_W+'px'}}, h('span', {class:'eyebrow'}, 'Reparto')), ticks));

  for (const dep of D().departments.filter(d => depOn(d.id))){
    const items = ms.filter(m => m.department === dep.id && !m.key).sort((a,b) => toDay(a.start) - toDay(b.start) || toDay(b.end) - toDay(a.end));
    const rows = [];   // impacchetta i blocchi in righe senza sovrapposizioni
    const place = items.map(m => {
      const s = toDay(m.start), single = m.start === m.end;
      const e = single ? s + Math.ceil((m.title.length * 7.6 + 30) / DW) : toDay(m.end) + 1;
      let r = rows.findIndex(end => end <= s); if (r < 0) { r = rows.length; rows.push(0); } rows[r] = e;
      return {m, r, single};
    });
    const body = h('div', {class:'lane-body', style:{width: W + 'px', height: Math.max(1, rows.length) * ROW_H + LANE_PAD*2 + 'px'}});
    for (let d = min; d < max; d++) {
      if (dow(d) === 5) body.append(h('div', {class:'vline wknd', style:{left:(d-min)*DW + 'px', width: 2*DW + 'px'}}));
      if (dow(d) === 0) body.append(h('div', {class:'vline', style:{left:(d-min)*DW + 'px'}}));
    }
    body.append(h('div', {class:'vline today', style:{left:(today-min)*DW + DW/2 + 'px'}}));
    keys.forEach(k => body.append(h('div', {class:'vline key', style:{left: x(k.end) + DW/2 + 'px'}})));
    for (const {m, r, single} of place){
      const top = LANE_PAD + r * ROW_H + 'px', st = msStatus(m), dim = !matches(m);
      if (single) {
        body.append(h('button', {class:'diamond' + (dim ? ' dim' : ''), style:{left: x(m.start) + DW/2 + 'px', top, '--c': depVar(m.department)}, title:`${m.title} · ${fmt(m.start)}`, onclick:() => openDetail(m.id)}, h('i'), m.title, avatars(msPeople(m), 3)));
        continue;
      }
      const w = (toDay(m.end) - toDay(m.start) + 1) * DW, tasks = m.tasks, done = tasks.filter(t => t.status === 'done').length;
      const b = h('button', {class:`block ${st}` + (dim ? ' dim' : ''), style:{left: x(m.start) + 'px', top, width: w - 2 + 'px', '--c': depVar(m.department)},
        title:`${m.title}\n${fmtRange(m.start, m.end)}${tasks.length ? `\n${done}/${tasks.length} sotto-task fatte` : ''}`, onclick:() => openDetail(m.id)},
        h('span', {class:'t'}, st === 'done' ? '✓ ' : '', m.title),
        h('span', {class:'m'}, avatars(msPeople(m), 3), tasks.length ? `${done}/${tasks.length}` : null, st !== 'todo' ? ST[st].label : null));
      if (tasks.length) b.append(h('i', {class:'prog', style:{width: (done / tasks.length * 100) + '%'}}));
      body.append(b);
    }
    if (!items.length) body.append(h('span', {class:'empty-lane'}, 'Nessuna milestone'));
    const open = items.filter(m => msStatus(m) !== 'done').length;
    grid.append(h('div', {class:'lane'}, h('div', {class:'lane-label', style:{width:LABEL_W+'px'}},
      h('strong', null, h('span', {class:'sw', style:{background:depVar(dep.id), width:'10px', height:'10px'}}), dep.name),
      h('span', null, `${items.length} milestone · ${open} aperte`)), body));
  }
  grid.style.width = (LABEL_W + W) + 'px';
  if (firstRender) { firstRender = false; requestAnimationFrame(scrollToday); } else scroller.scrollLeft = keep;
}
function scrollToday(){ if (range) $('#boardScroll').scrollTo({left: Math.max(0, (toDay(todayStr()) - range.min - 7) * ui.zoom), behavior:'smooth'}); }
function zoom(d){ const z = [8, 12, 16, 22, 30]; const i = Math.max(0, Math.min(z.length - 1, (z.indexOf(ui.zoom) < 0 ? 2 : z.indexOf(ui.zoom)) + d)); ui.zoom = z[i]; saveUi(); renderTimeline(); }

/* ---------- dettaglio in sola lettura ---------- */
function openDetail(id){
  const m = D().milestones.find(x => x.id === id); if (!m) return;
  const dr = $('#drawer'); dr.textContent = '';
  const tasks = m.tasks, done = tasks.filter(t => t.status === 'done').length, today = toDay(todayStr());
  const people = ids => ids.filter(member).length ? h('div', {class:'people'}, ids.filter(member).map(i => h('span', {class:'person'}, avatar(i), member(i).name))) : h('span', {class:'date'}, 'nessuno');
  dr.append(h('div', {class:'drawer-head'},
    h('span', {class:'sw', style:{background:depVar(m.department)}}),
    h('h2', null, m.title),
    h('button', {class:'icon-btn', title:'Chiudi', style:{fontSize:'18px'}, onclick:closeDetail}, '✕')));
  const late = msStatus(m) !== 'done' && toDay(m.end) < today;
  const body = h('div', {class:'drawer-body'},
    h('div', {class:'fields'},
      h('label', null, 'Date'), h('span', {class:'date' + (late ? ' late' : ''), style:{fontSize:'13px'}}, (late ? 'scaduta · ' : '') + fmtRange(m.start, m.end)),
      h('label', null, 'Reparto'), h('span', null, depName(m.department)),
      h('label', null, 'Stato'), h('span', null, pill(msStatus(m))),
      h('label', null, 'Responsabili'), people(m.assignees),
      m.description ? h('label', {style:{alignSelf:'start'}}, 'Descrizione') : null, m.description ? h('p', {class:'desc'}, m.description) : null));
  if (tasks.length){
    body.append(h('div', {class:'section-h'}, h('h4', null, `Sotto-task · ${done}/${tasks.length}`)), h('div', {class:'progress'}, h('i', {style:{width: done/tasks.length*100 + '%'}})));
    tasks.forEach(t => body.append(h('div', {class:'ro-sub' + (t.status === 'done' ? ' done' : '')},
      h('span', {class:'check'}, t.status === 'done' ? '✓' : ''),
      h('div', {class:'tt'}, h('b', null, t.title), h('small', null, [fmtRange(t.start, t.end), t.department ? depName(t.department) : null].filter(Boolean).join(' · ')), t.description ? h('small', null, t.description) : null),
      avatars(t.assignees, 3), t.status !== 'done' ? pill(t.status) : null)));
  }
  body.append(h('div', {style:{marginTop:'24px'}}, h('a', {class:'btn primary', href:'tasks.html#' + encodeURIComponent(m.id)}, 'Modifica in Gestione task →')));
  dr.append(body);
  dr.classList.add('open'); $('#scrim').classList.add('open'); dr.setAttribute('aria-hidden', 'false');
}
function closeDetail(){ $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); }

function renderAll(){ $('#brandName').textContent = D().project.name; document.title = D().project.name + ' · Timeline'; renderLede(); renderTimeline(); }

async function start(){
  await PP.gate();
  if (!(await PP.loadData())) { PP.noDataScreen(start2); return; }
  start2();
}
function start2(){
  $('#main').classList.remove('hidden');
  if (store.get(KEYS.draft)) banner('Ci sono modifiche non ancora salvate fatte da questo browser: qui vedi la versione salvata.', [['Vai alla Gestione task', 'tasks.html']]);
  renderFilters(renderTimeline);
  $('#zOut').onclick = () => zoom(-1); $('#zIn').onclick = () => zoom(1); $('#goToday').onclick = scrollToday;
  $('#scrim').onclick = closeDetail;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDetail(); });
  let wide = innerWidth >= 640; addEventListener('resize', () => { if ((innerWidth >= 640) !== wide) { wide = !wide; renderTimeline(); } });
  renderAll();
}
start();
})();
