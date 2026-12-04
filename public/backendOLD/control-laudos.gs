const SHEET_CONTROL_LAUDOS = 'Control_Laudos';
const DRIVE_LAUDOS_ID = '1IO8K4ON0mruTwWETDCdVpWRvhvf3uvcB';

function getLaudosPublicos() {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlLaudosOk_([]);
  }

  const cabeceras = datos[0];
  const laudos = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaControlLaudo_(cabeceras, fila))
    .filter(item => String(item.Publicado || '').trim().toUpperCase() === 'SI')
    .sort(ordenarLaudosControl_);

  return respuestaControlLaudosOk_(laudos);
}

function getLaudosAdmin() {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlLaudosOk_([]);
  }

  const cabeceras = datos[0];
  const laudos = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaControlLaudo_(cabeceras, fila))
    .sort(ordenarLaudosControl_);

  return respuestaControlLaudosOk_(laudos);
}

function crearLaudo(data) {
  const hoja = obtenerHojaControlLaudos_();
  const id = generarIdControlLaudo_();
  const anio = String(data.anio || data.Anio || new Date().getFullYear()).trim();
  const ahora = new Date();
  const orden = obtenerSiguienteOrdenControlLaudo_(anio);

  let pdfUrl = '';
  let pdfId = '';

  if (data.pdfBase64 && data.pdfNombre && data.pdfMimeType) {
    const pdf = guardarArchivoControlLaudo_({
      anio: anio,
      nombre: data.pdfNombre,
      base64: data.pdfBase64,
      mimeType: data.pdfMimeType,
      prefijo: id
    });

    pdfUrl = pdf.url;
    pdfId = pdf.id;
  }

  hoja.appendRow([
    id,
    anio,
    orden,
    data.nombre || data.Nombre || '',
    data.tipo || data.Tipo || 'Laudo',
    data.descripcion || data.Descripcion || '',
    pdfUrl,
    pdfId,
    data.publicado || data.Publicado || 'SI',
    data.creadoPor || data.CreadoPor || '',
    ahora,
    ahora
  ]);

  return respuestaControlLaudosOk_({
    mensaje: 'Laudo creado correctamente',
    id: id
  });
}

function actualizarLaudo(data) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlLaudosError_('No hay laudos registrados');
  }

  const cabeceras = datos[0];
  const id = data.id || data.Id;
  const filaIndex = buscarFilaControlLaudoPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlLaudosError_('No se encontró el laudo');
  }

  const actual = convertirFilaControlLaudo_(cabeceras, datos[filaIndex]);
  const anioAnterior = String(actual.Anio || '').trim();
  const anio = String(data.anio || data.Anio || actual.Anio || new Date().getFullYear()).trim();
  const ahora = new Date();

  let pdfUrl = actual.PdfUrl || '';
  let pdfId = actual.PdfId || '';

  if (data.pdfBase64 && data.pdfNombre && data.pdfMimeType) {
    if (pdfId) {
      eliminarArchivoControlLaudoDrive_(pdfId);
    }

    const pdf = guardarArchivoControlLaudo_({
      anio: anio,
      nombre: data.pdfNombre,
      base64: data.pdfBase64,
      mimeType: data.pdfMimeType,
      prefijo: id
    });

    pdfUrl = pdf.url;
    pdfId = pdf.id;
  }

  let orden = Number(data.orden || data.Orden || actual.Orden || 1);

  if (anio !== anioAnterior) {
    orden = obtenerSiguienteOrdenControlLaudo_(anio);
  }

  const nuevaFila = [
    id,
    anio,
    orden,
    data.nombre || data.Nombre || actual.Nombre || '',
    data.tipo || data.Tipo || actual.Tipo || 'Laudo',
    data.descripcion || data.Descripcion || actual.Descripcion || '',
    pdfUrl,
    pdfId,
    data.publicado || data.Publicado || actual.Publicado || 'SI',
    data.creadoPor || data.CreadoPor || actual.CreadoPor || '',
    actual.FechaCreacion || ahora,
    ahora
  ];

  hoja.getRange(filaIndex + 1, 1, 1, nuevaFila.length).setValues([nuevaFila]);
  reordenarLaudosPorAnio_(anio);

  if (anioAnterior && anioAnterior !== anio) {
    reordenarLaudosPorAnio_(anioAnterior);
  }

  return respuestaControlLaudosOk_({
    mensaje: 'Laudo actualizado correctamente',
    id: id
  });
}

function cambiarPublicacionLaudo(data) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();
  const id = data.id || data.Id;
  const publicado = data.publicado || data.Publicado || 'NO';
  const filaIndex = buscarFilaControlLaudoPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlLaudosError_('No se encontró el laudo');
  }

  const cabeceras = datos[0];
  const columnaPublicado = cabeceras.indexOf('Publicado') + 1;
  const columnaActualizacion = cabeceras.indexOf('FechaActualizacion') + 1;

  if (columnaPublicado === 0) {
    return respuestaControlLaudosError_('No existe la columna Publicado');
  }

  hoja.getRange(filaIndex + 1, columnaPublicado).setValue(publicado);

  if (columnaActualizacion > 0) {
    hoja.getRange(filaIndex + 1, columnaActualizacion).setValue(new Date());
  }

  return respuestaControlLaudosOk_({
    mensaje: 'Publicación actualizada',
    id: id,
    publicado: publicado
  });
}

function moverLaudo(data) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();
  const id = data.id || data.Id;
  const direccion = String(data.direccion || data.Direccion || '').trim().toLowerCase();
  const filaIndex = buscarFilaControlLaudoPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlLaudosError_('No se encontró el laudo');
  }

  const cabeceras = datos[0];
  const actual = convertirFilaControlLaudo_(cabeceras, datos[filaIndex]);
  const anio = String(actual.Anio || '').trim();
  const indexOrden = cabeceras.indexOf('Orden');
  const indexAnio = cabeceras.indexOf('Anio');
  const indexId = cabeceras.indexOf('Id');
  const indexActualizacion = cabeceras.indexOf('FechaActualizacion');

  if (indexOrden === -1 || indexAnio === -1 || indexId === -1) {
    return respuestaControlLaudosError_('No existen las columnas necesarias para ordenar');
  }

  const filasAnio = [];

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexAnio] || '').trim() === anio) {
      filasAnio.push({
        fila: i,
        id: String(datos[i][indexId] || '').trim(),
        orden: Number(datos[i][indexOrden] || 0)
      });
    }
  }

  filasAnio.sort((a, b) => a.orden - b.orden || a.fila - b.fila);

  const posicion = filasAnio.findIndex(item => item.id === String(id));

  if (posicion === -1) {
    return respuestaControlLaudosError_('No se encontró el laudo dentro del año');
  }

  if (direccion === 'arriba' && posicion === 0) {
    return respuestaControlLaudosOk_({ mensaje: 'El laudo ya está primero' });
  }

  if (direccion === 'abajo' && posicion === filasAnio.length - 1) {
    return respuestaControlLaudosOk_({ mensaje: 'El laudo ya está último' });
  }

  const nuevaPosicion = direccion === 'arriba' ? posicion - 1 : posicion + 1;
  const temp = filasAnio[posicion];
  filasAnio[posicion] = filasAnio[nuevaPosicion];
  filasAnio[nuevaPosicion] = temp;

  filasAnio.forEach(function(item, index) {
    hoja.getRange(item.fila + 1, indexOrden + 1).setValue(index + 1);

    if (indexActualizacion !== -1) {
      hoja.getRange(item.fila + 1, indexActualizacion + 1).setValue(new Date());
    }
  });

  return respuestaControlLaudosOk_({
    mensaje: 'Orden actualizado correctamente'
  });
}

function actualizarOrdenLaudos(data) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();
  const anio = String(data.anio || data.Anio || '').trim();
  const ordenes = data.ordenes || data.Ordenes || [];

  if (!anio) {
    return respuestaControlLaudosError_('No se recibió el año para ordenar');
  }

  if (!Array.isArray(ordenes) || ordenes.length === 0) {
    return respuestaControlLaudosError_('No se recibió la lista de orden');
  }

  if (datos.length <= 1) {
    return respuestaControlLaudosError_('No hay laudos registrados');
  }

  const cabeceras = datos[0];
  const indexId = cabeceras.indexOf('Id');
  const indexAnio = cabeceras.indexOf('Anio');
  const indexOrden = cabeceras.indexOf('Orden');
  const indexActualizacion = cabeceras.indexOf('FechaActualizacion');

  if (indexId === -1 || indexAnio === -1 || indexOrden === -1) {
    return respuestaControlLaudosError_('No existen las columnas necesarias para actualizar el orden');
  }

  const mapaOrden = {};

  ordenes.forEach(function(item) {
    const id = String(item.id || item.Id || '').trim();
    const orden = Number(item.orden || item.Orden || 0);

    if (id && orden > 0) {
      mapaOrden[id] = orden;
    }
  });

  let actualizados = 0;
  const ahora = new Date();

  for (let i = 1; i < datos.length; i++) {
    const filaAnio = String(datos[i][indexAnio] || '').trim();
    const filaId = String(datos[i][indexId] || '').trim();

    if (filaAnio === anio && mapaOrden[filaId]) {
      hoja.getRange(i + 1, indexOrden + 1).setValue(mapaOrden[filaId]);

      if (indexActualizacion !== -1) {
        hoja.getRange(i + 1, indexActualizacion + 1).setValue(ahora);
      }

      actualizados++;
    }
  }

  reordenarLaudosPorAnio_(anio);

  return respuestaControlLaudosOk_({
    mensaje: 'Orden actualizado correctamente',
    anio: anio,
    actualizados: actualizados
  });
}

function eliminarLaudo(data) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();
  const id = data.id || data.Id;
  const filaIndex = buscarFilaControlLaudoPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlLaudosError_('No se encontró el laudo');
  }

  const cabeceras = datos[0];
  const laudo = convertirFilaControlLaudo_(cabeceras, datos[filaIndex]);
  const anio = String(laudo.Anio || '').trim();

  if (laudo.PdfId) {
    eliminarArchivoControlLaudoDrive_(laudo.PdfId);
  }

  hoja.deleteRow(filaIndex + 1);

  if (anio) {
    reordenarLaudosPorAnio_(anio);
  }

  return respuestaControlLaudosOk_({
    mensaje: 'Laudo eliminado correctamente',
    id: id
  });
}

function guardarArchivoControlLaudo_(config) {
  const carpeta = obtenerCarpetaControlLaudo_(config.anio);
  const bytes = Utilities.base64Decode(config.base64);
  const nombreLimpio = limpiarNombreControlLaudoArchivo_(config.nombre);
  const nombreFinal = config.prefijo + '-' + Date.now() + '-' + nombreLimpio;
  const blob = Utilities.newBlob(bytes, config.mimeType, nombreFinal);
  const archivo = carpeta.createFile(blob);

  archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const archivoId = archivo.getId();

  return {
    id: archivoId,
    url: convertirUrlPdfControlLaudoDrive_(archivoId)
  };
}

function obtenerCarpetaControlLaudo_(anio) {
  const carpetaPrincipal = DriveApp.getFolderById(DRIVE_LAUDOS_ID);
  const carpetaAnio = obtenerOCrearCarpetaControlLaudo_(carpetaPrincipal, String(anio));
  return obtenerOCrearCarpetaControlLaudo_(carpetaAnio, 'pdfs');
}

function obtenerOCrearCarpetaControlLaudo_(carpetaPadre, nombre) {
  const carpetas = carpetaPadre.getFoldersByName(nombre);

  if (carpetas.hasNext()) {
    return carpetas.next();
  }

  return carpetaPadre.createFolder(nombre);
}

function obtenerHojaControlLaudos_() {
  const hoja = getSheet_(SHEET_CONTROL_LAUDOS);

  if (!hoja) {
    throw new Error('No existe la hoja Control_Laudos');
  }

  return hoja;
}

function convertirFilaControlLaudo_(cabeceras, fila) {
  const item = {};

  cabeceras.forEach(function(cabecera, index) {
    item[cabecera] = fila[index];
  });

  return item;
}

function buscarFilaControlLaudoPorId_(datos, id) {
  if (!id) {
    return -1;
  }

  const cabeceras = datos[0];
  const indexId = cabeceras.indexOf('Id');

  if (indexId === -1) {
    return -1;
  }

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexId]) === String(id)) {
      return i;
    }
  }

  return -1;
}

function obtenerSiguienteOrdenControlLaudo_(anio) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return 1;
  }

  const cabeceras = datos[0];
  const indexAnio = cabeceras.indexOf('Anio');
  const indexOrden = cabeceras.indexOf('Orden');

  if (indexAnio === -1 || indexOrden === -1) {
    return datos.length;
  }

  let mayor = 0;

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexAnio] || '').trim() === String(anio).trim()) {
      const orden = Number(datos[i][indexOrden] || 0);
      if (orden > mayor) {
        mayor = orden;
      }
    }
  }

  return mayor + 1;
}

function reordenarLaudosPorAnio_(anio) {
  const hoja = obtenerHojaControlLaudos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return;
  }

  const cabeceras = datos[0];
  const indexAnio = cabeceras.indexOf('Anio');
  const indexOrden = cabeceras.indexOf('Orden');

  if (indexAnio === -1 || indexOrden === -1) {
    return;
  }

  const filas = [];

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexAnio] || '').trim() === String(anio).trim()) {
      filas.push({
        fila: i,
        orden: Number(datos[i][indexOrden] || 0)
      });
    }
  }

  filas.sort((a, b) => a.orden - b.orden || a.fila - b.fila);

  filas.forEach(function(item, index) {
    hoja.getRange(item.fila + 1, indexOrden + 1).setValue(index + 1);
  });
}

function ordenarLaudosControl_(a, b) {
  const anioA = Number(a.Anio || 0);
  const anioB = Number(b.Anio || 0);

  if (anioA !== anioB) {
    return anioB - anioA;
  }

  const ordenA = Number(a.Orden || 0);
  const ordenB = Number(b.Orden || 0);

  if (ordenA !== ordenB) {
    return ordenA - ordenB;
  }

  return String(a.Nombre || '').localeCompare(String(b.Nombre || ''));
}

function generarIdControlLaudo_() {
  return 'LAU-' + Date.now();
}

function convertirUrlPdfControlLaudoDrive_(id) {
  return 'https://drive.google.com/file/d/' + id + '/view';
}

function limpiarNombreControlLaudoArchivo_(nombre) {
  return String(nombre || 'archivo.pdf')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w.\-]/g, '');
}

function eliminarArchivoControlLaudoDrive_(id) {
  try {
    DriveApp.getFileById(id).setTrashed(true);
  } catch (error) {
    Logger.log(error);
  }
}

function respuestaControlLaudosOk_(data) {
  return {
    success: true,
    ok: true,
    data: data
  };
}

function respuestaControlLaudosError_(mensaje) {
  return {
    success: false,
    ok: false,
    message: mensaje,
    mensaje: mensaje
  };
}
