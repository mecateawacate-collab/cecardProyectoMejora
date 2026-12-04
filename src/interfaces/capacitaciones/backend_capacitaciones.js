// Comunicación JSON exclusiva de la interfaz capacitaciones.
const API_CAPACITACIONES_PUBLICAS = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';
async function cargarCapacitacionesPublicasBackend() {
  const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getCapacitacionesPublicas', {}, {timeout:45000, tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudieron cargar las capacitaciones.');
  return Array.isArray(data.data) ? data.data : [];
}
async function cargarDocentesPublicosBackend() {
  try {
    const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getDocentesPublicos', {}, {timeout:30000, tiempoTotal:60000, reintentos:1});
    if (!data.success) return [];
    return Array.isArray(data.data) ? data.data : [];
  } catch { return []; }
}
async function cargarReglamentosPublicosBackend() {
  try {
    const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getReglamentosPublicos', {}, {timeout:30000, tiempoTotal:60000, reintentos:1});
    if (!data.success) return [];
    return Array.isArray(data.data) ? data.data : [];
  } catch { return []; }
}
async function cargarConveniosPublicosBackend() {
  try {
    const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getConveniosPublicos', {}, {timeout:30000, tiempoTotal:60000, reintentos:1});
    if (!data.success) return [];
    return Array.isArray(data.data) ? data.data : [];
  } catch { return []; }
}
async function cargarVideosPublicosBackend() {
  try {
    const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getVideosPublicos', {}, {timeout:30000, tiempoTotal:60000, reintentos:1});
    if (!data.success) return [];
    return Array.isArray(data.data) ? data.data : [];
  } catch { return []; }
}
async function cargarCursosPublicosBackend() {
  try {
    const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getCursosPublicos', {}, {timeout:35000, tiempoTotal:65000, reintentos:1});
    if (!data.success) return [];
    return Array.isArray(data.data) ? data.data : [];
  } catch { return []; }
}
async function consultarEstadoEvaluacionesDniBackend(dni, idCurso = '') {
  const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'getEstadoEvaluacionesParticipante', { dni, idCurso }, {timeout:30000, tiempoTotal:60000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo consultar la información del participante.');
  return data.data;
}
async function iniciarEvaluacionPublicaBackend(dni, idEvaluacion) {
  const data = await window.CecardApi.get(API_CAPACITACIONES_PUBLICAS, 'iniciarEvaluacionPublica', { dni, idEvaluacion }, {timeout:35000, tiempoTotal:65000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudo cargar la evaluación.');
  return data.data;
}
async function enviarIntentoEvaluacionPublicaBackend(dni, idEvaluacion, respuestas) {
  const data = await window.CecardApi.postJson(API_CAPACITACIONES_PUBLICAS, 'enviarIntentoEvaluacion', { dni, idEvaluacion, respuestas }, {timeout:45000, tiempoTotal:90000});
  if (!data.success) throw new Error(data.message || 'No se pudo registrar la evaluación.');
  return data.data;
}