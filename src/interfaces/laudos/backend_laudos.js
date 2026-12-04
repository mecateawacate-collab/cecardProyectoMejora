// Comunicación JSON exclusiva de la interfaz laudos.
const API_LAUDOS_PUBLICOS = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';
async function cargarLaudosPublicosBackend() {
  const data = await window.CecardApi.get(API_LAUDOS_PUBLICOS, 'getLaudosPublicos', {}, {timeout:45000, tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudieron cargar los laudos.');
  return Array.isArray(data.data) ? data.data : [];
}
