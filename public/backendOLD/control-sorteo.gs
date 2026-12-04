const SHEET_ARBITROS_SORTEO = 'Arbitros';
const SHEET_SORTEOS = 'Sorteos';

function getArbitrosSorteo() {
  const hoja = obtenerHojaSorteo_(SHEET_ARBITROS_SORTEO);
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaSorteoOk_([]);
  }

  const cabeceras = datos[0];
  const arbitros = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaSorteo_(cabeceras, fila))
    .map(normalizarArbitroSorteo_)
    .sort((a, b) => String(a.Especialidad || '').localeCompare(String(b.Especialidad || '')) || String(a.Nombre || '').localeCompare(String(b.Nombre || '')));

  return respuestaSorteoOk_(arbitros);
}

function getSorteosAdmin() {
  const hoja = obtenerOCrearHojaSorteos_();
  const datos = hoja.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaSorteoOk_([]);
  }

  const cabeceras = datos[0];
  const sorteos = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaSorteo_(cabeceras, fila))
    .map(normalizarSorteo_)
    .sort((a, b) => obtenerTiempoSorteo_(b.FechaSorteo) - obtenerTiempoSorteo_(a.FechaSorteo));

  return respuestaSorteoOk_(sorteos);
}

function realizarSorteo(data) {
  const especialidad = String(data.especialidad || data.Especialidad || '').trim();
  const creadoPor = String(data.creadoPor || data.CreadoPor || '').trim();
  const observacion = String(data.observacion || data.Observacion || '').trim();
  const idsSeleccionados = obtenerIdsArbitrosSeleccionados_(data);

  if (!especialidad) {
    return respuestaSorteoError_('Seleccione una especialidad para realizar el sorteo');
  }

  const hojaArbitros = obtenerHojaSorteo_(SHEET_ARBITROS_SORTEO);
  const datos = hojaArbitros.getDataRange().getValues();

  if (datos.length <= 1) {
    return respuestaSorteoError_('No hay árbitros registrados');
  }

  const cabeceras = datos[0];
  let arbitros = datos
    .slice(1)
    .filter(fila => fila.some(celda => celda !== ''))
    .map(fila => convertirFilaSorteo_(cabeceras, fila))
    .map(normalizarArbitroSorteo_)
    .filter(item => String(item.Activo || '').trim().toUpperCase() === 'SI')
    .filter(item => String(item.Especialidad || '').trim() === especialidad);

  if (idsSeleccionados.length > 0) {
    const permitidos = {};

    idsSeleccionados.forEach(function(idArbitro) {
      permitidos[String(idArbitro || '').trim()] = true;
    });

    arbitros = arbitros.filter(function(item) {
      return permitidos[String(item.Id || '').trim()] === true;
    });

    if (arbitros.length < 3) {
      return respuestaSorteoError_('Se necesitan al menos 3 árbitros seleccionados, activos y de la especialidad elegida');
    }
  }

  if (arbitros.length < 3) {
    return respuestaSorteoError_('Se necesitan al menos 3 árbitros activos para esta especialidad');
  }

  const seleccionados = mezclarSorteo_(arbitros).slice(0, 3);
  const hojaSorteos = obtenerOCrearHojaSorteos_();
  const id = generarIdSorteo_();
  const ahora = new Date();

  const fila = [
    id,
    ahora,
    especialidad,
    seleccionados[0].Nombre || '',
    seleccionados[1].Nombre || '',
    seleccionados[2].Nombre || '',
    seleccionados[0].Id || '',
    seleccionados[1].Id || '',
    seleccionados[2].Id || '',
    creadoPor,
    '',
    'NO',
    '',
    observacion
  ];

  hojaSorteos.appendRow(fila);

  const sorteo = {
    Id: id,
    FechaSorteo: ahora,
    Especialidad: especialidad,
    Arbitro1: seleccionados[0].Nombre || '',
    Arbitro2: seleccionados[1].Nombre || '',
    Arbitro3: seleccionados[2].Nombre || '',
    Arbitro1Id: seleccionados[0].Id || '',
    Arbitro2Id: seleccionados[1].Id || '',
    Arbitro3Id: seleccionados[2].Id || '',
    CreadoPor: creadoPor,
    CorreoDestino: '',
    CorreoEnviado: 'NO',
    FechaEnvioCorreo: '',
    Observacion: observacion
  };

  return respuestaSorteoOk_({
    mensaje: idsSeleccionados.length > 0 ? 'Sorteo registrado con árbitros seleccionados' : 'Sorteo registrado correctamente',
    sorteo: normalizarSorteo_(sorteo)
  });
}

function enviarCorreoSorteo(data) {
  const id = String(data.id || data.Id || '').trim();
  const correoDestino = String(data.correoDestino || data.CorreoDestino || '').trim();

  if (!id) {
    return respuestaSorteoError_('Falta el ID del sorteo');
  }

  if (!correoDestino) {
    return respuestaSorteoError_('Ingrese un correo de destino');
  }

  const hoja = obtenerOCrearHojaSorteos_();
  const datos = hoja.getDataRange().getValues();
  const cabeceras = datos[0];
  const filaIndex = buscarFilaSorteoPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaSorteoError_('No se encontró el sorteo');
  }

  const sorteo = normalizarSorteo_(convertirFilaSorteo_(cabeceras, datos[filaIndex]));
  const asunto = 'Resultado de sorteo de árbitros - CECARD';
  const cuerpo = construirCuerpoCorreoSorteo_(sorteo);

  MailApp.sendEmail(correoDestino, asunto, cuerpo);

  const ahora = new Date();
  actualizarCeldaSorteo_(hoja, cabeceras, filaIndex, 'CorreoDestino', correoDestino);
  actualizarCeldaSorteo_(hoja, cabeceras, filaIndex, 'CorreoEnviado', 'SI');
  actualizarCeldaSorteo_(hoja, cabeceras, filaIndex, 'FechaEnvioCorreo', ahora);

  return respuestaSorteoOk_({
    mensaje: 'Correo enviado correctamente',
    id: id,
    correoDestino: correoDestino
  });
}

function obtenerOCrearHojaSorteos_() {
  const ss = getSpreadsheet_();
  let hoja = ss.getSheetByName(SHEET_SORTEOS);

  if (!hoja) {
    hoja = ss.insertSheet(SHEET_SORTEOS);
  }

  asegurarCabeceraSorteos_(hoja);
  return hoja;
}

function asegurarCabeceraSorteos_(hoja) {
  const cabeceras = [
    'Id',
    'FechaSorteo',
    'Especialidad',
    'Arbitro1',
    'Arbitro2',
    'Arbitro3',
    'Arbitro1Id',
    'Arbitro2Id',
    'Arbitro3Id',
    'CreadoPor',
    'CorreoDestino',
    'CorreoEnviado',
    'FechaEnvioCorreo',
    'Observacion'
  ];

  const lastColumn = Math.max(hoja.getLastColumn(), cabeceras.length);
  const actual = hoja.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
  const vacia = actual.join('').trim() === '';

  if (vacia) {
    hoja.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
    return;
  }

  for (let i = 0; i < cabeceras.length; i++) {
    if (!actual[i]) {
      hoja.getRange(1, i + 1).setValue(cabeceras[i]);
    }
  }
}

function obtenerHojaSorteo_(nombre) {
  const hoja = getSheet_(nombre);

  if (!hoja) {
    throw new Error('No existe la hoja ' + nombre);
  }

  return hoja;
}

function convertirFilaSorteo_(cabeceras, fila) {
  const item = {};

  cabeceras.forEach(function(cabecera, index) {
    item[cabecera] = fila[index];
  });

  return item;
}

function normalizarArbitroSorteo_(item) {
  return {
    Id: String(item.Id || '').trim(),
    Nombre: String(item.Nombre || '').trim(),
    Profesion: String(item.Profesion || '').trim(),
    Especialidad: String(item.Especialidad || '').trim(),
    Administrativo: String(item.Administrativo || '').trim(),
    Contrataciones: String(item.Contrataciones || '').trim(),
    Arbitraje: String(item.Arbitraje || '').trim(),
    PuedePresidente: String(item.PuedePresidente || '').trim(),
    Activo: String(item.Activo || 'SI').trim().toUpperCase(),
    FechaCreacion: item.FechaCreacion || '',
    FechaActualizacion: item.FechaActualizacion || ''
  };
}

function normalizarSorteo_(item) {
  return {
    Id: String(item.Id || '').trim(),
    FechaSorteo: formatearFechaSorteo_(item.FechaSorteo),
    Especialidad: String(item.Especialidad || '').trim(),
    Arbitro1: String(item.Arbitro1 || '').trim(),
    Arbitro2: String(item.Arbitro2 || '').trim(),
    Arbitro3: String(item.Arbitro3 || '').trim(),
    Arbitro1Id: String(item.Arbitro1Id || '').trim(),
    Arbitro2Id: String(item.Arbitro2Id || '').trim(),
    Arbitro3Id: String(item.Arbitro3Id || '').trim(),
    CreadoPor: String(item.CreadoPor || '').trim(),
    CorreoDestino: String(item.CorreoDestino || '').trim(),
    CorreoEnviado: String(item.CorreoEnviado || 'NO').trim().toUpperCase(),
    FechaEnvioCorreo: formatearFechaSorteo_(item.FechaEnvioCorreo),
    Observacion: String(item.Observacion || '').trim()
  };
}

function buscarFilaSorteoPorId_(datos, id) {
  if (!id || datos.length <= 1) {
    return -1;
  }

  const cabeceras = datos[0];
  const indexId = cabeceras.indexOf('Id');

  if (indexId === -1) {
    return -1;
  }

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexId] || '').trim() === String(id).trim()) {
      return i;
    }
  }

  return -1;
}

function actualizarCeldaSorteo_(hoja, cabeceras, filaIndex, columna, valor) {
  const index = cabeceras.indexOf(columna);

  if (index !== -1) {
    hoja.getRange(filaIndex + 1, index + 1).setValue(valor);
  }
}

function mezclarSorteo_(lista) {
  const copia = lista.slice();

  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copia[i];
    copia[i] = copia[j];
    copia[j] = temp;
  }

  return copia;
}

function obtenerIdsArbitrosSeleccionados_(data) {
  const valor = data.arbitroIds || data.idsArbitros || data.arbitrosSeleccionados || data.ArbitroIds || [];

  if (Array.isArray(valor)) {
    return valor
      .map(function(id) { return String(id || '').trim(); })
      .filter(function(id) { return id !== ''; });
  }

  if (typeof valor === 'string') {
    return valor
      .split(',')
      .map(function(id) { return String(id || '').trim(); })
      .filter(function(id) { return id !== ''; });
  }

  return [];
}

function construirCuerpoCorreoSorteo_(sorteo) {
  return [
    'CECARD - Resultado de sorteo de árbitros',
    '',
    'Fecha del sorteo: ' + sorteo.FechaSorteo,
    'Especialidad: ' + sorteo.Especialidad,
    'Registrado por: ' + (sorteo.CreadoPor || '-'),
    '',
    'Árbitros seleccionados:',
    '1. Titular: ' + sorteo.Arbitro1,
    '2. Sub titular 1: ' + sorteo.Arbitro2,
    '3. Sub titular 2: ' + sorteo.Arbitro3,
    '',
    sorteo.Observacion ? 'Observación: ' + sorteo.Observacion : '',
    '',
    'Este mensaje fue generado desde el panel interno de CECARD.'
  ].filter(function(linea) {
    return linea !== null && linea !== undefined;
  }).join('\n');
}

function obtenerTiempoSorteo_(fecha) {
  if (!fecha) {
    return 0;
  }

  if (Object.prototype.toString.call(fecha) === '[object Date]' && !isNaN(fecha.getTime())) {
    return fecha.getTime();
  }

  const fechaObj = new Date(fecha);
  return isNaN(fechaObj.getTime()) ? 0 : fechaObj.getTime();
}

function formatearFechaSorteo_(fecha) {
  if (!fecha) {
    return '';
  }

  let fechaObj = null;

  if (Object.prototype.toString.call(fecha) === '[object Date]' && !isNaN(fecha.getTime())) {
    fechaObj = fecha;
  } else {
    fechaObj = new Date(fecha);
  }

  if (!fechaObj || isNaN(fechaObj.getTime())) {
    return String(fecha || '');
  }

  const dia = String(fechaObj.getDate()).padStart(2, '0');
  const mes = String(fechaObj.getMonth() + 1).padStart(2, '0');
  const anio = fechaObj.getFullYear();
  const hora = String(fechaObj.getHours()).padStart(2, '0');
  const minuto = String(fechaObj.getMinutes()).padStart(2, '0');

  return dia + '/' + mes + '/' + anio + ' ' + hora + ':' + minuto;
}

function generarIdSorteo_() {
  return 'SOR-' + Date.now();
}

function respuestaSorteoOk_(data) {
  return {
    success: true,
    ok: true,
    data: data
  };
}

function respuestaSorteoError_(mensaje) {
  return {
    success: false,
    ok: false,
    message: mensaje,
    mensaje: mensaje
  };
}
