/**
 * Mandado <-> Google Sheet "Lista de compras · Mandado"
 *
 * Convierte tu Sheet en una pequeña "API" que tu app lee y actualiza.
 * Funciona como proyecto aparte (script.google.com): abre la Sheet por su ID.
 * Instrucciones completas en google-sheet/LEEME.md
 *
 * Pestañas (fila 1 = encabezados; el script crea las que falten):
 *
 * Lista       Artículo | Cantidad | Categoría | Comprado | ID
 *   Lo que falta comprar. Comprado: vacío = pendiente, "Sí" = comprado.
 *
 * Inventario  Artículo | Cantidad | Categoría | Comprado el | Precio | ID
 *   Lo que hay en casa ahorita. Cuando algo se acaba, su fila se borra.
 *
 * Historial   Comprado el | Artículo | Cantidad | Categoría | Precio | Se acabó el | Días que duró | ID
 *   Cada compra hecha desde la app. Cuando se acaba, se llenan las dos columnas de "se acabó".
 *   Los gastos de la app salen de aquí: si borras una fila, esa compra se quita de la app.
 *
 * Las columnas ID las llena el script. No las toques.
 */

const ID_SHEET = '1wyCHdXh8nQi3eIIIDCNtU-ejAK4QVAEwzxV-fg4EUgE';
const HOJA = 'Lista';
const HOJA_INV = 'Inventario';
const HOJA_HIST = 'Historial';
const ENC_INV = ['Artículo', 'Cantidad', 'Categoría', 'Comprado el', 'Precio', 'ID'];
const ENC_HIST = ['Comprado el', 'Artículo', 'Cantidad', 'Categoría', 'Precio', 'Se acabó el', 'Días que duró', 'ID'];
const FORMATO_FECHA = 'dd/mm/yyyy';
const FORMATO_PRECIO = '$#,##0.00';

// GET: regresa la lista, el inventario y el historial de compras.
function doGet() {
  return responder_(todo_);
}

// POST: aplica los cambios hechos en la app y regresa todo actualizado.
// Cuerpo: {"ops":[{"tipo":"comprado","id":"m1a2b3c4","valor":true}, ...]}
function doPost(e) {
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }
  const ops = Array.isArray(body.ops) ? body.ops : [];
  return responder_(() => { aplicar_(ops); return todo_(); });
}

function todo_() {
  return { ok: true, v: 3, items: leer_(), inventario: leerInv_(), historial: leerHist_() };
}

// Un cambio a la vez (por si la app y alguien más escriben al mismo tiempo).
function responder_(fn) {
  const lock = LockService.getScriptLock();
  let out;
  try {
    lock.waitLock(20000);
    out = fn();
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  } finally {
    try { lock.releaseLock(); } catch (e) { /* nada */ }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

let libro = null;
function libro_() {
  if (!libro) libro = SpreadsheetApp.openById(ID_SHEET);
  return libro;
}

function hoja_() {
  const ss = libro_();
  return ss.getSheetByName(HOJA) || ss.getSheets()[0];
}

// Abre una pestaña; si no existe, la crea con sus encabezados.
function pestana_(nombre, encabezados) {
  const ss = libro_();
  let sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    sh.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function norm_(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

// Busca cada columna por su encabezado, por si algún día las mueves de lugar.
// defs = { clave: ['encabezado', columnaPorDefecto] }
function cols_(sh, defs) {
  const head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(norm_);
  const c = {};
  let ancho = 1;
  Object.keys(defs).forEach((k) => {
    const i = head.indexOf(norm_(defs[k][0]));
    c[k] = i >= 0 ? i + 1 : defs[k][1];
    ancho = Math.max(ancho, c[k]);
  });
  c.ancho = ancho;
  return c;
}

function columnas_(sh) {
  return cols_(sh, { articulo: ['Artículo', 1], cantidad: ['Cantidad', 2], categoria: ['Categoría', 3], comprado: ['Comprado', 4], id: ['ID', 5] });
}
function colsInv_(sh) {
  return cols_(sh, { articulo: ['Artículo', 1], cantidad: ['Cantidad', 2], categoria: ['Categoría', 3], fecha: ['Comprado el', 4], precio: ['Precio', 5], id: ['ID', 6] });
}
function colsHist_(sh) {
  return cols_(sh, { fecha: ['Comprado el', 1], articulo: ['Artículo', 2], cantidad: ['Cantidad', 3], categoria: ['Categoría', 4],
    precio: ['Precio', 5], acabo: ['Se acabó el', 6], dias: ['Días que duró', 7], id: ['ID', 8] });
}

function esSi_(v) {
  return v === true || /^(true|verdadero|si|sí|x|1|comprado|ok)$/i.test(String(v).trim());
}

// "2026-12-14" -> fecha (a mediodía, para que ningún cambio de zona horaria la mueva de día); si no se entiende, hoy.
function fecha_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}

// Celda -> "2026-12-14" (acepta fecha real o texto "14/12/2026")
function textoFecha_(raw, txt) {
  if (raw instanceof Date && !isNaN(raw)) return Utilities.formatDate(raw, libro_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(txt || '').trim());
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

function precio_(v) {
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : '';
  let t = String(v == null ? '' : v).replace(/[$\s]/g, '');
  if (!t) return '';
  t = t.indexOf(',') >= 0 && t.indexOf('.') >= 0 ? t.replace(/,/g, '') : t.replace(',', '.');
  const n = Number(t);
  return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : '';
}

function texto_(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max || 80);
}

// Fila (2, 3, ...) donde está ese ID, o -1.
function filaDe_(sh, colId, id) {
  const n = sh.getLastRow();
  if (n < 2 || !id) return -1;
  const ids = sh.getRange(2, colId, n - 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === String(id)) return i + 2;
  return -1;
}

function agregarFila_(sh, ancho, valores) {
  const fila = sh.getLastRow() + 1;
  const row = [];
  for (let i = 1; i <= ancho; i++) row.push(valores[i] === undefined ? '' : valores[i]);
  sh.getRange(fila, 1, 1, ancho).setValues([row]);
  return fila;
}

function borrarFila_(sh, fila, ancho) {
  try { sh.deleteRow(fila); } catch (err) { sh.getRange(fila, 1, 1, ancho).clearContent(); }
}

// ---------- Leer ----------
function leer_() {
  const sh = hoja_();
  const c = columnas_(sh);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const rango = sh.getRange(2, 1, n - 1, c.ancho);
  const raw = rango.getValues();
  const txt = rango.getDisplayValues();
  const items = [];
  for (let i = 0; i < raw.length; i++) {
    const nombre = String(txt[i][c.articulo - 1]).trim();
    if (!nombre) continue;
    let id = String(txt[i][c.id - 1]).trim();
    if (!id) {
      id = 'm' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
      sh.getRange(i + 2, c.id).setValue(id);
    }
    items.push({
      id: id,
      nombre: nombre,
      cantidad: String(txt[i][c.cantidad - 1]).trim(),
      categoria: String(txt[i][c.categoria - 1]).trim(),
      comprado: esSi_(raw[i][c.comprado - 1]),
    });
  }
  return items;
}

function leerInv_() {
  const sh = pestana_(HOJA_INV, ENC_INV);
  pestana_(HOJA_HIST, ENC_HIST);
  const c = colsInv_(sh);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const rango = sh.getRange(2, 1, n - 1, c.ancho);
  const raw = rango.getValues();
  const txt = rango.getDisplayValues();
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const nombre = String(txt[i][c.articulo - 1]).trim();
    if (!nombre) continue;
    let id = String(txt[i][c.id - 1]).trim();
    if (!id) {
      id = 'i' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
      sh.getRange(i + 2, c.id).setValue(id);
    }
    out.push({
      id: id,
      nombre: nombre,
      cantidad: String(txt[i][c.cantidad - 1]).trim(),
      categoria: String(txt[i][c.categoria - 1]).trim(),
      fecha: textoFecha_(raw[i][c.fecha - 1], txt[i][c.fecha - 1]),
      precio: precio_(raw[i][c.precio - 1]),
    });
  }
  return out;
}

// Historial: es lo que la app usa para los gastos. Si borras una fila aquí, se quita de la app.
function leerHist_() {
  const sh = pestana_(HOJA_HIST, ENC_HIST);
  const c = colsHist_(sh);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const rango = sh.getRange(2, 1, n - 1, c.ancho);
  const raw = rango.getValues();
  const txt = rango.getDisplayValues();
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const nombre = String(txt[i][c.articulo - 1]).trim();
    if (!nombre) continue;
    let id = String(txt[i][c.id - 1]).trim();
    if (!id) {
      id = 'h' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
      sh.getRange(i + 2, c.id).setValue(id);
    }
    out.push({
      id: id,
      nombre: nombre,
      cantidad: String(txt[i][c.cantidad - 1]).trim(),
      categoria: String(txt[i][c.categoria - 1]).trim(),
      fecha: textoFecha_(raw[i][c.fecha - 1], txt[i][c.fecha - 1]),
      precio: precio_(raw[i][c.precio - 1]),
      acabo: textoFecha_(raw[i][c.acabo - 1], txt[i][c.acabo - 1]),
    });
  }
  return out;
}

// ---------- Cambios desde la app ----------
function aplicar_(ops) {
  ops.forEach((op) => {
    if (!op || !op.tipo) return;
    try {
      switch (op.tipo) {
        case 'comprado': marcarComprado_(op); break;
        case 'quitar': quitarDeLista_(op.id); break;
        case 'comprar': altaInv_(op); altaHist_(op); break;
        case 'tengo': altaInv_(op); reabrirHist_(op.id); break;
        case 'precio': ponerPrecio_(op.id, op.valor); break;
        case 'descomprar': bajaInv_(op.id); bajaHist_(op.id); break;
        case 'seacabo': seAcabo_(op); break;
        case 'borrarcompra': bajaHist_(op.id); break;
        default: break;
      }
    } catch (err) {
      // Un cambio raro no detiene los demás.
    }
  });
}

function marcarComprado_(op) {
  const sh = hoja_();
  const c = columnas_(sh);
  const fila = filaDe_(sh, c.id, op.id);
  if (fila > 0) sh.getRange(fila, c.comprado).setValue(op.valor ? 'Sí' : '');
}

function quitarDeLista_(id) {
  const sh = hoja_();
  const c = columnas_(sh);
  const fila = filaDe_(sh, c.id, id);
  if (fila > 0) borrarFila_(sh, fila, c.ancho);
}

function agregarALista_(l) {
  const nombre = texto_(l && l.nombre, 60);
  if (!nombre || !l.id) return;
  const sh = hoja_();
  const c = columnas_(sh);
  if (filaDe_(sh, c.id, l.id) > 0) return;
  const v = {};
  v[c.articulo] = nombre;
  v[c.cantidad] = texto_(l.cantidad, 12);
  v[c.categoria] = texto_(l.categoria, 40);
  v[c.comprado] = '';
  v[c.id] = String(l.id);
  agregarFila_(sh, c.ancho, v);
}

function altaInv_(op) {
  const nombre = texto_(op.nombre, 60);
  if (!nombre || !op.id) return;
  const sh = pestana_(HOJA_INV, ENC_INV);
  const c = colsInv_(sh);
  if (filaDe_(sh, c.id, op.id) > 0) return;
  const v = {};
  v[c.articulo] = nombre;
  v[c.cantidad] = texto_(op.cantidad, 12);
  v[c.categoria] = texto_(op.categoria, 40);
  v[c.fecha] = op.fecha ? fecha_(op.fecha) : '';
  v[c.precio] = precio_(op.precio);
  v[c.id] = String(op.id);
  const fila = agregarFila_(sh, c.ancho, v);
  sh.getRange(fila, c.fecha).setNumberFormat(FORMATO_FECHA);
  sh.getRange(fila, c.precio).setNumberFormat(FORMATO_PRECIO);
}

function altaHist_(op) {
  const nombre = texto_(op.nombre, 60);
  if (!nombre || !op.id) return;
  const sh = pestana_(HOJA_HIST, ENC_HIST);
  const c = colsHist_(sh);
  if (filaDe_(sh, c.id, op.id) > 0) return;
  const v = {};
  v[c.fecha] = fecha_(op.fecha);
  v[c.articulo] = nombre;
  v[c.cantidad] = texto_(op.cantidad, 12);
  v[c.categoria] = texto_(op.categoria, 40);
  v[c.precio] = precio_(op.precio);
  v[c.acabo] = '';
  v[c.dias] = '';
  v[c.id] = String(op.id);
  const fila = agregarFila_(sh, c.ancho, v);
  sh.getRange(fila, c.fecha).setNumberFormat(FORMATO_FECHA);
  sh.getRange(fila, c.acabo).setNumberFormat(FORMATO_FECHA);
  sh.getRange(fila, c.precio).setNumberFormat(FORMATO_PRECIO);
}

// Lo regresaste a "En casa": la compra deja de contar como acabada.
function reabrirHist_(id) {
  const sh = pestana_(HOJA_HIST, ENC_HIST);
  const c = colsHist_(sh);
  const fila = filaDe_(sh, c.id, id);
  if (fila < 0) return;
  sh.getRange(fila, c.acabo).setValue('');
  sh.getRange(fila, c.dias).setValue('');
}

function ponerPrecio_(id, valor) {
  const precio = precio_(valor);
  [[pestana_(HOJA_INV, ENC_INV), colsInv_], [pestana_(HOJA_HIST, ENC_HIST), colsHist_]].forEach((p) => {
    const sh = p[0];
    const c = p[1](sh);
    const fila = filaDe_(sh, c.id, id);
    if (fila > 0) sh.getRange(fila, c.precio).setValue(precio).setNumberFormat(FORMATO_PRECIO);
  });
}

function bajaInv_(id) {
  const sh = pestana_(HOJA_INV, ENC_INV);
  const c = colsInv_(sh);
  const fila = filaDe_(sh, c.id, id);
  if (fila > 0) borrarFila_(sh, fila, c.ancho);
}

function bajaHist_(id) {
  const sh = pestana_(HOJA_HIST, ENC_HIST);
  const c = colsHist_(sh);
  const fila = filaDe_(sh, c.id, id);
  if (fila > 0) borrarFila_(sh, fila, c.ancho);
}

function seAcabo_(op) {
  bajaInv_(op.id);
  const sh = pestana_(HOJA_HIST, ENC_HIST);
  const c = colsHist_(sh);
  const fila = filaDe_(sh, c.id, op.id);
  if (fila > 0) {
    const acabo = fecha_(op.fecha);
    sh.getRange(fila, c.acabo).setValue(acabo).setNumberFormat(FORMATO_FECHA);
    const compra = sh.getRange(fila, c.fecha).getValue();
    if (compra instanceof Date && !isNaN(compra)) {
      sh.getRange(fila, c.dias).setValue(Math.max(0, Math.round((acabo - compra) / 86400000)));
    }
  }
  if (op.lista) agregarALista_(op.lista);
}
