// Comunicación JSON exclusiva de la interfaz presentacion-solicitudes.
const API_SOLICITUDES = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';

async function cargarOficinasBackend() {
  const data = await window.CecardApi.get(API_SOLICITUDES, 'getOficinas', {}, {timeout:45000, tiempoTotal:75000, reintentos:1});
  if (!data.success) throw new Error(data.message || 'No se pudieron cargar las oficinas.');
  return Array.isArray(data.oficinas) ? data.oficinas : [];
}

async function estadoVerificacionCorreoBackend() {
  const data = await window.CecardApi.get(API_SOLICITUDES, 'getEstadoVerificacionCorreo');
  if (!data.success) throw new Error(data.message || 'No se pudo consultar la verificacion.');
  return data.data || {activo:false};
}

async function solicitarCodigoCorreoBackend(email) {
  const data = await window.CecardApi.postJson(API_SOLICITUDES, 'solicitarCodigoCorreo', {email});
  if (!data.success) throw new Error(data.message || 'No se pudo enviar el codigo.');
  return data;
}

async function verificarCodigoCorreoBackend(tokenVerificacion, codigo) {
  const data = await window.CecardApi.postJson(API_SOLICITUDES, 'verificarCodigoCorreo', {tokenVerificacion, codigo});
  if (!data.success) throw new Error(data.message || 'No se pudo verificar el codigo.');
  return data;
}

async function enviarSolicitudBackend(formData) {
  const codigo = String(formData.get('codigo') || '');
  const data = await window.CecardApi.postForm(API_SOLICITUDES, 'submitMesa', formData, {timeout:90000, reintentos:1, requestId:`SOLICITUD-${codigo}`});
  if (!data.success) {
    const error = new Error(data.message || 'No se pudo registrar la solicitud.');
    error.code = 'BACKEND';
    throw error;
  }
  return data;
}
