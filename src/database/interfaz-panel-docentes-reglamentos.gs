/**
 * Docentes y Reglamentos: lectura pública y CRUD del panel.
 *
 * Sigue el mismo patrón que interfaz-panel-capacitaciones.gs.
 *
 * HOJAS REQUERIDAS (agregar a CECARD_CONFIG.HOJAS si se desea usar la constante):
 *   docentes    → Id | nombre | cargo | bio | especialidades | fotoUrl | fotoId | publicado | creadoPor | fechaCreacion | fechaEdicion
 *   reglamentos → Id | nombre | anio | descripcion | pdfUrl | pdfId | publicado | creadoPor | fechaCreacion | fechaEdicion
 *
 * CARPETA DE DRIVE:
 *   Reutiliza DRIVE_ROOT_ID y crea subcarpetas 'docentes' y 'reglamentos' dentro de 'capacitaciones'.
 */

/* ──────────────────────────────────────────────────────────────────────────
   DOCENTES
   ────────────────────────────────────────────────────────────────────────── */

var HOJA_DOCENTES_ = 'docentes';

function docenteSalida_(r) {
  var id = campo_(r, ['Id', 'id']);
  var especialidades = campo_(r, 'especialidades');

  return {
    id: id,
    Id: id,
    nombre: campo_(r, 'nombre'),
    Nombre: campo_(r, 'nombre'),
    cargo: campo_(r, 'cargo'),
    Cargo: campo_(r, 'cargo'),
    bio: campo_(r, 'bio'),
    Bio: campo_(r, 'bio'),
    especialidades: especialidades,
    Especialidades: especialidades,
    fotoUrl: campo_(r, 'fotoUrl'),
    FotoUrl: campo_(r, 'fotoUrl'),
    fotoId: campo_(r, 'fotoId'),
    FotoId: campo_(r, 'fotoId'),
    publicado: campo_(r, 'publicado', 'SI'),
    Publicado: campo_(r, 'publicado', 'SI'),
    orden: Number(campo_(r, 'orden')) || 999,
    Orden: Number(campo_(r, 'orden')) || 999,
    creadoPor: campo_(r, 'creadoPor'),
    fechaCreacion: campo_(r, 'fechaCreacion'),
    fechaEdicion: campo_(r, 'fechaEdicion')
  };
}

function getDocentesPublicos() {
  var items = tabla_(HOJA_DOCENTES_, true)
    .filas
    .map(docenteSalida_)
    .filter(function(item) { return upperSi_(item.publicado); })
    .sort(function(a, b) { return (a.orden || 999) - (b.orden || 999); });
  return ok_(items);
}

function getDocentesAdmin(data) {
  sesionTrabajador_(data, false);
  asegurarColumnaOrden_(HOJA_DOCENTES_);
  return ok_(tabla_(HOJA_DOCENTES_, true).filas.map(docenteSalida_));
}

function crearDocente(data) {
  var s = sesionTrabajador_(data, false);
  if (!texto_(data.nombre)) return error_('Ingresa el nombre del docente.');

  var idDoc = id_('DOC');
  var foto = { url: '', id: '' };

  if (tieneArchivoNuevo_(data, 'imagen')) {
    foto = guardarBase64_(
      'docentes',
      data.imagenBase64,
      data.imagenNombre,
      data.imagenMimeType || 'image/jpeg',
      idDoc,
      { nombreAlternativo: data.nombre }
    );
    // guardarBase64_ devuelve archivo.getUrl() para módulos no-capacitaciones.
    // Convertimos a URL thumbnail para poder mostrarla como <img src>.
    foto.url = convertirUrlFotoDocente_(foto.url, foto.id);
  }

  var ahora = fechaAhora_();
  agregar_(HOJA_DOCENTES_, {
    Id: idDoc,
    nombre: texto_(data.nombre),
    cargo: texto_(data.cargo),
    bio: texto_(data.bio),
    especialidades: texto_(data.especialidades),
    fotoUrl: foto.url,
    fotoId: foto.id,
    publicado: normalizarPublicado_(data.publicado, 'SI'),
    orden: siguienteOrden_(HOJA_DOCENTES_),
    creadoPor: s.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  });

  historial_(s, 'panel-docentes', 'crearDocente', 'Crear', 'docente', idDoc, data.nombre, 'Correcto');
  return ok_({ id: idDoc }, 'Docente creado.');
}

function actualizarDocente(data) {
  if (!texto_(data.id)) return error_('Falta el identificador del docente.');

  var s = sesionTrabajador_(data, false);
  var fila = buscarFila_(HOJA_DOCENTES_, ['Id', 'id'], data.id);
  if (!fila) return error_('Docente no encontrado.');
  if (!texto_(data.nombre)) return error_('Ingresa el nombre del docente.');

  var cambios = {
    nombre: texto_(data.nombre),
    cargo: texto_(data.cargo),
    bio: texto_(data.bio),
    especialidades: texto_(data.especialidades),
    publicado: normalizarPublicado_(data.publicado, campo_(fila, 'publicado', 'SI')),
    fechaEdicion: fechaAhora_()
  };

  if (tieneArchivoNuevo_(data, 'imagen')) {
    var foto = guardarBase64_(
      'docentes',
      data.imagenBase64,
      data.imagenNombre,
      data.imagenMimeType || 'image/jpeg',
      data.id,
      { nombreAlternativo: data.nombre }
    );
    cambios.fotoUrl = convertirUrlFotoDocente_(foto.url, foto.id);
    cambios.fotoId = foto.id;
  }

  actualizarFila_(HOJA_DOCENTES_, fila._fila, cambios);
  historial_(s, 'panel-docentes', 'actualizarDocente', 'Actualizar', 'docente', data.id, data.nombre, 'Correcto');
  return ok_(null, 'Docente actualizado.');
}

function cambiarPublicacionDocente(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(HOJA_DOCENTES_, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(HOJA_DOCENTES_, ['Id', 'id'], data.id);
  if (!fila) return error_('Docente no encontrado.');

  var publicado = normalizarPublicado_(data.publicado, 'SI');
  actualizarFila_(HOJA_DOCENTES_, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(s, 'panel-docentes', 'cambiarPublicacionDocente', 'Publicar/ocultar', 'docente', data.id, publicado, 'Correcto');
  return ok_(null, 'Publicación actualizada.');
}

function eliminarDocente(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(HOJA_DOCENTES_, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(HOJA_DOCENTES_, ['Id', 'id'], data.id);
  if (!fila) return error_('Docente no encontrado.');

  eliminarFilaSeguro_(HOJA_DOCENTES_, fila._fila);
  historial_(s, 'panel-docentes', 'eliminarDocente', 'Eliminar', 'docente', data.id, campo_(fila, 'nombre'), 'Correcto');
  return ok_(null, 'Docente eliminado.');
}


/* ──────────────────────────────────────────────────────────────────────────
   REGLAMENTOS
   ────────────────────────────────────────────────────────────────────────── */

var HOJA_REGLAMENTOS_ = 'reglamentos';

function reglamentoSalida_(r) {
  var id = campo_(r, ['Id', 'id', 'idReglamento']);

  return {
    id: id,
    Id: id,
    nombre: campo_(r, 'nombre'),
    Nombre: campo_(r, 'nombre'),
    anio: campo_(r, 'anio'),
    Anio: campo_(r, 'anio'),
    descripcion: campo_(r, 'descripcion'),
    Descripcion: campo_(r, 'descripcion'),
    pdfUrl: campo_(r, 'pdfUrl'),
    PdfUrl: campo_(r, 'pdfUrl'),
    pdfId: campo_(r, 'pdfId'),
    PdfId: campo_(r, 'pdfId'),
    publicado: campo_(r, 'publicado', 'SI'),
    Publicado: campo_(r, 'publicado', 'SI'),
    orden: Number(campo_(r, 'orden')) || 999,
    Orden: Number(campo_(r, 'orden')) || 999,
    creadoPor: campo_(r, 'creadoPor'),
    fechaCreacion: campo_(r, 'fechaCreacion'),
    fechaEdicion: campo_(r, 'fechaEdicion')
  };
}

function getReglamentosPublicos() {
  var items = tabla_(HOJA_REGLAMENTOS_, true)
    .filas
    .map(reglamentoSalida_)
    .filter(function(item) { return upperSi_(item.publicado); })
    .sort(function(a, b) { return (a.orden || 999) - (b.orden || 999) || String(b.anio).localeCompare(String(a.anio)); });
  return ok_(items);
}

function getReglamentosAdmin(data) {
  sesionTrabajador_(data, false);
  asegurarColumnaOrden_(HOJA_REGLAMENTOS_);
  return ok_(tabla_(HOJA_REGLAMENTOS_, true).filas.map(reglamentoSalida_));
}

function crearReglamento(data) {
  var s = sesionTrabajador_(data, false);
  if (!texto_(data.nombre)) return error_('Ingresa el nombre del reglamento.');
  if (!texto_(data.anio)) return error_('Ingresa el año del reglamento.');
  if (!tieneArchivoNuevo_(data, 'pdf')) return error_('Adjunta el PDF del reglamento.');

  var idReg = id_('REG');
  var pdf = guardarBase64_(
    'reglamentos',
    data.pdfBase64,
    data.pdfNombre,
    data.pdfMimeType || 'application/pdf',
    idReg,
    { nombreAlternativo: data.nombre }
  );

  var ahora = fechaAhora_();
  agregar_(HOJA_REGLAMENTOS_, {
    Id: idReg,
    nombre: texto_(data.nombre),
    anio: texto_(data.anio),
    descripcion: texto_(data.descripcion),
    pdfUrl: pdf.url,
    pdfId: pdf.id,
    publicado: normalizarPublicado_(data.publicado, 'SI'),
    orden: siguienteOrden_(HOJA_REGLAMENTOS_),
    creadoPor: s.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  });

  historial_(s, 'panel-reglamentos', 'crearReglamento', 'Crear', 'reglamento', idReg, data.nombre, 'Correcto');
  return ok_({ id: idReg }, 'Reglamento creado.');
}

function actualizarReglamento(data) {
  if (!texto_(data.id)) return error_('Falta el identificador del reglamento.');

  var s = sesionTrabajador_(data, false);
  var fila = buscarFila_(HOJA_REGLAMENTOS_, ['Id', 'id'], data.id);
  if (!fila) return error_('Reglamento no encontrado.');
  if (!texto_(data.nombre)) return error_('Ingresa el nombre del reglamento.');
  if (!texto_(data.anio)) return error_('Ingresa el año del reglamento.');

  var cambios = {
    nombre: texto_(data.nombre),
    anio: texto_(data.anio),
    descripcion: texto_(data.descripcion),
    publicado: normalizarPublicado_(data.publicado, campo_(fila, 'publicado', 'SI')),
    fechaEdicion: fechaAhora_()
  };

  if (tieneArchivoNuevo_(data, 'pdf')) {
    var pdf = guardarBase64_(
      'reglamentos',
      data.pdfBase64,
      data.pdfNombre,
      data.pdfMimeType || 'application/pdf',
      data.id,
      { nombreAlternativo: data.nombre }
    );
    cambios.pdfUrl = pdf.url;
    cambios.pdfId = pdf.id;
  }

  actualizarFila_(HOJA_REGLAMENTOS_, fila._fila, cambios);
  historial_(s, 'panel-reglamentos', 'actualizarReglamento', 'Actualizar', 'reglamento', data.id, data.nombre, 'Correcto');
  return ok_(null, 'Reglamento actualizado.');
}

function cambiarPublicacionReglamento(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(HOJA_REGLAMENTOS_, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(HOJA_REGLAMENTOS_, ['Id', 'id'], data.id);
  if (!fila) return error_('Reglamento no encontrado.');

  var publicado = normalizarPublicado_(data.publicado, 'SI');
  actualizarFila_(HOJA_REGLAMENTOS_, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(s, 'panel-reglamentos', 'cambiarPublicacionReglamento', 'Publicar/ocultar', 'reglamento', data.id, publicado, 'Correcto');
  return ok_(null, 'Publicación actualizada.');
}

function eliminarReglamento(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(HOJA_REGLAMENTOS_, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(HOJA_REGLAMENTOS_, ['Id', 'id'], data.id);
  if (!fila) return error_('Reglamento no encontrado.');

  eliminarFilaSeguro_(HOJA_REGLAMENTOS_, fila._fila);
  historial_(s, 'panel-reglamentos', 'eliminarReglamento', 'Eliminar', 'reglamento', data.id, campo_(fila, 'nombre'), 'Correcto');
  return ok_(null, 'Reglamento eliminado.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ORDEN — DOCENTES
   ────────────────────────────────────────────────────────────────────────── */

function actualizarOrdenDocentes(data) {
  var s = sesionTrabajador_(data, false);
  var ordenes = data.ordenes;
  if (typeof ordenes === 'string') {
    try { ordenes = JSON.parse(ordenes); } catch (e) { return error_('El orden no es JSON válido.'); }
  }
  if (!Array.isArray(ordenes) || !ordenes.length) return error_('Indique la lista de órdenes.');

  // Crear la columna 'orden' si no existe en la hoja
  asegurarColumnaOrden_(HOJA_DOCENTES_);

  var filas = tabla_(HOJA_DOCENTES_, true).filas;
  var mapa = {};
  var vistos = {};
  filas.forEach(function(f) { mapa[texto_(campo_(f, ['Id', 'id']))] = f; });

  for (var i = 0; i < ordenes.length; i++) {
    var item = ordenes[i];
    var id = item ? texto_(item.id) : '';
    var orden = item ? Number(item.orden) : NaN;
    if (!item || !mapa[id] || vistos[id] || !texto_(item.orden) || !isFinite(orden) || orden < 0)
      return error_('La lista contiene un ID u orden inválido. Actualice la lista.');
    vistos[id] = true;
  }

  ordenes.forEach(function(item) {
    var fila = mapa[texto_(item.id)];
    actualizarFila_(HOJA_DOCENTES_, fila._fila, { orden: Number(item.orden), fechaEdicion: fechaAhora_() });
  });

  historial_(s, 'panel-docentes', 'actualizarOrdenDocentes', 'Reordenar', 'docentes', '', 'Orden actualizado', 'Correcto');
  return ok_(null, 'Orden guardado.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ORDEN — REGLAMENTOS
   ────────────────────────────────────────────────────────────────────────── */

function actualizarOrdenReglamentos(data) {
  var s = sesionTrabajador_(data, false);
  var ordenes = data.ordenes;
  if (typeof ordenes === 'string') {
    try { ordenes = JSON.parse(ordenes); } catch (e) { return error_('El orden no es JSON válido.'); }
  }
  if (!Array.isArray(ordenes) || !ordenes.length) return error_('Indique la lista de órdenes.');

  // Crear la columna 'orden' si no existe en la hoja
  asegurarColumnaOrden_(HOJA_REGLAMENTOS_);

  var filas = tabla_(HOJA_REGLAMENTOS_, true).filas;
  var mapa = {};
  var vistos = {};
  filas.forEach(function(f) { mapa[texto_(campo_(f, ['Id', 'id']))] = f; });

  for (var i = 0; i < ordenes.length; i++) {
    var item = ordenes[i];
    var id = item ? texto_(item.id) : '';
    var orden = item ? Number(item.orden) : NaN;
    if (!item || !mapa[id] || vistos[id] || !texto_(item.orden) || !isFinite(orden) || orden < 0)
      return error_('La lista contiene un ID u orden inválido. Actualice la lista.');
    vistos[id] = true;
  }

  ordenes.forEach(function(item) {
    var fila = mapa[texto_(item.id)];
    actualizarFila_(HOJA_REGLAMENTOS_, fila._fila, { orden: Number(item.orden), fechaEdicion: fechaAhora_() });
  });

  historial_(s, 'panel-reglamentos', 'actualizarOrdenReglamentos', 'Reordenar', 'reglamentos', '', 'Orden actualizado', 'Correcto');
  return ok_(null, 'Orden guardado.');
}

/* ──────────────────────────────────────────────────────────────────────────
   UTILIDADES COMPARTIDAS
   ────────────────────────────────────────────────────────────────────────── */

/**
 * Garantiza que la columna 'orden' exista en la hoja.
 * Si no existe la crea al final del header y asigna valores 1…N
 * a todas las filas existentes según su posición en la hoja.
 * Esto permite que actualizarFila_ pueda escribir 'orden' sin error.
 */
function asegurarColumnaOrden_(nombreHoja) {
  var h = hoja_(nombreHoja, false);
  if (!h) return;

  var ultimaCol = h.getLastColumn();
  if (ultimaCol < 1) return;

  // Buscar si ya existe la columna 'orden' en la cabecera
  var cabeceras = h.getRange(1, 1, 1, ultimaCol).getValues()[0];
  for (var c = 0; c < cabeceras.length; c++) {
    if (String(cabeceras[c]).toLowerCase() === 'orden') return; // ya existe
  }

  // Crear la columna 'orden' al final
  var nuevaCol = ultimaCol + 1;
  h.getRange(1, nuevaCol).setValue('orden');

  // Asignar números secuenciales a todas las filas de datos
  var ultimaFila = h.getLastRow();
  if (ultimaFila > 1) {
    var valores = [];
    for (var f = 2; f <= ultimaFila; f++) valores.push([f - 1]);
    h.getRange(2, nuevaCol, valores.length, 1).setValues(valores);
  }

  // Limpiar caché para que la siguiente llamada a tabla_() re-lea el Sheet
  invalidarTabla_(nombreHoja, true);
}

/**
 * Devuelve el siguiente número de orden disponible (máximo actual + 1).
 * Crea la columna si no existe.
 */
function siguienteOrden_(nombreHoja) {
  asegurarColumnaOrden_(nombreHoja);
  var filas = tabla_(nombreHoja, true).filas;
  var maximo = 0;
  filas.forEach(function(f) {
    var o = Number(campo_(f, 'orden')) || 0;
    if (o > maximo) maximo = o;
  });
  return maximo + 1;
}

/* ──────────────────────────────────────────────────────────────────────────
   UTILIDADES DE FOTOS
   ────────────────────────────────────────────────────────────────────────── */

/**
 * Convierte cualquier URL de Drive a formato thumbnail embeddable como <img src>.
 * - drive.google.com/file/d/ID/view → thumbnail?id=ID&sz=w400
 * - drive.google.com/open?id=ID     → thumbnail?id=ID&sz=w400
 * - URLs thumbnail ya correctas se devuelven tal cual.
 * Si la URL ya es thumbnail o no se puede parsear, usa el fileId directamente.
 */
function convertirUrlFotoDocente_(url, fileId) {
  url = String(url || '').trim();

  // Ya es thumbnail → ok
  if (url.indexOf('drive.google.com/thumbnail') !== -1) return url;

  // Intentar extraer ID desde /file/d/ID/...
  var matchFile = url.match(/\/file\/d\/([^\/\?#]+)/);
  if (matchFile && matchFile[1]) {
    return 'https://drive.google.com/thumbnail?id=' + matchFile[1] + '&sz=w400';
  }

  // Intentar extraer ?id=ID
  var matchOpen = url.match(/[?&]id=([^&]+)/);
  if (matchOpen && matchOpen[1]) {
    return 'https://drive.google.com/thumbnail?id=' + matchOpen[1] + '&sz=w400';
  }

  // Fallback: usar el fileId conocido
  if (fileId) {
    return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w400';
  }

  return url;
}
