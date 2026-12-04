const SHEET_CONTROL_CAPACITACIONES = 'Control_Capacitaciones';
const DRIVE_CAPACITACIONES_ID = '1vFKmW5oEZJoFZ80LFQ_38-c0xzCl--uj';

function getCapacitacionesPublicas() {
  const hoja = obtenerHojaControlCapacitaciones_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlCapOk_([]);
  }

  const cabeceras = datos[0];
  const capacitaciones = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaControlCapacitacion_(cabeceras, fila))
    .filter(item => String(item.Publicado || '').trim().toUpperCase() === 'SI')
    .map(item => {
      item.Estado = calcularEstadoControlCap_(item.Fecha);
      return item;
    })
    .sort((a, b) => obtenerTiempoControlCap_(b.Fecha) - obtenerTiempoControlCap_(a.Fecha));

  return respuestaControlCapOk_(capacitaciones);
}

function getCapacitacionesAdmin() {
  const hoja = obtenerHojaControlCapacitaciones_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlCapOk_([]);
  }

  const cabeceras = datos[0];
  const capacitaciones = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaControlCapacitacion_(cabeceras, fila))
    .map(item => {
      item.Estado = calcularEstadoControlCap_(item.Fecha);
      return item;
    })
    .sort((a, b) => obtenerTiempoControlCap_(b.FechaCreacion) - obtenerTiempoControlCap_(a.FechaCreacion));

  return respuestaControlCapOk_(capacitaciones);
}

function crearCapacitacion(data) {
  const hoja = obtenerHojaControlCapacitaciones_();
  const id = generarIdControlCapacitacion_();
  const fecha = data.fecha || data.Fecha || '';
  const anio = obtenerAnioControlCap_(fecha);
  const estado = calcularEstadoControlCap_(fecha);
  const ahora = new Date();

  let imagenUrl = '';
  let imagenId = '';
  let pdfUrl = '';
  let pdfId = '';

  if (data.imagenBase64 && data.imagenNombre && data.imagenMimeType) {
    const imagen = guardarArchivoControlCapacitacion_({
      anio: anio,
      tipo: 'afiches',
      nombre: data.imagenNombre,
      base64: data.imagenBase64,
      mimeType: data.imagenMimeType,
      prefijo: id
    });

    imagenUrl = imagen.url;
    imagenId = imagen.id;
  }

  if (data.pdfBase64 && data.pdfNombre && data.pdfMimeType) {
    const pdf = guardarArchivoControlCapacitacion_({
      anio: anio,
      tipo: 'pdfs',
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
    data.titulo || data.Titulo || '',
    fecha,
    anio,
    data.descripcion || data.Descripcion || '',
    imagenUrl,
    imagenId,
    pdfUrl,
    pdfId,
    estado,
    data.publicado || data.Publicado || 'SI',
    data.creadoPor || data.CreadoPor || '',
    ahora,
    ahora
  ]);

  return respuestaControlCapOk_({
    mensaje: 'Capacitación creada correctamente',
    id: id
  });
}

function actualizarCapacitacion(data) {
  const hoja = obtenerHojaControlCapacitaciones_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaControlCapError_('No hay capacitaciones registradas');
  }

  const cabeceras = datos[0];
  const id = data.id || data.Id;
  const filaIndex = buscarFilaControlCapPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlCapError_('No se encontró la capacitación');
  }

  const actual = convertirFilaControlCapacitacion_(cabeceras, datos[filaIndex]);
  const fecha = data.fecha || data.Fecha || actual.Fecha || '';
  const anio = obtenerAnioControlCap_(fecha);
  const estado = calcularEstadoControlCap_(fecha);
  const ahora = new Date();

  let imagenUrl = actual.ImagenUrl || '';
  let imagenId = actual.ImagenId || '';
  let pdfUrl = actual.PdfUrl || '';
  let pdfId = actual.PdfId || '';

  if (data.imagenBase64 && data.imagenNombre && data.imagenMimeType) {
    if (imagenId) {
      eliminarArchivoControlCapDrive_(imagenId);
    }

    const imagen = guardarArchivoControlCapacitacion_({
      anio: anio,
      tipo: 'afiches',
      nombre: data.imagenNombre,
      base64: data.imagenBase64,
      mimeType: data.imagenMimeType,
      prefijo: id
    });

    imagenUrl = imagen.url;
    imagenId = imagen.id;
  }

  if (data.pdfBase64 && data.pdfNombre && data.pdfMimeType) {
    if (pdfId) {
      eliminarArchivoControlCapDrive_(pdfId);
    }

    const pdf = guardarArchivoControlCapacitacion_({
      anio: anio,
      tipo: 'pdfs',
      nombre: data.pdfNombre,
      base64: data.pdfBase64,
      mimeType: data.pdfMimeType,
      prefijo: id
    });

    pdfUrl = pdf.url;
    pdfId = pdf.id;
  }

  const nuevaFila = [
    id,
    data.titulo || data.Titulo || actual.Titulo || '',
    fecha,
    anio,
    data.descripcion || data.Descripcion || actual.Descripcion || '',
    imagenUrl,
    imagenId,
    pdfUrl,
    pdfId,
    estado,
    data.publicado || data.Publicado || actual.Publicado || 'SI',
    data.creadoPor || data.CreadoPor || actual.CreadoPor || '',
    actual.FechaCreacion || ahora,
    ahora
  ];

  hoja.getRange(filaIndex + 1, 1, 1, nuevaFila.length).setValues([nuevaFila]);

  return respuestaControlCapOk_({
    mensaje: 'Capacitación actualizada correctamente',
    id: id
  });
}

function cambiarPublicacionCapacitacion(data) {
  const hoja = obtenerHojaControlCapacitaciones_();
  const datos = hoja.getDataRange().getValues();
  const id = data.id || data.Id;
  const publicado = data.publicado || data.Publicado || 'NO';
  const filaIndex = buscarFilaControlCapPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlCapError_('No se encontró la capacitación');
  }

  const cabeceras = datos[0];
  const columnaPublicado = cabeceras.indexOf('Publicado') + 1;
  const columnaActualizacion = cabeceras.indexOf('FechaActualizacion') + 1;

  if (columnaPublicado === 0) {
    return respuestaControlCapError_('No existe la columna Publicado');
  }

  hoja.getRange(filaIndex + 1, columnaPublicado).setValue(publicado);

  if (columnaActualizacion > 0) {
    hoja.getRange(filaIndex + 1, columnaActualizacion).setValue(new Date());
  }

  return respuestaControlCapOk_({
    mensaje: 'Publicación actualizada',
    id: id,
    publicado: publicado
  });
}

function eliminarCapacitacion(data) {
  const hoja = obtenerHojaControlCapacitaciones_();
  const datos = hoja.getDataRange().getValues();
  const id = data.id || data.Id;
  const filaIndex = buscarFilaControlCapPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlCapError_('No se encontró la capacitación');
  }

  const cabeceras = datos[0];
  const capacitacion = convertirFilaControlCapacitacion_(cabeceras, datos[filaIndex]);

  if (capacitacion.ImagenId) {
    eliminarArchivoControlCapDrive_(capacitacion.ImagenId);
  }

  if (capacitacion.PdfId) {
    eliminarArchivoControlCapDrive_(capacitacion.PdfId);
  }

  hoja.deleteRow(filaIndex + 1);

  return respuestaControlCapOk_({
    mensaje: 'Capacitación eliminada correctamente',
    id: id
  });
}

function guardarArchivoControlCapacitacion_(config) {
  const carpeta = obtenerCarpetaControlCapacitacion_(config.anio, config.tipo);
  const bytes = Utilities.base64Decode(config.base64);
  const nombreLimpio = limpiarNombreControlCapArchivo_(config.nombre);
  const nombreFinal = config.prefijo + '-' + Date.now() + '-' + nombreLimpio;
  const blob = Utilities.newBlob(bytes, config.mimeType, nombreFinal);
  const archivo = carpeta.createFile(blob);

  archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const archivoId = archivo.getId();
  const url = config.tipo === 'afiches'
    ? convertirUrlImagenControlCapDrive_(archivoId)
    : convertirUrlPdfControlCapDrive_(archivoId);

  return {
    id: archivoId,
    url: url
  };
}

function obtenerCarpetaControlCapacitacion_(anio, tipo) {
  const carpetaPrincipal = DriveApp.getFolderById(DRIVE_CAPACITACIONES_ID);
  const carpetaAnio = obtenerOCrearCarpetaControlCap_(carpetaPrincipal, String(anio));
  return obtenerOCrearCarpetaControlCap_(carpetaAnio, tipo);
}

function obtenerOCrearCarpetaControlCap_(carpetaPadre, nombre) {
  const carpetas = carpetaPadre.getFoldersByName(nombre);

  if (carpetas.hasNext()) {
    return carpetas.next();
  }

  return carpetaPadre.createFolder(nombre);
}

function obtenerHojaControlCapacitaciones_() {
  const hoja = getSheet_(SHEET_CONTROL_CAPACITACIONES);

  if (!hoja) {
    throw new Error('No existe la hoja Control_Capacitaciones');
  }

  return hoja;
}

function convertirFilaControlCapacitacion_(cabeceras, fila) {
  const item = {};

  cabeceras.forEach(function(cabecera, index) {
    item[cabecera] = fila[index];
  });

  return item;
}

function buscarFilaControlCapPorId_(datos, id) {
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

function generarIdControlCapacitacion_() {
  return 'CAP-' + Date.now();
}

function obtenerAnioControlCap_(fecha) {
  const fechaNormal = normalizarFechaControlCap_(fecha);

  if (fechaNormal) {
    return fechaNormal.getFullYear();
  }

  return new Date().getFullYear();
}

function obtenerTiempoControlCap_(fecha) {
  const fechaNormal = normalizarFechaControlCap_(fecha);
  return fechaNormal ? fechaNormal.getTime() : 0;
}

function calcularEstadoControlCap_(fecha) {
  const fechaNormal = normalizarFechaControlCap_(fecha);

  if (!fechaNormal) {
    return 'Próximamente';
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  fechaNormal.setHours(0, 0, 0, 0);

  if (fechaNormal.getTime() > hoy.getTime()) {
    return 'Próximamente';
  }

  if (fechaNormal.getTime() === hoy.getTime()) {
    return 'En curso';
  }

  return 'Finalizado';
}

function normalizarFechaControlCap_(fecha) {
  if (!fecha) {
    return null;
  }

  if (Object.prototype.toString.call(fecha) === '[object Date]' && !isNaN(fecha.getTime())) {
    return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  }

  const texto = String(fecha).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const partesIso = texto.split('-');
    return new Date(Number(partesIso[0]), Number(partesIso[1]) - 1, Number(partesIso[2]));
  }

  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(texto)) {
    const partes = texto.split('/');
    return new Date(Number(partes[2]), Number(partes[1]) - 1, Number(partes[0]));
  }

  const fechaObj = new Date(texto);

  if (!isNaN(fechaObj.getTime())) {
    return new Date(fechaObj.getFullYear(), fechaObj.getMonth(), fechaObj.getDate());
  }

  return null;
}

function convertirUrlImagenControlCapDrive_(id) {
  return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1000';
}

function convertirUrlPdfControlCapDrive_(id) {
  return 'https://drive.google.com/file/d/' + id + '/view';
}

function limpiarNombreControlCapArchivo_(nombre) {
  return String(nombre || 'archivo')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w.\-]/g, '');
}

function eliminarArchivoControlCapDrive_(id) {
  try {
    DriveApp.getFileById(id).setTrashed(true);
  } catch (error) {
    Logger.log(error);
  }
}

function respuestaControlCapOk_(data) {
  return {
    success: true,
    ok: true,
    data: data
  };
}

function respuestaControlCapError_(mensaje) {
  return {
    success: false,
    ok: false,
    message: mensaje,
    mensaje: mensaje
  };
}
