/**
 * seguimiento.gs
 * Funciones del login de seguimiento.
 * Lee la hoja Expedientes y valida el acceso del expediente.
 */

function loginExpediente_(e) {
  var expediente = normalizarExpediente_(getParam_(e, 'expediente'));
  var anio = String(getParam_(e, 'anio') || '').trim();
  var tipo = String(getParam_(e, 'tipo') || '').trim();
  var pass = String(getParam_(e, 'pass') || '').trim();

  var sheet = getSheet_(CONFIG.SHEETS.EXPEDIENTES);

  if (!sheet) {
    return json_({
      success: false,
      message: 'No existe la hoja Expedientes'
    });
  }

  // getDisplayValues conserva lo que ves en la hoja: 05, 02, etc.
  var data = sheet.getDataRange().getDisplayValues();

  for (var i = 1; i < data.length; i++) {
    var rowExpediente = normalizarExpediente_(data[i][0]);
    var rowAnio = String(data[i][1] || '').trim();
    var rowTipo = String(data[i][2] || '').trim();
    var rowPass = String(data[i][5] || '').trim();
    var rowEstado = String(data[i][6] || '').trim();

    if (
      rowExpediente === expediente &&
      rowAnio === anio &&
      rowTipo === tipo &&
      rowPass === pass
    ) {
      if (rowEstado.toLowerCase() === 'inactivo') {
        return json_({
          success: false,
          message: 'Usted no tiene permiso para acceder a esta página'
        });
      }

      return json_({
        success: true,
        expediente: data[i][0],
        anio: data[i][1],
        tipo: data[i][2],
        demandante: data[i][3],
        demandado: data[i][4],
        estado: data[i][6],
        tribunal: data[i][7] || '',
        id_expediente: data[i][8] || ''
      });
    }
  }

  return json_({
    success: false,
    message: 'Credenciales inválidas'
  });
}

function getTipos_(e) {
  var sheet = getSheet_(CONFIG.SHEETS.EXPEDIENTES);

  if (!sheet) {
    return json_({
      success: false,
      message: 'No existe la hoja Expedientes'
    });
  }

  var lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return json_({
      success: true,
      tipos: []
    });
  }

  // Columna C = Tipo.
  var data = sheet.getRange(2, 3, lastRow - 1, 1).getDisplayValues();
  var tipos = [];
  var vistos = {};

  for (var i = 0; i < data.length; i++) {
    var tipo = String(data[i][0] || '').trim();

    if (!tipo) {
      continue;
    }

    if (!vistos[tipo]) {
      vistos[tipo] = true;
      tipos.push(tipo);
    }
  }

  tipos.sort(function(a, b) {
    return a.localeCompare(b);
  });

  return json_({
    success: true,
    tipos: tipos
  });
}
