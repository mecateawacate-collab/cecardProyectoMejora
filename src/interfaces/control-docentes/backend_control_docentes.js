// Comunicación JSON exclusiva de la interfaz control-docentes.
const docentesAdminListarBackend = () => apiGet('getDocentesAdmin');
const docenteGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarDocente' : 'crearDocente', payload);
const docentePublicarBackend = (id, publicado) => apiPost('cambiarPublicacionDocente', {id, publicado});
const docenteEliminarBackend = id => apiPost('eliminarDocente', {id});
const docentesOrdenBackend = ordenes => apiPost('actualizarOrdenDocentes', {ordenes});
