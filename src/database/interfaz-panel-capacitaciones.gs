/**
 * Capacitaciones: lectura pública y CRUD del panel.
 *
 * Compatibilidad:
 * - conserva los mismos nombres de acciones del router;
 * - conserva las columnas actuales de Sheets;
 * - conserva aliases Mayúscula/minúscula usados por distintas interfaces.
 */

function capacitacionSalida_(r) {
  var id = campo_(r, ['idCapacitacion', 'id']);
  var tipo = campo_(r, 'tipo', 'Evento');
  var titulo = campo_(r, 'titulo');
  var fecha = campo_(r, 'fecha');
  var anio = campo_(r, 'anio');
  var descripcion = campo_(r, 'descripcion');
  var imagen = campo_(r, ['img', 'imagenUrl']);
  var pdf = campo_(r, ['pdf', 'pdfUrl']);
  var estado = campo_(r, 'estado');
  var publicado = campo_(r, ['publico', 'publicado'], 'SI');

  return {
    Id: id,
    id: id,
    Tipo: tipo,
    tipo: tipo,
    Titulo: titulo,
    titulo: titulo,
    Fecha: fecha,
    fecha: fecha,
    Anio: anio,
    anio: anio,
    Descripcion: descripcion,
    descripcion: descripcion,
    ImagenUrl: imagen,
    imagenUrl: imagen,
    PdfUrl: pdf,
    pdfUrl: pdf,
    Estado: estado,
    estado: estado,
    Publicado: publicado,
    publicado: publicado,
    CreadoPor: campo_(r, ['creador', 'creadoPor']),
    FechaActualizacion: campo_(r, ['fechaEdicion', 'fechaActualizacion']),
    _fila: r._fila
  };
}

function getCapacitacionesPublicas_() {
  var items = tabla_(CECARD_CONFIG.HOJAS.CAPACITACIONES, true)
    .filas
    .map(capacitacionSalida_)
    .filter(function(item) { return upperSi_(item.Publicado); });

  return ok_(items);
}

function getCapacitacionesAdmin_(data) {
  sesionTrabajador_(data, false);
  return ok_(tabla_(CECARD_CONFIG.HOJAS.CAPACITACIONES, true).filas.map(capacitacionSalida_));
}

function tipoCapacitacion_(data, fila) {
  return texto_(data && data.tipo) || campo_(fila || {}, 'tipo', 'Evento') || 'Evento';
}

function tieneArchivoNuevo_(data, prefijo) {
  return !!(texto_(data && data[prefijo + 'Base64']) && texto_(data && data[prefijo + 'Nombre']));
}

function validarCapacitacion_(data, filaExistente) {
  if (!texto_(data.titulo) || !texto_(data.fecha)) return 'Ingrese título y fecha.';

  var tipo = tipoCapacitacion_(data, filaExistente);
  var tieneImagen = tieneArchivoNuevo_(data, 'imagen') || !!campo_(filaExistente || {}, ['img', 'imagenUrl']);
  var tienePdf = tieneArchivoNuevo_(data, 'pdf') || !!campo_(filaExistente || {}, ['pdf', 'pdfUrl']);

  if (tipo === 'Reglamento' && !tienePdf) return 'Seleccione el PDF del reglamento.';
  if (tipo !== 'Reglamento' && !tieneImagen) return 'Seleccione un afiche.';
  return '';
}

function guardarAdjuntoCapacitacion_(data, prefijo, idCapacitacion) {
  var esPdf = prefijo === 'pdf';
  var mimePorDefecto = esPdf ? 'application/pdf' : 'image/jpeg';

  return guardarBase64_(
    'capacitaciones',
    data[prefijo + 'Base64'],
    data[prefijo + 'Nombre'],
    data[prefijo + 'MimeType'] || mimePorDefecto,
    idCapacitacion,
    { nombreAlternativo: data.titulo }
  );
}

function crearCapacitacion_(data) {
  var s = sesionTrabajador_(data, false);
  var errorValidacion = validarCapacitacion_(data, null);
  if (errorValidacion) return error_(errorValidacion);

  var idCap = id_('CAP');
  var tipo = tipoCapacitacion_(data, null);
  var img = guardarAdjuntoCapacitacion_(data, 'imagen', idCap);
  var pdf = guardarAdjuntoCapacitacion_(data, 'pdf', idCap);
  var ahora = fechaAhora_();

  agregar_(CECARD_CONFIG.HOJAS.CAPACITACIONES, {
    idCapacitacion: idCap,
    tipo: tipo,
    titulo: texto_(data.titulo),
    fecha: texto_(data.fecha),
    anio: anioFecha_(data.fecha),
    descripcion: texto_(data.descripcion),
    img: img.url,
    imgId: img.id,
    pdf: pdf.url,
    pdfId: pdf.id,
    estado: estadoCap_(data.fecha),
    publico: normalizarPublicado_(data.publicado, 'SI'),
    creador: s.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  });

  historial_(s, 'panel-capacitaciones', 'crearCapacitacion', 'Crear', 'capacitacion', idCap, data.titulo, 'Correcto');
  return ok_({ id: idCap }, 'Capacitación creada.');
}

function actualizarCapacitacion_(data) {
  if (!texto_(data.id)) return error_('Falta el identificador de la capacitación.');

  var s = sesionTrabajador_(data, false);
  var fila = buscarFila_(CECARD_CONFIG.HOJAS.CAPACITACIONES, ['idCapacitacion', 'id'], data.id);
  if (!fila) return error_('Capacitación no encontrada.');

  var errorValidacion = validarCapacitacion_(data, fila);
  if (errorValidacion) return error_(errorValidacion);

  var cambios = {
    tipo: tipoCapacitacion_(data, fila),
    titulo: texto_(data.titulo),
    fecha: texto_(data.fecha),
    anio: anioFecha_(data.fecha),
    descripcion: texto_(data.descripcion),
    estado: estadoCap_(data.fecha),
    publico: normalizarPublicado_(data.publicado, campo_(fila, ['publico', 'publicado'], 'SI')),
    fechaEdicion: fechaAhora_()
  };

  if (tieneArchivoNuevo_(data, 'imagen')) {
    var img = guardarAdjuntoCapacitacion_(data, 'imagen', data.id);
    cambios.img = img.url;
    cambios.imgId = img.id;
  }

  if (tieneArchivoNuevo_(data, 'pdf')) {
    var pdf = guardarAdjuntoCapacitacion_(data, 'pdf', data.id);
    cambios.pdf = pdf.url;
    cambios.pdfId = pdf.id;
  }

  actualizarFila_(CECARD_CONFIG.HOJAS.CAPACITACIONES, fila._fila, cambios);
  historial_(s, 'panel-capacitaciones', 'actualizarCapacitacion', 'Actualizar', 'capacitacion', data.id, data.titulo, 'Correcto');
  return ok_(null, 'Capacitación actualizada.');
}

function cambiarPublicacionCapacitacion_(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(CECARD_CONFIG.HOJAS.CAPACITACIONES, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(CECARD_CONFIG.HOJAS.CAPACITACIONES, ['idCapacitacion', 'id'], data.id);
  if (!fila) return error_('Capacitación no encontrada.');

  var publicado = normalizarPublicado_(data.publicado, 'SI');
  actualizarFila_(CECARD_CONFIG.HOJAS.CAPACITACIONES, fila._fila, {
    publico: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(s, 'panel-capacitaciones', 'cambiarPublicacion', 'Publicar/ocultar', 'capacitacion', data.id, publicado, 'Correcto');
  return ok_(null, 'Publicación actualizada.');
}

function eliminarCapacitacion_(data) {
  var s = sesionTrabajador_(data, false);
  tabla_(CECARD_CONFIG.HOJAS.CAPACITACIONES, true); // Pre-cargar contexto para comprobarFilaActual_
  var fila = buscarFila_(CECARD_CONFIG.HOJAS.CAPACITACIONES, ['idCapacitacion', 'id'], data.id);
  if (!fila) return error_('Capacitación no encontrada.');

  eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.CAPACITACIONES, fila._fila);
  historial_(s, 'panel-capacitaciones', 'eliminarCapacitacion', 'Eliminar', 'capacitacion', data.id, campo_(fila, 'titulo'), 'Correcto');
  return ok_(null, 'Capacitación eliminada.');
}

function normalizarPublicado_(valor, defecto) {
  var texto = texto_(valor || defecto || 'SI').toUpperCase();
  return texto === 'NO' ? 'NO' : 'SI';
}

function upperSi_(v) {
  return normalizarPublicado_(v, 'SI') === 'SI';
}

function anioFecha_(v) {
  var m = texto_(v).match(/(\d{4})/);
  return m ? m[1] : String(new Date().getFullYear());
}

function estadoCap_(v) {
  var d = new Date(texto_(v) + 'T00:00:00');
  if (isNaN(d.getTime())) return '';

  var hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  if (d.getTime() > hoy.getTime()) return 'Próximamente';
  if (d.getTime() === hoy.getTime()) return 'En curso';
  return 'Finalizado';
}
