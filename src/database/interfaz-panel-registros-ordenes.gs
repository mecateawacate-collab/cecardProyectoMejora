/**
 * Interfaz Panel Registros — Órdenes de Secretaría
 * Operaciones CRUD y subida de archivos para la hoja "ordenes".
 *
 * Columnas:
 * idOrden | idExpediente | nroOrden | fechaOrden | tipo | descripcion | resoluciones | archivoPDF | estado | creadoPor | rechaRegistro
 */

function coincideExpedienteOrden_(r, exp) {
  var idFila = texto_(campo_(r, ['idExpediente', 'id_expediente']));
  var idExp = texto_(campo_(exp, ['idExpediente', 'id_expediente']));

  if (idFila && idExp) {
    // Normalizar quitando comas (ej. "9,999" -> "9999"), puntos o espacios que Google Sheets coloca
    var normFila = String(idFila).replace(/[,.\s]/g, '').trim().toLowerCase();
    var normExp  = String(idExp).replace(/[,.\s]/g, '').trim().toLowerCase();
    if (normFila === normExp || idFila === idExp) return true;
  }

  // Respaldo por número y año de expediente si estuvieran presentes
  var nroFila = normalizarNumeroExpediente_(campo_(r, ['nroExpediente', 'expediente']));
  var anioFila = texto_(campo_(r, 'anio'));
  var nroExp = normalizarNumeroExpediente_(campo_(exp, ['nroExpediente', 'expediente']));
  var anioExp = texto_(campo_(exp, 'anio'));

  if (nroFila && anioFila && nroExp && anioExp) {
    return nroFila === nroExp && anioFila === anioExp;
  }

  return false;
}

function carpetaOrdenes_() {
  var raiz = carpetaRaiz_();
  return cecardObtenerOCrearCarpeta_(raiz, 'ordenes');
}

function ordenSalida_(r) {
  return {
    idOrden:       campo_(r, 'idOrden'),
    rowNumber:     r._fila,
    idExpediente:  campo_(r, 'idExpediente'),
    nroOrden:      campo_(r, 'nroOrden'),
    fechaOrden:    campo_(r, 'fechaOrden'),
    tipo:          campo_(r, 'tipo'),
    descripcion:   campo_(r, 'descripcion'),
    resoluciones:  campo_(r, 'resoluciones'),
    archivoPDF:    campo_(r, 'archivoPDF'),
    estado:        campo_(r, 'estado') || 'Vigente',
    creadoPor:     campo_(r, 'creadoPor'),
    rechaRegistro: campo_(r, ['rechaRegistro', 'fechaRegistro']),
    fechaRegistro: campo_(r, ['rechaRegistro', 'fechaRegistro'])
  };
}

function getOrdenesAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente);
  if (!idExpediente) return error_('Indique el idExpediente.');

  var exp = expedientePorId_(idExpediente);
  if (!exp) return error_('Expediente no encontrado.');

  var filas = tabla_(CECARD_CONFIG.HOJAS.ORDENES, true).filas.filter(function(r) {
    return coincideExpedienteOrden_(r, exp);
  });

  filas.reverse();

  var items = filas.map(ordenSalida_);
  return ok_(items);
}

function crearOrden_(data) {
  var s = sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente);
  var exp = expedientePorId_(idExpediente);
  if (!exp) return error_('Expediente no encontrado.');

  var nroOrden = texto_(data.nroOrden);
  if (!nroOrden) return error_('El número de orden es obligatorio.');

  var tipo = texto_(data.tipo);
  var descripcion = texto_(data.descripcion);

  var estadosValidos = ['Vigente', 'Archivada', 'Anulada'];
  var estado = texto_(data.estado) || 'Vigente';
  if (estadosValidos.indexOf(estado) < 0) return error_('Estado inválido.');

  var archivoPDF = texto_(data.archivoPDF);
  var idOrden = id_('ORD');
  var ahora = fechaAhora_();

  var fila = {
    idOrden:       idOrden,
    idExpediente:  idExpediente,
    nroOrden:      nroOrden,
    fechaOrden:    texto_(data.fechaOrden) || texto_(data.fecha) || ahora,
    tipo:          tipo,
    descripcion:   descripcion,
    resoluciones:  texto_(data.resoluciones),
    archivoPDF:    archivoPDF,
    estado:        estado,
    creadoPor:     s.nombre || s.user || 'Administrador',
    fechaRegistro: ahora,
    rechaRegistro: ahora
  };

  invalidarTabla_(CECARD_CONFIG.HOJAS.ORDENES, true);
  agregar_(CECARD_CONFIG.HOJAS.ORDENES, fila);
  invalidarTabla_(CECARD_CONFIG.HOJAS.ORDENES, true);

  historial_(s, 'panel-registros', 'crearOrden', 'Crear orden de secretaría',
    'expediente', idExpediente, nroOrden + ' - ' + tipo, 'Correcto');

  return ok_({ idOrden: idOrden, archivoPDF: archivoPDF }, 'Orden creada correctamente.');
}

function actualizarOrden_(data) {
  var s = sesionTrabajador_(data, false);
  var idOrden = texto_(data.idOrden);
  if (!idOrden) return error_('Indique el idOrden.');

  var fila = buscarFila_(CECARD_CONFIG.HOJAS.ORDENES, 'idOrden', idOrden);
  if (!fila) return error_('Orden no encontrada.');

  var cambios = {};

  if (data.nroOrden !== undefined) {
    var nroOrden = texto_(data.nroOrden);
    if (!nroOrden) return error_('El número de orden no puede estar vacío.');
    cambios.nroOrden = nroOrden;
  }

  if (data.tipo !== undefined) {
    cambios.tipo = texto_(data.tipo);
  }

  if (data.descripcion !== undefined) {
    cambios.descripcion = texto_(data.descripcion);
  }

  if (data.resoluciones !== undefined) cambios.resoluciones = texto_(data.resoluciones);
  if (data.fechaOrden !== undefined)   cambios.fechaOrden = texto_(data.fechaOrden);

  if (data.estado !== undefined) {
    var estadosValidos = ['Vigente', 'Archivada', 'Anulada'];
    var estado = texto_(data.estado);
    if (estadosValidos.indexOf(estado) < 0) return error_('Estado inválido.');
    cambios.estado = estado;
  }

  if (data.archivoPDF !== undefined) {
    cambios.archivoPDF = texto_(data.archivoPDF);
  }

  actualizarFila_(CECARD_CONFIG.HOJAS.ORDENES, fila._fila, cambios);
  invalidarTabla_(CECARD_CONFIG.HOJAS.ORDENES, true);

  historial_(s, 'panel-registros', 'actualizarOrden', 'Editar orden de secretaría',
    'orden', idOrden, cambios.nroOrden || campo_(fila, 'nroOrden'), 'Correcto');

  return ok_({ idOrden: idOrden }, 'Orden actualizada correctamente.');
}

function eliminarOrden_(data) {
  var s = sesionTrabajador_(data, false);
  var idOrden = texto_(data.idOrden);
  if (!idOrden) return error_('Indique el idOrden.');

  var fila = buscarFila_(CECARD_CONFIG.HOJAS.ORDENES, 'idOrden', idOrden);
  if (!fila) return error_('Orden no encontrada.');

  var nroOrden = campo_(fila, 'nroOrden');
  var idExpediente = campo_(fila, 'idExpediente');

  eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.ORDENES, fila._fila);
  invalidarTabla_(CECARD_CONFIG.HOJAS.ORDENES, true);

  historial_(s, 'panel-registros', 'eliminarOrden', 'Eliminar orden de secretaría',
    'expediente', idExpediente, nroOrden, 'Correcto');

  return ok_(null, 'Orden eliminada correctamente.');
}

function subirArchivoOrden_(data) {
  sesionTrabajador_(data, false);

  var nombre   = texto_(data.nombre);
  var base64   = texto_(data.base64);
  var mimeType = texto_(data.mimeType) || 'application/pdf';

  if (!nombre) return error_('Nombre de archivo requerido.');
  if (!base64) return error_('Contenido del archivo requerido.');

  try {
    var bytes = Utilities.base64Decode(base64);
    var blob  = Utilities.newBlob(bytes, mimeType, nombre);

    // Guardar en la subcarpeta 'ordenes/' dentro del Drive principal del CECARD
    var folder = carpetaOrdenes_();

    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var url = 'https://drive.google.com/file/d/' + file.getId() + '/view';

    historial_(sesionTrabajador_(data, false), 'panel-registros', 'subirArchivoOrden',
      'Subió orden PDF: ' + nombre, nombre, file.getId(), 'Correcto');

    return ok_({ url: url, nombre: nombre, fileId: file.getId() });
  } catch (err) {
    return error_('Error al subir archivo a Drive: ' + err.message);
  }
}
