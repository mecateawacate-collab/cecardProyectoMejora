// Comunicación JSON exclusiva del Aula Virtual (/curso.html).
const API_CURSO_PUBLICO = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';

async function cargarCursosPublicosAulaBackend() {
  const data = await window.CecardApi.get(API_CURSO_PUBLICO, 'getCursosPublicos', {}, { timeout: 35000, tiempoTotal: 65000, reintentos: 1 });
  if (!data.success) throw new Error(data.message || 'No se pudo cargar el curso.');
  return Array.isArray(data.data) ? data.data : [];
}

async function consultarNotasDniCursoBackend(dni, idCurso) {
  const data = await window.CecardApi.get(API_CURSO_PUBLICO, 'getEstadoEvaluacionesParticipante', { dni, idCurso }, { timeout: 30000, tiempoTotal: 60000, reintentos: 1 });
  if (!data.success) throw new Error(data.message || 'No se pudo verificar el DNI.');
  return data.data;
}

async function iniciarEvaluacionAulaBackend(dni, idEvaluacion) {
  const data = await window.CecardApi.get(API_CURSO_PUBLICO, 'iniciarEvaluacionPublica', { dni, idEvaluacion }, { timeout: 35000, tiempoTotal: 65000, reintentos: 1 });
  if (!data.success) throw new Error(data.message || 'No se pudo cargar la evaluación.');
  return data.data;
}

async function enviarIntentoAulaBackend(dni, idEvaluacion, respuestas) {
  const data = await window.CecardApi.postJson(API_CURSO_PUBLICO, 'enviarIntentoEvaluacion', { dni, idEvaluacion, respuestas }, { timeout: 45000, tiempoTotal: 90000 });
  if (!data.success) throw new Error(data.message || 'No se pudo enviar la evaluación.');
  return data.data;
}
