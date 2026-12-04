/** Mesa de Partes: formulario autenticado de documentos del expediente. */
function getMaterias_() {
  var base = ['Petición', 'Contestación', 'Recurso', 'Alegatos', 'Medios probatorios', 'Otros'];
  var vistos = {};
  tabla_(CECARD_CONFIG.HOJAS.REGISTROS, true).filas.forEach(function(r) { var m = campo_(r, 'materia'); if (m) vistos[lower_(m)] = m; });
  base.forEach(function(m) { vistos[lower_(m)] = vistos[lower_(m)] || m; });
  var materias = Object.keys(vistos).map(function(k) { return vistos[k]; }).sort();
  return { success: true, ok: true, materias: materias, data: materias };
}

function enviarRegistro_(data) {
  if (!texto_(data.tokenExpediente) && texto_(data.token)) {
    return crearRegistroAdmin_(data);
  }
  var exp = sesionExpediente_(data);
  var codigo = texto_(data.codigo) || codigoRegistro_();
  var existente = buscarFila_(CECARD_CONFIG.HOJAS.REGISTROS, 'codigo', codigo);
  if (existente) {
    if (!mismoExpediente_(existente, exp)) return error_('El código del envío ya pertenece a otro expediente. Recargue la página e inténtelo nuevamente.');
    return { success: true, ok: true, codigo: codigo, idRegistro: campo_(existente, 'idRegistro'), yaProcesado: true, message: 'El documento ya había sido registrado correctamente.' };
  }
  var emisor = exp.emisor, receptor = exp.receptor;
  if (exp.legado) {
    emisor = texto_(data.parte || data.emisor);
    var permitidos = obtenerPartesExpediente_(exp);
    if (emisor !== permitidos.demandante && emisor !== permitidos.demandado) return error_('La parte seleccionada no pertenece al expediente.');
    receptor = emisor === permitidos.demandante ? permitidos.demandado : permitidos.demandante;
  }
  var materia = texto_(data.materia), sumilla = texto_(data.sumilla);
  if (!emisor || !receptor || !materia || !sumilla) return error_('Faltan datos obligatorios del documento.');
  var pdf = guardarBase64_('registros', data.pdf_base64, data.pdf_filename, 'application/pdf');
  var word = guardarBase64_('registros', data.word_base64, data.word_filename, /\.doc$/i.test(texto_(data.word_filename)) ? 'application/msword' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  var anexos = [];
  try {
    var bases = JSON.parse(data.anexo_base64_list || '[]'), nombres = JSON.parse(data.anexo_filename_list || '[]');
    for (var i = 0; i < bases.length; i++) anexos.push(guardarBase64_('registros', bases[i], nombres[i] || ('anexo-' + (i + 1)), 'application/octet-stream').url);
  } catch (ignorado) {}
  if (!anexos.length && texto_(data.anexo_base64)) anexos.push(guardarBase64_('registros', data.anexo_base64, data.anexo_filename, 'application/octet-stream').url);
  var idRegistro = id_('REG');
  var duplicado = null;
  conBloqueo_(function() {
    invalidarTabla_(CECARD_CONFIG.HOJAS.REGISTROS, false);
    duplicado = buscarFila_(CECARD_CONFIG.HOJAS.REGISTROS, 'codigo', codigo);
    if (duplicado) return;
    agregar_(CECARD_CONFIG.HOJAS.REGISTROS, {
      idRegistro: idRegistro, fechaEnvio: fechaAhora_(), idExpediente: exp.idExpediente, nroExpediente: exp.nroExpediente,
      anio: exp.anio, tipo: exp.tipo, emisor: emisor, receptor: receptor, materia: materia, sumilla: sumilla,
      pdf: pdf.url || texto_(data.link_pdf), word: word.url || texto_(data.link_word), anexo: anexos.join(' | ') || texto_(data.link_anexo),
      codigo: codigo, estado: 'Pendiente', responsableRevisionId: '', responsableRevision: '', fechaRevision: ''
    });
  });
  if (duplicado) return { success: true, ok: true, codigo: codigo, idRegistro: campo_(duplicado, 'idRegistro'), yaProcesado: true, message: 'El documento ya había sido registrado correctamente.' };
  historial_({ id: exp.idExpediente, nombre: emisor }, 'mesa-partes', 'enviarRegistro', 'Crear', 'registro', idRegistro, codigo, 'Correcto');
  enviarCorreoInformativoSeguro_('mesa-partes', {
    id: idRegistro,
    expediente: exp.nroExpediente,
    anio: exp.anio,
    tipo: exp.tipo,
    parte: emisor,
    destinatario: receptor,
    materia: materia,
    sumilla: sumilla,
    codigo: codigo,
    pdfUrl: pdf.url,
    wordUrl: word.url,
    anexoUrl: anexos.join(' | '),
    linkPdf: texto_(data.link_pdf),
    linkWord: texto_(data.link_word),
    linkAnexo: texto_(data.link_anexo)
  });
  return { success: true, ok: true, codigo: codigo, idRegistro: idRegistro, message: 'Documento enviado. Quedó pendiente de revisión.' };
}

function obtenerPartesExpediente_(exp) {
  var r = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.filter(function(x) { return mismoExpediente_(x, exp); })[0];
  return { demandante: r ? campo_(r, 'demandante') : '', demandado: r ? campo_(r, 'demandado') : '' };
}

function codigoRegistro_() {
  var d = new Date();
  return 'EXP' + String(d.getFullYear()).slice(-2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}
