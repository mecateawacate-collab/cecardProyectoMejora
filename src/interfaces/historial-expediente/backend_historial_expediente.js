// Comunicación JSON exclusiva de la interfaz historial-expediente.
const API_HISTORIAL = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';
async function consultarHistorialBackend(action, expediente, params = {}) {
  const data = await window.CecardApi.get(API_HISTORIAL, action, {tokenExpediente:expediente.tokenExpediente, ...params}, {timeout:45000, tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo cargar el seguimiento.');
  return data;
}
const cargarHistorialCompletoBackend = (expediente) => consultarHistorialBackend('getHistorialExpediente', expediente);
const cargarRegistrosHistorialBackend = (expediente) => consultarHistorialBackend('getRegistros', expediente);
const cargarNotificacionesHistorialBackend = (expediente) => consultarHistorialBackend('getNotificaciones', expediente);
async function marcarNotificacionLeidaBackend(expediente, idNotificacion) {
  const data = await window.CecardApi.postJson(API_HISTORIAL, 'marcarNotificacionLeida', {tokenExpediente:expediente.tokenExpediente, idNotificacion}, {timeout:45000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo marcar la notificación.');
  return data;
}
