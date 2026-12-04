/**
 * Convenios: lectura pública y CRUD del panel interno.
 *
 * HOJA REQUERIDA:
 *   convenios → Id | nombre | descripcion | imgUrl | imgId | publicado | creadoPor | fechaCreacion | fechaEdicion | orden
 *
 * CARPETA DE DRIVE:
 *   Utiliza DRIVE_ROOT_ID y crea automáticamente la carpeta 'convenios' (y subcarpetas por período)
 *   para almacenar las imágenes de los convenios institucionales.
 */

var HOJA_CONVENIOS_ = 'convenios';

function convenioSalida_(r) {
  var id = campo_(r, ['Id', 'id', 'idConvenio']);
  var nombre = campo_(r, 'nombre');
  var descripcion = campo_(r, 'descripcion');
  var imgId = campo_(r, ['imgId', 'imagenId']);
  var imgUrlRaw = campo_(r, ['imgUrl', 'imagenUrl', 'img']);
  var imgUrl = convertirUrlImagenConvenio_(imgUrlRaw, imgId);
  var pubRaw = campo_(r, ['publicado', 'publico'], 'SI');
  var esPub = esPublicadoConvenio_(pubRaw);
  var publicado = esPub ? 'SI' : 'NO';
  var orden = Number(campo_(r, 'orden')) || 999;
  var creadoPor = campo_(r, ['creadoPor', 'creador']);
  var fechaCreacion = campo_(r, 'fechaCreacion');
  var fechaEdicion = campo_(r, ['fechaEdicion', 'fechaActualizacion']);

  return {
    id: id,
    Id: id,
    nombre: nombre,
    Nombre: nombre,
    descripcion: descripcion,
    Descripcion: descripcion,
    imgUrl: imgUrl,
    ImgUrl: imgUrl,
    imgId: imgId,
    ImgId: imgId,
    publicado: publicado,
    Publicado: publicado,
    esPublicado: esPub,
    orden: orden,
    Orden: orden,
    creadoPor: creadoPor,
    CreadoPor: creadoPor,
    fechaCreacion: fechaCreacion,
    FechaCreacion: fechaCreacion,
    fechaEdicion: fechaEdicion,
    FechaEdicion: fechaEdicion,
    _fila: r._fila
  };
}

function listarConvenios_() {
  return tabla_(HOJA_CONVENIOS_, true)
    .filas
    .map(convenioSalida_)
    .sort(function(a, b) {
      return (a.orden || 999) - (b.orden || 999) || String(a.nombre).localeCompare(String(b.nombre), 'es');
    });
}

function buscarConvenioPorId_(id) {
  return buscarFila_(HOJA_CONVENIOS_, ['Id', 'id', 'idConvenio'], id);
}

function getConveniosPublicos() {
  var items = listarConvenios_().filter(function(item) {
    return item.esPublicado;
  });
  return ok_(items);
}

function getConveniosAdmin(data) {
  sesionTrabajador_(data, false);
  asegurarColumnaOrdenConvenios_();
  return ok_(listarConvenios_());
}

function crearConvenio(data) {
  var sesion = sesionTrabajador_(data, false);
  var nombre = texto_(data.nombre);

  if (!nombre) {
    return error_('Ingresa el nombre del convenio.');
  }

  if (!tieneArchivoNuevoConvenio_(data, 'imagen')) {
    return error_('Adjunta la imagen del convenio.');
  }

  asegurarCarpetaConvenios_();

  var idConv = id_('CONV');
  var img = guardarImagenConvenio_(data, idConv);
  var orden = siguienteOrdenConvenio_();
  var ahora = fechaAhora_();

  // Por defecto siempre se publica salvo que se indique explícitamente lo contrario
  var publicado = normalizarPublicadoConvenio_(data.publicado, 'SI');

  agregar_(HOJA_CONVENIOS_, {
    Id: idConv,
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    imgUrl: img.url,
    imgId: img.id,
    publicado: publicado,
    creadoPor: texto_(data.creadoPor) || sesion.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora,
    orden: orden
  });

  historial_(
    sesion,
    'panel-convenios',
    'crearConvenio',
    'Crear',
    'convenio',
    idConv,
    nombre,
    'Correcto'
  );

  return ok_({ id: idConv, orden: orden }, 'Convenio publicado correctamente.');
}

function actualizarConvenio(data) {
  if (!texto_(data.id)) {
    return error_('Falta el identificador del convenio.');
  }

  var sesion = sesionTrabajador_(data, false);
  var fila = buscarConvenioPorId_(data.id);
  if (!fila) {
    return error_('Convenio no encontrado.');
  }

  var nombre = texto_(data.nombre);
  if (!nombre) {
    return error_('Ingresa el nombre del convenio.');
  }

  var tieneImagenActual = !!(campo_(fila, ['imgUrl', 'imagenUrl', 'img']) || campo_(fila, ['imgId', 'imagenId']));
  var tieneImagenNueva = tieneArchivoNuevoConvenio_(data, 'imagen');

  if (!tieneImagenActual && !tieneImagenNueva) {
    return error_('Adjunta la imagen del convenio.');
  }

  var cambios = {
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    publicado: normalizarPublicadoConvenio_(
      data.publicado,
      campo_(fila, ['publicado', 'publico'], 'SI')
    ),
    fechaEdicion: fechaAhora_()
  };

  if (tieneImagenNueva) {
    asegurarCarpetaConvenios_();
    var img = guardarImagenConvenio_(data, data.id);
    cambios.imgUrl = img.url;
    cambios.imgId = img.id;
  }

  actualizarFila_(HOJA_CONVENIOS_, fila._fila, cambios);

  historial_(
    sesion,
    'panel-convenios',
    'actualizarConvenio',
    'Actualizar',
    'convenio',
    data.id,
    nombre,
    'Correcto'
  );

  return ok_(null, 'Convenio actualizado correctamente.');
}

function cambiarPublicacionConvenio(data) {
  var sesion = sesionTrabajador_(data, false);
  tabla_(HOJA_CONVENIOS_, true);
  var fila = buscarConvenioPorId_(data.id);

  if (!fila) {
    return error_('Convenio no encontrado.');
  }

  var publicado = normalizarPublicadoConvenio_(data.publicado, 'SI');

  actualizarFila_(HOJA_CONVENIOS_, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(
    sesion,
    'panel-convenios',
    'cambiarPublicacionConvenio',
    'Publicar/ocultar',
    'convenio',
    data.id,
    publicado,
    'Correcto'
  );

  return ok_({ id: data.id, publicado: publicado }, 'Publicación actualizada.');
}

function actualizarOrdenConvenios(data) {
  var sesion = sesionTrabajador_(data, false);
  var ordenes = data.ordenes;

  if (typeof ordenes === 'string') {
    try {
      ordenes = JSON.parse(ordenes);
    } catch (e) {
      return error_('El orden no es JSON válido.');
    }
  }

  if (!Array.isArray(ordenes) || !ordenes.length) {
    return error_('Indique la lista de órdenes.');
  }

  asegurarColumnaOrdenConvenios_();

  var filas = tabla_(HOJA_CONVENIOS_, true).filas;
  var mapa = {};
  var vistos = {};

  filas.forEach(function(fila) {
    var id = texto_(campo_(fila, ['Id', 'id', 'idConvenio']));
    mapa[id] = fila;
  });

  for (var i = 0; i < ordenes.length; i++) {
    var item = ordenes[i];
    var id = item ? texto_(item.id) : '';
    var orden = item ? Number(item.orden) : NaN;

    var invalido =
      !item ||
      !mapa[id] ||
      vistos[id] ||
      !texto_(item.orden) ||
      !isFinite(orden) ||
      orden < 0;

    if (invalido) {
      return error_('La lista contiene un ID u orden inválido. Actualice la lista.');
    }

    vistos[id] = true;
  }

  ordenes.forEach(function(item) {
    var id = texto_(item.id);
    var fila = mapa[id];

    actualizarFila_(HOJA_CONVENIOS_, fila._fila, {
      orden: Number(item.orden),
      fechaEdicion: fechaAhora_()
    });
  });

  historial_(
    sesion,
    'panel-convenios',
    'actualizarOrdenConvenios',
    'Reordenar',
    'convenios',
    '',
    'Orden actualizado',
    'Correcto'
  );

  return ok_(null, 'Orden guardado correctamente.');
}

function moverConvenio(data) {
  return actualizarOrdenConvenios(data);
}

function eliminarConvenio(data) {
  var sesion = sesionTrabajador_(data, false);
  tabla_(HOJA_CONVENIOS_, true);
  var fila = buscarConvenioPorId_(data.id);

  if (!fila) {
    return error_('Convenio no encontrado.');
  }

  var nombre = campo_(fila, 'nombre');

  eliminarFilaSeguro_(HOJA_CONVENIOS_, fila._fila);

  historial_(
    sesion,
    'panel-convenios',
    'eliminarConvenio',
    'Eliminar',
    'convenio',
    data.id,
    nombre,
    'Correcto'
  );

  return ok_(null, 'Convenio eliminado correctamente.');
}

/* ──────────────────────────────────────────────────────────────────────────
   UTILIDADES DE DRIVE, ORDEN Y PUBLICACIÓN PARA CONVENIOS
   ────────────────────────────────────────────────────────────────────────── */

function asegurarCarpetaConvenios_() {
  var raiz = carpetaRaiz_();
  return cecardObtenerOCrearCarpeta_(raiz, 'convenios');
}

function tieneArchivoNuevoConvenio_(data, prefijo) {
  return !!(texto_(data && data[prefijo + 'Base64']) && texto_(data && data[prefijo + 'Nombre']));
}

function guardarImagenConvenio_(data, idConv) {
  var guardado = guardarBase64_(
    'convenios',
    data.imagenBase64,
    data.imagenNombre,
    data.imagenMimeType || 'image/jpeg',
    idConv,
    { nombreAlternativo: data.nombre }
  );

  guardado.url = convertirUrlImagenConvenio_(guardado.url, guardado.id);
  return guardado;
}

function convertirUrlImagenConvenio_(url, fileId) {
  url = String(url || '').trim();

  if (url.indexOf('drive.google.com/thumbnail') !== -1) return url;

  var matchFile = url.match(/\/file\/d\/([^\/\?#]+)/);
  if (matchFile && matchFile[1]) {
    return 'https://drive.google.com/thumbnail?id=' + matchFile[1] + '&sz=w1000';
  }

  var matchOpen = url.match(/[?&]id=([^&]+)/);
  if (matchOpen && matchOpen[1]) {
    return 'https://drive.google.com/thumbnail?id=' + matchOpen[1] + '&sz=w1000';
  }

  if (fileId) {
    return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1000';
  }

  return url;
}

function esPublicadoConvenio_(valor) {
  if (valor === false || valor === 0) return false;
  if (valor === true || valor === 1) return true;
  var t = texto_(valor).toUpperCase();
  if (!t) return true;
  return !(t === 'NO' || t === 'FALSE' || t === 'FALSO' || t === '0' || t === 'OCULTO' || t === 'PRIVADO');
}

function normalizarPublicadoConvenio_(valor, defecto) {
  if (valor === undefined || valor === null || (typeof valor !== 'boolean' && texto_(valor) === '')) {
    return esPublicadoConvenio_(defecto === undefined ? 'SI' : defecto) ? 'SI' : 'NO';
  }
  return esPublicadoConvenio_(valor) ? 'SI' : 'NO';
}

function asegurarColumnaOrdenConvenios_() {
  var h = hoja_(HOJA_CONVENIOS_, true);
  if (!h) return;

  var ultimaCol = h.getLastColumn();
  if (ultimaCol < 1) return;

  var cabeceras = h.getRange(1, 1, 1, ultimaCol).getValues()[0];
  var colOrden = -1;
  for (var c = 0; c < cabeceras.length; c++) {
    if (String(cabeceras[c]).toLowerCase() === 'orden') {
      colOrden = c + 1;
      break;
    }
  }

  if (colOrden === -1) {
    colOrden = ultimaCol + 1;
    h.getRange(1, colOrden).setValue('orden');
    var ultimaFila = h.getLastRow();
    if (ultimaFila > 1) {
      var valores = [];
      for (var f = 2; f <= ultimaFila; f++) valores.push([f - 1]);
      h.getRange(2, colOrden, valores.length, 1).setValues(valores);
    }
    invalidarTabla_(HOJA_CONVENIOS_, true);
  }
}

function siguienteOrdenConvenio_() {
  asegurarColumnaOrdenConvenios_();
  var filas = tabla_(HOJA_CONVENIOS_, true).filas;
  var maximo = 0;

  filas.forEach(function(fila) {
    var o = Number(campo_(fila, 'orden')) || 0;
    if (o > maximo) maximo = o;
  });

  return maximo + 1;
}
