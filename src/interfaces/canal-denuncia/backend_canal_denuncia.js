// Comunicación exclusiva del canal de denuncia (conserva su backend independiente actual).
const API_CANAL_DENUNCIA = 'https://script.google.com/macros/s/AKfycbxZ0pvLvJi1FY2Ph-GlfpYJOUHtSAoytuivfeTlbR1riGFPolGk7Ak42VFTA7XCsL-C/exec';
async function enviarDenunciaBackend(formData) {
  const respuesta = await fetch(API_CANAL_DENUNCIA, {method:'POST', body:formData});
  const resultado = await parseResponse(respuesta);
  if (!resultado?.success) throw new Error(resultado?.message || 'Ocurrió un error al enviar la denuncia.');
  return resultado;
}
