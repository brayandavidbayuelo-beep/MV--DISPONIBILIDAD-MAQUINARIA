/**
 * Mundo Vending · Disponibilidad de Máquinas — Backend
 * Google Apps Script ligado a una Hoja de cálculo de Google.
 *
 * 1) Pega este archivo en Extensiones > Apps Script de la hoja.
 * 2) Ejecuta la función  setup  una vez (autoriza los permisos).
 * 3) Implementar > Nueva implementación > Aplicación web
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 */

const SH = { M: 'Maquinas', N: 'Novedades', U: 'Usuarios', C: 'Config' };
const TZ = 'America/Bogota';
const MCOLS = ['id', 'asset', 'name', 'location', 'type', 'model', 'deviceId', 'route', 'lastCommMs', 'lastServiceMs'];
const NCOLS = ['id', 'clientId', 'asset', 'machine', 'route', 'location', 'type', 'category', 'impact', 'source', 'priority',
  'description', 'startMs', 'status', 'assignedTo', 'assignedMs', 'scheduledMs', 'closedMs', 'solution', 'rootCause',
  'createdMs', 'reportedBy', 'closedBy', 'media', 'closeMedia', 'log'];
const UCOLS = ['Nombre', 'PIN', 'Rol', 'Rutas', 'Correo', 'Activo'];
const DATE_KEYS = { startMs: 1, assignedMs: 1, scheduledMs: 1, closedMs: 1, createdMs: 1, lastCommMs: 1, lastServiceMs: 1 };
const JSON_KEYS = { media: 1, closeMedia: 1, log: 1 };
const TEXT_KEYS = { id: 1, asset: 1, clientId: 1, PIN: 1, deviceId: 1 };
const CATS = ['Falla técnica', 'Medios de pago', 'Desabastecimiento', 'Sin conexión / telemetría', 'Energía', 'Vandalismo',
  'Retiro / traslado', 'Mantenimiento preventivo', 'Otro'];
const TOKEN_DAYS = 180;
const MAX_MEDIA_BYTES = 30 * 1024 * 1024;
const CONFIG_DEFAULTS = [
  ['CORREOS_NOTIFICACION', '', 'Correos que reciben cada reporte nuevo, separados por coma'],
  ['URL_APP', '', 'Enlace de la app publicada (GitHub Pages). Se usa en los botones "Abrir" de las notificaciones'],
  ['NTFY_TEMA', '', 'Opcional: tema de ntfy para notificaciones push al celular (ver guía)'],
  ['TELEGRAM_TOKEN', '', 'Opcional: token del bot de Telegram'],
  ['TELEGRAM_CHAT_ID', '', 'Opcional: id del chat o grupo de Telegram'],
  ['NOTIFICAR_CIERRES', 'Sí', 'Sí/No: avisar por push (ntfy/Telegram) cuando se cierra una novedad']
];

/* ===================== Instalación ===================== */

function setup() {
  const ss = ss_();
  ss.setSpreadsheetTimeZone(TZ);
  const m = sheet_(SH.M, MCOLS);
  const n = sheet_(SH.N, NCOLS);
  const u = sheet_(SH.U, UCOLS);
  const c = sheet_(SH.C, ['Clave', 'Valor', 'Para qué sirve']);
  [[m, MCOLS], [n, NCOLS], [u, UCOLS]].forEach(([sh, cols]) => textCols_(sh, cols));

  if (u.getLastRow() < 2) {
    u.appendRow(['David Bayuelo', '1234', 'Admin', '', Session.getEffectiveUser().getEmail(), 'Sí']);
  }
  const roles = SpreadsheetApp.newDataValidation().requireValueInList(['Admin', 'Supervisor', 'Técnico', 'Operador'], true).build();
  const yesNo = SpreadsheetApp.newDataValidation().requireValueInList(['Sí', 'No'], true).build();
  u.getRange(2, 3, 500, 1).setDataValidation(roles);
  u.getRange(2, 6, 500, 1).setDataValidation(yesNo);
  u.setColumnWidths(1, 6, 150);

  const have = c.getLastRow() > 1 ? c.getRange(2, 1, c.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  CONFIG_DEFAULTS.forEach(row => {
    if (have.indexOf(row[0]) < 0) {
      if (row[0] === 'CORREOS_NOTIFICACION') row = [row[0], Session.getEffectiveUser().getEmail(), row[2]];
      c.appendRow(row);
    }
  });
  c.setColumnWidth(1, 210); c.setColumnWidth(2, 320); c.setColumnWidth(3, 520);

  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SECRET')) p.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!p.getProperty('FOLDER_ID')) {
    const f = DriveApp.createFolder('MV · Evidencias de novedades');
    p.setProperty('FOLDER_ID', f.getId());
  }
  bump_();
  Logger.log('Listo. Ahora publica: Implementar > Nueva implementación > Aplicación web (Cualquier usuario).');
}

/** Cada vez que alguien edita la hoja a mano, las apps abiertas se actualizan. */
function onEdit() { bump_(); }

/** Prueba de notificaciones: ejecútala desde el editor para verificar correo/ntfy/Telegram. */
function probarNotificaciones() {
  notifyNew_({
    id: 'PRUEBA', machine: 'Máquina de prueba', route: 'Ruta de prueba', location: 'Oficina', category: 'Falla técnica',
    impact: 'total', description: 'Esto es una prueba de notificación', createdMs: Date.now(), media: []
  }, { name: 'Sistema' });
}

/* ===================== HTTP ===================== */

function doGet() {
  return json_({ ok: true, app: 'MV Disponibilidad', time: Date.now() });
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents || '{}');
    out = handle_(req);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err), code: err && err.code || 'err' };
  }
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(r) {
  if (r.action === 'users') return { ok: true, users: users_().filter(u => u.active).map(u => u.name).sort() };
  if (r.action === 'login') return login_(r);
  const me = auth_(r.token);
  switch (r.action) {
    case 'data': return data_(me, r);
    case 'upload': return upload_(me, r);
    case 'report': return report_(me, r);
    case 'update': return update_(me, r);
    case 'import': return importMachines_(me, r);
    case 'testNotify': if (me.role !== 'admin') throw err_('deny', 'Solo el administrador'); probarNotificaciones(); return { ok: true };
  }
  throw err_('bad', 'Acción no válida');
}

/* ===================== Sesión ===================== */

function login_(r) {
  const name = String(r.name || '').trim(), pin = String(r.pin || '').trim();
  const cache = CacheService.getScriptCache(), key = 'fail_' + name.toLowerCase();
  const fails = +(cache.get(key) || 0);
  if (fails >= 5) throw err_('lock', 'Demasiados intentos. Espera 10 minutos.');
  const u = users_().find(x => x.active && x.name.toLowerCase() === name.toLowerCase());
  if (!u || !pin || u.pin !== pin) {
    cache.put(key, String(fails + 1), 600);
    throw err_('pin', 'Nombre o PIN incorrecto');
  }
  cache.remove(key);
  return { ok: true, token: makeToken_(u), user: pub_(u) };
}

function pub_(u) { return { name: u.name, role: u.role, routes: u.routes }; }

function sign_(s) {
  const k = PropertiesService.getScriptProperties().getProperty('SECRET');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, k));
}

function makeToken_(u) {
  const exp = Date.now() + TOKEN_DAYS * 864e5;
  const n = Utilities.base64EncodeWebSafe(u.name, Utilities.Charset.UTF_8);
  const body = n + '.' + exp;
  return body + '.' + sign_(body + '|' + u.pin);
}

function auth_(tok) {
  const parts = String(tok || '').split('.');
  if (parts.length !== 3) throw err_('auth', 'Inicia sesión');
  const name = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
  const u = users_().find(x => x.active && x.name.toLowerCase() === name.toLowerCase());
  if (!u || +parts[1] < Date.now() || sign_(parts[0] + '.' + parts[1] + '|' + u.pin) !== parts[2]) {
    throw err_('auth', 'Tu sesión expiró. Vuelve a ingresar.');
  }
  return u;
}

function users_() {
  return readAll_(SH.U).map(r => ({
    name: String(r.Nombre || '').trim(),
    pin: String(r.PIN || '').trim(),
    role: normRole_(r.Rol),
    routes: String(r.Rutas || '').split(/[,;]/).map(s => s.trim()).filter(Boolean),
    email: String(r.Correo || '').trim(),
    active: !/^no$/i.test(String(r.Activo || 'Sí').trim())
  })).filter(u => u.name);
}

function normRole_(s) {
  s = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  if (s.indexOf('admin') === 0) return 'admin';
  if (s.indexOf('super') === 0 || s.indexOf('gerente') === 0) return 'supervisor';
  if (s.indexOf('tec') === 0) return 'tecnico';
  return 'operador';
}

/* ===================== Datos ===================== */

function data_(me, r) {
  const rev = rev_();
  if (r.rev && String(r.rev) === rev) return { ok: true, same: true, rev };
  let machines = readAll_(SH.M).map(strip_);
  if (me.role === 'operador' && me.routes.length) {
    const rs = me.routes.map(x => x.toLowerCase());
    machines = machines.filter(m => rs.indexOf(String(m.route).toLowerCase()) >= 0);
  }
  const cutoff = Date.now() - 200 * 864e5;
  let inc = readAll_(SH.N).map(strip_).filter(i => i.status !== 'Cerrada' || (i.closedMs || 0) > cutoff);
  if (me.role === 'operador') inc = inc.filter(i => i.reportedBy === me.name || i.assignedTo === me.name);
  // Lista para asignar servicios: todas las personas activas de la hoja Usuarios.
  const techs = users_().filter(u => u.active).map(u => u.name).sort();
  return { ok: true, rev, me: pub_(me), machines, inc, techs, now: Date.now() };
}

function upload_(me, r) {
  if (!r.b64) throw err_('val', 'Archivo vacío');
  const mime = String(r.mime || '').split(';')[0].trim();
  if (!/^(image|video)\//.test(mime)) throw err_('val', 'Solo se aceptan fotos o videos');
  const bytes = Utilities.base64Decode(r.b64);
  if (bytes.length > MAX_MEDIA_BYTES) throw err_('val', 'El archivo es muy grande');
  const ext = mime === 'image/jpeg' ? 'jpg' : (mime.split('/')[1] || 'bin').replace('quicktime', 'mov');
  const stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmmss');
  const name = [stamp, 'Maq ' + String(r.asset || '').slice(0, 20), me.name, r.kind === 'video' ? 'video' : 'foto'].join(' · ') + '.' + ext;
  const f = folder_().createFile(Utilities.newBlob(bytes, mime, name));
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.warn('sharing', e); }
  return { ok: true, id: f.getId() };
}

function report_(me, r) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let inc;
  try {
    const N = readAll_(SH.N);
    if (r.clientId) {
      const dup = N.find(i => i.clientId === String(r.clientId));
      if (dup) return { ok: true, id: dup.id, dup: true };
    }
    const m = readAll_(SH.M).find(x => String(x.id) === String(r.asset));
    if (!m) throw err_('val', 'Máquina no encontrada');
    const media = (r.media || []).filter(x => x && x.id).slice(0, 4)
      .map(x => ({ id: String(x.id), kind: x.kind === 'video' ? 'video' : 'photo' }));
    if (me.role === 'operador' && !media.length) throw err_('val', 'Debes tomar al menos una foto o un video de la falla');
    const now = Date.now();
    let start = +r.startMs || now;
    if (start > now) start = now;
    if (start < now - 60 * 864e5) throw err_('val', 'La fecha de inicio es muy antigua');
    const src = { operador: 'Operador de ruta', tecnico: 'Técnico', supervisor: 'Supervisor', admin: 'Administración' }[me.role];
    inc = {
      id: 'N' + now.toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(),
      clientId: String(r.clientId || ''), asset: m.id, machine: m.name, route: m.route, location: m.location, type: m.type,
      category: CATS.indexOf(r.category) >= 0 ? r.category : 'Otro',
      impact: (r.impact === 'parcial' || r.impact === 'preventivo') ? r.impact : 'total', source: src, priority: '',
      description: String(r.description || '').trim().slice(0, 1000), startMs: start, status: 'Abierta',
      assignedTo: '', assignedMs: null, scheduledMs: null, closedMs: null, solution: '', rootCause: '',
      createdMs: now, reportedBy: me.name, closedBy: '', media: media, closeMedia: [],
      log: [{ ms: now, by: me.name, t: 'Novedad reportada' + (media.length ? ' con ' + media.length + (media.length > 1 ? ' evidencias' : ' evidencia') : '') }]
    };
    append_(SH.N, inc);
    bump_();
  } finally {
    lock.releaseLock();
  }
  try { notifyNew_(inc, me); } catch (e) { console.error('notify', e); }
  return { ok: true, id: inc.id };
}

function update_(me, r) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let i, assignedNow = false, closedNow = false;
  try {
    i = readAll_(SH.N).find(x => x.id === String(r.id));
    if (!i) throw err_('val', 'Novedad no encontrada');
    const mgr = me.role === 'admin' || me.role === 'supervisor';
    const mine = !!i.assignedTo && i.assignedTo === me.name;
    const now = Date.now(), log = i.log || [];
    const L = t => log.push({ ms: now, by: me.name, t: t });
    const deny = () => { throw err_('deny', 'No tienes permiso para esta acción'); };
    switch (r.op) {
      case 'assign': {
        if (!mgr) deny();
        const p = ['Alta', 'Media', 'Baja'].indexOf(r.priority) >= 0 ? r.priority : '';
        const t = String(r.tech || '').trim().slice(0, 80);
        const sch = +r.scheduledMs || null;
        if (t && !p) throw err_('val', 'Define la prioridad antes de asignar el técnico');
        if (p !== (i.priority || '')) { i.priority = p; L('Prioridad: ' + (p || 'sin priorizar')); }
        if (t !== (i.assignedTo || '')) {
          i.assignedTo = t;
          if (t) { i.assignedMs = i.assignedMs || now; if (i.status !== 'Cerrada') i.status = 'En atención'; L('Servicio asignado a ' + t); assignedNow = true; }
          else { if (i.status !== 'Cerrada') i.status = 'Abierta'; L('Técnico retirado, vuelve a priorización'); }
        }
        if ((sch || null) !== (i.scheduledMs || null)) { i.scheduledMs = sch; if (sch) L('Programada para ' + fmt_(sch)); }
        if (r.note) L(String(r.note).slice(0, 500));
        break;
      }
      case 'note':
        if (!mgr && !mine) deny();
        if (!String(r.text || '').trim()) throw err_('val', 'Escribe la nota');
        L(String(r.text).trim().slice(0, 500));
        break;
      case 'close': {
        if (!mgr && !mine) deny();
        if (i.status === 'Cerrada') throw err_('val', 'La novedad ya está cerrada');
        const end = +r.endMs || now;
        if (end < i.startMs) throw err_('val', 'La fecha de cierre no puede ser anterior al inicio');
        if (end > now + 60000) throw err_('val', 'La fecha de cierre no puede estar en el futuro');
        const sol = String(r.solution || '').trim();
        if (!sol) throw err_('val', 'Describe la solución aplicada');
        i.status = 'Cerrada'; i.closedMs = end; i.solution = sol.slice(0, 1000);
        i.rootCause = String(r.rootCause || '').trim().slice(0, 300); i.closedBy = me.name;
        i.closeMedia = (r.media || []).filter(x => x && x.id).slice(0, 3).map(x => ({ id: String(x.id), kind: x.kind === 'video' ? 'video' : 'photo' }));
        L('Novedad cerrada: ' + i.solution);
        closedNow = true;
        break;
      }
      case 'reopen':
        if (!mgr) deny();
        if (i.status !== 'Cerrada') throw err_('val', 'La novedad no está cerrada');
        i.status = i.assignedTo ? 'En atención' : 'Abierta'; i.closedMs = null; i.closedBy = '';
        L('Novedad reabierta');
        break;
      default: throw err_('bad', 'Operación no válida');
    }
    i.log = log;
    write_(SH.N, i);
    bump_();
  } finally {
    lock.releaseLock();
  }
  try {
    if (assignedNow) notifyTech_(i, me);
    if (closedNow) notifyClosed_(i, me);
  } catch (e) { console.error('notify', e); }
  return { ok: true };
}

function importMachines_(me, r) {
  if (me.role !== 'admin') throw err_('deny', 'Solo el administrador puede actualizar máquinas');
  const rows = (r.rows || []).filter(x => x && x.id && x.name);
  if (!rows.length) throw err_('val', 'El archivo no tiene máquinas');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const cur = readAll_(SH.M).map(strip_), by = {};
    cur.forEach(m => by[m.id] = m);
    rows.forEach(x => {
      const m = {};
      MCOLS.forEach(k => m[k] = DATE_KEYS[k] ? (+x[k] || null) : String(x[k] == null ? '' : x[k]).slice(0, 200));
      by[m.id] = m;
    });
    const all = Object.keys(by).map(k => by[k]);
    const sh = ss_().getSheetByName(SH.M), h = headers_(sh);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    sh.getRange(2, 1, all.length, h.length).setValues(all.map(m => h.map(k => toCell_(k, m[k]))));
    bump_();
    return { ok: true, count: rows.length, total: all.length };
  } finally {
    lock.releaseLock();
  }
}

/* ===================== Notificaciones ===================== */

function cfg_() {
  const sh = ss_().getSheetByName(SH.C), o = {};
  if (!sh) return o;
  sh.getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0]).trim()] = String(r[1] == null ? '' : r[1]).trim(); });
  return o;
}

function appLink_(c, id) {
  return c.URL_APP ? c.URL_APP.replace(/#.*$/, '') + (id ? '#inc=' + id : '') : '';
}

function notifyNew_(i, me) {
  const c = cfg_(), prev = i.impact === 'preventivo', total = !prev && i.impact !== 'parcial';
  const estado = prev ? 'Mantenimiento preventivo' : total ? 'Fuera de servicio' : 'Opera con falla';
  const title = (prev ? '🔵 ' : total ? '🔴 ' : '🟠 ') + estado + ' · ' + i.machine;
  const body = i.category + (i.description ? ' — ' + i.description : '') + '\nRuta: ' + i.route + (i.location ? ' · ' + i.location : '') +
    '\nReportó: ' + me.name + ' · ' + fmt_(i.createdMs);
  const link = appLink_(c, i.id);
  const photo = (i.media || []).filter(m => m.kind === 'photo')[0];
  let blob = null;
  if (photo) { try { blob = DriveApp.getFileById(photo.id).getBlob(); } catch (e) { } }

  if (c.CORREOS_NOTIFICACION) {
    try {
      const ev = (i.media || []).map((m, k) => '<a href="https://drive.google.com/file/d/' + m.id + '/view">' + (m.kind === 'video' ? 'Ver video' : 'Ver foto ' + (k + 1)) + '</a>').join(' · ');
      const html =
        '<div style="font-family:Arial,sans-serif;max-width:560px">' +
        '<div style="height:4px;background:linear-gradient(90deg,#00a0d2 50%,#e8323f 50%)"></div>' +
        '<h2 style="margin:14px 0 4px;color:' + (prev ? '#2563eb' : total ? '#c62f2f' : '#b26a00') + '">' + esc_(estado) + '</h2>' +
        '<p style="margin:0 0 12px;font-size:16px"><b>' + esc_(i.machine) + '</b><br><span style="color:#5d6b7a">' + esc_(i.route) + (i.location ? ' · ' + esc_(i.location) : '') + '</span></p>' +
        '<table style="font-size:14px;border-collapse:collapse">' +
        row_('Causa', i.category) + row_('Descripción', i.description || '—') + row_('Reportó', me.name) +
        row_('Desde', fmt_(i.startMs)) + row_('Reportado', fmt_(i.createdMs)) + '</table>' +
        (blob ? '<p><img src="cid:foto" style="max-width:100%;border-radius:8px"></p>' : '') +
        (ev ? '<p>Evidencia: ' + ev + '</p>' : '') +
        (link ? '<p><a href="' + link + '" style="display:inline-block;background:#0079ad;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir en la app</a></p>' : '') +
        '<p style="color:#93a1b0;font-size:12px">Mundo Vending · Disponibilidad de máquinas</p></div>';
      const opt = { to: c.CORREOS_NOTIFICACION, subject: (prev ? '[Solicitud] ' : '[Novedad] ') + estado + ' · ' + i.machine, htmlBody: html, name: 'Mundo Vending · Novedades' };
      if (blob) opt.inlineImages = { foto: blob };
      MailApp.sendEmail(opt);
    } catch (e) { console.error('mail', e); }
  }
  push_(c, title, body, link, blob, prev ? 3 : total ? 5 : 4, [prev ? 'large_blue_circle' : total ? 'red_circle' : 'warning']);
}

function notifyTech_(i, me) {
  const c = cfg_();
  const t = users_().find(u => u.name === i.assignedTo);
  if (!t || !t.email) return;
  const link = appLink_(c, i.id);
  try {
    MailApp.sendEmail({
      to: t.email, name: 'Mundo Vending · Novedades',
      subject: '[Servicio asignado] ' + (i.priority ? 'Prioridad ' + i.priority + ' · ' : '') + i.machine,
      htmlBody: '<div style="font-family:Arial,sans-serif"><p>Hola ' + esc_(t.name) + ', ' + esc_(me.name) + ' te asignó un servicio:</p>' +
        '<table style="font-size:14px">' + row_('Máquina', i.machine) + row_('Ruta', i.route) + row_('Causa', i.category) +
        row_('Novedad', i.description || '—') + row_('Prioridad', i.priority || '—') +
        row_('Programada', i.scheduledMs ? fmt_(i.scheduledMs) : '—') + '</table>' +
        (link ? '<p><a href="' + link + '">Abrir en la app</a></p>' : '') + '</div>'
    });
  } catch (e) { console.error('mailTech', e); }
}

function notifyClosed_(i, me) {
  const c = cfg_();
  if (/^no$/i.test(c.NOTIFICAR_CIERRES || '')) return;
  const h = ((i.closedMs - i.startMs) / 36e5);
  push_(c, '✅ Disponible · ' + i.machine,
    'Cerró: ' + me.name + ' · ' + (h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' días') + ' fuera\nSolución: ' + i.solution,
    appLink_(c, i.id), null, 3, ['white_check_mark']);
}

function push_(c, title, body, link, blob, prio, tags) {
  if (c.NTFY_TEMA) {
    try {
      const p = { topic: c.NTFY_TEMA, title: title, message: body, priority: prio, tags: tags };
      if (link) { p.click = link; p.actions = [{ action: 'view', label: 'Abrir', url: link }]; }
      UrlFetchApp.fetch('https://ntfy.sh', { method: 'post', contentType: 'application/json', payload: JSON.stringify(p), muteHttpExceptions: true });
    } catch (e) { console.error('ntfy', e); }
  }
  if (c.TELEGRAM_TOKEN && c.TELEGRAM_CHAT_ID) {
    try {
      const base = 'https://api.telegram.org/bot' + c.TELEGRAM_TOKEN;
      const text = '<b>' + esc_(title) + '</b>\n' + esc_(body);
      const kb = link ? JSON.stringify({ inline_keyboard: [[{ text: 'Abrir en la app', url: link }]] }) : '';
      if (blob) {
        const p = { chat_id: c.TELEGRAM_CHAT_ID, caption: text.slice(0, 1000), parse_mode: 'HTML', photo: blob };
        if (kb) p.reply_markup = kb;
        UrlFetchApp.fetch(base + '/sendPhoto', { method: 'post', payload: p, muteHttpExceptions: true });
      } else {
        const p = { chat_id: c.TELEGRAM_CHAT_ID, text: text, parse_mode: 'HTML', disable_web_page_preview: 'true' };
        if (kb) p.reply_markup = kb;
        UrlFetchApp.fetch(base + '/sendMessage', { method: 'post', payload: p, muteHttpExceptions: true });
      }
    } catch (e) { console.error('telegram', e); }
  }
}

function row_(k, v) {
  return '<tr><td style="color:#5d6b7a;padding:3px 12px 3px 0;vertical-align:top">' + esc_(k) + '</td><td style="padding:3px 0">' + esc_(v) + '</td></tr>';
}

/* ===================== Hoja (utilidades) ===================== */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function folder_() {
  const id = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (!id) throw err_('setup', 'Falta ejecutar setup');
  return DriveApp.getFolderById(id);
}

function sheet_(name, cols) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const h = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
  const missing = cols.filter(c => h.indexOf(c) < 0);
  if (missing.length) sh.getRange(1, h.filter(String).length + 1, 1, missing.length).setValues([missing]);
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#e3f3fa');
  sh.setFrozenRows(1);
  const all = headers_(sh);
  all.forEach((k, j) => { if (DATE_KEYS[k]) sh.getRange(2, j + 1, sh.getMaxRows() - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm'); });
  return sh;
}

function textCols_(sh, cols) {
  headers_(sh).forEach((k, j) => { if (TEXT_KEYS[k]) sh.getRange(2, j + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@'); });
}

function headers_(sh) {
  return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
}

function readAll_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) throw err_('setup', 'Falta la hoja ' + name + '. Ejecuta setup.');
  const v = sh.getDataRange().getValues(), h = v.shift().map(String);
  const out = [];
  v.forEach((r, i) => {
    if (!r.some(x => x !== '' && x !== null)) return;
    const o = { _row: i + 2 };
    h.forEach((k, j) => { if (k) o[k] = fromCell_(k, r[j]); });
    out.push(o);
  });
  return out;
}

function fromCell_(k, x) {
  if (DATE_KEYS[k]) {
    if (x instanceof Date) return x.getTime();
    if (x === '' || x == null) return null;
    if (typeof x === 'number') return x > 1e11 ? x : null;
    const t = Date.parse(x); return isNaN(t) ? null : t;
  }
  if (JSON_KEYS[k]) { if (!x) return []; try { return JSON.parse(x); } catch (e) { return []; } }
  return x == null ? '' : String(x);
}

function toCell_(k, v) {
  if (DATE_KEYS[k]) return v ? new Date(v) : '';
  if (JSON_KEYS[k]) return JSON.stringify(v || []);
  return v == null ? '' : v;
}

function strip_(o) { const c = Object.assign({}, o); delete c._row; return c; }

function append_(name, obj) {
  const sh = ss_().getSheetByName(name), h = headers_(sh);
  sh.appendRow(h.map(k => toCell_(k, obj[k])));
}

function write_(name, obj) {
  const sh = ss_().getSheetByName(name), h = headers_(sh);
  sh.getRange(obj._row, 1, 1, h.length).setValues([h.map(k => toCell_(k, obj[k]))]);
}

function rev_() { return PropertiesService.getScriptProperties().getProperty('REV') || '0'; }
function bump_() { PropertiesService.getScriptProperties().setProperty('REV', Date.now().toString(36) + Math.random().toString(36).slice(2, 6)); }
function fmt_(ms) { return ms ? Utilities.formatDate(new Date(ms), TZ, 'dd/MM/yyyy HH:mm') : '—'; }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function err_(code, msg) { const e = new Error(msg); e.code = code; return e; }
