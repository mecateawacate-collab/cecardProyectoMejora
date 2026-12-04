// Comunicación JSON exclusiva de la interfaz panel.
const API_PANEL_EXPEDIENTE = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';
async function enviarDocumentoExpedienteBackend(body, expediente) {
  body.set('tokenExpediente', expediente.tokenExpediente || '');
  const codigo = String(body.get('codigo') || '');
  const data = await window.CecardApi.postUrlEncoded(API_PANEL_EXPEDIENTE, 'sendForm', body, {timeout:90000, reintentos:1, requestId: codigo ? `REGISTRO-${codigo}` : undefined});
  if (!data.success) throw new Error(data.detail || data.message || 'No se pudo registrar el documento.');
  return data;
}
