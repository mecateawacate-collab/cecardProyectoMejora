// Comunicación JSON exclusiva de la interfaz seguimiento.
const API_SEGUIMIENTO = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';
async function consultaSeguimientoBackend(action, params = {}) {
  const data = await window.CecardApi.get(API_SEGUIMIENTO, action, params, {timeout:45000, tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo completar la consulta.');
  return data;
}
const cargarTiposSeguimientoBackend = () => consultaSeguimientoBackend('getTipos');
async function loginSeguimientoBackend(expediente, anio, tipo, pass) {
  const data = await window.CecardApi.postJson(API_SEGUIMIENTO, 'loginExpediente', {expediente, anio, tipo, pass}, {timeout:45000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo iniciar sesión.');
  return data;
}
