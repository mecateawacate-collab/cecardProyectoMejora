/** Panel Expedientes: login de partes y administracion de expedientes. */
function normalizarNumeroExpediente_(v) {
  var s = texto_(v).replace(/,/g, '');
  return /^\d+$/.test(s) ? String(Number(s)) : s;
}

function expedienteSalida_(r) {
  return {
    idExpediente: campo_(r, ['idExpediente', 'id_expediente']),
    nroExpediente: campo_(r, ['nroExpediente', 'expediente']), anio: campo_(r, 'anio'), tipo: campo_(r, 'tipo'),
    demandante: campo_(r, 'demandante'), demandado: campo_(r, 'demandado'), estado: campo_(r, 'estado', 'Activo'),
    tribunal: campo_(r, 'tribunal'), correoDemandante: campo_(r, 'correoDemandante'), correoDemandado: campo_(r, 'correoDemandado'),
    tienePassword: !!campo_(r, ['password', 'claveDemandante', 'claveDemandado']), _fila: r._fila
  };
}

function getTiposExpediente_() {
  var vistos = {}, tipos = [];
  tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.forEach(function(r) {
    var t = campo_(r, 'tipo'); if (t && !vistos[lower_(t)]) { vistos[lower_(t)] = true; tipos.push(t); }
  });
  tipos.sort();
  return { success: true, ok: true, tipos: tipos, data: tipos };
}

function loginExpediente_(data) {
  var nro = normalizarNumeroExpediente_(data.expediente || data.nroExpediente);
  var anio = texto_(data.anio), tipo = normalizarTipoExpediente_(data.tipo), pass = texto_(data.pass || data.password);
  var fila = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.filter(function(r) {
    return normalizarNumeroExpediente_(campo_(r, ['nroExpediente', 'expediente'])) === nro && campo_(r, 'anio') === anio && normalizarTipoExpediente_(campo_(r, 'tipo')) === tipo;
  })[0];
  if (!fila) { historial_(null, 'mesa-partes', 'loginExpediente', 'Intento de acceso', 'expediente', nro + '-' + anio, 'Expediente no encontrado', 'Fallido'); return error_('Credenciales inválidas.'); }
  if (lower_(campo_(fila, 'estado', 'Activo')) === 'inactivo') return error_('El expediente está inactivo.');
  var claveDte = campo_(fila, ['claveDemandante']);
  var claveDdo = campo_(fila, ['claveDemandado']);
  var claveAntigua = campo_(fila, ['password', 'contraseña', 'clave']);
  var rolParte = '', emisor = '', receptor = '', legado = false;
  if (claveDte && pass === claveDte) { rolParte = 'Demandante'; emisor = campo_(fila, 'demandante'); receptor = campo_(fila, 'demandado'); }
  else if (claveDdo && pass === claveDdo) { rolParte = 'Demandado'; emisor = campo_(fila, 'demandado'); receptor = campo_(fila, 'demandante'); }
  else if (claveAntigua && pass === claveAntigua) { legado = true; }
  else { historial_(null, 'mesa-partes', 'loginExpediente', 'Intento de acceso', 'expediente', nro + '-' + anio, 'Contraseña incorrecta', 'Fallido'); return error_('Credenciales inválidas.'); }
  var salida = expedienteSalida_(fila);
  salida.idExpediente = salida.idExpediente || 'LEGADO-' + nro + '-' + anio + '-' + tipo;
  var sesion = { idExpediente: salida.idExpediente, nroExpediente: salida.nroExpediente, anio: anio, tipo: tipo, rolParte: rolParte, emisor: emisor, receptor: receptor, legado: legado };
  salida.tokenExpediente = guardarSesion_('EXP:', sesion);
  salida.expediente = salida.nroExpediente;
  salida.id_expediente = salida.idExpediente;
  salida.rolParte = rolParte; salida.parteAutenticada = emisor; salida.receptorAutenticado = receptor; salida.requiereSeleccionParte = legado;
  historial_({ id: salida.idExpediente, nombre: emisor || 'Parte de expediente' }, 'mesa-partes', 'loginExpediente', 'Inicio de sesión', 'expediente', salida.idExpediente, rolParte || 'Acceso legado', 'Correcto');
  var res = ok_(salida); Object.keys(salida).forEach(function(k) { res[k] = salida[k]; }); return res;
}

function getExpedientesAdmin_(data) {
  sesionTrabajador_(data, false);
  var items = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.map(function(r) {
    var salida = expedienteSalida_(r);
    salida.password = campo_(r, ['password', 'contraseña', 'clave']);
    return salida;
  });
  items.sort(function(a, b) {
    var pa = normalizarTipoExpediente_(a.tipo).indexOf('ARB') === 0 ? 0 : (normalizarTipoExpediente_(a.tipo).indexOf('JPRD') === 0 ? 2 : 1);
    var pb = normalizarTipoExpediente_(b.tipo).indexOf('ARB') === 0 ? 0 : (normalizarTipoExpediente_(b.tipo).indexOf('JPRD') === 0 ? 2 : 1);
    if (pa !== pb) return pa - pb;
    if (String(a.anio) !== String(b.anio)) return String(b.anio).localeCompare(String(a.anio), 'es', { numeric: true });
    return String(b.nroExpediente).localeCompare(String(a.nroExpediente), 'es', { numeric: true });
  });
  return ok_(items);
}

function guardarExpedienteAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var idExp = texto_(data.idExpediente), fila = null;
  var rowNumber = Number(data.rowNumber || data._fila || 0);
  var tablaExpedientes = tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true);
  if (rowNumber && !idExp) fila = tablaExpedientes.filas.filter(function(r) { return r._fila === rowNumber; })[0] || null;
  if (!fila && idExp) {
    var candidatas = tablaExpedientes.filas.filter(function(r) { return campo_(r, ['idExpediente', 'id_expediente']) === idExp; });
    fila = candidatas.length === 1 ? candidatas[0] : candidatas.filter(function(r) { return r._fila === rowNumber; })[0] || null;
  }
  var nro = texto_(data.nroExpediente || data.expediente), anio = texto_(data.anio), tipo = texto_(data.tipo);
  if (!nro || !anio || !tipo || !texto_(data.demandante) || !texto_(data.demandado)) return error_('Complete número, año, tipo y ambas partes.');
  if ((idExp || rowNumber) && !fila) return error_('No se pudo identificar de forma única el expediente. Actualice la lista y vuelva a abrirlo.');
  if (!fila && !texto_(data.password)) return error_('Ingrese la contraseña compartida del expediente.');
  idExp = idExp || (fila && campo_(fila, ['idExpediente', 'id_expediente'])) || id_('EXP');
  var cambios = {
    idExpediente: idExp, nroExpediente: nro, anio: anio, tipo: tipo, demandante: texto_(data.demandante), demandado: texto_(data.demandado),
    estado: texto_(data.estado) || 'Activo', tribunal: texto_(data.tribunal),
    correoDemandante: texto_(data.correoDemandante), correoDemandado: texto_(data.correoDemandado)
  };
  if (texto_(data.password)) cambios.password = texto_(data.password);
  if (fila) actualizarFila_(CECARD_CONFIG.HOJAS.EXPEDIENTES, fila._fila, cambios);
  else agregar_(CECARD_CONFIG.HOJAS.EXPEDIENTES, cambios);
  historial_(s, 'panel-expedientes', 'guardarExpediente', fila ? 'Actualizar' : 'Crear', 'expediente', idExp, nro + '-' + anio, 'Correcto');
  return ok_({ idExpediente: idExp }, fila ? 'Expediente actualizado.' : 'Expediente creado.');
}
