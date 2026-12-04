/** Sesiones temporales reales para trabajadores y partes de expedientes. */
function tokenNuevo_() { return Utilities.getUuid() + Utilities.getUuid(); }

function limpiarSesionesVencidas_() {
  var cache = CacheService.getScriptCache();
  try { if (cache.get('MANTENIMIENTO:SESIONES')) return; } catch (ignorado) {}
  var props = PropertiesService.getScriptProperties();
  var todas = props.getProperties();
  Object.keys(todas).forEach(function(key) {
    if (key.indexOf('SESION:') !== 0) return;
    try {
      var registro = JSON.parse(todas[key]);
      if (!registro || Number(registro.vence || 0) <= Date.now()) props.deleteProperty(key);
    } catch (e) { props.deleteProperty(key); }
  });
  try { cache.put('MANTENIMIENTO:SESIONES', '1', 900); } catch (ignorado) {}
}

function guardarSesion_(prefijo, data) {
  limpiarSesionesVencidas_();
  var token = tokenNuevo_();
  var registro = { data: data, vence: Date.now() + (CECARD_CONFIG.SESION_SEGUNDOS * 1000) };
  var raw = JSON.stringify(registro);
  try { CacheService.getScriptCache().put(prefijo + token, raw, CECARD_CONFIG.SESION_SEGUNDOS); } catch (ignorado) {}
  PropertiesService.getScriptProperties().setProperty('SESION:' + prefijo + token, raw);
  return token;
}

function leerSesion_(prefijo, token) {
  token = texto_(token);
  if (!token) return null;
  var cache = CacheService.getScriptCache();
  var props = PropertiesService.getScriptProperties();
  var key = 'SESION:' + prefijo + token;
  var raw = null;
  try { raw = cache.get(prefijo + token); } catch (ignorado) {}
  raw = raw || props.getProperty(key);
  if (!raw) return null;
  try {
    var registro = JSON.parse(raw);
    if (!registro || !registro.data || Number(registro.vence || 0) <= Date.now()) {
      try { cache.remove(prefijo + token); } catch (ignorado) {}
      props.deleteProperty(key);
      return null;
    }
    try { cache.put(prefijo + token, raw, Math.max(1, Math.min(CECARD_CONFIG.SESION_SEGUNDOS, Math.floor((registro.vence - Date.now()) / 1000)))); } catch (ignorado) {}
    return registro.data;
  } catch (e) { return null; }
}

function eliminarSesion_(prefijo, token) {
  token = texto_(token);
  if (!token) return;
  try { CacheService.getScriptCache().remove(prefijo + token); } catch (ignorado) {}
  PropertiesService.getScriptProperties().deleteProperty('SESION:' + prefijo + token);
}

function sesionTrabajador_(data, admin) {
  var s = leerSesion_('TRA:', data.token);
  if (!s) throw new Error('La sesión venció. Inicie sesión nuevamente.');
  var actual = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, ['id'], s.id);
  if (!actual || lower_(campo_(actual, 'estado', 'activo')) !== 'activo') throw new Error('El usuario no está activo.');
  s.rol = lower_(campo_(actual, 'rol', s.rol));
  if (admin && s.rol !== 'admin') throw new Error('Esta acción requiere rol administrador.');
  return s;
}

function sesionExpediente_(data) {
  var s = leerSesion_('EXP:', data.tokenExpediente || data.token);
  if (!s) throw new Error('La sesión del expediente venció. Ingrese nuevamente.');
  return s;
}

function cerrarSesion_(data) {
  var token = texto_(data.token);
  if (token) eliminarSesion_('TRA:', token);
  var tokenExp = texto_(data.tokenExpediente);
  if (tokenExp) eliminarSesion_('EXP:', tokenExp);
  return ok_(null, 'Sesión cerrada.');
}
