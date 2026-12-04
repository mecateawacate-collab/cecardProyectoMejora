/** Correos internos al completar formularios. Conserva el formato del backend anterior. */
function correoInformes_() {
  var props = PropertiesService.getScriptProperties();
  return texto_(props.getProperty('EMAIL_INFORMES') || CECARD_CONFIG.EMAIL_INFORMES);
}

function enviarCorreoInformativoSeguro_(tipo, data) {
  if (!seguridadActiva_('enviarCorreosInformativos')) return 'desactivado';
  try {
    if (tipo === 'mesa-partes') enviarCorreoInformativoMesa_(data);
    else if (tipo === 'solicitud') enviarCorreoInformativoSolicitud_(data);
    else throw new Error('Tipo de correo informativo no válido.');
    historial_(null, tipo === 'mesa-partes' ? 'mesa-partes' : 'presentacion-solicitudes', 'enviarCorreoInformativo', 'Enviar correo', tipo, data.id || data.codigo, correoInformes_(), 'Correcto');
    return 'enviado';
  } catch (correoError) {
    historial_(null, tipo === 'mesa-partes' ? 'mesa-partes' : 'presentacion-solicitudes', 'enviarCorreoInformativo', 'Enviar correo', tipo, data.id || data.codigo, correoError && correoError.message ? correoError.message : String(correoError), 'Fallido');
    return 'fallido';
  }
}

function enviarCorreoInformativoMesa_(data) {
  var destino = correoInformes_();
  if (!destino) throw new Error('No se configuró el correo de informes.');
  var parteCorta = texto_(data.parte);
  if (parteCorta.length > 45) parteCorta = parteCorta.substring(0, 45) + '...';
  var subject = 'Nuevo envío - Parte: ' + parteCorta + ' - Exp. ' + texto_(data.expediente) + ' - Código: ' + texto_(data.codigo);
  var body =
    'Se ha recibido un nuevo envío:\n\n' +
    'Parte: ' + texto_(data.parte) + '\n' +
    'Código: ' + texto_(data.codigo) + '\n' +
    'Expediente: ' + texto_(data.expediente) + '\n' +
    'Año: ' + texto_(data.anio) + '\n' +
    'Tipo: ' + texto_(data.tipo) + '\n' +
    'Destinatario: ' + texto_(data.destinatario) + '\n' +
    'Materia: ' + texto_(data.materia) + '\n' +
    'Sumilla: ' + texto_(data.sumilla) + '\n\n' +
    'Archivos en Drive:\n' +
    '- PDF: ' + texto_(data.pdfUrl) + '\n' +
    '- Word: ' + texto_(data.wordUrl) + '\n' +
    '- Anexo: ' + texto_(data.anexoUrl) + '\n\n' +
    'Enlaces del usuario:\n' +
    '- PDF: ' + texto_(data.linkPdf) + '\n' +
    '- Word: ' + texto_(data.linkWord) + '\n' +
    '- Anexo: ' + texto_(data.linkAnexo);
  MailApp.sendEmail(destino, subject, body);
}

function enviarCorreoInformativoSolicitud_(data) {
  var destino = correoInformes_();
  if (!destino) throw new Error('No se configuró el correo de informes.');
  var nombreCorto = texto_(data.nombre);
  if (nombreCorto.length > 45) nombreCorto = nombreCorto.substring(0, 45) + '...';
  var subject = 'Nuevo envío - Solicitante: ' + nombreCorto + ' - Código: ' + texto_(data.codigo);
  var body =
    'Se ha recibido un nuevo envío:\n\n' +
    'Solicitante: ' + texto_(data.nombre) + '\n' +
    'Código: ' + texto_(data.codigo) + '\n' +
    'Tipo de documento: ' + texto_(data.tipoDoc) + '\n' +
    'Número de documento: ' + texto_(data.numDoc) + '\n' +
    'Correo: ' + texto_(data.email) + '\n' +
    'Teléfono: ' + texto_(data.telefono) + '\n' +
    'Destinatario: ' + texto_(data.destinatario) + '\n' +
    'Asunto: ' + texto_(data.asunto) + '\n\n' +
    'Archivos en Drive:\n' +
    '- PDF: ' + texto_(data.pdfUrl) + '\n\n' +
    'Enlaces del usuario:\n' +
    '- PDF: ' + texto_(data.linkPdf);
  MailApp.sendEmail(destino, subject, body);
}
