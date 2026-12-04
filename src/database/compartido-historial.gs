/** Registro central de auditoria. Los fallos del historial nunca rompen la accion principal. */
function historial_(sesion, interfaz, funcion, accion, entidad, entidadId, detalle, resultado) {
  try {
    agregar_(CECARD_CONFIG.HOJAS.HISTORIAL, {
      idHistorial: id_('HIS'),
      fechaHora: fechaAhora_(),
      usuarioId: texto_(sesion && sesion.id),
      responsable: texto_(sesion && (sesion.nombre || sesion.user)) || 'Publico',
      interfaz: interfaz,
      funcion: funcion,
      accion: accion,
      entidad: entidad,
      entidadId: texto_(entidadId),
      detalle: texto_(detalle).substring(0, 2000),
      resultado: resultado || 'Correcto'
    });
  } catch (ignorado) {}
}

function listarHistorial_(limite) {
  var n = Math.max(1, Math.min(Math.floor(Number(limite)) || 200, 1000));
  var t = estructuraTabla_(CECARD_CONFIG.HOJAS.HISTORIAL, true), fin = t.hoja.getLastRow();
  if (fin < 2 || !t.cabeceras.length) return [];
  var inicio = Math.max(2, fin - n + 1);
  return t.hoja.getRange(inicio, 1, fin - inicio + 1, t.cabeceras.length).getDisplayValues().map(function(row, i) {
    var r = { _fila: inicio + i };
    t.cabeceras.forEach(function(h, c) { r[h] = valor_(row[c]); });
    return r;
  }).reverse();
}
