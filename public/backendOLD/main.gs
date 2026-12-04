function doGet(e) {
  return router_(e);
}

function doPost(e) {
  return router_(e);
}

function router_(e) {
  var action = getAction_(e);

  try {
    // Seguimiento: login del expediente.
    if (action === 'login' || action === 'loginExpediente') {
      return loginExpediente_(e);
    }

    if (action === 'getTipos') {
      return getTipos_(e);
    }

    // Panel de seguimiento.
    if (action === 'getMaterias') {
      return getMaterias_(e);
    }

    if (action === 'getRegistros') {
      return getRegistros_(e);
    }

    if (action === 'sendForm') {
      return sendForm_(e);
    }

    // Administración / control.
    if (action === 'loginTrabajador') {
      return loginTrabajador_(e);
    }

    if (action === 'getResumenControl') {
      return getResumenControl_(e);
    }

    if (action === 'getRegistrosAdmin') {
      return getRegistrosAdmin_(e);
    }

    if (action === 'actualizarEstadoRegistro' || action === 'updateEstadoRegistro') {
      return actualizarEstadoRegistro_(e);
    }


    // Usuarios.
    if (action === 'getUsuariosAdmin') {
      return json_(getUsuariosAdmin(getPayload_(e)));
    }

    if (action === 'crearUsuarioAdmin') {
      return json_(crearUsuarioAdmin(getPayload_(e)));
    }

    if (action === 'actualizarUsuarioAdmin') {
      return json_(actualizarUsuarioAdmin(getPayload_(e)));
    }

    if (action === 'cambiarPasswordUsuarioAdmin') {
      return json_(cambiarPasswordUsuarioAdmin(getPayload_(e)));
    }

    if (action === 'cambiarRolUsuarioAdmin') {
      return json_(cambiarRolUsuarioAdmin(getPayload_(e)));
    }

    // Capacitaciones.
    if (action === 'getCapacitacionesPublicas') {
      return json_(getCapacitacionesPublicas());
    }

    if (action === 'getCapacitacionesAdmin') {
      return json_(getCapacitacionesAdmin());
    }

    if (action === 'crearCapacitacion') {
      return json_(crearCapacitacion(getPayload_(e)));
    }

    if (action === 'actualizarCapacitacion') {
      return json_(actualizarCapacitacion(getPayload_(e)));
    }

    if (action === 'cambiarPublicacionCapacitacion') {
      return json_(cambiarPublicacionCapacitacion(getPayload_(e)));
    }

    if (action === 'eliminarCapacitacion') {
      return json_(eliminarCapacitacion(getPayload_(e)));
    }

    // Mesa de partes.
    if (action === 'getOficinas') {
      return getOficinas_(e);
    }

    if (action === 'submitMesa') {
      return submitMesa_(e);
    }

    // Laudos.
    if (action === 'getLaudosPublicos') {
      return json_(getLaudosPublicos());
    }

    if (action === 'getLaudosAdmin') {
      return json_(getLaudosAdmin());
    }

    if (action === 'crearLaudo') {
      return json_(crearLaudo(getPayload_(e)));
    }

    if (action === 'actualizarLaudo') {
      return json_(actualizarLaudo(getPayload_(e)));
    }

    if (action === 'cambiarPublicacionLaudo') {
      return json_(cambiarPublicacionLaudo(getPayload_(e)));
    }


    if (action === 'actualizarOrdenLaudos') {
      return json_(actualizarOrdenLaudos(getPayload_(e)));
    }

    if (action === 'moverLaudo') {
      return json_(moverLaudo(getPayload_(e)));
    }

    if (action === 'eliminarLaudo') {
      return json_(eliminarLaudo(getPayload_(e)));
    }
    // Sorteo de árbitros.
    if (action === 'getArbitrosSorteo') {
      return json_(getArbitrosSorteo());
    }

    if (action === 'getSorteosAdmin') {
      return json_(getSorteosAdmin());
    }

    if (action === 'realizarSorteo') {
      return json_(realizarSorteo(getPayload_(e)));
    }

    if (action === 'enviarCorreoSorteo') {
      return json_(enviarCorreoSorteo(getPayload_(e)));
    }




    return json_({
      success: false,
      message: 'Acción no válida',
      actionRecibida: action
    });

  } catch (error) {
    return json_({
      success: false,
      message: 'Error interno del servidor',
      detail: error && error.message ? error.message : String(error),
      stack: error && error.stack ? error.stack : ''
    });
  }
}

function getAction_(e) {
  if (e && e.parameter && e.parameter.action) {
    return String(e.parameter.action).trim();
  }

  if (e && e.postData && e.postData.contents) {
    try {
      var data = JSON.parse(e.postData.contents);
      if (data.action) {
        return String(data.action).trim();
      }
    } catch (err) {}
  }

  return '';
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
