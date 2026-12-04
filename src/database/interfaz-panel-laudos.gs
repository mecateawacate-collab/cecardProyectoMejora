function laudoSalida_(r) {
  var id = campo_(r, ['idLaudo', 'id']);
  var anio = campo_(r, 'anio');
  var orden = campo_(r, 'orden');
  var nombre = campo_(r, 'nombre');
  var pdfUrl = campo_(r, ['pdf', 'pdfUrl']);
  var publicado = campo_(r, ['publico', 'publicado'], 'SI');
  var creadoPor = campo_(r, ['creador', 'creadoPor']);
  var fechaActualizacion = campo_(r, ['fechaEdicion', 'fechaActualizacion']);

  return {
    Id: id, id: id,
    Anio: anio, anio: anio,
    Orden: orden, orden: orden,
    Nombre: nombre, nombre: nombre,
    Tipo: campo_(r, 'tipo'),
    Descripcion: campo_(r, 'descripcion'),
    PdfUrl: pdfUrl, pdfUrl: pdfUrl,
    Publicado: publicado, publicado: publicado,
    CreadoPor: creadoPor,
    FechaActualizacion: fechaActualizacion,
    _fila: r._fila
  };
}

function listarLaudos_() {
  return tabla_(CECARD_CONFIG.HOJAS.LAUDOS, true).filas.map(laudoSalida_);
}

function buscarLaudoPorId_(id) {
  return buscarFila_(CECARD_CONFIG.HOJAS.LAUDOS, ['idLaudo', 'id'], id);
}

function guardarPdfLaudo_(data) {
  return guardarBase64_(
    'laudos',
    data.pdfBase64,
    data.pdfNombre,
    data.pdfMimeType || 'application/pdf',
    '',
    data.anio
  );
}

function getLaudosPublicos_() {
  var laudos = listarLaudos_().filter(function(laudo) {
    return upperSi_(laudo.Publicado);
  });

  return ok_(laudos);
}

function getLaudosAdmin_(data) {
  sesionTrabajador_(data, false);
  return ok_(listarLaudos_());
}

function crearLaudo_(data) {
  var sesion = sesionTrabajador_(data, false);

  if (!texto_(data.anio) || !texto_(data.nombre) || !texto_(data.pdfBase64)) {
    return error_('Ingrese año, nombre y PDF.');
  }

  var pdf = guardarPdfLaudo_(data);
  var idLaudo = id_('LAU');
  var orden = siguienteOrdenLaudo_(data.anio);
  var ahora = fechaAhora_();

  var nuevoLaudo = {
    idLaudo: idLaudo,
    anio: texto_(data.anio),
    orden: orden,
    nombre: texto_(data.nombre),
    tipo: texto_(data.tipo || 'Laudo'),
    descripcion: texto_(data.descripcion),
    pdf: pdf.url,
    pdfId: pdf.id,
    publico: texto_(data.publicado || 'SI').toUpperCase(),
    creador: sesion.nombre,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  };

  agregar_(CECARD_CONFIG.HOJAS.LAUDOS, nuevoLaudo);

  historial_(
    sesion,
    'panel-laudos',
    'crearLaudo',
    'Crear',
    'laudo',
    idLaudo,
    data.nombre,
    'Correcto'
  );

  return ok_({ id: idLaudo }, 'Laudo creado.');
}

function actualizarLaudo_(data) {
  var sesion = sesionTrabajador_(data, false);

  if (!texto_(data.anio) || !texto_(data.nombre)) {
    return error_('Ingrese año y nombre.');
  }

  var fila = buscarLaudoPorId_(data.id);
  if (!fila) return error_('Laudo no encontrado.');

  var cambios = {
    anio: texto_(data.anio),
    nombre: texto_(data.nombre),
    tipo: texto_(data.tipo || 'Laudo'),
    descripcion: texto_(data.descripcion),
    publico: texto_(
      data.publicado || campo_(fila, ['publico', 'publicado'], 'SI')
    ).toUpperCase(),
    fechaEdicion: fechaAhora_()
  };

  if (texto_(data.pdfBase64)) {
    var pdf = guardarPdfLaudo_(data);
    cambios.pdf = pdf.url;
    cambios.pdfId = pdf.id;
  }

  actualizarFila_(CECARD_CONFIG.HOJAS.LAUDOS, fila._fila, cambios);

  historial_(
    sesion,
    'panel-laudos',
    'actualizarLaudo',
    'Actualizar',
    'laudo',
    data.id,
    data.nombre,
    'Correcto'
  );

  return ok_(null, 'Laudo actualizado.');
}

function cambiarPublicacionLaudo_(data) {
  var sesion = sesionTrabajador_(data, false);
  var fila = buscarLaudoPorId_(data.id);

  if (!fila) return error_('Laudo no encontrado.');

  var publicado = texto_(data.publicado).toUpperCase() === 'NO' ? 'NO' : 'SI';

  actualizarFila_(CECARD_CONFIG.HOJAS.LAUDOS, fila._fila, {
    publico: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(
    sesion,
    'panel-laudos',
    'cambiarPublicacion',
    'Publicar/ocultar',
    'laudo',
    data.id,
    publicado,
    'Correcto'
  );

  return ok_(null, 'Publicación actualizada.');
}

function actualizarOrdenLaudos_(data) {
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

  var filas = tabla_(CECARD_CONFIG.HOJAS.LAUDOS, true).filas;
  var mapa = {};
  var vistos = {};

  filas.forEach(function(fila) {
    var id = campo_(fila, ['idLaudo', 'id']);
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

    actualizarFila_(CECARD_CONFIG.HOJAS.LAUDOS, fila._fila, {
      orden: Number(item.orden),
      fechaEdicion: fechaAhora_()
    });
  });

  historial_(
    sesion,
    'panel-laudos',
    'actualizarOrden',
    'Reordenar',
    'laudos',
    data.anio,
    'Orden actualizado',
    'Correcto'
  );

  return ok_(null, 'Orden guardado.');
}

function moverLaudo_(data) {
  return actualizarOrdenLaudos_(data);
}

function eliminarLaudo_(data) {
  var sesion = sesionTrabajador_(data, false);
  var fila = buscarLaudoPorId_(data.id);

  if (!fila) return error_('Laudo no encontrado.');

  var nombre = campo_(fila, 'nombre');

  eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.LAUDOS, fila._fila);

  historial_(
    sesion,
    'panel-laudos',
    'eliminarLaudo',
    'Eliminar',
    'laudo',
    data.id,
    nombre,
    'Correcto'
  );

  return ok_(null, 'Laudo eliminado.');
}

function siguienteOrdenLaudo_(anio) {
  var anioBuscado = texto_(anio);
  var maximo = 0;

  tabla_(CECARD_CONFIG.HOJAS.LAUDOS, true).filas.forEach(function(fila) {
    if (campo_(fila, 'anio') !== anioBuscado) return;

    var orden = Number(campo_(fila, 'orden')) || 0;
    maximo = Math.max(maximo, orden);
  });

  return maximo + 1;
}