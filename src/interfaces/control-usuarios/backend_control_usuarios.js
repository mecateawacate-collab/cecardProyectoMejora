// Comunicación JSON exclusiva de la interfaz control-usuarios.
const usuariosListarBackend = () => apiPost('getUsuariosAdmin');
const usuarioCrearBackend = p => apiPost('crearUsuarioAdmin', p);
const usuarioActualizarBackend = p => apiPost('actualizarUsuarioAdmin', p);
const usuarioPasswordBackend = p => apiPost('cambiarPasswordUsuarioAdmin', p);
const usuarioRolBackend = p => apiPost('cambiarRolUsuarioAdmin', p);
const usuarioEstadoBackend = p => apiPost('cambiarEstadoUsuarioAdmin', p);
