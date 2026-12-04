// Comunicación JSON exclusiva de la interfaz mesa-partes.
const API_MESA_PARTES = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';

async function consultaMesaBackend(action, params = {}, timeout = 15000) {
  const data = await window.CecardApi.get(API_MESA_PARTES, action, params, {timeout: Math.max(timeout, 45000), tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'La consulta no pudo completarse.');
  return data;
}

const cargarTiposMesaBackend = () => consultaMesaBackend('getTipos');
async function iniciarSesionExpedienteBackend(expediente, anio, tipo, pass) {
  const data = await window.CecardApi.postJson(API_MESA_PARTES, 'loginExpediente', {expediente, anio, tipo, pass}, {timeout:45000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo iniciar sesión.');
  return data;
}
