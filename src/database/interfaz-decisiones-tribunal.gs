/** Decisiones del tribunal: acceso desde panel de registros y publicacion en seguimiento. */
function exigirArbitro_(data) {
  return sesionTrabajador_(data, false);
}

function autorDecisionTrabajador_(s, arbitroManual) {
  var manual = texto_(arbitroManual);
  if (manual) return manual;

  var rol = texto_(s.rol || 'trabajador');
  var rolNorm = lower_(rol).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  var nombre = texto_(s.nombre);

  if (rolNorm === 'arbitro') {
    return nombre || 'Árbitro';
  }

  return nombre ? (nombre + ' (' + rol + ')') : rol;
}

function localizarExpedienteDecision_(data) {
  var idExp = texto_(data.idExpediente || data.id_expediente);
  if (idExp) {
    var porId = expedientePorId_(idExp);
    if (porId) return porId;
  }

  var nro = normalizarNumeroExpediente_(data.nroExpediente || data.expediente);
  var anio = texto_(data.anio);
  var tipo = normalizarTipoExpediente_(data.tipo);

  if (nro && anio) {
    var filas = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas;
    for (var i = 0; i < filas.length; i++) {
      var f = filas[i];
      var coincideNro = normalizarNumeroExpediente_(campo_(f, ['nroExpediente', 'expediente'])) === nro;
      var coincideAnio = texto_(campo_(f, 'anio')) === anio;
      var tipoFila = normalizarTipoExpediente_(campo_(f, 'tipo'));
      var coincideTipo = !tipo || !tipoFila || tipoFila === tipo;
      if (coincideNro && coincideAnio && coincideTipo) return f;
    }
  }

  return null;
}

function loginExpedienteArbitro_(data) {
  var s = sesionTrabajador_(data, false), nro = normalizarNumeroExpediente_(data.expediente || data.nroExpediente), anio = texto_(data.anio), tipo = normalizarTipoExpediente_(data.tipo), pass = texto_(data.pass || data.password);
  var fila = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.filter(function(r) {
    return normalizarNumeroExpediente_(campo_(r, ['nroExpediente', 'expediente'])) === nro && campo_(r, 'anio') === anio && normalizarTipoExpediente_(campo_(r, 'tipo')) === tipo;
  })[0];
  if (!fila) return error_('Credenciales del expediente invalidas.');
  var claves = [campo_(fila, 'password'), campo_(fila, 'claveDemandante'), campo_(fila, 'claveDemandado')].filter(Boolean);
  if (!pass || claves.indexOf(pass) < 0) return error_('Credenciales del expediente invalidas.');
  if (lower_(campo_(fila, 'estado', 'Activo')) === 'inactivo') return error_('El expediente esta inactivo.');
  var exp = expedienteSalida_(fila), sesion = { trabajadorId: s.id, trabajador: s.nombre, rolTrabajador: s.rol, idExpediente: exp.idExpediente, nroExpediente: exp.nroExpediente, anio: exp.anio, tipo: exp.tipo };
  exp.tokenDecision = guardarSesion_('ARBEXP:', sesion);
  historial_(s, 'decisiones-tribunal', 'loginExpedienteArbitro', 'Inicio de sesion', 'expediente', exp.idExpediente, exp.nroExpediente + '-' + exp.anio, 'Correcto');
  return ok_(exp);
}

function sesionDecision_(data) {
  var trabajador = sesionTrabajador_(data, false);
  var tokenDec = texto_(data.tokenDecision);

  if (tokenDec) {
    var s = leerSesion_('ARBEXP:', tokenDec);
    if (s && s.trabajadorId === trabajador.id) {
      return { trabajador: trabajador, expediente: s };
    }
  }

  var fila = localizarExpedienteDecision_(data);
  if (fila) {
    var exp = expedienteSalida_(fila);
    return {
      trabajador: trabajador,
      expediente: {
        trabajadorId: trabajador.id,
        trabajador: trabajador.nombre,
        rolTrabajador: trabajador.rol,
        idExpediente: exp.idExpediente,
        nroExpediente: exp.nroExpediente,
        anio: exp.anio,
        tipo: exp.tipo,
        tribunal: exp.tribunal
      },
      filaExpediente: fila
    };
  }

  var idDirecto = texto_(data.idExpediente || data.id_expediente);
  var nroDirecto = normalizarNumeroExpediente_(data.nroExpediente || data.expediente);
  if (idDirecto || nroDirecto) {
    return {
      trabajador: trabajador,
      expediente: {
        trabajadorId: trabajador.id,
        trabajador: trabajador.nombre,
        rolTrabajador: trabajador.rol,
        idExpediente: idDirecto,
        nroExpediente: nroDirecto,
        anio: texto_(data.anio),
        tipo: texto_(data.tipo)
      }
    };
  }

  throw new Error('Seleccione un expediente valido para gestionar las decisiones del tribunal.');
}

function decisionArchivosPorId_() {
  var mapa = {};
  tabla_(CECARD_CONFIG.HOJAS.DECISION_ARCHIVOS, true).filas.forEach(function(r) {
    var id = campo_(r, 'idDecision'); if (!id) return;
    if (!mapa[id]) mapa[id] = [];
    mapa[id].push({
      idArchivoDecision: campo_(r, 'idArchivoDecision'),
      idDecision: id,
      idRegistro: campo_(r, 'idRegistro'),
      tipoArchivo: campo_(r, 'tipoArchivo'),
      nombre: campo_(r, 'nombre'),
      url: campo_(r, 'url'),
      archivoId: campo_(r, 'archivoId'),
      orden: campo_(r, 'orden')
    });
  });
  Object.keys(mapa).forEach(function(id) { mapa[id].sort(function(a,b) { return Number(a.orden || 0) - Number(b.orden || 0); }); });
  return mapa;
}

function coincideExpedienteDecision_(r, exp) {
  var idFila = texto_(campo_(r, ['idExpediente', 'id_expediente'])).replace(/[,.\s]/g, '').toLowerCase();
  var idExp  = texto_(campo_(exp, ['idExpediente', 'id_expediente'])).replace(/[,.\s]/g, '').toLowerCase();
  if (idFila && idExp && idFila === idExp) return true;
  return mismoExpediente_(r, exp);
}

function decisionesDelExpediente_(exp) {
  var archivos = decisionArchivosPorId_(), items = tabla_(CECARD_CONFIG.HOJAS.DECISIONES, true).filas.filter(function(r) { return coincideExpedienteDecision_(r, exp); }).map(function(r) {
    var id = campo_(r, 'idDecision');
    return {
      idDecision: id,
      fecha: campo_(r, ['fecha', 'fechaCreacion']),
      idExpediente: campo_(r, 'idExpediente'),
      nroExpediente: campo_(r, 'nroExpediente'),
      anio: campo_(r, 'anio'),
      tipo: campo_(r, 'tipo'),
      asunto: campo_(r, 'asunto'),
      mensaje: campo_(r, 'mensaje'),
      arbitroUsuarioId: campo_(r, 'arbitroUsuarioId'),
      arbitro: campo_(r, 'arbitro'),
      estado: campo_(r, 'estado', 'Publicada'),
      fechaCreacion: campo_(r, ['fechaCreacion', 'fecha']),
      archivos: archivos[id] || []
    };
  });
  items.reverse(); return items;
}

function getPanelDecision_(data) {
  var ctx = sesionDecision_(data), exp = ctx.expediente;
  var registros = registrosDelExpediente_(exp).filter(function(r) { return r.estado === 'Procesado'; });
  registros.reverse();
  return ok_({ registros: registros, decisiones: decisionesDelExpediente_(exp) });
}

function tipoArchivoNombre_(nombre) {
  nombre = lower_(nombre);
  if (/\.pdf$/.test(nombre)) return 'PDF';
  if (/\.docx?$/.test(nombre)) return 'Word';
  return 'Anexo';
}

function formatearFechaDecision_(v) {
  if (!v) {
    var ahora = new Date();
    var d = ('0' + ahora.getDate()).slice(-2);
    var m = ('0' + (ahora.getMonth() + 1)).slice(-2);
    return d + '/' + m + '/' + ahora.getFullYear();
  }
  if (v instanceof Date) {
    var d = ('0' + v.getDate()).slice(-2);
    var m = ('0' + (v.getMonth() + 1)).slice(-2);
    return d + '/' + m + '/' + v.getFullYear();
  }
  var s = String(v).trim();
  var mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mIso) {
    var d = ('0' + Number(mIso[3])).slice(-2);
    var m = ('0' + Number(mIso[2])).slice(-2);
    return d + '/' + m + '/' + mIso[1];
  }
  var mSlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mSlash) {
    var d = ('0' + Number(mSlash[1])).slice(-2);
    var m = ('0' + Number(mSlash[2])).slice(-2);
    return d + '/' + m + '/' + mSlash[3];
  }
  var dObj = new Date(s);
  if (!isNaN(dObj.getTime())) {
    var d = ('0' + dObj.getDate()).slice(-2);
    var m = ('0' + (dObj.getMonth() + 1)).slice(-2);
    return d + '/' + m + '/' + dObj.getFullYear();
  }
  return s;
}

function crearDecision_(data) {
  var ctx = sesionDecision_(data), s = ctx.trabajador, expSesion = ctx.expediente;
  var exp = ctx.filaExpediente || localizarExpedienteDecision_(expSesion) || expSesion;
  if (!exp) return error_('No se encontro el expediente.');
  if (!texto_(data.asunto)) return error_('Ingrese el asunto de la decisión.');
  var seleccionadosRaw = parseLista_(data.archivos), seleccionados = archivosNotificacionValidos_(expSesion.idExpediente, seleccionadosRaw);
  if (seleccionados.length !== seleccionadosRaw.length) return error_('Uno de los archivos seleccionados no pertenece al expediente.');
  var nuevosRaw = parseLista_(data.archivosNuevos), nuevos = [];
  nuevosRaw.forEach(function(a) {
    var nombre = texto_(a.nombre), base64 = texto_(a.base64);
    if (!nombre || !base64) return;
    var guardado = guardarBase64_('decisiones', base64, nombre, texto_(a.mimeType) || 'application/octet-stream');
    nuevos.push({ idRegistro: '', tipoArchivo: tipoArchivoNombre_(nombre), nombre: nombre, url: guardado.url, archivoId: guardado.id });
  });
  var todos = seleccionados.map(function(a) { return { idRegistro:a.idRegistro, tipoArchivo:a.tipoArchivo, nombre:a.nombre, url:a.url, archivoId:'' }; }).concat(nuevos);
  var idDecision = id_('DEC');
  var fechaDef = formatearFechaDecision_(data.fecha);
  var fechaCreacionDef = formatearFechaDecision_(data.fechaCreacion);
  var autorDecision = autorDecisionTrabajador_(s, data.arbitro);
  var filasArchivos = todos.map(function(a, i) {
    return {
      idArchivoDecision: id_('ADEC'),
      idDecision: idDecision,
      idRegistro: a.idRegistro,
      tipoArchivo: a.tipoArchivo,
      nombre: a.nombre,
      url: a.url,
      archivoId: a.archivoId,
      orden: i + 1
    };
  });
  conBloqueo_(function() {
    agregar_(CECARD_CONFIG.HOJAS.DECISIONES, {
      idDecision: idDecision,
      fecha: fechaDef,
      idExpediente: expSesion.idExpediente,
      nroExpediente: expSesion.nroExpediente,
      anio: expSesion.anio,
      tipo: expSesion.tipo,
      asunto: texto_(data.asunto),
      mensaje: texto_(data.mensaje),
      arbitroUsuarioId: s.id,
      arbitro: autorDecision,
      estado: 'Publicada',
      fechaCreacion: fechaCreacionDef
    });
    if (filasArchivos.length) {
      agregarVarias_(CECARD_CONFIG.HOJAS.DECISION_ARCHIVOS, filasArchivos);
    }
  });
  historial_(s, 'decisiones-tribunal', 'crearDecision', 'Publicar (' + (s.rol || 'trabajador') + ')', 'decision', idDecision, texto_(data.asunto), 'Correcto');
  return ok_({ idDecision: idDecision, arbitroUsuarioId: s.id, arbitro: autorDecision }, 'Decision publicada en el seguimiento del expediente.');
}
