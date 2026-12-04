/** Configuracion: acceso de trabajadores. */
function loginTrabajador_(data) {
  var user = lower_(data.user || data.usuario), password = texto_(data.password);
  if (!user || !password) return error_('Ingrese usuario y contraseña.');
  var fila = tabla_(CECARD_CONFIG.HOJAS.USUARIOS, true).filas.filter(function(r) { return lower_(campo_(r, ['user', 'usuario'])) === user; })[0];
  if (!fila || campo_(fila, 'password') !== password) {
    historial_({ nombre: user }, 'configuracion', 'loginTrabajador', 'Intento de acceso', 'usuario', user, 'Credenciales incorrectas', 'Fallido');
    return error_('Usuario o contraseña incorrectos.');
  }
  var estado = lower_(campo_(fila, 'estado', 'activo'));
  if (estado !== 'activo') {
    historial_({ id: campo_(fila, 'id'), nombre: campo_(fila, 'nombre') }, 'configuracion', 'loginTrabajador', 'Intento de acceso', 'usuario', campo_(fila, 'id'), 'Estado: ' + estado, 'Bloqueado');
    return error_('El usuario se encuentra ' + (estado || 'inactivo') + '.');
  }
  var trabajador = { id: campo_(fila, 'id'), nombre: campo_(fila, 'nombre'), oficina: campo_(fila, 'oficina'), user: campo_(fila, ['user', 'usuario']), rol: lower_(campo_(fila, 'rol', 'usuario')), estado: 'activo' };
  trabajador.token = guardarSesion_('TRA:', trabajador);
  historial_(trabajador, 'configuracion', 'loginTrabajador', 'Inicio de sesión', 'usuario', trabajador.id, 'Acceso al panel', 'Correcto');
  return { success: true, ok: true, trabajador: trabajador, data: trabajador };
}
