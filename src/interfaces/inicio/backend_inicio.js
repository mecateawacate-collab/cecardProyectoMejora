// Comunicación JSON exclusiva de la interfaz inicio.
const API_INICIO = window.CecardConfig?.apiUrl || window.CECARD_API || 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec';

async function enviarContactoBackend(formulario) {
  const body = new URLSearchParams(new FormData(formulario));
  const id = formulario.dataset.requestId || (formulario.dataset.requestId = `CONTACTO-${window.crypto?.randomUUID?.() || Date.now()}`);
  const data = await window.CecardApi.postUrlEncoded(API_INICIO, 'enviarContacto', body, {timeout:45000, reintentos:1, requestId:id});
  if (!data.success) {
    delete formulario.dataset.requestId;
    throw new Error(data.message || 'No se pudo enviar el mensaje.');
  }
  delete formulario.dataset.requestId;
  return data;
}
