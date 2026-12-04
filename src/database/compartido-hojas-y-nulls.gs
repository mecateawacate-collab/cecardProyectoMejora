var CECARD_CARPETA_CONFIGURACION_ID_ = '1UoNMp_jIGezcsBPcOGQ7pTtGyU5Qz0e-';
var CECARD_CONTEXTO_REQUEST_ = null;

var CECARD_TABLA_CACHE_TTL_ = 60;
var CECARD_ESTRUCTURA_CACHE_TTL_ = 300;
var CECARD_CARPETA_CACHE_TTL_ = 21600;
var CECARD_CACHE_CHUNK_CHARS_ = 40000;
var CECARD_CACHE_MAX_CHUNKS_ = 20;


function iniciarContextoRequest_() {
  CECARD_CONTEXTO_REQUEST_ = {
    spreadsheet: null,
    hojas: {},
    estructuras: {},
    tablas: {},
    carpetas: {},
    bloqueo: false,
    clavesCampos: new WeakMap(),
    cacheScript: null
  };
}

function contextoRequest_() {
  if (!CECARD_CONTEXTO_REQUEST_) iniciarContextoRequest_();
  return CECARD_CONTEXTO_REQUEST_;
}

function cacheScript_() {
  var ctx = contextoRequest_();
  if (!ctx.cacheScript) ctx.cacheScript = CacheService.getScriptCache();
  return ctx.cacheScript;
}

function respuestaJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ok_(data, mensaje) {
  var r = { success: true, ok: true, data: data === undefined ? null : data };
  if (mensaje) r.message = mensaje;
  return r;
}

function error_(mensaje, detalle) {
  var r = {
    success: false,
    ok: false,
    message: mensaje || 'No se pudo completar la operación.'
  };
  if (detalle) r.detail = String(detalle);
  return r;
}

function payload_(e) {
  var out = {};

  if (e && e.parameter) {
    Object.keys(e.parameter).forEach(function(k) {
      out[k] = e.parameter[k];
    });
  }

  if (e && e.postData && e.postData.contents) {
    try {
      var json = JSON.parse(e.postData.contents);
      if (json && typeof json === 'object') {
        Object.keys(json).forEach(function(k) {
          out[k] = json[k];
        });
      }
    } catch (e) {}
  }

  return out;
}

function accion_(e) {
  var p = payload_(e);
  return texto_(p.action || p.accion);
}

function texto_(v) {
  return valor_(v);
}

function lower_(v) {
  return texto_(v).toLowerCase();
}

function si_(v) {
  return /^(si|sí|true|1|activo|publicado)$/i.test(texto_(v));
}

function fechaAhora_() {
  return new Date();
}

function valor_(v) {
  if (v === null || v === undefined) return '';

  var s = String(v).trim();
  return /^(null|undefined|n\/a)$/i.test(s) ? '' : s;
}

function claveCabecera_(v) {
  return texto_(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

function id_(prefijo) {
  return prefijo + '-' +
    Utilities.getUuid()
      .replace(/-/g, '')
      .substring(0, 16)
      .toUpperCase();
}


function claveCache_(tipo, nombre) {
  return 'cecard:' + tipo + ':' + lower_(nombre);
}

function leerJsonCache_(clave) {
  try {
    var raw = cacheScript_().get(clave);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function guardarJsonCache_(clave, valor, ttl) {
  try {
    cacheScript_().put(clave, JSON.stringify(valor), ttl);
  } catch (e) {}
}

function leerTablaCache_(nombre) {
  try {
    var cache = cacheScript_();
    var base = claveCache_('tabla', nombre);
    var meta = cache.get(base + ':meta');

    if (!meta) return null;

    var cantidad = Number(meta);
    if (!cantidad || cantidad > CECARD_CACHE_MAX_CHUNKS_) return null;

    var claves = [];
    for (var i = 0; i < cantidad; i++) claves.push(base + ':' + i);

    var partes = cache.getAll(claves);
    var raw = '';

    for (var j = 0; j < claves.length; j++) {
      if (partes[claves[j]] === undefined) return null;
      raw += partes[claves[j]];
    }

    var filas = JSON.parse(raw);
    return Array.isArray(filas) ? filas : null;
  } catch (e) {
    return null;
  }
}

function guardarTablaCache_(nombre, filas) {
  try {
    var raw = JSON.stringify(filas || []);
    var cantidad = Math.ceil(raw.length / CECARD_CACHE_CHUNK_CHARS_);

    if (!cantidad) cantidad = 1;
    if (cantidad > CECARD_CACHE_MAX_CHUNKS_) return;

    var base = claveCache_('tabla', nombre);
    var datos = {};
    datos[base + ':meta'] = String(cantidad);

    for (var i = 0; i < cantidad; i++) {
      datos[base + ':' + i] = raw.substring(
        i * CECARD_CACHE_CHUNK_CHARS_,
        (i + 1) * CECARD_CACHE_CHUNK_CHARS_
      );
    }

    cacheScript_().putAll(datos, CECARD_TABLA_CACHE_TTL_);
  } catch (e) {}
}

function borrarTablaCache_(nombre) {
  try {
    var cache = cacheScript_();
    var base = claveCache_('tabla', nombre);
    var meta = Number(cache.get(base + ':meta') || 0);
    var claves = [base + ':meta'];

    for (var i = 0; i < meta; i++) claves.push(base + ':' + i);

    cache.removeAll(claves);
  } catch (e) {}
}

function borrarEstructuraCache_(nombre) {
  try {
    cacheScript_().remove(claveCache_('estructura', nombre));
  } catch (e) {}
}


function spreadsheet_() {
  var ctx = contextoRequest_();
  if (ctx.spreadsheet) return ctx.spreadsheet;

  var props = PropertiesService.getScriptProperties();
  var id = texto_(props.getProperty('SPREADSHEET_ID') || CECARD_CONFIG.SPREADSHEET_ID);

  if (id) {
    ctx.spreadsheet = SpreadsheetApp.openById(id);
    return ctx.spreadsheet;
  }

  var activo = SpreadsheetApp.getActiveSpreadsheet();

  if (!activo) {
    throw new Error(
      'Configure la propiedad de script SPREADSHEET_ID o vincule Apps Script al documento de Sheets.'
    );
  }

  ctx.spreadsheet = activo;
  return activo;
}

function hoja_(nombre, crear) {
  var ctx = contextoRequest_();
  var key = lower_(nombre);

  if (ctx.hojas[key]) return ctx.hojas[key];

  var ss = spreadsheet_();
  var hoja = ss.getSheetByName(nombre);

  if (!hoja) {
    var hojas = ss.getSheets();

    for (var i = 0; i < hojas.length; i++) {
      if (lower_(hojas[i].getName()) === key) {
        hoja = hojas[i];
        break;
      }
    }
  }

  if (!hoja && crear) {
    hoja = ss.insertSheet(nombre);

    var cabeceras = CECARD_CONFIG.CABECERAS[nombre] || [];
    if (cabeceras.length) {
      hoja.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
    }
  }

  if (!hoja) return null;

  ctx.hojas[key] = hoja;
  return hoja;
}

function construirIndice_(cabeceras) {
  var indice = {};

  cabeceras.forEach(function(cabecera, i) {
    indice[claveCabecera_(cabecera)] = i;
  });

  return indice;
}

function estructuraTabla_(nombre, crear) {
  var ctx = contextoRequest_();
  var key = lower_(nombre);

  if (ctx.estructuras[key]) return ctx.estructuras[key];

  var hoja = hoja_(nombre, crear !== false);

  if (!hoja) {
    return { hoja: null, cabeceras: [], indice: {} };
  }

  var cache = leerJsonCache_(claveCache_('estructura', nombre));

  if (cache && Array.isArray(cache.cabeceras)) {
    var desdeCache = {
      hoja: hoja,
      cabeceras: cache.cabeceras,
      indice: construirIndice_(cache.cabeceras)
    };

    ctx.estructuras[key] = desdeCache;
    return desdeCache;
  }

  var ultimaColumna = hoja.getLastColumn();

  if (ultimaColumna < 1) {
    var base = CECARD_CONFIG.CABECERAS[nombre] || [];

    if (base.length) {
      hoja.getRange(1, 1, 1, base.length).setValues([base]);
      ultimaColumna = base.length;
    }
  }

  var cabeceras = ultimaColumna
    ? hoja.getRange(1, 1, 1, ultimaColumna).getDisplayValues()[0]
    : [];

  var estructura = {
    hoja: hoja,
    cabeceras: cabeceras,
    indice: construirIndice_(cabeceras)
  };

  ctx.estructuras[key] = estructura;

  guardarJsonCache_(
    claveCache_('estructura', nombre),
    { cabeceras: cabeceras },
    CECARD_ESTRUCTURA_CACHE_TTL_
  );

  return estructura;
}

function filaObjeto_(estructura, fila, valores) {
  if (!valores) {
    valores = estructura.hoja
      .getRange(fila, 1, 1, estructura.cabeceras.length)
      .getDisplayValues()[0];
  }

  var obj = { _fila: fila };

  estructura.cabeceras.forEach(function(cabecera, i) {
    obj[cabecera] = valor_(valores[i]);
  });

  return obj;
}

function tabla_(nombre, crear) {
  var ctx = contextoRequest_();
  var key = lower_(nombre);

  if (ctx.tablas[key]) return ctx.tablas[key];

  var estructura = estructuraTabla_(nombre, crear);

  if (!estructura.hoja) {
    return { hoja: null, cabeceras: [], indice: {}, filas: [] };
  }

  var filasCache = leerTablaCache_(nombre);

  if (filasCache) {
    var tablaCache = {
      hoja: estructura.hoja,
      cabeceras: estructura.cabeceras,
      indice: estructura.indice,
      filas: filasCache
    };

    ctx.tablas[key] = tablaCache;
    return tablaCache;
  }

  var ultimaFila = estructura.hoja.getLastRow();
  var filas = [];

  if (ultimaFila > 1 && estructura.cabeceras.length) {
    var valores = estructura.hoja
      .getRange(2, 1, ultimaFila - 1, estructura.cabeceras.length)
      .getDisplayValues();

    filas = valores.map(function(row, i) {
      return filaObjeto_(estructura, i + 2, row);
    });
  }

  var tabla = {
    hoja: estructura.hoja,
    cabeceras: estructura.cabeceras,
    indice: estructura.indice,
    filas: filas
  };

  ctx.tablas[key] = tabla;
  guardarTablaCache_(nombre, filas);

  return tabla;
}

function invalidarTabla_(nombre, estructuraTambien) {
  var ctx = contextoRequest_();
  var key = lower_(nombre);

  delete ctx.tablas[key];
  borrarTablaCache_(nombre);

  if (estructuraTambien) {
    delete ctx.estructuras[key];
    borrarEstructuraCache_(nombre);
  }
}

function campo_(obj, nombres, defecto) {
  nombres = Array.isArray(nombres) ? nombres : [nombres];

  var cache = contextoRequest_().clavesCampos;
  var claves = obj && typeof obj === 'object' ? cache.get(obj) : null;

  if (!claves) {
    claves = {};

    Object.keys(obj || {}).forEach(function(k) {
      claves[claveCabecera_(k)] = k;
    });

    if (obj && typeof obj === 'object') cache.set(obj, claves);
  }

  for (var i = 0; i < nombres.length; i++) {
    var original = claves[claveCabecera_(nombres[i])];
    var valor = original === undefined ? '' : valor_(obj[original]);

    if (valor !== '') return valor;
  }

  return defecto === undefined ? '' : defecto;
}

function asegurarCabeceras_(nombre) {
  asegurarEstructura_(nombre);
  return tabla_(nombre, true);
}

function asegurarEstructura_(nombre) {
  var t = estructuraTabla_(nombre, true);
  var requeridas = CECARD_CONFIG.CABECERAS[nombre] || [];

  var faltan = requeridas.filter(function(h) {
    return t.indice[claveCabecera_(h)] === undefined;
  });

  if (!faltan.length) return t;

  t.hoja
    .getRange(1, t.cabeceras.length + 1, 1, faltan.length)
    .setValues([faltan]);

  invalidarTabla_(nombre, true);
  return estructuraTabla_(nombre, true);
}

function filaDesdeDatos_(t, datos) {
  var porClave = {};

  Object.keys(datos || {}).forEach(function(k) {
    porClave[claveCabecera_(k)] = datos[k];
  });

  return t.cabeceras.map(function(h) {
    var valor = porClave[claveCabecera_(h)];
    return (valor === undefined || valor === null) ? '' : valor;
  });
}

function agregarVarias_(nombre, registros) {
  registros = Array.isArray(registros) ? registros : [];

  if (!registros.length) return [];

  return conBloqueo_(function() {
    var t = asegurarEstructura_(nombre);
    var inicio = Math.max(2, t.hoja.getLastRow() + 1);

    var filas = registros.map(function(datos) {
      return filaDesdeDatos_(t, datos);
    });

    t.hoja
      .getRange(inicio, 1, filas.length, t.cabeceras.length)
      .setValues(filas);

    invalidarTabla_(nombre, false);

    return filas.map(function(_, i) {
      return inicio + i;
    });
  });
}

function agregar_(nombre, datos) {
  return agregarVarias_(nombre, [datos])[0];
}

function actualizarFila_(nombre, fila, cambios) {
  return conBloqueo_(function() {
    var ctx = contextoRequest_();
    var key = lower_(nombre);

    if (ctx.tablas[key]) comprobarFilaActual_(nombre, fila);

    var t = asegurarEstructura_(nombre);
    var ultimaFila = t.hoja.getLastRow();

    if (!fila || fila < 2 || fila > ultimaFila) {
      throw new Error('La fila solicitada no existe.');
    }

    var rango = t.hoja.getRange(fila, 1, 1, t.cabeceras.length);
    var valores = rango.getValues()[0];
    var formulas = rango.getFormulas()[0];

    formulas.forEach(function(formula, i) {
      if (formula) valores[i] = formula;
    });

    Object.keys(cambios || {}).forEach(function(k) {
      var col = t.indice[claveCabecera_(k)];

      if (col === undefined) {
        throw new Error('No existe la columna: ' + k + '.');
      }

      var valorCambio = cambios[k];
      valores[col] = (valorCambio === undefined || valorCambio === null) ? '' : valorCambio;
    });

    rango.setValues([valores]);
    invalidarTabla_(nombre, false);
  });
}

function buscarFila_(nombre, campo, valor) {
  var target = texto_(valor);
  var campos = Array.isArray(campo) ? campo : [campo];
  var ctx = contextoRequest_();
  var key = lower_(nombre);

  if (ctx.tablas[key]) {
    var filasMemoria = ctx.tablas[key].filas;

    for (var i = 0; i < filasMemoria.length; i++) {
      if (texto_(campo_(filasMemoria[i], campos)) === target) {
        return filasMemoria[i];
      }
    }

    return null;
  }

  var t = estructuraTabla_(nombre, true);
  if (!t.hoja || !target) return null;

  var columnas = [];

  campos.forEach(function(nombreCampo) {
    var col = t.indice[claveCabecera_(nombreCampo)];
    if (col !== undefined && columnas.indexOf(col) < 0) columnas.push(col);
  });

  if (columnas.length === 1) {
    var ultimaFila = t.hoja.getLastRow();
    if (ultimaFila <= 1) return null;

    var celda = t.hoja
      .getRange(2, columnas[0] + 1, ultimaFila - 1, 1)
      .createTextFinder(target)
      .matchEntireCell(true)
      .matchCase(true)
      .useRegularExpression(false)
      .findNext();

    return celda ? filaObjeto_(t, celda.getRow()) : null;
  }

  var filas = tabla_(nombre, true).filas;

  for (var j = 0; j < filas.length; j++) {
    if (texto_(campo_(filas[j], campos)) === target) return filas[j];
  }

  return null;
}


function conBloqueo_(fn) {
  var ctx = contextoRequest_();

  if (ctx.bloqueo) return fn();

  var lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    throw new Error(
      'El sistema está ocupado con otra actualización. Espere unos segundos y vuelva a intentarlo.'
    );
  }

  ctx.bloqueo = true;

  try {
    return fn();
  } finally {
    ctx.bloqueo = false;
    lock.releaseLock();
  }
}

function comprobarFilaActual_(nombre, fila) {
  var previa = contextoRequest_().tablas[lower_(nombre)];
  var original = null;

  if (previa) {
    for (var i = 0; i < previa.filas.length; i++) {
      if (previa.filas[i]._fila === fila) {
        original = previa.filas[i];
        break;
      }
    }
  }

  var t = estructuraTabla_(nombre, true);

  if (!original || fila < 2 || fila > t.hoja.getLastRow()) {
    throw new Error('No se puede confirmar la fila. Actualice la lista.');
  }

  var actual = t.hoja
    .getRange(fila, 1, 1, t.cabeceras.length)
    .getDisplayValues()[0];

  var cambio = t.cabeceras.some(function(h, i) {
    return valor_(original[h]) !== valor_(actual[i]);
  });

  if (cambio) {
    throw new Error(
      'El registro cambió durante la operación. Actualice la lista antes de editar o eliminar.'
    );
  }
}

function eliminarFilaSeguro_(nombre, fila) {
  return conBloqueo_(function() {
    comprobarFilaActual_(nombre, fila);

    var hoja = hoja_(nombre, false);
    if (!hoja) throw new Error('La hoja solicitada no existe.');

    hoja.deleteRow(fila);
    invalidarTabla_(nombre, false);
  });
}


function normalizarTipoExpediente_(valor) {
  return texto_(valor)
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*/g, ' - ')
    .trim();
}

function mismoExpediente_(fila, expediente) {
  var tipoFila = normalizarTipoExpediente_(campo_(fila, 'tipo'));
  var tipoExp = normalizarTipoExpediente_(campo_(expediente, 'tipo'));

  if (tipoFila && tipoExp && tipoFila !== tipoExp) return false;

  var nroFila = normalizarNumeroExpediente_(
    campo_(fila, ['nroExpediente', 'expediente'])
  );

  var nroExp = normalizarNumeroExpediente_(
    campo_(expediente, ['nroExpediente', 'expediente'])
  );

  var anioFila = texto_(campo_(fila, 'anio'));
  var anioExp = texto_(campo_(expediente, 'anio'));

  if (nroFila && nroExp && anioFila && anioExp) {
    return (
      nroFila === nroExp &&
      anioFila === anioExp &&
      (!tipoFila || !tipoExp || tipoFila === tipoExp)
    );
  }

  var idFila = texto_(campo_(fila, ['idExpediente', 'id_expediente']));
  var idExp = texto_(campo_(expediente, ['idExpediente', 'id_expediente']));

  return (
    !!idFila &&
    !!idExp &&
    idFila === idExp &&
    (!tipoFila || !tipoExp || tipoFila === tipoExp)
  );
}

function normalizarEstadoRegistro_(v) {
  var x = lower_(v);

  if (!x || x === 'pendiente') return 'Pendiente';

  if (
    x === 'revision' ||
    x === 'revisión' ||
    x === 'en revision' ||
    x === 'en revisión' ||
    x === 'revisando'
  ) {
    return 'Revisando';
  }

  if (x === 'procesado') return 'Procesado';

  return texto_(v);
}


function carpetaRaiz_() {
  var ctx = contextoRequest_();

  if (ctx.carpetas.__raiz) return ctx.carpetas.__raiz;

  var props = PropertiesService.getScriptProperties();
  var id = texto_(props.getProperty('DRIVE_ROOT_ID') || CECARD_CONFIG.DRIVE_ROOT_ID);

  if (!id) throw new Error('Configure la propiedad de script DRIVE_ROOT_ID.');

  ctx.carpetas.__raiz = DriveApp.getFolderById(id);
  return ctx.carpetas.__raiz;
}

function cecardObtenerOCrearCarpeta_(padre, nombre) {
  var existente = padre.getFoldersByName(nombre);
  return existente.hasNext() ? existente.next() : padre.createFolder(nombre);
}

function leerCarpetaCache_(clave) {
  try {
    var cache = cacheScript_();
    var id = cache.get('cecard:carpeta:' + clave);

    if (!id) return null;

    try {
      return DriveApp.getFolderById(id);
    } catch (e) {
      cache.remove('cecard:carpeta:' + clave);
      return null;
    }
  } catch (e) {
    return null;
  }
}

function guardarCarpetaCache_(clave, carpeta) {
  try {
    cacheScript_().put(
      'cecard:carpeta:' + clave,
      carpeta.getId(),
      CECARD_CARPETA_CACHE_TTL_
    );
  } catch (e) {}
}

function subcarpeta_(modulo, esPdf, anioDestino) {
  var ctx = contextoRequest_();
  var moduloNormalizado = lower_(modulo);
  var ahora = new Date();
  var zona = Session.getScriptTimeZone();

  var anioActual = Utilities.formatDate(ahora, zona, 'yyyy');
  var mesActual = Utilities.formatDate(ahora, zona, 'MM');
  var recibido = texto_(anioDestino);

  var periodo = /^\d{4}-(0[1-9]|1[0-2])$/.test(recibido)
    ? recibido
    : /^\d{4}$/.test(recibido)
      ? recibido + '-' + mesActual
      : anioActual + '-' + mesActual;

  var tipoArchivo = esPdf ? 'pdfs' : 'afiches';
  var esCapacitacion = moduloNormalizado === 'capacitaciones';
  var esLaudo = moduloNormalizado === 'laudos';
  var usaConfiguracion = esCapacitacion || esLaudo;

  var key =
    moduloNormalizado +
    ':' +
    periodo +
    ':' +
    (usaConfiguracion ? tipoArchivo : 'general');

  if (ctx.carpetas[key]) return ctx.carpetas[key];

  var cache = leerCarpetaCache_(key);

  if (cache) {
    ctx.carpetas[key] = cache;
    return cache;
  }

  var destino;

  if (usaConfiguracion) {
    var configuracion = DriveApp.getFolderById(
      CECARD_CARPETA_CONFIGURACION_ID_
    );

    var nombreModulo = esCapacitacion ? 'Capacitaciones' : 'Laudos';
    var carpetaModulo = cecardObtenerOCrearCarpeta_(configuracion, nombreModulo);
    var carpetaPeriodo = cecardObtenerOCrearCarpeta_(carpetaModulo, periodo);

    destino = cecardObtenerOCrearCarpeta_(
      carpetaPeriodo,
      tipoArchivo
    );
  } else {
    var raiz = carpetaRaiz_();
    var carpetaModuloGeneral = cecardObtenerOCrearCarpeta_(raiz, modulo);

    destino = cecardObtenerOCrearCarpeta_(
      carpetaModuloGeneral,
      periodo
    );
  }

  ctx.carpetas[key] = destino;
  guardarCarpetaCache_(key, destino);

  return destino;
}

function cecardLimpiarNombreArchivo_(valor) {
  return texto_(valor)
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[-_.\s]+|[-_.\s]+$/g, '')
    .trim();
}

function cecardSepararNombreExtension_(nombre) {
  var limpio = cecardLimpiarNombreArchivo_(nombre);
  var pos = limpio.lastIndexOf('.');

  if (pos <= 0 || pos === limpio.length - 1) {
    return { base: limpio, extension: '' };
  }

  return {
    base: limpio.substring(0, pos),
    extension: limpio.substring(pos)
  };
}

function cecardPad2_(valor) {
  return ('0' + String(valor)).slice(-2);
}

function cecardFechaNombreArchivoHoy_() {
  return Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    'dd-MM-yyyy'
  );
}

function cecardExtraerFechaFinalNombre_(base) {
  var m = texto_(base).match(
    /^(.*?)[-_\s](\d{1,2})[-_](\d{1,2})[-_](\d{4})$/
  );

  if (!m) return { base: texto_(base), fecha: '' };

  var dia = Number(m[2]);
  var mes = Number(m[3]);

  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) {
    return { base: texto_(base), fecha: '' };
  }

  return {
    base: cecardLimpiarNombreArchivo_(m[1]),
    fecha: cecardPad2_(dia) + '-' + cecardPad2_(mes) + '-' + m[4]
  };
}

function cecardQuitarPrefijoArchivoSistema_(base, idPrefijo) {
  var salida = texto_(base);
  var prefijo = texto_(idPrefijo);

  if (
    prefijo &&
    salida.toLowerCase().indexOf((prefijo + '-').toLowerCase()) === 0
  ) {
    salida = salida.substring(prefijo.length + 1);
  }

  if (prefijo) {
    salida = salida.replace(/^CAP-[A-Z0-9]{12,40}-/i, '');
  }

  return cecardLimpiarNombreArchivo_(salida);
}

function cecardPareceNombreAutomatico_(base) {
  var x = texto_(base).replace(/^CAP-/i, '');
  return /^\d{10,}(?:[-_]\d{10,})*$/i.test(x);
}

function cecardConstruirNombreArchivo_(nombreOriginal, idPrefijo, nombreAlternativo) {
  var partes = cecardSepararNombreExtension_(nombreOriginal);

  var conFecha = cecardExtraerFechaFinalNombre_(
    cecardQuitarPrefijoArchivoSistema_(partes.base, idPrefijo)
  );

  var base = conFecha.base;

  if (!base || cecardPareceNombreAutomatico_(base)) {
    var alternativa = cecardLimpiarNombreArchivo_(nombreAlternativo || '');
    if (alternativa) base = alternativa;
  }

  if (!base) base = 'archivo';

  var fecha = conFecha.fecha || cecardFechaNombreArchivoHoy_();
  var prefijo = cecardLimpiarNombreArchivo_(idPrefijo);
  var piezas = [];

  if (prefijo) piezas.push(prefijo);

  piezas.push(base, fecha);

  return piezas.join('-') + partes.extension;
}

function tamanioBase64Estimado_(base64) {
  var longitud = base64.length;
  var padding = 0;

  if (longitud && base64.charAt(longitud - 1) === '=') padding++;
  if (longitud > 1 && base64.charAt(longitud - 2) === '=') padding++;

  return Math.floor(longitud * 3 / 4) - padding;
}

function guardarBase64_(modulo, base64, nombre, mime, idPrefijo, anioDestino) {
  base64 = texto_(base64);
  nombre = texto_(nombre);

  if (!base64 || !nombre) return { url: '', id: '' };

  if (base64.indexOf(',') >= 0) {
    base64 = base64.substring(base64.indexOf(',') + 1);
  }

  if (tamanioBase64Estimado_(base64) > CECARD_CONFIG.MAX_ARCHIVO_BYTES) {
    throw new Error('El archivo supera el máximo permitido.');
  }

  var bytes = Utilities.base64Decode(base64);

  if (bytes.length > CECARD_CONFIG.MAX_ARCHIVO_BYTES) {
    throw new Error('El archivo supera el máximo permitido.');
  }

  var opcionesDestino =
    anioDestino &&
    typeof anioDestino === 'object' &&
    !Array.isArray(anioDestino)
      ? anioDestino
      : null;

  var periodoDestino = opcionesDestino
    ? texto_(opcionesDestino.periodo || opcionesDestino.anio)
    : texto_(anioDestino);

  var limpio = nombre.replace(/[\\/:*?"<>|]/g, '_');
  var extension = '';
  var partesNombre = limpio.split('.');

  if (partesNombre.length > 1) {
    extension = '.' + partesNombre.pop();
    limpio = partesNombre.join('.');
  }

  var moduloNormalizado = lower_(modulo);
  var esCapacitacion = moduloNormalizado === 'capacitaciones';
  var esLaudo = moduloNormalizado === 'laudos';
  var esRecurso = moduloNormalizado === 'recursos';

  if (esCapacitacion) {
    var nombreCompleto = limpio + extension;

    nombreCompleto = cecardConstruirNombreArchivo_(
      nombreCompleto,
      idPrefijo,
      opcionesDestino && opcionesDestino.nombreAlternativo
    );

    var partesFinales = cecardSepararNombreExtension_(nombreCompleto);
    limpio = partesFinales.base;
    extension = partesFinales.extension;
  }

  limpio += extension;

  var mimeNormalizado = lower_(mime);
  var esPdf =
    mimeNormalizado === 'application/pdf' ||
    /\.pdf$/i.test(limpio);

  var carpetaDestino = subcarpeta_(
    modulo,
    esPdf,
    periodoDestino
  );

  var blob = Utilities.newBlob(
    bytes,
    mime || 'application/octet-stream',
    limpio
  );

  var archivo = carpetaDestino.createFile(blob);

  archivo.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  var archivoId = archivo.getId();
  var url;

  if (!esPdf && (esCapacitacion || esLaudo || esRecurso)) {
    url = 'https://drive.google.com/thumbnail?id=' +
      archivoId +
      '&sz=w1000';
  } else if (esPdf && (esCapacitacion || esLaudo || esRecurso)) {
    url = 'https://drive.google.com/file/d/' +
      archivoId +
      '/view';
  } else {
    url = archivo.getUrl();
  }

  return {
    url: url,
    id: archivoId
  };
}