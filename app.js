/* Arkidec · Toma de datos de obra
 * App web instalable (PWA). Sin dependencias: todo en este archivo.
 * Los datos se guardan en el dispositivo (localStorage) y, al finalizar,
 * se suben a Google Drive en una carpeta con el nombre de la obra.
 */
'use strict';

const CFG = window.ARKIDEC_CONFIG || {};
const APP_VERSION = '2.3.0';
const MAX_PUERTA = 0.52;   // m, ancho máximo de puerta abatible de armario
const MAX_MODULO = 1.04;   // m, ancho máximo de módulo interior de armario
const MAX_CORREDERA = 1.0; // m, ancho máximo de puerta corredera de armario
const LS_VISITAS = 'arkidec.tdo.visitas.v1';
const LS_ACTUAL = 'arkidec.tdo.actual.v1';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DOC_MIME = 'application/vnd.google-apps.document';

/* ===================== Definición del formulario ===================== */

const SECTIONS_A = [
  { id: 'reforma', title: 'Tipo de reforma', qs: [
    { id: 'tipo', label: 'Alcance', opts: ['Integral', 'Parcial'] }
  ]},
  { id: 'demol', title: 'Demolición', qs: [
    { id: 'suelo', label: 'Se retira suelo', opts: ['No', 'Parquet', 'Tarima', 'Cerámico', 'Solera +'], extra: 'suelo' },
    { id: 'plaston', label: 'Se retira todo el plastón', opts: ['Sí', 'No', 'Solo baños y cocina'], extra: 'notaLibre', notaPh: 'Ej. zonas donde se mantiene el plastón' },
    { id: 'techosRet', label: 'Falsos techos a retirar', opts: ['Baños', 'Pasillo', 'Cocina', 'Otros espacios', 'Ninguno'], multi: true, extra: 'techos' },
    { id: 'puertas', label: 'Se retiran puertas', opts: ['Sí', 'No'] },
    { id: 'armarios', label: 'Se retiran armarios', opts: ['Sí', 'No'], extra: 'nota', notaPh: 'Cuáles y en qué espacios. Ej. armario empotrado habitación 1' },
    { id: 'ventanas', label: 'Se retiran ventanas', opts: ['Sí', 'No'], extra: 'nota', notaPh: 'Cuáles y en qué espacios. Ej. ventana de la cocina' }
  ]},
  { id: 'acab', title: 'Distribución y acabados', qs: [
    { id: 'distrib', label: 'Nueva distribución', opts: ['Sí', 'No'] },
    { id: 'alicatado', label: 'Cocina alicatado completo', opts: ['Sí', 'No', 'Solo frente de cocina'] },
    { id: 'tipoSuelo', label: 'Nuevo suelo', opts: ['Tarima', 'Porcelánico', 'Otro'] },
    { id: 'gotele', label: 'Se quita gotelé', opts: ['Sí', 'No'] },
    { id: 'techosNuevos', label: 'Falsos techos nuevos', opts: ['Baños', 'Pasillos', 'Cocina'], multi: true }
  ]}
];
const SECTIONS_B = [
  { id: 'calef', title: 'Calefacción', qs: [
    { id: 'calSis', label: 'Sistema', opts: ['Central', 'Individual'] },
    { id: 'caldera', label: 'Caldera', opts: ['Se cambia', 'Se recupera'] },
    { id: 'radiad', label: 'Se cambian radiadores', opts: ['Sí', 'No'] }
  ]},
  { id: 'elec', title: 'Electricidad', qs: [
    { id: 'elecNueva', label: 'Instalación nueva', opts: ['Sí', 'No'], extra: 'notaLibre', notaPh: 'Ej. cuadro eléctrico, puntos de luz, enchufes a añadir…' }
  ]},
  { id: 'aa', title: 'Aire acondicionado', qs: [
    { id: 'aaSis', label: 'Sistema', opts: ['Split', 'Conductos', 'Aerotermia', 'No'] }
  ]}
];

const V_TPL = [
  { id: 'ab1', label: '1 hoja abatible' },
  { id: 'ab2', label: '2 hojas abatibles' },
  { id: 'fijo', label: 'Fijo + hoja' },
  { id: 'corr', label: 'Corredera' },
  { id: 'esp', label: 'Ventana especial' }
];
const V_GROUPS = [
  { id: 'material', label: 'Modelo / material', opts: ['PVC', 'Aluminio RPT', 'Madera'] },
  { id: 'apertura', label: 'Apertura', opts: ['Abatible', 'Oscilobatiente', 'Corredera'] },
  { id: 'vidrio', label: 'Vidrios', opts: ['Doble', 'Triple', 'Bajo emisivo'] },
  { id: 'persiana', label: 'Persiana', opts: ['Sin persiana', 'Manual', 'Motorizada'] }
];
const TECNICOS = [
  { nombre: 'Antonio José Zambrana', correo: 'antoniojosezambrana@arkidec.com' },
  { nombre: 'Juan Gomez', correo: 'juangomez.arkidec@gmail.com' },
  { nombre: 'Renato Gallegos', correo: 'renatogallegos.arkidec@gmail.com' },
  { nombre: 'Virginia de Frutos', correo: 'virginiadefrutos@arkidec.com' }
];
const LS_TECNICO = 'arkidec.tdo.tecnico.v1';
const A_TPL = [
  { id: 'ab', label: 'Puertas abatibles' },
  { id: 'corr', label: 'Puertas correderas' }
];
const A_GROUPS = [
  { id: 'acabado', label: 'Acabado', opts: ['Lacado blanco', 'Melamina', 'Madera'] },
  { id: 'interior', label: 'Interior', opts: ['Barra', 'Cajonera', 'Baldas', 'Zapatero'], multi: true },
  { id: 'tirador', label: 'Tirador', opts: ['Uñero', 'Tirador', 'Push'] }
];

/* ===================== Utilidades ===================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; };
const fmt = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fecha = (t) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const folderName = (v) => (v.obra.direccion || '').trim().replace(/\s+/g, ' ');

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, path, val) {
  const ks = path.split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) {
    if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    o = o[ks[i]];
  }
  o[ks[ks.length - 1]] = val;
}

let toastTimer;
function toast(msg, ms = 3200) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

/* ===================== Datos y guardado ===================== */

function nuevaVentana() { return { id: uid(), ubic: '', tpl: 'ab2', ancho: '', alto: '', sel: {}, strokes: [] }; }
function nuevoArmario() { return { id: uid(), ubic: '', tpl: 'ab', ancho: '', alto: '', fondo: '', maletero: '0,40', ultima: 'izq', sel: {}, strokes: [], strokesInt: [] }; }
// Al crear una visita se propone el último técnico elegido en este dispositivo
function tecnicoPorDefecto() {
  try { const n = localStorage.getItem(LS_TECNICO); const t = TECNICOS.find((x) => x.nombre === n); return t ? { ...t } : null; }
  catch (e) { return null; }
}
function nuevaVisita() {
  const t = Date.now();
  return {
    id: uid(), created: t, updated: t, status: 'borrador', app: APP_VERSION,
    tecnico: tecnicoPorDefecto(),
    obra: { direccion: '', nombre: '', correo: '', telefono: '' },
    a: {}, notes: { suelo: '', armarios: '', ventanas: '', techosOtros: '', otras: '' },
    solera: '', techoBanos: { todos: true, sel: [] },
    banos: [{ wc: null, lav: null, duc: null }],
    ventanas: { noAplica: false, items: [nuevaVentana()] },
    armarios: { noAplica: false, items: [nuevoArmario()] },
    croquis: [],
    drive: { state: 'none' }
  };
}

function loadVisitas() {
  try { const l = JSON.parse(localStorage.getItem(LS_VISITAS)); return Array.isArray(l) ? l : []; }
  catch (e) { return []; }
}
let visitas = loadVisitas();
let saveTimer = null;
function persist() {
  try {
    localStorage.setItem(LS_VISITAS, JSON.stringify(visitas));
    localStorage.setItem(LS_ACTUAL, ui.visitId || '');
    return true;
  } catch (e) {
    toast('No se ha podido guardar en el dispositivo (memoria llena).', 5000);
    return false;
  }
}
function touch() {
  const v = cur();
  if (v) v.updated = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 250);
}
function cur() { return visitas.find((x) => x.id === ui.visitId) || null; }

const ui = {
  tecOpen: false,
  secOpen: {},
  tab: 'datos', visitId: null, vIdx: 0, aIdx: 0, aView: 'ext', croTool: 'tabique', croSel: null,
  upload: null // { visitId, steps:[{name, st}], done, error, folderId }
};

function abrirVisita(id, tab = 'datos') {
  ui.visitId = id; ui.vIdx = 0; ui.aIdx = 0; ui.aView = 'ext';
  ui.tab = tab;
  persist();
  hideHome();
  render();
}
function crearVisita() {
  const v = nuevaVisita();
  visitas.unshift(v);
  abrirVisita(v.id, 'datos');
}

/* ===================== Cálculos ===================== */

function progreso(v) {
  let total = 0, done = 0;
  const has = (q) => { const x = v.a[q.id]; return q.multi ? Array.isArray(x) && x.length > 0 : x != null; };
  SECTIONS_A.concat(SECTIONS_B).forEach((s) => s.qs.forEach((q) => { total++; if (has(q)) done++; }));
  total += 1 + v.banos.length * 3;
  if (v.a.fontNueva != null) done++;
  v.banos.forEach((b) => ['wc', 'lav', 'duc'].forEach((f) => { if (b[f] != null) done++; }));
  return { total, done };
}
function armarioCalc(it) {
  const a = num(it.ancho), h = num(it.alto), mal = num(it.maletero) || 0;
  const hasDims = a > 0 && h > 0;
  const corr = it.tpl === 'corr';
  const puertas = hasDims ? Math.max(1, Math.ceil(a / (corr ? MAX_CORREDERA : MAX_PUERTA) - 1e-9)) : 2;
  const modulos = hasDims ? Math.max(1, Math.ceil(a / MAX_MODULO - 1e-9)) : 2;
  return { a, h, mal, hasDims, corr, puertas, modulos, impar: !corr && puertas % 2 === 1 };
}

/* ===================== Render general ===================== */

const TAB_INFO = {
  datos: ['01 — Visita de obra', 'Toma de datos'],
  ventanas: ['02 — Una ficha por ventana', 'Ventanas'],
  armarios: ['03 — Una ficha por armario', 'Armarios'],
  guardados: ['04 — En este dispositivo', 'Guardados'],
  finalizar: ['05 — Cierre de la visita', 'Finalizar y subir']
};

function render() {
  const v = cur();
  if (!v && ui.tab !== 'guardados') ui.tab = 'guardados';
  const [eb, title] = TAB_INFO[ui.tab];
  $('#eyebrow').textContent = eb;
  $('#title').textContent = title;
  $$('.tabbar button').forEach((b) => {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });

  let action = '';
  if (v && (ui.tab === 'ventanas' || ui.tab === 'armarios')) {
    const na = v[ui.tab].noAplica;
    action = `<button type="button" class="btn-outline-light${na ? ' on' : ''}" data-act="noAplica" aria-pressed="${na}">${na ? 'No lleva ✓' : 'No lleva'}</button>`;
  }
  $('#headerAction').innerHTML = action;

  const main = $('#main');
  const views = { datos: viewDatos, ventanas: viewVentanas, armarios: viewArmarios, guardados: viewGuardados, finalizar: viewFinalizar };
  main.innerHTML = `<div class="wrap">${views[ui.tab](v)}</div>`;
  renderFull(v);
  initCanvases();
  updateNet();
}

function chip(path, val, on, opts = {}) {
  const cls = ['chip', opts.cls || ''].join(' ').trim();
  return `<button type="button" class="${cls}${on ? ' on' : ''}" data-act="${opts.act || 'pick'}" data-path="${esc(path)}" data-val="${esc(val)}"${opts.multi ? ' data-multi="1"' : ''} aria-pressed="${on ? 'true' : 'false'}">${esc(opts.label || val)}</button>`;
}
function badge(done, total) {
  return done >= total ? '<span class="badge ok">Completo</span>' : `<span class="badge todo">${done} / ${total}</span>`;
}
function cardHead(n, title, right = '') {
  return `<div class="card-head"><div class="card-title"><span class="num">${n}</span><h2>${esc(title)}</h2></div>${right}</div>`;
}
const ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_UNDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
const ICON_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

/* ===================== Dibujo a pantalla completa ===================== */

const FULL_ASPECT = { croquis: 4 / 3, vent: 1 / 0.95, armExt: 1 / 1.02, armInt: 1 / 1.02 };
function fullTitle(v, f) {
  if (f.draw === 'croquis') return (v.croquis[f.i] && v.croquis[f.i].nombre) || 'Plano ' + (f.i + 1);
  if (f.draw === 'vent') { const w = v.ventanas.items[f.i]; return 'Ventana V' + (f.i + 1) + (w && w.ubic ? ' · ' + w.ubic : ''); }
  const a = v.armarios.items[f.i];
  return 'Armario A' + (f.i + 1) + (a && a.ubic ? ' · ' + a.ubic : '') + (f.draw === 'armInt' ? ' · interior' : ' · exterior');
}
function renderFull(v) {
  const box = $('#overlay');
  const f = ui.full;
  if (!v || !f || !strokesFor(f.draw, f.i)) { ui.full = null; box.hidden = true; box.innerHTML = ''; document.body.classList.remove('fs-open'); return; }
  box.hidden = false; document.body.classList.add('fs-open');
  box.innerHTML = `<div class="fs" role="dialog" aria-modal="true" aria-label="Dibujo a pantalla completa">
    <div class="fs-bar">
      <span class="fs-title">${esc(fullTitle(v, f))}</span>
      <div class="row">
        <button type="button" class="icon-btn dark" data-act="undo" data-draw="${f.draw}" data-i="${f.i}" aria-label="Deshacer">${ICON_UNDO}</button>
        ${f.draw === 'croquis' ? '' : `<button type="button" class="icon-btn dark" data-act="clear" data-draw="${f.draw}" data-i="${f.i}" aria-label="Borrar dibujo">${ICON_TRASH}</button>`}
        <button type="button" class="btn red fs-done" data-act="fullClose">Listo</button>
      </div>
    </div>
    <div class="fs-body">${f.draw === 'croquis' ? croToolColumn(f.i) : ''}
    <div class="fs-stage" data-fs-stage><div class="draw-wrap" data-fs-wrap><canvas data-draw="${f.draw}" data-i="${f.i}" aria-label="Dibujo"></canvas></div></div></div>
    ${f.draw === 'croquis' ? `<div class="fs-moch">${mochRowHTML(f.i)}</div>` : ''}
    <div class="fs-hint">${f.draw === 'croquis' ? 'Un dedo dibuja · dos dedos mueven y hacen zoom · ' : ''}Mantén el dedo quieto al final del trazo para hacer una recta.</div>
  </div>`;
  sizeFull();
}
// Ajusta el lienzo ampliado al espacio disponible conservando la proporción
function sizeFull() {
  const stage = $('[data-fs-stage]'), wrap = $('[data-fs-wrap]');
  if (!stage || !wrap || !ui.full) return;
  const col = ui.full.draw === 'croquis' ? $('.fs-body .cro-tools') : null;
  if (col) col.style.height = '';
  const ar = FULL_ASPECT[ui.full.draw] || 1;
  const W = stage.clientWidth, H = stage.clientHeight;
  let w = W, h = W / ar;
  if (h > H) { h = H; w = H * ar; }
  wrap.style.width = Math.floor(w) + 'px'; wrap.style.height = Math.floor(h) + 'px';
  if (col) col.style.height = Math.floor(h) + 'px';
}
window.addEventListener('resize', () => { if (ui.full) sizeFull(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.full) { ui.full = null; keepScroll(render); } });

/* ===================== Pestaña: Toma de datos ===================== */

const CRO_TOOLS = [
  { id: 'tabique', label: 'Tabique 10 cm', color: '#0D0D0D', w: 0.0024, min: 1.2 },
  { id: 'muro', label: 'Muro 30 cm', color: '#0D0D0D', w: 0.0072, min: 3 },
  { id: 'mocheta', label: 'Mocheta', color: '#0D0D0D' },
  { id: 'armario', label: 'Armario', color: '#1D4ED8', w: 0.0036, min: 1.8 },
  { id: 'puerta', label: 'Puerta', color: '#0EA5E9', w: 0.0036, min: 1.8 },
  { id: 'ventana', label: 'Ventana', color: '#16A34A', w: 0.0036, min: 1.8 },
  { id: 'cota', label: 'Cota', color: '#C20012', w: 0.0018, min: 1 },
  { id: 'mover', label: 'Mover / escalar' },
  { id: 'borrar', label: 'Borrar trazo' }
];
const croTool = (id) => CRO_TOOLS.find((t) => t.id === id);
const croWidth = (t, W) => Math.max(t.min || 1.5, t.w * W);

function toolIcon(t) {
  if (t.id === 'mocheta') return '<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke:#0D0D0D"><rect x="5" y="5" width="14" height="14"/><path d="M5 5l14 14M19 5L5 19"/></svg>';
  if (t.id === 'borrar') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5l4 4a1.5 1.5 0 0 1 0 2.1L11 19H6.5l-3-3a1.5 1.5 0 0 1 0-2.1l9.9-9.4a1.5 1.5 0 0 1 2.1 0z"/><path d="M8.5 9.5l6 6M11 19h9"/></svg>';
  if (t.id === 'mover') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>';
  if (t.id === 'cota') return '<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke:#C20012;stroke-width:1.6;stroke-linecap:round"><path d="M3 15h18M1 17l4-4M19 17l4-4"/><path d="M9 10h6" style="stroke-width:2.4"/></svg>';
  const sw = t.id === 'muro' ? 3.5 : t.id === 'tabique' ? 1.3 : 2;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke:${t.color};stroke-width:${sw};stroke-linecap:round"><path d="M3 15c3-5 5-6 8-3s5 2 10-4"/></svg>`;
}
const ICON_FIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8" y="8" width="8" height="8" rx="1"/></svg>';
// Columna de herramientas a la izquierda del plano
function croToolColumn(i) {
  const short = { tabique: 'Tabique', muro: 'Muro', mocheta: 'Mocheta', armario: 'Armario', puerta: 'Puerta', ventana: 'Ventana', cota: 'Cota', mover: 'Mover', borrar: 'Borrar' };
  const b = CRO_TOOLS.map((t) => `<button type="button" class="tb${ui.croTool === t.id ? ' on' : ''}" data-act="croTool" data-tool="${t.id}" aria-pressed="${ui.croTool === t.id}" aria-label="${esc(t.label)}" title="${esc(t.label)}">${toolIcon(t)}<span class="tb-l">${short[t.id] || t.label}</span></button>`).join('');
  return `<div class="cro-tools" role="toolbar" aria-label="Herramientas de dibujo"><div class="cro-tools-in">${b}
    <span class="tb-sep"></span>
    <button type="button" class="tb" data-act="undo" data-draw="croquis" data-i="${i}" aria-label="Deshacer" title="Deshacer">${ICON_UNDO}<span class="tb-l">Deshacer</span></button>
    <button type="button" class="tb" data-act="croFit" data-i="${i}" aria-label="Encajar el plano" title="Ver el plano entero">${ICON_FIT}<span class="tb-l">Encajar</span></button>
  </div></div>`;
}
function croquisToolbar(compact) {
  if (compact) return `<div class="chips">${CRO_TOOLS.map((t) => `<button type="button" class="chip sm tool${ui.croTool === t.id ? ' on' : ''}" data-act="croTool" data-tool="${t.id}" aria-pressed="${ui.croTool === t.id}">${toolIcon(t)}${t.label}</button>`).join('')}</div>`;
  return `<div class="q"><span class="q-label">Herramienta de dibujo</span>
    <div class="chips">${CRO_TOOLS.map((t) => `<button type="button" class="chip sm tool${ui.croTool === t.id ? ' on' : ''}" data-act="croTool" data-tool="${t.id}" aria-pressed="${ui.croTool === t.id}">${toolIcon(t)}${t.label}</button>`).join('')}</div>
    <span class="help" style="font-size:12px;color:var(--muted)">Elige el tipo de línea y dibuja a mano alzada con el dedo. Para una línea recta, al terminar el trazo mantén el dedo quieto un momento sin levantarlo. Mocheta: toca para colocarla; con «Mover / escalar» se arrastra, y desde la esquina roja se cambian ancho y alto. «Borrar trazo»: pasa el dedo por encima de lo que quieras eliminar. «Cota»: traza la línea roja y escribe la medida a mano; toca una cota para corregirla.</span>
  </div>`;
}

function mochRowHTML(i) {
  return `<div class="row wrap-ok" data-mochrow="${i}" style="background:#fff;border:1px solid var(--line-2);border-radius:4px;padding:8px"${ui.croSel && ui.croSel.i === i ? '' : ' hidden'}>
          <span class="lbl">Mocheta seleccionada</span>
          <div class="stepper" style="flex-wrap:wrap">
            <span class="lbl">Ancho</span>
            <button type="button" class="icon-btn" data-act="mochScale" data-dim="w" data-f="0.8" aria-label="Reducir ancho">−</button>
            <button type="button" class="icon-btn" data-act="mochScale" data-dim="w" data-f="1.25" aria-label="Aumentar ancho">+</button>
            <span class="lbl" style="margin-left:6px">Alto</span>
            <button type="button" class="icon-btn" data-act="mochScale" data-dim="h" data-f="0.8" aria-label="Reducir alto">−</button>
            <button type="button" class="icon-btn" data-act="mochScale" data-dim="h" data-f="1.25" aria-label="Aumentar alto">+</button>
            <button type="button" class="icon-btn" data-act="mochDel" aria-label="Eliminar mocheta" style="margin-left:6px">${ICON_TRASH}</button>
          </div>
        </div>`;
}

function tecnicoHTML(v) {
  const t = v.tecnico;
  const open = ui.tecOpen;
  return `<section class="card">
    <div class="card-title"><h2>Técnico que ejecuta la oferta</h2></div>
    <div class="tec">
      <button type="button" class="tec-btn" data-act="tecToggle" aria-haspopup="listbox" aria-expanded="${open}">
        ${t ? `<span class="tec-txt"><b>${esc(t.nombre)}</b><small>${esc(t.correo)}</small></span>` : '<span class="tec-txt"><b class="ph">Selecciona el técnico</b></span>'}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      ${open ? `<div class="tec-list" role="listbox" aria-label="Técnico que ejecuta la oferta">
        ${TECNICOS.map((x, k) => `<button type="button" role="option" class="tec-opt${t && t.nombre === x.nombre ? ' on' : ''}" aria-selected="${!!(t && t.nombre === x.nombre)}" data-act="tecPick" data-k="${k}"><b>${esc(x.nombre)}</b><small>${esc(x.correo)}</small></button>`).join('')}
      </div>` : ''}
    </div>
  </section>`;
}

function viewDatos(v) {
  const p = progreso(v);
  const pct = Math.round((p.done / p.total) * 100);
  let h = `
  <div class="progress span2">
    <div class="meta"><span>Progreso del formulario</span><span><b>${p.done} / ${p.total}</b> respuestas</span></div>
    <div class="bar"><div style="width:${pct}%"></div></div>
  </div>
  ${tecnicoHTML(v)}
  <section class="card">
    ${cardHead('01', 'Obra')}
    <label class="field"><span>Nombre de la obra *</span>
      <input type="text" class="upper" data-bind="obra.direccion" data-case="upper" value="${esc(v.obra.direccion)}" placeholder="INGRESAR DIRECCIÓN DE OBRA" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <span class="help">Será el nombre de la visita en Guardados y de la carpeta en Drive</span>
    </label>
    <div class="lbl" style="font-size:14px;font-weight:700;color:var(--ink)">Datos del cliente</div>
    <label class="field"><span>Nombre</span><input type="text" data-bind="obra.nombre" value="${esc(v.obra.nombre)}" placeholder="Nombre y apellidos" autocomplete="name"></label>
    <div class="grid2">
      <label class="field"><span>Correo</span><input type="email" data-bind="obra.correo" value="${esc(v.obra.correo)}" placeholder="nombre@correo.com" autocomplete="email"></label>
      <label class="field"><span>Teléfono</span><input type="tel" data-bind="obra.telefono" value="${esc(v.obra.telefono)}" placeholder="600 000 000" autocomplete="tel"></label>
    </div>
    <div class="row">
      <div><div class="lbl">Baños de la vivienda</div><div class="help" style="font-size:12px;color:var(--muted)">Se usa en techos y fontanería</div></div>
      <div class="stepper">
        <button type="button" class="icon-btn" data-act="banos" data-d="-1" aria-label="Quitar un baño">−</button>
        <span style="min-width:36px;text-align:center;font-size:20px;font-weight:700">${v.banos.length}</span>
        <button type="button" class="icon-btn" data-act="banos" data-d="1" aria-label="Añadir un baño">+</button>
      </div>
    </div>
  </section>`;

  SECTIONS_A.forEach((s, i) => { h += sectionHTML(v, s, '0' + (i + 2)); });
  h += fontaneriaHTML(v);
  SECTIONS_B.forEach((s, i) => { h += sectionHTML(v, s, '0' + (i + 6)); });

  h += `
  <section class="card span2">
    ${cardHead('09', 'Croquis y planos', `<span class="badge neutral">${v.croquis.length} ${v.croquis.length === 1 ? 'hoja' : 'hojas'}</span>`)}
    <p class="cro-help">${v.croquis.length ? 'Elige la herramienta a la izquierda y dibuja con <b>un dedo</b>. Con <b>dos dedos</b> mueves el plano y haces zoom (en el ordenador, rueda del ratón). Para una recta, mantén el dedo quieto al final del trazo. «Encajar» vuelve a mostrar el plano entero.' : 'Dibuja el plano con tabiques, muros, mochetas, armarios, puertas, ventanas y cotas.'}</p>
    ${v.croquis.map((c, i) => `
      <div class="panel">
        <div class="row">
          <input type="text" data-bind="croquis.${i}.nombre" value="${esc(c.nombre)}" placeholder="Nombre del plano (ej. Cocina)" aria-label="Nombre del croquis ${i + 1}">
          <button type="button" class="icon-btn" data-act="full" data-draw="croquis" data-i="${i}" aria-label="Dibujar a pantalla completa">${ICON_FULL}</button>
          <button type="button" class="icon-btn" data-act="undo" data-draw="croquis" data-i="${i}" aria-label="Deshacer">${ICON_UNDO}</button>
          <button type="button" class="icon-btn" data-act="delCroquis" data-i="${i}" aria-label="Eliminar croquis">${ICON_TRASH}</button>
        </div>
        <div class="grid2">
          <label class="field"><span>Escala · 1 cuadro =</span>
            <select data-bind="croquis.${i}.escala" data-rerender="1">${ESCALAS.map((e) => `<option value="${e}"${escalaDe(c) === e ? ' selected' : ''}>${fmt(e)} m</option>`).join('')}</select></label>
          <label class="field"><span>Altura de muros (m)</span>
            <input inputmode="decimal" data-bind="croquis.${i}.altura" value="${esc(c.altura == null ? '2,60' : c.altura)}" placeholder="2,60"></label>
        </div>
        <span class="help" style="font-size:12px;color:var(--muted)">Con esta escala la hoja abarca ${fmt(CRO_COLS * escalaDe(c))} × ${fmt(CRO_ROWS * escalaDe(c))} m. La escala se usa para levantar el plano en Revit.</span>
        <div class="cro-stage">${croToolColumn(i)}<div class="draw-wrap" style="aspect-ratio: 4 / 3; --ar: 1.333"><canvas data-draw="croquis" data-i="${i}" aria-label="Plano ${i + 1}"></canvas></div></div>
        ${mochRowHTML(i)}
      </div>`).join('')}
    <button type="button" class="add-btn" data-act="addCroquis">${ICON_PLUS} Nuevo croquis</button>
  </section>
  <section class="card span2">
    ${cardHead('10', 'Otras notas')}
    <textarea data-bind="notes.otras" rows="4" placeholder="Ej. Se dejan azulejos y se pone encima" aria-label="Otras notas">${esc(v.notes.otras)}</textarea>
  </section>`;
  return `<div class="datos-grid">${h}</div>`;
}

function sectionHTML(v, s, n) {
  let done = 0;
  const body = s.qs.map((q) => {
    const x = v.a[q.id];
    const has = q.multi ? Array.isArray(x) && x.length > 0 : x != null;
    if (has) done++;
    return questionHTML(v, q);
  }).join('');
  // Nota libre del capítulo (Electricidad ya la lleva siempre visible)
  const fija = s.qs.some((q) => q.extra === 'notaLibre' && q.id === 'elecNueva');
  const secNotes = v.secNotes || {};
  const abierta = !fija && (ui.secOpen[s.id] || secNotes[s.id]);
  const nota = fija ? '' : abierta
    ? `<label class="field"><span>Nota de ${esc(s.title)}</span><textarea data-bind="secNotes.${s.id}" rows="2" placeholder="Cualquier detalle adicional">${esc(secNotes[s.id] || '')}</textarea></label>`
    : `<button type="button" class="link-btn" data-act="secNota" data-sec="${s.id}" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px">${ICON_PLUS} Añadir nota</button>`;
  return `<section class="card">${cardHead(n, s.title, badge(done, s.qs.length))}${body}${nota}</section>`;
}

function questionHTML(v, q) {
  const x = v.a[q.id];
  const isOn = (o) => (q.multi ? Array.isArray(x) && x.includes(o) : x === o);
  let h = `<div class="q"><span class="q-label">${esc(q.label)}${q.multi ? '<span class="hint"> · varias</span>' : ''}</span>
    <div class="chips">${q.opts.map((o) => chip('a.' + q.id, o, isOn(o), { multi: q.multi })).join('')}</div>`;

  if (q.extra === 'suelo') {
    if (x === 'Solera +') {
      h += `<div class="panel"><label class="field"><span>Material sobre la solera</span>
        <select data-bind="solera" data-rerender="0">
          <option value="">Selecciona…</option>
          ${['Tarima', 'Solado', 'Parquet'].map((o) => `<option${v.solera === o ? ' selected' : ''}>${o}</option>`).join('')}
        </select></label></div>`;
    }
    h += `<label class="field"><span>Nota adicional</span><textarea data-bind="notes.suelo" rows="2" placeholder="Cualquier detalle adicional del suelo">${esc(v.notes.suelo)}</textarea></label>`;
  }
  if (q.extra === 'techos' && Array.isArray(x)) {
    if (x.includes('Baños')) {
      const tb = v.techoBanos;
      h += `<div class="panel"><span class="lbl">¿En qué baños?</span><div class="chips">
        <button type="button" class="chip sm red${tb.todos ? ' on' : ''}" data-act="techoTodos" aria-pressed="${tb.todos}">Todos los baños (${v.banos.length})</button>
        ${tb.todos ? '' : v.banos.map((_, k) => `<button type="button" class="chip sm${tb.sel.includes(k) ? ' on' : ''}" data-act="techoBano" data-i="${k}" aria-pressed="${tb.sel.includes(k)}">Baño ${k + 1}</button>`).join('')}
      </div></div>`;
    }
    if (x.includes('Otros espacios')) {
      h += `<div class="panel"><label class="field"><span>Otros espacios</span>
        <input type="text" data-bind="notes.techosOtros" value="${esc(v.notes.techosOtros)}" placeholder="Ej. Habitación 2, vestidor, terraza"></label></div>`;
    }
  }
  if (q.extra === 'notaLibre') {
    h += `<label class="field"><span>Nota</span><textarea data-bind="notes.${q.id}" rows="2" placeholder="${esc(q.notaPh)}">${esc(v.notes[q.id] || '')}</textarea></label>`;
  }
  if (q.extra === 'nota' && x === 'Sí') {
    h += `<div class="panel"><label class="field"><span>¿Cuáles y en qué espacios?</span>
      <textarea data-bind="notes.${q.id}" rows="2" placeholder="${esc(q.notaPh)}">${esc(v.notes[q.id])}</textarea></label></div>`;
  }
  return h + '</div>';
}

function fontaneriaHTML(v) {
  let done = v.a.fontNueva != null ? 1 : 0;
  const total = 1 + v.banos.length * 3;
  v.banos.forEach((b) => ['wc', 'lav', 'duc'].forEach((f) => { if (b[f] != null) done++; }));
  const wc = v.banos.map((b, k) => `
    <div class="bath-row"><span class="bath-name">Baño ${k + 1}</span>
      <div class="chips">${['Normal', 'Suspendido'].map((o) => chip(`banos.${k}.wc`, o, b.wc === o, { cls: 'sm' })).join('')}</div>
    </div>`).join('');
  const grif = v.banos.map((b, k) => `
    <div class="bath-card">
      <div class="row"><span class="bath-name">Baño ${k + 1}</span>
        ${v.banos.length > 1 ? `<button type="button" class="link-btn danger" data-act="delBano" data-i="${k}" aria-label="Quitar baño ${k + 1}">Quitar</button>` : ''}</div>
      <div class="row"><span>Lavabo</span><div class="chips">${['Normal', 'Empotrada'].map((o) => chip(`banos.${k}.lav`, o, b.lav === o, { cls: 'sm' })).join('')}</div></div>
      <div class="row"><span>Ducha</span><div class="chips">${['Normal', 'Empotrada'].map((o) => chip(`banos.${k}.duc`, o, b.duc === o, { cls: 'sm' })).join('')}</div></div>
    </div>`).join('');
  return `<section class="card">
    ${cardHead('05', 'Fontanería', badge(done, total))}
    <div class="q"><span class="q-label">Nueva fontanería</span><div class="chips">${['Sí', 'No'].map((o) => chip('a.fontNueva', o, v.a.fontNueva === o)).join('')}</div></div>
    <div class="q"><span class="q-label">Tipo de WC</span>${wc}
      <button type="button" class="add-btn" data-act="banos" data-d="1">${ICON_PLUS} Agregar baño</button></div>
    <div class="q"><span class="q-label">Griferías</span>${grif}
      <button type="button" class="add-btn" data-act="banos" data-d="1">${ICON_PLUS} Agregar baño</button></div>
    <label class="field"><span>Otros grifos</span><textarea data-bind="notes.otrosGrifos" rows="2" placeholder="Ej. grifo de cocina, toma de lavadora, grifo de terraza…">${esc(v.notes.otrosGrifos || '')}</textarea></label>
  </section>`;
}

/* ===================== Pestaña: Ventanas ===================== */

function viewVentanas(v) {
  if (v.ventanas.noAplica) return emptyNoLleva('ventanas');
  const items = v.ventanas.items;
  if (ui.vIdx >= items.length) ui.vIdx = items.length - 1;
  const i = ui.vIdx, it = items[i], base = `ventanas.items.${i}`;
  return `
  <div class="tabs-row">
    ${items.map((w, k) => `<button type="button" class="chip${k === i ? ' on' : ''}" data-act="vSel" data-i="${k}">V${k + 1}${w.ubic ? ' · ' + esc(w.ubic) : ''}</button>`).join('')}
    <button type="button" class="icon-btn" data-act="vAdd" aria-label="Añadir ventana">${ICON_PLUS}</button>
  </div>
  <div class="split">
    <div style="display:flex;flex-direction:column;gap:16px">
      <label class="field"><span>Ubicación</span><input type="text" data-bind="${base}.ubic" data-after="tabs" value="${esc(it.ubic)}" placeholder="Ej. Salón, habitación 1…"></label>
      <div class="q"><span class="q-label">Plantilla</span>
        <div class="grid3 tpl5">${V_TPL.map((t) => chip(base + '.tpl', t.id, it.tpl === t.id, { act: 'set', cls: 'tpl', label: t.label })).join('')}</div>
      </div>
    <section class="card">
      <div class="grid2">
        <label class="field"><span>Ancho (m)</span><input class="big" inputmode="decimal" data-bind="${base}.ancho" data-after="draw" value="${esc(it.ancho)}" placeholder="0,00"></label>
        <label class="field"><span>Alto (m)</span><input class="big" inputmode="decimal" data-bind="${base}.alto" data-after="draw" value="${esc(it.alto)}" placeholder="0,00"></label>
      </div>
      <div class="draw-tools"><span class="lbl">Dibuja encima con el dedo</span>
        <div class="row"><button type="button" class="icon-btn" data-act="full" data-draw="vent" data-i="${i}" aria-label="Dibujar a pantalla completa">${ICON_FULL}</button><button type="button" class="icon-btn" data-act="undo" data-draw="vent" data-i="${i}" aria-label="Deshacer trazo">${ICON_UNDO}</button>
        <button type="button" class="icon-btn" data-act="clear" data-draw="vent" data-i="${i}" aria-label="Borrar dibujo">${ICON_TRASH}</button></div>
      </div>
      <button type="button" class="chip tool${it.cajon ? ' on' : ''}" data-act="cajon" aria-pressed="${!!it.cajon}" style="align-self:flex-start">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M5 6.5h14"/></svg>${it.cajon ? 'Cajón de persiana añadido' : 'Añadir cajón de persiana'}</button>
      <div class="draw-wrap" style="aspect-ratio: 1 / 0.95; --ar: 1.05"><canvas data-draw="vent" data-i="${i}" aria-label="Dibujo de la ventana"></canvas></div>
      <span class="help" style="font-size:12px;color:var(--muted)">Para una línea recta, mantén el dedo quieto un momento al final del trazo.</span>
      ${items.length > 1 ? `<button type="button" class="link-btn danger" data-act="vDel">Eliminar esta ventana</button>` : ''}
    </section>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="card">
        ${V_GROUPS.map((g) => `<div class="q"><span class="q-label">${g.label}</span><div class="chips">${g.opts.map((o) => chip(`${base}.sel.${g.id}`, o, it.sel[g.id] === o)).join('')}</div></div>`).join('')}
      </section>
    </div>
  </div>`;
}

function emptyNoLleva(kind) {
  return `<section class="card empty"><h3>Esta obra no lleva ${kind}</h3><p>Quedará indicado así en el informe.</p></section>`;
}

/* ===================== Pestaña: Armarios ===================== */

function viewArmarios(v) {
  if (v.armarios.noAplica) return emptyNoLleva('armarios');
  const items = v.armarios.items;
  if (ui.aIdx >= items.length) ui.aIdx = items.length - 1;
  const i = ui.aIdx, it = items[i], base = `armarios.items.${i}`;
  const c = armarioCalc(it);
  if (!c.hasDims) ui.aView = 'ext';
  const isInt = ui.aView === 'int';
  return `
  <div class="tabs-row">
    ${items.map((w, k) => `<button type="button" class="chip${k === i ? ' on' : ''}" data-act="aSel" data-i="${k}">A${k + 1}${w.ubic ? ' · ' + esc(w.ubic) : ''}</button>`).join('')}
    <button type="button" class="icon-btn" data-act="aAdd" aria-label="Añadir armario">${ICON_PLUS}</button>
  </div>
  <div class="split">
    <div style="display:flex;flex-direction:column;gap:16px">
      <label class="field"><span>Ubicación</span><input type="text" data-bind="${base}.ubic" data-after="tabs" value="${esc(it.ubic)}" placeholder="Ej. Habitación principal, pasillo…"></label>
      <div class="q"><span class="q-label">Puertas</span>
        <div class="grid2">${A_TPL.map((t) => chip(base + '.tpl', t.id, it.tpl === t.id, { act: 'set', cls: 'tpl', label: t.label })).join('')}</div>
        <span class="help" style="font-size:12px;color:var(--muted)">Abatibles: máx. 0,52 m por puerta. Correderas: máx. 1,00 m por puerta. Interior: módulos de máx. 1,04 m. El maletero va siempre arriba.</span>
      </div>
    <section class="card">
      <span class="lbl" style="font-size:14px">Medidas (m)</span>
      <div class="grid2">
        <label class="field"><span>Ancho</span><input class="big" inputmode="decimal" data-bind="${base}.ancho" data-after="draw" value="${esc(it.ancho)}" placeholder="0,00"></label>
        <label class="field"><span>Alto total</span><input class="big" inputmode="decimal" data-bind="${base}.alto" data-after="draw" value="${esc(it.alto)}" placeholder="0,00"></label>
        <label class="field"><span>Fondo</span><input class="big" inputmode="decimal" data-bind="${base}.fondo" value="${esc(it.fondo)}" placeholder="0,00"></label>
        <label class="field"><span>Maletero (alto)</span><input class="big" inputmode="decimal" data-bind="${base}.maletero" data-after="draw" value="${esc(it.maletero)}" placeholder="0,00"></label>
      </div>
      <div class="seg2" role="group" aria-label="Vista del dibujo">
        <button type="button" class="${isInt ? '' : 'on'}" data-act="aView" data-view="ext" aria-pressed="${!isInt}">Exterior</button>
        <button type="button" class="${isInt ? 'on' : ''}" data-act="aView" data-view="int" data-needdims="1" aria-pressed="${isInt}"${c.hasDims ? '' : ' disabled'}>Interior</button>
      </div>
      <div class="panel" data-oddsel ${!isInt && c.impar ? '' : 'hidden'}>
        <span class="lbl">Número de puertas impar · la última puerta abre por</span>
        <div class="chips">${[['izq', 'Izquierda'], ['der', 'Derecha']].map(([val, lab]) => chip(base + '.ultima', val, it.ultima === val, { act: 'set', cls: 'sm', label: lab })).join('')}</div>
      </div>
      <div class="draw-tools"><span class="lbl" data-armsum>${armarioResumen(it, isInt)}</span>
        <div class="row"><button type="button" class="icon-btn" data-act="full" data-draw="${isInt ? 'armInt' : 'armExt'}" data-i="${i}" aria-label="Dibujar a pantalla completa">${ICON_FULL}</button><button type="button" class="icon-btn" data-act="undo" data-draw="${isInt ? 'armInt' : 'armExt'}" data-i="${i}" aria-label="Deshacer trazo">${ICON_UNDO}</button>
        <button type="button" class="icon-btn" data-act="clear" data-draw="${isInt ? 'armInt' : 'armExt'}" data-i="${i}" aria-label="Borrar dibujo">${ICON_TRASH}</button></div>
      </div>
      <div class="draw-wrap" style="aspect-ratio: 1 / 1.02; --ar: 0.98"><canvas data-draw="${isInt ? 'armInt' : 'armExt'}" data-i="${i}" aria-label="Dibujo del armario"></canvas></div>
      <span class="help" style="font-size:12px;color:var(--muted)">Para una línea recta, mantén el dedo quieto un momento al final del trazo.</span>
      ${isInt ? '' : `<button type="button" class="btn${c.hasDims ? ' red' : ' ghost'}" data-act="aView" data-view="int" data-needdims="1"${c.hasDims ? '' : ' disabled'}>${c.hasDims ? 'Dibujar interior →' : 'Indica ancho y alto para dibujar el interior'}</button>`}
      ${items.length > 1 ? `<button type="button" class="link-btn danger" data-act="aDel">Eliminar este armario</button>` : ''}
    </section>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="card">
        ${A_GROUPS.map((g) => `<div class="q"><span class="q-label">${g.label}${g.multi ? '<span class="hint"> · varias</span>' : ''}</span><div class="chips">${g.opts.map((o) => {
          const x = it.sel[g.id];
          return chip(`${base}.sel.${g.id}`, o, g.multi ? Array.isArray(x) && x.includes(o) : x === o, { multi: g.multi });
        }).join('')}</div>${g.id === 'tirador' ? `<label class="field"><span>Nota sobre el tirador</span><textarea data-bind="${base}.notaTirador" rows="2" placeholder="Ej. tirador negro mate, modelo, medida…">${esc(it.notaTirador || '')}</textarea></label>` : ''}</div>`).join('')}
      </section>
    </div>
  </div>`;
}

function armarioResumen(it, isInt) {
  const c = armarioCalc(it);
  if (isInt) return `${c.modulos} ${c.modulos === 1 ? 'módulo' : 'módulos'} de ${fmt(c.a / c.modulos)} m · alto útil ${fmt(Math.max(0, c.h - c.mal))} m`;
  if (c.corr) return c.hasDims ? `${c.puertas} ${c.puertas === 1 ? 'puerta corredera' : 'puertas correderas'} de ${fmt(c.a / c.puertas)} m` : 'Puertas correderas · máx. 1,00 m';
  if (!c.hasDims) return 'Puertas abatibles · máx. 0,52 m';
  return `${c.puertas} ${c.puertas === 1 ? 'puerta' : 'puertas'} de ${fmt(c.a / c.puertas)} m`;
}

/* ===================== Pestaña: Guardados ===================== */

function estadoVisita(v) {
  if (v.status === 'borrador') return ['Borrador', 'neutral'];
  if (v.drive.state === 'subida') return ['Subida a Drive', 'ok'];
  if (v.drive.state === 'error') return ['Error al subir', 'todo'];
  return ['Pendiente de subir', 'todo'];
}

function viewGuardados() {
  const list = visitas.slice().sort((a, b) => b.updated - a.updated);
  const pend = visitas.filter((x) => x.status === 'finalizada' && x.drive.state !== 'subida').length;
  let h = `<button type="button" class="btn red block" data-act="nueva">${ICON_PLUS} Nueva visita</button>`;
  if (pend && driveConfigurado()) {
    h += `<div class="alert warn"><span style="flex:1">${pend} ${pend === 1 ? 'visita finalizada está pendiente' : 'visitas finalizadas están pendientes'} de subir a Drive.</span></div>`;
  }
  if (!list.length) {
    return h + `<section class="card empty"><h3>Aún no hay visitas</h3><p>Cada visita se guarda aquí con el nombre de la obra.</p></section>`;
  }
  h += list.map((v) => {
    const [txt, cls] = estadoVisita(v);
    const p = progreso(v);
    const actual = v.id === ui.visitId;
    return `<article class="saved">
      <div class="row"><h3>${esc(v.obra.direccion || 'Sin nombre')}</h3><span class="badge ${cls}">${txt}</span></div>
      <div class="meta">${actual ? 'Abierta ahora · ' : ''}Actualizada ${esc(fecha(v.updated))} · ${p.done}/${p.total} respuestas</div>
      <div class="actions">
        <button type="button" class="btn" data-act="abrir" data-id="${v.id}">Abrir</button>
        ${v.status === 'finalizada' && v.drive.state !== 'subida' ? `<button type="button" class="btn red" data-act="subir" data-id="${v.id}">Subir a Drive</button>` : ''}
        ${v.drive.folderId ? `<a class="btn ghost" href="https://drive.google.com/drive/folders/${encodeURIComponent(v.drive.folderId)}" target="_blank" rel="noopener">Ver en Drive</a>` : ''}
        <button type="button" class="btn ghost" data-act="borrar" data-id="${v.id}">Eliminar</button>
      </div>
    </article>`;
  }).join('');
  return h;
}

/* ===================== Pestaña: Finalizar ===================== */

function viewFinalizar(v) {
  const p = progreso(v);
  const dir = folderName(v);
  const nV = v.ventanas.noAplica ? 'No lleva' : `${v.ventanas.items.length} ${v.ventanas.items.length === 1 ? 'ficha' : 'fichas'}`;
  const nA = v.armarios.noAplica ? 'No lleva' : `${v.armarios.items.length} ${v.armarios.items.length === 1 ? 'ficha' : 'fichas'}`;
  const checks = [
    ['Técnico', v.tecnico ? v.tecnico.nombre : 'Sin elegir', !!v.tecnico],
    ['Nombre de la obra', dir ? 'OK' : 'Obligatorio', !!dir],
    ['Toma de datos', p.done >= p.total ? 'Completa' : `Faltan ${p.total - p.done}`, p.done >= p.total],
    ['Ventanas', nV, true],
    ['Armarios', nA, true],
    ['Croquis', String(v.croquis.length), true]
  ];
  const files = archivosPrevistos(v);
  const up = ui.upload && ui.upload.visitId === v.id ? ui.upload : null;
  const stMap = (n) => {
    if (!up) return ['Pendiente', ''];
    const s = up.steps.find((x) => x.name === n);
    if (!s) return ['Pendiente', ''];
    return { ok: ['Subido', 'ok'], run: ['Subiendo…', 'run'], err: ['Error', 'err'] }[s.st] || ['Pendiente', ''];
  };

  let status = '';
  if (up && up.running) status = `<div class="alert info">Subiendo a Drive… no cierres la app.</div>`;
  else if (v.drive.state === 'subida') status = `<div class="alert ok">Subida a Drive el ${esc(fecha(v.drive.uploadedAt))}.</div>`;
  else if (v.drive.state === 'error') status = `<div class="alert warn">No se pudo subir: ${esc(v.drive.error || 'error desconocido')}. Los datos siguen guardados en el dispositivo.</div>`;
  else if (v.status === 'finalizada') status = `<div class="alert warn">Finalizada y guardada en el dispositivo. Pendiente de subir a Drive.</div>`;

  let cfgWarn = '';
  if (!driveConfigurado()) cfgWarn = `<div class="alert warn">Drive aún no está configurado en esta instalación (ver LEEME). La visita se guardará en el dispositivo y podrás subirla después.</div>`;
  else if (!navigator.onLine) cfgWarn = `<div class="alert warn">Sin conexión. Se guardará en el dispositivo; súbela desde Guardados cuando vuelva la cobertura.</div>`;

  const done = v.drive.state === 'subida';
  return `<div class="fin-grid">
  <section class="card">
    <h2 class="serif" style="margin:0;font-size:23px;font-weight:400">Revisión</h2>
    ${checks.map(([l, info, ok]) => `<div class="check"><span class="dot ${ok ? 'ok' : 'todo'}">${ok ? '✓' : '!'}</span><span class="lbl2">${l}</span><span class="info${ok ? '' : ' todo'}">${esc(info)}</span></div>`).join('')}
    ${p.done < p.total ? `<button type="button" class="link-btn" data-act="tab" data-tab="datos">Completar la toma de datos →</button>` : ''}
  </section>
  <section class="card">
    <h2 class="serif" style="margin:0;font-size:23px;font-weight:400">Carpeta en Drive</h2>
    <span class="help" style="font-size:13px;color:var(--muted)">${esc(CFG.DRIVE_PARENT_NAME || 'Carpeta de presupuestos')} ›</span>
    <div class="folder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>${esc(dir || 'Falta el nombre de la obra')}</div>
    <div class="files">${files.map((f) => { const [t, cls] = stMap(f.name); return `<div class="f"><span>${esc(f.name)}</span><span class="st ${cls}">${t}</span></div>`; }).join('')}</div>
  </section>
  </div>
  ${revitCardHTML(v)}
  ${cfgWarn}${status}
  ${done
    ? `<div class="grid2">${v.drive.folderId ? `<a class="btn ghost" href="https://drive.google.com/drive/folders/${encodeURIComponent(v.drive.folderId)}" target="_blank" rel="noopener">Abrir carpeta</a>` : '<span></span>'}<button type="button" class="btn" data-act="nueva">Nueva visita</button></div>
       <button type="button" class="link-btn" data-act="subir" data-id="${v.id}">Volver a subir (sustituye los archivos)</button>`
    : `<button type="button" class="btn red block" data-act="finalizar"${!dir || (up && up.running) ? ' disabled' : ''}>Finalizar y subir a Drive</button>`}
  `;
}

/* ===================== Eventos ===================== */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  const fn = ACTIONS[act];
  if (fn) fn(el, e);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset || !el.dataset.bind) return;
  const v = cur(); if (!v) return;
  let val = el.value;
  if (el.dataset.case === 'upper') {
    const up = val.toLocaleUpperCase('es-ES');
    if (up !== val) { const pos = el.selectionStart; el.value = up; try { el.setSelectionRange(pos, pos); } catch (err) { /* sin cursor */ } }
    val = up;
  }
  if (el.getAttribute('inputmode') === 'decimal') {
    val = val.replace(/[^0-9.,]/g, '');
    if (val !== el.value) el.value = val;
  }
  setPath(v, el.dataset.bind, val);
  touch();
  const after = el.dataset.after;
  if (after === 'draw') { redrawAll(); updateArmarioUI(); }
  if (after === 'tabs') updateTabLabels();
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.tagName === 'SELECT' && el.dataset.bind) {
    const v = cur(); if (!v) return;
    setPath(v, el.dataset.bind, el.value); touch();
    if (el.dataset.rerender === '1') keepScroll(render);
  }
});

function updateTabLabels() {
  const v = cur(); if (!v) return;
  if (ui.tab === 'ventanas') $$('[data-act="vSel"]').forEach((b) => { const k = +b.dataset.i; const w = v.ventanas.items[k]; b.textContent = 'V' + (k + 1) + (w.ubic ? ' · ' + w.ubic : ''); });
  if (ui.tab === 'armarios') $$('[data-act="aSel"]').forEach((b) => { const k = +b.dataset.i; const w = v.armarios.items[k]; b.textContent = 'A' + (k + 1) + (w.ubic ? ' · ' + w.ubic : ''); });
}

function updateArmarioUI() {
  const v = cur();
  if (!v || ui.tab !== 'armarios' || v.armarios.noAplica) return;
  const it = v.armarios.items[ui.aIdx];
  const c = armarioCalc(it);
  const isInt = ui.aView === 'int';
  const odd = $('[data-oddsel]'); if (odd) odd.hidden = !(c.impar && !isInt);
  const sum = $('[data-armsum]'); if (sum) sum.textContent = armarioResumen(it, isInt);
  $$('[data-needdims]').forEach((b) => {
    b.disabled = !c.hasDims;
    if (b.classList.contains('btn')) {
      b.classList.toggle('red', c.hasDims); b.classList.toggle('ghost', !c.hasDims);
      b.textContent = c.hasDims ? 'Dibujar interior →' : 'Indica ancho y alto para dibujar el interior';
    }
  });
}

const ACTIONS = {
  home: () => showHome(),
  secNota: (el) => { ui.secOpen[el.dataset.sec] = true; keepScroll(render); const t = $(`[data-bind="secNotes.${el.dataset.sec}"]`); if (t) t.focus(); },
  cajon: () => { const v = cur(); const it = v.ventanas.items[ui.vIdx]; it.cajon = !it.cajon; touch(); keepScroll(render); },
  revit: () => { const v = cur(); if (v) enviarRevit(v, false); },
  revitDescargar: () => { const v = cur(); if (v) enviarRevit(v, true); },
  tecToggle: () => { ui.tecOpen = !ui.tecOpen; keepScroll(render); },
  tecPick: (el) => {
    const v = cur(); const t = TECNICOS[+el.dataset.k];
    v.tecnico = { ...t }; ui.tecOpen = false;
    try { localStorage.setItem(LS_TECNICO, t.nombre); } catch (e) { /* sin almacenamiento */ }
    touch(); keepScroll(render);
  },
  full: (el) => { ui.full = { draw: el.dataset.draw, i: +el.dataset.i }; keepScroll(render); },
  fullClose: () => { ui.full = null; keepScroll(render); },
  tab: (el) => {
    if (!cur() && el.dataset.tab !== 'guardados') { toast('Abre una visita guardada o crea una nueva.'); return; }
    ui.full = null; ui.tab = el.dataset.tab; render(); $('#main').scrollTop = 0;
  },
  nueva: () => crearVisita(),
  abrir: (el) => abrirVisita(el.dataset.id, 'datos'),
  pick: (el) => {
    const v = cur(); const path = el.dataset.path, val = el.dataset.val;
    if (el.dataset.multi) {
      let arr = Array.isArray(getPath(v, path)) ? getPath(v, path).slice() : [];
      if (arr.includes(val)) arr = arr.filter((x) => x !== val);
      else if (val === 'Ninguno') arr = ['Ninguno'];
      else { arr = arr.filter((x) => x !== 'Ninguno'); arr.push(val); }
      setPath(v, path, arr);
    } else {
      setPath(v, path, getPath(v, path) === val ? null : val);
    }
    touch(); keepScroll(render);
  },
  set: (el) => { const v = cur(); setPath(v, el.dataset.path, el.dataset.val); touch(); keepScroll(render); },
  banos: (el) => {
    const v = cur(); const d = +el.dataset.d;
    if (d > 0 && v.banos.length < 10) v.banos.push({ wc: null, lav: null, duc: null });
    if (d < 0 && v.banos.length > 1) quitarBano(v, v.banos.length - 1);
    touch(); keepScroll(render);
  },
  delBano: (el) => { const v = cur(); quitarBano(v, +el.dataset.i); touch(); keepScroll(render); },
  techoTodos: () => { const v = cur(); v.techoBanos.todos = !v.techoBanos.todos; touch(); keepScroll(render); },
  techoBano: (el) => {
    const v = cur(); const k = +el.dataset.i; const s = v.techoBanos.sel;
    v.techoBanos.sel = s.includes(k) ? s.filter((x) => x !== k) : s.concat([k]);
    touch(); keepScroll(render);
  },
  addCroquis: () => { const v = cur(); v.croquis.push({ id: uid(), nombre: '', strokes: [], items: [], escala: '0.5', altura: '2,60' }); touch(); keepScroll(render); },
  croFit: (el) => { const c = cur().croquis[+el.dataset.i]; if (c && ui.croView) delete ui.croView[c.id]; redrawAll(); },
  croTool: (el) => { ui.croTool = el.dataset.tool; if (ui.croTool !== 'mover' && ui.croTool !== 'mocheta') ui.croSel = null; keepScroll(render); },
  mochScale: (el) => {
    const m = selMocheta(); if (!m) return;
    const d = mochDims(m), f = parseFloat(el.dataset.f);
    m.w = d.w; m.h = d.h; delete m.s;
    m[el.dataset.dim] = clampM(m[el.dataset.dim] * f); touch(); redrawAll();
  },
  mochDel: () => {
    const v = cur(); const sel = ui.croSel; if (!sel) return;
    v.croquis[sel.i].items.splice(sel.k, 1); ui.croSel = null; touch(); keepScroll(render);
  },
  delCroquis: (el) => {
    const v = cur(); const k = +el.dataset.i;
    const c = v.croquis[k];
    if ((c.strokes.length || (c.items || []).length) && !confirm('¿Eliminar este croquis?')) return;
    v.croquis.splice(k, 1); ui.croSel = null; touch(); keepScroll(render);
  },
  noAplica: () => { const v = cur(); v[ui.tab].noAplica = !v[ui.tab].noAplica; touch(); render(); },
  vSel: (el) => { ui.vIdx = +el.dataset.i; render(); },
  vAdd: () => { const v = cur(); v.ventanas.items.push(nuevaVentana()); ui.vIdx = v.ventanas.items.length - 1; touch(); render(); },
  vDel: () => {
    const v = cur(); if (!confirm('¿Eliminar la ventana V' + (ui.vIdx + 1) + '?')) return;
    v.ventanas.items.splice(ui.vIdx, 1); ui.vIdx = Math.max(0, ui.vIdx - 1); touch(); render();
  },
  aSel: (el) => { ui.aIdx = +el.dataset.i; ui.aView = 'ext'; render(); },
  aAdd: () => { const v = cur(); v.armarios.items.push(nuevoArmario()); ui.aIdx = v.armarios.items.length - 1; ui.aView = 'ext'; touch(); render(); },
  aDel: () => {
    const v = cur(); if (!confirm('¿Eliminar el armario A' + (ui.aIdx + 1) + '?')) return;
    v.armarios.items.splice(ui.aIdx, 1); ui.aIdx = Math.max(0, ui.aIdx - 1); ui.aView = 'ext'; touch(); render();
  },
  aView: (el) => { ui.aView = el.dataset.view; keepScroll(render); },
  undo: (el) => {
    if (el.dataset.draw === 'croquis') {
      const c = cur().croquis[+el.dataset.i];
      if (c.items && c.items.length) c.items.pop(); else if (c.strokes.length) c.strokes.pop(); else return;
      if (ui.croSel && ui.croSel.i === +el.dataset.i) { ui.croSel = null; touch(); keepScroll(render); return; }
      touch(); redrawAll(); return;
    }
    const s = strokesFor(el.dataset.draw, +el.dataset.i); if (s && s.length) { s.pop(); touch(); redrawAll(); }
  },
  clear: (el) => {
    const s = strokesFor(el.dataset.draw, +el.dataset.i);
    if (s && s.length && confirm('¿Borrar todo el dibujo?')) { s.length = 0; touch(); redrawAll(); }
  },
  borrar: (el) => {
    const v = visitas.find((x) => x.id === el.dataset.id); if (!v) return;
    const nombre = v.obra.direccion || 'Sin nombre';
    const aviso = v.drive.state === 'subida' ? '' : '\nNo está subida a Drive: se perderá.';
    if (!confirm(`¿Eliminar la visita "${nombre}" de este dispositivo?${aviso}`)) return;
    visitas = visitas.filter((x) => x.id !== v.id);
    if (ui.visitId === v.id) ui.visitId = null;
    persist(); render();
  },
  finalizar: () => finalizar(),
  subir: (el) => {
    const v = visitas.find((x) => x.id === el.dataset.id); if (!v) return;
    if (ui.visitId !== v.id) { ui.visitId = v.id; persist(); }
    ui.tab = 'finalizar'; render();
    subirVisita(v);
  }
};

function quitarBano(v, k) {
  v.banos.splice(k, 1);
  v.techoBanos.sel = v.techoBanos.sel.filter((x) => x !== k).map((x) => (x > k ? x - 1 : x));
}
function keepScroll(fn) { const m = $('#main'); const y = m.scrollTop; fn(); m.scrollTop = y; }

/* ===================== Dibujo ===================== */

const RED = '#C20012', INK = '#0D0D0D', GREY = '#5C5C5C', STROKE = '#DC2626';

function strokesFor(kind, i) {
  const v = cur(); if (!v) return null;
  if (kind === 'vent') return v.ventanas.items[i] && v.ventanas.items[i].strokes;
  if (kind === 'armExt') return v.armarios.items[i] && v.armarios.items[i].strokes;
  if (kind === 'armInt') return v.armarios.items[i] && v.armarios.items[i].strokesInt;
  if (kind === 'croquis') return v.croquis[i] && v.croquis[i].strokes;
  return null;
}

// Rectángulo del marco según las medidas. Si el ancho supera 4 m y la
// pieza queda muy alargada, se limita la proporción para poder dibujar.
function frameGeo(W, H, ancho, alto, s, bottom = 26) {
  const a = num(ancho), h = num(alto);
  let r = a > 0 && h > 0 ? a / h : 1.1;
  let adjusted = false;
  if (a > 4 && r > 2) { r = 2; adjusted = true; }
  r = Math.max(0.3, Math.min(3, r));
  const ml = 46 * s, mt = 46 * s, mr = 16 * s, mb = bottom * s;
  const mw = W - ml - mr, mh = H - mt - mb;
  let fw = mw, fh = mw / r;
  if (fh > mh) { fh = mh; fw = mh * r; }
  return { x: ml + (mw - fw) / 2, y: mt + (mh - fh) / 2, w: fw, h: fh, adjusted };
}

function drawGrid(ctx, W, H, s) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E4E0D8'; ctx.lineWidth = 1;
  const step = 16 * s;
  ctx.beginPath();
  for (let x = step; x < W; x += step) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
  for (let y = step; y < H; y += step) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
  ctx.stroke();
}

function cota(ctx, x1, y1, x2, y2, label, s, vertical) {
  ctx.save();
  ctx.strokeStyle = RED; ctx.fillStyle = RED; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const t = 5 * s;
  ctx.beginPath();
  if (vertical) { ctx.moveTo(x1 - t, y1); ctx.lineTo(x1 + t, y1); ctx.moveTo(x2 - t, y2); ctx.lineTo(x2 + t, y2); }
  else { ctx.moveTo(x1, y1 - t); ctx.lineTo(x1, y1 + t); ctx.moveTo(x2, y2 - t); ctx.lineTo(x2, y2 + t); }
  ctx.stroke();
  ctx.font = `700 ${13 * s}px 'Space Grotesk', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  ctx.translate(cx, cy);
  if (vertical) ctx.rotate(-Math.PI / 2);
  const w = ctx.measureText(label).width + 10 * s;
  ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, -9 * s, w, 18 * s);
  ctx.fillStyle = RED; ctx.fillText(label, 0, 1);
  ctx.restore();
}

function dashed(ctx, pts, s) {
  ctx.save();
  ctx.strokeStyle = GREY; ctx.lineWidth = 1.4 * s; ctx.setLineDash([7 * s, 5 * s]);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
  ctx.stroke(); ctx.restore();
}
// Hoja abatible: el vértice del triángulo y el tirador marcan el lado por
// el que abre la hoja; la bisagra queda en el lado contrario.
function hoja(ctx, x0, x1, y0, y1, abreIzq, s) {
  const apex = abreIzq ? x0 : x1, far = abreIzq ? x1 : x0, ym = (y0 + y1) / 2;
  dashed(ctx, [[far, y0], [apex, ym], [far, y1]], s);
  const hx = apex + (abreIzq ? 9 : -9) * s, hh = Math.min(26 * s, (y1 - y0) * 0.18);
  ctx.fillStyle = INK; ctx.fillRect(hx - 2 * s, ym - hh / 2, 4 * s, hh);
}
function vbar(ctx, x, y0, y1, s, color = INK, w = 5) { ctx.fillStyle = color; ctx.fillRect(x - (w * s) / 2, y0, w * s, y1 - y0); }
function label(ctx, txt, x, y, s, color = INK, size = 12, font = "'JetBrains Mono', monospace", bg = null) {
  ctx.save();
  ctx.font = `500 ${size * s}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (bg) { const w = ctx.measureText(txt).width + 8 * s; ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - 8 * s, w, 16 * s); }
  ctx.fillStyle = color; ctx.fillText(txt, x, y); ctx.restore();
}

function drawFrame(ctx, g, s) {
  ctx.fillStyle = 'rgba(13,13,13,0.03)'; ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = INK; ctx.lineWidth = 6 * s; ctx.strokeRect(g.x + 3 * s, g.y + 3 * s, g.w - 6 * s, g.h - 6 * s);
}
function drawCotas(ctx, g, it, s) {
  cota(ctx, g.x, g.y - 22 * s, g.x + g.w, g.y - 22 * s, it.ancho ? it.ancho + ' m' : 'ancho', s, false);
  cota(ctx, g.x - 22 * s, g.y, g.x - 22 * s, g.y + g.h, it.alto ? it.alto + ' m' : 'alto', s, true);
}
function drawAdjustNote(ctx, g, W, H, s) {
  if (g.adjusted) label(ctx, 'MÁS DE 4 M · PROPORCIÓN AJUSTADA', W / 2, H - 10 * s, s, '#9A0010', 10);
}

function drawVentana(ctx, W, H, it, s) {
  drawGrid(ctx, W, H, s);
  const g = frameGeo(W, H, it.ancho, it.alto, s);
  drawCotas(ctx, g, it, s);
  drawFrame(ctx, g, s);
  const x0 = g.x + 6 * s, x1 = g.x + g.w - 6 * s, y1 = g.y + g.h - 6 * s, iw = x1 - x0;
  let y0 = g.y + 6 * s;
  if (it.cajon) {
    // Cajón de persiana en la parte superior del hueco
    const ch = Math.max(18 * s, (y1 - y0) * 0.17);
    ctx.save();
    ctx.fillStyle = '#EEEAE3'; ctx.fillRect(x0, y0, iw, ch);
    ctx.strokeStyle = 'rgba(13,13,13,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(x0, y0, iw, ch); ctx.clip();
    ctx.beginPath();
    for (let x = x0 - ch; x < x1; x += 8 * s) { ctx.moveTo(x, y0 + ch); ctx.lineTo(x + ch, y0); }
    ctx.stroke(); ctx.restore();
    ctx.fillStyle = INK; ctx.fillRect(x0, y0 + ch - 2 * s, iw, 4 * s);
    label(ctx, 'CAJÓN PERSIANA', (x0 + x1) / 2, y0 + ch / 2, s, INK, 10, "'JetBrains Mono', monospace", 'rgba(255,255,255,.85)');
    y0 += ch;
  }
  switch (it.tpl) {
    case 'ab1': hoja(ctx, x0, x1, y0, y1, false, s); break;
    case 'ab2': { const xm = x0 + iw / 2; vbar(ctx, xm, y0, y1, s); hoja(ctx, x0, xm, y0, y1, false, s); hoja(ctx, xm, x1, y0, y1, true, s); break; }
    case 'fijo': { const xm = x0 + iw * 0.4; vbar(ctx, xm, y0, y1, s); label(ctx, 'FIJO', (x0 + xm) / 2, (y0 + y1) / 2, s, INK, 12); hoja(ctx, xm, x1, y0, y1, true, s); break; }
    case 'corr': {
      const xa = x0 + iw * 0.54, xb = x0 + iw * 0.46;
      vbar(ctx, xa, y0, y1, s); vbar(ctx, xb, y0 + (y1 - y0) * 0.06, y1 - (y1 - y0) * 0.06, s, GREY);
      label(ctx, '→', x0 + iw * 0.24, (y0 + y1) / 2, s, INK, 20, 'sans-serif'); label(ctx, '←', x0 + iw * 0.76, (y0 + y1) / 2, s, INK, 20, 'sans-serif');
      break;
    }
    case 'esp': label(ctx, 'MARCO · DIBUJA LA FORMA', (x0 + x1) / 2, (y0 + y1) / 2, s, '#6B6B6B', 10); break;
  }
  drawAdjustNote(ctx, g, W, H, s);
  return g;
}

function drawArmario(ctx, W, H, it, view, s) {
  drawGrid(ctx, W, H, s);
  const c = armarioCalc(it);
  const g = frameGeo(W, H, it.ancho, it.alto, s, 50);
  drawCotas(ctx, g, it, s);
  drawFrame(ctx, g, s);
  const x0 = g.x + 6 * s, x1 = g.x + g.w - 6 * s, y0 = g.y + 6 * s, y1 = g.y + g.h - 6 * s, iw = x1 - x0, ih = y1 - y0;

  if (view === 'ext') {
    // Exterior: sin maletero, puertas a toda la altura
    if (c.corr) {
      // Correderas de máx. 1 m: hojas alternas en carril delantero y trasero
      const n = c.puertas;
      for (let k = 1; k < n; k++) vbar(ctx, x0 + (iw * k) / n, y0, y1, s, INK, 4);
      for (let k = 0; k < n; k++) {
        const xa = x0 + (iw * k) / n, xb = x0 + (iw * (k + 1)) / n, xm = (xa + xb) / 2;
        if (k % 2 === 1) { ctx.fillStyle = 'rgba(13,13,13,0.06)'; ctx.fillRect(xa + 2 * s, y0, xb - xa - 4 * s, ih); }
        if (n === 1) label(ctx, '↔', xm, y0 + ih / 2, s, INK, 20, 'sans-serif');
        else label(ctx, k === 0 ? '→' : k === n - 1 ? '←' : '↔', xm, y0 + ih / 2, s, INK, 20, 'sans-serif');
      }
    } else {
      const n = c.puertas;
      for (let k = 1; k < n; k++) vbar(ctx, x0 + (iw * k) / n, y0, y1, s, INK, 4);
      for (let k = 0; k < n; k++) {
        const xa = x0 + (iw * k) / n, xb = x0 + (iw * (k + 1)) / n;
        // Parejas: abren desde el centro de cada pareja (la primera abre por
        // su lado derecho y la segunda por su lado izquierdo). Si el número
        // es impar, la última abre hacia el lado elegido por el usuario.
        let abreIzq;
        if (c.impar && k === n - 1) abreIzq = it.ultima !== 'der';
        else abreIzq = k % 2 === 1;
        hoja(ctx, xa, xb, y0, y1, abreIzq, s);
      }
    }
  } else {
    // Interior: maletero arriba y módulos de máx. 1,04 m
    let mp = c.hasDims ? c.mal / c.h : 0.15;
    mp = Math.max(0.06, Math.min(0.4, mp));
    const ym = y0 + ih * mp;
    ctx.fillStyle = 'rgba(13,13,13,0.05)'; ctx.fillRect(x0, y0, iw, ym - y0);
    ctx.fillStyle = INK; ctx.fillRect(x0, ym - 2 * s, iw, 4 * s);
    const m = c.modulos;
    for (let k = 1; k < m; k++) vbar(ctx, x0 + (iw * k) / m, ym, y1, s, INK, 4);
    // Medida de cada módulo, como cota por debajo del armario
    if (c.hasDims) {
      const yc = g.y + g.h + 22 * s;
      for (let k = 0; k < m; k++) {
        const xa = g.x + (g.w * k) / m, xb = g.x + (g.w * (k + 1)) / m;
        cota(ctx, xa + (k ? 2 * s : 0), yc, xb - (k < m - 1 ? 2 * s : 0), yc, fmt(c.a / m) + ' m', s, false);
      }
    }
  }
  drawAdjustNote(ctx, g, W, H, s);
  return g;
}

function drawStrokes(ctx, strokes, g, s) {
  ctx.save();
  ctx.strokeStyle = STROKE; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokes.forEach((st) => {
    if (!st.length) return;
    ctx.beginPath();
    ctx.moveTo(g.x + st[0][0] * g.w, g.y + st[0][1] * g.h);
    if (st.length === 1) ctx.lineTo(g.x + st[0][0] * g.w + 0.1, g.y + st[0][1] * g.h);
    for (let k = 1; k < st.length; k++) ctx.lineTo(g.x + st[k][0] * g.w, g.y + st[k][1] * g.h);
    ctx.stroke();
  });
  ctx.restore();
}

// Pinta una pieza completa en un contexto; devuelve la referencia de los trazos.
function paint(ctx, W, H, kind, i, s) {
  const v = cur();
  let g;
  if (kind === 'vent') g = drawVentana(ctx, W, H, v.ventanas.items[i], s);
  else if (kind === 'armExt') g = drawArmario(ctx, W, H, v.armarios.items[i], 'ext', s);
  else if (kind === 'armInt') g = drawArmario(ctx, W, H, v.armarios.items[i], 'int', s);
  else { drawGrid(ctx, W, H, s); g = { x: 0, y: 0, w: W, h: H }; }
  drawStrokes(ctx, strokesFor(kind, i) || [], g, s);
  return g;
}

function updateMochRows() {
  $$('[data-mochrow]').forEach((r) => { r.hidden = !(ui.croSel && ui.croSel.i === +r.dataset.mochrow); });
}
const clampM = (n) => Math.max(0.01, Math.min(0.6, n));
// Ancho y alto de la mocheta, en fracción del ancho del plano
function mochDims(m) { return { w: m.w != null ? m.w : m.s, h: m.h != null ? m.h : m.s }; }

function selMocheta() {
  const v = cur(); const sel = ui.croSel; if (!v || !sel) return null;
  const c = v.croquis[sel.i]; const m = c && c.items && c.items[sel.k];
  return m && m.t === 'mocheta' ? m : null;
}

const CRO_COLS = 32; // columnas de la cuadrícula del plano
function drawEscala(ctx, W, H, c) {
  const e = escalaDe(c), pxM = W / (CRO_COLS * e);
  const m = e >= 0.5 ? (e >= 1 ? 5 : 2) : 1; // longitud de la barra en metros
  const len = pxM * m, x = W * 0.03, y = H - W * 0.03, fs = Math.max(10, W * 0.022);
  ctx.save();
  ctx.strokeStyle = RED; ctx.lineWidth = Math.max(2, W * 0.003);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.moveTo(x + len, y - 5); ctx.lineTo(x + len, y + 5); ctx.stroke();
  ctx.fillStyle = RED; ctx.font = `700 ${fs}px 'Space Grotesk', sans-serif`; ctx.textBaseline = 'bottom'; ctx.textAlign = 'left';
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.strokeText(m + ' m', x + len + 6, y + fs * 0.45);
  ctx.fillText(m + ' m', x + len + 6, y + fs * 0.45);
  ctx.restore();
}

function drawCroquis(ctx, W, H, c, idx, temp, exporting) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const step = W / CRO_COLS;
  ctx.strokeStyle = '#E4E0D8'; ctx.lineWidth = Math.max(1, W / 900);
  ctx.beginPath();
  for (let x = step; x < W - 0.5; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = step; y < H - 0.5; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  // trazos libres antiguos
  drawStrokes(ctx, c.strokes || [], { x: 0, y: 0, w: W, h: H }, W / 360);
  const items = (c.items || []).concat(temp ? [temp] : []);
  // primero muros y tabiques, encima el resto
  const order = { muro: 0, tabique: 1, armario: 2, ventana: 3, puerta: 4, mocheta: 5, cota: 6 };
  items.map((it, k) => ({ it, k })).sort((a, b) => order[a.it.t] - order[b.it.t]).forEach(({ it, k }) => {
    if (it.t === 'mocheta') {
      const d = mochDims(it), mw = d.w * W, mh = d.h * W, x = it.c[0] * W - mw / 2, y = it.c[1] * H - mh / 2;
      ctx.fillStyle = '#fff'; ctx.fillRect(x, y, mw, mh);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2, W * 0.0024);
      ctx.strokeRect(x, y, mw, mh);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + mw, y + mh); ctx.moveTo(x + mw, y); ctx.lineTo(x, y + mh); ctx.stroke();
      const selected = ui.croSel && ui.croSel.i === idx && ui.croSel.k === k && !exporting;
      if (selected) {
        ctx.save(); ctx.strokeStyle = RED; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 5, y - 5, mw + 10, mh + 10);
        ctx.setLineDash([]); ctx.fillStyle = RED; ctx.fillRect(x + mw - 2, y + mh - 2, 14, 14);
        ctx.restore();
      }
      return;
    }
    if (it.t === 'cota') { drawCota(ctx, W, H, it, exporting); return; }
    const t = croTool(it.t); if (!t) return;
    const pts = it.pts || (it.a ? [it.a, it.b] : []);
    if (!pts.length) return;
    ctx.strokeStyle = t.color; ctx.lineWidth = croWidth(t, W);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
    if (pts.length === 1) ctx.lineTo(pts[0][0] * W + 0.1, pts[0][1] * H);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] * W, pts[k][1] * H);
    ctx.stroke();
  });

  drawEscala(ctx, W, H, c);
}

// Cota: línea roja fina con trazos oblicuos en los extremos y la medida escrita encima
function cotaFont(W) { return Math.max(8.5, W * 0.0135); }
function drawCota(ctx, W, H, it, exporting) {
  const pts = it.pts || []; if (pts.length < 2) return;
  const a = pts[0], b = pts[pts.length - 1];
  const ax = a[0] * W, ay = a[1] * H, bx = b[0] * W, by = b[1] * H;
  const len = Math.hypot(bx - ax, by - ay); if (len < 1) return;
  const ux = (bx - ax) / len, uy = (by - ay) / len, tk = Math.max(5, W * 0.009);
  const tx = (ux - uy) * tk / Math.SQRT2, ty = (ux + uy) * tk / Math.SQRT2;
  ctx.save();
  ctx.strokeStyle = RED; ctx.lineWidth = Math.max(1, W * 0.0018); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  ctx.moveTo(ax - tx, ay - ty); ctx.lineTo(ax + tx, ay + ty);
  ctx.moveTo(bx - tx, by - ty); ctx.lineTo(bx + tx, by + ty);
  ctx.stroke();
  const txt = it.val ? it.val : (exporting ? '' : '¿?');
  if (txt) {
    let ang = Math.atan2(by - ay, bx - ax);
    if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
    const fs = cotaFont(W);
    ctx.translate((ax + bx) / 2, (ay + by) / 2); ctx.rotate(ang);
    ctx.font = `600 ${fs}px 'Space Grotesk', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.globalAlpha = it.val ? 1 : 0.55;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, fs * 0.28); ctx.strokeStyle = '#fff';
    ctx.strokeText(txt, 0, -Math.max(3, fs * 0.2)); ctx.fillStyle = RED; ctx.fillText(txt, 0, -Math.max(3, fs * 0.2));
  }
  ctx.restore();
}

// Leyenda en una franja bajo el plano (solo en el PNG exportado)
function drawLegend(ctx, W, y0, band) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, y0, W, band);
  ctx.fillStyle = '#E4E0D8'; ctx.fillRect(0, y0, W, 2);
  const tools = CRO_TOOLS.filter((t) => t.id !== 'mover' && t.id !== 'borrar');
  const colW = W / 3, rowH = band / Math.ceil(tools.length / 3);
  ctx.font = `500 ${Math.round(W * 0.017)}px 'Space Grotesk', sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  tools.forEach((t, k) => {
    const x = (k % 3) * colW + W * 0.04, y = y0 + rowH * (Math.floor(k / 3) + 0.5);
    if (t.id === 'mocheta') {
      const sz = rowH * 0.42; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.strokeRect(x + W * 0.012, y - sz / 2, sz, sz);
      ctx.beginPath(); ctx.moveTo(x + W * 0.012, y - sz / 2); ctx.lineTo(x + W * 0.012 + sz, y + sz / 2); ctx.moveTo(x + W * 0.012 + sz, y - sz / 2); ctx.lineTo(x + W * 0.012, y + sz / 2); ctx.stroke();
    } else if (t.id === 'cota') {
      drawCota(ctx, W, 1, { pts: [[x / W, y], [(x + W * 0.06) / W, y]] }, true);
    } else {
      ctx.strokeStyle = t.color; ctx.lineWidth = croWidth(t, W); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + W * 0.06, y); ctx.stroke();
    }
    ctx.fillStyle = INK; ctx.fillText(t.label, x + W * 0.08, y);
  });
}

function setupCroquis(cv) {
  const i = +cv.dataset.i;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, temp = null, drag = null, erasing = false;
  // Mantener el dedo quieto al final del trazo lo convierte en línea recta
  const HOLD_MS = 450, HOLD_TOL = 5;
  let holdT = null, holdAnchor = null;
  const armHold = (p) => {
    clearTimeout(holdT); holdAnchor = p;
    holdT = setTimeout(() => {
      if (!temp || temp.straight || temp.pts.length < 2) return;
      const a = temp.pts[0], b = temp.pts[temp.pts.length - 1];
      if (Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) < 12) return;
      temp.pts = [a, b]; temp.straight = true;
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* sin vibración */ } }
      redraw();
    }, HOLD_MS);
  };
  const c = () => cur().croquis[i];
  // Vista (zoom y desplazamiento) de cada plano; no se guarda en la visita
  const view = () => {
    ui.croView = ui.croView || {}; const id = c().id || 'c' + i;
    return ui.croView[id] || (ui.croView[id] = { z: 1, x: 0, y: 0 });
  };
  const clampView = (vw) => {
    vw.z = Math.max(1, Math.min(6, vw.z));
    vw.x = Math.min(0, Math.max(W - W * vw.z, vw.x)); vw.y = Math.min(0, Math.max(H - H * vw.z, vw.y));
  };
  const zoomAt = (sx, sy, z) => { // sx, sy en px de pantalla relativos al lienzo
    const vw = view(), cx = (sx - vw.x) / vw.z, cy = (sy - vw.y) / vw.z;
    vw.z = Math.max(1, Math.min(6, z)); vw.x = sx - cx * vw.z; vw.y = sy - cy * vw.z; clampView(vw);
  };
  const redraw = () => {
    const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height; if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const vw = view(); clampView(vw);
    ctx.setTransform(dpr * vw.z, 0, 0, dpr * vw.z, dpr * vw.x, dpr * vw.y);
    if (!c().items) c().items = [];
    drawCroquis(ctx, W, H, c(), i, temp, false);
  };
  cv._redraw = redraw; redraw();
  const raw = (e) => {
    const r = cv.getBoundingClientRect();
    if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) redraw();
    const vw = view();
    return [((e.clientX - r.left - vw.x) / vw.z) / W, ((e.clientY - r.top - vw.y) / vw.z) / H];
  };
  observeSize(cv, redraw);
  const snap = (p) => {
    const gx = 1 / (CRO_COLS * 2), gy = (W / H) / (CRO_COLS * 2);
    return [Math.round(p[0] / gx) * gx, Math.round(p[1] / gy) * gy].map((n) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000);
  };
  const round4 = (p) => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000];
  // Distancia (px) de un punto a una polilínea en coordenadas normalizadas
  const distPoly = (p, pts) => {
    const px = p[0] * W, py = p[1] * H; let best = Infinity;
    for (let k = 0; k < pts.length; k++) {
      const ax = pts[k][0] * W, ay = pts[k][1] * H;
      const b = pts[k + 1] || pts[k], bx = b[0] * W, by = b[1] * H;
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const tt = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      best = Math.min(best, Math.hypot(px - (ax + tt * dx), py - (ay + tt * dy)));
    }
    return best;
  };
  // Borra los trazos y mochetas que toca el dedo
  const borrarEn = (p) => {
    const cc = c(); const tol = 12;
    const before = cc.items.length + cc.strokes.length;
    cc.items = cc.items.filter((it) => {
      if (it.t === 'mocheta') {
        const d = mochDims(it), hw = (d.w * W) / 2 + 6, hh = (d.h * W) / 2 + 6;
        return !(Math.abs(p[0] * W - it.c[0] * W) <= hw && Math.abs(p[1] * H - it.c[1] * H) <= hh);
      }
      const t = croTool(it.t), pts = it.pts || (it.a ? [it.a, it.b] : []);
      return distPoly(p, pts) > tol + (t ? croWidth(t, W) / 2 : 0);
    });
    cc.strokes = cc.strokes.filter((st) => distPoly(p, st) > tol);
    if (cc.items.length + cc.strokes.length !== before) {
      if (ui.croSel && ui.croSel.i === i) { ui.croSel = null; updateMochRows(); }
      touch(); redraw();
    }
  };
  const hit = (p) => {
    const items = c().items;
    for (let k = items.length - 1; k >= 0; k--) {
      const m = items[k]; if (m.t !== 'mocheta') continue;
      const d = mochDims(m), hw = (d.w * W) / 2, hh = (d.h * W) / 2;
      const px = p[0] * W, py = p[1] * H, cx = m.c[0] * W, cy = m.c[1] * H;
      const nearCorner = Math.abs(px - (cx + hw)) < 16 && Math.abs(py - (cy + hh)) < 16;
      if (nearCorner && px - cx > hw * 0.5 && py - cy > hh * 0.5) return { k, mode: 'scale' };
      if (Math.abs(px - cx) <= hw + 6 && Math.abs(py - cy) <= hh + 6) return { k, mode: 'move' };
    }
    return null;
  };
  let activeId = null;
  // Dedos apoyados: con uno se dibuja; con dos se mueve el plano y se hace zoom
  const fingers = new Map();
  let gesture = null, bloqueo = false, eraseSnap = null, placed = -1, pan = null;
  const startGesture = () => {
    // cancela lo que hubiera empezado el primer dedo
    clearTimeout(holdT); temp = null;
    if (erasing && eraseSnap) { c().items = eraseSnap.items; c().strokes = eraseSnap.strokes; }
    erasing = false; eraseSnap = null;
    if (drag) { c().items[drag.k] = drag.orig; drag = null; }
    if (placed >= 0) { c().items.splice(placed, 1); placed = -1; if (ui.croSel && ui.croSel.i === i) { ui.croSel = null; updateMochRows(); } }
    pan = null; activeId = null;
    const [a, b] = [...fingers.values()], r = cv.getBoundingClientRect(), vw = view();
    gesture = { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, z: vw.z, x: vw.x, y: vw.y };
    redraw();
  };
  const moveGesture = () => {
    const [a, b] = [...fingers.values()], r = cv.getBoundingClientRect(), vw = view();
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    const cx = (gesture.mx - gesture.x) / gesture.z, cy = (gesture.my - gesture.y) / gesture.z;
    vw.z = Math.max(1, Math.min(6, gesture.z * d / gesture.d)); vw.x = mx - cx * vw.z; vw.y = my - cy * vw.z; clampView(vw);
    redraw();
  };
  cv.addEventListener('wheel', (e) => {
    if (!W) return;
    const vw = view(); if (vw.z <= 1 && e.deltaY > 0) return; // ya está entero: deja desplazar la página
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, vw.z * Math.exp(-e.deltaY * 0.0015)); redraw();
  }, { passive: false });
  cv.addEventListener('pointerdown', (e) => {
    if (!W) return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      e.preventDefault();
      if (fingers.size === 2) { startGesture(); return; }
      if (fingers.size > 2 || gesture || bloqueo) return;
    }
    // Un solo puntero dibuja; con ratón, botón central para desplazar y principal para dibujar
    if (activeId !== null) return;
    if (e.pointerType === 'mouse' && e.button === 1) { e.preventDefault(); const vw = view(); pan = { sx: e.clientX, sy: e.clientY, x: vw.x, y: vw.y, id: e.pointerId }; activeId = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* nada */ } return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activeId = e.pointerId; placed = -1;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    const tool = ui.croTool, p = raw(e);
    if (tool === 'borrar') { eraseSnap = { items: c().items.slice(), strokes: c().strokes.slice() }; erasing = true; borrarEn(p); return; }
    if (tool === 'mover' || tool === 'mocheta') {
      const h = hit(p);
      if (h) {
        const before = ui.croSel;
        ui.croSel = { i, k: h.k };
        drag = { ...h, start: p, orig: JSON.parse(JSON.stringify(c().items[h.k])) };
        if (before && before.i !== i) redrawAll(); else redraw();
        updateMochRows();
        return;
      }
      if (tool === 'mocheta') {
        c().items.push({ t: 'mocheta', c: snap(p), w: 0.05, h: 0.05 });
        placed = c().items.length - 1;
        ui.croSel = { i, k: c().items.length - 1 };
        touch(); redraw(); updateMochRows();
        return;
      }
      if (ui.croSel) { ui.croSel = null; redrawAll(); updateMochRows(); }
      // «Mover» sobre una zona vacía con el plano ampliado: desplaza la vista
      if (view().z > 1) { const vw = view(); pan = { sx: e.clientX, sy: e.clientY, x: vw.x, y: vw.y, id: e.pointerId }; }
      return;
    }
    if (tool === 'cota') { temp = { t: 'cota', pts: [round4(p), round4(p)], straight: true }; return; }
    temp = { t: tool, pts: [round4(p)] };
    armHold(p);
    const t = croTool(tool);
    ctx.save(); ctx.fillStyle = t.color; ctx.beginPath(); ctx.arc(p[0] * W, p[1] * H, croWidth(t, W) / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });
  cv.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture) { e.preventDefault(); if (fingers.size >= 2) moveGesture(); return; }
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    if (pan) { const vw = view(); vw.x = pan.x + e.clientX - pan.sx; vw.y = pan.y + e.clientY - pan.sy; clampView(vw); redraw(); return; }
    const p = raw(e);
    if (erasing) { borrarEn(p); return; }
    if (drag) {
      const m = c().items[drag.k];
      if (drag.mode === 'move') m.c = snap([drag.orig.c[0] + p[0] - drag.start[0], drag.orig.c[1] + p[1] - drag.start[1]]);
      else {
        m.w = clampM((Math.abs(p[0] - m.c[0]) * W * 2) / W);
        m.h = clampM((Math.abs(p[1] - m.c[1]) * H * 2) / W);
        delete m.s;
      }
      redraw(); return;
    }
    if (!temp) return;
    const q = round4(p);
    if (temp.straight) { temp.pts[1] = q; redraw(); return; }
    if (Math.hypot((p[0] - holdAnchor[0]) * W, (p[1] - holdAnchor[1]) * H) > HOLD_TOL) armHold(p);
    const last = temp.pts[temp.pts.length - 1];
    temp.pts.push(q);
    const t = croTool(temp.t);
    ctx.save(); ctx.strokeStyle = t.color; ctx.lineWidth = croWidth(t, W); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(last[0] * W, last[1] * H); ctx.lineTo(q[0] * W, q[1] * H); ctx.stroke(); ctx.restore();
  });
  const end = (e) => {
    if (e && fingers.has(e.pointerId)) {
      fingers.delete(e.pointerId);
      if (gesture) { if (fingers.size < 2) { gesture = null; bloqueo = fingers.size > 0; } return; }
      if (bloqueo) { if (!fingers.size) bloqueo = false; return; }
    }
    if (e && e.pointerId !== activeId) return;
    activeId = null; placed = -1;
    if (pan) { pan = null; return; }
    if (erasing) { erasing = false; eraseSnap = null; return; }
    if (drag) { drag = null; touch(); return; }
    clearTimeout(holdT);
    if (!temp) return;
    const done = temp; temp = null;
    delete done.straight;
    if (done.t === 'cota') {
      const a = done.pts[0], b = done.pts[1];
      if (Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) < 14) {
        // toque corto: corregir una cota existente
        const items = c().items, fs = cotaFont(W);
        for (let k = items.length - 1; k >= 0; k--) {
          const it = items[k]; if (it.t !== 'cota') continue;
          const m = [(it.pts[0][0] + it.pts[1][0]) / 2, (it.pts[0][1] + it.pts[1][1]) / 2];
          if (distPoly(a, it.pts) < 16 || Math.hypot((a[0] - m[0]) * W, (a[1] - m[1]) * H) < fs * 1.6) { redraw(); openCotaPad(i, k, false); return; }
        }
        redraw(); return;
      }
      // casi horizontal o vertical (±8°): se endereza
      const ang = Math.abs(Math.atan2((b[1] - a[1]) * H, (b[0] - a[0]) * W) * 180 / Math.PI);
      if (ang < 8 || ang > 172) { const y = round4([0, (a[1] + b[1]) / 2])[1]; a[1] = y; b[1] = y; }
      else if (Math.abs(ang - 90) < 8) { const x = round4([(a[0] + b[0]) / 2, 0])[0]; a[0] = x; b[0] = x; }
      c().items.push(done); touch(); redraw();
      openCotaPad(i, c().items.length - 1, true);
      return;
    }
    c().items.push(done); touch();
    redraw();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', end);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Redibuja si cambia el tamaño del lienzo (giro de la tablet, carga de fuentes…)
function observeSize(cv, redraw) {
  if (!window.ResizeObserver) return;
  let last = 0;
  const ro = new ResizeObserver((entries) => {
    const w = entries[0].contentRect.width;
    if (!cv.isConnected) { ro.disconnect(); return; }
    if (Math.abs(w - last) > 0.5) { last = w; redraw(); }
  });
  ro.observe(cv);
}

// Lienzo solo de lectura (vista previa de Revit)
function setupPreview(cv) {
  const i = +cv.dataset.i, ctx = cv.getContext('2d');
  const redraw = () => {
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = cur() && cur().croquis[i]; if (c) drawRevitPreview(ctx, r.width, r.height, c);
  };
  cv._redraw = redraw; redraw(); observeSize(cv, redraw);
}

/* ---------- Cotas: medida escrita a mano ---------- */
function numM(t) { const n = parseFloat(String(t || '').replace(',', '.')); return isFinite(n) ? n : null; }
function limpiaMedida(t) {
  let s = String(t || '').replace(/\./g, ',').replace(/[^0-9,]/g, '');
  const k = s.indexOf(','); if (k >= 0) s = s.slice(0, k + 1) + s.slice(k + 1).replace(/,/g, '');
  if (s.startsWith(',')) s = '0' + s;
  return s.replace(/,$/, '');
}
function openCotaPad(ci, k, isNew) {
  const v = cur(); const it = v && v.croquis[ci] && v.croquis[ci].items[k]; if (!it) return;
  closeCotaPad();
  const box = document.createElement('div');
  box.className = 'ink-modal'; box.id = 'inkModal';
  box.innerHTML = `<div class="ink-card" role="dialog" aria-modal="true" aria-labelledby="inkTit">
    <div class="ink-head"><h3 id="inkTit">Medida de la cota</h3><span>Escríbela con el dedo, por ejemplo 3,45. Se convierte sola en números.</span></div>
    <div class="ink-padwrap"><canvas class="ink-pad" aria-label="Zona para escribir la medida"></canvas><span class="ink-ph">Escribe aquí</span></div>
    <div class="ink-row">
      <label class="ink-res"><input type="text" inputmode="decimal" autocomplete="off" value="${esc(it.val || '')}" placeholder="0,00" aria-label="Medida en metros"><span>m</span></label>
      <button type="button" class="btn ghost sm" data-ink="undo">Deshacer</button>
      <button type="button" class="btn ghost sm" data-ink="clear">Borrar</button>
    </div>
    <p class="ink-hint">Si no la ha entendido bien, toca el número o pulsa <b>Teclado</b> y corrígela. La app aprende tu letra con cada corrección.</p>
    <div class="ink-actions">
      ${isNew ? '' : '<button type="button" class="btn ghost sm danger" data-ink="del">Eliminar cota</button>'}
      <span style="flex:1"></span>
      <button type="button" class="btn ghost sm" data-ink="kbd">Teclado</button>
      <button type="button" class="btn ghost sm" data-ink="cancel">Cancelar</button>
      <button type="button" class="btn red sm" data-ink="ok">Aceptar</button>
    </div></div>`;
  document.body.appendChild(box);
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), input = box.querySelector('input'), ph = box.querySelector('.ink-ph');
  let strokes = [], cur1 = null, pid = null, last = null, recT = null, W = 0, H = 0;
  const paint = () => {
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#E4E0D8'; ctx.lineWidth = 1; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(12, H * 0.8); ctx.lineTo(W - 12, H * 0.8); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokes.forEach((s) => { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); if (s.length === 1) ctx.lineTo(s[0][0] + 0.1, s[0][1]); s.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.stroke(); });
    ph.hidden = strokes.length > 0;
  };
  const reconocer = () => {
    if (!window.InkNum) return;
    last = strokes.length ? window.InkNum.recognize(strokes) : null;
    input.value = last ? last.text : (it.val || '');
    input.classList.toggle('flash', !!last); setTimeout(() => input.classList.remove('flash'), 300);
  };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    if (pid !== null || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (err) { /* sin captura */ }
    if (document.activeElement === input) input.blur();
    clearTimeout(recT); cur1 = [pos(e)]; strokes.push(cur1); paint();
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !cur1) return; e.preventDefault();
    const p = pos(e), q = cur1[cur1.length - 1];
    cur1.push(p);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
  });
  const fin = (e) => {
    if (e.pointerId !== pid) return; pid = null; cur1 = null;
    clearTimeout(recT); recT = setTimeout(reconocer, 380);
  };
  cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('lostpointercapture', fin);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  observeSize(cv, paint); paint();
  const cerrar = (guardar) => {
    if (guardar) {
      const val = limpiaMedida(input.value);
      if (last && window.InkNum && val && val !== last.text) window.InkNum.learn(last, val);
      it.val = val; touch();
    } else if (isNew) {
      const items = v.croquis[ci].items; const idx = items.indexOf(it); if (idx >= 0) items.splice(idx, 1);
    }
    closeCotaPad(); redrawAll();
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ink]'); if (!b) { if (e.target === box) cerrar(false); return; }
    const a = b.dataset.ink;
    if (a === 'undo') { strokes.pop(); paint(); reconocer(); }
    else if (a === 'clear') { strokes = []; last = null; input.value = ''; paint(); }
    else if (a === 'kbd') { input.focus(); input.select(); }
    else if (a === 'cancel') cerrar(false);
    else if (a === 'ok') cerrar(true);
    else if (a === 'del') { const items = v.croquis[ci].items; const idx = items.indexOf(it); if (idx >= 0) items.splice(idx, 1); touch(); closeCotaPad(); redrawAll(); }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cerrar(true); } });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(false); });
  box._cerrar = cerrar;
}
function closeCotaPad() { const b = document.getElementById('inkModal'); if (b) b.remove(); }

function initCanvases() {
  $$('canvas[data-draw]').forEach((cv) => {
    const k = cv.dataset.draw;
    if (k === 'croquis') setupCroquis(cv);
    else if (k === 'revit') setupPreview(cv);
    else setupCanvas(cv);
  });
}
function redrawAll() { $$('canvas[data-draw]').forEach((cv) => cv._redraw && cv._redraw()); }

function setupCanvas(cv) {
  const kind = cv.dataset.draw, i = +cv.dataset.i;
  const ctx = cv.getContext('2d');
  let g = null, W = 0, H = 0, s = 1;
  const redraw = () => {
    const r = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height;
    if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s = Math.max(0.8, Math.min(1.6, W / 360));
    g = paint(ctx, W, H, kind, i, s);
  };
  cv._redraw = redraw;
  redraw();
  observeSize(cv, redraw);

  let current = null, holdT = null, holdAnchor = null, straight = false;
  // Mantener el dedo (o el ratón) quieto convierte el trazo en línea recta
  const armHold = (p) => {
    clearTimeout(holdT); holdAnchor = p;
    holdT = setTimeout(() => {
      if (!current || straight || current.length < 2) return;
      const a = current[0], b = current[current.length - 1];
      if (Math.hypot((b[0] - a[0]) * g.w, (b[1] - a[1]) * g.h) < 12) return;
      current.length = 0; current.push(a, b); straight = true;
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* sin vibración */ } }
      redraw();
    }, 450);
  };
  const pt = (e) => {
    const r = cv.getBoundingClientRect();
    if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) redraw();
    const x = (e.clientX - r.left - g.x) / g.w, y = (e.clientY - r.top - g.y) / g.h;
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };
  let activeId = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!g || activeId !== null || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    activeId = e.pointerId;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    const list = strokesFor(kind, i); if (!list) return;
    current = [pt(e)]; straight = false;
    list.push(current);
    armHold(current[0]);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!current || e.pointerId !== activeId) return;
    e.preventDefault();
    const p = pt(e);
    if (straight) { current[1] = p; redraw(); return; }
    if (Math.hypot((p[0] - holdAnchor[0]) * g.w, (p[1] - holdAnchor[1]) * g.h) > 5) armHold(p);
    const last = current[current.length - 1];
    current.push(p);
    ctx.save();
    ctx.strokeStyle = STROKE; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(g.x + last[0] * g.w, g.y + last[1] * g.h); ctx.lineTo(g.x + p[0] * g.w, g.y + p[1] * g.h); ctx.stroke();
    ctx.restore();
  });
  const end = (e) => {
    if (e && e.pointerId !== activeId) return;
    activeId = null; clearTimeout(holdT); straight = false;
    if (current) { current = null; touch(); }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', end);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
}
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(redrawAll, 150); });

// PNG de alta resolución para Drive (los trazos van anclados al marco).
function renderPNG(kind, i) {
  const W = 1600, H = kind === 'croquis' ? 1200 : 1530, s = 4.2;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  if (kind === 'croquis') {
    const band = 270; cv.height = H + band;
    const ctx = cv.getContext('2d'); drawCroquis(ctx, W, H, cur().croquis[i], i, null, true); drawLegend(ctx, W, H, band);
  }
  else paint(cv.getContext('2d'), W, H, kind, i, s);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}

/* ===================== Informe (Google Doc) ===================== */

function informeHTML(v) {
  const val = (x) => (Array.isArray(x) ? x.join(', ') : x) || '—';
  const row = (k, x) => `<tr><td style="padding:4px 12px 4px 0;color:#5C5C5C;vertical-align:top">${esc(k)}</td><td style="padding:4px 0"><b>${esc(val(x))}</b></td></tr>`;
  const extras = (q) => {
    let r = '';
    if (q.extra === 'suelo') { if (v.a.suelo === 'Solera +') r += row('Material sobre la solera', v.solera); if (v.notes.suelo) r += row('Nota suelo', v.notes.suelo); }
    if (q.extra === 'techos' && Array.isArray(v.a.techosRet)) {
      if (v.a.techosRet.includes('Baños')) r += row('Techos de baños', v.techoBanos.todos ? `Todos (${v.banos.length})` : v.techoBanos.sel.map((k) => 'Baño ' + (k + 1)).join(', '));
      if (v.a.techosRet.includes('Otros espacios')) r += row('Otros espacios', v.notes.techosOtros);
    }
    if (q.extra === 'nota' && v.a[q.id] === 'Sí' && v.notes[q.id]) r += row('Detalle', v.notes[q.id]);
    if (q.extra === 'notaLibre' && v.notes[q.id]) r += row('Nota', v.notes[q.id]);
    return r;
  };
  const sec = (s) => `<h2>${esc(s.title)}</h2><table>${s.qs.map((q) => row(q.label, v.a[q.id]) + extras(q)).join('')}${v.secNotes && v.secNotes[s.id] ? row('Nota del capítulo', v.secNotes[s.id]) : ''}</table>`;
  let h = `<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif">
  <h1>Toma de datos · ${esc(v.obra.direccion)}</h1>
  <p>Visita: ${esc(fecha(v.created))} · Finalizada: ${esc(fecha(v.finalizedAt || Date.now()))}</p>
  <h2>Obra y cliente</h2><table>${row('Técnico que ejecuta la oferta', v.tecnico ? v.tecnico.nombre + ' (' + v.tecnico.correo + ')' : '—')}${row('Obra', v.obra.direccion)}${row('Cliente', v.obra.nombre)}${row('Correo', v.obra.correo)}${row('Teléfono', v.obra.telefono)}${row('Baños de la vivienda', String(v.banos.length))}</table>`;
  SECTIONS_A.forEach((s) => { h += sec(s); });
  h += `<h2>Fontanería</h2><table>${row('Nueva fontanería', v.a.fontNueva)}${v.banos.map((b, k) => row(`Baño ${k + 1}`, `WC ${b.wc || '—'} · Lavabo ${b.lav || '—'} · Ducha ${b.duc || '—'}`)).join('')}${v.notes.otrosGrifos ? row('Otros grifos', v.notes.otrosGrifos) : ''}</table>`;
  SECTIONS_B.forEach((s) => { h += sec(s); });

  h += '<h2>Ventanas</h2>';
  if (v.ventanas.noAplica) h += '<p>No lleva ventanas.</p>';
  else h += `<table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Ref.</th><th>Ubicación</th><th>Plantilla</th><th>Ancho × alto (m)</th><th>Material</th><th>Apertura</th><th>Vidrio</th><th>Persiana</th></tr>${
    v.ventanas.items.map((w, k) => `<tr><td>V${k + 1}</td><td>${esc(w.ubic || '—')}</td><td>${esc((V_TPL.find((t) => t.id === w.tpl) || {}).label || '')}</td><td>${esc(w.ancho || '—')} × ${esc(w.alto || '—')}</td><td>${esc(w.sel.material || '—')}</td><td>${esc(w.sel.apertura || '—')}</td><td>${esc(w.sel.vidrio || '—')}</td><td>${esc(w.sel.persiana || '—')}${w.cajon ? ' · con cajón de persiana' : ''}</td></tr>`).join('')}</table><p>Dibujos: ver los archivos PNG «Ventana V…» en esta carpeta.</p>`;

  h += '<h2>Armarios</h2>';
  if (v.armarios.noAplica) h += '<p>No lleva armarios.</p>';
  else h += `<table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Ref.</th><th>Ubicación</th><th>Puertas</th><th>Ancho × alto × fondo (m)</th><th>Maletero (m)</th><th>Módulos interiores</th><th>Acabado</th><th>Interior</th><th>Tirador</th></tr>${
    v.armarios.items.map((a, k) => {
      const c = armarioCalc(a);
      const p = c.corr ? (c.hasDims ? `${c.puertas} correderas de ${fmt(c.a / c.puertas)}` : 'Correderas') : (c.hasDims ? `${c.puertas} abatibles de ${fmt(c.a / c.puertas)}` : 'Abatibles') + (c.impar ? ` (las parejas abren desde el centro; la última abre por la ${a.ultima === 'der' ? 'derecha' : 'izquierda'})` : (c.corr ? '' : ' (abren desde el centro)'));
      const m = c.hasDims ? `${c.modulos} de ${fmt(c.a / c.modulos)}` : '—';
      return `<tr><td>A${k + 1}</td><td>${esc(a.ubic || '—')}</td><td>${esc(p)}</td><td>${esc(a.ancho || '—')} × ${esc(a.alto || '—')} × ${esc(a.fondo || '—')}</td><td>${esc(a.maletero || '—')}</td><td>${esc(m)}</td><td>${esc(a.sel.acabado || '—')}</td><td>${esc(val(a.sel.interior))}</td><td>${esc(a.sel.tirador || '—')}${a.notaTirador ? ' · ' + esc(a.notaTirador) : ''}</td></tr>`;
    }).join('')}</table><p>Dibujos: ver los archivos PNG «Armario A…» (exterior e interior) en esta carpeta.</p>`;

  if (v.croquis.length) h += `<h2>Croquis</h2><p>${v.croquis.map((c, k) => esc(c.nombre || 'Croquis ' + (k + 1))).join(', ')} (ver archivos PNG; el plano para Revit va en el archivo «… – Revit.json»). Leyenda: tabique 10 cm (negro fino), muro 30 cm (negro grueso), mocheta (cuadrado con aspa), armario (azul), puerta (celeste), ventana (verde), cota (rojo, con su medida).</p>`;
  h += `<h2>Otras notas</h2><p>${esc(v.notes.otras || '—').replace(/\n/g, '<br>')}</p></body></html>`;
  return h;
}

/* ===================== Plano para Revit ===================== */

const CRO_ROWS = CRO_COLS * 3 / 4; // filas de la cuadrícula (hoja 4:3)
const ESCALAS = [0.1, 0.25, 0.5, 1];
const escalaDe = (c) => { const e = parseFloat(c && c.escala); return ESCALAS.includes(e) ? e : 0.5; };
const alturaDe = (c) => { const h = num(c && c.altura); return h > 1.5 && h < 10 ? h : 2.6; };
const r2 = (n) => Math.round(n * 100) / 100;

// Simplifica un trazo a mano (Ramer–Douglas–Peucker)
function rdp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const L = Math.hypot(bx - ax, by - ay) || 1e-9;
  let iMax = 0, dMax = 0;
  for (let k = 1; k < pts.length - 1; k++) {
    const d = Math.abs((by - ay) * pts[k][0] - (bx - ax) * pts[k][1] + bx * ay - by * ax) / L;
    if (d > dMax) { dMax = d; iMax = k; }
  }
  if (dMax <= eps) return [pts[0], pts[pts.length - 1]];
  return rdp(pts.slice(0, iMax + 1), eps).slice(0, -1).concat(rdp(pts.slice(iMax), eps));
}
// Endereza a horizontal/vertical los tramos casi ortogonales (±10°)
function ortho(a, b) {
  const ang = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
  if (ang < 10 || ang > 170) { const y = (a[1] + b[1]) / 2; return [[a[0], y], [b[0], y]]; }
  if (Math.abs(ang - 90) < 10) { const x = (a[0] + b[0]) / 2; return [[x, a[1]], [x, b[1]]]; }
  return [a.slice(), b.slice()];
}
// Convierte el croquis a geometría limpia en metros (origen arriba a la izquierda, Y hacia abajo)
function geometriaRevit(c) {
  const e = escalaDe(c), WM = CRO_COLS * e, HM = CRO_ROWS * e;
  const toM = (p) => [p[0] * WM, p[1] * HM];
  const eps = Math.max(0.06, e * 0.35);
  const out = { muros: [], puertas: [], ventanas: [], armarios: [], mochetas: [], cotas: [], anchoM: WM, altoM: HM };
  (c.items || []).forEach((it) => {
    if (it.t === 'mocheta') {
      const d = mochDims(it);
      out.mochetas.push({ centro: toM(it.c), ancho: d.w * WM, fondo: d.h * WM });
      return;
    }
    let pts = (it.pts || (it.a ? [it.a, it.b] : [])).map(toM);
    if (pts.length < 2) return;
    if (it.t === 'cota') { out.cotas.push({ a: pts[0].map(r2), b: pts[pts.length - 1].map(r2), medida_m: numM(it.val), dibujada_m: r2(Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])) }); return; }
    const recto = it.t === 'puerta' || it.t === 'ventana';
    pts = recto ? [pts[0], pts[pts.length - 1]] : rdp(pts, eps);
    for (let k = 0; k < pts.length - 1; k++) {
      const [a, b] = ortho(pts[k], pts[k + 1]);
      const seg = { a, b };
      if (it.t === 'muro' || it.t === 'tabique') out.muros.push({ ...seg, tipo: it.t, espesor: it.t === 'muro' ? 0.30 : 0.10 });
      else if (it.t === 'puerta') out.puertas.push(seg);
      else if (it.t === 'ventana') out.ventanas.push(seg);
      else if (it.t === 'armario') out.armarios.push(seg);
    }
  });
  // Alinea los muros en ejes comunes y une los extremos para que se encuentren en las esquinas
  const tol = Math.max(0.15, e * 0.6);
  const ejes = (vals) => {
    const gs = [];
    vals.slice().sort((p, q) => p - q).forEach((x) => {
      const g = gs[gs.length - 1];
      if (g && x - g.max <= tol) { g.vs.push(x); g.max = x; } else gs.push({ vs: [x], max: x });
    });
    return gs.map((g) => g.vs.reduce((s2, x) => s2 + x, 0) / g.vs.length);
  };
  const cerca = (val, lista) => { let best = null; lista.forEach((x) => { if (Math.abs(x - val) <= tol && (best == null || Math.abs(x - val) < Math.abs(best - val))) best = x; }); return best == null ? val : best; };
  const hor = out.muros.filter((m) => m.a[1] === m.b[1]), ver = out.muros.filter((m) => m.a[0] === m.b[0]);
  const ys = ejes(hor.map((m) => m.a[1])), xs = ejes(ver.map((m) => m.a[0]));
  hor.forEach((m) => { const y = cerca(m.a[1], ys); m.a = [cerca(m.a[0], xs), y]; m.b = [cerca(m.b[0], xs), y]; });
  ver.forEach((m) => { const x = cerca(m.a[0], xs); m.a = [x, cerca(m.a[1], ys)]; m.b = [x, cerca(m.b[1], ys)]; });
  // Los muros inclinados se enganchan a la esquina más cercana
  const esquinas = [];
  hor.concat(ver).forEach((m) => esquinas.push(m.a, m.b));
  out.muros.filter((m) => hor.indexOf(m) < 0 && ver.indexOf(m) < 0).forEach((m) => {
    ['a', 'b'].forEach((k) => {
      let best = null, d = tol;
      esquinas.forEach((p) => { const dd = Math.hypot(p[0] - m[k][0], p[1] - m[k][1]); if (dd < d) { d = dd; best = p; } });
      if (best) m[k] = best.slice(); else esquinas.push(m[k]);
    });
  });
  const fix = (p) => [r2(p[0]), r2(p[1])];
  const len = (s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  out.muros = out.muros.map((m) => ({ ...m, a: fix(m.a), b: fix(m.b) })).filter((m) => len(m) >= 0.15);
  ['puertas', 'ventanas', 'armarios'].forEach((k) => { out[k] = out[k].map((s) => ({ a: fix(s.a), b: fix(s.b), ancho: r2(len(s)) })).filter((s) => s.ancho >= 0.2); });
  out.mochetas = out.mochetas.map((m) => ({ centro: fix(m.centro), ancho: r2(m.ancho), fondo: r2(m.fondo) }));
  return out;
}
function croquisConPlano(v) { return v.croquis.map((c, i) => ({ c, i })).filter(({ c }) => (c.items || []).some((it) => it.t === 'muro' || it.t === 'tabique')); }
function planoRevitJSON(v) {
  return {
    formato: 'arkidec-plano-revit', version: 1, app: APP_VERSION,
    obra: folderName(v) || 'SIN NOMBRE',
    tecnico: v.tecnico ? v.tecnico.nombre : null,
    fecha: new Date().toISOString(),
    unidades: 'm',
    ejes: 'Origen en la esquina superior izquierda de cada hoja; X hacia la derecha, Y hacia abajo (Revit invierte Y).',
    planos: croquisConPlano(v).map(({ c, i }) => {
      const g = geometriaRevit(c);
      return {
        nombre: c.nombre || 'Plano ' + (i + 1),
        escala_cuadro_m: escalaDe(c), ancho_hoja_m: r2(g.anchoM), alto_hoja_m: r2(g.altoM),
        altura_muros_m: alturaDe(c),
        muros: g.muros.map((m) => ({ tipo: m.tipo, espesor_m: m.espesor, a: m.a, b: m.b })),
        puertas: g.puertas.map((d) => ({ a: d.a, b: d.b, ancho_m: d.ancho, alto_m: 2.1 })),
        ventanas: g.ventanas.map((d) => ({ a: d.a, b: d.b, ancho_m: d.ancho, alto_m: 1.2, alfeizar_m: 0.9 })),
        armarios: g.armarios.map((d) => ({ a: d.a, b: d.b, largo_m: d.ancho, fondo_m: 0.6, alto_m: 2.4 })),
        mochetas: g.mochetas.map((m) => ({ centro: m.centro, ancho_m: m.ancho, fondo_m: m.fondo })),
        cotas: g.cotas
      };
    })
  };
}
const revitNombre = (v) => `${folderName(v) || 'OBRA'} – Revit.json`;

// Vista previa de lo que se levantará en Revit
function drawRevitPreview(ctx, W, H, c) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const g = geometriaRevit(c), px = W / g.anchoM;
  const step = W / CRO_COLS;
  ctx.strokeStyle = '#EEEAE3'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  const P = (p) => [p[0] * px, p[1] * px];
  ctx.lineCap = 'square';
  g.muros.forEach((m) => {
    const [ax, ay] = P(m.a), [bx, by] = P(m.b);
    ctx.strokeStyle = m.tipo === 'muro' ? '#0D0D0D' : '#3A3A3A';
    ctx.lineWidth = Math.max(m.tipo === 'muro' ? 3 : 1.5, m.espesor * px);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  });
  ctx.lineCap = 'butt';
  g.ventanas.forEach((d) => {
    const [ax, ay] = P(d.a), [bx, by] = P(d.b);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(4, 0.3 * px); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#16A34A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  });
  g.puertas.forEach((d) => {
    const [ax, ay] = P(d.a), [bx, by] = P(d.b);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(4, 0.3 * px); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    const r = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    ctx.strokeStyle = '#0EA5E9'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + r * Math.cos(ang - Math.PI / 2), ay + r * Math.sin(ang - Math.PI / 2)); ctx.stroke();
    ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(ax, ay, r, ang - Math.PI / 2, ang); ctx.stroke(); ctx.setLineDash([]);
  });
  g.armarios.forEach((d) => {
    const [ax, ay] = P(d.a), [bx, by] = P(d.b);
    ctx.strokeStyle = '#1D4ED8'; ctx.lineWidth = Math.max(3, 0.08 * px); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  });
  g.mochetas.forEach((m) => {
    const [cx, cy] = P(m.centro), w = m.ancho * px, h = m.fondo * px;
    ctx.fillStyle = '#0D0D0D'; ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  });
  drawEscala(ctx, W, H, c);
}
function revitResumen(c) {
  const g = geometriaRevit(c);
  const n = (k, s, p) => `${g[k].length} ${g[k].length === 1 ? s : p}`;
  return [n('muros', 'muro', 'muros'), n('puertas', 'puerta', 'puertas'), n('ventanas', 'ventana', 'ventanas'), n('mochetas', 'mocheta', 'mochetas'), n('armarios', 'armario', 'armarios')].join(' · ');
}
const revitConfigurado = () => driveConfigurado() && !!CFG.REVIT_INBOX_FOLDER_ID;

function revitCardHTML(v) {
  const planos = croquisConPlano(v);
  const r = v.revit || {};
  let estado = '';
  if (ui.revitBusy) estado = '<div class="alert info">Enviando el plano a la bandeja de Revit…</div>';
  else if (r.error) estado = `<div class="alert warn">No se pudo enviar: ${esc(r.error)}</div>`;
  else if (r.at) estado = `<div class="alert ok">${r.modo === 'drive' ? 'Enviado a la bandeja de Revit' : 'Archivo para Revit descargado'} el ${esc(fecha(r.at))}.</div>`;
  return `<section class="card">
    <div class="card-head"><h2 class="serif" style="margin:0;font-size:23px;font-weight:400">Plano en Revit</h2><span class="badge neutral">${planos.length} ${planos.length === 1 ? 'plano' : 'planos'}</span></div>
    ${planos.length ? planos.map(({ c, i }) => `<div class="panel">
        <div class="row"><b>${esc(c.nombre || 'Plano ' + (i + 1))}</b><span class="help" style="font-size:12px;color:var(--muted)">1 cuadro = ${fmt(escalaDe(c))} m · muros ${fmt(alturaDe(c))} m</span></div>
        <span class="mono" style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em">${esc(revitResumen(c))}</span>
        <div class="draw-wrap" style="aspect-ratio: 4 / 3; --ar: 1.333"><canvas data-draw="revit" data-i="${i}" aria-label="Vista previa del plano en Revit"></canvas></div>
      </div>`).join('')
      : '<p style="margin:0;font-size:14px;color:var(--muted)">Dibuja al menos un muro o tabique en <b>Toma de datos › Croquis y planos</b> para levantarlo en Revit.</p>'}
    <span class="help" style="font-size:12px;color:var(--muted)">Vista previa: los trazos a mano se enderezan y se unen en las esquinas tal como se levantarán en Revit. Revisa la escala de cada plano.</span>
    ${estado}
    <button type="button" class="btn block" data-act="revit"${planos.length && !ui.revitBusy ? '' : ' disabled'}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V9l9-6 9 6v12z"/><path d="M9 21v-6h6v6"/></svg> Ejecutar plano en Revit</button>
    ${planos.length ? '<button type="button" class="link-btn" data-act="revitDescargar">Descargar el archivo para Revit</button>' : ''}
    <div class="alert info" style="flex-direction:column;gap:4px"><b>En la oficina</b><span>Abre Revit con el proyecto o plantilla de Arkidec y pulsa <b>Arkidec › Importar plano</b>. Se levantan los muros (10 y 30 cm), puertas, ventanas, mochetas y armarios.</span>${revitConfigurado() ? '' : '<span>Mientras la bandeja de Revit en Drive no esté configurada, el botón descarga el archivo: guárdalo en la carpeta de la bandeja.</span>'}</div>
  </section>`;
}

function descargar(nombre, texto, tipo) {
  const blob = new Blob([texto], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function enviarRevit(v, soloDescarga) {
  const json = JSON.stringify(planoRevitJSON(v), null, 2);
  const nombre = revitNombre(v);
  v.revit = v.revit || {};
  if (soloDescarga || !revitConfigurado() || !navigator.onLine) {
    descargar(nombre, json, 'application/json');
    v.revit = { at: Date.now(), modo: 'descarga' }; touch(); persist(); keepScroll(render);
    if (!soloDescarga) toast(revitConfigurado() ? 'Sin conexión: se ha descargado el archivo para Revit.' : 'Archivo para Revit descargado. Guárdalo en la bandeja de Revit.', 5000);
    return;
  }
  ui.revitBusy = true; keepScroll(render);
  try {
    await getToken();
    const blob = new Blob([json], { type: 'application/json' });
    await subirArchivo(nombre, CFG.REVIT_INBOX_FOLDER_ID, blob, null);
    if (folderName(v)) {
      const folderId = await carpeta(folderName(v), CFG.DRIVE_PARENT_FOLDER_ID);
      v.drive.folderId = folderId;
      await subirArchivo(nombre, folderId, blob, null);
    }
    v.revit = { at: Date.now(), modo: 'drive' };
    toast('Plano enviado a la bandeja de Revit.');
  } catch (err) {
    v.revit = { error: err.message };
    toast('No se pudo enviar a Revit: ' + err.message, 6000);
  } finally {
    ui.revitBusy = false; touch(); persist(); keepScroll(render);
  }
}

/* ===================== Google Drive ===================== */

function driveConfigurado() { return !!(CFG.GOOGLE_CLIENT_ID && CFG.DRIVE_PARENT_FOLDER_ID); }

function archivosPrevistos(v) {
  const dir = folderName(v) || 'obra';
  const f = [{ name: 'Toma de datos – ' + dir, kind: 'doc' }];
  if (!v.ventanas.noAplica) v.ventanas.items.forEach((w, k) => f.push({ name: `Ventana V${k + 1}${w.ubic ? ' – ' + w.ubic : ''}.png`, kind: 'png', draw: 'vent', i: k }));
  if (!v.armarios.noAplica) v.armarios.items.forEach((a, k) => {
    const base = `Armario A${k + 1}${a.ubic ? ' – ' + a.ubic : ''}`;
    f.push({ name: base + ' – exterior.png', kind: 'png', draw: 'armExt', i: k });
    if (armarioCalc(a).hasDims) f.push({ name: base + ' – interior.png', kind: 'png', draw: 'armInt', i: k });
  });
  v.croquis.forEach((c, k) => f.push({ name: `Croquis ${k + 1}${c.nombre ? ' – ' + c.nombre : ''}.png`, kind: 'png', draw: 'croquis', i: k }));
  if (croquisConPlano(v).length) f.push({ name: revitNombre(v), kind: 'revit' });
  f.push({ name: 'datos.json', kind: 'json' });
  return f.map((x) => ({ ...x, name: x.name.replace(/[\r\n\t]+/g, ' ') }));
}

let accessToken = null, tokenExp = 0;
function loadGis() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.async = true;
    sc.onload = () => res();
    sc.onerror = () => rej(new Error('no se pudo cargar el acceso de Google'));
    document.head.appendChild(sc);
  });
}
async function getToken() {
  if (accessToken && Date.now() < tokenExp - 60000) return accessToken;
  await loadGis();
  return new Promise((res, rej) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: CFG.GOOGLE_CLIENT_ID,
      scope: CFG.DRIVE_SCOPE || 'https://www.googleapis.com/auth/drive',
      callback: (r) => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        accessToken = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        res(accessToken);
      },
      error_callback: (err) => rej(new Error(err && err.type === 'popup_closed' ? 'se cerró la ventana de Google' : (err && (err.message || err.type)) || 'acceso cancelado'))
    });
    client.requestAccessToken();
  });
}
async function gfetch(url, opt = {}) {
  const t = await getToken();
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + t } });
  if (r.status === 401) { accessToken = null; }
  if (!r.ok) {
    let msg = 'Drive respondió ' + r.status;
    try { const j = await r.json(); if (j.error && j.error.message) msg += ': ' + j.error.message; } catch (e) { /* sin cuerpo */ }
    throw new Error(msg);
  }
  return r.json();
}
const qstr = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
async function buscar(name, parent, mime) {
  let q = `name='${qstr(name)}' and '${qstr(parent)}' in parents and trashed=false`;
  if (mime) q += ` and mimeType='${mime}'`;
  const p = new URLSearchParams({ q, fields: 'files(id,name,mimeType)', pageSize: '5', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
  const r = await gfetch('https://www.googleapis.com/drive/v3/files?' + p);
  return r.files && r.files[0] ? r.files[0] : null;
}
async function carpeta(name, parent) {
  const f = await buscar(name, parent, FOLDER_MIME);
  if (f) return f.id;
  const r = await gfetch('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parent] })
  });
  return r.id;
}
async function subirArchivo(name, parent, blob, convertTo) {
  const existing = await buscar(name, parent, convertTo || null);
  const meta = { name };
  if (!existing) { meta.parents = [parent]; if (convertTo) meta.mimeType = convertTo; }
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  fd.append('file', blob);
  const base = 'https://www.googleapis.com/upload/drive/v3/files';
  const url = existing ? `${base}/${existing.id}?uploadType=multipart&supportsAllDrives=true&fields=id` : `${base}?uploadType=multipart&supportsAllDrives=true&fields=id`;
  return gfetch(url, { method: existing ? 'PATCH' : 'POST', body: fd });
}

function finalizar() {
  const v = cur(); if (!v) return;
  if (!folderName(v)) { toast('Falta el nombre de la obra.'); ui.tab = 'datos'; render(); return; }
  v.status = 'finalizada';
  v.finalizedAt = Date.now();
  if (v.drive.state !== 'subida') v.drive.state = 'pendiente';
  touch(); persist();
  if (!driveConfigurado()) { toast('Guardada en el dispositivo. Drive no está configurado todavía.', 4500); render(); return; }
  if (!navigator.onLine) { toast('Guardada en el dispositivo. Súbela desde Guardados cuando haya conexión.', 4500); render(); return; }
  subirVisita(v);
}

async function subirVisita(v) {
  if (!driveConfigurado()) { toast('Drive no está configurado (ver LEEME).'); return; }
  if (!navigator.onLine) { toast('Sin conexión. Inténtalo cuando vuelva la cobertura.'); return; }
  if (ui.upload && ui.upload.running) return;
  const prevId = ui.visitId; ui.visitId = v.id;
  const files = archivosPrevistos(v);
  ui.upload = { visitId: v.id, running: true, steps: files.map((f) => ({ name: f.name, st: 'pend' })) };
  render();
  const mark = (name, st) => { const s = ui.upload.steps.find((x) => x.name === name); if (s) s.st = st; if (ui.tab === 'finalizar') keepScroll(render); };
  try {
    await getToken();
    const folderId = await carpeta(folderName(v), CFG.DRIVE_PARENT_FOLDER_ID);
    v.drive.folderId = folderId;
    for (const f of files) {
      mark(f.name, 'run');
      let blob, conv = null;
      if (f.kind === 'doc') { blob = new Blob([informeHTML(v)], { type: 'text/html' }); conv = DOC_MIME; }
      else if (f.kind === 'json') blob = new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' });
      else if (f.kind === 'revit') blob = new Blob([JSON.stringify(planoRevitJSON(v), null, 2)], { type: 'application/json' });
      else blob = await renderPNG(f.draw, f.i);
      await subirArchivo(f.name, folderId, blob, conv);
      mark(f.name, 'ok');
    }
    v.drive.state = 'subida'; v.drive.uploadedAt = Date.now(); v.drive.error = null;
    toast('Visita subida a Drive.');
  } catch (err) {
    const running = ui.upload.steps.find((x) => x.st === 'run'); if (running) running.st = 'err';
    v.drive.state = 'error'; v.drive.error = err.message;
    toast('No se pudo subir: ' + err.message, 6000);
  } finally {
    ui.upload.running = false;
    persist();
    ui.visitId = prevId && visitas.some((x) => x.id === prevId) ? prevId : v.id;
    render();
  }
}

/* ===================== Inicio, red e instalación ===================== */

function showHome() {
  const last = visitas.slice().sort((a, b) => b.updated - a.updated).find((x) => x.status === 'borrador');
  const home = $('#home');
  home.innerHTML = `<div class="home-in">
    <div class="home-hero">
      <img src="img/logo.png" alt="Arkidec · Arquitectura, interiorismo, realidad virtual">
      <div><span class="eyebrow mono">Herramienta interna</span>
        <h2>Toma de datos<br>de obra</h2></div>
      <p>Recoge la visita, dibuja ventanas y armarios y sube el presupuesto a Drive.</p>
    </div>
    <div class="home-actions">
      <button type="button" class="btn red block" data-act="nueva">${ICON_PLUS} Nueva visita</button>
      ${last ? `<button type="button" class="home-recent" data-act="abrir" data-id="${last.id}"><div><b>${esc(last.obra.direccion || 'Sin nombre')}</b><span>Continuar borrador · ${esc(fecha(last.updated))}</span></div><span aria-hidden="true">›</span></button>` : ''}
      <button type="button" class="btn ghost-dark block" data-act="verGuardados">Ver guardados (${visitas.length})</button>
    </div>
  </div>`;
  home.hidden = false;
}
function hideHome() { $('#home').hidden = true; }
ACTIONS.verGuardados = () => { hideHome(); ui.tab = 'guardados'; render(); };

function updateNet() {
  const n = $('#net');
  const pend = visitas.filter((x) => x.status === 'finalizada' && x.drive.state !== 'subida').length;
  if (!navigator.onLine) { n.textContent = 'Sin conexión'; n.className = 'net mono off'; }
  else if (pend) { n.textContent = pend + ' pendiente' + (pend > 1 ? 's' : ''); n.className = 'net mono off'; }
  else { n.textContent = ''; n.className = 'net mono'; }
}
window.addEventListener('online', () => {
  updateNet();
  const pend = visitas.filter((x) => x.status === 'finalizada' && x.drive.state !== 'subida').length;
  if (pend && driveConfigurado()) toast(`Vuelve la conexión: ${pend} ${pend === 1 ? 'visita pendiente' : 'visitas pendientes'} de subir (ver Guardados).`, 5000);
});
window.addEventListener('offline', updateNet);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ===================== Arranque ===================== */

(function start() {
  let last = null;
  try { last = localStorage.getItem(LS_ACTUAL); } catch (e) { /* almacenamiento no disponible */ }
  if (driveConfigurado() && navigator.onLine) loadGis().catch(() => {});
  ui.visitId = visitas.some((x) => x.id === last) ? last : null;
  if (!ui.visitId) ui.tab = 'guardados';
  render();
  showHome();
})();
