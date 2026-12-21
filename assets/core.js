/* Party Pooper · funzioni condivise da Timeline (index.html) e Gestione task (tasks.html) */
(() => {
'use strict';

const PASSWORD = 'partypoopers';
const STATUSES = [
  {id:'todo', label:'Da fare', v:'--st-todo'},
  {id:'doing', label:'In corso', v:'--st-doing'},
  {id:'blocked', label:'Bloccato', v:'--st-blocked'},
  {id:'done', label:'Fatto', v:'--st-done'},
];
const ST = Object.fromEntries(STATUSES.map(s => [s.id, s]));
const DEP_COLOR = {general:'--general', design:'--design', programming:'--programming', art:'--art'};
const AV_COLORS = ['#3b6ea5','#c2410c','#15803d','#7c3aed','#b45309','#0e7490','#be185d','#4d7c0f','#1d4ed8','#9f1239','#0f766e','#6d28d9'];
const MONTHS = ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const MONTHS_L = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const KEYS = {draft:'pp-draft-v1', gh:'pp-github-v1', ui:'pp-ui-v1', unlock:'pp-unlocked'};

/* ---------- storage (non deve mai rompere la pagina) ---------- */
const mk = area => ({
  get(k){ try { return JSON.parse(window[area].getItem(k)); } catch { return null; } },
  set(k,v){ try { window[area].setItem(k, JSON.stringify(v)); } catch {} },
  del(k){ try { window[area].removeItem(k); } catch {} },
});
const store = mk('localStorage'), session = mk('sessionStorage');

/* ---------- DOM ---------- */
const $ = s => document.querySelector(s);
function h(tag, props, ...kids){
  const el = document.createElement(tag);
  if (props) for (const [k,v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
function toast(msg){
  let t = $('#toast'); if (!t) { t = h('div', {class:'toast', id:'toast'}); document.body.append(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2800);
}
function banner(text, buttons, container = '#banners'){
  const b = h('div', {class:'banner'}, h('p', null, text));
  (buttons || []).forEach(([l, fn]) => b.append(typeof fn === 'string' ? h('a', {class:'btn sm', href:fn}, l) : h('button', {class:'btn sm', onclick:() => { fn(); b.remove(); }}, l)));
  b.append(h('button', {class:'icon-btn', title:'Chiudi', onclick:() => b.remove()}, '✕'));
  $(container).append(b); return b;
}

/* ---------- date ---------- */
const uid = p => p + '-' + Math.random().toString(36).slice(2, 8);
const toDay = s => { const [y,m,d] = s.split('-').map(Number); return Date.UTC(y, m-1, d) / 864e5; };
const fromDay = n => new Date(n * 864e5).toISOString().slice(0,10);
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const fmt = s => { const d = new Date(toDay(s)*864e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const fmtRange = (a,b) => a === b ? fmt(a) : `${fmt(a)} → ${fmt(b)}`;

/* ---------- dati ---------- */
const state = { data:null, source:'', sha:null };
const D = () => state.data;
const depName = id => (D().departments.find(d => d.id === id) || {name:id}).name;
const depVar = id => `var(${DEP_COLOR[id] || '--general'})`;
const member = id => D().members.find(m => m.id === id);
const initials = n => n.split(/\s+/).filter(Boolean).slice(0,2).map(w => w[0]).join('').toUpperCase() || '?';
function avColor(m){ if (m.color) return m.color; let x = 0; for (const c of m.id) x = (x*31 + c.charCodeAt(0)) >>> 0; return AV_COLORS[x % AV_COLORS.length]; }
function avatar(id, lg){ const m = member(id); if (!m) return null; return h('span', {class:'av'+(lg?' lg':''), style:{'--ac':avColor(m)}, title:m.name}, initials(m.name)); }
function avatars(ids, max=4){ const list = ids.filter(member); const box = h('span',{class:'avs'}); list.slice(0,max).forEach(i => box.append(avatar(i))); if (list.length > max) box.append(h('span',{class:'av',style:{'--ac':'#64748b'}}, '+'+(list.length-max))); return box; }
function pill(st){ const s = ST[st] || ST.todo; return h('span',{class:'pill', style:{'--sc':`var(${s.v})`}}, s.label); }
function msStatus(m){
  const t = m.tasks || [];
  if (!t.length) return m.status || 'todo';
  if (t.every(x => x.status === 'done')) return 'done';
  if (t.some(x => x.status === 'blocked')) return 'blocked';
  if (t.some(x => x.status === 'doing' || x.status === 'done')) return 'doing';
  return 'todo';
}
function msPeople(m){ const s = new Set(m.assignees || []); (m.tasks||[]).forEach(t => (t.assignees||[]).forEach(a => s.add(a))); return [...s]; }
function normalize(d){
  d.departments = d.departments?.length ? d.departments : [{id:'general',name:'Generale'},{id:'design',name:'Design'},{id:'programming',name:'Programming'},{id:'art',name:'Art'}];
  d.members = d.members || []; d.milestones = d.milestones || [];
  d.project = d.project || {name:'Progetto'};
  for (const m of d.milestones){
    m.id = m.id || uid('ms'); m.tasks = m.tasks || []; m.assignees = m.assignees || [];
    m.end = m.end || m.start; m.status = m.status || 'todo'; m.department = m.department || 'general';
    for (const t of m.tasks){ t.id = t.id || uid('t'); t.assignees = t.assignees || []; t.status = t.status || 'todo'; t.start = t.start || m.start; t.end = t.end || t.start; }
  }
  for (const mm of d.members){ mm.id = mm.id || uid('p'); mm.departments = mm.departments || []; }
  return d;
}

/* ---------- filtri condivisi (persona, ricerca, reparti) ---------- */
const ui = Object.assign({member:'', search:'', deps:{}, zoom:16, view:'board'}, store.get(KEYS.ui) || {});
const saveUi = () => store.set(KEYS.ui, {member:ui.member, deps:ui.deps, zoom:ui.zoom, view:ui.view});
const depOn = id => ui.deps[id] !== false;
function matches(m){
  if (ui.member && !msPeople(m).includes(ui.member)) return false;
  if (ui.search){ const q = ui.search.toLowerCase(); const hay = [m.title, m.description, ...(m.tasks||[]).map(t => t.title + ' ' + (t.description||''))].join(' ').toLowerCase(); if (!hay.includes(q)) return false; }
  return true;
}
function renderFilters(onChange){
  const sel = $('#fMember'); sel.textContent = '';
  sel.append(h('option', {value:''}, 'Tutte le persone'));
  D().members.forEach(m => sel.append(h('option', {value:m.id}, m.name)));
  sel.value = member(ui.member) ? ui.member : (ui.member = '');
  sel.onchange = e => { ui.member = e.target.value; saveUi(); onChange(); };
  const s = $('#fSearch'); s.value = ui.search; s.oninput = e => { ui.search = e.target.value; onChange(); };
  const box = $('#fDeps'); box.textContent = '';
  D().departments.forEach(d => box.append(h('button', {class:'chip' + (depOn(d.id) ? '' : ' off'), title:'Mostra/nascondi ' + d.name, onclick:() => { ui.deps[d.id] = !depOn(d.id); saveUi(); renderFilters(onChange); onChange(); }}, h('span', {class:'sw', style:{background:depVar(d.id)}}), d.name)));
}

/* ---------- GitHub ---------- */
/* Su GitHub Pages owner e repository si ricavano dall'indirizzo (utente.github.io/repository/) */
function detectRepo(){
  const host = location.hostname;
  if (!host.endsWith('.github.io')) return {};
  const owner = host.split('.')[0];
  const seg = location.pathname.split('/').filter(Boolean);
  const repo = seg.length && !seg[0].includes('.') ? seg[0] : host;
  return {owner, repo};
}
function ghCfg(){
  const saved = store.get(KEYS.gh) || {}; const out = Object.assign({branch:'main', path:'data.json'}, detectRepo());
  for (const [k,v] of Object.entries(saved)) if (v) out[k] = v;
  return out;
}
const ghReady = c => !!(c.owner && c.repo);
function b64decode(b){ const bin = atob(b.replace(/\n/g,'')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
function b64encode(s){ const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); }
function ghHeaders(c){ const hd = {'Accept':'application/vnd.github+json'}; if (c.token) hd.Authorization = 'Bearer ' + c.token; return hd; }
const ghUrl = c => `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path || 'data.json'}`;
async function ghRead(c){
  const r = await fetch(ghUrl(c) + `?ref=${encodeURIComponent(c.branch || 'main')}&t=${Date.now()}`, {headers: ghHeaders(c), cache:'no-store'});
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json(); state.sha = j.sha;
  return JSON.parse(b64decode(j.content));
}
/* restituisce 'ok' | 'conflict' oppure lancia un errore */
async function ghWrite(c, data){
  if (!state.sha) { try { const r = await fetch(ghUrl(c) + `?ref=${encodeURIComponent(c.branch||'main')}`, {headers: ghHeaders(c), cache:'no-store'}); if (r.ok) state.sha = (await r.json()).sha; } catch {} }
  const body = {message:`Timeline aggiornata${c.name ? ' da ' + c.name : ''}`, content: b64encode(JSON.stringify(data, null, 2) + '\n'), branch: c.branch || 'main'};
  if (state.sha) body.sha = state.sha;
  const r = await fetch(ghUrl(c), {method:'PUT', headers: Object.assign(ghHeaders(c), {'Content-Type':'application/json'}), body: JSON.stringify(body)});
  if (r.status === 409 || r.status === 422) return 'conflict';
  if (r.status === 401 || r.status === 403) throw new Error('token non valido o senza permesso di scrittura');
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0,120));
  state.sha = (await r.json()).content.sha; state.source = 'github';
  return 'ok';
}

/* ---------- caricamento ---------- */
async function loadData(){
  const c = ghCfg(); let d = null;
  // 1) direttamente dal repository: sempre l'ultima versione salvata
  if (ghReady(c)) { try { d = await ghRead(c); state.source = 'github'; } catch(e){ console.warn('Lettura da GitHub non riuscita, uso data.json', e); } }
  // 2) il data.json pubblicato accanto alla pagina
  if (!d) { try { const r = await fetch('data.json?t=' + Date.now(), {cache:'no-store'}); if (r.ok) { d = await r.json(); state.source = 'file'; } } catch {} }
  if (d) { state.data = normalize(d); return true; }
  return false;
}
/* quando la pagina è aperta dal computer (file://) il browser non lascia leggere data.json */
function noDataScreen(onLoaded){
  const input = h('input', {type:'file', accept:'.json,application/json', class:'hidden', onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.milestones)) throw new Error('manca "milestones"'); state.data = normalize(d); state.source = 'import'; box.remove(); onLoaded(); }
    catch(err){ toast('File non valido: ' + err.message); }
  }});
  const box = h('div', {class:'nodata'}, h('h2', null, 'Non trovo data.json'),
    h('p', null, 'Succede quando apri la pagina dal computer con un doppio clic: il browser non lascia leggere i file accanto. Online su GitHub Pages si carica da solo.'),
    h('button', {class:'btn primary', onclick:() => input.click()}, 'Apri data.json dal computer'), input);
  $('#app').append(box);
}

/* ---------- password ---------- */
/* Attenzione: è solo un cancello per i curiosi. Il codice e data.json sono comunque leggibili da chi apre il repository. */
function gate(){
  return new Promise(resolve => {
    const open = () => { document.body.classList.remove('locked'); resolve(); };
    if (session.get(KEYS.unlock)) return open();
    const input = h('input', {type:'password', placeholder:'Password', autocomplete:'current-password', autocapitalize:'off', spellcheck:'false', 'aria-label':'Password'});
    const box = h('div', {class:'gate'}, h('form', {class:'gate-box', onsubmit:e => {
      e.preventDefault();
      if (input.value.trim() !== PASSWORD) return;   // tentativo errato: non succede niente
      session.set(KEYS.unlock, true); box.remove(); open();
    }}, h('div', {class:'logo'}, 'PP'), h('h2', null, 'Party Pooper'), h('p', null, 'Inserisci la password del team'), input, h('button', {class:'btn primary', type:'submit'}, 'Entra')));
    document.body.append(box);
    setTimeout(() => input.focus(), 30);
  });
}

window.PP = { PASSWORD, STATUSES, ST, MONTHS, MONTHS_L, KEYS, store, session, $, h, toast, banner, uid, toDay, fromDay, todayStr, fmt, fmtRange,
  state, D, depName, depVar, member, initials, avColor, avatar, avatars, pill, msStatus, msPeople, normalize,
  ui, saveUi, depOn, matches, renderFilters, detectRepo, ghCfg, ghReady, ghRead, ghWrite, loadData, noDataScreen, gate };
})();
