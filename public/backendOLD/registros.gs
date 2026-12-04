function getRegistrosAdmin_(e) {
  var sheet = getSheet_(CONFIG.SHEETS.REGISTROS);
  var data = sheet.getDataRange().getDisplayValues();
  var registros = [];

  for (var i = 1; i < data.length; i++) {
    var fila = data[i];

    registros.push({
      rowNumber: i + 1,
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
      codigo: fila[11] || '',
      estado: normalizarEstadoLocal_(fila[12]),
      id_expediente: fila[13] || ''
    });
  }

  registros.reverse();

  return json_({
    success: true,
    registros: registros
  });
}

function actualizarEstadoRegistro_(e) {
  var rowNumber = Number(getParam_(e, 'rowNumber') || 0);
  var estado = String(getParam_(e, 'estado') || '').trim();

  if (!rowNumber || rowNumber < 2) {
    return json_({
      success: false,
      message: 'Fila inválida.'
    });
  }

  if (!estadoPermitidoRegistro_(estado)) {
    return json_({
      success: false,
      message: 'Estado inválido.'
    });
  }

  var sheet = getSheet_(CONFIG.SHEETS.REGISTROS);
  var lastRow = sheet.getLastRow();

  if (rowNumber > lastRow) {
    return json_({
      success: false,
      message: 'La fila no existe.'
    });
  }

  sheet.getRange(rowNumber, 13).setValue(estado);

  return json_({
    success: true,
    message: 'Estado actualizado correctamente.',
    rowNumber: rowNumber,
    estado: estado
  });
}

function estadoPermitidoRegistro_(estado) {
  var estados = {
    Pendiente: true,
    Revision: true,
    Procesado: true,
    Observado: true,
    Rechazado: true
  };

  return estados[estado] === true;
}