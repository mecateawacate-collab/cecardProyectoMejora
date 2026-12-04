/** Presentacion de solicitudes: oficinas, PDF y hoja mesa. */
function getOficinas_() {
  var oficinas = [
    { oficina: 'Conciliación', sigla: 'CONC' },
    { oficina: 'Centro de Formación Académica_CFA', sigla: 'CFA' },
    { oficina: 'Arbitraje', sigla: 'ARB' },
    { oficina: 'Junta de Prevención y Resolución de Disputas', sigla: 'JPRD' }
  ];
  return { success: true, ok: true, oficinas: oficinas, data: oficinas };
}

function submitSolicitud_(data) {
  var requerido = ['nombre', 'email', 'destinatario', 'asunto'];
  for (var i = 0; i < requerido.length; i++) if (!texto_(data[requerido[i]])) return error_('Falta el campo obligatorio: ' + requerido[i] + '.');
  var destinosPermitidos = getOficinas_().oficinas.map(function(x) { return x.oficina; });
  if (destinosPermitidos.indexOf(texto_(data.destinatario)) < 0) return error_('El destinatario seleccionado no es valido.');
  if (!validarSelloCorreo_(data.email, data.selloCorreo, false)) return error_('Verifique su correo electronico antes de enviar la solicitud.');
  var codigo = texto_(data.codigo) || codigoSolicitud_(data.destinatario);
  var existente = buscarFila_(CECARD_CONFIG.HOJAS.SOLICITUDES, 'codigo', codigo);
  if (existente) {
    return { success: true, ok: true, codigo: codigo, idSolicitud: campo_(existente, 'idSolicitud'), fecha: campo_(existente, 'fecha'), confirmacionCorreo: 'ya-procesada', message: 'La solicitud ya había sido registrada correctamente.' };
  }
  var archivo = guardarBase64_('solicitudes', data.pdf_base64, data.pdf_filename, 'application/pdf');
  var pdf = archivo.url || texto_(data.link_pdf || data.pdf);
  if (!pdf) return error_('Adjunte un PDF o indique un enlace válido.');
  var nuevo = {
    idSolicitud: id_('SOL'), fecha: fechaAhora_(), codigo: codigo, nombre: texto_(data.nombre),
    tipoDoc: texto_(data.tipo_doc || data.tipoDoc), numDoc: texto_(data.num_doc || data.numDoc),
    email: texto_(data.email), telefono: texto_(data.telefono), destinatario: texto_(data.destinatario),
    asunto: texto_(data.asunto), pdf: pdf, pdfId: archivo.id, estado: 'Pendiente',
    revisadoPorId: '', revisadoPor: '', fechaRevision: '', observaciones: ''
  };
  var duplicado = null;
  conBloqueo_(function() {
    invalidarTabla_(CECARD_CONFIG.HOJAS.SOLICITUDES, false);
    duplicado = buscarFila_(CECARD_CONFIG.HOJAS.SOLICITUDES, 'codigo', codigo);
    if (!duplicado) agregar_(CECARD_CONFIG.HOJAS.SOLICITUDES, nuevo);
  });
  if (duplicado) {
    return { success: true, ok: true, codigo: codigo, idSolicitud: campo_(duplicado, 'idSolicitud'), fecha: campo_(duplicado, 'fecha'), confirmacionCorreo: 'ya-procesada', message: 'La solicitud ya había sido registrada correctamente.' };
  }
  validarSelloCorreo_(nuevo.email, data.selloCorreo, true);
  historial_(null, 'presentacion-solicitudes', 'submitSolicitud', 'Crear', 'solicitud', nuevo.idSolicitud, 'Código ' + codigo, 'Correcto');
  var confirmacionCorreo = 'desactivada';
  if (seguridadActiva_('confirmarCorreoSolicitud') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nuevo.email)) {
    try {
      enviarConfirmacionSolicitud_(nuevo);
      confirmacionCorreo = 'enviada';
    } catch (correoError) {
      confirmacionCorreo = 'fallida';
      historial_(null, 'presentacion-solicitudes', 'enviarConfirmacionSolicitud', 'Enviar correo', 'solicitud', nuevo.idSolicitud, correoError.message, 'Fallido');
    }
  }
  enviarCorreoInformativoSeguro_('solicitud', {
    id: nuevo.idSolicitud,
    nombre: nuevo.nombre,
    tipoDoc: nuevo.tipoDoc,
    numDoc: nuevo.numDoc,
    email: nuevo.email,
    telefono: nuevo.telefono,
    destinatario: nuevo.destinatario,
    asunto: nuevo.asunto,
    codigo: nuevo.codigo,
    pdfUrl: archivo.url,
    linkPdf: texto_(data.link_pdf || data.pdf)
  });
  return { success: true, ok: true, codigo: codigo, idSolicitud: nuevo.idSolicitud, fecha: new Date().toLocaleString('es-PE'), confirmacionCorreo: confirmacionCorreo, message: 'Solicitud enviada correctamente.' };
}

function enviarConfirmacionSolicitud_(solicitud) {
  var asunto = 'Confirmación de solicitud CECARD - ' + solicitud.codigo;
  var texto = 'Hola ' + solicitud.nombre + ',\n\nCECARD recibió correctamente su solicitud.\n\nCódigo: ' + solicitud.codigo + '\nDestinatario: ' + solicitud.destinatario + '\nAsunto: ' + solicitud.asunto + '\n\nConserve este código como constancia de envío.\n\nCECARD';
  var html = '<p>Hola <strong>' + escaparHtmlCorreo_(solicitud.nombre) + '</strong>,</p><p>CECARD recibió correctamente su solicitud.</p><p><strong>Código:</strong> ' + escaparHtmlCorreo_(solicitud.codigo) + '<br><strong>Destinatario:</strong> ' + escaparHtmlCorreo_(solicitud.destinatario) + '<br><strong>Asunto:</strong> ' + escaparHtmlCorreo_(solicitud.asunto) + '</p><p>Conserve este código como constancia de envío.</p><p>CECARD</p>';
  MailApp.sendEmail({ to: solicitud.email, subject: asunto, body: texto, htmlBody: html, name: 'CECARD' });
  historial_(null, 'presentacion-solicitudes', 'enviarConfirmacionSolicitud', 'Enviar correo', 'solicitud', solicitud.idSolicitud, solicitud.email, 'Correcto');
}

function escaparHtmlCorreo_(valor) {
  return texto_(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function codigoSolicitud_(destinatario) {
  var oficinas = getOficinas_().oficinas;
  var sigla = 'GEN';
  oficinas.some(function(o) { if (lower_(o.oficina) === lower_(destinatario)) { sigla = texto_(o.sigla) || 'GEN'; return true; } return false; });
  var d = new Date();
  return sigla.toUpperCase() + String(d.getFullYear()).slice(-2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

function getSolicitudesAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var items = tabla_(CECARD_CONFIG.HOJAS.SOLICITUDES, true).filas.map(function(r) {
    return {
      idSolicitud: campo_(r, 'idSolicitud'), fecha: campo_(r, 'fecha'), codigo: campo_(r, 'codigo'), nombre: campo_(r, 'nombre'),
      tipoDoc: campo_(r, ['tipoDoc', 'tipo_doc']), numDoc: campo_(r, ['numDoc', 'num_doc']), email: campo_(r, 'email'), telefono: campo_(r, 'telefono'),
      destinatario: campo_(r, 'destinatario'), asunto: campo_(r, 'asunto'), pdf: campo_(r, ['pdf', 'linkPdf', 'link_pdf']), pdfId: campo_(r, 'pdfId'),
      estado: campo_(r, 'estado', 'Pendiente'), revisadoPorId: campo_(r, 'revisadoPorId'), revisadoPor: campo_(r, 'revisadoPor'),
      fechaRevision: campo_(r, 'fechaRevision'), observaciones: campo_(r, 'observaciones'), _fila: r._fila
    };
  });
  items.reverse();
  return ok_(items);
}

function actualizarSolicitudAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var fila = buscarSolicitud_(data);
  if (!fila) return error_('No se encontró la solicitud.');
  var idSolicitud = campo_(fila, 'idSolicitud') || id_('SOL');
  var estado = texto_(data.estado) || 'En revisión';
  if (['Pendiente', 'En revisión', 'Aprobada', 'Rechazada'].indexOf(estado) < 0) return error_('Estado de solicitud inválido.');
  actualizarFila_(CECARD_CONFIG.HOJAS.SOLICITUDES, fila._fila, {
    idSolicitud: idSolicitud, estado: estado, revisadoPorId: s.id, revisadoPor: s.nombre,
    fechaRevision: fechaAhora_(), observaciones: texto_(data.observaciones)
  });
  historial_(s, 'panel-solicitudes', 'actualizarSolicitud', 'Actualizar estado', 'solicitud', idSolicitud, estado, 'Correcto');
  return ok_({ idSolicitud: idSolicitud, estado: estado }, 'Solicitud actualizada.');
}

function buscarSolicitud_(data) {
  var t = tabla_(CECARD_CONFIG.HOJAS.SOLICITUDES, true);
  var id = texto_(data.idSolicitud), codigo = texto_(data.codigo), fila = Number(data.rowNumber || data._fila || 0);
  return t.filas.filter(function(r) { return (id && campo_(r, 'idSolicitud') === id) || (codigo && campo_(r, 'codigo') === codigo) || (fila && r._fila === fila); })[0] || null;
}
