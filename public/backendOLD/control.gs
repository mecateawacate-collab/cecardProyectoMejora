function getResumenControl_(e) {
  var sheet = getSheet_(CONFIG.SHEETS.REGISTROS);
  var data = sheet.getDataRange().getDisplayValues();

  var resumen = {
    total: 0,
    pendientes: 0,
    revision: 0,
    procesados: 0,
    observados: 0,
    rechazados: 0
  };

  for (var i = 1; i < data.length; i++) {
    var estado = normalizarEstadoLocal_(data[i][12]);

    resumen.total++;

    if (estado === 'Pendiente') resumen.pendientes++;
    if (estado === 'Revision') resumen.revision++;
    if (estado === 'Procesado') resumen.procesados++;
    if (estado === 'Observado') resumen.observados++;
    if (estado === 'Rechazado') resumen.rechazados++;
  }

  return json_({
    success: true,
    resumen: resumen
  });
}