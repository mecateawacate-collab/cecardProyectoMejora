function getMaterias_(e) {
  var ss = getSpreadsheet_();
  var sheetRegistros = ss.getSheetByName(CONFIG.SHEETS.REGISTROS);

  if (!sheetRegistros) {
    return json_({
      success: true,
      materias: []
    });
  }

  var lastRow = sheetRegistros.getLastRow();

  if (lastRow < 2) {
    return json_({
      success: true,
      materias: []
    });
  }

  // Columna G = Materia.
  var data = sheetRegistros.getRange(2, 7, lastRow - 1, 1).getDisplayValues();
  var materias = [];
  var vistos = {};

  for (var i = 0; i < data.length; i++) {
    var materia = String(data[i][0] || '').trim();

    if (!materia) {
      continue;
    }

    var clave = materia.toLowerCase();

    if (!vistos[clave]) {
      vistos[clave] = true;
      materias.push(materia);
    }
  }

  materias.sort(function(a, b) {
    return a.localeCompare(b);
  });

  return json_({
    success: true,
    materias: materias
  });
}


function getRegistros_(e) {
  var idExpedienteBuscar = String(getParam_(e, 'id_expediente') || '').trim();
  var tipoBuscar = String(getParam_(e, 'tipo') || '').trim();

  var ss = getSpreadsheet_();
  var sheetRegistros = ss.getSheetByName(CONFIG.SHEETS.REGISTROS);

  if (!sheetRegistros) {
    return json_({
      success: true,
      registros: []
    });
  }

  if (!idExpedienteBuscar || !tipoBuscar) {
    return json_({
      success: false,
      message: 'Falta id_expediente o tipo para cargar el historial.',
      registros: []
    });
  }

  var registrosData = sheetRegistros.getDataRange().getDisplayValues();
  var registros = [];

  for (var r = 1; r < registrosData.length; r++) {
    var fila = registrosData[r];

    var tipoFila = String(fila[3] || '').trim();
    var idExpedienteFila = String(fila[13] || '').trim();

    var codigo = fila[11] || '';
    var estado = normalizarEstadoLocal_(fila[12]);

    if (
      idExpedienteFila === idExpedienteBuscar &&
      tipoFila === tipoBuscar
    ) {
      if (estado === 'Pendiente') {
        continue;
      }

      registros.push({
        fechaEnvio: fila[0] || '',
        expediente: fila[1] || '',
        anio: fila[2] || '',
        tipo: fila[3] || '',
        parte: fila[4] || '',
        destinatario: fila[5] || '',
        materia: fila[6] || '',
        sumilla: fila[7] || '',
        pdf: fila[8] || '',
        word: fila[9] || '',
        anexo: fila[10] || '',
        codigo: codigo,
        estado: estado,
        id_expediente: idExpedienteFila,
        puedeAbrir: estado === 'Procesado'
      });
    }
  }

  registros.reverse();

  return json_({
    success: true,
    registros: registros
  });
}

function sendForm_(e) {
  var expediente = String(getParam_(e, 'expediente') || '').trim();
  var anio = String(getParam_(e, 'anio') || '').trim();
  var tipo = String(getParam_(e, 'tipo') || '').trim();
  var parte = String(getParam_(e, 'parte') || '').trim();
  var destinatario = String(getParam_(e, 'destinatario') || '').trim();
  var materia = String(getParam_(e, 'materia') || '').trim();
  var sumilla = String(getParam_(e, 'sumilla') || '').trim();
  var codigo = String(getParam_(e, 'codigo') || '').trim() || generarCodigoRegistro_(destinatario);
  var idExpediente = String(getParam_(e, 'id_expediente') || '').trim();

  if (!expediente || !anio || !tipo || !parte || !destinatario || !materia || !sumilla) {
    return json_({
      success: false,
      message: 'Faltan datos obligatorios para registrar el documento.'
    });
  }

  if (!idExpediente) {
    idExpediente = buscarIdExpediente_(expediente, anio, tipo);
  }

  var linkPdf = String(getParam_(e, 'link_pdf') || '').trim();
  var linkWord = String(getParam_(e, 'link_word') || '').trim();
  var linkAnexo = String(getParam_(e, 'link_anexo') || '').trim();

  var pdfBase64 = getParam_(e, 'pdf_base64');
  var pdfFilename = getParam_(e, 'pdf_filename');

  var wordBase64 = getParam_(e, 'word_base64');
  var wordFilename = getParam_(e, 'word_filename');

  var anexoBase64 = getParam_(e, 'anexo_base64');
  var anexoFilename = getParam_(e, 'anexo_filename');

  var anexoBase64List = getParam_(e, 'anexo_base64_list') || '[]';
  var anexoFilenameList = getParam_(e, 'anexo_filename_list') || '[]';

  var folder = getFolderMesActual_();

  var pdfUrl = saveFile_(folder, pdfBase64, pdfFilename, 'application/pdf');

  var wordMime = obtenerMimeWord_(wordFilename);
  var wordUrl = saveFile_(folder, wordBase64, wordFilename, wordMime);

  var anexoUrls = saveMultipleFiles_(
    folder,
    anexoBase64List,
    anexoFilenameList,
    anexoBase64,
    anexoFilename
  );

  var anexoUrl = anexoUrls.join(' | ');

  var data = {
    expediente: expediente,
    anio: anio,
    tipo: tipo,
    parte: parte,
    destinatario: destinatario,
    materia: materia,
    sumilla: sumilla,
    pdfUrl: pdfUrl,
    wordUrl: wordUrl,
    anexoUrl: anexoUrl,
    linkPdf: linkPdf,
    linkWord: linkWord,
    linkAnexo: linkAnexo,
    codigo: codigo,
    idExpediente: idExpediente
  };

  registrarEnvio_(data);

  try {
    enviarCorreoRegistro_(data);
  } catch (errCorreo) {
  }

  return json_({
    success: true,
    message: 'Formulario enviado con éxito',
    codigo: codigo
  });
}

function registrarEnvio_(data) {
  var ss = getSpreadsheet_();
  var sheetLog = ss.getSheetByName(CONFIG.SHEETS.REGISTROS);

  if (!sheetLog) {
    sheetLog = ss.insertSheet(CONFIG.SHEETS.REGISTROS);
  }

  asegurarCabeceraRegistros_(sheetLog);

  var pdfFinal = data.pdfUrl || data.linkPdf || '';
  var wordFinal = data.wordUrl || data.linkWord || '';
  var anexoFinal = combinarLinks_(data.anexoUrl, data.linkAnexo);

  // Fecha, Expediente, Año, Tipo, Parte, Destinatario, Materia, Sumilla,
  // Pdf, Word, Anexo, Codigo, Estado, Id_expediente.
  sheetLog.appendRow([
    new Date(),
    data.expediente,
    data.anio,
    data.tipo,
    data.parte,
    data.destinatario,
    data.materia,
    data.sumilla,
    pdfFinal,
    wordFinal,
    anexoFinal,
    data.codigo || '',
    'Pendiente',
    data.idExpediente || ''
  ]);
}

function asegurarCabeceraRegistros_(sheet) {
  var headers = [
    'Fecha de envío',
    'Expediente',
    'Año',
    'Tipo',
    'Parte que presenta el documento',
    'Destinatario',
    'Materia',
    'Sumilla',
    'Pdf',
    'Word',
    'Anexo',
    'Codigo',
    'Estado',
    'Id_expediente'
  ];

  var lastColumn = Math.max(sheet.getLastColumn(), headers.length);
  var actual = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
  var vacia = actual.join('').trim() === '';

  if (vacia) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }

  for (var i = 0; i < headers.length; i++) {
    if (!actual[i]) {
      sheet.getRange(1, i + 1).setValue(headers[i]);
    }
  }
}

function getFolderMesActual_() {
  var folderRoot = DriveApp.getFolderById(CONFIG.DRIVE_ROOT_ID);
  var date = new Date();

  var subFolderName =
    date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');

  var folders = folderRoot.getFoldersByName(subFolderName);

  return folders.hasNext()
    ? folders.next()
    : folderRoot.createFolder(subFolderName);
}

function saveFile_(folder, base64, filename, mimeType) {
  if (!base64 || !filename) return '';

  var cleanBase64 = String(base64);

  if (cleanBase64.indexOf(',') !== -1) {
    cleanBase64 = cleanBase64.split(',').pop();
  }

  var blob = Utilities.newBlob(
    Utilities.base64Decode(cleanBase64),
    mimeType || 'application/octet-stream',
    filename
  );

  var file = folder.createFile(blob);

  return file.getUrl();
}

function saveMultipleFiles_(folder, base64ListText, filenameListText, fallbackBase64, fallbackFilename) {
  var urls = [];

  try {
    var base64List = JSON.parse(base64ListText || '[]');
    var filenameList = JSON.parse(filenameListText || '[]');

    for (var i = 0; i < base64List.length; i++) {
      var base64 = base64List[i];
      var filename = filenameList[i] || 'anexo_' + (i + 1);

      var url = saveFile_(
        folder,
        base64,
        filename,
        'application/octet-stream'
      );

      if (url) {
        urls.push(url);
      }
    }
  } catch (err) {
    // Si falla el formato múltiple, intenta con el anexo antiguo.
  }

  if (urls.length === 0 && fallbackBase64 && fallbackFilename) {
    var fallbackUrl = saveFile_(
      folder,
      fallbackBase64,
      fallbackFilename,
      'application/octet-stream'
    );

    if (fallbackUrl) {
      urls.push(fallbackUrl);
    }
  }

  return urls;
}

function combinarLinks_(linkArchivo, linkExterno) {
  var links = [];

  if (linkArchivo) {
    links.push(linkArchivo);
  }

  if (linkExterno) {
    links.push(linkExterno);
  }

  return links.join(' | ');
}

function generarCodigoRegistro_(destinatario) {
  var fecha = new Date();
  var anio = String(fecha.getFullYear()).slice(-2);
  var mes = String(fecha.getMonth() + 1).padStart(2, '0');
  var dia = String(fecha.getDate()).padStart(2, '0');
  var base = String(destinatario || 'DOC')
    .replace(/[^A-Za-z]/g, '')
    .substring(0, 3)
    .toUpperCase() || 'DOC';

  var random = Math.random().toString(36).substring(2, 8).toUpperCase();

  return base + anio + mes + dia + '-' + random;
}

function enviarCorreoRegistro_(data) {
  if (!CONFIG.EMAIL_NOTIFICACION) {
    return;
  }

  var parteCorta = String(data.parte || '').trim();

  if (parteCorta.length > 45) {
    parteCorta = parteCorta.substring(0, 45) + '...';
  }

  var subject =
    'Nuevo envío - Parte: ' +
    parteCorta +
    ' - Exp. ' +
    data.expediente +
    ' - Código: ' +
    data.codigo;

  var body =
    'Se ha recibido un nuevo envío:\n\n' +
    'Parte: ' + data.parte + '\n' +
    'Código: ' + data.codigo + '\n' +
    'Expediente: ' + data.expediente + '\n' +
    'Año: ' + data.anio + '\n' +
    'Tipo: ' + data.tipo + '\n' +
    'Destinatario: ' + data.destinatario + '\n' +
    'Materia: ' + data.materia + '\n' +
    'Sumilla: ' + data.sumilla + '\n\n' +
    'Archivos en Drive:\n' +
    '- PDF: ' + data.pdfUrl + '\n' +
    '- Word: ' + data.wordUrl + '\n' +
    '- Anexo: ' + data.anexoUrl + '\n\n' +
    'Enlaces del usuario:\n' +
    '- PDF: ' + data.linkPdf + '\n' +
    '- Word: ' + data.linkWord + '\n' +
    '- Anexo: ' + data.linkAnexo;

  MailApp.sendEmail(CONFIG.EMAIL_NOTIFICACION, subject, body);
}

function buscarIdExpediente_(expediente, anio, tipo) {
  var sheet = getSheet_(CONFIG.SHEETS.EXPEDIENTES);

  if (!sheet) {
    return '';
  }

  var data = sheet.getDataRange().getDisplayValues();
  var expedienteBuscar = normalizarExpediente_(expediente);
  var anioBuscar = String(anio || '').trim();
  var tipoBuscar = String(tipo || '').trim();

  for (var i = 1; i < data.length; i++) {
    if (
      normalizarExpediente_(data[i][0]) === expedienteBuscar &&
      String(data[i][1] || '').trim() === anioBuscar &&
      String(data[i][2] || '').trim() === tipoBuscar
    ) {
      return data[i][8] || '';
    }
  }

  return '';
}
