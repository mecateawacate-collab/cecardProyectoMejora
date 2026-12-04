function urlValidaNotificacion_(url) {
  return /^https?:\/\//i.test(texto_(url));
}

function archivosNotificacionValidos_(idExpediente, solicitados) {
  var exp = expedientePorId_(idExpediente);
  var cacheRegistros = {};

  return (solicitados || []).map(function(a) {
    if (!a || typeof a !== 'object') return null;
    var idRegistro = texto_(a.idRegistro);
    var tipo       = texto_(a.tipoArchivo);
    var url        = texto_(a.url);

    // URL siempre obligatoria
    if (!urlValidaNotificacion_(url)) return null;

    // Sin idRegistro → archivo subido directamente por el trabajador (ya en Drive).
    // Lo aceptamos sin validar contra el expediente.
    if (!idRegistro) {
      return {
        idRegistro: '',
        tipoArchivo: tipo || 'Del trabajador',
        nombre: texto_(a.nombre) || tipo || 'Documento',
        url: url
      };
    }

    // Con idRegistro → validar que pertenezca al expediente y que la URL sea la correcta.
    if (!Object.prototype.hasOwnProperty.call(cacheRegistros, idRegistro)) {
      cacheRegistros[idRegistro] = buscarFila_(
        CECARD_CONFIG.HOJAS.REGISTROS,
        'idRegistro',
        idRegistro
      ) || null;
    }

    var registro = cacheRegistros[idRegistro];
    if (!registro) return null;

    var pertenece =
      texto_(campo_(registro, ['idExpediente', 'id_expediente'])) === texto_(idExpediente) ||
      (exp && mismoExpediente_(registro, exp));

    if (!pertenece) return null;

    var permitidas = [];
    var pdf  = campo_(registro, 'pdf');
    var word = campo_(registro, 'word');

    if (pdf)  permitidas.push(pdf);
    if (word) permitidas.push(word);

    texto_(campo_(registro, 'anexo'))
      .split(/\s*\|\s*/)
      .filter(Boolean)
      .forEach(function(x) { permitidas.push(x); });

    if (permitidas.indexOf(url) < 0) return null;

    return {
      idRegistro: idRegistro,
      tipoArchivo: tipo || 'Documento',
      nombre: texto_(a.nombre) || tipo || 'Documento',
      url: url
    };
  }).filter(Boolean);
}

function escaparCorreo_(v) {
  return texto_(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function enviarCorreoNotificacion_(exp, destinatario, correoDte, correoDdo, asunto, mensaje, archivos) {
  var valido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var correos = [];

  if (destinatario === 'Ambos' || destinatario === 'Demandante') {
    if (valido.test(correoDte)) {
      correos.push(correoDte);
    } else if (destinatario === 'Demandante') {
      throw new Error('El correo del demandante no es válido.');
    }
  }

  if (destinatario === 'Ambos' || destinatario === 'Demandado') {
    if (valido.test(correoDdo)) {
      correos.push(correoDdo);
    } else if (destinatario === 'Demandado') {
      throw new Error('El correo del demandado no es válido.');
    }
  }

  if (!correos.length) {
    throw new Error('No se encontró ningún correo válido de destinatario.');
  }

  var enlacesTexto = (archivos || []).map(function(a, i) {
    return (i + 1) + '. ' + (a.tipoArchivo || 'Documento') + ': ' + a.url;
  }).join('\n');

  var enlacesHtml = (archivos || []).map(function(a) {
    return '<li><a href="' + escaparCorreo_(a.url) + '">' +
      escaparCorreo_((a.tipoArchivo || 'Documento') + ' - ' + (a.nombre || 'Archivo')) +
      '</a></li>';
  }).join('');

  var nroExp = campo_(exp, ['nroExpediente', 'expediente']);
  var anioExp = campo_(exp, 'anio');
  var titulo =
    'Notificación de Secretaría Arbitral' +
    (nroExp ? (' - Expediente ' + nroExp + (anioExp ? ('-' + anioExp) : '')) : '');

  var asuntoFinal = texto_(asunto) || titulo;
  var mensajeTexto = texto_(mensaje);
  var bodyMensaje = mensajeTexto ? ('\n\n' + mensajeTexto) : '';
  var bodyHtmlMensaje = mensajeTexto ? ('<p>' + escaparCorreo_(mensajeTexto).replace(/\n/g, '<br>') + '</p>') : '';

  MailApp.sendEmail({
    to: correos.join(','),
    subject: asuntoFinal,
    body: titulo + bodyMensaje + '\n\nDocumentos:\n' + enlacesTexto + '\n\nCECARD',
    htmlBody:
      '<p><strong>' + escaparCorreo_(titulo) + '</strong></p>' +
      bodyHtmlMensaje +
      '<p><strong>Documentos:</strong></p><ul>' + enlacesHtml + '</ul><p>CECARD</p>',
    name: 'CECARD'
  });

  return correos;
}

function crearNotificacionRegistro_(data) {
  data = data || {};
  var s = sesionTrabajador_(data, false);
  var idExp = texto_(data.idExpediente);
  var exp = expedientePorId_(idExp);

  if (!exp) return error_('Seleccione un expediente válido.');

  var destinatario = texto_(data.destinatario) || 'Ambos';

  if (['Demandante', 'Demandado', 'Ambos'].indexOf(destinatario) < 0) {
    destinatario = 'Ambos';
  }

  var asunto = texto_(data.asunto);
  var mensaje = texto_(data.mensaje);

  if (!asunto) {
    return error_('Ingrese el asunto de la notificación.');
  }

  var solicitados = parseLista_(data.archivos);

  if (!solicitados.length) {
    return error_('Seleccione uno o más archivos.');
  }

  var archivos = archivosNotificacionValidos_(idExp, solicitados);

  if (archivos.length !== solicitados.length) {
    return error_('Uno o más archivos seleccionados no son válidos para este expediente.');
  }

  var debeEnviarCorreo = si_(data.enviarCorreo);
  var correoDte = texto_(data.correoDemandante);
  var correoDdo = texto_(data.correoDemandado);
  var correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var idNotificacion = id_('NOT');
  var fecha = fechaAhora_();
  var detalleCorreo = '';
  var correoEnviado = false;

  if (debeEnviarCorreo) {
    if (
      destinatario === 'Demandante' &&
      !correoValido.test(correoDte)
    ) {
      return error_(
        'Ingrese un correo válido para el demandante: ' +
        campo_(exp, 'demandante') +
        '.'
      );
    }

    if (
      destinatario === 'Demandado' &&
      !correoValido.test(correoDdo)
    ) {
      return error_(
        'Ingrese un correo válido para el demandado: ' +
        campo_(exp, 'demandado') +
        '.'
      );
    }

    if (
      destinatario === 'Ambos' &&
      !correoValido.test(correoDte) &&
      !correoValido.test(correoDdo)
    ) {
      return error_('Ingrese al menos un correo electrónico válido para enviar la notificación.');
    }

    try {
      var enviados = enviarCorreoNotificacion_(
        exp,
        destinatario,
        correoDte,
        correoDdo,
        asunto,
        mensaje,
        archivos
      );

      correoEnviado = true;
      detalleCorreo = 'Enviado a ' + enviados.join(', ');
    } catch (e) {
      correoEnviado = false;
      detalleCorreo = 'No enviado: ' + (e ? e.message : 'Error desconocido');
    }
  } else {
    correoEnviado = false;
    detalleCorreo = 'Sin envío de correo';
  }

  var filaNotificacion = {
    idExpediente: idExp,
    idRegistro: (archivos[0] && archivos[0].idRegistro) ? archivos[0].idRegistro : '',
    destinatario: destinatario,
    asunto: asunto,
    mensaje: mensaje || '',
    documento: (archivos[0] && archivos[0].url) ? archivos[0].url : '',
    documentoId: '',
    creadorId: s ? (s.id || '') : '',
    creador: s ? (s.nombre || '') : '',
    estado: 'No leida',
    fechaLectura: '',
    correoDemandanteUsado: (destinatario === 'Demandado' || !debeEnviarCorreo) ? '' : correoDte,
    correoDemandadoUsado: (destinatario === 'Demandante' || !debeEnviarCorreo) ? '' : correoDdo,
    cantidadArchivos: archivos.length,
    detalleEnvioCorreo: detalleCorreo,
    correoEnviado: correoEnviado ? 'SI' : 'NO',
    leidaDemandante: 'NO',
    fechaLecturaDemandante: '',
    leidaDemandado: 'NO',
    fechaLecturaDemandado: '',
    idNotificacion: idNotificacion,
    fecha: fecha
  };

  var filasArchivos = archivos.map(function(a, i) {
    return {
      idArchivoNotificacion: id_('ANOT'),
      idNotificacion: idNotificacion,
      idRegistro: a.idRegistro || '',
      tipoArchivo: a.tipoArchivo || 'Documento',
      nombre: a.nombre || 'Archivo',
      url: a.url || '',
      orden: i + 1
    };
  });

  conBloqueo_(function() {
    agregar_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, filaNotificacion);
    agregarVarias_(CECARD_CONFIG.HOJAS.NOTIFICACION_ARCHIVOS, filasArchivos);
  });

  historial_(
    s,
    'panel-registros',
    'crearNotificacionRegistro',
    'Notificar',
    'expediente',
    idExp,
    destinatario + ': ' + asunto,
    debeEnviarCorreo ? (correoEnviado ? 'Correcto' : 'Correo fallido') : 'Publicado sin correo'
  );

  var mensajeRespuesta = debeEnviarCorreo
    ? (correoEnviado ? 'Notificación publicada y correo enviado.' : 'La notificación quedó publicada, pero el correo no pudo enviarse: ' + detalleCorreo)
    : 'Notificación publicada con éxito.';

  return ok_(
    {
      idNotificacion: idNotificacion,
      correoEnviado: correoEnviado,
      detalleEnvioCorreo: detalleCorreo
    },
    mensajeRespuesta
  );
}

function buscarIdExpedientePorRegistro_(registro) {
  var existente = texto_(campo_(registro, ['idExpediente', 'id_expediente']));
  if (existente) return existente;

  var expedientes = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas;

  for (var i = 0; i < expedientes.length; i++) {
    if (mismoExpediente_(expedientes[i], registro)) {
      return campo_(expedientes[i], ['idExpediente', 'id_expediente']);
    }
  }

  return '';
}


/* ─────────────────────────────────────────────────────────
   Lista las notificaciones de un expediente para el panel admin.
   ───────────────────────────────────────────────────────── */

function getNotificacionesAdmin_(data) {
  sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente);
  if (!idExpediente) return error_('Indique el idExpediente.');

  var exp = expedientePorId_(idExpediente);
  if (!exp) return error_('Expediente no encontrado.');

  var idsRegistros = {};
  tabla_(CECARD_CONFIG.HOJAS.REGISTROS, true).filas.forEach(function(r) {
    var idReg = campo_(r, 'idRegistro');
    if (idReg && mismoExpediente_(r, exp)) idsRegistros[idReg] = true;
  });

  var filas = tabla_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, true).filas.filter(function(r) {
    var idReg = campo_(r, 'idRegistro');
    if (idReg && idsRegistros[idReg]) return true;
    return texto_(campo_(r, 'idExpediente')) === idExpediente ||
           mismoExpediente_(r, exp);
  });

  filas = filas.slice().reverse();

  var idsNotif = {};
  filas.forEach(function(r) {
    var id = campo_(r, 'idNotificacion') || ('LEGACY-NOT-' + r._fila);
    idsNotif[id] = true;
  });

  var archivos = notificacionArchivosPorId_(idsNotif);

  var items = filas.map(function(r) {
    var id = campo_(r, 'idNotificacion') || ('LEGACY-NOT-' + r._fila);
    var out = notificacionAdminSalida_(r, archivos[id] || []);
    out.fechaEnvio    = campo_(r, 'fechaEnvio') || campo_(r, 'fecha') || campo_(r, 'fechaCreacion');
    var rawCorreo     = campo_(r, 'correoEnviado');
    var detalle       = campo_(r, 'detalleEnvioCorreo');
    if (rawCorreo) {
      out.correoEnviado = si_(rawCorreo);
    } else if (detalle) {
      out.correoEnviado = !/^(no enviado|sin env[ií]o|sin correo)/i.test(detalle.trim());
    } else {
      out.correoEnviado = false;
    }
    return out;
  });

  return ok_(items);
}

/* ─────────────────────────────────────────────────────────
   Sube un archivo (base64) a Google Drive desde el panel
   del trabajador y devuelve la URL pública de solo lectura.
   ───────────────────────────────────────────────────────── */

function subirArchivoNotificacion_(data) {
  sesionTrabajador_(data, false);

  var nombre   = texto_(data.nombre);
  var base64   = texto_(data.base64);
  var mimeType = texto_(data.mimeType) || 'application/octet-stream';

  if (!nombre) return error_('Nombre de archivo requerido.');
  if (!base64) return error_('Contenido del archivo requerido.');

  try {
    var bytes = Utilities.base64Decode(base64);
    var blob  = Utilities.newBlob(bytes, mimeType, nombre);

    // Buscar o crear la carpeta de archivos del trabajador
    var nombreCarpeta = 'CECARD_NotifTrabajador';
    var it = DriveApp.getFoldersByName(nombreCarpeta);
    var folder = it.hasNext() ? it.next() : DriveApp.createFolder(nombreCarpeta);

    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var url = 'https://drive.google.com/file/d/' + file.getId() + '/view';

    historial_(sesionTrabajador_(data, false), 'panel-registros', 'subirArchivoTrabajador',
      'Subió archivo: ' + nombre, nombre, file.getId(), 'Correcto');

    return ok_({ url: url, nombre: nombre, fileId: file.getId() });

  } catch (e) {
    return error_('Error al subir el archivo: ' + (e.message || String(e)));
  }
}
