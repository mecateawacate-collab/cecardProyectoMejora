/**
 * Videos: lectura pública y CRUD del panel interno.
 *
 * HOJA REQUERIDA:
 *   videos → Id | nombre | descripcion | link | publicado | creadoPor | fechaCreacion | fechaEdicion | orden
 *
 * MINIATURAS (og:image):
 *   No almacena archivos en Drive. A partir del campo `link`, resuelve automáticamente
 *   la miniatura del video (YouTube, Drive, Dailymotion o metadato `og:image` / `twitter:image`
 *   cacheado en CacheService) para que el frontend la muestre directamente.
 */

var HOJA_VIDEOS_ = 'videos';

function videoSalida_(r) {
  var id = campo_(r, ['Id', 'id', 'idVideo']);
  var nombre = campo_(r, 'nombre');
  var descripcion = campo_(r, 'descripcion');
  var link = campo_(r, ['link', 'url', 'videoUrl']);
  var pubRaw = campo_(r, ['publicado', 'publico'], 'SI');
  var esPub = esPublicadoVideo_(pubRaw);
  var publicado = esPub ? 'SI' : 'NO';
  var orden = Number(campo_(r, 'orden')) || 999;
  var creadoPor = campo_(r, ['creadoPor', 'creador']);
  var fechaCreacion = campo_(r, 'fechaCreacion');
  var fechaEdicion = campo_(r, ['fechaEdicion', 'fechaActualizacion']);
  var ogImage = obtenerOgImageVideo_(link);

  return {
    id: id,
    Id: id,
    nombre: nombre,
    Nombre: nombre,
    descripcion: descripcion,
    Descripcion: descripcion,
    link: link,
    Link: link,
    ogImage: ogImage,
    miniatura: ogImage,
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

function listarVideos_() {
  return tabla_(HOJA_VIDEOS_, true)
    .filas
    .map(videoSalida_)
    .sort(function(a, b) {
      return (a.orden || 999) - (b.orden || 999) || String(a.nombre).localeCompare(String(b.nombre), 'es');
    });
}

function buscarVideoPorId_(id) {
  return buscarFila_(HOJA_VIDEOS_, ['Id', 'id', 'idVideo'], id);
}

function getVideosPublicos() {
  var items = listarVideos_().filter(function(item) {
    return item.esPublicado;
  });
  return ok_(items);
}

function getVideosAdmin(data) {
  sesionTrabajador_(data, false);
  asegurarColumnaOrdenVideos_();
  return ok_(listarVideos_());
}

function crearVideo(data) {
  var sesion = sesionTrabajador_(data, false);
  var nombre = texto_(data.nombre);
  var link = texto_(data.link);

  if (!nombre) {
    return error_('Ingresa el nombre del video.');
  }

  if (!link) {
    return error_('Ingresa el link del video.');
  }

  if (!esLinkVideoValido_(link)) {
    return error_('Ingresa un enlace válido que comience con http:// o https://.');
  }

  var idVid = id_('VID');
  var orden = siguienteOrdenVideo_();
  var ahora = fechaAhora_();

  // Por defecto la publicación siempre es visible (SI / true)
  var publicado = normalizarPublicadoVideo_(data.publicado, 'SI');

  agregar_(HOJA_VIDEOS_, {
    Id: idVid,
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    link: link,
    publicado: publicado,
    creadoPor: texto_(data.creadoPor) || sesion.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora,
    orden: orden
  });

  historial_(
    sesion,
    'panel-videos',
    'crearVideo',
    'Crear',
    'video',
    idVid,
    nombre,
    'Correcto'
  );

  return ok_({ id: idVid, orden: orden, ogImage: obtenerOgImageVideo_(link) }, 'Video publicado correctamente.');
}

function actualizarVideo(data) {
  if (!texto_(data.id)) {
    return error_('Falta el identificador del video.');
  }

  var sesion = sesionTrabajador_(data, false);
  var fila = buscarVideoPorId_(data.id);
  if (!fila) {
    return error_('Video no encontrado.');
  }

  var nombre = texto_(data.nombre);
  var link = texto_(data.link);

  if (!nombre) {
    return error_('Ingresa el nombre del video.');
  }

  if (!link) {
    return error_('Ingresa el link del video.');
  }

  if (!esLinkVideoValido_(link)) {
    return error_('Ingresa un enlace válido que comience con http:// o https://.');
  }

  var cambios = {
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    link: link,
    publicado: normalizarPublicadoVideo_(
      data.publicado,
      campo_(fila, ['publicado', 'publico'], 'SI')
    ),
    fechaEdicion: fechaAhora_()
  };

  actualizarFila_(HOJA_VIDEOS_, fila._fila, cambios);

  historial_(
    sesion,
    'panel-videos',
    'actualizarVideo',
    'Actualizar',
    'video',
    data.id,
    nombre,
    'Correcto'
  );

  return ok_({ ogImage: obtenerOgImageVideo_(link) }, 'Video actualizado correctamente.');
}

function cambiarPublicacionVideo(data) {
  var sesion = sesionTrabajador_(data, false);
  tabla_(HOJA_VIDEOS_, true);
  var fila = buscarVideoPorId_(data.id);

  if (!fila) {
    return error_('Video no encontrado.');
  }

  var publicado = normalizarPublicadoVideo_(data.publicado, 'SI');

  actualizarFila_(HOJA_VIDEOS_, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(
    sesion,
    'panel-videos',
    'cambiarPublicacionVideo',
    'Publicar/ocultar',
    'video',
    data.id,
    publicado,
    'Correcto'
  );

  return ok_({ id: data.id, publicado: publicado }, 'Publicación actualizada.');
}

function actualizarOrdenVideos(data) {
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

  asegurarColumnaOrdenVideos_();

  var filas = tabla_(HOJA_VIDEOS_, true).filas;
  var mapa = {};
  var vistos = {};

  filas.forEach(function(fila) {
    var id = texto_(campo_(fila, ['Id', 'id', 'idVideo']));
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

    actualizarFila_(HOJA_VIDEOS_, fila._fila, {
      orden: Number(item.orden),
      fechaEdicion: fechaAhora_()
    });
  });

  historial_(
    sesion,
    'panel-videos',
    'actualizarOrdenVideos',
    'Reordenar',
    'videos',
    '',
    'Orden actualizado',
    'Correcto'
  );

  return ok_(null, 'Orden guardado correctamente.');
}

function moverVideo(data) {
  return actualizarOrdenVideos(data);
}

function eliminarVideo(data) {
  var sesion = sesionTrabajador_(data, false);
  tabla_(HOJA_VIDEOS_, true);
  var fila = buscarVideoPorId_(data.id);

  if (!fila) {
    return error_('Video no encontrado.');
  }

  var nombre = campo_(fila, 'nombre');

  eliminarFilaSeguro_(HOJA_VIDEOS_, fila._fila);

  historial_(
    sesion,
    'panel-videos',
    'eliminarVideo',
    'Eliminar',
    'video',
    data.id,
    nombre,
    'Correcto'
  );

  return ok_(null, 'Video eliminado correctamente.');
}

/* ──────────────────────────────────────────────────────────────────────────
   UTILIDADES DE OG:IMAGE, ORDEN Y PUBLICACIÓN PARA VIDEOS
   ────────────────────────────────────────────────────────────────────────── */

function esLinkVideoValido_(link) {
  return /^https?:\/\/[^\s]+$/i.test(texto_(link));
}

function extraerMiniaturaDirectaVideo_(url) {
  url = String(url || '').trim();
  if (!url) return '';

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  var ytMatch = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch && ytMatch[1]) {
    return 'https://i.ytimg.com/vi/' + ytMatch[1] + '/hqdefault.jpg';
  }

  // Google Drive: /file/d/ID o ?id=ID
  if (url.indexOf('drive.google.com') !== -1) {
    var driveFile = url.match(/\/file\/d\/([^\/\?#]+)/);
    if (driveFile && driveFile[1]) {
      return 'https://drive.google.com/thumbnail?id=' + driveFile[1] + '&sz=w800';
    }
    var driveOpen = url.match(/[?&]id=([^&]+)/);
    if (driveOpen && driveOpen[1]) {
      return 'https://drive.google.com/thumbnail?id=' + driveOpen[1] + '&sz=w800';
    }
  }

  // Dailymotion: dailymotion.com/video/ID o dai.ly/ID
  var dmMatch = url.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([A-Za-z0-9]+)/i);
  if (dmMatch && dmMatch[1]) {
    return 'https://www.dailymotion.com/thumbnail/video/' + dmMatch[1];
  }

  return '';
}

function obtenerOgImageVideo_(url) {
  url = texto_(url);
  if (!url) return '';

  var directa = extraerMiniaturaDirectaVideo_(url);
  if (directa) return directa;

  var claveCache = 'cecard:ogimg:' + Utilities.base64EncodeWebSafe(url).substring(0, 180);
  try {
    var cache = cacheScript_();
    var guardado = cache.get(claveCache);
    if (guardado !== null) {
      return guardado === '__NONE__' ? '' : guardado;
    }
  } catch (e) {}

  var ogUrl = '';
  try {
    var resp = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CECARDBot/1.0)'
      }
    });
    if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 400) {
      var html = resp.getContentText().substring(0, 120000);
      var m1 = html.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i)
        || html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);
      if (m1 && m1[1]) {
        ogUrl = String(m1[1]).replace(/&amp;/g, '&').trim();
      }
    }
  } catch (e) {}

  try {
    cacheScript_().put(claveCache, ogUrl || '__NONE__', 21600);
  } catch (e) {}

  return ogUrl;
}

function esPublicadoVideo_(valor) {
  if (valor === false || valor === 0) return false;
  if (valor === true || valor === 1) return true;
  var t = texto_(valor).toUpperCase();
  if (!t) return true;
  return !(t === 'NO' || t === 'FALSE' || t === 'FALSO' || t === '0' || t === 'OCULTO' || t === 'PRIVADO');
}

function normalizarPublicadoVideo_(valor, defecto) {
  if (valor === undefined || valor === null || (typeof valor !== 'boolean' && texto_(valor) === '')) {
    return esPublicadoVideo_(defecto === undefined ? 'SI' : defecto) ? 'SI' : 'NO';
  }
  return esPublicadoVideo_(valor) ? 'SI' : 'NO';
}

function asegurarColumnaOrdenVideos_() {
  var h = hoja_(HOJA_VIDEOS_, true);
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
    invalidarTabla_(HOJA_VIDEOS_, true);
  }
}

function siguienteOrdenVideo_() {
  asegurarColumnaOrdenVideos_();
  var filas = tabla_(HOJA_VIDEOS_, true).filas;
  var maximo = 0;

  filas.forEach(function(fila) {
    var o = Number(campo_(fila, 'orden')) || 0;
    if (o > maximo) maximo = o;
  });

  return maximo + 1;
}
