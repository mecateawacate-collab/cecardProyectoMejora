// Comunicación JSON exclusiva de la interfaz control-laudos.
const laudosAdminListarBackend = () => apiGet('getLaudosAdmin');
const laudoGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarLaudo' : 'crearLaudo', payload);
const laudosOrdenBackend = (anio, ordenes) => apiPost('actualizarOrdenLaudos', {anio, ordenes});
const laudoPublicarBackend = (id, publicado) => apiPost('cambiarPublicacionLaudo', {id, publicado});
const laudoEliminarBackend = id => apiPost('eliminarLaudo', {id});
