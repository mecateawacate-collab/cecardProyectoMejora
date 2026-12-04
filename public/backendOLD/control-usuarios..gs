const ROLES_CONTROL_USUARIOS = ['admin', 'usuario', 'bloqueado'];

function getUsuariosAdmin(data) {
  const permiso = validarAdminControlUsuarios_(data);

  if (!permiso.ok) {
    return respuestaControlUsuariosError_(permiso.mensaje);
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();

  if (datos.length <= 1) {
    return respuestaControlUsuariosOk_([]);
  }

  const usuarios = datos
    .slice(1)
    .filter(fila => fila.some(celda => String(celda || '').trim() !== ''))
    .map(fila => convertirFilaControlUsuariosPorColumnas_(fila));

  return respuestaControlUsuariosOk_(usuarios);
}

function crearUsuarioAdmin(data) {
  const permiso = validarAdminControlUsuarios_(data);

  if (!permiso.ok) {
    return respuestaControlUsuariosError_(permiso.mensaje);
  }

  const nombre = String(data.nombre || data.Nombre || '').trim();
  const oficina = String(data.oficina || data.Oficina || '').trim();
  const user = String(data.user || data.usuario || data.User || '').trim().toLowerCase();
  const password = String(data.password || data.Password || '').trim();
  const rol = normalizarRolControlUsuarios_(data.rol || data.Rol || 'usuario');

  if (!nombre || !oficina || !user || !password) {
    return respuestaControlUsuariosError_('Complete nombre, oficina, usuario y contraseña.');
  }

  if (!rol) {
    return respuestaControlUsuariosError_('Rol no válido.');
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();

  if (existeUsuarioControlUsuarios_(datos, user, '')) {
    return respuestaControlUsuariosError_('Ya existe un usuario con ese nombre de acceso.');
  }

  const id = generarIdControlUsuarios_(datos);

  hoja.appendRow([
    id,
    nombre,
    oficina,
    user,
    password,
    rol
  ]);

  return respuestaControlUsuariosOk_({
    mensaje: 'Usuario creado correctamente.',
    usuario: {
      id: String(id),
      nombre: nombre,
      oficina: oficina,
      user: user,
      rol: rol
    }
  });
}

function actualizarUsuarioAdmin(data) {
  const permiso = validarAdminControlUsuarios_(data);

  if (!permiso.ok) {
    return respuestaControlUsuariosError_(permiso.mensaje);
  }

  const id = String(data.id || data.Id || '').trim();
  const nombre = String(data.nombre || data.Nombre || '').trim();
  const oficina = String(data.oficina || data.Oficina || '').trim();
  const user = String(data.user || data.usuario || data.User || '').trim().toLowerCase();
  const rol = normalizarRolControlUsuarios_(data.rol || data.Rol || 'usuario');

  if (!id) {
    return respuestaControlUsuariosError_('No se recibió el ID del usuario.');
  }

  if (!nombre || !oficina || !user) {
    return respuestaControlUsuariosError_('Complete nombre, oficina y usuario.');
  }

  if (!rol) {
    return respuestaControlUsuariosError_('Rol no válido.');
  }

  if (String(permiso.admin.id) === String(id) && rol !== 'admin') {
    return respuestaControlUsuariosError_('No puedes quitarte tu propio rol de administrador.');
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();
  const filaIndex = buscarFilaControlUsuariosPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlUsuariosError_('No se encontró el usuario.');
  }

  if (existeUsuarioControlUsuarios_(datos, user, id)) {
    return respuestaControlUsuariosError_('Ya existe otro usuario con ese nombre de acceso.');
  }

  const cabeceras = datos[0];
  const actual = convertirFilaControlUsuarios_(cabeceras, datos[filaIndex]);
  const passwordActual = actual.password || actual.Password || '';

  hoja.getRange(filaIndex + 1, 1, 1, 6).setValues([[
    id,
    nombre,
    oficina,
    user,
    passwordActual,
    rol
  ]]);

  return respuestaControlUsuariosOk_({
    mensaje: 'Usuario actualizado correctamente.',
    usuario: {
      id: id,
      nombre: nombre,
      oficina: oficina,
      user: user,
      rol: rol
    }
  });
}

function cambiarPasswordUsuarioAdmin(data) {
  const permiso = validarAdminControlUsuarios_(data);

  if (!permiso.ok) {
    return respuestaControlUsuariosError_(permiso.mensaje);
  }

  const id = String(data.id || data.Id || '').trim();
  const password = String(data.password || data.Password || '').trim();

  if (!id) {
    return respuestaControlUsuariosError_('No se recibió el ID del usuario.');
  }

  if (!password) {
    return respuestaControlUsuariosError_('Ingrese la nueva contraseña.');
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();
  const filaIndex = buscarFilaControlUsuariosPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlUsuariosError_('No se encontró el usuario.');
  }

  hoja.getRange(filaIndex + 1, 5).setValue(password);

  return respuestaControlUsuariosOk_({
    mensaje: 'Contraseña actualizada correctamente.',
    id: id
  });
}

function cambiarRolUsuarioAdmin(data) {
  const permiso = validarAdminControlUsuarios_(data);

  if (!permiso.ok) {
    return respuestaControlUsuariosError_(permiso.mensaje);
  }

  const id = String(data.id || data.Id || '').trim();
  const rol = normalizarRolControlUsuarios_(data.rol || data.Rol || 'usuario');

  if (!id) {
    return respuestaControlUsuariosError_('No se recibió el ID del usuario.');
  }

  if (!rol) {
    return respuestaControlUsuariosError_('Rol no válido.');
  }

  if (String(permiso.admin.id) === String(id) && rol !== 'admin') {
    return respuestaControlUsuariosError_('No puedes bloquearte ni quitarte tu propio rol de administrador.');
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();
  const filaIndex = buscarFilaControlUsuariosPorId_(datos, id);

  if (filaIndex === -1) {
    return respuestaControlUsuariosError_('No se encontró el usuario.');
  }

  hoja.getRange(filaIndex + 1, 6).setValue(rol);

  return respuestaControlUsuariosOk_({
    mensaje: 'Rol actualizado correctamente.',
    id: id,
    rol: rol
  });
}

function validarAdminControlUsuarios_(data) {
  const adminId = String(data.adminId || data.AdminId || '').trim();
  const adminUser = String(data.adminUser || data.AdminUser || '').trim().toLowerCase();

  if (!adminId || !adminUser) {
    return {
      ok: false,
      mensaje: 'No se recibieron los datos del administrador.'
    };
  }

  const hoja = obtenerHojaControlUsuarios_();
  const datos = hoja.getDataRange().getDisplayValues();
  const filaIndex = buscarFilaControlUsuariosPorId_(datos, adminId);

  if (filaIndex === -1) {
    return {
      ok: false,
      mensaje: 'Administrador no encontrado.'
    };
  }

  const fila = datos[filaIndex];
  const userHoja = String(fila[3] || '').trim().toLowerCase();
  const rolHoja = String(fila[5] || '').trim().toLowerCase();

  if (userHoja !== adminUser || rolHoja !== 'admin') {
    return {
      ok: false,
      mensaje: 'No tienes permisos para administrar usuarios.'
    };
  }

  return {
    ok: true,
    admin: {
      id: adminId,
      user: userHoja,
      rol: rolHoja
    }
  };
}


function convertirFilaControlUsuariosPorColumnas_(fila) {
  return {
    id: String(fila[0] || '').trim(),
    nombre: String(fila[1] || '').trim(),
    oficina: String(fila[2] || '').trim(),
    user: String(fila[3] || '').trim(),
    rol: normalizarRolControlUsuarios_(fila[5] || '') || 'usuario'
  };
}

function obtenerHojaControlUsuarios_() {
  const hoja = getSheet_(CONFIG.SHEETS.TRABAJADORES);

  if (!hoja) {
    throw new Error('No existe la hoja Usuarios');
  }

  return hoja;
}

function convertirFilaControlUsuarios_(cabeceras, fila) {
  const item = {};

  cabeceras.forEach(function(cabecera, index) {
    item[String(cabecera || '').trim()] = fila[index];
  });

  return item;
}

function limpiarUsuarioSalida_(usuario) {
  return {
    id: String(usuario.id || usuario.Id || '').trim(),
    nombre: String(usuario.nombre || usuario.Nombre || '').trim(),
    oficina: String(usuario.oficina || usuario.Oficina || '').trim(),
    user: String(usuario.user || usuario.usuario || usuario.User || '').trim(),
    rol: normalizarRolControlUsuarios_(usuario.rol || usuario.Rol || '') || 'usuario'
  };
}

function buscarFilaControlUsuariosPorId_(datos, id) {
  if (!id || datos.length === 0) {
    return -1;
  }

  const cabeceras = datos[0];
  const indexId = cabeceras.indexOf('id') !== -1 ? cabeceras.indexOf('id') : cabeceras.indexOf('Id');

  if (indexId === -1) {
    return -1;
  }

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][indexId]).trim() === String(id).trim()) {
      return i;
    }
  }

  return -1;
}

function existeUsuarioControlUsuarios_(datos, user, idExcluir) {
  if (!user || datos.length === 0) {
    return false;
  }

  const cabeceras = datos[0];
  const indexId = cabeceras.indexOf('id') !== -1 ? cabeceras.indexOf('id') : cabeceras.indexOf('Id');
  const indexUser = cabeceras.indexOf('user') !== -1 ? cabeceras.indexOf('user') : cabeceras.indexOf('User');

  if (indexUser === -1) {
    return false;
  }

  for (let i = 1; i < datos.length; i++) {
    const filaUser = String(datos[i][indexUser] || '').trim().toLowerCase();
    const filaId = indexId >= 0 ? String(datos[i][indexId] || '').trim() : '';

    if (filaUser === user && String(filaId) !== String(idExcluir || '')) {
      return true;
    }
  }

  return false;
}

function generarIdControlUsuarios_(datos) {
  let mayor = 0;

  for (let i = 1; i < datos.length; i++) {
    const valor = Number(datos[i][0]);

    if (!isNaN(valor) && valor > mayor) {
      mayor = valor;
    }
  }

  return mayor + 1;
}

function normalizarRolControlUsuarios_(rol) {
  const valor = String(rol || '').trim().toLowerCase();
  return ROLES_CONTROL_USUARIOS.indexOf(valor) !== -1 ? valor : '';
}

function respuestaControlUsuariosOk_(data) {
  return {
    success: true,
    ok: true,
    data: data
  };
}

function respuestaControlUsuariosError_(mensaje) {
  return {
    success: false,
    ok: false,
    message: mensaje,
    mensaje: mensaje
  };
}
