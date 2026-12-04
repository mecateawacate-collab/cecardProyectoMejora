// Comunicación JSON exclusiva de la interfaz control-seguridad.
const cargarHistorialSeguridadBackend = limite => apiGet('getHistorialAdmin', {limite});
const cargarConfiguracionSeguridadBackend = () => apiGet('getConfiguracionSeguridad');
const actualizarConfiguracionSeguridadBackend = (clave, valor) => apiPost('actualizarConfiguracionSeguridad', {clave, valor});
