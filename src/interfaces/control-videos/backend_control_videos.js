// Comunicación JSON exclusiva de la interfaz control-videos.
const videosAdminListarBackend = () => apiGet('getVideosAdmin');
const videoGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarVideo' : 'crearVideo', payload);
const videoPublicarBackend = (id, publicado) => apiPost('cambiarPublicacionVideo', { id, publicado });
const videoEliminarBackend = id => apiPost('eliminarVideo', { id });
const videosOrdenBackend = ordenes => apiPost('actualizarOrdenVideos', { ordenes });
