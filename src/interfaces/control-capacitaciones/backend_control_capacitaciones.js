// Comunicación JSON exclusiva de la interfaz control-capacitaciones.
const capacitacionesAdminListarBackend = () => apiGet('getCapacitacionesAdmin');
const capacitacionGuardarBackend = (editando, payload) => apiPost(editando ? 'actualizarCapacitacion' : 'crearCapacitacion', payload);
const capacitacionPublicarBackend = (id, publicado) => apiPost('cambiarPublicacionCapacitacion', {id, publicado});
const capacitacionEliminarBackend = id => apiPost('eliminarCapacitacion', {id});
