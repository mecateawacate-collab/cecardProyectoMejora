const DESTINATARIO_SECRETARIA_GENERAL = 'Secretaria General';
const DESTINATARIO_TRIBUNAL_ARB = 'Tribunal Arbitral Colegiado y/o Único';
const DESTINATARIO_SECRETARIA_ARBITRAL = 'Secretaria Arbitral';
const DESTINATARIO_TRIBUNAL_JPRD = 'Tribunal Colegiado y/o Adjudicador Único';
const DESTINATARIO_SECRETARIA_TECNICA = 'Secretaria Técnica';

const materiasTribunalArb = ['Demanda', 'Ampliación de demanda', 'Contestación de demanda', 'Reconvención', 'Contestación de Reconvención', 'Excepción', 'Alegato', 'Otros'];
const materiasSecretariaGeneralArb = ['Pagos', 'Otros'];
const materiasSecretariaArbitral = ['Recusación', 'Otros'];
const materiasTribunalJprd = ['Función consultiva', 'Función Resolutiva', 'Otro'];
const materiasSecretariaGeneralJprd = ['Recusación', 'Otro'];
const materiasSecretariaTecnicaJprd = ['Pagos', 'Otros'];

const $ = (id) => document.getElementById(id);
let expediente = null;
let archivoPdf = null;
let archivoWord = null;
let archivosAnexos = [];
let progreso = 0;
let comprobante = crearComprobanteVacio();
let codigoComprobante = '';
let fechaComprobante = '';

function escapeHtml(valor) {
  return String(valor ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[c]));
}
function normalizarTexto(valor) { return String(valor || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); }
function tipoExpediente() { return String(expediente?.tipo || '').trim().toUpperCase(); }
function esArb() { return tipoExpediente().startsWith('ARB'); }
function esJprd() { return tipoExpediente().startsWith('JPRD'); }
function etiquetaTribunal() { if (esArb()) return DESTINATARIO_TRIBUNAL_ARB; if (esJprd()) return DESTINATARIO_TRIBUNAL_JPRD; return 'Tribunal'; }
function mostrar(el, visible) { el.classList.toggle('hidden', !visible); }
function setTexto(id, texto) { $(id).textContent = texto; }
function setHtml(id, html) { $(id).innerHTML = html; }
function mostrarError(mensaje) { setTexto('errorPanel', mensaje || ''); mostrar($('errorPanel'), !!mensaje); if (mensaje) mostrarMensaje(''); }
function mostrarMensaje(mensaje) { setTexto('mensajePanel', mensaje || ''); mostrar($('mensajePanel'), !!mensaje); }
function limpiarMensajes() { mostrarError(''); mostrarMensaje(''); }

function crearRegistroVacio() { return { parte: '', destinatario: '', materia: '', sumilla: '', linkPdf: '', linkWord: '', linkAnexos: '' }; }
function crearComprobanteVacio() { return { codigo: '', expediente: '', anio: '', tipo: '', parte: '', destinatario: '', materia: '', sumilla: '' }; }
function generarCodigoComprobante() {
  const fecha = new Date();
  const anio = String(fecha.getFullYear()).slice(-2);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  const aleatorio = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `EXP${anio}${mes}${dia}-${aleatorio}`;
}
function formatearFechaLocal(fecha) { return fecha.toLocaleString('es-PE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); }

function cargarExpedienteSesion() {
  const data = sessionStorage.getItem('expedienteActual');
  if (!data) { window.location.href = '/mesa-partes.html'; return false; }
  try { expediente = JSON.parse(data); return true; }
  catch { sessionStorage.removeItem('expedienteActual'); window.location.href = '/mesa-partes.html'; return false; }
}

function renderExpediente() {
  $('panelContenido').classList.remove('hidden');
  const partesHtml = esArb()
    ? `<p><strong>Demandante:</strong> ${escapeHtml(expediente.demandante)}</p><p><strong>Demandado:</strong> ${escapeHtml(expediente.demandado)}</p>`
    : `<p><strong>Partes</strong></p><p><strong>Entidad:</strong> ${escapeHtml(expediente.demandante)}</p><p><strong>Contratista:</strong> ${escapeHtml(expediente.demandado)}</p>`;
  setHtml('infoExpediente', `<p><strong>Nro. Expediente:</strong> ${escapeHtml(expediente.expediente)}</p><p><strong>${escapeHtml(etiquetaTribunal())}:</strong> ${escapeHtml(expediente.tribunal || 'No registrado')}</p>${partesHtml}`);
  const partes = expediente.parteAutenticada ? ['Selecciona una opción', expediente.parteAutenticada] : ['Selecciona una opción', expediente.demandante, expediente.demandado];
  llenarSelect('parte', partes, true);
  if (expediente.parteAutenticada) $('parte').value = expediente.parteAutenticada;
  llenarSelect('destinatario', ['Selecciona una opción', ...destinatariosDisponibles()], true);
}

function llenarSelect(id, opciones, primeraVacia = false) {
  const select = $(id);
  select.innerHTML = '';
  opciones.forEach((opcion, index) => {
    const opt = document.createElement('option');
    opt.value = primeraVacia && index === 0 ? '' : opcion;
    opt.textContent = opcion;
    select.appendChild(opt);
  });
}
function destinatariosDisponibles() {
  if (esJprd()) return [DESTINATARIO_TRIBUNAL_JPRD, DESTINATARIO_SECRETARIA_GENERAL, DESTINATARIO_SECRETARIA_TECNICA];
  if (esArb()) return [DESTINATARIO_TRIBUNAL_ARB, DESTINATARIO_SECRETARIA_GENERAL, DESTINATARIO_SECRETARIA_ARBITRAL];
  return [DESTINATARIO_SECRETARIA_GENERAL];
}
function materiasDisponibles() {
  const destinatario = normalizarTexto($('destinatario').value);
  if (!expediente || !destinatario) return [];
  if (esArb()) {
    const map = { [normalizarTexto(DESTINATARIO_TRIBUNAL_ARB)]: materiasTribunalArb, [normalizarTexto(DESTINATARIO_SECRETARIA_GENERAL)]: materiasSecretariaGeneralArb, [normalizarTexto(DESTINATARIO_SECRETARIA_ARBITRAL)]: materiasSecretariaArbitral };
    return map[destinatario] || [];
  }
  if (esJprd()) {
    const map = { [normalizarTexto(DESTINATARIO_TRIBUNAL_JPRD)]: materiasTribunalJprd, [normalizarTexto(DESTINATARIO_SECRETARIA_GENERAL)]: materiasSecretariaGeneralJprd, [normalizarTexto(DESTINATARIO_SECRETARIA_TECNICA)]: materiasSecretariaTecnicaJprd };
    return map[destinatario] || [];
  }
  return [];
}
function actualizarMaterias() {
  const materias = materiasDisponibles();
  const select = $('materia');
  select.disabled = !$('destinatario').value;
  llenarSelect('materia', [!$('destinatario').value ? 'Primero selecciona el destinatario' : 'Selecciona una opción', ...materias], true);
  limpiarMensajes();
}

function superaLimiteMb(archivo, limiteMb) { return archivo.size / (1024 * 1024) > limiteMb; }
function rechazarArchivo(input, mensaje) { mostrarError(mensaje); input.value = ''; }
function seleccionarPdf() {
  const input = $('inputPdf'); const archivo = input.files?.[0]; if (!archivo) return;
  if (archivo.type !== 'application/pdf') return rechazarArchivo(input, 'El documento principal debe ser un archivo PDF.');
  if (superaLimiteMb(archivo, 20)) return rechazarArchivo(input, 'El PDF supera los 20 MB. Súbelo a la nube y coloca el enlace.');
  archivoPdf = archivo; setTexto('nombrePdf', archivo.name); $('btnEliminarPdf').classList.remove('hidden'); limpiarMensajes();
}
function seleccionarWord() {
  const input = $('inputWord'); const archivo = input.files?.[0]; if (!archivo) return; const nombre = archivo.name.toLowerCase();
  if (!nombre.endsWith('.doc') && !nombre.endsWith('.docx')) return rechazarArchivo(input, 'El documento Word debe ser .doc o .docx.');
  if (superaLimiteMb(archivo, 20)) return rechazarArchivo(input, 'El Word supera los 20 MB. Súbelo a la nube y coloca el enlace.');
  archivoWord = archivo; setTexto('nombreWord', archivo.name); $('btnEliminarWord').classList.remove('hidden'); limpiarMensajes();
}
function seleccionarAnexos() {
  const input = $('inputAnexos'); const archivos = Array.from(input.files || []); const pesado = archivos.find((a) => superaLimiteMb(a, 20));
  if (pesado) return rechazarArchivo(input, `El anexo "${pesado.name}" supera los 20 MB. Súbelo a la nube y coloca el enlace.`);
  archivosAnexos = archivos; setTexto('nombreAnexos', archivos.map((a) => a.name).join(', ') || 'No se ha seleccionado ningún archivo'); $('btnEliminarAnexos').classList.toggle('hidden', archivos.length === 0); limpiarMensajes();
}
function eliminarArchivo(tipo) {
  if (tipo === 'pdf') { archivoPdf = null; $('inputPdf').value = ''; setTexto('nombrePdf', 'No se ha seleccionado ningún archivo'); $('btnEliminarPdf').classList.add('hidden'); }
  if (tipo === 'word') { archivoWord = null; $('inputWord').value = ''; setTexto('nombreWord', 'No se ha seleccionado ningún archivo'); $('btnEliminarWord').classList.add('hidden'); }
  if (tipo === 'anexos') { archivosAnexos = []; $('inputAnexos').value = ''; setTexto('nombreAnexos', 'No se ha seleccionado ningún archivo'); $('btnEliminarAnexos').classList.add('hidden'); }
  limpiarMensajes();
}
function archivoBase64(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => { const resultado = lector.result; if (typeof resultado !== 'string') return reject(new Error('No se pudo leer el archivo.')); const base64 = resultado.split(',')[1]; if (!base64) return reject(new Error('No se pudo convertir el archivo.')); resolve(base64); };
    lector.onerror = () => reject(new Error('Error leyendo archivo.')); lector.onabort = () => reject(new Error('Lectura cancelada.')); lector.readAsDataURL(archivo);
  });
}
function validarFormulario() {
  if (!$('parte').value) return 'Selecciona la parte que presenta el documento.';
  if (!$('destinatario').value) return 'Selecciona a quién va dirigido el escrito.';
  if (!$('materia').value) return 'Selecciona la materia del escrito.';
  if (!$('sumilla').value.trim()) return 'Ingresa la sumilla del escrito.';
  if (!archivoPdf && !$('linkPdf').value.trim()) return 'Adjunta el documento principal PDF o coloca su enlace.';
  if (!archivoWord && !$('linkWord').value.trim()) return 'Adjunta el documento principal Word o coloca su enlace.';
  return '';
}
function bloquearPanel(bloqueado) {
  ['parte', 'destinatario', 'materia', 'sumilla', 'inputPdf', 'inputWord', 'inputAnexos', 'linkPdf', 'linkWord', 'linkAnexos', 'btnEnviar'].forEach((id) => { if ($(id)) $(id).disabled = bloqueado; });
  $('btnEnviar').textContent = bloqueado ? 'Enviando documento...' : 'Enviar formulario';
}
async function crearBodyEnvio(codigo) {
  const pdfBase64 = archivoPdf ? await archivoBase64(archivoPdf) : '';
  const wordBase64 = archivoWord ? await archivoBase64(archivoWord) : '';
  const anexosBase64 = await Promise.all(archivosAnexos.map(archivoBase64));
  const anexosNombres = archivosAnexos.map((a) => a.name);
  return new URLSearchParams({
    action: 'sendForm', codigo, expediente: String(expediente.expediente), anio: String(expediente.anio), tipo: expediente.tipo,
    id_expediente: String(expediente.id_expediente || ''), parte: $('parte').value, destinatario: $('destinatario').value, materia: $('materia').value,
    sumilla: $('sumilla').value.trim(), link_pdf: $('linkPdf').value.trim(), link_word: $('linkWord').value.trim(), link_anexo: $('linkAnexos').value.trim(),
    pdf_base64: pdfBase64, pdf_filename: archivoPdf?.name || '', word_base64: wordBase64, word_filename: archivoWord?.name || '',
    anexo_base64_list: JSON.stringify(anexosBase64), anexo_filename_list: JSON.stringify(anexosNombres)
  });
}
function iniciarEnvio() { bloquearPanel(true); $('modalCarga').classList.remove('hidden'); setProgreso(0); mostrarError(''); mostrarMensaje('Enviando documento, por favor espere...'); }
function finalizarEnvio() { bloquearPanel(false); $('modalCarga').classList.add('hidden'); }
function setProgreso(valor) { progreso = valor; $('barraProgreso').style.width = `${valor}%`; setTexto('textoProgreso', `${valor}%`); }
function siguienteProgreso(actual) { if (actual < 60) return Math.min(actual + Math.floor(Math.random() * 10) + 5, 90); if (actual < 80) return Math.min(actual + Math.floor(Math.random() * 5) + 2, 90); return Math.min(actual + 1, 90); }
function esperar(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function animarCargaMientras(promesa) {
  let terminado = false; promesa.then(() => terminado = true).catch(() => terminado = true); setProgreso(0);
  while (!terminado && progreso < 90) { await esperar(120); setProgreso(siguienteProgreso(progreso)); }
  const resultado = await promesa;
  while (progreso < 100) { await esperar(50); setProgreso(Math.min(progreso + 5, 100)); }
  await esperar(300); return resultado;
}
async function enviarFormulario(body) {
  const envio = enviarDocumentoExpedienteBackend(body, expediente).catch((error) => ({ success: false, message: error.message || 'No se pudo enviar el formulario.', codigo: '' }));
  return animarCargaMientras(envio);
}
function prepararComprobante(codigo) { return { codigo, expediente: String(expediente.expediente), anio: String(expediente.anio), tipo: expediente.tipo, parte: $('parte').value, destinatario: $('destinatario').value, materia: $('materia').value, sumilla: $('sumilla').value.trim() }; }
async function registrarDocumento(event) {
  event.preventDefault();
  const error = validarFormulario(); if (error) { mostrarError(error); return; }
  iniciarEnvio();
  try {
    codigoComprobante = codigoComprobante || generarCodigoComprobante(); fechaComprobante = fechaComprobante || formatearFechaLocal(new Date()); comprobante = prepararComprobante(codigoComprobante);
    const body = await crearBodyEnvio(codigoComprobante); const res = await enviarFormulario(body);
    if (!res.success) { mostrarError(res.detail || res.message || 'No se pudo registrar el documento.'); return; }
    codigoComprobante = res.codigo || codigoComprobante; comprobante.codigo = codigoComprobante; setTexto('codigoModal', codigoComprobante);
    mostrarMensaje('Documento enviado correctamente. Puede descargar su comprobante PDF.'); limpiarFormulario(); $('modalConfirmacion').classList.remove('hidden');
  } catch { mostrarError('No se pudo preparar el archivo para enviarlo.'); }
  finally { finalizarEnvio(); }
}
function limpiarFormulario() {
  $('formDocumento').reset(); setTexto('contadorSumilla', '0/80'); eliminarArchivo('pdf'); eliminarArchivo('word'); eliminarArchivo('anexos'); actualizarMaterias();
}
function cerrarSesion() {
  sessionStorage.removeItem('expedienteActual');
  window.location.href = '/mesa-partes.html';
}

async function cargarLogoPdfOpcional() {
  try {
    const respuesta = await fetch('/img/logo_pdf.png'); if (!respuesta.ok) return null;
    const blob = await respuesta.blob(); const normal = await blobADataUrl(blob); const imagen = await cargarImagen(normal);
    const ancho = imagen.naturalWidth || imagen.width; const alto = imagen.naturalHeight || imagen.height;
    const canvas = document.createElement('canvas'); canvas.width = ancho; canvas.height = alto; const ctx = canvas.getContext('2d'); if (!ctx) return null;
    ctx.clearRect(0,0,ancho,alto); ctx.globalAlpha = 0.25; ctx.drawImage(imagen,0,0,ancho,alto);
    return { normal, marcaAgua: canvas.toDataURL('image/png'), proporcion: ancho / alto };
  } catch { return null; }
}
function blobADataUrl(blob) { return new Promise((resolve, reject) => { const lector = new FileReader(); lector.onload = () => typeof lector.result === 'string' ? resolve(lector.result) : reject(new Error('No se pudo convertir el logo.')); lector.onerror = reject; lector.readAsDataURL(blob); }); }
function cargarImagen(src) { return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; }); }
function agregarTextoLargoPdf(doc, texto, y, margenExtra = 3) { const lineas = doc.splitTextToSize(texto, 170); doc.text(lineas, 20, y); return y + lineas.length * 7 + margenExtra; }
async function descargarComprobantePdf() {
  if (!codigoComprobante || !fechaComprobante) return;
  try {
    const { jsPDF } = window.jspdf;
    const logo = await cargarLogoPdfOpcional();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const anchoPagina = doc.internal.pageSize.getWidth(); const altoPagina = doc.internal.pageSize.getHeight();
    if (logo) { const marcaAncho = 115; const marcaAlto = marcaAncho / logo.proporcion; doc.addImage(logo.marcaAgua, 'PNG', (anchoPagina - marcaAncho) / 2, (altoPagina - marcaAlto) / 2, marcaAncho, marcaAlto); const logoAncho = 60; doc.addImage(logo.normal, 'PNG', 20, 6, logoAncho, logoAncho / logo.proporcion); }
    doc.setDrawColor(120,140,170); doc.setLineWidth(0.4); doc.line(20,30,anchoPagina-20,30); doc.line(35,altoPagina-24,anchoPagina-35,altoPagina-24);
    doc.setTextColor(44,76,122); doc.setFont('times','bold'); doc.setFontSize(11); doc.text('¡Resolviendo conflictos para una cultura de paz!', anchoPagina / 2, altoPagina - 20, { align: 'center' });
    doc.setFont('times','normal'); doc.setFontSize(8.5); doc.text('Jr. 28 de julio Nro. 736 - 2do. Piso (Alameda Valdelirios) - Huamanga – Ayacucho / Telf. 963 810 265', anchoPagina / 2, altoPagina - 14, { align: 'center' }); doc.text('informes@cecard.org / www.cecard.org', anchoPagina / 2, altoPagina - 8, { align: 'center' });
    let y = 64; const salto = 9; doc.setTextColor(0,0,0); doc.setFont('helvetica','bold'); doc.setFontSize(16); doc.text('Constancia de envío', anchoPagina / 2, 48, { align: 'center' }); doc.setFont('helvetica','normal'); doc.setFontSize(11);
    doc.text(`Código: ${codigoComprobante}`, 20, y); y += salto; doc.text(`Fecha de envío: ${fechaComprobante}`, 20, y); y += salto; doc.text(`Expediente: ${comprobante.expediente}`, 20, y); y += salto; doc.text(`Año: ${comprobante.anio}`, 20, y); y += salto; doc.text(`Tipo: ${comprobante.tipo}`, 20, y); y += salto;
    y = agregarTextoLargoPdf(doc, `Parte: ${comprobante.parte}`, y); y = agregarTextoLargoPdf(doc, `Destinatario: ${comprobante.destinatario}`, y); doc.text(`Materia: ${comprobante.materia}`, 20, y); y += salto; y = agregarTextoLargoPdf(doc, `Sumilla: ${comprobante.sumilla}`, y, 8);
    doc.setFont('helvetica','bold'); doc.text('Estado inicial: Pendiente de revisión', 20, y); y += salto; doc.setFont('helvetica','normal'); doc.text('Conserve este documento como constancia de envío. El documento será revisado por CECARD antes de mostrarse en el historial.', 20, y, { maxWidth: 170 });
    doc.save(`constancia_envio_${codigoComprobante}.pdf`);
  } catch { mostrarError('No se pudo generar la constancia de envío.'); }
}

function conectarEventos() {
  $('destinatario').addEventListener('change', actualizarMaterias);
  $('sumilla').addEventListener('input', () => setTexto('contadorSumilla', `${$('sumilla').value.length}/80`));
  $('inputPdf').addEventListener('change', seleccionarPdf); $('inputWord').addEventListener('change', seleccionarWord); $('inputAnexos').addEventListener('change', seleccionarAnexos);
  $('btnEliminarPdf').addEventListener('click', () => eliminarArchivo('pdf')); $('btnEliminarWord').addEventListener('click', () => eliminarArchivo('word')); $('btnEliminarAnexos').addEventListener('click', () => eliminarArchivo('anexos'));
  $('formDocumento').addEventListener('submit', registrarDocumento); $('btnCerrarSesion').addEventListener('click', cerrarSesion);
  $('btnCerrarModal').addEventListener('click', () => $('modalConfirmacion').classList.add('hidden'));
  $('btnOtroFormulario').addEventListener('click', () => { $('modalConfirmacion').classList.add('hidden'); limpiarMensajes(); codigoComprobante = ''; fechaComprobante = ''; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('btnDescargarPdf').addEventListener('click', descargarComprobantePdf);
}

document.addEventListener('DOMContentLoaded', () => {
  if (!cargarExpedienteSesion()) return;
  renderExpediente(); conectarEventos();
});
