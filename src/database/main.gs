var CECARD_RUTAS_ = Object.freeze({
  health: health_,
  getRequestStatus: getRequestStatus_,
  cerrarSesion: cerrarSesion_,
  enviarContacto: enviarContacto_,

  getOficinas: getOficinas_,
  submitMesa: submitSolicitud_,
  getEstadoVerificacionCorreo: getEstadoVerificacionCorreo_,
  solicitarCodigoCorreo: solicitarCodigoCorreo_,
  verificarCodigoCorreo: verificarCodigoCorreo_,

  getTipos: getTiposExpediente_,
  login: loginExpediente_,
  loginExpediente: loginExpediente_,
  getMaterias: getMaterias_,
  getRegistros: getSeguimiento_,
  getHistorialExpediente: getHistorialExpediente_,
  sendForm: enviarRegistro_,

  loginTrabajador: loginTrabajador_,
  getResumenControl: getResumenControl_,

  getRegistrosAdmin: getRegistrosAdmin_,
  crearRegistroAdmin: crearRegistroAdmin_,
  actualizarEstadoRegistro: actualizarEstadoRegistro_,
  updateEstadoRegistro: actualizarEstadoRegistro_,
  eliminarRegistroAdmin: eliminarRegistroAdmin_,
  eliminarRegistro: eliminarRegistroAdmin_,
  crearNotificacionRegistro: crearNotificacionRegistro_,
  getNotificaciones: getNotificacionesExpediente_,
  marcarNotificacionLeida: marcarNotificacionLeida_,

  getAudienciasAdmin: getAudienciasAdmin_,
  crearAudiencia: crearAudiencia_,
  actualizarAudiencia: actualizarAudiencia_,
  cambiarPublicacionAudiencia: cambiarPublicacionAudiencia_,
  eliminarAudiencia: eliminarAudiencia_,

  getOrdenesAdmin: getOrdenesAdmin_,
  crearOrden: crearOrden_,
  actualizarOrden: actualizarOrden_,
  eliminarOrden: eliminarOrden_,
  subirArchivoOrden: subirArchivoOrden_,

  getNotificacionesAdmin: getNotificacionesAdmin_,
  subirArchivoNotificacion: subirArchivoNotificacion_,

  loginExpedienteArbitro: loginExpedienteArbitro_,
  getPanelDecision: getPanelDecision_,
  crearDecision: crearDecision_,

  getSolicitudesAdmin: getSolicitudesAdmin_,
  actualizarSolicitudAdmin: actualizarSolicitudAdmin_,

  getExpedientesAdmin: getExpedientesAdmin_,
  guardarExpedienteAdmin: guardarExpedienteAdmin_,

  getUsuariosAdmin: getUsuariosAdmin_,
  crearUsuarioAdmin: crearUsuarioAdmin_,
  actualizarUsuarioAdmin: actualizarUsuarioAdmin_,
  cambiarPasswordUsuarioAdmin: cambiarPasswordUsuarioAdmin_,
  verPasswordUsuarioAdmin: verPasswordUsuarioAdmin_,
  cambiarRolUsuarioAdmin: cambiarRolUsuarioAdmin_,
  cambiarEstadoUsuarioAdmin: cambiarEstadoUsuarioAdmin_,

  getCapacitacionesPublicas: getCapacitacionesPublicas_,
  getCapacitacionesAdmin: getCapacitacionesAdmin_,
  crearCapacitacion: crearCapacitacion_,
  actualizarCapacitacion: actualizarCapacitacion_,
  cambiarPublicacionCapacitacion: cambiarPublicacionCapacitacion_,
  eliminarCapacitacion: eliminarCapacitacion_,

  getDocentesPublicos: getDocentesPublicos,
  getDocentesAdmin: getDocentesAdmin,
  crearDocente: crearDocente,
  actualizarDocente: actualizarDocente,
  cambiarPublicacionDocente: cambiarPublicacionDocente,
  eliminarDocente: eliminarDocente,
  actualizarOrdenDocentes: actualizarOrdenDocentes,

  getReglamentosPublicos: getReglamentosPublicos,
  getReglamentosAdmin: getReglamentosAdmin,
  crearReglamento: crearReglamento,
  actualizarReglamento: actualizarReglamento,
  cambiarPublicacionReglamento: cambiarPublicacionReglamento,
  eliminarReglamento: eliminarReglamento,
  actualizarOrdenReglamentos: actualizarOrdenReglamentos,

  getConveniosPublicos: getConveniosPublicos,
  getConveniosAdmin: getConveniosAdmin,
  crearConvenio: crearConvenio,
  actualizarConvenio: actualizarConvenio,
  cambiarPublicacionConvenio: cambiarPublicacionConvenio,
  eliminarConvenio: eliminarConvenio,
  actualizarOrdenConvenios: actualizarOrdenConvenios,
  moverConvenio: moverConvenio,

  getVideosPublicos: getVideosPublicos,
  getVideosAdmin: getVideosAdmin,
  crearVideo: crearVideo,
  actualizarVideo: actualizarVideo,
  cambiarPublicacionVideo: cambiarPublicacionVideo,
  eliminarVideo: eliminarVideo,
  actualizarOrdenVideos: actualizarOrdenVideos,
  moverVideo: moverVideo,

  getLaudosPublicos: getLaudosPublicos_,
  getLaudosAdmin: getLaudosAdmin_,
  crearLaudo: crearLaudo_,
  actualizarLaudo: actualizarLaudo_,
  cambiarPublicacionLaudo: cambiarPublicacionLaudo_,
  actualizarOrdenLaudos: actualizarOrdenLaudos_,
  moverLaudo: moverLaudo_,
  eliminarLaudo: eliminarLaudo_,

  getArbitrosAdmin: getArbitrosAdmin_,
  guardarArbitroAdmin: guardarArbitroAdmin_,
  cambiarEstadoArbitroAdmin: cambiarEstadoArbitroAdmin_,

  getArbitrosSorteo: getArbitrosSorteo_,
  getSorteosAdmin: getSorteosAdmin_,
  realizarSorteo: realizarSorteo_,
  enviarCorreoSorteo: enviarCorreoSorteo_,
  eliminarSorteo: eliminarSorteo_,

  getHistorialAdmin: getHistorialAdmin_,
  getConfiguracionSeguridad: getConfiguracionSeguridad_,
  actualizarConfiguracionSeguridad: actualizarConfiguracionSeguridad_,

  getContactosAdmin: getContactosAdmin_,
  eliminarContacto: eliminarContacto_,

  getCursosPublicos: getCursosPublicos_,
  getEstadoEvaluacionesParticipante: getEstadoEvaluacionesParticipante_,
  iniciarEvaluacionPublica: iniciarEvaluacionPublica_,
  enviarIntentoEvaluacion: enviarIntentoEvaluacion_,

  getProgramasCapacitacionAdmin: getProgramasCapacitacionAdmin_,
  crearCursoAdmin: crearCursoAdmin_,
  actualizarCursoAdmin: actualizarCursoAdmin_,
  cambiarEstadoCursoAdmin: cambiarEstadoCursoAdmin_,
  eliminarCursoAdmin: eliminarCursoAdmin_,

  crearRecursoAdmin: crearRecursoAdmin_,
  actualizarRecursoAdmin: actualizarRecursoAdmin_,
  cambiarPublicacionRecursoAdmin: cambiarPublicacionRecursoAdmin_,
  actualizarOrdenRecursosAdmin: actualizarOrdenRecursosAdmin_,
  eliminarRecursoAdmin: eliminarRecursoAdmin_,

  crearEvaluacionAdmin: crearEvaluacionAdmin_,
  actualizarEvaluacionAdmin: actualizarEvaluacionAdmin_,
  cambiarPublicacionEvaluacionAdmin: cambiarPublicacionEvaluacionAdmin_,
  eliminarEvaluacionAdmin: eliminarEvaluacionAdmin_,

  getIntentosEvaluacionAdmin: getIntentosEvaluacionAdmin_,
  eliminarIntentoEvaluacionAdmin: eliminarIntentoEvaluacionAdmin_
});

var CECARD_ATOMICAS_ = Object.freeze({
  crearUsuarioAdmin: true,
  actualizarUsuarioAdmin: true,
  cambiarPasswordUsuarioAdmin: true,
  cambiarRolUsuarioAdmin: true,
  cambiarEstadoUsuarioAdmin: true,

  guardarExpedienteAdmin: true,

  guardarArbitroAdmin: true,
  cambiarEstadoArbitroAdmin: true,

  cambiarPublicacionCapacitacion: true,
  eliminarCapacitacion: true,

  cambiarPublicacionDocente: true,
  eliminarDocente: true,
  actualizarOrdenDocentes: true,

  cambiarPublicacionReglamento: true,
  eliminarReglamento: true,
  actualizarOrdenReglamentos: true,

  cambiarPublicacionConvenio: true,
  eliminarConvenio: true,
  actualizarOrdenConvenios: true,
  moverConvenio: true,

  cambiarPublicacionVideo: true,
  eliminarVideo: true,
  actualizarOrdenVideos: true,
  moverVideo: true,

  cambiarPublicacionLaudo: true,
  eliminarLaudo: true,
  actualizarOrdenLaudos: true,
  moverLaudo: true,

  actualizarEstadoRegistro: true,
  updateEstadoRegistro: true,
  eliminarRegistroAdmin: true,
  eliminarRegistro: true,
  actualizarSolicitudAdmin: true,

  eliminarContacto: true,
  eliminarSorteo: true,
  actualizarConfiguracionSeguridad: true,
  marcarNotificacionLeida: true,

  enviarIntentoEvaluacion: true,
  crearCursoAdmin: true,
  actualizarCursoAdmin: true,
  cambiarEstadoCursoAdmin: true,
  eliminarCursoAdmin: true,
  cambiarPublicacionRecursoAdmin: true,
  actualizarOrdenRecursosAdmin: true,
  eliminarRecursoAdmin: true,
  crearEvaluacionAdmin: true,
  actualizarEvaluacionAdmin: true,
  cambiarPublicacionEvaluacionAdmin: true,
  eliminarEvaluacionAdmin: true,
  eliminarIntentoEvaluacionAdmin: true
});

var CECARD_API_LENTA_MS_ = 5000;


function doGet(e) {
  return ejecutarRuta_(e);
}

function doPost(e) {
  return ejecutarRuta_(e);
}


function ejecutarRuta_(e) {
  var action = '';
  var inicio = Date.now();

  try {
    iniciarContextoRequest_();

    var data = payload_(e) || {};
    action = texto_(data.action || data.accion);

    if (
      !action ||
      !Object.prototype.hasOwnProperty.call(CECARD_RUTAS_, action)
    ) {
      return respuestaJson_(
        error_('Acción no válida: ' + (action || '(vacía)'))
      );
    }

    var handler = CECARD_RUTAS_[action];

    contextoRequest_().actorSolicitud = texto_(
      data.token ||
      data.tokenExpediente ||
      data.tokenDecision
    );

    if (action === 'getRequestStatus') {
      return respuestaJson_(getRequestStatus_(data));
    }

    return respuestaJson_(
      ejecutarHandler_(action, handler, data, e)
    );

  } catch (err) {
    console.error(
      'CECARD ruta ' +
      (action || '(sin acción)') +
      ': ' +
      (err && err.stack || err)
    );

    return respuestaJson_(
      error_(
        err && err.message
          ? err.message
          : 'Error interno del servidor.'
      )
    );

  } finally {
    var duracion = Date.now() - inicio;

    if (duracion >= CECARD_API_LENTA_MS_) {
      console.warn(
        'CECARD lenta: ' +
        (action || '(sin acción)') +
        ' - ' +
        duracion +
        ' ms'
      );
    }
  }
}


function getRequestStatus_() {
  return {
    success: true,
    ok: true,
    completed: false,
    pending: false,
    found: false,
    uncertain: true
  };
}


function health_() {
  return ok_(
    {
      version: CECARD_CONFIG.VERSION,
      fecha: new Date().toISOString()
    },
    'Backend CECARD operativo.'
  );
}


function ejecutarHandler_(action, handler, data, e) {
  if (!CECARD_ATOMICAS_[action]) {
    return handler(data, e);
  }

  return conBloqueo_(function() {
    contextoRequest_().tablas = {};
    return handler(data, e);
  });
}


function verificarServicios_() {
  iniciarContextoRequest_();

  var salida = {
    version: CECARD_CONFIG.VERSION,
    sheets: false,
    drive: false
  };

  try {
    spreadsheet_().getSheets();
    salida.sheets = true;
  } catch (e) {
    salida.errorSheets = e.message;
  }

  try {
    carpetaRaiz_().getId();
    salida.drive = true;
  } catch (e) {
    salida.errorDrive = e.message;
  }

  console.log(
    JSON.stringify(salida)
  );

  return salida;
}