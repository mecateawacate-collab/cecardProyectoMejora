// Comunicación JSON exclusiva de la interfaz control-contactos.
const cargarContactosBackend = () => apiGet('getContactosAdmin');
const eliminarContactoBackend = idContacto => apiPost('eliminarContacto', {idContacto});
