// Comunicación JSON exclusiva de la interfaz control-expedientes.
const expedientesAdminListarBackend = () => apiGet('getExpedientesAdmin');
const expedienteGuardarBackend = payload => apiPost('guardarExpedienteAdmin', payload);
const solicitudesAdminListarBackend = () => apiGet('getSolicitudesAdmin');
const solicitudActualizarBackend = (solicitud, estado, observaciones='') => apiPost('actualizarSolicitudAdmin', {idSolicitud:solicitud.idSolicitud || '', rowNumber:solicitud._fila || '', codigo:solicitud.codigo || '', estado, observaciones});
