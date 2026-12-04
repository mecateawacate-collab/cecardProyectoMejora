// Comunicación JSON exclusiva de la interfaz control-arbitros.
const arbitrosAdminListarBackend = () => apiGet('getArbitrosAdmin');
const arbitroGuardarBackend = payload => apiPost('guardarArbitroAdmin', payload);
const arbitroEstadoBackend = (id, activo) => apiPost('cambiarEstadoArbitroAdmin', {id, activo});
