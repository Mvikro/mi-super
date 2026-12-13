/**
 * Mandado <-> Google Sheet
 *
 * Este código va DENTRO de tu Google Sheet (Extensiones > Apps Script).
 * Convierte la hoja en una pequeña "API" que tu app lee y actualiza.
 * Instrucciones completas en google-sheet/LEEME.md
 *
 * Columnas de la pestaña "Lista" (fila 1 = encabezados):
 *   Artículo | Cantidad | Categoría | Comprado | ID
 * - Artículo: lo único obligatorio.
 * - Categoría: dónde se compra (Súper, Mercado, Carnicería...). Si va vacía, la app la adivina.
 * - Comprado: vacío = pendiente; "Sí" = ya comprado (la app lo marca sola).
 * - ID: lo llena este código solo. No lo toques.
 */

const HOJA = 'Lista';

// GET: regresa la lista completa.
function doGet() {
  return responder_(() => ({ ok: true, items: leer_() }));
}

// POST: aplica cambios hechos en la app y regresa la lista actualizada.
// Cuerpo: {"ops":[{"tipo":"comprado","id":"m1a2b3c4","valor":true},{"tipo":"quitar","id":"..."}]}
function doPost(e) {
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }
  const ops = Array.isArray(body.ops) ? body.ops : [];
  return responder_(() => { aplicar_(ops); return { ok: true, items: leer_() }; });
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

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(HOJA) || ss.getSheets()[0];
}

function norm_(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

// Busca cada columna por su encabezado, por si algún día las mueves de lugar.
function columnas_(sh) {
  const head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(norm_);
  const col = (name, def) => { const i = head.indexOf(name); return i >= 0 ? i + 1 : def; };
  const c = { articulo: col('articulo', 1), cantidad: col('cantidad', 2), categoria: col('categoria', 3), comprado: col('comprado', 4), id: col('id', 5) };
  c.ancho = Math.max(c.articulo, c.cantidad, c.categoria, c.comprado, c.id);
  return c;
}

function esSi_(v) {
  return v === true || /^(true|verdadero|si|sí|x|1|comprado|ok)$/i.test(String(v).trim());
}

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

function aplicar_(ops) {
  if (!ops.length) return;
  const sh = hoja_();
  const c = columnas_(sh);
  const n = sh.getLastRow();
  if (n < 2) return;
  const ids = sh.getRange(2, c.id, n - 1, 1).getDisplayValues().map((r) => String(r[0]).trim());
  const borrar = [];
  ops.forEach((op) => {
    if (!op) return;
    const i = ids.indexOf(String(op.id));
    if (i < 0) return;
    if (op.tipo === 'comprado') sh.getRange(i + 2, c.comprado).setValue(op.valor ? 'Sí' : '');
    if (op.tipo === 'quitar' && borrar.indexOf(i + 2) < 0) borrar.push(i + 2);
  });
  // De abajo hacia arriba para no mover las filas que faltan.
  borrar.sort((a, b) => b - a).forEach((r) => {
    try { sh.deleteRow(r); } catch (err) { sh.getRange(r, 1, 1, c.ancho).clearContent(); }
  });
}
