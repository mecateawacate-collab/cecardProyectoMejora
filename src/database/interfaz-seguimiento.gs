/** Seguimiento: documentos procesados y notificaciones de la parte autenticada. */
function getSeguimiento_(data) {
  var exp = sesionExpediente_(data);
  var filas = registrosDelExpediente_(exp).filter(function(x) { return x.estado === 'Procesado' || x.estado === 'Revisando'; });
  filas.reverse();
  return { success: true, ok: true, registros: filas, data: filas };
}

function getHistorialExpediente_(data) {
  var exp = sesionExpediente_(data);
  var registros = registrosDelExpediente_(exp).filter(function(x) { return x.estado === 'Procesado' || x.estado === 'Revisando'; });
  registros.reverse();
  var notificaciones = notificacionesDelExpediente_(exp);
  return {
    success: true,
    ok: true,
    data: {
      registros: registros,
      notificaciones: notificaciones,
      decisiones: decisionesDelExpediente_(exp),
      ordenesSecretaria: ordenesDelExpediente_(exp),
      audiencias: audienciasDelExpediente_(exp),
      permitirMarcarLeida: seguridadActiva_('permitirMarcarNotificacionesLeidas')
    }
  };
}

function ordenesDelExpediente_(exp) {
  var idExp = texto_(campo_(exp, ['idExpediente', 'id_expediente']));
  var normExp = idExp ? String(idExp).replace(/[,.\s]/g, '').trim().toLowerCase() : '';
  var nroExp = normalizarNumeroExpediente_(campo_(exp, ['nroExpediente', 'expediente']));
  var anioExp = texto_(campo_(exp, 'anio'));

  var filas = tabla_(CECARD_CONFIG.HOJAS.ORDENES, true).filas.filter(function(r) {
    var estado = campo_(r, 'estado') || 'Vigente';
    if (lower_(estado) === 'anulada') return false;

    var idFila = texto_(campo_(r, ['idExpediente', 'id_expediente']));
    if (idFila && normExp) {
      var normFila = String(idFila).replace(/[,.\s]/g, '').trim().toLowerCase();
      if (normFila === normExp || idFila === idExp) return true;
    }

    var nroFila = normalizarNumeroExpediente_(campo_(r, ['nroExpediente', 'expediente']));
    var anioFila = texto_(campo_(r, 'anio'));
    if (nroFila && nroExp && anioFila && anioExp) {
      return nroFila === nroExp && anioFila === anioExp;
    }

    return false;
  });

  filas.reverse();

  return filas.map(function(r) {
    var nro = campo_(r, 'nroOrden');
    var tipo = campo_(r, 'tipo');
    var titulo = nro ? ('Orden N.° ' + nro + (tipo ? ' — ' + tipo : '')) : (tipo || 'Orden de Secretaría General');
    var pdf = campo_(r, 'archivoPDF');
    var desc = campo_(r, 'descripcion');
    var res = campo_(r, 'resoluciones');
    var descripcionCompleta = desc;
    if (res) {
      descripcionCompleta = descripcionCompleta ? (descripcionCompleta + '\n\nResolución: ' + res) : ('Resolución: ' + res);
    }
    return {
      idOrden:         campo_(r, 'idOrden'),
      idExpediente:    campo_(r, 'idExpediente'),
      nroOrden:        nro,
      codigo:          nro,
      titulo:          titulo,
      asunto:          titulo,
      fecha:           campo_(r, 'fechaOrden'),
      fechaOrden:      campo_(r, 'fechaOrden'),
      tipo:            tipo,
      descripcion:     descripcionCompleta,
      resoluciones:    res,
      archivoPDF:      pdf,
      documento:       pdf,
      pdf:             pdf,
      url:             pdf,
      nombreDocumento: 'Orden ' + (nro || '') + ' (PDF)',
      tipoArchivo:     'Archivo PDF',
      estado:          campo_(r, 'estado') || 'Vigente'
    };
  });
}

function audienciasDelExpediente_(exp) {
  return tabla_(CECARD_CONFIG.HOJAS.AUDIENCIAS, true).filas.filter(function(r) {
    return mismoExpediente_(r, exp) && si_(campo_(r, 'publicado'));
  }).map(function(r) {
    return {
      idAudiencia:  campo_(r, 'idAudiencia'),
      idExpediente: campo_(r, 'idExpediente'),
      titulo:       campo_(r, 'titulo'),
      descripcion:  campo_(r, 'descripcion'),
      fecha:        campo_(r, 'fecha'),
      hora:         campo_(r, 'hora'),
      modalidad:    campo_(r, 'modalidad'),
      enlace:       campo_(r, 'enlace'),
      nombreEnlace: campo_(r, 'nombreEnlace'),
      estado:       campo_(r, 'estado') || 'Programada'
    };
  });
}

function registrosDelExpediente_(exp) {
  return tabla_(CECARD_CONFIG.HOJAS.REGISTROS, true).filas.filter(function(r) {
    return mismoExpediente_(r, exp);
  }).map(function(r) {
    return {
      idRegistro: campo_(r, 'idRegistro'), fechaEnvio: campo_(r, ['fechaEnvio', 'fecha de envío']), expediente: campo_(r, ['nroExpediente', 'expediente']), nroExpediente: campo_(r, ['nroExpediente', 'expediente']),
      anio: campo_(r, 'anio'), tipo: campo_(r, 'tipo'), parte: campo_(r, ['emisor', 'parte']), emisor: campo_(r, ['emisor', 'parte']), destinatario: campo_(r, ['receptor', 'destinatario']), receptor: campo_(r, ['receptor', 'destinatario']),
      materia: campo_(r, 'materia'), sumilla: campo_(r, 'sumilla'), pdf: campo_(r, 'pdf'), word: campo_(r, 'word'), anexo: campo_(r, 'anexo'), codigo: campo_(r, 'codigo'),
      estado: normalizarEstadoRegistro_(campo_(r, 'estado')), idExpediente: campo_(r, ['idExpediente', 'id_expediente']), id_expediente: campo_(r, ['idExpediente', 'id_expediente']), puedeAbrir: normalizarEstadoRegistro_(campo_(r, 'estado')) === 'Procesado'
    };
  });
}

function getNotificacionesExpediente_(data) {
  var exp = sesionExpediente_(data);
  return {
    success: true,
    ok: true,
    data: notificacionesDelExpediente_(exp),
    permitirMarcarLeida: seguridadActiva_('permitirMarcarNotificacionesLeidas')
  };
}

function notificacionesDelExpediente_(exp) {
  var rol = exp.rolParte;
  var archivos = notificacionArchivosPorId_();
  var registrosPorId = {};
  tabla_(CECARD_CONFIG.HOJAS.REGISTROS, true).filas.forEach(function(r) {
    var idRegistro = campo_(r, 'idRegistro');
    if (idRegistro) registrosPorId[idRegistro] = r;
  });
  var items = tabla_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, true).filas.filter(function(r) {
    var idRegistro = campo_(r, 'idRegistro');
    var registro = idRegistro ? registrosPorId[idRegistro] : null;
    var pertenece = registro ? mismoExpediente_(registro, exp) : mismoExpediente_(r, exp);
    if (!pertenece) return false;
    return pertenece;
  }).map(function(r) {
    var id = campo_(r, 'idNotificacion') || ('LEGACY-NOT-' + r._fila), adjuntos = archivos[id] || [];
    if (!adjuntos.length && campo_(r, 'documento')) adjuntos.push({ tipoArchivo:'Documento', nombre:'Documento notificado', url:campo_(r, 'documento'), orden:1 });
    var leida = rol === 'Demandante' ? si_(campo_(r, 'leidaDemandante')) : (rol === 'Demandado' ? si_(campo_(r, 'leidaDemandado')) : lower_(campo_(r, 'estado')) === 'leida');
    var fechaLectura = rol === 'Demandante' ? campo_(r, 'fechaLecturaDemandante') : (rol === 'Demandado' ? campo_(r, 'fechaLecturaDemandado') : campo_(r, 'fechaLectura'));
    return { idNotificacion:id, fecha:campo_(r, 'fecha'), idRegistro:campo_(r, 'idRegistro'), destinatario:campo_(r, 'destinatario'), asunto:campo_(r, 'asunto'), mensaje:campo_(r, 'mensaje'), documento:campo_(r, 'documento'), estado:leida?'Leida':'No leida', fechaLectura:fechaLectura, archivos:adjuntos };
  });
  items.reverse();
  return items;
}

function marcarNotificacionLeida_(data) {
  var exp = sesionExpediente_(data);
  if (!seguridadActiva_('permitirMarcarNotificacionesLeidas')) return error_('El marcado manual de notificaciones está desactivado.');
  var idNotificacion = texto_(data.idNotificacion), fila = null;
  if (idNotificacion.indexOf('LEGACY-NOT-') === 0) {
    var numeroFila = Number(idNotificacion.replace('LEGACY-NOT-', ''));
    fila = tabla_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, true).filas.filter(function(r) { return r._fila === numeroFila; })[0] || null;
  } else fila = buscarFila_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, 'idNotificacion', idNotificacion);
  if (!fila) return error_('Notificación no encontrada.');
  var idRegistro = campo_(fila, 'idRegistro');
  var registro = idRegistro ? buscarFila_(CECARD_CONFIG.HOJAS.REGISTROS, 'idRegistro', idRegistro) : null;
  if (!(registro ? mismoExpediente_(registro, exp) : mismoExpediente_(fila, exp))) return error_('Notificación no encontrada.');
  var cambios = {};
  if (!campo_(fila, 'idNotificacion')) cambios.idNotificacion = id_('NOT');
  if (exp.rolParte === 'Demandante') { cambios.leidaDemandante = 'SI'; cambios.fechaLecturaDemandante = fechaAhora_(); }
  else if (exp.rolParte === 'Demandado') { cambios.leidaDemandado = 'SI'; cambios.fechaLecturaDemandado = fechaAhora_(); }
  else { cambios.estado = 'Leida'; cambios.fechaLectura = fechaAhora_(); }
  actualizarFila_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, fila._fila, cambios);
  return ok_(null, 'Notificación marcada como leída.');
}
