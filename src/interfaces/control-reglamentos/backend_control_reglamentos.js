// Comunicación JSON exclusiva de la interfaz control-reglamentos.
const reglamentosAdminListarBackend = () => apiGet('getReglamentosAdmin');
const reglamentoGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarReglamento' : 'crearReglamento', payload);
const reglamentoPublicarBackend = (id, publicado) => apiPost('cambiarPublicacionReglamento', {id, publicado});
const reglamentoEliminarBackend = id => apiPost('eliminarReglamento', {id});
const reglamentosOrdenBackend = ordenes => apiPost('actualizarOrdenReglamentos', {ordenes});
