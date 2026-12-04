/** Panel Usuarios: altas, edicion, roles, estado y contraseñas. */
function usuarioSalida_(r) {
  return { id: campo_(r, 'id'), nombre: campo_(r, 'nombre'), oficina: campo_(r, 'oficina'), user: campo_(r, ['user', 'usuario']), password: campo_(r, 'password'), rol: lower_(campo_(r, 'rol', 'usuario')), estado: lower_(campo_(r, 'estado', 'activo')), _fila: r._fila };
}

function getUsuariosAdmin_(data) {
  sesionTrabajador_(data, true);
  return ok_(tabla_(CECARD_CONFIG.HOJAS.USUARIOS, true).filas.map(usuarioSalida_));
}

function crearUsuarioAdmin_(data) {
  var s = sesionTrabajador_(data, true);
  var user = lower_(data.user || data.usuario);
  if (!texto_(data.nombre) || !texto_(data.oficina) || !user || !texto_(data.password)) return error_('Complete todos los campos obligatorios.');
  if (tabla_(CECARD_CONFIG.HOJAS.USUARIOS, true).filas.some(function(r) { return lower_(campo_(r, ['user', 'usuario'])) === user; })) return error_('El usuario ya existe.');
  var idUsuario = id_('USR');
  agregar_(CECARD_CONFIG.HOJAS.USUARIOS, { id: idUsuario, nombre: texto_(data.nombre), oficina: texto_(data.oficina), user: user, password: texto_(data.password), rol: rolValido_(data.rol), estado: estadoUsuarioValido_(data.estado || 'activo') });
  historial_(s, 'panel-usuarios', 'crearUsuario', 'Crear', 'usuario', idUsuario, user, 'Correcto');
  return ok_({ id: idUsuario }, 'Usuario creado.');
}

function actualizarUsuarioAdmin_(data) {
  var s = sesionTrabajador_(data, true), fila = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, 'id', data.id);
  if (!fila) return error_('Usuario no encontrado.');
  var user = lower_(data.user || data.usuario);
  if (!user || !texto_(data.nombre) || !texto_(data.oficina)) return error_('Complete nombre, oficina y usuario.');
  var duplicado = tabla_(CECARD_CONFIG.HOJAS.USUARIOS, true).filas.some(function(r) { return lower_(campo_(r, ['user', 'usuario'])) === user && campo_(r, 'id') !== texto_(data.id); });
  if (duplicado) return error_('Ese nombre de usuario ya está en uso.');
  var cambios = { nombre: texto_(data.nombre), oficina: texto_(data.oficina), user: user, rol: rolValido_(data.rol), estado: estadoUsuarioValido_(data.estado || campo_(fila, 'estado', 'activo')) };
  if (texto_(data.password)) cambios.password = texto_(data.password);
  actualizarFila_(CECARD_CONFIG.HOJAS.USUARIOS, fila._fila, cambios);
  historial_(s, 'panel-usuarios', 'actualizarUsuario', 'Actualizar', 'usuario', data.id, user, 'Correcto');
  return ok_(null, 'Usuario actualizado.');
}

function cambiarPasswordUsuarioAdmin_(data) {
  var s = sesionTrabajador_(data, true), fila = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, 'id', data.id);
  if (!fila || !texto_(data.password)) return error_('Usuario o contraseña inválidos.');
  actualizarFila_(CECARD_CONFIG.HOJAS.USUARIOS, fila._fila, { password: texto_(data.password) });
  historial_(s, 'panel-usuarios', 'cambiarPassword', 'Cambiar contraseña', 'usuario', data.id, 'Contraseña actualizada', 'Correcto');
  return ok_(null, 'Contraseña actualizada.');
}

function verPasswordUsuarioAdmin_(data) {
  sesionTrabajador_(data, true);
  var fila = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, 'id', data.id);
  if (!fila) return error_('Usuario no encontrado.');
  return ok_({ password: campo_(fila, 'password') });
}

function cambiarRolUsuarioAdmin_(data) {
  var s = sesionTrabajador_(data, true), fila = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, 'id', data.id);
  if (!fila) return error_('Usuario no encontrado.');
  actualizarFila_(CECARD_CONFIG.HOJAS.USUARIOS, fila._fila, { rol: rolValido_(data.rol) });
  historial_(s, 'panel-usuarios', 'cambiarRol', 'Cambiar rol', 'usuario', data.id, data.rol, 'Correcto');
  return ok_(null, 'Rol actualizado.');
}

function cambiarEstadoUsuarioAdmin_(data) {
  var s = sesionTrabajador_(data, true), fila = buscarFila_(CECARD_CONFIG.HOJAS.USUARIOS, 'id', data.id);
  if (!fila) return error_('Usuario no encontrado.');
  var estado = estadoUsuarioValido_(data.estado);
  actualizarFila_(CECARD_CONFIG.HOJAS.USUARIOS, fila._fila, { estado: estado });
  historial_(s, 'panel-usuarios', 'cambiarEstado', 'Cambiar estado', 'usuario', data.id, estado, 'Correcto');
  return ok_(null, 'Estado actualizado.');
}

function rolValido_(v) { var x = lower_(v).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return ['admin','usuario','arbitro'].indexOf(x) >= 0 ? x : 'usuario'; }
function estadoUsuarioValido_(v) { var x = lower_(v); return ['activo', 'bloqueado', 'inactivo'].indexOf(x) >= 0 ? x : 'activo'; }
