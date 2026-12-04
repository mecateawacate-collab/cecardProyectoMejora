function audienciaSalida_(r) {
  return {
    idAudiencia:  campo_(r, 'idAudiencia'),
    rowNumber:    r._fila,
    idExpediente: campo_(r, 'idExpediente'),
    nroExpediente:campo_(r, 'nroExpediente'),
    anio:         campo_(r, 'anio'),
    titulo:       campo_(r, 'titulo'),
    descripcion:  campo_(r, 'descripcion'),
    fecha:        campo_(r, 'fecha'),
    hora:         campo_(r, 'hora'),
    modalidad:    campo_(r, 'modalidad'),
    enlace:       campo_(r, 'enlace'),
    nombreEnlace: campo_(r, 'nombreEnlace'),
    estado:       campo_(r, 'estado') || 'Programada',
    publicado:    campo_(r, 'publicado') || 'NO',
    creadoPor:    campo_(r, 'creadoPor'),
    fechaCreacion:campo_(r, 'fechaCreacion'),
    fechaEdicion: campo_(r, 'fechaEdicion')
  };
}

function getAudienciasAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente);
  if (!idExpediente) return error_('Indique el idExpediente.');

  var exp = expedientePorId_(idExpediente);
  if (!exp) return error_('Expediente no encontrado.');

  var filas = tabla_(CECARD_CONFIG.HOJAS.AUDIENCIAS, true).filas.filter(function(r) {
    return mismoExpediente_(r, exp);
  });

  filas.reverse();

  var items = filas.map(audienciaSalida_);

  return ok_(items);
}

function crearAudiencia_(data) {
  var s = sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente);
  var exp = expedientePorId_(idExpediente);
  if (!exp) return error_('Expediente no encontrado.');

  var titulo = texto_(data.titulo);
  if (!titulo) return error_('El título es obligatorio.');

  var enlace = texto_(data.enlace);
  if (enlace && !/^https?:\/\//i.test(enlace)) {
    return error_('El enlace debe ser una URL válida (http/https).');
  }

  var estadosValidos = ['Programada', 'Realizada', 'Suspendida', 'Cancelada'];
  var estado = texto_(data.estado) || 'Programada';
  if (estadosValidos.indexOf(estado) < 0) return error_('Estado inválido.');

  var idAudiencia = id_('AUD');
  var ahora = fechaAhora_();

  var fila = {
    idAudiencia:   idAudiencia,
    idExpediente:  idExpediente,
    nroExpediente: campo_(exp, ['nroExpediente', 'expediente']),
    anio:          campo_(exp, 'anio'),
    titulo:        titulo,
    descripcion:   texto_(data.descripcion),
    fecha:         texto_(data.fecha),
    hora:          texto_(data.hora),
    modalidad:     texto_(data.modalidad),
    enlace:        enlace,
    nombreEnlace:  texto_(data.nombreEnlace),
    estado:        estado,
    publicado:     si_(data.publicado) ? 'SI' : 'NO',
    creadoPorId:   s.id,
    creadoPor:     s.nombre,
    fechaCreacion: ahora,
    fechaEdicion:  ahora
  };

  agregar_(CECARD_CONFIG.HOJAS.AUDIENCIAS, fila);
  invalidarTabla_(CECARD_CONFIG.HOJAS.AUDIENCIAS, false);

  historial_(s, 'panel-registros', 'crearAudiencia', 'Crear audiencia',
    'expediente', idExpediente, titulo, 'Correcto');

  return ok_({ idAudiencia: idAudiencia }, 'Audiencia creada correctamente.');
}

function actualizarAudiencia_(data) {
  var s = sesionTrabajador_(data, false);
  var idAudiencia = texto_(data.idAudiencia);
  if (!idAudiencia) return error_('Indique el idAudiencia.');

  var fila = buscarFila_(CECARD_CONFIG.HOJAS.AUDIENCIAS, 'idAudiencia', idAudiencia);
  if (!fila) return error_('Audiencia no encontrada.');

  var cambios = { fechaEdicion: fechaAhora_() };

  if (data.titulo    !== undefined) cambios.titulo        = texto_(data.titulo);
  if (data.descripcion !== undefined) cambios.descripcion = texto_(data.descripcion);
  if (data.fecha     !== undefined) cambios.fecha         = texto_(data.fecha);
  if (data.hora      !== undefined) cambios.hora          = texto_(data.hora);
  if (data.modalidad !== undefined) cambios.modalidad     = texto_(data.modalidad);
  if (data.nombreEnlace !== undefined) cambios.nombreEnlace = texto_(data.nombreEnlace);
  if (data.estado    !== undefined) {
    var estadosValidos = ['Programada', 'Realizada', 'Suspendida', 'Cancelada'];
    var estado = texto_(data.estado);
    if (estadosValidos.indexOf(estado) < 0) return error_('Estado inválido.');
    cambios.estado = estado;
  }
  if (data.enlace !== undefined) {
    var enlace = texto_(data.enlace);
    if (enlace && !/^https?:\/\//i.test(enlace)) return error_('El enlace debe ser una URL válida.');
    cambios.enlace = enlace;
  }
  if (data.publicado !== undefined) cambios.publicado = si_(data.publicado) ? 'SI' : 'NO';

  actualizarFila_(CECARD_CONFIG.HOJAS.AUDIENCIAS, fila._fila, cambios);

  historial_(s, 'panel-registros', 'actualizarAudiencia', 'Editar audiencia',
    'audiencia', idAudiencia, cambios.titulo || campo_(fila, 'titulo'), 'Correcto');

  return ok_({ idAudiencia: idAudiencia }, 'Audiencia actualizada correctamente.');
}

function cambiarPublicacionAudiencia_(data) {
  var s = sesionTrabajador_(data, false);
  var idAudiencia = texto_(data.idAudiencia);
  if (!idAudiencia) return error_('Indique el idAudiencia.');

  var fila = buscarFila_(CECARD_CONFIG.HOJAS.AUDIENCIAS, 'idAudiencia', idAudiencia);
  if (!fila) return error_('Audiencia no encontrada.');

  var publicado = si_(data.publicado) ? 'SI' : 'NO';
  actualizarFila_(CECARD_CONFIG.HOJAS.AUDIENCIAS, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(s, 'panel-registros', 'cambiarPublicacionAudiencia',
    publicado === 'SI' ? 'Publicar audiencia' : 'Ocultar audiencia',
    'audiencia', idAudiencia, campo_(fila, 'titulo'), 'Correcto');

  return ok_({ idAudiencia: idAudiencia, publicado: publicado },
    publicado === 'SI' ? 'Audiencia publicada.' : 'Audiencia ocultada.');
}

function eliminarAudiencia_(data) {
  var s = sesionTrabajador_(data, false);
  var idAudiencia = texto_(data.idAudiencia);
  if (!idAudiencia) return error_('Indique el idAudiencia.');

  var fila = buscarFila_(CECARD_CONFIG.HOJAS.AUDIENCIAS, 'idAudiencia', idAudiencia);
  if (!fila) return error_('Audiencia no encontrada.');

  var titulo = campo_(fila, 'titulo');
  var idExpediente = campo_(fila, 'idExpediente');

  eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.AUDIENCIAS, fila._fila);

  historial_(s, 'panel-registros', 'eliminarAudiencia', 'Eliminar audiencia',
    'expediente', idExpediente, titulo, 'Correcto');

  return ok_(null, 'Audiencia eliminada correctamente.');
}
