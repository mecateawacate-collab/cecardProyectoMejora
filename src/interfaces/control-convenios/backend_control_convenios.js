// Comunicación JSON exclusiva de la interfaz control-convenios.
const conveniosAdminListarBackend = () => apiGet('getConveniosAdmin');
const convenioGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarConvenio' : 'crearConvenio', payload);
const convenioPublicarBackend = (id, publicado) => apiPost('cambiarPublicacionConvenio', { id, publicado });
const convenioEliminarBackend = id => apiPost('eliminarConvenio', { id });
const conveniosOrdenBackend = ordenes => apiPost('actualizarOrdenConvenios', { ordenes });
