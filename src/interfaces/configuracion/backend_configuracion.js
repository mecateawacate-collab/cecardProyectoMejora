// Comunicación JSON exclusiva de la interfaz configuracion.
const iniciarSesionTrabajadorBackend = (user, password) => apiPost('loginTrabajador', {user, password});
