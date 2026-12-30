'use strict';
/* Mundo Vending · Disponibilidad de Máquinas — App (PWA) */

const CFG = window.MV_CONFIG || {};
const CATS = ["Falla técnica", "Medios de pago", "Desabastecimiento", "Sin conexión / telemetría", "Energía", "Vandalismo", "Retiro / traslado", "Mantenimiento preventivo", "Otro"];
const H = 3600e3;
const ROLE = { admin: 'Administrador', supervisor: 'Supervisor', tecnico: 'Técnico', operador: 'Operador', comercial: 'Comercial', auditor: 'Auditoría' };
const MAX_PHOTOS = 3, MAX_VIDEO_S = 20;
const POLL_MS = 20000;
const APP_VERSION = '30-dic-2026 · v2';

const S = {
  token: localStorage.getItem('mv_token') || null,
  user: jparse(localStorage.getItem('mv_user')),
  machines: [], inc: [], techs: [], rev: null, loaded: false, busy: false, online: true,
  sort: { k: 'av', d: 1 }, allRoutes: false
};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtD = ms => ms ? new Date(ms).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
const fmtH = h => h < 1 ? Math.max(0, Math.round(h * 60)) + " min" : h < 48 ? h.toFixed(1).replace(".", ",") + " h" : (h / 24).toFixed(1).replace(".", ",") + " d";
const pct = x => (x * 100).toFixed(1).replace(".", ",") + " %";
const toLocalInput = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
const fromLocalInput = v => v ? new Date(v).getTime() : null;
const role = () => S.user && S.user.role;
const isMgr = () => role() === 'admin' || role() === 'supervisor';
const isTech = () => role() === 'tecnico';
const isOp = () => role() === 'operador';
const isCom = () => role() === 'comercial';
const canAct = i => isMgr() || (!!i.assignedTo && i.assignedTo === S.user.name);
function jparse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function uid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); }

/* ===================== Iconos ===================== */
const IC = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  flag: '<path d="M4 21V4h11l-1.5 4L15 12H4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  machine: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6h5v8H8zM16 7v2M16 12v1M8 18h8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  wifi: '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2-1.6M12 20h.01"/>',
  down: '<path d="M3 3v18h18"/><path d="m7 10 4 4 3-3 5 5"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5L22 14l-8 8-2.4-2.4L4 12l2.3-2.3a4 4 0 0 0 5 0z" transform="scale(.9) translate(1 1)"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="M12 8v4M12 15h.01"/>',
  truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M9 15l2 2 4-4"/>',
  dots: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.8"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  bellOn: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" fill="currentColor"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  luz: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  flip: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>'
};
const ico = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ""}</svg>`;
const CATSTY = { "Falla técnica": ["wrench", "--c1"], "Medios de pago": ["card", "--c2"], "Desabastecimiento": ["box", "--c3"], "Sin conexión / telemetría": ["wifi", "--c4"], "Energía": ["zap", "--c5"], "Vandalismo": ["shield", "--c6"], "Retiro / traslado": ["truck", "--c7"], "Mantenimiento preventivo": ["cal", "--c8"], "Otro": ["dots", "--c9"] };
// Mantenimiento preventivo: solicitud programada, no es falla y no descuenta disponibilidad
const isPrev = i => i.impact === 'preventivo';
const isDown = i => i.impact !== 'parcial' && i.impact !== 'preventivo';
// Repuestos enviados por novedad: cada envío queda pendiente hasta recibir el repuesto dañado (legalizar)
const cityOf = r => (S.cities && S.cities[r]) || 'Sin ciudad asignada';
const allParts = () => S.inc.flatMap(i => (i.parts || []).map(p => ({ ...p, inc: i })));
const dayFmt = ms => ms ? new Date(ms).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
const todayInput = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
document.head.insertAdjacentHTML('beforeend', '<style>.p-pv{background:color-mix(in srgb,var(--c8) 14%,transparent);color:var(--c8)}.segb.prev{grid-column:1/-1}.segb.on.prev{background:color-mix(in srgb,var(--c8) 12%,transparent);border-color:var(--c8);color:var(--c8)}.parts{display:flex;flex-direction:column;gap:8px;margin:6px 0 10px}.part{display:flex;gap:10px;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:12px;padding:10px 12px}.part .d{font-size:12px;color:var(--mut)}</style>');
const stCol = v => v >= .98 ? "var(--ok)" : v >= .95 ? "var(--warn)" : "var(--bad)";

/* ===================== API ===================== */
async function api(action, data = {}, timeout = 60000) {
  if (!CFG.API_URL || !/^https?:\/\//.test(CFG.API_URL)) { const e = new Error('Falta configurar el enlace de Apps Script en config.js'); e.code = 'cfg'; throw e; }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  let r;
  try {
    r = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action, token: S.token, ...data }), signal: ctl.signal });
  } catch (e) { const x = new Error('Sin conexión'); x.code = 'net'; throw x; }
  finally { clearTimeout(t); }
  let j;
  try { j = await r.json(); } catch (e) { const x = new Error('Respuesta no válida del servidor'); x.code = 'net'; throw x; }
  if (!j.ok) {
    if (j.code === 'auth' && action !== 'login') logout(j.error);
    const x = new Error(j.error || 'Error'); x.code = j.code; throw x;
  }
  return j;
}

/* ===================== Toast / sonido / alertas ===================== */
function toast(html, opts = {}) {
  const el = document.createElement('div');
  el.className = 'tst' + (opts.alert ? ' alert' : '');
  el.innerHTML = html;
  el.onclick = () => { el.remove(); opts.onclick && opts.onclick(); };
  $('toast').appendChild(el);
  setTimeout(() => el.remove(), opts.ms || 5000);
}
let actx = null;
function beep() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    [0, .18].forEach(d => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; o.type = 'sine';
      g.gain.setValueAtTime(.0001, actx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(.25, actx.currentTime + d + .02);
      g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + d + .15);
      o.connect(g).connect(actx.destination); o.start(actx.currentTime + d); o.stop(actx.currentTime + d + .16);
    });
  } catch (e) { }
  try { navigator.vibrate && navigator.vibrate([180, 80, 180]); } catch (e) { }
}
async function sysNotify(title, body, id) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: id, renotify: true, data: { url: './#inc=' + id } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return reg.showNotification(title, opts);
  } catch (e) { }
  try { new Notification(title, opts); } catch (e) { }
}
function updateBell() {
  const b = $('bBell');
  if (isOp() || !('Notification' in window)) { b.hidden = true; return; }
  b.hidden = false;
  const on = Notification.permission === 'granted';
  b.innerHTML = ico(on ? 'bellOn' : 'bell', 18) + `<span class="hidem">${on ? '' : 'Alertas'}</span>`;
  b.title = on ? 'Alertas activadas en este dispositivo' : 'Activar alertas de nuevos reportes';
}
$('bBell').onclick = async () => {
  if (Notification.permission === 'granted') { toast('Las alertas ya están activas en este dispositivo.'); beep(); return; }
  if (Notification.permission === 'denied') { toast('Las alertas están bloqueadas. Actívalas en la configuración del navegador para este sitio.'); return; }
  const p = await Notification.requestPermission();
  updateBell();
  if (p === 'granted') { toast('Alertas activadas. Te avisaremos cada vez que llegue un reporte.'); beep(); }
};

/* ===================== Instalación (PWA) ===================== */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('bInstall').hidden = false; $('lInstall').hidden = false; });
window.addEventListener('appinstalled', () => { deferredInstall = null; $('bInstall').hidden = true; $('lInstall').hidden = true; toast('App instalada. Ya la tienes en tu pantalla de inicio.'); });
async function doInstall() {
  if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('bInstall').hidden = true; $('lInstall').hidden = true; }
}
$('bInstall').onclick = doInstall; $('lInstall').onclick = doInstall;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'open') { const u = new URL(e.data.url); location.hash = u.hash || '#'; } });
}

/* ===================== Sesión ===================== */
async function showLogin(msg) {
  $('app').hidden = true; $('login').hidden = false;
  $('lErr').textContent = msg || '';
  if (isIOS && !standalone) $('lErr').innerHTML = (msg ? esc(msg) + '<br>' : '') + '<span class="mut">Para instalarla en iPhone: botón Compartir → “Agregar a inicio”.</span>';
  try {
    const j = await api('users');
    const last = localStorage.getItem('mv_last') || '';
    $('lName').innerHTML = '<option value="">Selecciona tu nombre…</option>' + j.users.map(u => `<option ${u === last ? 'selected' : ''}>${esc(u)}</option>`).join('');
  } catch (e) {
    $('lName').innerHTML = '<option value="">—</option>';
    $('lErr').textContent = e.code === 'cfg' ? e.message : 'No hay conexión con el servidor. Revisa tu señal e intenta de nuevo.';
  }
}
$('lGo').onclick = async () => {
  const name = $('lName').value, pin = $('lPin').value.trim();
  if (!name || !pin) { $('lErr').textContent = 'Selecciona tu nombre y escribe tu PIN.'; return; }
  $('lGo').disabled = true; $('lErr').textContent = '';
  try {
    const j = await api('login', { name, pin });
    S.token = j.token; S.user = j.user;
    localStorage.setItem('mv_token', j.token); localStorage.setItem('mv_user', JSON.stringify(j.user)); localStorage.setItem('mv_last', name);
    $('lPin').value = '';
    start();
  } catch (e) { $('lErr').textContent = e.message; }
  finally { $('lGo').disabled = false; }
};
$('lPin').addEventListener('keydown', e => { if (e.key === 'Enter') $('lGo').click(); });
function logout(msg) {
  S.token = null; S.user = null; S.loaded = false; S.rev = null;
  ['mv_token', 'mv_user', 'mv_cache'].forEach(k => localStorage.removeItem(k));
  try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) { }
  showLogin(typeof msg === 'string' ? msg : '');
}
$('bOut').onclick = () => { if (confirm('¿Cerrar sesión en este dispositivo?')) logout(); };

/* ===================== Navegación ===================== */
const CRMV = [['crm', 'Tablero', 'grid'], ['leads', 'Leads', 'brief']];
const COLV_OP = [['colecta', 'Mi colecta', 'cash', 1]], COLV_PROG = [['programar', 'Programación', 'cal']], COLV_ADM = [['colmaq', 'Máquinas colecta', 'machine']];
const AUDV = [['auditoria', 'Auditoría', 'shield'], ['consig', 'Consignaciones', 'check'], ['difs', 'Diferencias', 'cash'], ['ventas', 'Ventas', 'chart'], ['faltantes', 'Faltantes', 'alert']];
const VMOD = { crm: 'crm', leads: 'crm', colecta: 'col', programar: 'col', colmaq: 'col', auditoria: 'aud', consig: 'aud', difs: 'aud', ventas: 'aud', faltantes: 'aud' };
const modOf = v => VMOD[v] || 'tec';
const MODS = { tec: { n: 'Técnico', s: 'Módulo Técnico', i: 'gear', home: 'tablero' }, crm: { n: 'Comercial · CRM', s: 'Módulo Comercial · CRM', i: 'brief', home: 'crm' }, col: { n: 'Servicios y Colectas', s: 'Módulo Servicios y Colectas', i: 'cash', home: 'colecta' }, aud: { n: 'Auditoría de Colectas', s: 'Módulo Auditoría de Colectas', i: 'shield', home: 'auditoria' } };
const modHome = m => (views().find(v => modOf(v[0]) === m) || [MODS[m].home])[0];
function views() {
  if (isCom()) return CRMV;
  if (role() === 'auditor') return AUDV;
  if (isOp()) return [['servicios', 'Mis servicios', 'wrench'], ['reportar', 'Reportar', 'camera', 1], ['mis', 'Mis reportes', 'list']].concat(COLV_OP);
  if (isTech()) return [['servicios', 'Mis servicios', 'wrench'], ['reportar', 'Reportar', 'camera', 1], ['maquinas', 'Máquinas', 'machine']];
  const v = [['tablero', 'Tablero', 'grid'], ['priorizar', 'Priorizar', 'flag'], ['reportar', 'Reportar', 'camera', 1], ['novedades', 'Novedades', 'list'], ['maquinas', 'Máquinas', 'machine']];
  return role() === 'admin' ? v.concat(CRMV, COLV_PROG, COLV_ADM, AUDV) : v.concat(COLV_PROG);
}
function buildNav() {
  const V = views();
  navRender();
  $('uName').textContent = S.user.name; $('uRole').textContent = ROLE[S.user.role] || '';
  $('bOut').innerHTML = ico('out', 18);
  $('bNew').innerHTML = ico('plus', 16) + ' Reportar novedad';
  $('bNew').hidden = !isMgr();
  $('bImp').hidden = role() !== 'admin';
  updateBell();
}
function navRender() {
  const cur = curView(), mod = modOf(cur), V = views().filter(v => modOf(v[0]) === mod);
  const mods = [...new Set(views().map(v => modOf(v[0])))];
  if (!$('modsCss')) document.head.insertAdjacentHTML('beforeend', `<style id="modsCss">
    nav.top{flex-wrap:nowrap}nav.top a{padding:7px 10px;white-space:nowrap}.brand h1{white-space:nowrap}
    .brand h1 small{display:block}
    #rail{position:fixed;left:0;top:0;bottom:0;width:92px;z-index:30;background:var(--card);border-right:1px solid var(--line);display:flex;flex-direction:column;align-items:stretch;padding:14px 8px;gap:6px;box-shadow:2px 0 10px rgba(0,0,0,.03)}
    #rail .rt{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);text-align:center;padding:4px 0 8px;border-bottom:1px solid var(--line);margin-bottom:4px}
    #rail a{display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 4px;border-radius:12px;color:var(--mut);text-decoration:none;font-weight:650;font-size:12px;text-align:center;position:relative}
    #rail a:hover{background:var(--acc2)}
    #rail a.on{background:var(--acc2);color:var(--acc)}
    #rail a.on:before{content:"";position:absolute;left:-8px;top:10px;bottom:10px;width:4px;border-radius:0 4px 4px 0;background:var(--acc)}
    #rail .rl{font-weight:650}#rail .rl i{display:block;font-style:normal}
    #rail .ri{display:inline-flex;padding:8px;border-radius:10px;background:color-mix(in srgb,currentColor 10%,transparent)}
    body.has-rail{padding-left:92px}
    @media (max-width:860px){
      body.has-rail{padding-left:0}
      #rail{top:auto;right:auto;bottom:auto;position:static;width:auto;flex-direction:row;padding:6px 16px 8px;border-right:0;box-shadow:none;background:transparent}
      #rail .rt{display:none}
      #rail a{flex:1;flex-direction:row;justify-content:center;padding:8px;border:1px solid var(--line);background:var(--card)}
      #rail a.on:before{display:none}
      #rail .ri{padding:0;background:none}#rail .rl i{display:inline}
      .hw{flex-wrap:nowrap}.brand{flex:1 1 0;min-width:0}.brand h1{overflow:hidden;text-overflow:ellipsis;font-size:14px}.hact{margin-left:auto;flex:0 0 auto}
    }
  </style>`);
  const h1 = document.querySelector('.brand h1');
  if (h1) h1.innerHTML = `Gestión Mundo Vending<small>${MODS[mod].s}</small>`;
  document.title = 'Gestión Mundo Vending · ' + MODS[mod].n;
  let box = $('rail');
  if (mods.length > 1) {
    if (!box) {
      box = document.createElement('aside'); box.id = 'rail'; box.setAttribute('aria-label', 'Módulos');
      if (matchMedia('(max-width:860px)').matches) document.querySelector('header').insertAdjacentElement('beforeend', box); else document.body.prepend(box);
      document.body.classList.add('has-rail');
    }
    box.innerHTML = `<div class="rt">Módulos</div>` + mods.map(m => `<a href="#${modHome(m)}" class="${m === mod ? 'on' : ''}" title="Módulo ${MODS[m].n}"><span class="ri">${ico(MODS[m].i, 22)}</span><b class="rl">${{ tec: 'Técnico', crm: 'Comercial <i>CRM</i>', col: 'Servicios <i>y Colectas</i>', aud: 'Auditoría <i>Colectas</i>' }[m]}</b></a>`).join('');
  } else if (box) { box.remove(); document.body.classList.remove('has-rail'); }
  const sig = mod + '|' + V.length;
  if ($('navTop').dataset.sig === sig) return;
  $('navTop').dataset.sig = sig;
  $('navTop').innerHTML = V.filter(v => !(isMgr() && v[0] === 'reportar')).map(([v, l, i]) => `<a href="#${v}" data-v="${v}">${ico(i, 16)}${l}${v === 'priorizar' ? ' <span class="pill p-b nPri" hidden></span>' : ''}</a>`).join('');
  $('navBot').innerHTML = V.map(([v, l, i, main]) => `<a href="#${v}" data-v="${v}" class="${main ? 'main' : ''}">${ico(i, main ? 24 : 20)}<span>${l}</span>${v === 'priorizar' ? '<span class="pill p-b nPri" hidden></span>' : ''}</a>`).join('');
  document.querySelectorAll('.nPri').forEach(x => { const np = S.inc.filter(i => i.status !== 'Cerrada' && !i.assignedTo).length; x.hidden = !np || !isMgr(); x.textContent = np; });
}
function curView() {
  let h = (location.hash || '').slice(1); if (h === 'comercial') h = 'crm';
  const V = views().map(v => v[0]);
  return V.includes(h) ? h : V[0];
}
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#inc=(.+)$/);
  if (m) { const id = decodeURIComponent(m[1]); history.replaceState(null, '', '#' + curViewDefault()); render(); setTimeout(() => openInc(id), 50); return; }
  render();
});
function curViewDefault() { return views()[0][0]; }

/* ===================== Datos ===================== */
function applyData(j) {
  S.machines = j.machines || []; S.inc = j.inc || []; S.techs = j.techs || []; S.cities = j.cities || S.cities || {}; S.rev = j.rev;
  // Códigos siempre como texto (la hoja puede guardar 220 como número) y cada novedad enlazada a su máquina
  S.machines.forEach(m => { m.id = String(m.id == null ? '' : m.id).trim(); m.asset = String(m.asset == null ? '' : m.asset).trim(); });
  const nk = v => String(v == null ? '' : v).trim().toLowerCase(), ix = {};
  const nmk = v => String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  S.machines.forEach(m => { ix['i:' + nk(m.id)] = m.id; if (m.asset && !ix['a:' + nk(m.asset)]) ix['a:' + nk(m.asset)] = m.id; if (m.name && !ix['n:' + nmk(m.name)]) ix['n:' + nmk(m.name)] = m.id; });
  // Un mismo número puede ser el System ID de una máquina y el número de activo de otra: el nombre de la novedad decide
  S.inc.forEach(i => {
    const a = nk(i.asset), byId = ix['i:' + a], byAs = ix['a:' + a], byS = /^s\d+$/.test(a) ? ix['i:' + a.slice(1)] : null, byN = ix['n:' + nmk(i.machine)], numN = (String(i.machine || '').match(/^\s*(\d+)/) || [])[1];
    i.mid = (byN && (byN === byId || byN === byAs || byN === byS)) ? byN : (byId && byAs && byId !== byAs) ? (byN || (numN === a ? byAs : byId)) : byId || byAs || byS || byN || String(i.asset == null ? '' : i.asset).trim();
  });
  if (j.me) { S.user = { ...S.user, ...j.me }; localStorage.setItem('mv_user', JSON.stringify(S.user)); }
  S.snapMs = Math.max(0, ...S.machines.map(m => m.lastCommMs || 0)) || null;
  S.loaded = true;
}
async function refresh(force) {
  if (S.busy || !S.token) return;
  S.busy = true;
  try {
    const j = await api('data', { rev: force ? null : S.rev });
    setOnline(true);
    if (!j.same) {
      applyData(j);
      try { localStorage.setItem('mv_cache', JSON.stringify({ machines: j.machines, inc: j.inc, techs: j.techs, cities: j.cities, rev: j.rev, at: Date.now() })); } catch (e) { }
      fillFilters(); detectNew(); render();
    }
  } catch (e) {
    if (e.code === 'net') setOnline(false);
    else if (e.code !== 'auth') console.warn(e);
  } finally { S.busy = false; }
  flushQueue();
}
function setOnline(on) { S.online = on; $('net').classList.toggle('on', !on); }
window.addEventListener('online', () => { refresh(true); });
window.addEventListener('offline', () => setOnline(false));
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// Detección de reportes nuevos (alerta en pantalla + sonido + notificación del sistema)
function detectNew() {
  const me = S.user.name;
  if (isMgr()) {
    const key = 'mv_seen_' + me, seen = +localStorage.getItem(key) || 0;
    const mx = Math.max(0, ...S.inc.map(i => i.createdMs || 0));
    if (seen) {
      const nw = S.inc.filter(i => i.createdMs > seen && i.reportedBy !== me).sort((a, b) => a.createdMs - b.createdMs);
      if (nw.length > 3) { alertMsg(`${nw.length} reportes nuevos`, 'Revisa la pestaña Priorizar', nw[nw.length - 1].id); }
      else nw.forEach(i => alertMsg(`${isPrev(i) ? '🔵 Mantenimiento preventivo' : i.impact === 'parcial' ? '🟠 Opera con falla' : '🔴 Fuera de servicio'} · ${i.machine}`, `${i.category} — ${i.description || ''} (${i.reportedBy})`, i.id));
    }
    localStorage.setItem(key, Math.max(seen, mx));
  }
  if (!isMgr()) {
    const key = 'mv_seenA_' + me, seen = +localStorage.getItem(key) || 0;
    const mine = S.inc.filter(i => i.assignedTo === me && i.status !== 'Cerrada');
    const mx = Math.max(0, ...mine.map(i => i.assignedMs || 0));
    if (seen) mine.filter(i => i.assignedMs > seen).forEach(i => alertMsg(`Servicio asignado · ${i.machine}`, `${i.priority ? 'Prioridad ' + i.priority + ' · ' : ''}${i.category}`, i.id));
    localStorage.setItem(key, Math.max(seen, mx || 1));
  }
  const pend = isMgr() ? S.inc.filter(i => i.status !== 'Cerrada' && !i.assignedTo).length : S.inc.filter(i => i.assignedTo === me && i.status !== 'Cerrada').length;
  try { pend ? navigator.setAppBadge?.(pend) : navigator.clearAppBadge?.(); } catch (e) { }
}
function alertMsg(title, body, id) {
  toast(`<b>${esc(title)}</b><br>${esc(body)}`, { alert: true, ms: 9000, onclick: () => openInc(id) });
  beep();
  if (document.hidden || !document.hasFocus()) sysNotify(title, body, id);
}

/* ===================== Cola sin conexión (IndexedDB) ===================== */
const Q = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('mv', 1); r.onupgradeneeded = () => r.result.createObjectStore('q', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async run(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('q', mode), rq = fn(t.objectStore('q')); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }); },
  add(x) { return this.run('readwrite', s => s.put(x)); },
  all() { return this.run('readonly', s => s.getAll()); },
  del(id) { return this.run('readwrite', s => s.delete(id)); }
};
let flushing = false;
async function flushQueue() {
  if (flushing || !S.token || !navigator.onLine) return;
  flushing = true;
  try {
    const items = await Q.all();
    for (const it of items) {
      try {
        await sendItem(it);
        await Q.del(it.id);
        toast(`Reporte pendiente enviado: <b>${esc(it.label || '')}</b>`);
        S.rev = null;
      } catch (e) { if (e.code === 'net') break; if (e.code === 'val') { await Q.del(it.id); toast('Un reporte pendiente no se pudo enviar: ' + esc(e.message), { alert: true }); } }
    }
    updateQueueInfo();
    if (items.length) refresh(true);
  } catch (e) { } finally { flushing = false; }
}
async function sendItem(it, progress) {
  it.uploaded = it.uploaded || [];
  for (let k = 0; k < it.media.length; k++) {
    if (it.uploaded[k]) continue;
    progress && progress(k + 1, it.media.length);
    const m = it.media[k];
    const r = await api('upload', { b64: await blobToB64(m.blob), mime: m.mime, kind: m.kind, asset: it.rep.asset }, 240000);
    it.uploaded[k] = { id: r.id, kind: m.kind };
    try { await Q.run('readonly', s => s.get(it.id)) && await Q.add(it); } catch (e) { }
  }
  return api(it.op || 'report', { ...it.rep, media: it.uploaded });
}
function blobToB64(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
}
async function updateQueueInfo() {
  const el = $('qInfo'); if (!el) return;
  let n = 0; try { n = (await Q.all()).length; } catch (e) { }
  el.innerHTML = n ? `<div class="banner">${n === 1 ? 'Hay 1 reporte guardado' : `Hay ${n} reportes guardados`} sin enviar. Se enviarán solos cuando haya señal. <button class="lnk" id="qRetry">Reintentar ahora</button></div>` : '';
  $('qRetry') && ($('qRetry').onclick = () => flushQueue());
}

/* ===================== Cámara (solo captura en vivo) ===================== */
const Cam = { stream: null, facing: 'environment', mode: 'photo', rec: null, chunks: [], t0: 0, timer: null, result: null, resolve: null, label: '', turno: 0, luz: false, ocupada: false };
function openCamera(mode, label) {
  return new Promise(resolve => {
    Cam.mode = mode; Cam.label = label || ''; Cam.resolve = resolve; Cam.result = null; Cam.ocupada = false;
    if (!navigator.mediaDevices?.getUserMedia) return fallbackCapture(mode, resolve);
    $('cam').hidden = false; $('camPrev').hidden = true;
    $('camShot').className = 'shot' + (mode === 'video' ? ' vid' : '');
    $('camT').textContent = mode === 'video' ? `Video · máx. ${MAX_VIDEO_S} s` : 'Foto';
    $('camT').classList.remove('rec');
    $('camHint').textContent = mode === 'video' ? 'Toca el botón rojo para grabar' : 'Enfoca la falla y toca el botón';
    $('camFlip').innerHTML = ico('flip', 22); $('camX').innerHTML = ico('x', 22);
    startStream();
  });
}
async function startStream() {
  stopStream();
  const turno = ++Cam.turno;
  const v = Cam.mode === 'video';
  const video = { facingMode: { ideal: Cam.facing }, width: { ideal: v ? 1280 : 1920 }, height: { ideal: v ? 720 : 1080 } };
  try {
    try { Cam.stream = await navigator.mediaDevices.getUserMedia({ video, audio: v }); }
    catch (e) { if (v && e.name !== 'NotAllowedError') Cam.stream = await navigator.mediaDevices.getUserMedia({ video, audio: false }); else throw e; }
    // Si cerraron la cámara mientras cargaba, se apaga para que no quede abierta.
    if (turno !== Cam.turno || !Cam.resolve) { const s = Cam.stream; Cam.stream = null; s && s.getTracks().forEach(t => t.stop()); return; }
    $('camV').srcObject = Cam.stream;
    setupLuz();
    $('camV').style.transform = Cam.facing === 'user' ? 'scaleX(-1)' : '';
  } catch (e) {
    if (turno !== Cam.turno || !Cam.resolve) return;
    const resolver = Cam.resolve, usarRespaldo = !['NotAllowedError', 'NotFoundError', 'OverconstrainedError'].includes(e.name);
    if (usarRespaldo) Cam.resolve = null;
    closeCamera();
    if (e.name === 'NotAllowedError') toast('Debes permitir el acceso a la cámara para tomar la evidencia. Revisa los permisos del navegador.', { alert: true, ms: 8000 });
    else if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') toast('No se encontró una cámara en este dispositivo.', { alert: true });
    else fallbackCapture(Cam.mode, resolver);
  }
}
function stopStream() { if (Cam.stream) { Cam.stream.getTracks().forEach(t => t.stop()); Cam.stream = null; } }
function closeCamera(result) {
  Cam.turno++; Cam.ocupada = false;
  clearInterval(Cam.timer);
  try { Cam.rec && Cam.rec.state !== 'inactive' && Cam.rec.stop(); } catch (e) { }
  Cam.rec = null;
  stopStream(); $('cam').hidden = true; $('camMedia').innerHTML = '';
  const r = Cam.resolve; Cam.resolve = null; r && r(result || null);
}
// Linterna: solo aparece en los celulares y navegadores que la permiten.
function setupLuz() {
  let b = $('camLuz');
  if (!b) {
    b = document.createElement('button'); b.id = 'camLuz'; b.type = 'button'; b.className = 'side'; b.innerHTML = ico('luz', 22);
    b.setAttribute('aria-label', 'Linterna'); b.onclick = toggleLuz;
    document.querySelector('.cambot span').appendChild(b);
  }
  Cam.luz = false; b.style.background = ''; b.style.color = '';
  let ok = false; try { ok = !!Cam.stream.getVideoTracks()[0].getCapabilities().torch; } catch (e) { }
  b.style.display = ok ? '' : 'none';
}
async function toggleLuz() {
  const t = Cam.stream?.getVideoTracks()[0], b = $('camLuz'); if (!t) return;
  try { await t.applyConstraints({ advanced: [{ torch: !Cam.luz }] }); Cam.luz = !Cam.luz; b.style.background = Cam.luz ? '#fff' : ''; b.style.color = Cam.luz ? '#000' : ''; }
  catch (e) { toast('No se pudo usar la linterna en este celular.'); }
}
// Si el celular apagó la cámara al cambiar de aplicación, se vuelve a encender al regresar.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('cam').hidden || !Cam.resolve || !$('camPrev').hidden || Cam.rec) return;
  const t = Cam.stream?.getVideoTracks()[0]; if (t && t.readyState === 'ended') startStream();
});
$('camX').onclick = () => closeCamera();
$('camFlip').onclick = () => { if (Cam.rec) return; Cam.facing = Cam.facing === 'environment' ? 'user' : 'environment'; startStream(); };
$('camShot').onclick = () => Cam.mode === 'photo' ? takeNovPhoto() : toggleRec();
$('camRetry').onclick = () => { if (Cam.result?.url) URL.revokeObjectURL(Cam.result.url); Cam.result = null; $('camPrev').hidden = true; $('camMedia').innerHTML = ''; };
$('camUse').onclick = () => closeCamera(Cam.result);

function stampText() {
  return [new Date().toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), Cam.label, S.user?.name].filter(Boolean).join(' · ');
}
function drawToCanvas(src, w, h, mirror) {
  const max = 1600, sc = Math.min(1, max / Math.max(w, h)), cw = Math.round(w * sc), ch = Math.round(h * sc);
  const cv = $('camCv'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  if (mirror) { g.translate(cw, 0); g.scale(-1, 1); }
  g.drawImage(src, 0, 0, cw, ch);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const fs = Math.max(14, Math.round(cw / 48)), pad = Math.round(fs * .6);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, ch - fs * 2.6, cw, fs * 2.6);
  g.fillStyle = '#fff'; g.font = `600 ${fs}px system-ui, sans-serif`; g.textBaseline = 'middle';
  g.fillText('Mundo Vending · Reporte de novedad', pad, ch - fs * 1.85);
  g.font = `${Math.round(fs * .85)}px system-ui, sans-serif`;
  g.fillText(stampText(), pad, ch - fs * .75);
  return cv;
}
function takeNovPhoto() {
  if (Cam.ocupada || !$('camPrev').hidden) return;
  const v = $('camV'); if (!v.videoWidth) { toast('La cámara todavía está cargando. Espera un segundo y vuelve a tocar el botón.'); return; }
  const turno = Cam.turno, falla = () => { Cam.ocupada = false; toast('No se pudo tomar la foto. Vuelve a tocar el botón.', { alert: true }); };
  Cam.ocupada = true;
  try {
    drawToCanvas(v, v.videoWidth, v.videoHeight, Cam.facing === 'user').toBlob(b => {
      if (turno !== Cam.turno) return;
      if (!b) return falla();
      Cam.ocupada = false;
      Cam.result = { kind: 'photo', blob: b, mime: 'image/jpeg', url: URL.createObjectURL(b) };
      $('camMedia').innerHTML = `<img src="${Cam.result.url}" alt="Foto tomada">`;
      $('camPrev').hidden = false;
      try { navigator.vibrate && navigator.vibrate(60); } catch (e) { }
    }, 'image/jpeg', .82);
  } catch (e) { falla(); }
}
function pickVideoMime() {
  const opts = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return (window.MediaRecorder && opts.find(t => MediaRecorder.isTypeSupported(t))) || '';
}
function toggleRec() {
  if (Cam.rec && Cam.rec.state === 'recording') { Cam.rec.stop(); return; }
  if (!window.MediaRecorder || !Cam.stream) { toast('Este dispositivo no permite grabar video desde la app. Toma fotos.', { alert: true }); return; }
  const mime = pickVideoMime();
  Cam.chunks = [];
  try { Cam.rec = new MediaRecorder(Cam.stream, { mimeType: mime || undefined, videoBitsPerSecond: 1500000, audioBitsPerSecond: 64000 }); }
  catch (e) { Cam.rec = new MediaRecorder(Cam.stream); }
  Cam.rec.ondataavailable = e => e.data.size && Cam.chunks.push(e.data);
  Cam.rec.onstop = () => {
    clearInterval(Cam.timer);
    $('camShot').className = 'shot vid'; $('camT').classList.remove('rec'); $('camFlip').disabled = false;
    if (!Cam.resolve) return;
    const type = (Cam.rec?.mimeType || mime || 'video/webm').split(';')[0];
    const b = new Blob(Cam.chunks, { type });
    if (b.size < 1000) { toast('El video quedó vacío, intenta de nuevo.'); return; }
    Cam.result = { kind: 'video', blob: b, mime: type, url: URL.createObjectURL(b), secs: Math.round((Date.now() - Cam.t0) / 1000) };
    $('camMedia').innerHTML = `<video src="${Cam.result.url}" controls playsinline autoplay></video>`;
    $('camPrev').hidden = false;
    Cam.rec = null;
  };
  Cam.rec.start(1000); Cam.t0 = Date.now();
  $('camShot').className = 'shot recording'; $('camT').classList.add('rec'); $('camFlip').disabled = true; $('camHint').textContent = '';
  const tick = () => {
    const s = Math.floor((Date.now() - Cam.t0) / 1000);
    $('camT').textContent = `● 0:${String(s).padStart(2, '0')} / 0:${MAX_VIDEO_S}`;
    if (s >= MAX_VIDEO_S && Cam.rec?.state === 'recording') Cam.rec.stop();
  };
  tick(); Cam.timer = setInterval(tick, 250);
}
// Respaldo para navegadores sin acceso directo a la cámara: abre la cámara del sistema (no la galería).
function fallbackCapture(mode, resolve) {
  const inp = $('camFallback');
  inp.value = ''; inp.accept = mode === 'video' ? 'video/*' : 'image/*'; inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return resolve(null);
    if (Date.now() - f.lastModified > 5 * 60 * 1000) { toast('Solo se permiten fotos o videos tomados en este momento.', { alert: true }); return resolve(null); }
    if (mode === 'photo') {
      const img = new Image(); img.src = URL.createObjectURL(f); await img.decode().catch(() => { });
      const cv = drawToCanvas(img, img.naturalWidth, img.naturalHeight, false);
      cv.toBlob(b => resolve({ kind: 'photo', blob: b, mime: 'image/jpeg', url: URL.createObjectURL(b) }), 'image/jpeg', .82);
    } else {
      if (f.size > 25 * 1024 * 1024) { toast('El video es muy pesado. Graba uno más corto (máx. 20 s).', { alert: true }); return resolve(null); }
      resolve({ kind: 'video', blob: f, mime: f.type || 'video/mp4', url: URL.createObjectURL(f) });
    }
  };
  inp.click();
}

/* ===================== Reportar novedad ===================== */
const R = { asset: '', cat: '', impact: '', when: 'now', media: [], q: '' };
const WHEN = [['now', 'Ahora'], ['1h', 'Hace 1 hora'], ['3h', 'Hace 3 horas'], ['am', 'Desde esta mañana'], ['x', 'Otra hora']];
function whenMs() {
  const now = Date.now();
  if (R.when === '1h') return now - H; if (R.when === '3h') return now - 3 * H;
  if (R.when === 'am') { const d = new Date(); d.setHours(6, 0, 0, 0); return Math.min(d.getTime(), now); }
  if (R.when === 'x') return fromLocalInput($('rWhenX').value) || now;
  return now;
}
function machineById(id) { return S.machines.find(m => m.id === String(id)); }
function recentIds() { return jparse(localStorage.getItem('mv_recent')) || []; }
function renderReport() {
  const el = $('v-reportar');
  if (el.dataset.ok) return;
  if (!el.dataset.ready) {
    el.dataset.ready = 1;
    el.innerHTML = `<div class="rep">
      <div id="qInfo"></div>
      <h2 class="rt">Reportar novedad</h2><p class="mut" style="margin:0 0 4px">Completa los pasos. La evidencia solo se puede tomar con la cámara en este momento.</p>
      <div class="step" id="st1"><div class="sl"><b>1</b> Máquina</div><div id="rMach"></div></div>
      <div class="step" id="st2"><div class="sl"><b>2</b> ¿Qué pasa?</div><div class="chips" id="rCats">${CATS.map(c => `<button class="chip" data-v="${esc(c)}">${ico((CATSTY[c] || CATSTY.Otro)[0], 16)}${esc(c)}</button>`).join('')}</div></div>
      <div class="step" id="st3"><div class="sl"><b>3</b> ¿La máquina está vendiendo?</div><div class="seg" id="rImp">
        <button class="segb bad" data-v="total">${ico('x', 22)}No vende<small>Fuera de servicio</small></button>
        <button class="segb warn" data-v="parcial">${ico('alert', 22)}Vende con falla<small>Funciona a medias</small></button>
        <button class="segb prev" data-v="preventivo">${ico('cal', 22)}Mantenimiento preventivo<small>Solicitud programada · no es una falla</small></button></div></div>
      <div class="step" id="st4"><div class="sl"><b>4</b> ¿Desde cuándo?</div><div class="chips" id="rWhen">${WHEN.map(([v, l]) => `<button class="chip" data-v="${v}">${l}</button>`).join('')}</div>
        <input type="datetime-local" id="rWhenX" class="inp" style="margin-top:10px" hidden></div>
      <div class="step" id="st5"><div class="sl"><b>5</b> Evidencia de la falla</div>
        <div class="ev" id="rEv"></div>
        <div class="evb"><button class="bigb" id="rPhoto">${ico('camera', 22)} Tomar foto</button><button class="bigb" id="rVideo">${ico('video', 22)} Grabar video</button></div>
        <p class="note">Hasta ${MAX_PHOTOS} fotos y 1 video de máximo ${MAX_VIDEO_S} segundos. No se pueden adjuntar archivos de la galería.</p></div>
      <div class="step" id="st6"><div class="sl"><b>6</b> Describe la falla</div><textarea id="rDesc" maxlength="1000" placeholder="Ej.: no recibe billetes, monedero atascado, pantalla apagada…"></textarea></div>
      <button class="pri send" id="rSend">Enviar reporte</button>
      <p class="err" id="rErr"></p>
      <p class="note" style="text-align:center">Versión ${APP_VERSION}</p>
    </div>`;
    $('rCats').onclick = e => { const b = e.target.closest('button'); if (b) { R.cat = b.dataset.v; if (R.cat === 'Mantenimiento preventivo') R.impact = 'preventivo'; else if (R.impact === 'preventivo') R.impact = ''; drawReport(); } };
    $('rImp').onclick = e => { const b = e.target.closest('button'); if (b) { R.impact = b.dataset.v; if (R.impact === 'preventivo') R.cat = 'Mantenimiento preventivo'; else if (R.cat === 'Mantenimiento preventivo') R.cat = ''; drawReport(); } };
    $('rWhen').onclick = e => { const b = e.target.closest('button'); if (b) { R.when = b.dataset.v; if (R.when === 'x' && !$('rWhenX').value) $('rWhenX').value = toLocalInput(Date.now() - H); drawReport(); } };
    $('rPhoto').onclick = async () => {
      if (R.media.filter(m => m.kind === 'photo').length >= MAX_PHOTOS) { toast(`Máximo ${MAX_PHOTOS} fotos.`); return; }
      const r = await openCamera('photo', machineById(R.asset)?.name); if (r) { R.media.push(r); drawReport(); }
    };
    $('rVideo').onclick = async () => {
      if (R.media.some(m => m.kind === 'video')) { toast('Solo se permite 1 video. Elimina el actual para grabar otro.'); return; }
      const r = await openCamera('video', machineById(R.asset)?.name); if (r) { R.media.push(r); drawReport(); }
    };
    $('rDesc').oninput = () => drawReport(true);
    $('rSend').onclick = sendReport;
  }
  drawReport();
  updateQueueInfo();
}
function drawReport(light) {
  const m = machineById(R.asset);
  if (!light) {
    if (m) {
      $('rMach').innerHTML = `<div class="msel">${ico('machine', 22)}<div><b>${esc(m.name)}</b><small>${esc(m.route)} · ${esc(m.location)}</small></div><button id="rChg">Cambiar</button></div>`;
      $('rChg').onclick = () => { R.asset = ''; drawReport(); setTimeout(() => $('rMq')?.focus(), 30); };
    } else {
      $('rMach').innerHTML = `<input id="rMq" class="inp" placeholder="Buscar por número, nombre o lugar" autocomplete="off" value="${esc(R.q)}"><div class="mlist" id="rML"></div>`;
      $('rMq').oninput = () => { R.q = $('rMq').value; drawMachineList(); };
      drawMachineList();
    }
    document.querySelectorAll('#rCats .chip').forEach(b => b.classList.toggle('on', b.dataset.v === R.cat));
    document.querySelectorAll('#rImp .segb').forEach(b => b.classList.toggle('on', b.dataset.v === R.impact));
    document.querySelectorAll('#rWhen .chip').forEach(b => b.classList.toggle('on', b.dataset.v === R.when));
    $('rWhenX').hidden = R.when !== 'x';
    $('rEv').innerHTML = R.media.map((x, k) => `<div class="evi">${x.kind === 'video' ? `<video src="${x.url}" muted playsinline></video><span class="tag">Video</span>` : `<img src="${x.url}" alt="">`}<button data-k="${k}" aria-label="Quitar">${ico('x', 16)}</button></div>`).join('');
    $('rEv').querySelectorAll('button').forEach(b => b.onclick = () => { const x = R.media.splice(+b.dataset.k, 1)[0]; URL.revokeObjectURL(x.url); drawReport(); });
  }
  const needMedia = isOp() && R.impact !== 'preventivo';
  const pv = R.impact === 'preventivo';
  $('st5').querySelector('.sl').innerHTML = `<b>5</b> ${pv ? 'Evidencia (opcional)' : 'Evidencia de la falla'}`;
  $('st6').querySelector('.sl').innerHTML = `<b>6</b> ${pv ? 'Describe el mantenimiento que se requiere' : 'Describe la falla'}`;
  const done = [!!m, !!R.cat, !!R.impact, true, R.media.length > 0 || !needMedia, $('rDesc').value.trim().length >= 5];
  done.forEach((d, k) => $('st' + (k + 1)).classList.toggle('done', d));
}
function drawMachineList() {
  const q = R.q.trim().toLowerCase(), el = $('rML');
  let L;
  if (!q) {
    const rec = recentIds().map(machineById).filter(Boolean);
    L = rec.length ? rec : [];
    el.innerHTML = (L.length ? '<div class="note" style="margin:0 0 4px">Usadas recientemente</div>' : `<div class="note">${S.machines.length ? `Escribe para buscar entre ${S.machines.length} máquinas` : 'Cargando máquinas…'}</div>`);
  } else {
    const words = q.split(/\s+/);
    L = S.machines.filter(m => { const t = [m.name, m.location, m.route, m.asset].join(' ').toLowerCase(); return words.every(w => t.includes(w)); })
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })).slice(0, 40);
    el.innerHTML = L.length ? '' : '<div class="note">No se encontró ninguna máquina.</div>';
  }
  el.insertAdjacentHTML('beforeend', L.map(m => `<button class="mitem" data-id="${esc(m.id)}">${esc(m.name)}<small>${esc(m.route)} · ${esc(m.location)}</small></button>`).join(''));
  el.querySelectorAll('.mitem').forEach(b => b.onclick = () => { R.asset = b.dataset.id; R.q = ''; drawReport(); });
}
async function sendReport() {
  const m = machineById(R.asset), desc = $('rDesc').value.trim(), err = t => { $('rErr').textContent = t; };
  if (!m) return err('Selecciona la máquina.');
  if (!R.cat) return err('Selecciona qué pasa con la máquina.');
  if (!R.impact) return err('Indica si la máquina está vendiendo o no.');
  if (isOp() && R.impact !== 'preventivo' && !R.media.length) return err('Toma al menos una foto o un video de la falla.');
  if (desc.length < 5) return err('Describe brevemente la falla.');
  const st = whenMs();
  if (st > Date.now() + 6e4) return err('La hora de inicio no puede estar en el futuro.');
  err('');
  const item = {
    id: uid(), op: 'report', label: m.name, createdAt: Date.now(),
    rep: { clientId: null, asset: m.id, category: R.cat, impact: R.impact, startMs: st, description: desc },
    media: R.media.map(x => ({ kind: x.kind, mime: x.mime, blob: x.blob }))
  };
  item.rep.clientId = item.id;
  const b = $('rSend'); b.disabled = true; b.textContent = 'Enviando…';
  try {
    await sendItem(item, (k, n) => { b.textContent = `Subiendo evidencia ${k} de ${n}…`; });
    finishReport(m, false);
    S.rev = null; refresh(true);
  } catch (e) {
    if (e.code === 'net') {
      try { await Q.add(item); finishReport(m, true); } catch (x) { err('No hay señal y no se pudo guardar el reporte en el teléfono. Intenta de nuevo.'); }
    } else err(e.message);
  } finally { b.disabled = false; b.textContent = 'Enviar reporte'; }
}
function finishReport(m, queued) {
  const rec = [m.id, ...recentIds().filter(x => x !== m.id)].slice(0, 6);
  localStorage.setItem('mv_recent', JSON.stringify(rec));
  R.media.forEach(x => URL.revokeObjectURL(x.url));
  Object.assign(R, { asset: '', cat: '', impact: '', when: 'now', media: [], q: '' });
  const el = $('v-reportar'); el.dataset.ready = ''; el.dataset.ok = '1';
  el.innerHTML = `<div class="rep"><div class="ok-screen"><div class="okc">${ico(queued ? 'clock' : 'check', 44)}</div>
    <h2 style="font-size:20px">${queued ? 'Reporte guardado' : 'Reporte enviado'}</h2>
    <p class="mut">${queued ? 'No hay señal en este momento. El reporte quedó guardado en el teléfono y se enviará solo cuando vuelva la conexión.' : 'Gracias. El equipo de operaciones ya recibió la alerta de <b>' + esc(m.name) + '</b>.'}</p>
    <div class="act" style="justify-content:center"><button class="pri" id="okNew">Reportar otra novedad</button>${isOp() ? '<button id="okMine">Ver mis reportes</button>' : ''}</div></div></div>`;
  $('okNew').onclick = () => { el.innerHTML = ''; el.dataset.ok = ''; renderReport(); window.scrollTo(0, 0); };
  $('okMine') && ($('okMine').onclick = () => { location.hash = '#mis'; });
  window.scrollTo(0, 0);
}
$('bNew').onclick = () => { location.hash = '#reportar'; };

/* ===================== Cálculos de disponibilidad ===================== */
function period() {
  const v = $("per").value, now = Date.now(), d = new Date();
  if (v === "m0") return { a: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), b: now };
  if (v === "m1") return { a: new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), b: new Date(d.getFullYear(), d.getMonth(), 1).getTime() };
  const n = +v.slice(1); return { a: now - n * 24 * H, b: now };
}
function overlap(i, p) { const s = Math.max(i.startMs, p.a), e = Math.min(i.closedMs || Date.now(), p.b); return Math.max(0, e - s); }
function merged(list, p) {
  const iv = list.map(i => [Math.max(i.startMs, p.a), Math.min(i.closedMs || Date.now(), p.b)]).filter(x => x[1] > x[0]).sort((x, y) => x[0] - y[0]);
  let t = 0, cs = null, ce = null;
  for (const [s, e] of iv) { if (cs === null) { cs = s; ce = e; } else if (s <= ce) ce = Math.max(ce, e); else { t += ce - cs; cs = s; ce = e; } }
  if (cs !== null) t += ce - cs; return t;
}
const routeFilter = () => $("fRoute").value;
const machinesInScope = () => { const r = routeFilter(); return S.machines.filter(m => !r || m.route === r); };
const incInPeriod = p => { const r = routeFilter(); return S.inc.filter(i => (!r || i.route === r) && i.startMs < p.b && (!i.closedMs || i.closedMs > p.a)); };
function machineStats(p) {
  const by = {}; for (const i of incInPeriod(p)) (by[i.mid] || (by[i.mid] = [])).push(i);
  const span = p.b - p.a;
  return machinesInScope().map(m => {
    const L = by[m.id] || [];
    const down = merged(L.filter(isDown), p), deg = merged(L.filter(i => i.impact === "parcial"), p);
    const open = S.inc.filter(i => i.mid === m.id && i.status !== "Cerrada");
    const st = open.some(isDown) ? "down" : open.some(i => i.impact === "parcial") ? "deg" : open.some(isPrev) ? "prev" : "ok";
    return { m, n: L.length, down, deg, av: 1 - down / span, st, open };
  });
}
const noCom = m => m.lastCommMs && S.snapMs && S.snapMs - m.lastCommMs > 24 * H;

/* ===================== Render principal ===================== */
function setMsg(h) { $("msg").innerHTML = h; }
function render() {
  if (!S.user) return;
  const v = curView();
  if (v !== S.lastView && v === 'reportar' && $('v-reportar').dataset.ok) { $('v-reportar').dataset.ok = ''; $('v-reportar').innerHTML = ''; }
  S.lastView = v;
  navRender();
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  const md = modOf(v), sec = md === 'crm' ? 'comercial' : (md === 'col' || md === 'aud') ? 'col' : v;
  if ((md === 'col' || md === 'aud')) colShell();
  ['tablero', 'priorizar', 'novedades', 'maquinas', 'reportar', 'mis', 'servicios', 'comercial', 'col'].forEach(x => $('v-' + x) && ($('v-' + x).hidden = x !== sec));
  $('filters').hidden = !['tablero', 'priorizar', 'novedades', 'maquinas'].includes(v);
  const np = S.inc.filter(i => i.status !== 'Cerrada' && !i.assignedTo).length;
  document.querySelectorAll('.nPri').forEach(x => { x.hidden = !np || !isMgr(); x.textContent = np; });
  if (v === 'reportar') { setMsg(''); renderReport(); return; }
  if (sec === 'comercial') { setMsg(''); renderCrm(); return; }
  if (sec !== 'col') S.colV = '';
  if (sec === 'col') { setMsg(''); const ch = S.colV !== v; if (ch || !K$.d) { S.colV = v; renderCol(true); } loadCol(ch); return; }
  if (!S.loaded) { setMsg('<div class="empty">Cargando información…</div>'); return; }
  setMsg(!S.machines.length ? `<div class="banner">Aún no hay máquinas cargadas. ${role() === 'admin' ? 'Usa “Actualizar máquinas (CSV Parlevel)” en la pestaña Máquinas.' : 'Pide al administrador que cargue el listado de máquinas.'}</div>` : '');
  if (v === 'tablero') renderDash(); else if (v === 'priorizar') renderPri(); else if (v === 'novedades') renderInc();
  else if (v === 'maquinas') renderMq(); else if (v === 'mis') renderMine(); else if (v === 'servicios') renderServ();
}

/* ---------- Tablero ---------- */
function bars(el, rows, max, fmt, color) {
  if (!rows.length) { el.innerHTML = `<div class="empty">${ico("check", 28)}<div>Sin novedades en este periodo.</div></div>`; return; }
  el.innerHTML = rows.map((r, n) => `<div class="hb ${r.icon ? '' : 'noi'}" ${r.click ? `data-a="${esc(r.click)}" style="cursor:pointer"` : r.fn ? `data-f="${n}" style="cursor:pointer"` : ""} title="${esc(r.l)}: ${esc(fmt(r))}">${r.icon ? `<span class="ci" style="color:${r.col};background:color-mix(in srgb,${r.col} 14%,transparent)">${ico(r.icon, 15)}</span>` : ""}<span class="t">${esc(r.l)}</span><span class="tr"><span class="f" style="width:${max ? Math.max(2, r.v / max * 100) : 0}%;background:${r.col || (color ? color(r) : "var(--acc)")}"></span></span><span class="n">${fmt(r)}</span></div>`).join("");
  el.querySelectorAll("[data-a]").forEach(x => x.onclick = () => openMachine(x.dataset.a));
  el.querySelectorAll("[data-f]").forEach(x => x.onclick = () => rows[+x.dataset.f].fn());
}
// Detalle al tocar una barra: lista de novedades o de repuestos
function openIncList(t, sub, L) {
  L = L.slice().sort((a, b) => b.startMs - a.startMs);
  openDlg(t, sub, L.length ? `<div class="tl">${L.map(i => `<div class="it ${i.status === "Cerrada" ? "cl" : "op"}" data-i="${esc(i.id)}" style="cursor:pointer">
      <div>${statusPill(i.status)} ${impactPill(i)} <b>${esc(i.machine)}</b></div>
      <div class="mut" style="font-size:12px">${esc(i.route || "")} · ${esc(i.category)} · ${fmtD(i.startMs)} · ${i.closedMs ? "cerrada " + fmtD(i.closedMs) : "abierta hace " + fmtH((Date.now() - i.startMs) / H)} · Técnico: ${esc(i.assignedTo || "sin asignar")}</div>
      <div>${esc(i.description)}</div></div>`).join("")}</div>` : '<div class="empty">Sin novedades.</div>');
  $("dB").querySelectorAll(".it[data-i]").forEach(x => x.onclick = () => openInc(x.dataset.i));
}
function openPartList(t, sub, P) {
  P = P.slice().sort((a, b) => b.sentMs - a.sentMs);
  openDlg(t, sub, P.length ? `<div class="tw"><table><thead><tr><th>Enviado</th><th>Repuesto</th><th class="num">Cant.</th><th>Ruta</th><th>Máquina</th><th>Devuelve</th><th>Estado</th></tr></thead><tbody>${P.map(x => `<tr data-i="${esc(x.inc.id)}" style="cursor:pointer"><td>${dayFmt(x.sentMs)}</td><td class="wrap">${esc(x.name)}</td><td class="num">${esc(x.qty)}</td><td>${esc(x.inc.route)}</td><td class="wrap">${esc(x.inc.machine)}</td><td>${esc(x.owner || "—")}</td><td>${x.retMs ? '<span class="pill p-ok">Legalizado</span>' : '<span class="pill p-w">Pendiente</span>'}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">Sin repuestos.</div>');
  $("dB").querySelectorAll("tr[data-i]").forEach(x => x.onclick = () => openInc(x.dataset.i));
}
function ring(v, size, stroke, col, label, sub) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, o = c * (1 - Math.max(0, Math.min(1, v)));
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${o}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="${sub ? 47 : 52}%" text-anchor="middle" dominant-baseline="middle" font-size="${size / 6}" font-weight="750" fill="var(--ink)">${esc(label)}</text>${sub ? `<text x="50%" y="64%" text-anchor="middle" font-size="${size / 14}" fill="var(--mut)">${esc(sub)}</text>` : ""}</svg>`;
}
function donut(parts, size) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1, r = size / 2 - 12, c = 2 * Math.PI * r; let acc = 0;
  const segs = parts.filter(p => p.v > 0).map(p => { const len = c * p.v / tot, s = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.col}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${c}" stroke-dashoffset="${-acc}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${esc(p.l)}: ${p.v}</title></circle>`; acc += len; return s; }).join("");
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Estado actual de las máquinas"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="16"/>${segs}<text x="50%" y="47%" text-anchor="middle" dominant-baseline="middle" font-size="${size / 6}" font-weight="750" fill="var(--ink)">${parts.reduce((a, p) => a + p.v, 0)}</text><text x="50%" y="63%" text-anchor="middle" font-size="${size / 14}" fill="var(--mut)">máquinas</text></svg>`;
}
function trend(p) {
  const day = 24 * H, N = machinesInScope().length || 1, out = [];
  const start = new Date(p.a); start.setHours(0, 0, 0, 0);
  const r = routeFilter(), L = S.inc.filter(i => isDown(i) && (!r || i.route === r));
  const by = {}; for (const i of L) (by[i.mid] || (by[i.mid] = [])).push(i);
  for (let t = start.getTime(); t < p.b; t += day) {
    const q = { a: Math.max(t, p.a), b: Math.min(t + day, p.b) }; if (q.b <= q.a) continue;
    let d = 0; for (const a in by) d += merged(by[a], q);
    out.push({ t, v: 1 - d / (N * (q.b - q.a)), h: d / H });
  }
  return out;
}
function trendSvg(pts) {
  if (!pts.length) return '<div class="empty">Sin datos.</div>';
  const W = 1000, Hh = 190, pl = 40, pb = 24, pt = 10, lo = Math.min(.9, ...pts.map(x => x.v)), y = v => pt + (1 - (v - lo) / (1 - lo)) * (Hh - pt - pb), bw = Math.min(46, (W - pl - 6) / pts.length);
  const ticks = [lo, lo + (1 - lo) / 2, 1].map(v => `<line x1="${pl}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(v)}" text-anchor="end" dominant-baseline="middle" font-size="10" fill="var(--mut)">${Math.round(v * 100)}%</text>`).join("");
  const meta = .98 >= lo ? `<line x1="${pl}" x2="${W - 4}" y1="${y(.98)}" y2="${y(.98)}" stroke="var(--ok)" stroke-dasharray="4 4"/>` : "";
  const step = Math.ceil(pts.length / 12);
  const bs = pts.map((x, k) => { const X = pl + k * bw + 2, Y = y(x.v), dd = new Date(x.t); return `<rect x="${X}" y="${Y}" width="${Math.max(2, bw - 4)}" height="${Math.max(0, Hh - pb - Y)}" rx="3" fill="${stCol(x.v)}" opacity=".85"><title>${dd.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" })}: ${pct(x.v)} · ${fmtH(x.h)} fuera</title></rect>${k % step === 0 ? `<text x="${X + bw / 2 - 2}" y="${Hh - 8}" text-anchor="middle" font-size="10" fill="var(--mut)">${dd.getDate()}/${dd.getMonth() + 1}</text>` : ""}`; }).join("");
  return `<div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${Hh}" width="100%" style="min-width:560px" role="img" aria-label="Disponibilidad diaria">${ticks}${bs}${meta}</svg></div>`;
}
function renderDash() {
  const p = period(), ms = machineStats(p), span = p.b - p.a;
  const tot = ms.length, downH = ms.reduce((a, x) => a + x.down, 0) / H;
  const av = tot ? 1 - ms.reduce((a, x) => a + x.down, 0) / (tot * span) : 1;
  const incAll = incInPeriod(p), nPrevP = incAll.filter(isPrev).length, inc = incAll.filter(i => !isPrev(i)), closed = inc.filter(i => i.closedMs && i.closedMs >= p.a && i.closedMs <= p.b);
  const mttr = closed.length ? closed.reduce((a, i) => a + (i.closedMs - i.startMs), 0) / closed.length / H : null;
  const resp = inc.filter(i => i.assignedMs); const mtta = resp.length ? resp.reduce((a, i) => a + (i.assignedMs - i.startMs), 0) / resp.length / H : null;
  const open = S.inc.filter(i => i.status !== "Cerrada" && (!routeFilter() || i.route === routeFilter()));
  const unassigned = open.filter(i => !i.assignedTo).length;
  const nDown = ms.filter(x => x.st === "down").length, nDeg = ms.filter(x => x.st === "deg").length, nPrev = ms.filter(x => x.st === "prev").length, nOk = tot - nDown - nDeg - nPrev;
  const nocom = machinesInScope().filter(noCom).length;
  $("hero").innerHTML = `
    <div class="card hcard"><div class="ring">${ring(av, 150, 14, stCol(av), pct(av), "disponibilidad")}</div>
      <div><h2>Disponibilidad del periodo</h2><p class="big" style="color:${stCol(av)}">${av >= .98 ? "En meta" : av >= .95 ? "Cerca de la meta" : "Por debajo de la meta"}</p>
      <p class="mut" style="margin:0">${fmtH(downH)} fuera de servicio en ${tot} máquinas · meta 98 %</p></div></div>
    <div class="card hcard"><div class="ring">${donut([{ v: nOk, col: "var(--ok)", l: "Operativas" }, { v: nDeg, col: "var(--warn)", l: "Opera con falla" }, { v: nDown, col: "var(--bad)", l: "Fuera de servicio" }, { v: nPrev, col: "var(--c8)", l: "Mantenimiento preventivo" }], 150)}</div>
      <div><h2>Estado ahora</h2>
        <div class="lg" data-st="ok" role="button" tabindex="0" title="Ver estas máquinas" style="cursor:pointer"><i style="background:var(--ok)"></i><span style="text-decoration:underline dotted;text-underline-offset:3px">Operativas</span> <b>${nOk}</b></div>
        <div class="lg" data-st="deg" role="button" tabindex="0" title="Ver estas máquinas" style="cursor:pointer"><i style="background:var(--warn)"></i><span style="text-decoration:underline dotted;text-underline-offset:3px">Opera con falla</span> <b>${nDeg}</b></div>
        <div class="lg" data-st="down" role="button" tabindex="0" title="Ver estas máquinas" style="cursor:pointer"><i style="background:var(--bad)"></i><span style="text-decoration:underline dotted;text-underline-offset:3px">Fuera de servicio</span> <b>${nDown}</b></div>
        <div class="lg" data-st="prev" role="button" tabindex="0" title="Ver estas máquinas" style="cursor:pointer"><i style="background:var(--c8)"></i><span style="text-decoration:underline dotted;text-underline-offset:3px">Mantenimiento preventivo</span> <b>${nPrev}</b></div>
        ${nDown ? `<button class="lnk" id="hDown">Ver fuera de servicio →</button>` : ""}${nPrev ? `<button class="lnk" id="hPrev">Ver mantenimiento preventivo →</button>` : ""}</div></div>
    <div class="qa">
      <button class="tile t1" data-go="#reportar">${ico("plus", 22)}<span>Reportar novedad</span><small>Con foto o video</small></button>
      <button class="tile t2" data-go="#priorizar">${ico("flag", 22)}<span>Priorizar</span><small>${unassigned} pendiente${unassigned === 1 ? "" : "s"}</small></button>
      <button class="tile t3" data-go="#novedades">${ico("list", 22)}<span>Novedades</span><small>${open.length} abierta${open.length === 1 ? "" : "s"}</small></button>
      <button class="tile t4" data-go="#maquinas">${ico("search", 22)}<span>Buscar máquina</span><small>Historial</small></button>
    </div>`;
  $("hero").querySelectorAll("[data-go]").forEach(b => b.onclick = () => location.hash = b.dataset.go);
  $("hDown") && ($("hDown").onclick = () => { $("fState").value = "down"; location.hash = "#maquinas"; });
  $("hero").querySelectorAll(".lg[data-st]").forEach(x => x.onclick = x.onkeydown = e => { if (e.type === "keydown" && e.key !== "Enter") return; $("fState").value = x.dataset.st; $("fMq").value = ""; $("fType").value = ""; location.hash = "#maquinas"; });
  $("hPrev") && ($("hPrev").onclick = () => { $("fState").value = "prev"; location.hash = "#maquinas"; });
  const K = (ic, l, v, s, cls, go) => `<div class="card k"${go ? ` data-kgo="${go}" role="button" tabindex="0" title="Ver detalle" style="cursor:pointer"` : ""}><span class="ki" style="color:var(${cls || "--acc"});background:color-mix(in srgb,var(${cls || "--acc"}) 13%,transparent)">${ico(ic, 20)}</span><div><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div></div>`;
  $("kpis").innerHTML =
    K("down", "Tiempo fuera de servicio", fmtH(downH), `${inc.length} novedades en el periodo${nPrevP ? ` · ${nPrevP} mant. preventivo` : ""}`, "--acc", "novedades") +
    K("flag", "Por priorizar", unassigned, "reportes sin técnico", unassigned ? "--warn" : "--ok", "priorizar") +
    K("user", "Tiempo promedio de asignación", mtta == null ? "—" : fmtH(mtta), "del reporte al técnico", "--c4") +
    K("clock", "Tiempo promedio de solución", mttr == null ? "—" : fmtH(mttr), `${closed.length} cerradas en el periodo`, "--c8") +
    K("wifi", "Sin comunicación >24 h", nocom, "según último reporte Parlevel · ver máquinas", nocom ? "--warn" : "--ok", "nocom");
  $("kpis").querySelectorAll("[data-kgo]").forEach(c => c.onclick = c.onkeydown = e => {
    if (e.type === "keydown" && e.key !== "Enter") return;
    const g = c.dataset.kgo;
    if (g === "nocom") { $("fState").value = "nocom"; $("fMq").value = ""; $("fType").value = ""; location.hash = "#maquinas"; }
    else location.hash = "#" + g;
  });
  $("trend").innerHTML = trendSvg(trend(p));
  const cat = {}; for (const i of inc.filter(isDown)) cat[i.category] = (cat[i.category] || 0) + overlap(i, p);
  const cr = Object.entries(cat).map(([l, v]) => { const s = CATSTY[l] || CATSTY.Otro; return { l, v: v / H, icon: s[0], col: `var(${s[1]})` }; }).sort((a, b) => b.v - a.v);
  const ctot = cr.reduce((a, r) => a + r.v, 0);
  bars($("byCat"), cr, cr[0]?.v || 0, r => fmtH(r.v) + " · " + Math.round(r.v / ctot * 100) + "%");
  const rt = {}; for (const x of ms) { const r = x.m.route || "Sin ruta"; (rt[r] || (rt[r] = { d: 0, n: 0 })).d += x.down; rt[r].n++; }
  const rr = Object.entries(rt).map(([l, o]) => ({ l, v: 1 - o.d / (o.n * span) })).sort((a, b) => a.v - b.v);
  bars($("byRoute"), S.allRoutes ? rr : rr.slice(0, 8), 1, r => pct(r.v), r => stCol(r.v));
  if (rr.length > 8) { $("byRoute").insertAdjacentHTML("beforeend", `<button class="lnk" id="rAll">${S.allRoutes ? "Ver solo las 8 más bajas" : "Ver las " + rr.length + " rutas"} →</button>`); $("rAll").onclick = () => { S.allRoutes = !S.allRoutes; renderDash(); }; }
  const tm = ms.filter(x => x.down > 0).sort((a, b) => b.down - a.down).slice(0, 10).map(x => ({ l: x.m.name, v: x.down / H, click: x.m.id }));
  bars($("topDown"), tm, tm[0]?.v || 0, r => fmtH(r.v), () => "var(--bad)");
  const tc = {}; for (const i of open) { const t = i.assignedTo || "Por priorizar"; tc[t] = (tc[t] || 0) + 1; }
  const tr = Object.entries(tc).map(([l, v]) => ({ l, v, fn: () => openIncList(l === "Por priorizar" ? "Por priorizar" : "Servicios abiertos · " + l, `${v} ${v === 1 ? "servicio" : "servicios"}`, open.filter(i => (i.assignedTo || "Por priorizar") === l)) })).sort((a, b) => b.v - a.v);
  bars($("byTech"), tr, tr[0]?.v || 0, r => r.v + (r.v === 1 ? " servicio" : " servicios"), r => r.l === "Por priorizar" ? "var(--warn)" : "var(--acc)");
  const opL = S.inc.filter(i => i.createdMs >= p.a && i.createdMs <= p.b && (!routeFilter() || i.route === routeFilter()));
  const op = {}; for (const i of opL) { const k = i.reportedBy || "—"; op[k] = (op[k] || 0) + 1; }
  const orr = Object.entries(op).map(([l, v]) => ({ l, v, fn: () => openIncList("Reportes de " + l, `${v} ${v === 1 ? "reporte" : "reportes"} en el periodo`, opL.filter(i => (i.reportedBy || "—") === l)) })).sort((a, b) => b.v - a.v).slice(0, 10);
  bars($("byOp"), orr, orr[0]?.v || 0, r => r.v + (r.v === 1 ? " reporte" : " reportes"), () => "var(--c2)");
  const last = S.inc.slice().sort((a, b) => b.createdMs - a.createdMs).slice(0, 6);
  try { renderParts(p); } catch (e) { console.error('repuestos', e); }
  $("lastRep").innerHTML = last.length ? last.map(i => `<div class="hb noi" data-i="${esc(i.id)}" style="cursor:pointer;grid-template-columns:1fr auto"><span class="t">${impactDot(i)} <b>${esc(i.machine)}</b> <span class="mut">· ${esc(i.category)} · ${esc(i.reportedBy || '')}</span></span><span class="n">${fmtH((Date.now() - i.createdMs) / H)}</span></div>`).join("") : `<div class="empty">Aún no hay reportes.</div>`;
  $("lastRep").querySelectorAll("[data-i]").forEach(x => x.onclick = () => openInc(x.dataset.i));
}
const impactDot = i => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(${i.status === 'Cerrada' ? '--ok' : isPrev(i) ? '--c8' : i.impact === 'parcial' ? '--warn' : '--bad'})"></span>`;

/* ---------- Priorización ---------- */
const PRI = { Alta: 0, Media: 1, Baja: 2 };
const priPill = p => p ? `<span class="pill ${p === "Alta" ? "p-b" : p === "Media" ? "p-w" : "p-n"}">${esc(p)}</span>` : '<span class="mut">Sin priorizar</span>';
// Personas activas en la hoja Usuarios (técnicos, operadores y supervisores): se eligen de una lista, no se escriben.
const techList = () => [...new Set(S.techs)].sort((a, b) => a.localeCompare(b, 'es'));
const techOpts = (sel, empty) => `<option value="">${empty}</option>` + techList().map(t => `<option value="${esc(t)}"${t === sel ? ' selected' : ''}>${esc(t)}</option>`).join('') + (sel && !techList().includes(sel) ? `<option value="${esc(sel)}" selected>${esc(sel)} (no registrado)</option>` : '');
function renderPri() {
  if ($('dlg').open || $("tPri").contains(document.activeElement)) return;
  const r = routeFilter(), open = S.inc.filter(i => i.status !== "Cerrada" && (!r || i.route === r)), now = Date.now();
  const pend = open.filter(i => !i.assignedTo).sort((a, b) => (isPrev(a) - isPrev(b)) || (a.impact === "parcial") - (b.impact === "parcial") || a.startMs - b.startMs);
  const rep = a => S.inc.filter(x => (x.mid === a || x.asset === a) && x.startMs > now - 30 * 24 * H).length;
  const keep = {}; $("tPri").querySelectorAll("tr[data-i]").forEach(tr => { keep[tr.dataset.i] = {}; tr.querySelectorAll("[data-f]").forEach(x => { if ("value" in x && x.tagName !== "BUTTON") keep[tr.dataset.i][x.dataset.f] = x.value; }); });
  const opts = techOpts('', techList().length ? 'Seleccionar…' : 'No hay personas activas');
  $("tPri").innerHTML = pend.length ? pend.map(i => { const n = rep(i.mid); return `<tr data-i="${esc(i.id)}" style="cursor:default">
    <td>${fmtH((now - i.startMs) / H)}<div class="mut" style="font-size:11px">${fmtD(i.startMs)}</div></td>
    <td class="wrap">${esc(i.machine)}<div class="mut" style="font-size:11px">${esc(i.route)}</div></td>
    <td>${esc(i.category)}<div>${impactPill(i)}</div></td>
    <td class="wrap">${esc(i.description)}<div class="mut" style="font-size:11px">${esc(i.reportedBy || i.source || "")}</div></td>
    <td>${mediaCount(i)}</td>
    <td class="num">${n > 1 ? `<span class="pill p-w">${n}</span>` : n}</td>
    <td><select data-f="p"><option value="">—</option><option>Alta</option><option>Media</option><option>Baja</option></select></td>
    <td><select data-f="t" style="width:170px">${opts}</select></td>
    <td><input data-f="s" type="datetime-local" style="width:170px"></td>
    <td><button class="pri" data-f="go">Asignar</button> <button data-f="v">Ver</button></td></tr>`; }).join("")
    : `<tr><td colspan="10" class="empty">No hay reportes pendientes por priorizar.</td></tr>`;
  $("tPri").querySelectorAll("tr[data-i]").forEach(tr => {
    const id = tr.dataset.i, q = f => tr.querySelector(`[data-f="${f}"]`);
    for (const [f, v] of Object.entries(keep[id] || {})) if (q(f)) q(f).value = v;
    q("v").onclick = () => openInc(id);
    q("go").onclick = async () => {
      const p = q("p").value, t = q("t").value.trim(), s = fromLocalInput(q("s").value);
      if (!p || !t) { const f = !p ? "p" : "t"; q(f).focus(); q(f).style.borderColor = "var(--bad)"; return; }
      q("go").disabled = true;
      try { await api('update', { id, op: 'assign', priority: p, tech: t, scheduledMs: s }); toast(`Asignada a <b>${esc(t)}</b>`); await refresh(true); }
      catch (e) { q("go").disabled = false; toast(esc(e.code === 'net' ? 'Sin conexión. Intenta de nuevo.' : e.message), { alert: true }); }
    };
  });
  const asg = open.filter(i => i.assignedTo).sort((a, b) => (PRI[a.priority] ?? 3) - (PRI[b.priority] ?? 3) || (a.scheduledMs || a.assignedMs) - (b.scheduledMs || b.assignedMs));
  $("tAsg").innerHTML = asg.length ? asg.map(i => `<tr data-i="${esc(i.id)}"><td>${priPill(i.priority)}</td><td>${esc(i.assignedTo)}</td><td>${i.scheduledMs ? (i.scheduledMs < now ? `<span class="pill p-b">${fmtD(i.scheduledMs)}</span>` : fmtD(i.scheduledMs)) : "—"}</td><td class="wrap">${esc(i.machine)}</td><td>${esc(i.category)}</td><td class="num">${fmtH((now - i.startMs) / H)}</td><td class="num">${i.assignedMs ? fmtH((i.assignedMs - i.startMs) / H) : "—"}</td></tr>`).join("") : `<tr><td colspan="7" class="empty">No hay servicios en atención.</td></tr>`;
  $("tAsg").querySelectorAll("tr[data-i]").forEach(t => t.onclick = () => openInc(t.dataset.i));
}
const mediaCount = i => { const m = i.media || [], f = m.filter(x => x.kind === 'photo').length, v = m.length - f; return m.length ? `<span class="pill p-n">${f ? ico('camera', 12) + ' ' + f : ''}${f && v ? ' · ' : ''}${v ? ico('video', 12) + ' ' + v : ''}</span>` : '<span class="mut">—</span>'; };

/* ---------- Novedades ---------- */
function statusPill(s) { return `<span class="pill ${s === "Cerrada" ? "p-ok" : s === "En atención" ? "p-n" : "p-b"}">${s === "Abierta" ? "Reportada" : esc(s)}</span>`; }
function impactPill(i) { return isPrev(i) ? '<span class="pill p-pv">Mantenimiento preventivo</span>' : i.impact === "parcial" ? '<span class="pill p-w">Opera con falla</span>' : '<span class="pill p-b">Fuera de servicio</span>'; }
function filteredInc() {
  const p = period(), st = $("fSt").value, c = $("fCat").value, q = $("fQ").value.trim().toLowerCase(), r = routeFilter();
  return S.inc.filter(i => (i.status !== "Cerrada" || (i.startMs < p.b && (i.closedMs || 0) > p.a)) && (!st || i.status === st) && (!c || i.category === c) && (!r || i.route === r) && (!q || [i.machine, i.assignedTo, i.description, i.solution, i.asset, i.reportedBy].join(" ").toLowerCase().includes(q)));
}
function renderInc() {
  const L = filteredInc().sort((a, b) => (a.status === "Cerrada") - (b.status === "Cerrada") || b.startMs - a.startMs);
  $("tInc").innerHTML = L.length ? L.map(i => `<tr data-i="${esc(i.id)}"><td>${statusPill(i.status)}</td><td class="wrap">${esc(i.machine)}</td><td>${esc(i.route)}</td><td>${esc(i.category)}</td><td>${impactPill(i)}</td><td>${fmtD(i.startMs)}</td><td class="num">${fmtH(((i.closedMs || Date.now()) - i.startMs) / H)}</td><td>${esc(i.reportedBy || '')}</td><td>${i.assignedTo ? esc(i.assignedTo) + (i.priority ? " " + priPill(i.priority) : "") : '<span class="pill p-w">Por priorizar</span>'}</td></tr>`).join("") : `<tr><td colspan="9" class="empty">No hay novedades con estos filtros.</td></tr>`;
  $("tInc").querySelectorAll("tr[data-i]").forEach(t => t.onclick = () => openInc(t.dataset.i));
}
$("bExp").onclick = () => {
  const L = filteredInc(), q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Máquina", "Activo", "Ruta", "Causa", "Impacto", "Estado", "Inicio", "Cierre", "Horas fuera de servicio", "Reportó", "Técnico", "Prioridad", "Descripción", "Solución", "Causa raíz", "Evidencias", "Repuestos enviados", "Repuestos pendientes por legalizar"];
  const iso = ms => ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace("T", " ") : "";
  const csv = "﻿" + [head, ...L.map(i => [i.machine, i.asset, i.route, i.category, isPrev(i) ? "Mantenimiento preventivo" : i.impact === "parcial" ? "Opera con falla" : "Fuera de servicio", i.status, iso(i.startMs), iso(i.closedMs), (isPrev(i) ? 0 : ((i.closedMs || Date.now()) - i.startMs) / H).toFixed(2).replace('.', ','), i.reportedBy, i.assignedTo, i.priority, i.description, i.solution, i.rootCause, (i.media || []).map(m => 'https://drive.google.com/file/d/' + m.id + '/view').join(' '), (i.parts || []).map(x => x.qty + ' x ' + x.name + ' (' + dayFmt(x.sentMs) + ')').join(' | '), (i.parts || []).filter(x => !x.retMs).map(x => x.qty + ' x ' + x.name + (x.owner ? ' - ' + x.owner : '')).join(' | ')])].map(r => r.map(q).join(";")).join("\r\n");
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `novedades_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

/* ---------- Máquinas ---------- */
const MCOLS = [["name", "Máquina"], ["route", "Ruta"], ["type", "Tipo"], ["st", "Estado"], ["av", "Disponibilidad", 1], ["down", "Tiempo fuera", 1], ["n", "Novedades", 1], ["lc", "Última comunicación"]];
function renderMq() {
  const p = period(), ty = $("fType").value, fs = $("fState").value, q = $("fMq").value.trim().toLowerCase();
  let L = machineStats(p).filter(x => (!ty || x.m.type === ty) && (!q || [x.m.name, x.m.location, x.m.id].join(" ").toLowerCase().includes(q)) && (!fs || (fs === "nocom" ? noCom(x.m) : x.st === fs)));
  const k = S.sort.k, d = S.sort.d;
  const val = x => k === "name" ? x.m.name : k === "route" ? x.m.route : k === "type" ? x.m.type : k === "lc" ? (x.m.lastCommMs || 0) : k === "st" ? x.st : x[k];
  L.sort((a, b) => { const A = val(a), B = val(b); return (typeof A === "string" ? A.localeCompare(B, "es", { numeric: true }) : A - B) * d; });
  $("mh").innerHTML = MCOLS.map(([kk, l, n]) => `<th data-k="${kk}" class="${n ? "num" : ""}">${l}${kk === k ? (d > 0 ? " ▲" : " ▼") : ""}</th>`).join("");
  $("mh").querySelectorAll("th").forEach(th => th.onclick = () => { S.sort = { k: th.dataset.k, d: S.sort.k === th.dataset.k ? -S.sort.d : 1 }; renderMq(); });
  const SP = { down: '<span class="pill p-b">Fuera de servicio</span>', deg: '<span class="pill p-w">Opera con falla</span>', ok: '<span class="pill p-ok">Operativa</span>', prev: '<span class="pill p-pv">Mantenimiento preventivo</span>' };
  $("tMq").innerHTML = L.length ? L.map(x => `<tr data-a="${esc(x.m.id)}"><td class="wrap">${esc(x.m.name)}</td><td>${esc(x.m.route)}</td><td>${esc(x.m.type)}</td><td>${SP[x.st]}</td><td class="num" style="color:var(${x.av >= .98 ? "--ok" : x.av >= .95 ? "--warn" : "--bad"})">${pct(x.av)}</td><td class="num">${x.down ? fmtH(x.down / H) : "—"}</td><td class="num">${x.n || "—"}</td><td>${noCom(x.m) ? '<span class="pill p-w">' + fmtD(x.m.lastCommMs) + "</span>" : fmtD(x.m.lastCommMs)}</td></tr>`).join("") : `<tr><td colspan="8" class="empty">No hay máquinas con estos filtros.</td></tr>`;
  $("tMq").querySelectorAll("tr[data-a]").forEach(t => t.onclick = () => openMachine(t.dataset.a));
  $("mNote").textContent = `${L.length} máquinas. Disponibilidad = 1 − (horas fuera de servicio ÷ horas del periodo). “Opera con falla” y “Mantenimiento preventivo” se registran pero no descuentan disponibilidad.` + (S.snapMs ? ` Última comunicación según el listado de Parlevel del ${fmtD(S.snapMs)}.` : "");
}

/* ---------- Mis reportes (operador) / Mis servicios (técnico) ---------- */
function icard(i) {
  const now = Date.now();
  return `<div class="icard" data-i="${esc(i.id)}"><div class="top">${statusPill(i.status)} ${impactPill(i)} ${i.priority ? priPill(i.priority) : ''}</div>
    <b>${esc(i.machine)}</b><div class="d">${esc(i.category)} — ${esc(i.description)}</div>
    <div class="d">${ico('clock', 13)} ${fmtD(i.createdMs || i.startMs)} · ${i.status === 'Cerrada' ? 'resuelta en ' + fmtH((i.closedMs - i.startMs) / H) : fmtH((now - i.startMs) / H) + (isPrev(i) ? ' abierta' : ' fuera')}${i.assignedTo ? ' · Técnico: ' + esc(i.assignedTo) : ''}${i.scheduledMs && i.status !== 'Cerrada' ? ' · Programada: ' + fmtD(i.scheduledMs) : ''}</div></div>`;
}
function bindCards(el) { el.querySelectorAll('[data-i]').forEach(c => c.onclick = () => openInc(c.dataset.i)); }
function renderMine() {
  const el = $('v-mis');
  const L = S.inc.filter(i => i.reportedBy === S.user.name).sort((a, b) => (a.status === 'Cerrada') - (b.status === 'Cerrada') || b.createdMs - a.createdMs);
  el.innerHTML = `<div id="qInfo"></div><div class="bar"><h2 style="margin:0;font-size:18px">Mis reportes</h2><span class="sp"></span><button class="pri ib" onclick="location.hash='#reportar'">${ico('plus', 16)} Nuevo reporte</button></div>
    ${L.length ? `<div class="cards">${L.map(icard).join('')}</div>` : `<div class="card empty">${ico('check', 32)}<div>Aún no has enviado reportes.</div></div>`}`;
  bindCards(el); updateQueueInfo();
}
function renderServ() {
  const el = $('v-servicios'), me = S.user.name;
  const mine = S.inc.filter(i => i.assignedTo === me && i.status !== 'Cerrada').sort((a, b) => (PRI[a.priority] ?? 3) - (PRI[b.priority] ?? 3) || (a.scheduledMs || a.assignedMs) - (b.scheduledMs || b.assignedMs));
  const done = S.inc.filter(i => i.assignedTo === me && i.status === 'Cerrada').sort((a, b) => b.closedMs - a.closedMs).slice(0, 12);
  el.innerHTML = `<div class="bar"><h2 style="margin:0;font-size:18px">Mis servicios</h2><span class="pill p-n">${mine.length} abierto${mine.length === 1 ? '' : 's'}</span></div>
    ${mine.length ? `<div class="cards">${mine.map(icard).join('')}</div>` : `<div class="card empty">${ico('check', 32)}<div>No tienes servicios pendientes.</div></div>`}
    ${done.length ? `<h2 style="margin:20px 0 10px">Cerrados recientemente</h2><div class="cards">${done.map(icard).join('')}</div>` : ''}`;
  bindCards(el);
}

/* ===================== Diálogos ===================== */
const dlg = $("dlg"); $("dX").onclick = () => dlg.close(); dlg.addEventListener("close", () => render());
function openDlg(t, s, html) { $("dT").textContent = t; $("dS").textContent = s || ""; $("dB").innerHTML = html; if (!dlg.open) dlg.showModal(); $("dB").scrollTop = 0; }
function alertBox(t) { const el = document.createElement("div"); el.className = "banner"; el.textContent = t; $("dB").prepend(el); el.scrollIntoView({ block: 'nearest' }); setTimeout(() => el.remove(), 6000); }
function gallery(list) {
  if (!list || !list.length) return '';
  return `<div class="gal">${list.map(m => m.kind === 'video'
    ? `<div class="vid"><iframe src="https://drive.google.com/file/d/${esc(m.id)}/preview" allow="autoplay; fullscreen" loading="lazy" title="Video de evidencia"></iframe></div>`
    : `<a href="https://drive.google.com/file/d/${esc(m.id)}/view" target="_blank" rel="noopener"><img src="https://drive.google.com/thumbnail?id=${esc(m.id)}&sz=w800" loading="lazy" alt="Evidencia" onerror="this.outerHTML='<span class=evf>${ico('camera', 22).replace(/"/g, '&quot;')}Ver foto en Drive</span>'"></a>`).join('')}</div>`;
}
function openMachine(id) {
  id = String(id); const m = S.machines.find(x => x.id === id); if (!m) return;
  const L = S.inc.filter(i => i.mid === id).sort((a, b) => b.startMs - a.startMs);
  const p = period(), span = p.b - p.a, inP = L.filter(i => i.startMs < p.b && (!i.closedMs || i.closedMs > p.a));
  const down = merged(inP.filter(isDown), p);
  const all = { a: Math.min(...L.map(i => i.startMs), Date.now()), b: Date.now() };
  const downAll = merged(L.filter(isDown), all);
  const cat = {}; for (const i of L) cat[i.category] = (cat[i.category] || 0) + 1;
  const topCat = Object.entries(cat).sort((a, b) => b[1] - a[1])[0];
  openDlg(m.name, `${m.route} · ${m.location} · ${m.type} · ${m.model}`, `
    <div class="meta">
      <div>Disponibilidad del periodo<b>${pct(1 - down / span)}</b></div>
      <div>Fuera de servicio (periodo)<b>${down ? fmtH(down / H) : "0"}</b></div>
      <div>Fuera de servicio (histórico)<b>${downAll ? fmtH(downAll / H) : "0"}</b></div>
      <div>Novedades (histórico)<b>${L.length}</b></div>
      <div>Causa más frecuente<b>${topCat ? esc(topCat[0]) : "—"}</b></div>
      <div>Último servicio Parlevel<b>${fmtD(m.lastServiceMs)}</b></div>
    </div>
    <div class="act" style="margin:0 0 10px;justify-content:flex-start"><button class="pri" id="mNew">${ico('camera', 16)} Reportar novedad en esta máquina</button></div>
    <h2>Historial de novedades</h2>
    ${L.length ? `<div class="tl">${L.map(i => `<div class="it ${i.status === "Cerrada" ? "cl" : "op"}" data-i="${esc(i.id)}" style="cursor:pointer">
      <div>${statusPill(i.status)} ${impactPill(i)} <b>${esc(i.category)}</b></div>
      <div class="mut" style="font-size:12px">${fmtD(i.startMs)} → ${i.closedMs ? fmtD(i.closedMs) : "sigue abierta"} · ${fmtH(((i.closedMs || Date.now()) - i.startMs) / H)} · Técnico: ${esc(i.assignedTo || "sin asignar")}</div>
      <div>${esc(i.description)}</div>${i.solution ? `<div class="mut">Solución: ${esc(i.solution)}</div>` : ""}</div>`).join("")}</div>` : '<div class="empty">Esta máquina no tiene novedades registradas.</div>'}
    <p class="note">Equipo: ${esc(m.deviceId || "—")} · Activo ${esc(m.asset || m.id)}</p>`);
  $("mNew").onclick = () => { dlg.close(); R.asset = id; location.hash = '#reportar'; render(); };
  $("dB").querySelectorAll(".it[data-i]").forEach(x => x.onclick = () => openInc(x.dataset.i));
}
async function upd(payload, btn) {
  if (btn) btn.disabled = true;
  try { await api('update', payload); dlg.close(); toast('Cambios guardados'); await refresh(true); }
  catch (e) { if (btn) btn.disabled = false; alertBox(e.code === 'net' ? 'Sin conexión. Intenta de nuevo cuando tengas señal.' : e.message); }
}
function openInc(id, st) {
  st = st || { cm: [], vals: null };
  const i = S.inc.find(x => x.id === id);
  if (!i) { toast('No se encontró la novedad (puede que aún se esté cargando).'); refresh(true); return; }
  const dur = ((i.closedMs || Date.now()) - i.startMs) / H, closed = i.status === "Cerrada";
  const act = canAct(i);
  openDlg(i.machine, `${i.route} · ${i.location || ""}`, `
    <div class="meta">
      <div>Estado<b>${statusPill(i.status)}</b></div><div>Impacto<b>${impactPill(i)}</b></div>
      <div>Tiempo ${closed ? (isPrev(i) ? "total" : "total fuera") : "transcurrido"}<b>${fmtH(dur)}</b></div><div>Causa<b>${esc(i.category)}</b></div>
      <div>Inicio<b>${fmtD(i.startMs)}</b></div><div>Cierre<b>${fmtD(i.closedMs)}</b></div>
      <div>Reportó<b>${esc(i.reportedBy || i.source || "—")}</b></div><div>Técnico<b>${esc(i.assignedTo || "Sin asignar")}</b></div>
      <div>Prioridad<b>${esc(i.priority || "—")}</b></div><div>Programada<b>${fmtD(i.scheduledMs)}</b></div>
    </div>
    <p><b>Novedad:</b> ${esc(i.description)}</p>
    ${(i.media || []).length ? `<h2>Evidencia del reporte</h2>${gallery(i.media)}` : ''}
    ${i.solution ? `<p><b>Solución:</b> ${esc(i.solution)}${i.rootCause ? `<br><b>Causa raíz:</b> ${esc(i.rootCause)}` : ""}</p>` : ""}
    ${(i.closeMedia || []).length ? `<h2>Evidencia de la solución</h2>${gallery(i.closeMedia)}` : ''}
    ${partsBlock(i)}
    <h2>Seguimiento</h2><div class="tl">${(i.log || []).slice().reverse().map(l => `<div class="it"><div class="mut" style="font-size:12px">${fmtD(l.ms)} · ${esc(l.by || '')}</div><div>${esc(l.t)}</div></div>`).join("")}</div>
    ${closed ? (isMgr() ? `<div class="act"><button id="iRe">Reabrir</button></div>` : '') : `
    ${isMgr() ? `<form id="fA" class="fg" style="margin-top:8px;border-top:1px solid var(--line);padding-top:14px">
      <label>Prioridad<select name="pri"><option value="">—</option>${["Alta", "Media", "Baja"].map(p => `<option ${p === i.priority ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <label>Asignado a<select name="tech">${techOpts(i.assignedTo || '', 'Sin asignar')}</select></label>
      <label>Programada para<input type="datetime-local" name="sch" value="${i.scheduledMs ? toLocalInput(i.scheduledMs) : ""}"></label>
      <label>Nota de seguimiento<input name="note" placeholder="Ej.: se pidió repuesto"></label>
      <div class="full act"><button type="submit">Guardar seguimiento</button></div>
    </form>` : act ? `<form id="fN" class="fg" style="margin-top:8px;border-top:1px solid var(--line);padding-top:14px">
      <label class="full">Nota de seguimiento<input name="note" required placeholder="Ej.: voy en camino, se pidió repuesto…"></label>
      <div class="full act"><button type="submit">Agregar nota</button></div></form>` : ''}
    ${act ? `<form id="fC" class="fg" style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px">
      <h2 class="full" style="margin:0">Cerrar novedad</h2>
      <label>Disponible de nuevo desde<input type="datetime-local" name="end" required value="${toLocalInput(Date.now())}"></label>
      <label>Causa raíz<input name="root" placeholder="Ej.: billetero desgastado"></label>
      <label class="full">Solución aplicada<textarea name="sol" required placeholder="Qué se hizo para dejarla disponible"></textarea></label>
      <div class="full"><div class="ev" id="cEv"></div><button type="button" id="cPhoto" class="ib">${ico('camera', 16)} Foto de la máquina reparada (opcional)</button></div>
      <div class="full act"><button class="pri" type="submit">Cerrar novedad</button></div>
    </form>` : ''}`}`);
  $("fA") && ($("fA").onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    if (f.get("tech").trim() && !f.get("pri")) { alertBox("Define la prioridad antes de asignar el técnico."); return; }
    upd({ id, op: 'assign', priority: f.get("pri"), tech: f.get("tech").trim(), scheduledMs: fromLocalInput(f.get("sch")), note: f.get("note").trim() }, e.submitter);
  });
  $("fN") && ($("fN").onsubmit = e => { e.preventDefault(); upd({ id, op: 'note', text: new FormData(e.target).get('note') }, e.submitter); });
  $("iRe") && ($("iRe").onclick = e => upd({ id, op: 'reopen' }, e.target));
  bindParts(id, i);
  if ($("fC")) setupClose(id, i, st);
}
// Repuestos: "Asignar repuestos" registra el envío y deja pendiente la devolución del repuesto dañado.
function partsBlock(i) {
  const P = i.parts || [];
  if (!P.length && !isMgr()) return '';
  const list = P.length ? `<div class="parts">${P.map(p => `<div class="part"><div><b>${esc(p.qty)} × ${esc(p.name)}</b>
      <div class="d">Enviado ${dayFmt(p.sentMs)} por ${esc(p.by || '—')}${p.owner ? ' · Devuelve el dañado: ' + esc(p.owner) : ''}${p.note ? ' · ' + esc(p.note) : ''}</div>
      <div class="d">${p.retMs ? `Legalizado ${dayFmt(p.retMs)} por ${esc(p.retBy || '')}` : `Pendiente hace ${Math.max(0, Math.floor((Date.now() - p.sentMs) / 864e5))} días`}</div></div>
      <div>${p.retMs ? '<span class="pill p-ok">Legalizado</span>' : `<span class="pill p-w">Pendiente por legalizar</span>${isMgr() ? `<div style="margin-top:6px;text-align:right"><button class="ib" data-ret="${esc(p.id)}">Recibí el dañado</button></div>` : ''}`}</div></div>`).join('')}</div>` : '';
  const form = isMgr() ? `<div class="act" style="justify-content:flex-start"><button type="button" id="pOpen">${ico('plus', 16)} Asignar repuestos</button></div>
    <form id="fP" class="fg" hidden style="margin-top:8px;border:1px solid var(--line);border-radius:12px;padding:12px">
      <label class="full">Repuesto que se envía<input name="pn" required maxlength="120" placeholder="Ej.: monedero MEI, tarjeta de control, motor espiral"></label>
      <label>Cantidad<input type="number" name="pq" min="1" max="999" value="1" required></label>
      <label>Fecha de envío<input type="date" name="pd" required value="${todayInput()}"></label>
      <label>Debe devolver el repuesto dañado<select name="po">${techOpts(i.assignedTo || '', 'Sin responsable')}</select></label>
      <label>Nota (opcional)<input name="px" maxlength="300" placeholder="Ej.: enviado con la ruta, guía 1234"></label>
      <div class="full act"><button type="button" id="pCancel">Cancelar</button><button class="pri" type="submit">Asignar repuesto</button></div>
    </form>` : '';
  return `<h2>Repuestos</h2>${list || '<p class="mut" style="margin:0 0 8px">Sin repuestos asignados.</p>'}${form}`;
}
function bindParts(id, i) {
  $("pOpen") && ($("pOpen").onclick = () => { $("fP").hidden = false; $("pOpen").hidden = true; $("fP").elements.pn.focus(); });
  $("pCancel") && ($("pCancel").onclick = () => { $("fP").hidden = true; $("pOpen").hidden = false; });
  $("fP") && ($("fP").onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    const sent = new Date(f.get('pd') + 'T12:00').getTime();
    if (!sent || sent > Date.now() + 864e5) { alertBox('La fecha de envío no puede estar en el futuro.'); return; }
    upd({ id, op: 'part', name: f.get('pn').trim(), qty: +f.get('pq') || 1, sentMs: sent, owner: (f.get('po') || '').trim(), note: f.get('px').trim() }, e.submitter);
  });
  document.querySelectorAll('[data-ret]').forEach(b => b.onclick = () => {
    const p = (i.parts || []).find(x => x.id === b.dataset.ret);
    if (p && confirm(`¿Confirmas que se recibió el repuesto dañado (${p.qty} × ${p.name})? Queda legalizado.`)) upd({ id, op: 'partReturn', pid: p.id }, b);
  });
}
// Tablero de repuestos: enviados por ciudad, más pedidos y pendientes por legalizar.
function renderParts(p) {
  let box = $("partsDash");
  if (!box) {
    $("v-tablero").insertAdjacentHTML('beforeend', `<div id="partsDash">
      <div class="grid two">
        <div class="card"><h2>Repuestos enviados por ruta</h2><p class="note" style="margin:-4px 0 8px">Unidades enviadas en el periodo</p><div id="pCity"></div></div>
        <div class="card"><h2>Repuestos más pedidos</h2><p class="note" style="margin:-4px 0 8px">Unidades enviadas en el periodo</p><div id="pTop"></div></div>
      </div>
      <div class="card wide"><h2>Repuestos pendientes por legalizar</h2><p class="note" style="margin:-4px 0 8px" id="pNote"></p><div id="pOwner" style="margin-bottom:10px"></div>
        <div class="tw"><table><thead><tr><th>Debe devolver</th><th>Ruta</th><th>Máquina</th><th>Repuesto</th><th class="num">Cant.</th><th>Enviado</th><th class="num">Días</th></tr></thead><tbody id="pPend"></tbody></table></div></div>
    </div>`);
    box = $("partsDash");
  }
  const r = routeFilter(), A = allParts().filter(x => !r || x.inc.route === r);
  const inP = A.filter(x => x.sentMs >= p.a && x.sentMs <= p.b);
  const sum = (L, key) => { const o = {}; L.forEach(x => { const k = key(x); o[k] = (o[k] || 0) + (+x.qty || 1); }); return Object.entries(o).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v); };
  const u = v => v + (v === 1 ? ' und' : ' und');
  const byCity = sum(inP, x => x.inc.route || 'Sin ruta').map(r => ({ ...r, fn: () => openPartList("Repuestos enviados · " + r.l, `${r.v} und en el periodo`, inP.filter(x => (x.inc.route || 'Sin ruta') === r.l)) }));
  bars($("pCity"), byCity, byCity[0]?.v || 0, x => u(x.v), () => "var(--c4)");
  const names = {}; inP.forEach(x => { const k = x.name.toLowerCase(); names[k] = names[k] || x.name; });
  const top = sum(inP, x => x.name.toLowerCase()).slice(0, 10).map(x => ({ l: names[x.l], v: x.v, fn: () => openPartList(names[x.l], `${x.v} und enviadas en el periodo`, inP.filter(y => y.name.toLowerCase() === x.l)) }));
  bars($("pTop"), top, top[0]?.v || 0, x => u(x.v), () => "var(--c2)");
  const pend = A.filter(x => !x.retMs).sort((a, b) => a.sentMs - b.sentMs), now = Date.now();
  $("pNote").textContent = pend.length ? `${pend.length} envío${pend.length === 1 ? '' : 's'} sin devolver el repuesto dañado. Se legaliza desde la novedad con “Recibí el dañado”.` : 'No hay repuestos pendientes por legalizar.';
  const own = sum(pend.map(x => ({ ...x, qty: 1 })), x => x.owner || 'Sin responsable').map(r => ({ ...r, fn: () => openPartList('Pendientes por legalizar · ' + r.l, r.v + (r.v === 1 ? ' envío' : ' envíos'), pend.filter(x => (x.owner || 'Sin responsable') === r.l)) }));
  bars($("pOwner"), own, own[0]?.v || 0, x => x.v + (x.v === 1 ? ' pendiente' : ' pendientes'), () => "var(--warn)");
  if (!own.length) $("pOwner").innerHTML = '';
  $("pPend").innerHTML = pend.length ? pend.map(x => { const d = Math.floor((now - x.sentMs) / 864e5); return `<tr data-i="${esc(x.inc.id)}" style="cursor:pointer"><td>${esc(x.owner || 'Sin responsable')}</td><td>${esc(x.inc.route)}</td><td class="wrap">${esc(x.inc.machine)}</td><td class="wrap">${esc(x.name)}</td><td class="num">${esc(x.qty)}</td><td>${dayFmt(x.sentMs)}</td><td class="num" style="color:var(${d > 15 ? '--bad' : d > 7 ? '--warn' : '--ink'})">${d}</td></tr>`; }).join('') : `<tr><td colspan="7" class="empty">Sin pendientes.</td></tr>`;
  $("pPend").querySelectorAll("tr[data-i]").forEach(t => t.onclick = () => openInc(t.dataset.i));
}
// Cierre de la novedad, con fotos opcionales de la máquina reparada (solo cámara).
function setupClose(id, i, st) {
  const form = $("fC"), cm = st.cm;
  if (st.vals) for (const [k, v] of Object.entries(st.vals)) { const el = form.elements[k]; if (el) el.value = v; }
  $("cEv").innerHTML = cm.map(x => `<div class="evi"><img src="${x.url}" alt=""></div>`).join('');
  if (st.vals) form.scrollIntoView({ block: 'end' });
  $("cPhoto").onclick = async () => {
    if (cm.length >= 3) { toast('Máximo 3 fotos.'); return; }
    const vals = Object.fromEntries(new FormData(form));
    dlg.close();
    const r = await openCamera('photo', i.machine);
    if (r) cm.push(r);
    openInc(id, { cm, vals });
  };
  form.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(form), end = fromLocalInput(f.get("end")), btn = e.submitter || form.querySelector('[type=submit]');
    if (end < i.startMs) { alertBox("La fecha de cierre no puede ser anterior al inicio."); return; }
    if (end > Date.now() + 6e4) { alertBox("La fecha de cierre no puede estar en el futuro."); return; }
    btn.disabled = true;
    try {
      const media = [];
      for (let k = 0; k < cm.length; k++) { btn.textContent = `Subiendo foto ${k + 1} de ${cm.length}…`; const r = await api('upload', { b64: await blobToB64(cm[k].blob), mime: cm[k].mime, kind: 'photo', asset: i.asset }, 240000); media.push({ id: r.id, kind: 'photo' }); }
      btn.textContent = 'Cerrando…';
      await api('update', { id, op: 'close', endMs: end, solution: f.get("sol").trim(), rootCause: f.get("root").trim(), media });
      dlg.close(); toast('Novedad cerrada. La máquina queda disponible.'); await refresh(true);
    } catch (x) { btn.disabled = false; btn.textContent = 'Cerrar novedad'; alertBox(x.code === 'net' ? 'Sin conexión. Intenta de nuevo cuando tengas señal.' : x.message); }
  };
}

/* ===================== Importar máquinas (CSV Parlevel) ===================== */
function parseCSV(t) { const R = []; let r = [], f = "", q = false; for (let k = 0; k < t.length; k++) { const c = t[k]; if (q) { if (c === '"') { if (t[k + 1] === '"') { f += '"'; k++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === "," || c === ";") { r.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[k + 1] === "\n") k++; r.push(f); R.push(r); r = []; f = ""; } else f += c; } if (f || r.length) { r.push(f); R.push(r); } return R.filter(x => x.length > 1); }
const tsMs = s => { if (!s) return null; const d = new Date(s.replace(" ", "T")); return isNaN(d) ? null : d.getTime(); };
const safeId = s => String(s).trim().replace(/[^A-Za-z0-9_\-.~:@+]/g, "-").slice(0, 120);
$("bImp").onclick = () => $("fileImp").click();
$("fileImp").onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  const rows = parseCSV((await file.text()).replace(/^﻿/, '')), h = rows.shift().map(x => x.trim());
  const ix = n => h.indexOf(n);
  e.target.value = "";
  if (ix("Machine") < 0) { openDlg("Archivo no válido", "", "<p>El archivo no tiene la columna “Machine”. Usa la exportación de máquinas de Parlevel.</p>"); return; }
  const ms = rows.map(r => { const g = n => (r[ix(n)] || "").trim(); const asset = g("Asset"), prev = S.machines.find(m => asset && m.asset === asset) || S.machines.find(m => m.id === g("System ID")); return { id: prev ? prev.id : safeId(asset || ("S" + g("System ID"))), asset, name: g("Machine"), location: g("Location"), type: g("Type"), model: g("Make/Model"), deviceId: g("Device ID"), route: g("Route"), lastCommMs: tsMs(g("Last Communication")), lastServiceMs: tsMs(g("Last Service")) }; }).filter(m => m.name);
  openDlg("Actualizar máquinas", file.name, `<p>Se actualizarán <b>${ms.length}</b> máquinas. Las existentes se actualizan con los datos nuevos; el historial de novedades no se toca.</p><div class="act"><button onclick="dlg.close()">Cancelar</button><button class="pri" id="goImp">Actualizar</button></div>`);
  $("goImp").onclick = async () => {
    $("goImp").disabled = true; $("goImp").textContent = 'Actualizando…';
    try { const j = await api('import', { rows: ms }, 120000); dlg.close(); toast(`${j.count} máquinas actualizadas (${j.total} en total).`); await refresh(true); }
    catch (x) { $("goImp").disabled = false; $("goImp").textContent = 'Actualizar'; alertBox(x.message); }
  };
};

/* ===================== CRM comercial ===================== */
const C = { leads: [], inst: [], sellers: [], etapas: [], pasos: {}, minTipo: { 'Café': 1500000, 'Snacks': 1700000, 'Bebidas frías': 1800000 }, at: 0, busy: false, f: { q: '', etapa: '', owner: '', open: '1', ciudad: '', flag: '' } , sort: { k: 'prox', d: 1 } };
const TIPOS = ['Café', 'Snacks', 'Bebidas frías'];
const TCOL = { 'Café': '#8B5A2B', 'Snacks': 'var(--acc)', 'Bebidas frías': 'var(--bad)' };
const CIUDADES = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga', 'Pereira', 'Ibagué', 'Pasto', 'Leticia', 'Popayán', 'Arauca', 'Cúcuta', 'Montería', 'Santa Marta', 'Villavicencio', 'Neiva', 'Manizales', 'Armenia', 'Tunja', 'Valledupar', 'Riohacha', 'San Andrés'];
const cityKey = c => String(c || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const CITY_IX = Object.fromEntries(CIUDADES.map(c => [cityKey(c), c]));
const leadCity = l => { const k = cityKey(l.ciudad); return !k ? 'Sin ciudad' : CITY_IX[k] || (k === 'bogota d.c.' || k === 'bogota dc' ? 'Bogotá' : k.replace(/(^|\s)\S/g, x => x.toUpperCase())); };
const qtyBy = (L, t) => L.reduce((a, l) => a + (l.maquinas || []).filter(m => m.tipo === t).reduce((b, m) => b + (+m.cantidad || 0), 0), 0);
function cityCard(open) {
  const won = C.leads.filter(l => l.etapa === 'Ganado'), pend = C.inst.filter(x => x.estado !== 'Instalada');
  const cities = {};
  const add = c => cities[c] = cities[c] || { open: [], inst: { 'Café': 0, 'Snacks': 0, 'Bebidas frías': 0 } };
  open.forEach(l => add(leadCity(l)).open.push(l));
  pend.forEach(x => { const c = leadCity(x); add(c); if (cities[c].inst[x.tipo] != null) cities[c].inst[x.tipo] += +x.cantidad || 0; });
  const rows = Object.entries(cities).map(([c, o]) => { const p = TIPOS.map(t => qtyBy(o.open, t)), i = TIPOS.map(t => o.inst[t]); return { c, n: o.open.length, p, i, tp: p.reduce((a, b) => a + b, 0), ti: i.reduce((a, b) => a + b, 0), val: o.open.reduce((a, l) => a + (+l.consumoEst || 0), 0) }; })
    .sort((a, b) => (a.c === 'Sin ciudad') - (b.c === 'Sin ciudad') || (b.ti - a.ti) || (b.tp - a.tp));
  if (!rows.length) return '';
  const T = k => rows.reduce((a, r) => a + r[k], 0), TT = (k, j) => rows.reduce((a, r) => a + r[k][j], 0);
  const maxT = Math.max(1, ...rows.map(r => r.tp));
  const seg = p => `<div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--line);min-width:110px">${p.map((q, j) => q ? `<span title="${q} ${TIPOS[j]}" style="width:${q / maxT * 100}%;background:${TCOL[TIPOS[j]]}"></span>` : '').join('')}</div>`;
  const z = v => v ? `<b>${v}</b>` : '<span class="mut">0</span>';
  const sinC = cities['Sin ciudad'];
  return `<div class="card wide"><h2>Leads y máquinas por ciudad</h2>
    <p class="note" style="margin:-4px 0 8px">Máquinas en negociación (leads abiertos) y compromiso de instalación (clientes ganados por instalar). <span style="display:inline-flex;gap:12px;margin-left:6px">${TIPOS.map(t => `<span class="lg" style="display:inline-flex;margin:0"><i style="background:${TCOL[t]}"></i>${t}</span>`).join('')}</span></p>
    ${sinC && sinC.open.length ? `<div class="banner" style="margin-bottom:8px">${sinC.open.length} lead(s) sin ciudad. Edítalos y escribe la ciudad para que se cuenten donde corresponde.</div>` : ''}
    <div class="tw"><table><thead>
      <tr><th rowspan="2">Ciudad</th><th rowspan="2" class="num">Leads abiertos</th><th colspan="4" style="text-align:center;border-bottom:1px solid var(--line)">Máquinas en negociación</th><th colspan="4" style="text-align:center;border-bottom:1px solid var(--line)">Compromiso por instalar</th><th rowspan="2" class="num">Venta est./mes</th></tr>
      <tr>${TIPOS.map(t => `<th class="num">${t === 'Bebidas frías' ? 'Bebidas' : t}</th>`).join('')}<th>Total</th>${TIPOS.map(t => `<th class="num">${t === 'Bebidas frías' ? 'Bebidas' : t}</th>`).join('')}<th class="num">Total</th></tr></thead>
    <tbody>${rows.map(r => `<tr data-city="${esc(r.c)}" style="cursor:pointer" title="Ver leads de ${esc(r.c)}"><td><b>${esc(r.c)}</b></td><td class="num">${r.n}</td>${r.p.map(z).map(x => `<td class="num">${x}</td>`).join('')}<td><div style="display:flex;align-items:center;gap:6px">${seg(r.p)}<b>${r.tp}</b></div></td>${r.i.map(z).map(x => `<td class="num">${x}</td>`).join('')}<td class="num" style="color:${r.ti ? 'var(--bad)' : ''}">${z(r.ti)}</td><td class="num">${cop(r.val)}</td></tr>`).join('')}
      <tr style="border-top:2px solid var(--line)"><td><b>Total</b></td><td class="num"><b>${T('n')}</b></td>${TIPOS.map((t, j) => `<td class="num"><b>${TT('p', j)}</b></td>`).join('')}<td><b>${T('tp')}</b></td>${TIPOS.map((t, j) => `<td class="num"><b>${TT('i', j)}</b></td>`).join('')}<td class="num"><b>${T('ti')}</b></td><td class="num"><b>${cop(T('val'))}</b></td></tr>
    </tbody></table></div></div>`;
}
const GESTIONES = ['Llamada', 'WhatsApp', 'Correo', 'Visita', 'Reunión', 'Propuesta', 'Otro'];
const CLOSED = e => e === 'Ganado' || e === 'Perdido';
const cop = n => n ? '$' + Math.round(+n).toLocaleString('es-CO') : '—';
const dayOf = ms => ms ? new Date(ms).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }) : '—';
const toInputDate = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromInputDate = v => v ? new Date(v + 'T09:00').getTime() : null;
const startToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const reqOf = l => (l.maquinas || []).reduce((a, m) => a + (C.minTipo[m.tipo] || 1700000) * (+m.cantidad || 0), 0);
const maqTxt = l => (l.maquinas || []).map(m => `${m.cantidad} ${m.tipo}`).join(', ') || '—';
const PF = { 'Apto': 'p-ok', 'Apto con condiciones': 'p-w', 'No apto': 'p-b' };
const pfPill = p => p ? `<span class="pill ${PF[p] || ''}">${esc(p)}</span>` : '<span class="mut">—</span>';
const ETC = { 'Prospecto': '--c9', 'Contactado': '--c4', 'Visita / prefactibilidad': '--c3', 'Propuesta enviada': '--c2', 'Negociación': '--c8', 'Ganado': '--ok', 'Perdido': '--bad' };
const etPill = e => `<span class="pill" style="background:color-mix(in srgb,var(${ETC[e] || '--c9'}) 14%,transparent);color:var(${ETC[e] || '--c9'})">${esc(e)}</span>`;
// Avance: etapas superadas + pasos cumplidos de la etapa actual
function avance(l) {
  if (l.etapa === 'Perdido') return null;
  const E = C.etapas.filter(e => e !== 'Perdido'), i = E.indexOf(l.etapa); if (i < 0) return 0;
  const P = C.pasos[l.etapa] || [], ps = l.pasos || {}, done = P.filter(p => ps[p[0]]).length;
  return Math.round(((i + (P.length ? done / P.length : 0)) / E.length) * 100);
}
const avBar = l => { const a = avance(l); return a == null ? '<span class="mut">—</span>' : `<div style="display:flex;align-items:center;gap:6px;min-width:90px"><span style="flex:1;height:6px;border-radius:3px;background:var(--line);overflow:hidden"><span style="display:block;height:100%;width:${a}%;background:${a >= 80 ? 'var(--ok)' : 'var(--acc)'}"></span></span><b style="font-size:12px">${a}%</b></div>`; };
const daysIn = l => { const t = (l.etapaMs || {})[l.etapa]; return t ? Math.max(0, Math.floor((Date.now() - t) / 864e5)) : null; };
function stepper(l) {
  const E = C.etapas.filter(e => e !== 'Perdido'), cur = E.indexOf(l.etapa), em = l.etapaMs || {};
  return `<div style="display:flex;gap:4px;margin:6px 0 14px;overflow-x:auto">${E.map((e, k) => { const st = l.etapa === 'Perdido' ? (em[e] ? 'done' : 'todo') : k < cur ? 'done' : k === cur ? 'cur' : 'todo'; const col = st === 'done' ? 'var(--ok)' : st === 'cur' ? 'var(--acc)' : 'var(--line)'; return `<div style="flex:1;min-width:92px"><div style="height:6px;border-radius:3px;background:${col}"></div><div style="font-size:11px;margin-top:4px;font-weight:${st === 'cur' ? 700 : 500};color:${st === 'todo' ? 'var(--mut)' : 'var(--ink)'}">${esc(e)}</div><div class="mut" style="font-size:11px">${em[e] ? dayOf(em[e]) : ''}</div></div>`; }).join('')}</div>`;
}
function checklist(l) {
  const ps = l.pasos || {}, E = C.etapas.filter(e => e !== 'Perdido'), cur = Math.max(0, E.indexOf(l.etapa));
  const show = l.etapa === 'Perdido' ? E : E.slice(0, cur + 1);
  return show.map(e => { const P = C.pasos[e] || []; if (!P.length) return ''; const d = P.filter(p => ps[p[0]]).length;
    return `<div style="margin-bottom:10px"><div style="font-weight:600;font-size:13px;margin-bottom:4px">${esc(e)} <span class="mut" style="font-weight:400">(${d}/${P.length})</span></div>${P.map(p => `<label style="display:flex;gap:8px;align-items:center;padding:3px 0;font-size:14px;cursor:pointer"><input type="checkbox" data-step="${p[0]}" ${ps[p[0]] ? 'checked' : ''} ${l.etapa === 'Perdido' ? 'disabled' : ''}><span style="${ps[p[0]] ? 'text-decoration:line-through;color:var(--mut)' : ''}">${esc(p[1])}</span>${ps[p[0]] ? `<span class="mut" style="font-size:12px;margin-left:auto">${dayOf(ps[p[0]])}</span>` : ''}</label>`).join('')}</div>`; }).join('');
}
function nextState(l) {
  if (CLOSED(l.etapa)) return { cls: '', txt: '—' };
  if (!l.proxMs) return { cls: 'var(--warn)', txt: 'Sin próxima acción' };
  const t0 = startToday();
  if (l.proxMs < t0) return { cls: 'var(--bad)', txt: 'Vencida · ' + dayOf(l.proxMs) };
  if (l.proxMs < t0 + 864e5) return { cls: 'var(--warn)', txt: 'Hoy' };
  return { cls: 'var(--ink)', txt: dayOf(l.proxMs) };
}
async function loadCrm(force) {
  if (C.busy || (!force && Date.now() - C.at < 60000)) return;
  C.busy = true;
  try { const j = await api('crm'); Object.assign(C, { leads: j.leads || [], inst: j.inst || [], sellers: j.sellers || [], etapas: j.etapas || [], pasos: j.pasos || {}, minTipo: j.minTipo || C.minTipo, at: Date.now() }); renderCrm(true); }
  catch (e) { if ($('crmBody')) $('crmBody').innerHTML = `<div class="banner">${esc(e.code === 'net' ? 'Sin conexión. Intenta de nuevo cuando tengas señal.' : e.message)}</div>`; }
  finally { C.busy = false; }
}
function crmShell() {
  let sec = $('v-comercial');
  if (!sec) { $('v-maquinas').insertAdjacentHTML('afterend', '<section id="v-comercial"></section>'); sec = $('v-comercial'); }
  if (sec.dataset.ok) return;
  sec.dataset.ok = '1';
  sec.innerHTML = `
    <div class="bar" id="cBar">
      <input id="cQ" placeholder="Buscar empresa, contacto o ciudad" style="flex:1;min-width:180px">
      <select id="cEt"><option value="">Todas las etapas</option></select>
      <select id="cOw" ${role() === 'admin' ? '' : 'hidden'}><option value="">Todos los asesores</option></select>
      <select id="cOpen"><option value="1">Abiertos</option><option value="">Todos</option><option value="won">Ganados</option><option value="lost">Perdidos</option></select>
      <button class="pri" id="cNew">${ico('plus', 16)} Nuevo lead</button>
    </div>
    <div id="crmBody"><div class="empty">Cargando información comercial…</div></div>`;
  const clr = () => { C.f.flag = ''; };
  $('cQ').oninput = e => { clr(); C.f.q = e.target.value.trim().toLowerCase(); renderCrm(true); };
  $('cEt').onchange = e => { clr(); C.f.etapa = e.target.value; if (e.target.value) { C.f.open = ''; $('cOpen').value = ''; } renderCrm(true); };
  $('cOw').onchange = e => { C.f.owner = e.target.value; renderCrm(true); };
  $('cOpen').onchange = e => { clr(); C.f.open = e.target.value; renderCrm(true); };
  $('cNew').onclick = () => openLead(null);
}
function crmFiltered() {
  const f = C.f;
  const t0 = startToday(), isDue = l => l.proxMs && l.proxMs < t0 + 864e5, isStale = l => !l.proxMs || Date.now() - (l.updatedMs || l.createdMs) > 7 * 864e5;
  return C.leads.filter(l => (f.flag !== 'due' || (!CLOSED(l.etapa) && isDue(l))) && (f.flag !== 'stale' || (!CLOSED(l.etapa) && isStale(l))) && (!f.ciudad || leadCity(l) === f.ciudad) && (!f.etapa || l.etapa === f.etapa) && (!f.owner || l.owner === f.owner)
    && (f.open === '1' ? !CLOSED(l.etapa) : f.open === 'won' ? l.etapa === 'Ganado' : f.open === 'lost' ? l.etapa === 'Perdido' : true)
    && (!f.q || [l.empresa, l.contacto, l.ciudad, l.nit, l.owner].join(' ').toLowerCase().includes(f.q)));
}
function renderCrm(fromData) {
  crmShell();
  if (!fromData) loadCrm(false);
  if (!C.at) return;
  const keep = (sel, vals, first) => { const v = $(sel).value; $(sel).innerHTML = `<option value="">${first}</option>` + vals.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join(''); };
  keep('cEt', C.etapas, 'Todas las etapas');
  keep('cOw', [...new Set([...C.sellers, ...C.leads.map(l => l.owner).filter(Boolean)])].sort(), 'Todos los asesores');
  $('cEt').value = C.f.etapa; $('cOw').value = C.f.owner; $('cOpen').value = C.f.open;
  const mode = curView() === 'leads' ? 'leads' : 'crm';
  $('cBar').hidden = mode !== 'leads';
  const goLeads = () => { if (curView() !== 'leads') location.hash = '#leads'; else renderCrm(true); };
  const L = C.f.owner ? C.leads.filter(l => l.owner === C.f.owner) : C.leads;
  const open = L.filter(l => !CLOSED(l.etapa)), t0 = startToday();
  const pipe = open.reduce((a, l) => a + (+l.consumoEst || 0), 0);
  const due = open.filter(l => l.proxMs && l.proxMs < t0 + 864e5).length;
  const stale = open.filter(l => !l.proxMs || Date.now() - (l.updatedMs || l.createdMs) > 7 * 864e5).length;
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const wonM = L.filter(l => l.etapa === 'Ganado' && l.wonMs >= m0.getTime());
  const won = L.filter(l => l.etapa === 'Ganado').length, lost = L.filter(l => l.etapa === 'Perdido').length;
  const K = (ic, l, v, s, cls, go) => `<div class="card k" ${go ? `data-cgo="${go}" style="cursor:pointer" title="Ver detalle"` : ''}><span class="ki" style="color:var(${cls});background:color-mix(in srgb,var(${cls}) 13%,transparent)">${ico(ic, 20)}</span><div><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div></div>`;
  const pendInst = C.inst.filter(x => x.estado !== 'Instalada');
  const byLeadInst = {}; pendInst.forEach(x => (byLeadInst[x.leadId] = byLeadInst[x.leadId] || []).push(x));
  const SK = { emp: l => (l.empresa || '').toLowerCase(), av: l => { const a = avance(l); return a == null ? -1 : a; }, venta: l => +l.consumoEst || 0, prox: l => l.proxMs || 9e15, ult: l => l.updatedMs || l.createdMs || 0, dias: l => CLOSED(l.etapa) ? -1 : (daysIn(l) ?? -1) };
  const sk = SK[C.sort.k] || SK.prox, sd = C.sort.d;
  const F = crmFiltered().sort((a, b) => { const x = sk(a), y = sk(b); return (x < y ? -1 : x > y ? 1 : 0) * sd || (a.proxMs || 9e15) - (b.proxMs || 9e15); });
  const TH = (k, t, cls) => `<th data-sort="${k}" class="${cls || ''}" style="cursor:pointer;white-space:nowrap;user-select:none" title="Ordenar">${t} <span style="opacity:${C.sort.k === k ? 1 : .35}">${C.sort.k === k ? (C.sort.d > 0 ? '▲' : '▼') : '↕'}</span></th>`;
  const acts = open.slice().sort((a, b) => (a.proxMs || 0) - (b.proxMs || 0)).filter(l => !l.proxMs || l.proxMs < t0 + 3 * 864e5).slice(0, 12);
  const DASH = `
    <div class="grid kpis">
      ${K('brief', 'Leads abiertos', open.length, `${cop(pipe)} / mes en venta estimada`, '--acc', 'open')}
      ${K('clock', 'Acciones para hoy o vencidas', due, 'según la próxima acción', due ? '--bad' : '--ok', 'due')}
      ${K('alert', 'Sin gestión', stale, 'sin próxima acción o +7 días sin movimiento', stale ? '--warn' : '--ok', 'stale')}
      ${K('check', 'Ganados este mes', wonM.length, `${cop(wonM.reduce((a, l) => a + (+l.consumoEst || 0), 0))} / mes`, '--ok', 'won')}
      ${K('list', 'Máquinas solicitadas', TIPOS.reduce((a, t) => a + qtyBy(open, t), 0), TIPOS.map(t => qtyBy(open, t) + ' ' + (t === 'Bebidas frías' ? 'bebidas' : t.toLowerCase())).join(' · ') + ' · en leads abiertos', '--c4', 'open')}
      ${K('machine', 'Máquinas por instalar', C.inst.filter(x => x.estado !== 'Instalada').reduce((a, x) => a + (+x.cantidad || 0), 0), TIPOS.map(t => C.inst.filter(x => x.estado !== 'Instalada' && x.tipo === t).reduce((a, x) => a + (+x.cantidad || 0), 0) + ' ' + (t === 'Bebidas frías' ? 'bebidas' : t.toLowerCase())).join(' · '), '--bad', 'won')}
      ${K('down', 'Tasa de conversión', won + lost ? Math.round(won / (won + lost) * 100) + ' %' : '—', `${won} ganados · ${lost} perdidos`, '--c8', '')}
    </div>
    <div class="grid two">
      <div class="card"><h2>Embudo comercial</h2><p class="note" style="margin:-4px 0 8px">Leads abiertos por etapa y venta estimada mensual</p><div id="cFun"></div></div>
      <div class="card"><h2>${role() === 'admin' && !C.f.owner ? 'Leads abiertos por asesor' : 'Próximas acciones'}</h2><div id="cSide"></div></div>
    </div>
    ${cityCard(open)}
    ${role() === 'admin' && Object.keys(byLeadInst).length ? `<div class="card wide"><h2>Instalaciones por hacer</h2><p class="note" style="margin:-4px 0 8px">Clientes ganados que Operaciones debe instalar</p>
      <div class="tw"><table><thead><tr><th>Empresa</th><th>Máquinas</th><th>Dirección</th><th>Contacto</th><th>Ganado</th><th></th></tr></thead><tbody>${Object.keys(byLeadInst).map(id => { const l = C.leads.find(x => x.id === id) || {}; const it = byLeadInst[id]; return `<tr><td class="wrap"><a href="#" data-l="${esc(id)}">${esc(it[0].empresa)}</a></td><td>${esc(it.map(x => x.cantidad + ' ' + x.tipo).join(', '))}</td><td class="wrap">${esc([it[0].direccion, it[0].ciudad].filter(Boolean).join(', ') || '—')}</td><td>${esc([it[0].contacto, it[0].telefono].filter(Boolean).join(' · ') || '—')}</td><td>${dayOf(l.wonMs)}</td><td><button data-inst="${esc(id)}">Marcar instalada</button></td></tr>`; }).join('')}</tbody></table></div></div>` : ''}
`;
  const LEADS = `    ${(() => { const ch = []; const fl = { due: 'Acciones para hoy o vencidas', stale: 'Sin gestión' }; if (C.f.flag) ch.push(['flag', fl[C.f.flag]]); if (C.f.ciudad) ch.push(['ciudad', C.f.ciudad]); if (C.f.etapa) ch.push(['etapa', C.f.etapa]); if (C.f.owner) ch.push(['owner', C.f.owner]); return ch.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px">${ch.map(([k, t]) => `<button data-clr="${k}" style="font-size:12px">${esc(t)} ✕</button>`).join('')}</div>` : ''; })()}
    <div class="card wide"><h2>Leads <span class="mut" style="font-weight:400">(${F.length})</span></h2>
      <div class="tw"><table><thead><tr>${TH('emp', 'Empresa')}<th>Ciudad</th><th>Asesor</th>${TH('dias', 'Etapa')}${TH('av', 'Avance')}<th>Máquinas</th>${TH('venta', 'Venta est./mes', 'num')}<th>Prefactibilidad</th>${TH('prox', 'Próxima acción')}${TH('ult', 'Última gestión')}</tr></thead>
      <tbody>${F.length ? F.map(l => { const n = nextState(l); return `<tr data-l="${esc(l.id)}" style="cursor:pointer"><td class="wrap"><b>${esc(l.empresa)}</b><div class="mut" style="font-size:12px">${esc(l.contacto || '')}</div></td><td>${esc(l.ciudad ? leadCity(l) : '—')}</td><td>${esc(l.owner || '—')}</td><td>${etPill(l.etapa)}${!CLOSED(l.etapa) && daysIn(l) != null ? `<div class="mut" style="font-size:11px">${daysIn(l)} días en la etapa</div>` : ''}</td><td>${avBar(l)}</td><td>${esc(maqTxt(l))}</td><td class="num">${cop(l.consumoEst)}</td><td>${pfPill(l.prefact)}</td><td style="color:${n.cls};font-weight:600">${esc(n.txt)}<div class="mut" style="font-size:12px;font-weight:400">${esc(CLOSED(l.etapa) ? '' : l.proxAccion || '')}</div></td><td>${dayOf(l.updatedMs || l.createdMs)}</td></tr>`; }).join('') : `<tr><td colspan="10" class="empty">${C.leads.length ? 'No hay leads con estos filtros.' : 'Aún no hay leads. Crea el primero con “Nuevo lead”.'}</td></tr>`}</tbody></table></div></div>`;
  $('crmBody').innerHTML = mode === 'leads' ? LEADS : DASH;
  if (mode === 'crm') {
  const stages = C.etapas.filter(e => !CLOSED(e));
  const fun = stages.map(e => { const x = open.filter(l => l.etapa === e); return { l: e, v: x.length, val: x.reduce((a, l) => a + (+l.consumoEst || 0), 0), fn: () => { C.f = Object.assign(C.f, { etapa: e, open: '', flag: '', ciudad: '' }); goLeads(); } }; });
  bars($('cFun'), fun.some(x => x.v) ? fun : [], Math.max(1, ...fun.map(x => x.v)), r => `${r.v} · ${cop(r.val)}`, r => `var(${ETC[r.l] || '--acc'})`);
  if (!fun.some(x => x.v)) $('cFun').innerHTML = '<div class="empty">Sin leads abiertos.</div>';
  if (role() === 'admin' && !C.f.owner) {
    const ow = {}; open.forEach(l => { const k = l.owner || '—'; (ow[k] = ow[k] || { v: 0, val: 0 }).v++; ow[k].val += +l.consumoEst || 0; });
    const rr = Object.entries(ow).map(([l, o]) => ({ l, v: o.v, val: o.val, fn: () => { C.f = Object.assign(C.f, { owner: l, open: '1', etapa: '', flag: '' }); goLeads(); } })).sort((a, b) => b.v - a.v);
    const PAL = ['#00A0D2', '#ED3142', '#7C4DCC', '#F59E0B', '#16A34A', '#0D9488', '#DB2777', '#8B5A2B'], sl = [...new Set([...C.sellers, ...C.leads.map(l => l.owner)].filter(Boolean))].sort();
    bars($('cSide'), rr, rr[0]?.v || 1, r => `${r.v} · ${cop(r.val)}`, r => PAL[Math.max(0, sl.indexOf(r.l)) % PAL.length]);
    if (!rr.length) $('cSide').innerHTML = '<div class="empty">Sin leads abiertos.</div>';
  } else {
    $('cSide').innerHTML = acts.length ? `<div class="tl">${acts.map(l => { const n = nextState(l); return `<div class="it op" data-l="${esc(l.id)}" style="cursor:pointer"><div><b>${esc(l.empresa)}</b> ${etPill(l.etapa)}</div><div style="color:${n.cls};font-weight:600;font-size:13px">${esc(n.txt)}</div><div class="mut" style="font-size:12px">${esc(l.proxAccion || 'Define la próxima acción')}</div></div>`; }).join('')}</div>` : '<div class="empty">No tienes acciones pendientes en los próximos 3 días.</div>';
  }
  }
  $('crmBody').querySelectorAll('[data-city]').forEach(x => x.onclick = () => { C.f = Object.assign(C.f, { ciudad: x.dataset.city, open: '1', etapa: '', flag: '' }); goLeads(); });
  $('crmBody').querySelectorAll('[data-clr]').forEach(x => x.onclick = () => { C.f[x.dataset.clr] = ''; renderCrm(true); });
  $('crmBody').querySelectorAll('th[data-sort]').forEach(x => x.onclick = () => { const k = x.dataset.sort; C.sort = C.sort.k === k ? { k, d: -C.sort.d } : { k, d: (k === 'av' || k === 'venta' || k === 'ult' || k === 'dias') ? -1 : 1 }; renderCrm(true); });
  $('crmBody').querySelectorAll('[data-l]').forEach(x => x.onclick = e => { e.preventDefault(); openLead(x.dataset.l); });
  $('crmBody').querySelectorAll('[data-cgo]').forEach(x => x.onclick = () => {
    const g = x.dataset.cgo;
    C.f = Object.assign(C.f, { etapa: '', ciudad: '', q: '', open: g === 'won' ? 'won' : '1', flag: g === 'due' || g === 'stale' ? g : '' }); $('cQ').value = '';
    goLeads();
  });
  $('crmBody').querySelectorAll('[data-inst]').forEach(b => b.onclick = async () => {
    if (!confirm('¿Confirmas que Operaciones ya instaló las máquinas de este cliente?')) return;
    b.disabled = true; try { await api('leadOp', { id: b.dataset.inst, op: 'installed' }); toast('Instalación registrada'); await loadCrm(true); } catch (x) { b.disabled = false; alert(x.message); }
  });
}
function maqRow(m) { return `<div class="mrow" style="display:flex;gap:8px;margin-bottom:6px"><select data-m="t" style="flex:1">${TIPOS.map(t => `<option ${m && m.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select><input data-m="q" type="number" min="1" max="99" value="${m ? esc(m.cantidad) : 1}" style="width:80px"><button type="button" data-m="x" title="Quitar">${ico('x', 14)}</button></div>`; }
function openLead(id) {
  const l = id ? C.leads.find(x => x.id === id) : null;
  if (id && !l) return;
  const d = l || { etapa: 'Prospecto', modalidad: 'Consumo amplio', maquinas: [], owner: S.user.name };
  const sellers = [...new Set([...C.sellers, d.owner].filter(Boolean))].sort();
  const form = `<form id="fL" class="fg" style="margin-top:6px">
      <label class="full">Empresa *<input name="empresa" required maxlength="200" value="${esc(d.empresa || '')}"></label>
      <label>NIT<input name="nit" maxlength="40" value="${esc(d.nit || '')}"></label>
      <label>Segmento<input name="segmento" list="segL" maxlength="80" value="${esc(d.segmento || '')}" placeholder="Empresa, hospital, aeropuerto…"></label>
      <label>Contacto<input name="contacto" maxlength="120" value="${esc(d.contacto || '')}"></label>
      <label>Cargo<input name="cargo" maxlength="120" value="${esc(d.cargo || '')}"></label>
      <label>Teléfono<input name="telefono" maxlength="40" value="${esc(d.telefono || '')}"></label>
      <label>Correo<input name="correo" type="email" maxlength="120" value="${esc(d.correo || '')}"></label>
      <label>Ciudad<select name="ciudadSel">${(() => { const cur = d.ciudad ? leadCity(d) : '', opts = [...new Set([...CIUDADES, ...C.leads.map(leadCity).filter(c => c !== 'Sin ciudad')])].sort((x, y) => x.localeCompare(y, 'es')); return `<option value="">— Selecciona —</option>${opts.map(c => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__otra">Otra ciudad…</option>`; })()}</select><input name="ciudad" type="hidden" value="${esc(d.ciudad ? leadCity(d) : '')}"><input name="ciudadOtra" maxlength="80" placeholder="Escribe la ciudad" hidden style="margin-top:6px"></label>
      <label>Dirección<input name="direccion" maxlength="200" value="${esc(d.direccion || '')}"></label>
      <label>Origen<input name="origen" list="oriL" maxlength="80" value="${esc(d.origen || '')}" placeholder="Referido, licitación, visita…"></label>
      ${role() === 'admin' ? `<label>Asesor<select name="owner">${sellers.map(s => `<option ${s === d.owner ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : ''}
      <div class="full" style="border-top:1px solid var(--line);padding-top:10px"><b>Máquinas a instalar</b></div>
      <div class="full" id="mRows">${(d.maquinas && d.maquinas.length ? d.maquinas : [null]).map(maqRow).join('')}</div>
      <div class="full"><button type="button" id="mAdd">${ico('plus', 14)} Agregar tipo de máquina</button></div>
      <label>Modalidad<select name="modalidad"><option ${d.modalidad !== 'Subsidiada' ? 'selected' : ''}>Consumo amplio</option><option ${d.modalidad === 'Subsidiada' ? 'selected' : ''}>Subsidiada</option></select></label>
      <label>Personas en el sitio<input name="personas" type="number" min="0" value="${esc(d.personas || '')}"></label>
      <label>Venta estimada mensual ($)<input name="consumoEst" type="number" min="0" step="10000" value="${esc(d.consumoEst || '')}"></label>
      <label id="subL">Subsidio garantizado mensual ($)<input name="subsidioMes" type="number" min="0" step="10000" value="${esc(d.subsidioMes || '')}"></label>
      <div class="full" id="pfBox"></div>
      <div class="full" style="border-top:1px solid var(--line);padding-top:10px"><b>Seguimiento</b></div>
      <label>Próxima acción<input name="proxAccion" maxlength="300" value="${esc(d.proxAccion || '')}" placeholder="Ej.: enviar propuesta"></label>
      <label>Fecha próxima acción<input name="proxMs" type="date" value="${toInputDate(d.proxMs)}"></label>
      <label>Cierre estimado<input name="cierreEstMs" type="date" value="${toInputDate(d.cierreEstMs)}"></label>
      ${l ? '' : '<label class="full">Nota inicial<textarea name="nota" rows="2" maxlength="1000" placeholder="Cómo llegó el lead, qué necesita…"></textarea></label>'}
      <datalist id="segL"><option>Empresa / oficinas</option><option>Hospital / clínica</option><option>Aeropuerto</option><option>Universidad / colegio</option><option>Entidad pública</option><option>Industria / planta</option><option>Conjunto residencial</option><option>Transporte / metro</option></datalist>
      <datalist id="oriL"><option>Referido</option><option>Licitación</option><option>Visita en frío</option><option>Llamada entrante</option><option>Página web</option><option>Aliado (Postobón)</option><option>Cliente actual</option></datalist>
      <div class="full act"><button type="button" onclick="dlg.close()">Cancelar</button><button class="pri" type="submit">${l ? 'Guardar cambios' : 'Crear lead'}</button></div>
    </form>`;
  if (!l) { openDlg('Nuevo lead', 'Datos de la oportunidad comercial', form); bindLeadForm(null); return; }
  const n = nextState(l), insts = C.inst.filter(x => x.leadId === l.id);
  openDlg(l.empresa, `${l.etapa} · Asesor: ${l.owner || '—'}`, `
    <div class="meta">
      <div>Etapa<b>${etPill(l.etapa)}</b></div>
      <div>Venta estimada<b>${cop(l.consumoEst)} / mes</b></div>
      <div>Máquinas<b>${esc(maqTxt(l))}</b></div>
      <div>Prefactibilidad<b>${pfPill(l.prefact)}</b></div>
      <div>Próxima acción<b style="color:${n.cls}">${esc(n.txt)}</b></div>
      <div>Cierre estimado<b>${dayOf(l.cierreEstMs)}</b></div>
    </div>
    ${stepper(l)}
    ${l.etapa === 'Perdido' ? `<div class="banner">Perdido: ${esc(l.motivoPerdida || '')}</div>` : ''}
    ${insts.length ? `<p><b>Instalación:</b> ${insts.map(x => `${esc(x.cantidad + ' ' + x.tipo)} · <span class="pill ${x.estado === 'Instalada' ? 'p-ok' : 'p-w'}">${esc(x.estado)}</span>`).join(' · ')}</p>` : ''}
    <h2>Pasos de la gestión <span class="mut" style="font-weight:400;font-size:13px">· avance ${avance(l) ?? '—'}${avance(l) != null ? ' %' : ''}</span></h2><div id="lSteps">${checklist(l)}</div>
    <h2>Cambiar etapa</h2>
    <div class="chips" id="lStages" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${C.etapas.map(e => `<button type="button" data-e="${esc(e)}" ${e === l.etapa ? 'class="pri" disabled' : ''}>${esc(e)}</button>`).join('')}</div>
    ${CLOSED(l.etapa) ? '' : `<h2>Registrar gestión</h2>
    <form id="fG" class="fg">
      <label>Tipo<select name="kind">${GESTIONES.map(g => `<option>${g}</option>`).join('')}</select></label>
      <label>Fecha próxima acción<input name="proxMs" type="date" value="${toInputDate(l.proxMs)}"></label>
      <label class="full">Qué pasó *<textarea name="text" rows="2" required maxlength="1000" placeholder="Ej.: se habló con compras, piden propuesta con subsidio"></textarea></label>
      <label class="full">Próxima acción<input name="proxAccion" maxlength="300" value="${esc(l.proxAccion || '')}"></label>
      <div class="full act"><button class="pri" type="submit">Guardar gestión</button></div>
    </form>`}
    <h2>Historial</h2><div class="tl">${(l.log || []).slice().reverse().map(x => `<div class="it"><div class="mut" style="font-size:12px">${fmtD(x.ms)} · ${esc(x.by)}</div><div>${esc(x.t)}</div></div>`).join('') || '<div class="empty">Sin gestiones.</div>'}</div>
    <details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Editar datos del lead</summary>${form}</details>`);
  bindLeadForm(l);
  $('lSteps').querySelectorAll('[data-step]').forEach(c => c.onchange = async () => {
    c.disabled = true;
    try { await api('leadOp', { id: l.id, op: 'step', step: c.dataset.step, done: c.checked }); await loadCrm(true); openLead(l.id); }
    catch (x) { c.checked = !c.checked; c.disabled = false; alertBox(x.message); }
  });
  $('lStages').querySelectorAll('[data-e]').forEach(b => b.onclick = async () => {
    const e = b.dataset.e; let motivo = '';
    if (e === 'Perdido') { motivo = prompt('¿Por qué se perdió? (precio, competencia, no cumple el mínimo, sin respuesta…)'); if (!motivo || !motivo.trim()) return; }
    if (e === 'Ganado' && !confirm('Al marcarlo como ganado se avisa a Operaciones para programar la instalación de ' + maqTxt(l) + '. ¿Continuar?')) return;
    b.disabled = true;
    try { await api('leadOp', { id: l.id, op: 'stage', etapa: e, motivo }); await loadCrm(true); openLead(l.id); toast(e === 'Ganado' ? 'Cliente ganado. Se avisó a Operaciones.' : 'Etapa actualizada'); }
    catch (x) { b.disabled = false; alertBox(x.message); }
  });
  if ($('fG')) $('fG').onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), btn = e.submitter; btn.disabled = true;
    try { await api('leadOp', { id: l.id, op: 'note', kind: f.get('kind'), text: f.get('text'), proxMs: fromInputDate(f.get('proxMs')), proxAccion: f.get('proxAccion') }); await loadCrm(true); openLead(l.id); toast('Gestión guardada'); }
    catch (x) { btn.disabled = false; alertBox(x.message); }
  };
}
function bindLeadForm(l) {
  const f = $('fL'); if (!f) return;
  const calc = () => {
    const maq = [...f.querySelectorAll('.mrow')].map(r => ({ tipo: r.querySelector('[data-m=t]').value, cantidad: +r.querySelector('[data-m=q]').value || 0 })).filter(m => m.cantidad > 0);
    const sub = f.elements.modalidad.value === 'Subsidiada';
    $('subL').hidden = !sub;
    const req = reqOf({ maquinas: maq }), base = Math.max(+f.elements.consumoEst.value || 0, sub ? (+f.elements.subsidioMes.value || 0) : 0);
    const p = !req || !base ? '' : base >= req ? 'Apto' : base >= req * 0.7 ? 'Apto con condiciones' : 'No apto';
    $('pfBox').innerHTML = req ? `<div class="banner" style="background:var(--bg2,transparent);border:1px solid var(--line)">Prefactibilidad: ${pfPill(p)} · Venta mínima requerida ${cop(req)} / mes (café $1,5M, snacks $1,7M, bebidas frías $1,8M por máquina)${base ? ` · estimado ${cop(base)} (${Math.round(base / req * 100)} %)` : ' · falta la venta estimada'}</div>` : '';
    return maq;
  };
  const cs = f.elements.ciudadSel, co = f.elements.ciudadOtra, ch = f.elements.ciudad;
  const syncCity = () => { co.hidden = cs.value !== '__otra'; ch.value = cs.value === '__otra' ? co.value.trim() : cs.value; };
  cs.onchange = () => { syncCity(); if (!co.hidden) co.focus(); }; co.oninput = syncCity;
  f.oninput = f.onchange = e => { if (e && (e.target === cs || e.target === co)) syncCity(); calc(); };
  $('mAdd').onclick = () => { $('mRows').insertAdjacentHTML('beforeend', maqRow(null)); calc(); };
  $('mRows').onclick = e => { const b = e.target.closest('[data-m=x]'); if (b) { b.closest('.mrow').remove(); calc(); } };
  calc();
  f.onsubmit = async e => {
    e.preventDefault(); const g = n => (f.elements[n] ? f.elements[n].value : ''), btn = e.submitter; btn.disabled = true;
    const lead = { id: l ? l.id : '', maquinas: calc(), proxMs: fromInputDate(g('proxMs')), cierreEstMs: fromInputDate(g('cierreEstMs')) };
    ['empresa', 'nit', 'segmento', 'contacto', 'cargo', 'telefono', 'correo', 'ciudad', 'direccion', 'origen', 'owner', 'modalidad', 'personas', 'consumoEst', 'subsidioMes', 'proxAccion', 'nota'].forEach(k => lead[k] = g(k));
    try { const j = await api('leadSave', { lead }); await loadCrm(true); openLead(j.id); toast(l ? 'Lead actualizado' : 'Lead creado'); }
    catch (x) { btn.disabled = false; alertBox(x.message); }
  };
}

/* ===================== Servicios y Colectas · Auditoría de Colectas ===================== */
const K$ = { d: null, at: 0, busy: false, op: null, audC: null, audAll: false, prog: { ruta: '', edit: null }, v: { desde: 0, hasta: 0, ciudad: '', ruta: '', op: '', maq: '' }, fEst: 'abiertos' };
const money = n => { const v = Math.round(+n || 0); return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('es-CO'); };
const nOf = v => +String(v ?? '').replace(/[^\d-]/g, '') || 0;
const diaStr = d => { d = String(d || ''); return d.length === 8 ? `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}` : '—'; };
const diaIn = v => v ? +v.replace(/-/g, '') : 0;
const diaOut = d => { d = String(d || ''); return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : ''; };
const diaDate = d => { d = String(d); return new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)); };
const diaLong = d => diaDate(d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
const toDia = t => t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate();
const todayDia = () => toDia(new Date());
const addDia = (d, n) => { const t = diaDate(d); t.setDate(t.getDate() + n); return toDia(t); };
const yesV = v => /^(s[ií]|si|yes|true|1|x)$/i.test(String(v ?? '').trim());
const cthumb = (id, label) => id ? `<a href="https://drive.google.com/file/d/${esc(id)}/view" target="_blank" rel="noopener" class="cth"><img src="https://drive.google.com/thumbnail?id=${esc(id)}&sz=w1000" loading="lazy" alt="${esc(label)}" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'Ver foto'}))"><span>${esc(label)}</span></a>` : '';
const isAudR = () => role() === 'admin' || role() === 'auditor';
const isProgR = () => role() === 'admin' || role() === 'supervisor';

(function colCss() {
  document.head.insertAdjacentHTML('beforeend', `<style>
  .camov{position:fixed;inset:0;z-index:9999;background:#000;display:flex;flex-direction:column}
  .camov video{flex:1;width:100%;min-height:0;object-fit:contain;background:#000}
  .camtop{color:#fff;padding:12px 16px;font-weight:700;font-size:15px;background:rgba(0,0,0,.6)}
  .cambar{display:flex;align-items:center;justify-content:space-between;padding:16px 24px calc(16px + env(safe-area-inset-bottom));background:rgba(0,0,0,.6)}
  .cambar button{background:none;border:0;color:#fff;font-size:15px;font-weight:600}
  .cambar .shot{width:72px;height:72px;border-radius:50%;border:5px solid #fff;background:#ED3142;box-shadow:0 0 0 3px #000 inset}
  .cambar span{width:60px}
  .cth{display:inline-flex;flex-direction:column;gap:4px;text-decoration:none;color:var(--mut);font-size:12px;font-weight:600;max-width:100%}
  .cth img{width:100%;max-width:340px;max-height:280px;object-fit:contain;border-radius:10px;border:1px solid var(--line);background:var(--bg)}
  .cphoto{border:2px dashed var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
  .cphoto img{max-width:100%;max-height:260px;border-radius:8px}
  .cphoto .big{width:100%;padding:18px;font-size:16px;font-weight:700}
  .cstep{border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:12px;background:var(--card)}
  .cstep h3{margin:0 0 10px;font-size:15px;display:flex;align-items:center;gap:8px}
  .cstep h3 .no{display:inline-flex;width:26px;height:26px;border-radius:50%;background:var(--acc);color:#fff;align-items:center;justify-content:center;font-size:13px}
  .nin{font-size:20px;font-weight:700;letter-spacing:.02em;font-variant-numeric:tabular-nums;width:100%}
  .nok{font-size:12px;font-weight:700;margin-top:2px;min-height:16px}
  .cm-row{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:var(--card)}
  .cm-row .n{flex:1;min-width:0}.cm-row .n b{display:block}
  .cgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;align-items:start}
  .vrow{border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:12px;background:var(--card)}
  .vrow table td{padding:3px 8px 3px 0}
  .vtag{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
  </style>`);
})();

async function loadCol(force) {
  if (K$.busy) { if (force) K$.again = true; return; }
  if (!force && K$.d && Date.now() - K$.at < 45000) return;
  K$.busy = true;
  try {
    const p = {}; if (isAudR() && K$.v.desde) { p.desde = K$.v.desde; p.hasta = K$.v.hasta; }
    const j = await api('col', p); K$.at = Date.now();
    const sig = JSON.stringify(Object.assign({}, j, { now: 0 }));
    if (sig === K$.sig) return;
    K$.sig = sig; K$.d = j; renderCol(true);
  } catch (e) { const b = $('colBody'); if (b) b.innerHTML = `<div class="banner">${esc(e.code === 'net' ? 'Sin conexión. Intenta de nuevo cuando tengas señal.' : e.message)}</div>`; }
  finally { K$.busy = false; if (K$.again) { K$.again = false; loadCol(true); } }
}
function colShell() {
  let sec = $('v-col');
  if (!sec) { $('v-maquinas').insertAdjacentHTML('afterend', '<section id="v-col" hidden><div id="colBody"><div class="empty">Cargando…</div></div></section>'); sec = $('v-col'); }
  return sec;
}
function renderCol(fromData) {
  colShell();
  if (!fromData) loadCol(false);
  if (!K$.d) { $('colBody').innerHTML = '<div class="empty">Cargando…</div>'; return; }
  const v = curView();
  if (v === 'colecta') renderMyCol(); else if (v === 'programar') renderProg(); else if (v === 'colmaq') renderColMaq();
  else if (v === 'auditoria') renderAud(); else if (v === 'consig') renderConsig(); else if (v === 'ventas') renderVentas(); else if (v === 'faltantes') renderFalt(); else if (v === 'difs') renderDifs();
}

/* ---------- Cámara en vivo (no permite galería) ---------- */
function takePhoto(label, mark) {
  return new Promise(async (res, rej) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return rej(new Error('Este navegador no permite usar la cámara. Abre la app en Chrome o Safari actualizados.'));
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); }
    catch (e) { return rej(new Error('Debes permitir el acceso a la cámara para tomar la foto.')); }
    const ov = document.createElement('div'); ov.className = 'camov';
    ov.innerHTML = `<div class="camtop">${esc(label)}</div><video playsinline autoplay muted></video><div class="cambar"><button type="button" data-x>Cancelar</button><button type="button" class="shot" data-s aria-label="Tomar foto"></button><span></span></div>`;
    document.body.appendChild(ov);
    const vid = ov.querySelector('video'); vid.srcObject = stream;
    const stop = () => { stream.getTracks().forEach(t => t.stop()); ov.remove(); };
    ov.querySelector('[data-x]').onclick = () => { stop(); rej(Object.assign(new Error('cancel'), { cancel: true })); };
    ov.querySelector('[data-s]').onclick = () => {
      const w0 = vid.videoWidth, h0 = vid.videoHeight; if (!w0) return;
      const k = Math.min(1, 1600 / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
      g.drawImage(vid, 0, 0, w, h);
      const fs = Math.max(14, Math.round(w / 45)), band = fs * 2.9;
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, h - band, w, band);
      g.fillStyle = '#fff'; g.font = `600 ${fs}px Arial`;
      g.fillText(mark, fs * .6, h - band + fs * 1.2);
      g.fillText(new Date().toLocaleString('es-CO') + ' · ' + (S.user ? S.user.name : ''), fs * .6, h - band + fs * 2.45);
      cv.toBlob(b => { stop(); b ? res(b) : rej(new Error('No se pudo tomar la foto')); }, 'image/jpeg', .85);
    };
  });
}
function getGps() {
  return new Promise(res => { if (!navigator.geolocation) return res(''); navigator.geolocation.getCurrentPosition(p => res(p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5)), () => res(''), { timeout: 6000, maximumAge: 60000 }); });
}
// Campos numéricos que no permiten pegar, arrastrar ni copiar
function secureNum(el, onchg) {
  const block = e => { e.preventDefault(); toast('Escribe el valor a mano, como se ve en la foto'); };
  ['paste', 'drop', 'copy', 'cut', 'contextmenu'].forEach(t => el.addEventListener(t, block));
  el.addEventListener('beforeinput', e => { if (/insertFrom|insertReplacementText/.test(e.inputType)) block(e); });
  el.addEventListener('input', () => { const d = el.value.replace(/\D/g, '').slice(0, 12); el.value = d ? (+d).toLocaleString('es-CO') : ''; onchg && onchg(); });
}
function pairBlock(key, label) {
  return `<label>${label}<input class="nin" data-k="${key}" inputmode="numeric" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="0"></label>
    <label>Confirma el valor<input class="nin" data-k="${key}2" inputmode="numeric" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Vuelve a escribirlo"></label><div class="nok" data-ok="${key}"></div>`;
}
function bindPairs(root) {
  root.querySelectorAll('.nin').forEach(el => secureNum(el, () => {
    const k = el.dataset.k.replace(/2$/, ''), a = root.querySelector(`[data-k="${k}"]`).value, b = root.querySelector(`[data-k="${k}2"]`).value, o = root.querySelector(`[data-ok="${k}"]`);
    if (!o) return; o.textContent = !a || !b ? '' : a === b ? '✓ Los valores coinciden' : '✗ Los valores no coinciden'; o.style.color = a === b ? 'var(--ok)' : 'var(--bad)';
  }));
}
function pairVal(root, k, name) {
  const a = root.querySelector(`[data-k="${k}"]`).value, b = root.querySelector(`[data-k="${k}2"]`).value;
  if (!a) throw new Error('Escribe el valor de ' + name);
  if (a !== b) throw new Error('El valor y la confirmación de ' + name + ' no coinciden');
  return nOf(a);
}

/* ---------- Operador: Mi colecta ---------- */
function renderMyCol() {
  const d = K$.d, body = $('colBody');
  if (K$.op && K$.op.asset) return renderVisit();
  if (K$.op && K$.op.cierre) return renderCierre();
  const sent = {}; (d.visitas || []).forEach(v => sent[v.colectaId + '|' + v.asset] = 1);
  const L = (d.colectas || []).slice().sort((a, b) => (a.estado === 'Cerrada') - (b.estado === 'Cerrada') || +a.dia - +b.dia);
  if (!L.length) { body.innerHTML = `<div class="card"><div class="empty">${ico('cal', 30)}<div>No tienes colectas programadas.<br>Cuando Operaciones programe tu ruta aparecerá aquí.</div></div></div>`; return; }
  body.innerHTML = L.map(c => {
    const au = {}; (c.autoriz || []).forEach(x => au[x.asset] = x);
    const done = c.maquinas.filter(m => sent[c.id + '|' + m.asset] || (au[m.asset] && au[m.asset].estado === 'Autorizada')).length;
    const closed = c.estado === 'Cerrada';
    return `<div class="card wide" style="margin-bottom:14px"><h2>${ico('truck', 18)} Ruta ${esc(c.ruta)} · <span style="text-transform:capitalize">${esc(diaLong(c.dia))}</span></h2>
      <p class="note" style="margin:-4px 0 10px">${closed ? `Colecta cerrada · ${esc(c.cierreTipo || '')}` : `${done} de ${c.maquinas.length} máquinas listas. Atiende cada máquina en orden y al final cierra la colecta.`}</p>
      ${!closed && done === c.maquinas.length && c.plazoMs ? (Date.now() > +c.plazoMs ? '<div class="banner">Estás fuera del plazo de 2 horas para cerrar la colecta. Se notificó a Gerencia. Ciérrala de inmediato.</div>' : `<div class="banner" style="background:var(--warnb);color:var(--ink)">Tienes hasta las <b>${new Date(+c.plazoMs).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</b> para cerrar la colecta con la consignación.</div>`) : ''}
      ${c.maquinas.map((m, k) => { const ok = sent[c.id + '|' + m.asset], a = au[m.asset];
        const st = ok ? '<span class="pill p-ok">Enviada ✓</span>' : a ? `<span class="pill ${a.estado === 'Autorizada' ? 'p-n' : a.estado === 'Negada' ? 'p-b' : 'p-w'}">${a.estado === 'Solicitada' ? 'Esperando autorización' : a.estado === 'Autorizada' ? 'No atender · autorizado' : 'Autorización negada · debes atenderla'}</span>` : '<span class="pill p-w">Pendiente</span>';
        const can = !closed && !ok && !(a && (a.estado === 'Autorizada' || a.estado === 'Solicitada'));
        return `<div class="cm-row"><b style="width:26px;text-align:center;color:var(--mut)">${k + 1}</b><div class="n"><b>${esc(m.asset)} · ${esc(m.nombre)}</b>${st}</div>${can ? `<button class="pri" data-go="${esc(c.id)}|${esc(m.asset)}">Atender</button><button data-no="${esc(c.id)}|${esc(m.asset)}" title="No pude atender esta máquina">${ico('alert', 16)}</button>` : ''}</div>`; }).join('')}
      ${!closed && done === c.maquinas.length ? `<button class="pri" style="width:100%;padding:14px;font-size:16px;margin-top:6px" data-close="${esc(c.id)}">${ico('check', 18)} Cerrar colecta y registrar consignación</button>` : ''}
    </div>`;
  }).join('');
  body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const [cid, asset] = b.dataset.go.split('|'); K$.op = { cid, asset, ph: {} }; renderMyCol(); scrollTo(0, 0); });
  body.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { K$.op = { cid: b.dataset.close, cierre: true, ph: {} }; renderMyCol(); scrollTo(0, 0); });
  body.querySelectorAll('[data-no]').forEach(b => b.onclick = async () => {
    const [cid, asset] = b.dataset.no.split('|');
    const mot = prompt('¿Por qué no puedes atender la máquina ' + asset + '? Gerencia General debe autorizarlo para que puedas cerrar la colecta.');
    if (!mot || !mot.trim()) return;
    b.disabled = true; try { await api('colNoAtiende', { colectaId: cid, asset, motivo: mot }); toast('Solicitud enviada a Gerencia General'); await loadCol(true); } catch (e) { b.disabled = false; alert(e.message); }
  });
}
function photoBox(key, label) {
  const p = K$.op.ph[key];
  return `<div class="cphoto" data-ph="${key}">${p ? `<img src="${p.url}" alt="${esc(label)}"><button type="button" data-take="${key}">${ico('camera', 16)} Repetir foto</button>` : `<button type="button" class="pri big" data-take="${key}">${ico('camera', 20)} Tomar foto: ${esc(label)}</button><span class="mut" style="font-size:12px">Solo se permite foto tomada en este momento con la cámara</span>`}</div>`;
}
function bindPhotos(root, marks) {
  root.querySelectorAll('[data-take]').forEach(b => b.onclick = async () => {
    const k = b.dataset.take;
    try { const blob = await takePhoto(marks[k][0], marks[k][1]); const old = K$.op.ph[k]; if (old) URL.revokeObjectURL(old.url); K$.op.ph[k] = { blob, url: URL.createObjectURL(blob) }; root.querySelector(`[data-ph="${k}"]`).outerHTML = photoBox(k, marks[k][0]); bindPhotos(root, marks); }
    catch (e) { if (!e.cancel) alert(e.message); }
  });
}
async function upPhoto(k, asset, btn, txt) {
  const p = K$.op.ph[k]; if (!p) throw new Error('Falta una foto');
  if (p.id) return p.id;
  btn.textContent = txt;
  const r = await api('upload', { b64: await blobToB64(p.blob), mime: 'image/jpeg', kind: 'photo', asset }, 240000);
  p.id = r.id; return r.id;
}
function stepHead(n, N, title) {
  return `<div style="display:flex;gap:4px;margin:0 0 12px">${Array.from({ length: N }, (_, k) => `<span style="flex:1;height:6px;border-radius:3px;background:${k < n ? 'var(--ok)' : k === n ? 'var(--acc)' : 'var(--line)'}"></span>`).join('')}</div><div class="vtag" style="margin-bottom:4px">Paso ${n + 1} de ${N}</div><h3 style="margin:0 0 10px;font-size:17px">${title}</h3>`;
}
// Paso a paso estricto: no se avanza sin completar el paso; al final no se muestran valores
function renderVisit() {
  const c = K$.d.colectas.find(x => x.id === K$.op.cid), m = c && c.maquinas.find(x => x.asset === K$.op.asset);
  if (!m) { K$.op = null; return renderMyCol(); }
  const o = K$.op; o.vals = o.vals || {}; o.step = o.step || 0;
  const mk = t => `Máq ${m.asset} · ${t} · Ruta ${c.ruta}`;
  const marks = { ef: ['Histórico de EFECTIVO', mk('Histórico efectivo')], tj: ['Histórico de TARJETA', mk('Histórico tarjeta')] };
  const steps = ['ef'].concat(m.tarjeta ? ['tj'] : [], ['rec', 'fin']), N = steps.length, st = steps[o.step];
  const titles = { ef: 'Histórico de efectivo', tj: 'Histórico de tarjeta', rec: 'Efectivo recogido de la máquina', fin: 'Confirmar cierre de la máquina' };
  let inner = '';
  if (st === 'ef' || st === 'tj') inner = `${photoBox(st, marks[st][0])}<div class="fg" style="margin-top:10px" ${o.ph[st] ? '' : 'hidden'} data-vals>${pairBlock(st, 'Valor que se ve en la foto')}</div>${o.ph[st] ? '' : '<p class="note" style="margin-top:8px">Primero toma la foto; después podrás escribir el valor.</p>'}`;
  else if (st === 'rec') inner = `<div class="fg">${pairBlock('rec', 'Valor recogido en efectivo')}</div>`;
  else inner = `<div class="cstep" style="text-align:center;padding:22px"><div style="color:var(--ok)">${ico('check', 40)}</div><p style="font-size:16px;margin:8px 0 0">Completaste todos los pasos de la máquina <b>${esc(m.asset)}</b>.</p><p class="note">Al confirmar, la información se envía a Auditoría y ya no se puede modificar.</p></div>`;
  $('colBody').innerHTML = `<div class="card wide">
    <button data-back style="margin-bottom:10px">← Volver a la ruta</button>
    <h2>${esc(m.asset)} · ${esc(m.nombre)}</h2>
    <div class="cstep">${stepHead(o.step, N, titles[st])}${inner}</div>
    <div class="act" style="justify-content:space-between">${o.step > 0 ? '<button data-prev>← Paso anterior</button>' : '<span></span>'}
      ${st === 'fin' ? `<button class="pri" id="vSend" style="padding:14px 18px;font-size:16px">${ico('check', 18)} Confirmar cierre de la máquina</button>` : `<button class="pri" data-next style="padding:12px 18px;font-size:16px">Siguiente →</button>`}</div>
  </div>`;
  const root = $('colBody');
  bindPairs(root);
  root.querySelectorAll('[data-take]').forEach(b => b.onclick = async () => {
    const k = b.dataset.take;
    try { const blob = await takePhoto(marks[k][0], marks[k][1]); const old = o.ph[k]; if (old) URL.revokeObjectURL(old.url); o.ph[k] = { blob, url: URL.createObjectURL(blob) }; delete o.vals[k]; renderVisit(); }
    catch (e) { if (!e.cancel) alert(e.message); }
  });
  root.querySelector('[data-back]').onclick = () => { if (confirm('¿Salir de esta máquina? Se perderá lo que llevas y deberás empezar de nuevo.')) { Object.values(o.ph).forEach(p => p.url && URL.revokeObjectURL(p.url)); K$.op = null; renderMyCol(); } };
  const prev = root.querySelector('[data-prev]'); if (prev) prev.onclick = () => { o.step--; delete o.vals[steps[o.step]]; renderVisit(); };
  const next = root.querySelector('[data-next]');
  if (next) next.onclick = () => {
    try {
      if ((st === 'ef' || st === 'tj') && !o.ph[st]) throw new Error('Toma la foto del ' + titles[st].toLowerCase() + ' para continuar');
      o.vals[st] = pairVal(root, st, st === 'rec' ? 'efectivo recogido' : titles[st].toLowerCase());
      if ((st === 'ef') && !(o.vals.ef > 0)) { delete o.vals.ef; throw new Error('El histórico de efectivo debe ser mayor a cero'); }
      o.step++; renderVisit(); scrollTo(0, 0);
    } catch (x) { alert(x.message); }
  };
  const send = $('vSend');
  if (send) send.onclick = async () => {
    const need = ['ef', 'rec'].concat(m.tarjeta ? ['tj'] : []);
    if (need.some(k => o.vals[k] === undefined) || !o.ph.ef || (m.tarjeta && !o.ph.tj)) { o.step = 0; renderVisit(); return alert('Falta completar un paso. Revisa desde el inicio.'); }
    if (!confirm('¿Confirmas el cierre de la máquina ' + m.asset + '? Una vez enviada no se puede modificar.')) return;
    send.disabled = true;
    try {
      const gps = await getGps();
      const fotoEf = await upPhoto('ef', m.asset, send, 'Subiendo foto 1…');
      const fotoTj = m.tarjeta ? await upPhoto('tj', m.asset, send, 'Subiendo foto 2…') : '';
      send.textContent = 'Enviando…';
      await api('colVisita', { colectaId: c.id, asset: m.asset, histEf: o.vals.ef, histTj: m.tarjeta ? o.vals.tj : '', recogido: o.vals.rec, fotoEf, fotoTj, gps });
      Object.values(o.ph).forEach(p => p.url && URL.revokeObjectURL(p.url)); K$.op = null;
      toast(`Máquina ${m.asset} cerrada`); await loadCol(true); renderMyCol(); scrollTo(0, 0);
    } catch (x) { send.disabled = false; send.innerHTML = `${ico('check', 18)} Confirmar cierre de la máquina`; alert(x.code === 'net' ? 'Sin conexión. Lo que hiciste sigue guardado aquí; intenta de nuevo cuando tengas señal.' : x.message); }
  };
}
function renderCierre() {
  const c = K$.d.colectas.find(x => x.id === K$.op.cid); if (!c) { K$.op = null; return renderMyCol(); }
  const o = K$.op; o.step = o.step || 0; o.vals = o.vals || {};
  const marks = { cs: ['Comprobante de CONSIGNACIÓN', `Consignación · Ruta ${c.ruta} · ${diaStr(c.dia)}`] };
  const steps = o.tipo === 'caja' ? ['tipo', 'fin'] : ['tipo', 'cs', 'val', 'fin'], N = steps.length, st = steps[o.step];
  const titles = { tipo: '¿Qué hiciste con el dinero de la ruta?', cs: 'Foto del comprobante de consignación', val: 'Valor total consignado', fin: 'Confirmar cierre de la colecta' };
  let inner = '';
  if (st === 'tipo') inner = `<label style="display:flex;gap:10px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;font-size:15px"><input type="radio" name="tipo" value="consignacion" ${o.tipo !== 'caja' ? 'checked' : ''}> Lo consigné en el banco</label>
    <label style="display:flex;gap:10px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:10px;font-size:15px"><input type="radio" name="tipo" value="caja" ${o.tipo === 'caja' ? 'checked' : ''}> Lo dejé en caja (oficina)</label>`;
  else if (st === 'cs') inner = photoBox('cs', marks.cs[0]);
  else if (st === 'val') inner = `<div class="fg">${pairBlock('cs', 'Valor que dice el comprobante')}</div>`;
  else inner = `<div style="text-align:center;padding:16px"><div style="color:var(--ok)">${ico('check', 40)}</div><p style="font-size:16px;margin:8px 0">${o.tipo === 'caja' ? 'Registrarás que el dinero quedó en caja. Auditoría confirmará la consignación.' : 'Completaste el registro de la consignación.'}</p><label style="display:block;text-align:left">Observación (opcional)<textarea id="csNota" rows="2" maxlength="300"></textarea></label></div>`;
  const plazo = c.plazoMs ? new Date(+c.plazoMs) : null, late = plazo && Date.now() > +plazo;
  $('colBody').innerHTML = `<div class="card wide">
    <button data-back style="margin-bottom:10px">← Volver a la ruta</button>
    <h2>Cierre de colecta · Ruta ${esc(c.ruta)}</h2>
    ${plazo ? `<div class="banner" style="${late ? '' : 'background:var(--warnb);color:var(--ink)'}">${late ? 'Estás fuera del plazo de 2 horas para cerrar la colecta. Ciérrala de inmediato.' : 'Tienes hasta las <b>' + plazo.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + '</b> para cerrar la colecta.'}</div>` : ''}
    <div class="cstep">${stepHead(o.step, N, titles[st])}${inner}</div>
    <div class="act" style="justify-content:space-between">${o.step > 0 ? '<button data-prev>← Paso anterior</button>' : '<span></span>'}
      ${st === 'fin' ? `<button class="pri" id="csSend" style="padding:14px 18px;font-size:16px">${ico('check', 18)} Cerrar colecta</button>` : '<button class="pri" data-next style="padding:12px 18px;font-size:16px">Siguiente →</button>'}</div></div>`;
  const root = $('colBody'); bindPairs(root);
  root.querySelectorAll('[data-take]').forEach(b => b.onclick = async () => { try { const blob = await takePhoto(marks.cs[0], marks.cs[1]); if (o.ph.cs) URL.revokeObjectURL(o.ph.cs.url); o.ph.cs = { blob, url: URL.createObjectURL(blob) }; renderCierre(); } catch (e) { if (!e.cancel) alert(e.message); } });
  root.querySelector('[data-back]').onclick = () => { K$.op = null; renderMyCol(); };
  const prev = root.querySelector('[data-prev]'); if (prev) prev.onclick = () => { o.step--; if (steps[o.step] === 'val') delete o.vals.cs; renderCierre(); };
  const next = root.querySelector('[data-next]');
  if (next) next.onclick = () => {
    try {
      if (st === 'tipo') o.tipo = root.querySelector('[name=tipo]:checked').value === 'caja' ? 'caja' : 'consignacion';
      if (st === 'cs' && !o.ph.cs) throw new Error('Toma la foto del comprobante para continuar');
      if (st === 'val') { o.vals.cs = pairVal(root, 'cs', 'la consignación'); if (!(o.vals.cs > 0)) { delete o.vals.cs; throw new Error('El valor consignado debe ser mayor a cero'); } }
      o.step++; renderCierre(); scrollTo(0, 0);
    } catch (x) { alert(x.message); }
  };
  const send = $('csSend');
  if (send) send.onclick = async () => {
    const p = { colectaId: c.id, tipo: o.tipo || 'consignacion', nota: ($('csNota') || {}).value || '' };
    if (p.tipo === 'consignacion' && (!o.ph.cs || o.vals.cs === undefined)) { o.step = 0; renderCierre(); return alert('Falta completar un paso.'); }
    if (!confirm('¿Confirmas el cierre de la colecta? Una vez cerrada no se puede modificar.')) return;
    send.disabled = true;
    try {
      if (p.tipo === 'consignacion') { p.valor = o.vals.cs; p.foto = await upPhoto('cs', 'Consignacion ' + c.ruta, send, 'Subiendo comprobante…'); }
      send.textContent = 'Cerrando…';
      await api('colCierre', p); K$.op = null; toast('Colecta cerrada. ¡Gracias!'); await loadCol(true); renderMyCol();
    } catch (x) { send.disabled = false; send.innerHTML = `${ico('check', 18)} Cerrar colecta`; alert(x.message); }
  };
}

/* ---------- Programación de rutas (agrupada por ruta) ---------- */
function opOfRoute(ruta) { const k = String(ruta || '').trim().toLowerCase(); const o = (K$.d.ops || []).find(u => (u.rutas || []).some(r => String(r).trim().toLowerCase() === k)); return o ? o.name : ''; }
function renderProg() {
  const d = K$.d, gg = !!d.gg, M = (d.maquinas || []).slice().sort((a, b) => (+a.orden || 999) - (+b.orden || 999) || String(a.asset).localeCompare(b.asset, 'es', { numeric: true }));
  const R = {}; M.forEach(m => (R[m.ruta || 'Sin ruta'] = R[m.ruta || 'Sin ruta'] || []).push(m));
  const rutas = Object.keys(R).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  if (!K$.prog.dia) K$.prog.dia = new Date().getHours() >= 14 ? addDia(todayDia(), 1) : todayDia();
  K$.prog.open = K$.prog.open || {}; K$.prog.sel = K$.prog.sel || {}; K$.prog.opSel = K$.prog.opSel || {}; K$.prog.mSel = K$.prog.mSel || {};
  const dia = K$.prog.dia, vis = d.visitas || [];
  const cols = (d.colectas || []).filter(c => c.estado !== 'Cancelada');
  const ofDay = r => cols.find(c => c.ruta === r && +c.dia === dia);
  const pendAut = cols.flatMap(c => (c.autoriz || []).filter(x => x.estado === 'Solicitada').map(x => ({ c, x })));
  const enviadas = c => c.enviadas != null && c.enviadas !== '' ? +c.enviadas : vis.filter(v => v.colectaId === c.id).length;
  const ok = m => yesV(m.activo) && m.conBase !== false && !m.falla, aut = !!d.aut;
  const opts = (sel) => `<option value="">— Sin operador —</option>${(d.ops || []).map(o => `<option ${o.name === sel ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}`;
  $('colBody').innerHTML = `
    ${pendAut.length ? `<div class="card wide" style="border-color:var(--warn)"><h2>${ico('alert', 18)} Autorizaciones pendientes</h2>${pendAut.map(({ c, x }) => `<div class="cm-row"><div class="n"><b>Máq ${esc(x.asset)} · ${esc(c.ruta)} · ${diaStr(c.dia)}</b><span class="mut">${esc(c.operador)}: ${esc(x.motivo)}</span></div>${aut ? `<button class="pri" data-aut="${esc(c.id)}|${esc(x.asset)}|1">Autorizar</button><button data-aut="${esc(c.id)}|${esc(x.asset)}|0">Negar</button>` : '<span class="pill p-w">Espera autorización de José o David</span>'}</div>`).join('')}</div>` : ''}
    <div class="card wide"><h2>Programar rutas</h2>
      <div class="bar" style="margin:0 0 10px;flex-wrap:wrap"><label class="mut" style="display:flex;gap:6px;align-items:center">Fecha <input type="date" id="pDia" value="${diaOut(dia)}"></label>
        <input id="pQ" placeholder="Buscar ruta" value="${esc(K$.prog.q || '')}" style="flex:1;min-width:160px">
        <button id="pAll">Seleccionar todas</button><button class="pri" id="pGo">${ico('cal', 16)} Programar seleccionadas</button></div>
      <p class="note" style="margin:-2px 0 10px">Cada ruta trae su operador asignado (columna Rutas en Usuarios). Cámbialo solo si alguien debe reemplazarlo. Abre la ruta para ver o quitar máquinas.</p>
      ${!rutas.length ? '<div class="banner">No hay máquinas de colecta configuradas. Gerencia General debe cargarlas en “Máquinas colecta”.</div>' : rutas.filter(r => !K$.prog.q || r.toLowerCase().includes(K$.prog.q.toLowerCase())).map(r => {
        const L = R[r], c = ofDay(r), act = L.filter(ok), def = opOfRoute(r), opv = K$.prog.opSel[r] !== undefined ? K$.prog.opSel[r] : def;
        const ms = K$.prog.mSel[r] || new Set(act.map(m => m.asset)); K$.prog.mSel[r] = ms;
        return `<details class="vrow" style="padding:0" data-r="${esc(r)}" ${K$.prog.open[r] ? 'open' : ''}><summary style="display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;list-style:none;flex-wrap:wrap">
          ${c ? `<span style="width:18px"></span>` : `<input type="checkbox" data-sel="${esc(r)}" ${K$.prog.sel[r] ? 'checked' : ''} ${act.length ? '' : 'disabled'} onclick="event.stopPropagation()">`}
          <b style="flex:1;min-width:160px">${esc(r)}</b>
          <span class="mut" style="font-size:13px">${act.length} disponibles · ${L.filter(m => !yesV(m.activo)).length} inactivas${L.some(m => m.falla) ? ` · <b style="color:var(--bad)">${L.filter(m => m.falla).length} con falla</b>` : ''}</span>
          ${c ? `<span class="pill ${c.estado === 'Cerrada' ? 'p-ok' : c.estado === 'En curso' ? 'p-n' : 'p-w'}">${esc(c.estado)} · ${esc(c.operador)} · ${enviadas(c)}/${(c.maquinas || []).length}</span>` : `<select data-op="${esc(r)}" onclick="event.stopPropagation()" style="max-width:200px">${opts(opv)}</select>${opv && opv !== def ? '<span class="pill p-w">Reemplazo</span>' : !def ? '<span class="pill p-b">Sin operador asignado</span>' : ''}`}
        </summary><div style="padding:0 14px 12px">
          ${c ? `<div class="mut" style="margin-bottom:6px">Programada para ${esc(diaLong(dia))}. ${c.estado === 'Programada' && !enviadas(c) ? `<button data-cx="${esc(c.id)}">Cancelar programación</button>` : ''}</div>` : ''}
          ${L.map(m => { const can = ok(m), inC = c && (c.maquinas || []).includes(m.asset); return `<div style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line);flex-wrap:wrap"><label style="display:flex;flex-direction:row;gap:8px;align-items:center;font-size:14px;color:var(--ink);font-weight:500;flex:1;min-width:220px;margin:0"><input type="checkbox" data-m="${esc(r)}|${esc(m.asset)}" ${c ? 'disabled' : ''} ${(c ? inC : ms.has(m.asset)) && can ? 'checked' : ''} ${can ? '' : 'disabled'}> <b>${esc(m.asset)}</b> ${esc(m.nombre)}</label>
            ${m.falla ? `<span class="pill p-b" title="${esc(m.falla)}">Fuera de servicio (técnico)</span>` : ''}${m.conBase === false ? '<span class="pill p-b">Sin histórico base</span>' : ''}
            ${yesV(m.activo) ? '<span class="pill p-ok">Activa</span>' : `<span class="pill p-w" title="${esc(m.motivo || '')}">Inactiva</span>`}
            ${aut ? `<button data-tg="${esc(m.asset)}|${yesV(m.activo) ? 0 : 1}" style="font-size:12px;padding:4px 10px">${yesV(m.activo) ? 'Inactivar' : 'Activar'}</button>` : ''}
            ${!yesV(m.activo) && m.motivo ? `<div class="mut" style="width:100%;font-size:12px;padding-left:26px">Motivo: ${esc(m.motivo)}</div>` : ''}${m.falla ? `<div class="mut" style="width:100%;font-size:12px;padding-left:26px">Novedad técnica abierta: ${esc(m.falla)}</div>` : ''}</div>`; }).join('')}
        </div></details>`; }).join('')}
    </div>
    <div class="card wide"><h2>Colectas recientes</h2><div class="tw"><table><thead><tr><th>Fecha</th><th>Ruta</th><th>Operador</th><th>Estado</th><th class="num">Máquinas</th><th>Cierre</th></tr></thead><tbody>
      ${cols.slice().sort((a, b) => +b.dia - +a.dia || String(a.ruta).localeCompare(b.ruta)).slice(0, 60).map(c => `<tr><td style="text-transform:capitalize">${esc(diaLong(c.dia))}</td><td>${esc(c.ruta)}</td><td>${esc(c.operador)}</td><td><span class="pill ${c.estado === 'Cerrada' ? 'p-ok' : c.estado === 'En curso' ? 'p-n' : 'p-w'}">${esc(c.estado)}</span>${c.alertaMs ? ' <span class="pill p-b">Demora</span>' : ''}</td><td class="num">${enviadas(c)} / ${(c.maquinas || []).length}</td><td>${esc(c.cierreTipo || '—')}${c.demora === 'Sí' ? ' <span class="pill p-b">Fuera de plazo</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Aún no hay colectas.</td></tr>'}
      </tbody></table></div></div>`;
  const root = $('colBody');
  $('pDia').onchange = e => { K$.prog.dia = diaIn(e.target.value) || dia; K$.prog.sel = {}; renderProg(); };
  $('pQ').oninput = e => { K$.prog.q = e.target.value; const pos = e.target.selectionStart; renderProg(); const q = $('pQ'); q.focus(); q.setSelectionRange(pos, pos); };
  root.querySelectorAll('details[data-r]').forEach(dt => dt.ontoggle = () => { K$.prog.open[dt.dataset.r] = dt.open; });
  root.querySelectorAll('[data-sel]').forEach(x => x.onchange = () => { K$.prog.sel[x.dataset.sel] = x.checked; });
  root.querySelectorAll('[data-op]').forEach(x => x.onchange = () => { K$.prog.opSel[x.dataset.op] = x.value; renderProg(); });
  root.querySelectorAll('[data-m]').forEach(x => x.onchange = () => { const [r, a] = x.dataset.m.split('|'); const s = K$.prog.mSel[r]; x.checked ? s.add(a) : s.delete(a); });
  $('pAll').onclick = () => { root.querySelectorAll('[data-sel]:not(:disabled)').forEach(x => { x.checked = true; K$.prog.sel[x.dataset.sel] = true; }); };
  $('pGo').onclick = async e => {
    const b = e.currentTarget, items = [], err = [];
    Object.keys(K$.prog.sel).filter(r => K$.prog.sel[r] && R[r] && !ofDay(r)).forEach(r => {
      const op = K$.prog.opSel[r] !== undefined ? K$.prog.opSel[r] : opOfRoute(r), maq = R[r].filter(m => ok(m) && K$.prog.mSel[r].has(m.asset)).map(m => m.asset);
      if (!op) err.push(r + ': sin operador'); else if (!maq.length) err.push(r + ': sin máquinas'); else items.push({ dia, ruta: r, operador: op, maquinas: maq });
    });
    if (err.length) return alert('Revisa antes de programar:\n' + err.join('\n'));
    if (!items.length) return alert('Selecciona al menos una ruta');
    if (!confirm(`¿Programar ${items.length} ruta(s) para el ${diaStr(dia)}?`)) return;
    b.disabled = true;
    try {
      const r = await api('colProg', { items });
      const bad = (r.res || []).filter(x => !x.ok);
      K$.prog.sel = {};
      toast(`${items.length - bad.length} ruta(s) programada(s)`);
      if (bad.length) alert('No se programaron:\n' + bad.map(x => x.ruta + ': ' + x.error).join('\n'));
      await loadCol(true); renderProg();
    } catch (x) { alert(x.message); } finally { b.disabled = false; }
  };
  root.querySelectorAll('[data-cx]').forEach(b => b.onclick = async e => { e.preventDefault(); if (!confirm('¿Cancelar esta colecta programada?')) return; b.disabled = true; try { await api('colProg', { op: 'cancel', id: b.dataset.cx }); await loadCol(true); renderProg(); } catch (x) { b.disabled = false; alert(x.message); } });
  root.querySelectorAll('[data-tg]').forEach(b => b.onclick = async e => {
    e.preventDefault(); const [asset, on] = b.dataset.tg.split('|'); let motivo = '';
    if (on === '0') { motivo = prompt('¿Por qué se inactiva la máquina ' + asset + '? (falla operativa, local cerrado, retiro…)'); if (!motivo || !motivo.trim()) return; }
    b.disabled = true; try { await api('colMaqEstado', { asset, activo: on === '1', motivo }); toast('Máquina ' + asset + (on === '1' ? ' activada' : ' inactivada')); Object.values(K$.prog.mSel || {}).forEach(s => on === '1' ? s.add(asset) : s.delete(asset)); await loadCol(true); renderProg(); } catch (x) { b.disabled = false; alert(x.message); }
  });
  root.querySelectorAll('[data-aut]').forEach(b => b.onclick = async () => { const [id, asset, okk] = b.dataset.aut.split('|'); b.disabled = true; try { await api('colAutoriza', { id, asset, ok: okk === '1' }); toast(okk === '1' ? 'Autorizado' : 'Negado'); await loadCol(true); renderProg(); } catch (x) { b.disabled = false; alert(x.message); } });
}

/* ---------- Máquinas de colecta (solo Gerencia General modifica) ---------- */
function renderColMaq() {
  const gg = !!K$.d.gg, M = (K$.d.maquinas || []).slice().sort((a, b) => (+a.orden || 999) - (+b.orden || 999) || String(a.asset).localeCompare(b.asset, 'es', { numeric: true }));
  const R = {}; M.forEach(m => (R[m.ruta || 'Sin ruta'] = R[m.ruta || 'Sin ruta'] || []).push(m));
  K$.cmOpen = K$.cmOpen || {};
  const dis = gg ? '' : 'disabled';
  const row = m => `<tr data-a="${esc(m.asset || '')}">
    <td><b>${esc(m.asset)}</b></td><td>${esc(m.nombre || '')}<input name="nombre" type="hidden" value="${esc(m.nombre || '')}"></td>
    <td style="text-align:center"><input type="checkbox" name="tarjeta" ${yesV(m.tarjeta) ? 'checked' : ''} ${dis}></td><td style="text-align:center"><input type="checkbox" name="restaTarjeta" ${yesV(m.restaTarjeta) ? 'checked' : ''} ${dis}></td>
    <td style="text-align:center"><input type="checkbox" name="activo" ${yesV(m.activo) ? 'checked' : ''} ${dis}></td><td><input name="orden" type="number" value="${esc(m.orden || '')}" style="width:56px" ${dis}></td>
    ${gg ? `<td><input name="baseEf" type="number" value="${esc(m.baseEf ?? '')}" style="width:120px"></td><td><input name="baseTj" type="number" value="${esc(m.baseTj ?? '')}" style="width:110px"></td><td class="mut" style="font-size:12px">${m.baseMs ? fmtD(+m.baseMs) : '—'}</td><td><button class="pri" data-sv>Guardar</button></td>` : ''}</tr>`;
  $('colBody').innerHTML = `<div class="card wide"><h2 style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">Máquinas de colecta ${gg ? `<button id="cmImp">${ico('dl', 16)} Traer máquinas del módulo técnico</button>` : ''}</h2>
    ${gg ? `<p class="note" style="margin:-4px 0 10px">El nombre, la ruta y la ciudad se toman del módulo técnico (Parlevel). <b>Resta tarjeta:</b> venta efectivo = (diferencia de efectivo) − (diferencia de tarjeta). <b>Histórico base:</b> último histórico auditado; la app lo actualiza sola con cada auditoría. Una máquina sin histórico base no se puede programar.</p>`
      : '<div class="banner">Solo Gerencia General puede modificar esta información.</div>'}
    ${Object.keys(R).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map(r => `<details class="vrow" style="padding:0" data-r="${esc(r)}" ${K$.cmOpen[r] ? 'open' : ''}><summary style="padding:12px 14px;cursor:pointer;display:flex;gap:10px;align-items:center"><b style="flex:1">${esc(r)}</b><span class="mut" style="font-size:13px">${R[r].length} máquinas · ${R[r].filter(m => yesV(m.activo)).length} activas</span></summary>
      <div class="tw" style="margin:0 10px 10px"><table><thead><tr><th>Máq.</th><th>Nombre</th><th>Tarjeta</th><th>Resta tarjeta</th><th>Activa</th><th>Orden</th>${gg ? '<th>Histórico base efectivo</th><th>Histórico base tarjeta</th><th>Fecha base</th><th></th>' : ''}</tr></thead><tbody>${R[r].map(row).join('')}</tbody></table></div></details>`).join('') || '<div class="empty">Sin máquinas.</div>'}</div>`;
  const root = $('colBody');
  root.querySelectorAll('details[data-r]').forEach(dt => dt.ontoggle = () => { K$.cmOpen[dt.dataset.r] = dt.open; });
  if (!gg) return;
  $('cmImp').onclick = async e => { const b = e.currentTarget; if (!confirm('¿Agregar las máquinas del módulo técnico que aún no están? Quedarán inactivas hasta que registres su histórico base.')) return; b.disabled = true; try { const r = await api('colMaqSave', { op: 'import' }); toast(r.n + ' máquina(s) agregada(s)'); await loadCol(true); renderColMaq(); } catch (x) { alert(x.message); } finally { b.disabled = false; } };
  root.querySelectorAll('[data-sv]').forEach(b => b.onclick = async () => {
    const tr = b.closest('tr'), g = n => tr.querySelector(`[name=${n}]`), m = K$.d.maquinas.find(x => x.asset === tr.dataset.a) || {}, maq = { asset: tr.dataset.a, ruta: m.ruta, ciudad: m.ciudad };
    ['nombre', 'orden', 'baseEf', 'baseTj'].forEach(n => maq[n] = g(n).value);
    ['tarjeta', 'restaTarjeta', 'activo'].forEach(n => maq[n] = g(n).checked);
    if (maq.activo && maq.baseEf === '') return alert('Registra el histórico base antes de activar la máquina');
    b.disabled = true; try { await api('colMaqSave', { maq }); toast('Máquina ' + maq.asset + ' guardada'); await loadCol(true); renderColMaq(); } catch (x) { b.disabled = false; alert(x.message); }
  });
}

/* ---------- Recogido vs consignado ---------- */
function renderDifs() {
  const d = K$.d, V = d.visitas || [];
  const L = (d.colectas || []).filter(c => c.estado === 'Cerrada').map(c => { const st = colStats(c, V), cons = c.cierreTipo === 'Consignación' ? nOf(c.consigValor) : null, banco = c.bancoValor !== '' && c.bancoValor != null ? nOf(c.bancoValor) : null; return { c, st, cons, banco, d1: cons == null ? null : cons - st.rec, d2: banco == null ? null : banco - st.rec }; })
    .filter(x => K$.difAll || (x.d1 && x.d1 !== 0) || (x.d2 && x.d2 !== 0)).sort((a, b) => +b.c.dia - +a.c.dia);
  const cell = v => v == null ? '<span class="mut">—</span>' : `<b style="color:${v < 0 ? 'var(--bad)' : v > 0 ? 'var(--warn)' : 'var(--ok)'}">${money(v)}</b>`;
  $('colBody').innerHTML = `<div class="card wide"><h2 style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">Recogido vs consignado <select id="dAll"><option value="0">Solo con diferencia</option><option value="1" ${K$.difAll ? 'selected' : ''}>Todas las colectas</option></select></h2>
    <p class="note" style="margin:-4px 0 10px">Compara el efectivo que el operador reportó haber recogido en las máquinas contra lo que consignó y contra lo que ingresó al banco. Es independiente del sobrante/faltante por históricos.</p>
    <div class="tw"><table><thead><tr><th>Fecha</th><th>Ruta</th><th>Operador</th><th>Cierre</th><th class="num">Recogido en máquinas</th><th class="num">Consignado (operador)</th><th class="num">Diferencia recogido vs consignado</th><th class="num">Ingresó al banco</th><th class="num">Diferencia recogido vs banco</th></tr></thead><tbody>
    ${L.length ? L.map(x => `<tr data-c="${esc(x.c.id)}" style="cursor:pointer"><td>${diaStr(x.c.dia)}</td><td>${esc(x.c.ruta)}</td><td>${esc(x.c.operador)}</td><td>${esc(x.c.cierreTipo)}${x.c.demora === 'Sí' ? ' <span class="pill p-b">Fuera de plazo</span>' : ''}</td><td class="num">${money(x.st.rec)}</td><td class="num">${x.cons == null ? 'En caja' : money(x.cons)}</td><td class="num">${cell(x.d1)}</td><td class="num">${x.banco == null ? '<span class="mut">Por confirmar</span>' : money(x.banco)}</td><td class="num">${cell(x.d2)}</td></tr>`).join('') : `<tr><td colspan="9" class="empty">${K$.difAll ? 'Sin colectas cerradas en el periodo.' : 'No hay diferencias entre lo recogido y lo consignado.'}</td></tr>`}</tbody></table></div></div>`;
  $('dAll').onchange = e => { K$.difAll = e.target.value === '1'; renderDifs(); };
  $('colBody').querySelectorAll('[data-c]').forEach(tr => tr.onclick = () => { K$.audC = tr.dataset.c; location.hash = '#auditoria'; });
}

/* ---------- Auditoría ---------- */
function colStats(c, V) {
  const vs = V.filter(v => v.colectaId === c.id), aud = vs.filter(v => v.audEstado !== 'Pendiente');
  const s = k => aud.reduce((a, v) => a + nOf(v[k]), 0);
  return { vs, aud, n: (c.maquinas || []).length, rec: vs.reduce((a, v) => a + nOf(v.recogido), 0), ef: s('ventaEf'), tj: s('ventaTj'), tot: s('ventaTotal'), sob: s('sobrante'), allAud: vs.length && aud.length === vs.length };
}
function renderAud() {
  const d = K$.d, V = d.visitas || [];
  if (K$.audC) return renderAudDet();
  const L = (d.colectas || []).filter(c => c.estado !== 'Cancelada' && c.estado !== 'Programada').map(c => Object.assign({ st: colStats(c, V) }, c))
    .filter(c => K$.audAll || c.st.vs.some(v => v.audEstado === 'Pendiente') || c.estado !== 'Cerrada' || c.audEstado !== 'Auditada')
    .sort((a, b) => +b.dia - +a.dia);
  const pend = V.filter(v => v.audEstado === 'Pendiente').length;
  $('colBody').innerHTML = `<div class="grid kpis">
      <div class="card k"><span class="ki" style="color:var(--warn);background:var(--warnb)">${ico('shield', 20)}</span><div><div class="l">Máquinas por auditar</div><div class="v">${pend}</div><div class="s">históricos recibidos sin revisar</div></div></div>
      <div class="card k"><span class="ki" style="color:var(--acc);background:var(--acc2)">${ico('truck', 20)}</span><div><div class="l">Colectas en curso</div><div class="v">${(d.colectas || []).filter(c => c.estado === 'En curso').length}</div><div class="s">operadores en ruta</div></div></div>
      <div class="card k"><span class="ki" style="color:var(--bad);background:var(--badb)">${ico('cal', 20)}</span><div><div class="l">Consignaciones por confirmar</div><div class="v">${(d.colectas || []).filter(c => c.estado === 'Cerrada' && c.consEstado === 'Pendiente').length}</div><div class="s">ver Consignaciones</div></div></div>
    </div>
    <div class="card wide"><h2 style="display:flex;justify-content:space-between;align-items:center;gap:8px">Colectas por auditar <select id="aAll"><option value="0">Pendientes</option><option value="1" ${K$.audAll ? 'selected' : ''}>Todas</option></select></h2>
    ${L.length ? L.map(c => { const p = c.st.vs.filter(v => v.audEstado === 'Pendiente').length; return `<div class="cm-row" data-c="${esc(c.id)}" style="cursor:pointer"><div class="n"><b style="text-transform:capitalize">${esc(diaLong(c.dia))} · ${esc(c.ruta)} · ${esc(c.operador)}</b>
      <span class="mut" style="font-size:13px">${c.st.vs.length} de ${c.st.n} máquinas recibidas · ${c.st.aud.length} auditadas${c.estado === 'Cerrada' ? ' · cerrada (' + esc(c.cierreTipo) + ')' : ' · operador en ruta'}</span></div>
      ${p ? `<span class="pill p-w">${p} por auditar</span>` : c.audEstado === 'Auditada' ? '<span class="pill p-ok">Auditada</span>' : '<span class="pill p-n">En curso</span>'}<span>›</span></div>`; }).join('') : `<div class="empty">${ico('check', 28)}<div>No hay colectas pendientes por auditar.</div></div>`}</div>`;
  $('aAll').onchange = e => { K$.audAll = e.target.value === '1'; renderAud(); };
  $('colBody').querySelectorAll('[data-c]').forEach(x => x.onclick = () => { K$.audC = x.dataset.c; renderAud(); scrollTo(0, 0); });
}
function renderAudDet() {
  const d = K$.d, c = d.colectas.find(x => x.id === K$.audC); if (!c) { K$.audC = null; return renderAud(); }
  const V = d.visitas || [], st = colStats(c, V), CM = {}; (d.maquinas || []).forEach(m => CM[m.asset] = m);
  const au = {}; (c.autoriz || []).forEach(x => au[x.asset] = x);
  const box = a => {
    const v = st.vs.find(x => x.asset === a), m = CM[a] || {}, tj = yesV(m.tarjeta);
    if (!v) { const x = au[a]; return `<div class="vrow"><b>${esc(a)} · ${esc(m.nombre || '')}</b> <span class="pill ${x ? 'p-n' : 'p-w'}">${x ? 'No atendida · ' + esc(x.estado) : 'Pendiente de envío'}</span>${x ? `<div class="mut" style="margin-top:4px">Motivo: ${esc(x.motivo)}</div>` : ''}</div>`; }
    const pend = v.audEstado === 'Pendiente', older = pend && V.some(x => x.asset === a && x.audEstado === 'Pendiente' && (+x.dia < +v.dia || (+x.dia === +v.dia && +x.ms < +v.ms)));
    let calc = '';
    if (pend && !older) {
      const ef = nOf(v.histEfOp), t = tj ? nOf(v.histTjOp) : 0, pE = nOf(m.baseEf), pT = tj ? nOf(m.baseTj) : 0, dE = ef - pE, dT = t - pT, vE = yesV(m.restaTarjeta) ? dE - dT : dE, sob = nOf(v.recogido) - vE;
      calc = `<table style="font-size:13px"><tr><td class="mut">Histórico anterior</td><td>Efectivo ${money(pE)}${tj ? ` · Tarjeta ${money(pT)}` : ''} <span class="mut">(${m.baseMs ? fmtD(+m.baseMs) : '—'})</span></td></tr>
        <tr><td class="mut">Venta calculada</td><td><b>Efectivo ${money(vE)}</b>${tj ? ` · Tarjeta ${money(dT)}` : ''}${yesV(m.restaTarjeta) ? ' <span class="mut">(efectivo − tarjeta)</span>' : ''}</td></tr>
        <tr><td class="mut">Sobrante / faltante</td><td style="color:${sob < 0 ? 'var(--bad)' : 'var(--ok)'};font-weight:700">${sob < 0 ? 'Faltante ' + money(-sob) : 'Sobrante ' + money(sob)}</td></tr></table>${dE < 0 || dT < 0 ? '<div class="banner">El histórico digitado es menor al anterior. Revisa la foto y rechaza con el valor correcto.</div>' : ''}`;
    }
    const fin = !pend ? `<table style="font-size:13px"><tr><td class="mut">Histórico auditado</td><td>Efectivo ${money(v.histEf)}${tj ? ` · Tarjeta ${money(v.histTj)}` : ''}${v.audEstado === 'Rechazada' ? ` <span class="pill p-w">Corregido (operador: ${money(v.histEfOp)}${tj ? ' / ' + money(v.histTjOp) : ''})</span>` : ''}</td></tr>
      <tr><td class="mut">Venta</td><td><b>Efectivo ${money(v.ventaEf)}</b>${tj ? ` · Tarjeta ${money(v.ventaTj)}` : ''} · Total ${money(v.ventaTotal)}</td></tr>
      <tr><td class="mut">Recogido</td><td>${money(v.recogido)} · <b style="color:${nOf(v.sobrante) < 0 ? 'var(--bad)' : 'var(--ok)'}">${nOf(v.sobrante) < 0 ? 'Faltante ' + money(-nOf(v.sobrante)) : 'Sobrante ' + money(v.sobrante)}</b></td></tr>
      <tr><td class="mut">Auditó</td><td>${esc(v.audBy)} · ${fmtD(+v.audMs)}${v.audNota ? ' · ' + esc(v.audNota) : ''}</td></tr></table>` : '';
    return `<div class="vrow" data-v="${esc(v.id)}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px"><b>${esc(a)} · ${esc(m.nombre || v.nombre)}</b><span class="pill ${pend ? 'p-w' : v.audEstado === 'Aprobada' ? 'p-ok' : 'p-n'}">${pend ? 'Por auditar' : esc(v.audEstado)}</span></div>
      <div class="cgrid">${cthumb(v.fotoEf, 'Histórico efectivo')}${tj ? cthumb(v.fotoTj, 'Histórico tarjeta') : ''}
        <div><div class="vtag">Digitado por el operador</div><table style="font-size:14px"><tr><td class="mut">Histórico efectivo</td><td><b>${money(v.histEfOp)}</b></td></tr>${tj ? `<tr><td class="mut">Histórico tarjeta</td><td><b>${money(v.histTjOp)}</b></td></tr>` : ''}<tr><td class="mut">Efectivo recogido</td><td><b>${money(v.recogido)}</b></td></tr><tr><td class="mut">Enviado</td><td>${fmtD(+v.ms)}${v.gps ? ` · <a href="https://maps.google.com/?q=${esc(v.gps)}" target="_blank" rel="noopener">GPS</a>` : ''}</td></tr></table></div></div>
      ${calc}${fin}
      ${pend ? (older ? '<div class="banner">Primero audita la visita anterior de esta máquina.</div>' : `<div class="act" style="justify-content:flex-start;margin-top:10px"><button class="pri" data-ap>${ico('check', 16)} Aprobar</button><button data-rj>Rechazar y corregir</button></div>
        <form class="fg" data-rf hidden style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px"><label>Histórico efectivo real (según la foto)<input name="ef" inputmode="numeric" required></label>${tj ? '<label>Histórico tarjeta real (según la foto)<input name="tj" inputmode="numeric" required></label>' : ''}<label class="full">Observación<input name="nota" maxlength="300"></label><div class="full act"><button class="pri" type="submit">Guardar valor auditado</button></div></form>`) : ''}
    </div>`;
  };
  const audSt = st.allAud && c.estado === 'Cerrada';
  $('colBody').innerHTML = `<div class="card wide"><button data-back style="margin-bottom:10px">← Volver</button>
    <h2 style="text-transform:capitalize">${esc(diaLong(c.dia))} · Ruta ${esc(c.ruta)} · ${esc(c.operador)}</h2>
    <div class="meta"><div>Máquinas<b>${st.vs.length} de ${st.n} recibidas</b></div><div>Auditadas<b>${st.aud.length}</b></div>
      <div>Venta efectivo<b>${money(st.ef)}</b></div><div>Venta tarjeta<b>${money(st.tj)}</b></div><div>Venta total<b>${money(st.tot)}</b></div>
      <div>Recogido (operador)<b>${money(st.rec)}</b></div><div>Sobrante / faltante<b style="color:${st.sob < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(st.sob)}</b></div>
      <div>Cierre<b>${c.estado === 'Cerrada' ? esc(c.cierreTipo) + (c.cierreTipo === 'Consignación' ? ' ' + money(c.consigValor) : '') : 'En ruta'}</b>${c.demora === 'Sí' ? '<span class="pill p-b">Fuera del plazo de 2 h</span>' : c.alertaMs ? '<span class="pill p-b">Alerta de demora</span>' : ''}</div>
      ${c.estado === 'Cerrada' && c.cierreTipo === 'Consignación' ? `<div>Recogido vs consignado<b style="color:${nOf(c.consigValor) - st.rec < 0 ? 'var(--bad)' : nOf(c.consigValor) - st.rec > 0 ? 'var(--warn)' : 'var(--ok)'}">${money(nOf(c.consigValor) - st.rec)}</b></div>` : ''}</div>
    ${audSt ? '<div class="banner" style="background:var(--okb);color:var(--ok)">Todos los históricos están auditados. Confirma la consignación en “Consignaciones”.</div>' : ''}
    ${c.consigFoto ? `<div style="margin-bottom:10px">${cthumb(c.consigFoto, 'Comprobante de consignación (operador)')}</div>` : ''}
  </div>${(c.maquinas || []).map(box).join('')}`;
  const root = $('colBody');
  root.querySelector('[data-back]').onclick = () => { K$.audC = null; renderAud(); };
  root.querySelectorAll('[data-v]').forEach(el => {
    const id = el.dataset.v, ap = el.querySelector('[data-ap]'), rj = el.querySelector('[data-rj]'), rf = el.querySelector('[data-rf]');
    const after = async r => { const i = K$.d.visitas.findIndex(x => x.id === id); if (i >= 0 && r.visita) K$.d.visitas[i] = r.visita; await loadCol(true); };
    if (ap) ap.onclick = async () => { ap.disabled = true; try { const r = await api('colAudit', { id, op: 'approve' }); toast('Aprobada'); await after(r); } catch (x) { ap.disabled = false; alert(x.message); } };
    if (rj) rj.onclick = () => { rf.hidden = !rf.hidden; if (!rf.hidden) rf.elements.ef.focus(); };
    if (rf) {
      rf.querySelectorAll('input[inputmode]').forEach(i => i.oninput = () => { const dd = i.value.replace(/\D/g, ''); i.value = dd ? (+dd).toLocaleString('es-CO') : ''; });
      rf.onsubmit = async e => { e.preventDefault(); const b = e.submitter; b.disabled = true; try { const r = await api('colAudit', { id, op: 'reject', histEf: nOf(rf.elements.ef.value), histTj: rf.elements.tj ? nOf(rf.elements.tj.value) : '', nota: rf.elements.nota.value }); toast('Valor auditado guardado'); await after(r); } catch (x) { b.disabled = false; alert(x.message); } };
    }
  });
}

/* ---------- Consignaciones (tareas de Auditoría) ---------- */
function renderConsig() {
  const d = K$.d, V = d.visitas || [], hoy = todayDia();
  const P = (d.colectas || []).filter(c => c.estado === 'Cerrada' && c.consEstado === 'Pendiente').sort((a, b) => +a.dia - +b.dia);
  const H = (d.colectas || []).filter(c => c.consEstado === 'Confirmada' || c.consEstado === 'Con diferencia').sort((a, b) => +b.bancoMs - +a.bancoMs).slice(0, 40);
  $('colBody').innerHTML = `<div class="card wide"><h2>Consignaciones por confirmar</h2><p class="note" style="margin:-4px 0 10px">Al día siguiente de cada colecta confirma que el dinero ingresó al banco. Si el operador lo dejó en caja, confirma la consignación y adjunta el soporte.</p>
    ${P.length ? P.map(c => { const st = colStats(c, V), due = addDia(c.dia, 1), late = hoy > due;
      return `<div class="vrow" data-k="${esc(c.id)}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b style="text-transform:capitalize">${esc(diaLong(c.dia))} · Ruta ${esc(c.ruta)} · ${esc(c.operador)}</b><span class="pill ${late ? 'p-b' : 'p-w'}">${c.cierreTipo === 'Caja' ? 'Dejado en caja' : 'Consignación'} · confirmar el ${diaStr(due)}${late ? ' (vencida)' : ''}</span></div>
      <div class="cgrid" style="margin-top:8px">${c.consigFoto ? cthumb(c.consigFoto, 'Comprobante del operador') : ''}
        <table style="font-size:14px"><tr><td class="mut">Recogido en máquinas</td><td><b>${money(st.rec)}</b></td></tr><tr><td class="mut">Venta efectivo (históricos)</td><td><b>${st.allAud ? money(st.ef) : 'Falta auditar'}</b></td></tr>${c.cierreTipo === 'Consignación' ? `<tr><td class="mut">Consignado según operador</td><td><b>${money(c.consigValor)}</b></td></tr>` : ''}</table></div>
      ${!st.allAud ? `<div class="banner">Primero audita todos los históricos de esta colecta. <a href="#auditoria" data-goa="${esc(c.id)}">Ir a auditar</a></div>` : `<form class="fg" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
        <label>Valor que ingresó al banco<input name="valor" inputmode="numeric" required></label>
        <label>${c.cierreTipo === 'Caja' ? 'Soporte de la consignación *' : 'Soporte del banco (opcional)'}<input name="sop" type="file" accept="image/*" ${c.cierreTipo === 'Caja' ? 'required' : ''}></label>
        <label class="full">Observación<input name="nota" maxlength="300"></label><div class="full act"><button class="pri" type="submit">Confirmar consignación</button></div></form>`}</div>`; }).join('') : `<div class="empty">${ico('check', 28)}<div>No hay consignaciones pendientes.</div></div>`}</div>
    <div class="card wide"><h2>Consignaciones confirmadas</h2><div class="tw"><table><thead><tr><th>Fecha colecta</th><th>Ruta</th><th>Operador</th><th>Tipo</th><th class="num">Recogido</th><th class="num">Venta efectivo</th><th class="num">Ingresó al banco</th><th class="num">Diferencia</th><th>Estado</th><th>Soporte</th></tr></thead><tbody>
    ${H.length ? H.map(c => { const st = colStats(c, V), dif = nOf(c.bancoValor) - st.rec; return `<tr><td>${diaStr(c.dia)}</td><td>${esc(c.ruta)}</td><td>${esc(c.operador)}</td><td>${esc(c.cierreTipo)}</td><td class="num">${money(st.rec)}</td><td class="num">${money(st.ef)}</td><td class="num">${money(c.bancoValor)}</td><td class="num" style="color:${dif < 0 ? 'var(--bad)' : ''}">${money(dif)}</td><td><span class="pill ${c.consEstado === 'Confirmada' ? 'p-ok' : 'p-b'}">${esc(c.consEstado)}</span></td><td>${c.soporteFoto ? `<a href="https://drive.google.com/file/d/${esc(c.soporteFoto)}/view" target="_blank" rel="noopener">Ver</a>` : c.consigFoto ? `<a href="https://drive.google.com/file/d/${esc(c.consigFoto)}/view" target="_blank" rel="noopener">Ver</a>` : '—'}</td></tr>`; }).join('') : '<tr><td colspan="10" class="empty">Sin registros en el periodo.</td></tr>'}</tbody></table></div></div>`;
  const root = $('colBody');
  root.querySelectorAll('[data-goa]').forEach(a => a.onclick = () => { K$.audC = a.dataset.goa; });
  root.querySelectorAll('[data-k]').forEach(el => {
    const f = el.querySelector('form'); if (!f) return; const id = el.dataset.k;
    f.elements.valor.oninput = () => { const dd = f.elements.valor.value.replace(/\D/g, ''); f.elements.valor.value = dd ? (+dd).toLocaleString('es-CO') : ''; };
    f.onsubmit = async e => {
      e.preventDefault(); const b = e.submitter; b.disabled = true;
      try {
        let soporte = '';
        const file = f.elements.sop.files[0];
        if (file) { b.textContent = 'Subiendo soporte…'; const r = await api('upload', { b64: await blobToB64(file), mime: file.type || 'image/jpeg', kind: 'photo', asset: 'Soporte consignacion' }, 240000); soporte = r.id; }
        b.textContent = 'Guardando…';
        await api('colConsig', { id, valor: nOf(f.elements.valor.value), soporte, nota: f.elements.nota.value });
        toast('Consignación confirmada'); await loadCol(true);
      } catch (x) { b.disabled = false; b.textContent = 'Confirmar consignación'; alert(x.message); }
    };
  });
}

/* ---------- Ventas por periodo ---------- */
function renderVentas() {
  const d = K$.d, f = K$.v, hoy = todayDia();
  if (!f.desde) { f.desde = Math.floor(hoy / 100) * 100 + 1; f.hasta = hoy; }
  const CM = {}; (d.maquinas || []).forEach(m => CM[m.asset] = m);
  const all = (d.visitas || []).filter(v => +v.dia >= f.desde && +v.dia <= f.hasta);
  const pend = all.filter(v => v.audEstado === 'Pendiente').length;
  const A = all.filter(v => v.audEstado !== 'Pendiente');
  const opts = (k, cur) => [...new Set(A.map(v => v[k]).filter(Boolean))].sort().map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const F = A.filter(v => (!f.ciudad || v.ciudad === f.ciudad) && (!f.ruta || v.ruta === f.ruta) && (!f.op || v.operador === f.op) && (!f.maq || v.asset === f.maq));
  const sum = (L, k) => L.reduce((a, v) => a + nOf(v[k]), 0);
  const tot = { ef: sum(F, 'ventaEf'), tj: sum(F, 'ventaTj'), t: sum(F, 'ventaTotal'), rec: sum(F, 'recogido'), sob: F.reduce((a, v) => a + Math.max(0, nOf(v.sobrante)), 0), fal: F.reduce((a, v) => a + Math.min(0, nOf(v.sobrante)), 0) };
  const group = (keyFn, labelFn) => { const o = {}; F.forEach(v => { const k = keyFn(v); (o[k] = o[k] || []).push(v); }); return Object.entries(o).map(([k, L]) => ({ k, l: labelFn ? labelFn(k, L) : k, n: L.length, ef: sum(L, 'ventaEf'), tj: sum(L, 'ventaTj'), t: sum(L, 'ventaTotal'), rec: sum(L, 'recogido'), dif: sum(L, 'sobrante') })); };
  const tbl = (title, rows, first) => `<div class="card wide"><h2>${title}</h2><div class="tw"><table><thead><tr><th>${first}</th><th class="num">Visitas</th><th class="num">Efectivo</th><th class="num">Tarjeta</th><th class="num">Venta total</th><th class="num">Recogido</th><th class="num">Sobrante / faltante</th></tr></thead><tbody>
    ${rows.length ? rows.map(r => `<tr><td>${r.l}</td><td class="num">${r.n}</td><td class="num">${money(r.ef)}</td><td class="num">${money(r.tj)}</td><td class="num"><b>${money(r.t)}</b></td><td class="num">${money(r.rec)}</td><td class="num" style="color:${r.dif < 0 ? 'var(--bad)' : ''}">${money(r.dif)}</td></tr>`).join('') + `<tr style="border-top:2px solid var(--line)"><td><b>Total</b></td><td class="num"><b>${F.length}</b></td><td class="num"><b>${money(tot.ef)}</b></td><td class="num"><b>${money(tot.tj)}</b></td><td class="num"><b>${money(tot.t)}</b></td><td class="num"><b>${money(tot.rec)}</b></td><td class="num"><b>${money(tot.sob + tot.fal)}</b></td></tr>` : '<tr><td colspan="7" class="empty">Sin ventas auditadas en el periodo.</td></tr>'}</tbody></table></div></div>`;
  const K = (ic, l, v, s, cls) => `<div class="card k"><span class="ki" style="color:var(${cls});background:color-mix(in srgb,var(${cls}) 13%,transparent)">${ico(ic, 20)}</span><div><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div></div>`;
  const byDay = group(v => String(v.dia)).sort((a, b) => +a.k - +b.k);
  $('colBody').innerHTML = `<div class="bar" style="flex-wrap:wrap">
      <label class="mut" style="display:flex;gap:6px;align-items:center">Desde <input type="date" id="vD" value="${diaOut(f.desde)}"></label>
      <label class="mut" style="display:flex;gap:6px;align-items:center">Hasta <input type="date" id="vH" value="${diaOut(f.hasta)}"></label>
      <select id="vC"><option value="">Todas las ciudades</option>${opts('ciudad', f.ciudad)}</select>
      <select id="vR"><option value="">Todas las rutas</option>${opts('ruta', f.ruta)}</select>
      <select id="vO"><option value="">Todos los operadores</option>${opts('operador', f.op)}</select>
      <select id="vM"><option value="">Todas las máquinas</option>${[...new Set(A.map(v => v.asset))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map(a => `<option value="${esc(a)}" ${a === f.maq ? 'selected' : ''}>${esc(a)} · ${esc((CM[a] || {}).nombre || '')}</option>`).join('')}</select>
      <button id="vCsv">${ico('dl', 16)} Descargar ventas</button></div>
    ${pend ? `<div class="banner">${pend} máquina(s) del periodo aún no están auditadas y no se incluyen en las ventas.</div>` : ''}
    <div class="grid kpis">${K('chart', 'Venta total', money(tot.t), `${F.length} visitas auditadas`, '--acc')}${K('cash', 'Venta en efectivo', money(tot.ef), 'según históricos', '--ok')}${K('card', 'Venta con tarjeta', money(tot.tj), 'según históricos', '--c8')}${K('box', 'Efectivo recogido', money(tot.rec), 'reportado por operadores', '--c4')}${K('alert', 'Faltantes', money(-tot.fal), `sobrantes ${money(tot.sob)}`, tot.fal ? '--bad' : '--ok')}</div>
    <div class="card wide"><h2>Venta por día</h2><div id="vBars"></div></div>
    ${tbl('Ventas por día', byDay.map(r => Object.assign(r, { l: `<span style="text-transform:capitalize">${esc(diaLong(r.k))}</span>` })), 'Día')}
    ${tbl('Ventas por ciudad', group(v => v.ciudad || 'Sin ciudad', k => esc(k)).sort((a, b) => b.t - a.t), 'Ciudad')}
    ${tbl('Ventas por ruta', group(v => v.ruta || '—', k => esc(k)).sort((a, b) => b.t - a.t), 'Ruta')}
    ${tbl('Ventas por operador', group(v => v.operador || '—', k => esc(k)).sort((a, b) => b.t - a.t), 'Operador')}
    ${tbl('Ventas por máquina', group(v => v.asset, (k, L) => `<b>${esc(k)}</b> · ${esc(L[0].nombre || '')}`).sort((a, b) => b.t - a.t), 'Máquina')}`;
  bars($('vBars'), byDay.map(r => ({ l: diaStr(r.k).slice(0, 5), v: r.t, ef: r.ef, tj: r.tj })), Math.max(1, ...byDay.map(r => r.t)), r => `${money(r.v)} (ef ${money(r.ef)} · tj ${money(r.tj)})`, () => 'var(--acc)');
  if (!byDay.length) $('vBars').innerHTML = '<div class="empty">Sin ventas auditadas en el periodo.</div>';
  const reload = async () => { f.desde = diaIn($('vD').value) || f.desde; f.hasta = diaIn($('vH').value) || f.hasta; await loadCol(true); if (curView() === 'ventas') renderVentas(); };
  $('vD').onchange = reload; $('vH').onchange = reload;
  $('vC').onchange = e => { f.ciudad = e.target.value; renderVentas(); }; $('vR').onchange = e => { f.ruta = e.target.value; renderVentas(); };
  $('vO').onchange = e => { f.op = e.target.value; renderVentas(); }; $('vM').onchange = e => { f.maq = e.target.value; renderVentas(); };
  $('vCsv').onclick = () => {
    const q = x => { const s = String(x ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    // Solo Gerencia General descarga históricos; los demás solo ventas
    const gg = !!K$.d.gg, srt = F.slice().sort((a, b) => +a.dia - +b.dia || String(a.asset).localeCompare(b.asset, 'es', { numeric: true }));
    const head = gg ? ['Fecha', 'Ciudad', 'Ruta', 'Operador', 'Máquina', 'Nombre', 'Histórico efectivo', 'Histórico tarjeta', 'Histórico anterior efectivo', 'Histórico anterior tarjeta', 'Resta tarjeta', 'Venta efectivo', 'Venta tarjeta', 'Venta total', 'Recogido', 'Sobrante/faltante', 'Auditoría', 'Auditó']
      : ['Fecha', 'Ciudad', 'Ruta', 'Máquina', 'Nombre', 'Venta efectivo', 'Venta tarjeta', 'Venta total'];
    const rows = srt.map(v => gg ? [diaStr(v.dia), v.ciudad, v.ruta, v.operador, v.asset, v.nombre, v.histEf, v.histTj, v.prevEf, v.prevTj, v.resta, v.ventaEf, v.ventaTj, v.ventaTotal, v.recogido, v.sobrante, v.audEstado, v.audBy]
      : [diaStr(v.dia), v.ciudad, v.ruta, v.asset, v.nombre, v.ventaEf, v.ventaTj, v.ventaTotal]);
    const csv = '﻿' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `ventas_${f.desde}_${f.hasta}.csv`; a.click();
  };
}

/* ---------- Faltantes ---------- */
function faltItems() {
  const d = K$.d, V = d.visitas || [];
  const a = V.filter(v => v.audEstado !== 'Pendiente' && nOf(v.sobrante) < 0).map(v => ({ tipo: 'maq', id: v.id, dia: v.dia, ruta: v.ruta, ciudad: v.ciudad, op: v.operador, que: `Máq ${v.asset} · ${v.nombre}`, base: nOf(v.ventaEf), real: nOf(v.recogido), falt: -nOf(v.sobrante), est: v.faltEstado || 'Pendiente', v }));
  const b = (d.colectas || []).filter(c => c.consEstado === 'Con diferencia').map(c => { const st = colStats(c, V), base = Math.max(st.rec, st.ef); return { tipo: 'consig', id: c.id, dia: c.dia, ruta: c.ruta, ciudad: c.ciudad, op: c.operador, que: 'Consignación de la ruta', base, real: nOf(c.bancoValor), falt: base - nOf(c.bancoValor), est: c.faltEstado || 'Pendiente', c, st }; });
  return a.concat(b).sort((x, y) => +y.dia - +x.dia);
}
function renderFalt() {
  const L = faltItems().filter(x => K$.fEst === 'todos' ? true : K$.fEst === 'abiertos' ? x.est !== 'Cerrado' : x.est === K$.fEst);
  $('colBody').innerHTML = `<div class="card wide"><h2 style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">Faltantes <select id="fEst">${[['abiertos', 'Abiertos'], ['Pendiente', 'Pendientes'], ['Escalado a RH', 'Escalados a RH'], ['Cerrado', 'Cerrados'], ['todos', 'Todos']].map(([v, l]) => `<option value="${v}" ${K$.fEst === v ? 'selected' : ''}>${l}</option>`).join('')}</select></h2>
    <p class="note" style="margin:-4px 0 10px">Faltante en máquina: el efectivo recogido es menor a la venta en efectivo por históricos. Faltante en consignación: lo que ingresó al banco es menor a lo recogido o a la venta. Descarga el reporte para escalar la novedad a Talento Humano.</p>
    <div class="tw"><table><thead><tr><th>Fecha</th><th>Ruta</th><th>Operador</th><th>Novedad</th><th class="num">Debía ser</th><th class="num">Reportado</th><th class="num">Faltante</th><th>Estado</th><th></th></tr></thead><tbody>
    ${L.length ? L.map((x, k) => `<tr><td>${diaStr(x.dia)}</td><td>${esc(x.ruta)}</td><td>${esc(x.op)}</td><td>${esc(x.que)}</td><td class="num">${money(x.base)}</td><td class="num">${money(x.real)}</td><td class="num" style="color:var(--bad);font-weight:700">${money(x.falt)}</td>
      <td><select data-st="${k}">${['Pendiente', 'Escalado a RH', 'Cerrado'].map(s => `<option ${s === x.est ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td><button data-rep="${k}">${ico('dl', 15)} Reporte</button></td></tr>`).join('') : '<tr><td colspan="9" class="empty">No hay faltantes con este filtro.</td></tr>'}</tbody></table></div></div>`;
  $('fEst').onchange = e => { K$.fEst = e.target.value; renderFalt(); };
  $('colBody').querySelectorAll('[data-st]').forEach(s => s.onchange = async () => { const x = L[+s.dataset.st]; s.disabled = true; try { await api('colFalt', { tipo: x.tipo, id: x.id, estado: s.value }); toast('Estado actualizado'); await loadCol(true); } catch (e) { s.disabled = false; alert(e.message); } });
  $('colBody').querySelectorAll('[data-rep]').forEach(b => b.onclick = () => faltReport(L[+b.dataset.rep]));
}
function faltReport(x) {
  const logo = new URL('logo.png', location.href).href, img = id => id ? `<figure><img src="https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w900"><figcaption>${'{c}'}</figcaption></figure>` : '';
  const fig = (id, cap) => img(id).replace('{c}', esc(cap));
  const v = x.v, c = x.c, cons = 'F-' + String(x.dia) + '-' + String(x.id).replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase();
  const rows = x.tipo === 'maq'
    ? [['Histórico anterior efectivo', money(v.prevEf)], ['Histórico actual efectivo (auditado)', money(v.histEf)], ...(v.histTj !== '' && v.histTj != null ? [['Histórico anterior tarjeta', money(v.prevTj)], ['Histórico actual tarjeta (auditado)', money(v.histTj)], ['Venta con tarjeta', money(v.ventaTj)]] : []), ['Regla de cálculo', v.resta === 'Sí' ? 'Efectivo = (diferencia de efectivo) − (diferencia de tarjeta)' : 'Efectivo = diferencia del histórico de efectivo'], ['Venta en efectivo según históricos', money(v.ventaEf)], ['Efectivo recogido reportado por el operador', money(v.recogido)]]
    : [['Efectivo recogido en máquinas (reportado)', money(x.st.rec)], ['Venta en efectivo según históricos (auditada)', money(x.st.ef)], ['Tipo de cierre', c.cierreTipo], ...(c.cierreTipo === 'Consignación' ? [['Consignado según el operador', money(c.consigValor)]] : []), ['Valor que ingresó al banco (Auditoría)', money(c.bancoValor)]];
  const desc = x.tipo === 'maq'
    ? `En la auditoría de la colecta del ${diaStr(x.dia)}, ruta ${x.ruta}, máquina ${v.asset} (${v.nombre}), el efectivo recogido reportado por el operador ${x.op} (${money(v.recogido)}) es inferior a la venta en efectivo calculada con los históricos de la máquina (${money(v.ventaEf)}), lo que genera un faltante de ${money(x.falt)}.`
    : `En la confirmación de la consignación de la colecta del ${diaStr(x.dia)}, ruta ${x.ruta}, a cargo del operador ${x.op}, el valor que ingresó al banco (${money(c.bancoValor)}) es inferior al valor que debía consignarse (${money(x.base)}), lo que genera un faltante de ${money(x.falt)}.`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Reporte de faltante ${cons}</title><style>
    body{font-family:Arial,sans-serif;color:#1c2430;margin:28px;font-size:13px}h1{font-size:18px;margin:0;color:#00A0D2}.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #00A0D2;padding-bottom:10px;margin-bottom:16px}
    .hd img{height:46px}.cons{text-align:right;font-size:12px;color:#555}table{border-collapse:collapse;width:100%;margin:8px 0 14px}td,th{border:1px solid #cfd6de;padding:6px 8px;text-align:left}th{background:#e3f3fa;width:42%}
    h2{font-size:14px;margin:18px 0 6px;color:#ED3142;text-transform:uppercase;letter-spacing:.04em}.tot{font-size:16px;font-weight:700;color:#ED3142}
    .ev{display:flex;gap:12px;flex-wrap:wrap}figure{margin:0;width:48%}figure img{width:100%;border:1px solid #cfd6de;border-radius:6px}figcaption{font-size:11px;color:#555}
    .lines div{border-bottom:1px solid #999;height:26px}.firmas{display:grid;grid-template-columns:1fr 1fr;gap:40px 40px;margin-top:40px}.firmas div{border-top:1px solid #333;padding-top:6px;font-size:12px}
    .tb{position:sticky;top:0;display:flex;gap:10px;justify-content:space-between;align-items:center;background:#fff;padding:10px 0;margin:-10px 0 10px;border-bottom:1px solid #e3e8ee;z-index:5}
    .tb button{font:600 14px Arial;padding:10px 16px;border-radius:8px;border:1px solid #cfd6de;background:#fff;cursor:pointer}.tb .p{background:#00A0D2;color:#fff;border-color:#00A0D2}
    @media print{body{margin:14mm}button,.tb{display:none}}</style></head><body>
    <div class="tb"><button onclick="window.close();setTimeout(function(){history.length>1?history.back():location.replace('about:blank')},150)">✕ Cerrar y volver a la app</button><button class="p" onclick="print()">Imprimir / Guardar PDF</button></div>
    <div class="hd"><img src="${logo}" alt="Mundo Vending"><div><h1>REPORTE DE FALTANTE EN COLECTA</h1><div class="cons">Consecutivo ${cons}<br>Generado: ${new Date().toLocaleString('es-CO')}</div></div></div>
    <h2>Datos de la novedad</h2><table><tr><th>Fecha de la colecta</th><td>${diaStr(x.dia)}</td></tr><tr><th>Ciudad / Ruta</th><td>${esc(x.ciudad || '')} · ${esc(x.ruta)}</td></tr><tr><th>Operador responsable</th><td>${esc(x.op)}</td></tr><tr><th>Novedad</th><td>${esc(x.que)}</td></tr>
      ${x.tipo === 'maq' ? `<tr><th>Auditado por</th><td>${esc(v.audBy)} · ${v.audMs ? new Date(+v.audMs).toLocaleString('es-CO') : ''}</td></tr>` : `<tr><th>Confirmado por</th><td>${esc(c.bancoBy)} · ${c.bancoMs ? new Date(+c.bancoMs).toLocaleString('es-CO') : ''}</td></tr>`}</table>
    <h2>Valores</h2><table>${rows.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}<tr><th>Valor faltante</th><td class="tot">${money(x.falt)}</td></tr></table>
    <h2>Descripción</h2><p>${esc(desc)}</p><p>Se escala la novedad al área de Talento Humano para el proceso correspondiente, de acuerdo con las obligaciones del operador sobre el manejo del dinero de la compañía.</p>
    <h2>Evidencias</h2><div class="ev">${x.tipo === 'maq' ? fig(v.fotoEf, 'Histórico de efectivo') + fig(v.fotoTj, 'Histórico de tarjeta') : fig(c.consigFoto, 'Comprobante del operador') + fig(c.soporteFoto, 'Soporte de consignación')}</div>
    <h2>Descargos del operador</h2><div class="lines"><div></div><div></div><div></div><div></div></div>
    <div class="firmas"><div>Operador: ${esc(x.op)}<br>C.C.</div><div>Auditoría de colectas</div><div>Gerencia de Operaciones</div><div>Talento Humano</div></div>
    </body></html>`;
  const w = window.open('', '_blank'); if (!w) return alert('Permite las ventanas emergentes para descargar el reporte.');
  w.document.write(html); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) { } }, 900);
}

/* ===================== Filtros ===================== */
["per", "fRoute", "fSt", "fCat", "fType", "fState"].forEach(id => $(id).onchange = render);
(() => { const o = $("fState").querySelector('option[value="deg"]'); if (o && !$("fState").querySelector('option[value="prev"]')) o.insertAdjacentHTML('afterend', '<option value="prev">Mantenimiento preventivo</option>'); })();
["fQ", "fMq"].forEach(id => $(id).oninput = render);
CATS.forEach(c => $("fCat").insertAdjacentHTML("beforeend", `<option>${c}</option>`));
function fillFilters() {
  const keep = (sel, vals, first) => { const v = $(sel).value; $(sel).innerHTML = `<option value="">${first}</option>` + vals.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join(""); };
  keep("fRoute", [...new Set(S.machines.map(m => m.route).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es", { numeric: true })), "Todas las rutas");
  keep("fType", [...new Set(S.machines.map(m => m.type).filter(Boolean))].sort(), "Todos los tipos");
}

/* ===================== Arranque ===================== */
let pollT = null;
function start() {
  $('login').hidden = true; $('app').hidden = false;
  buildNav();
  const c = jparse(localStorage.getItem('mv_cache'));
  if (c && !S.loaded) { applyData(c); S.rev = null; fillFilters(); }
  const m = location.hash.match(/^#inc=(.+)$/);
  if (m) history.replaceState(null, '', '#' + curViewDefault());
  render();
  refresh(true).then(() => { if (m) openInc(decodeURIComponent(m[1])); });
  clearInterval(pollT);
  pollT = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
}
if (S.token && S.user) start(); else showLogin();

// Nombre general de la plataforma (técnico + comercial)
(() => { const h = document.querySelector('#login h1'); if (h) h.textContent = 'Gestión Mundo Vending'; document.title = 'Gestión Mundo Vending'; })();
