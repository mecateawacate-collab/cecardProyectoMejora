function getSpreadsheet_() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function getSheet_(sheetName) {
  return getSpreadsheet_().getSheetByName(sheetName);
}

function getParam_(e, key) {
  if (e && e.parameter && e.parameter[key] !== undefined) {
    return e.parameter[key];
  }

  if (e && e.postData && e.postData.contents) {
    try {
      var data = JSON.parse(e.postData.contents);

      if (data[key] !== undefined) {
        return data[key];
      }
    } catch (err) {}
  }

  return '';
}

function getPayload_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      var data = JSON.parse(e.postData.contents);
      return data || {};
    } catch (err) {
      return {};
    }
  }

  if (e && e.parameter) {
    return e.parameter;
  }

  return {};
}

function normalizarExpediente_(valor) {
  var texto = String(valor || '').trim();

  if (/^\d+$/.test(texto)) {
    return String(Number(texto));
  }

  return texto;
}

function normalizarEstadoLocal_(valor) {
  var estado = String(valor || '').trim();

  if (!estado) {
    return 'Pendiente';
  }

  var lower = estado.toLowerCase();

  if (lower === 'pendiente') return 'Pendiente';
  if (lower === 'procesado') return 'Procesado';
  if (lower === 'revision' || lower === 'revisión') return 'Revision';
  if (lower === 'observado') return 'Observado';
  if (lower === 'rechazado') return 'Rechazado';

  return estado;
}

function obtenerMimeWord_(filename) {
  var nombre = String(filename || '').toLowerCase();

  if (nombre.endsWith('.doc')) {
    return 'application/msword';
  }

  return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
}
