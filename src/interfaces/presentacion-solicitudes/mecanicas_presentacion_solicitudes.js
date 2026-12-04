const OFICINAS_DISPONIBLES = [
  { oficina: 'Conciliación', sigla: 'CON' },
  { oficina: 'Centro de Formación Académica_CFA', sigla: 'CFA' },
  { oficina: 'Arbitraje', sigla: 'ARB' },
  { oficina: 'Junta de Prevención y Resolución de Disputas', sigla: 'JPRD' }
];

const estado = {
  oficinas: OFICINAS_DISPONIBLES,
  archivo_pdf: null,
  nombre_archivo: 'No se ha seleccionado ningún archivo',
  enviando: false,
  solicitud_enviada: false,
  codigo_generado: '',
  fecha_generada: '',
  progreso_carga: 0,
  nombre_constancia: '',
  tipo_doc_constancia: '',
  num_doc_constancia: '',
  email_constancia: '',
  telefono_constancia: '',
  destinatario_constancia: '',
  asunto_constancia: ''
  ,verificacion_activa: false
  ,token_verificacion: ''
  ,sello_correo: ''
  ,email_verificado: ''
};

function $(id) {
  return document.getElementById(id);
}

function mostrar_error(mensaje) {
  const caja = $('mensaje_error');
  caja.textContent = mensaje;
  caja.classList.remove('hidden');
}

function ocultar_error() {
  $('mensaje_error').textContent = '';
  $('mensaje_error').classList.add('hidden');
}

function actualizar_asunto_largo() {
  $('asunto_largo').textContent = ($('asunto').value || '').length;
}

function mostrar_modal_carga(mostrar) {
  const modal = $('modal_carga');
  if (mostrar) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function mostrar_modal_exito(mostrar) {
  const modal = $('modal_exito');
  if (mostrar) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function actualizar_progreso(valor) {
  estado.progreso_carga = valor;
  $('barra_carga').style.width = `${valor}%`;
  $('texto_progreso').textContent = String(valor);
}

function actualizar_boton() {
  const boton = $('boton_enviar');

  if (estado.enviando) {
    boton.textContent = 'Enviando...';
    boton.disabled = true;
    return;
  }

  if (estado.solicitud_enviada) {
    boton.textContent = 'Solicitud enviada';
    boton.disabled = true;
    return;
  }

  boton.textContent = 'Enviar solicitud';
  boton.disabled = false;
}

function render_oficinas() {
  const select = $('destinatario');
  select.innerHTML = '';

  const opcion_default = document.createElement('option');
  opcion_default.value = '';
  opcion_default.textContent = estado.oficinas.length
    ? 'Selecciona una opción'
    : 'No se pudieron cargar oficinas';
  select.appendChild(opcion_default);

  estado.oficinas.forEach((oficina) => {
    const option = document.createElement('option');
    option.value = oficina.oficina;
    option.textContent = oficina.oficina;
    select.appendChild(option);
  });
}

function cargar_oficinas() {
  render_oficinas();
}

function seleccionar_pdf(evento) {
  const input = evento.target;
  const archivo = input.files?.[0] ?? null;

  if (!archivo) {
    estado.archivo_pdf = null;
    estado.nombre_archivo = 'No se ha seleccionado ningún archivo';
    $('nombre_archivo').textContent = estado.nombre_archivo;
    return;
  }

  if (archivo.type !== 'application/pdf') {
    estado.archivo_pdf = null;
    estado.nombre_archivo = 'Archivo inválido';
    $('nombre_archivo').textContent = estado.nombre_archivo;
    mostrar_error('Solo se permite subir archivos PDF.');
    input.value = '';
    return;
  }

  const peso_mb = archivo.size / (1024 * 1024);

  if (peso_mb > 20) {
    estado.archivo_pdf = null;
    estado.nombre_archivo = 'Archivo excede 20 MB';
    $('nombre_archivo').textContent = estado.nombre_archivo;
    mostrar_error('El archivo supera los 20 MB. Súbelo a Drive o OneDrive y coloca el enlace.');
    input.value = '';
    return;
  }

  estado.archivo_pdf = archivo;
  estado.nombre_archivo = archivo.name;
  $('nombre_archivo').textContent = estado.nombre_archivo;
  ocultar_error();
}

function obtener_valores() {
  return {
    nombre: $('nombre').value || '',
    tipo_doc: $('tipo_doc').value || '',
    num_doc: $('num_doc').value || '',
    email: $('email').value || '',
    telefono: $('telefono').value || '',
    destinatario: $('destinatario').value || '',
    asunto: $('asunto').value || '',
    link_pdf: $('link_pdf').value || '',
    acepto_terminos: $('acepto_terminos').checked
  };
}

function validar_formulario(datos) {
  if (!datos.nombre.trim()) {
    mostrar_error('Ingrese su nombre y apellidos.');
    return false;
  }

  if (!datos.tipo_doc) {
    mostrar_error('Seleccione el tipo de documento.');
    return false;
  }

  if (!datos.num_doc.trim()) {
    mostrar_error('Ingrese el número de documento.');
    return false;
  }

  if (!datos.email.trim()) {
    mostrar_error('Ingrese el correo electrónico.');
    return false;
  }

  if (estado.verificacion_activa && estado.email_verificado !== datos.email.trim().toLowerCase()) {
    mostrar_error('Verifique el correo electrónico con el código enviado antes de continuar.');
    return false;
  }

  if (!datos.destinatario) {
    mostrar_error('Seleccione el destinatario.');
    return false;
  }

  if (!datos.asunto.trim()) {
    mostrar_error('Ingrese el asunto.');
    return false;
  }

  if (!estado.archivo_pdf && !datos.link_pdf.trim()) {
    mostrar_error('Debe adjuntar un PDF o colocar un enlace en la nube.');
    return false;
  }

  if (!datos.acepto_terminos) {
    mostrar_error('Debe aceptar los términos y condiciones.');
    return false;
  }

  return true;
}

function mostrar_estado_verificacion(mensaje, correcto = false) {
  const p = $('estado_verificacion_correo');
  p.textContent = mensaje || '';
  p.className = `mt-3 text-sm font-semibold ${correcto ? 'text-green-700' : 'text-slate-600'}`;
}

function reiniciar_verificacion_correo() {
  estado.token_verificacion = '';
  estado.sello_correo = '';
  estado.email_verificado = '';
  if ($('codigo_correo')) $('codigo_correo').value = '';
  mostrar_estado_verificacion(estado.verificacion_activa ? 'Debe verificar este correo antes de enviar.' : '');
}

async function cargar_estado_verificacion() {
  try {
    const r = await estadoVerificacionCorreoBackend();
    estado.verificacion_activa = r.activo === true;
  } catch { estado.verificacion_activa = false; }
  $('verificacion_correo').classList.toggle('hidden', !estado.verificacion_activa);
  reiniciar_verificacion_correo();
}

async function enviar_codigo_correo() {
  const email = $('email').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { mostrar_error('Ingrese un correo electrónico válido.'); return; }
  const b = $('enviar_codigo_correo'); b.disabled = true; b.textContent = 'Enviando...';
  try { const r = await solicitarCodigoCorreoBackend(email); estado.token_verificacion = r.data?.token || ''; estado.sello_correo = ''; estado.email_verificado = ''; mostrar_estado_verificacion('Código enviado. Tiene 1 minuto para ingresarlo.'); ocultar_error(); }
  catch (e) { mostrar_error(e.message || 'No se pudo enviar el código.'); }
  finally { b.disabled = false; b.textContent = 'Enviar código'; }
}

async function verificar_codigo_correo() {
  const codigo = $('codigo_correo').value.trim(), email = $('email').value.trim().toLowerCase();
  if (!estado.token_verificacion || !/^\d{6}$/.test(codigo)) { mostrar_error('Ingrese el código de seis dígitos enviado a su correo.'); return; }
  const b = $('verificar_codigo_correo'); b.disabled = true; b.textContent = 'Verificando...';
  try { const r = await verificarCodigoCorreoBackend(estado.token_verificacion, codigo); estado.sello_correo = r.data?.selloCorreo || ''; estado.email_verificado = email; mostrar_estado_verificacion('Correo verificado correctamente.', true); ocultar_error(); }
  catch (e) { mostrar_error(e.message || 'No se pudo verificar el código.'); }
  finally { b.disabled = false; b.textContent = 'Verificar'; }
}

function archivo_base64(archivo) {
  return new Promise((resolve, reject) => {
    if (!archivo) {
      reject(new Error('Archivo no válido'));
      return;
    }

    const lector = new FileReader();

    lector.onload = () => {
      const resultado = lector.result;
      const base64 = typeof resultado === 'string' ? resultado.split(',')[1] : '';
      base64 ? resolve(base64) : reject(new Error('No se pudo convertir el archivo'));
    };

    lector.onerror = () => reject(new Error('Error leyendo archivo'));
    lector.onabort = () => reject(new Error('Lectura cancelada'));

    lector.readAsDataURL(archivo);
  });
}

function generar_codigo_local(destinatario) {
  const fecha = new Date();
  const anio = fecha.getFullYear().toString().slice(-2);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  const sigla = obtener_sigla_destinatario(destinatario) || 'GEN';
  const aleatorio = Math.random().toString(36).substring(2, 8).toUpperCase();

  return `${sigla}${anio}${mes}${dia}-${aleatorio}`;
}

function obtener_sigla_destinatario(destinatario) {
  const oficina = estado.oficinas.find((o) => o.oficina === destinatario);
  return oficina?.sigla?.trim() || 'GEN';
}

function formatear_fecha_local(fecha) {
  return fecha.toLocaleString('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function animar_carga_falsa() {
  actualizar_progreso(0);
  $('estado_carga').textContent = 'Preparando datos y archivo...';
  while (estado.progreso_carga < 82) {
    await esperar(70);
    estado.progreso_carga = Math.min(82, estado.progreso_carga + Math.floor(Math.random() * 10) + 5);
    actualizar_progreso(estado.progreso_carga);
  }
}

function limpiar_formulario() {
  $('formulario').reset();
  estado.archivo_pdf = null;
  estado.nombre_archivo = 'No se ha seleccionado ningún archivo';
  $('nombre_archivo').textContent = estado.nombre_archivo;
  $('pdf').value = '';
  actualizar_asunto_largo();
  reiniciar_verificacion_correo();
}

async function cargar_imagen_base64(url) {
  const res = await fetch(url);
  const blob = await res.blob();

  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onloadend = () =>
      typeof lector.result === 'string' ? resolve(lector.result) : reject(new Error('Imagen inválida'));
    lector.onerror = () => reject(new Error('No se pudo leer imagen'));
    lector.readAsDataURL(blob);
  });
}

async function descargar_constancia_pdf() {
  if (!estado.codigo_generado || !estado.fecha_generada) return;

  const { jsPDF } = window.jspdf;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const ancho_pagina = doc.internal.pageSize.getWidth();
  const alto_pagina = doc.internal.pageSize.getHeight();

  try {
    const logo_base64 = await cargar_imagen_base64('/img/logo_pdf.png');

    doc.addImage(logo_base64, 'PNG', 20, 12, 55, 14);
    doc.setDrawColor(120, 140, 170);
    doc.setLineWidth(0.4);
    doc.line(20, 30, ancho_pagina - 20, 30);

    const gstate = doc.GState({ opacity: 0.1 });
    const gstate_normal = doc.GState({ opacity: 1 });

    doc.setGState(gstate);
    doc.addImage(logo_base64, 'PNG', 45, 95, 120, 30);
    doc.setGState(gstate_normal);
  } catch (error) {
    console.error('Error cargando logo del PDF:', error);
  }

  doc.setTextColor(44, 76, 122);
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text('¡Resolviendo conflictos para una cultura de paz!', ancho_pagina / 2, alto_pagina - 20, {
    align: 'center'
  });

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    'Jr. 28 de julio Nro. 736 - 2do. Piso (Alameda Valdelirios) - Huamanga – Ayacucho / Telf. 963 810 265',
    ancho_pagina / 2,
    alto_pagina - 14,
    { align: 'center' }
  );

  doc.text('informes@cecard.org / www.cecard.org', ancho_pagina / 2, alto_pagina - 8, {
    align: 'center'
  });

  doc.setDrawColor(120, 140, 170);
  doc.setLineWidth(0.4);
  doc.line(35, alto_pagina - 24, ancho_pagina - 35, alto_pagina - 24);

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Constancia de envío', ancho_pagina / 2, 48, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  let y = 62;
  const salto = 10;

  doc.text(`Código: ${estado.codigo_generado}`, 20, y); y += salto;
  doc.text(`Fecha: ${estado.fecha_generada}`, 20, y); y += salto;
  doc.text(`Solicitante: ${estado.nombre_constancia || ''}`, 20, y); y += salto;
  doc.text(`Documento: ${estado.tipo_doc_constancia || ''} - ${estado.num_doc_constancia || ''}`, 20, y); y += salto;
  doc.text(`Correo: ${estado.email_constancia || ''}`, 20, y); y += salto;
  doc.text(`Teléfono: ${estado.telefono_constancia || '-'}`, 20, y); y += salto;
  doc.text(`Destinatario: ${estado.destinatario_constancia || ''}`, 20, y); y += salto;

  const asunto_lineas = doc.splitTextToSize(`Asunto: ${estado.asunto_constancia || ''}`, 170);
  doc.text(asunto_lineas, 20, y);
  y += asunto_lineas.length * 7 + 8;

  doc.text('Conserve este documento como cargo de envío y seguimiento.', 20, y);

  doc.save(`constancia_${estado.codigo_generado}.pdf`);
}

async function enviar_formulario(evento) {
  evento.preventDefault();

  if (estado.enviando || estado.solicitud_enviada) return;

  const datos = obtener_valores();

  if (!validar_formulario(datos)) return;

  estado.enviando = true;
  actualizar_boton();
  ocultar_error();
  mostrar_modal_carga(true);
  mostrar_modal_exito(false);
  actualizar_progreso(0);

  try {
    const codigo = estado.codigo_generado || generar_codigo_local(datos.destinatario);
    const fecha = formatear_fecha_local(new Date());

    estado.codigo_generado = codigo;
    estado.fecha_generada = fecha;

    await animar_carga_falsa();

    const form_data = new FormData();
    form_data.append('action', 'submitMesa');
    form_data.append('codigo', codigo);
    form_data.append('nombre', datos.nombre.trim());
    form_data.append('tipo_doc', datos.tipo_doc);
    form_data.append('num_doc', datos.num_doc.trim());
    form_data.append('email', datos.email.trim());
    form_data.append('telefono', datos.telefono.trim());
    form_data.append('destinatario', datos.destinatario);
    form_data.append('asunto', datos.asunto.trim());
    form_data.append('selloCorreo', estado.sello_correo);
    form_data.append('link_pdf', datos.link_pdf.trim());

    if (estado.archivo_pdf) {
      const pdf_base64 = await archivo_base64(estado.archivo_pdf);
      form_data.append('pdf_base64', pdf_base64);
      form_data.append('pdf_filename', estado.archivo_pdf.name);
    }

    actualizar_progreso(88);
    $('estado_carga').textContent = 'Esperando confirmación del servidor...';
    const resultado = await enviarSolicitudBackend(form_data);
    actualizar_progreso(100);
    $('estado_carga').textContent = 'Solicitud confirmada.';
    await esperar(250);
    estado.codigo_generado = resultado.codigo || codigo;
    estado.fecha_generada = resultado.fecha || fecha;

    estado.nombre_constancia = datos.nombre;
    estado.tipo_doc_constancia = datos.tipo_doc;
    estado.num_doc_constancia = datos.num_doc;
    estado.email_constancia = datos.email;
    estado.telefono_constancia = datos.telefono;
    estado.destinatario_constancia = datos.destinatario;
    estado.asunto_constancia = datos.asunto;

    estado.solicitud_enviada = true;
    estado.enviando = false;
    actualizar_boton();

    $('codigo_generado').textContent = estado.codigo_generado;

    mostrar_modal_carga(false);
    mostrar_modal_exito(true);

    limpiar_formulario();
  } catch (error) {
    if (error?.code === 'BACKEND') estado.codigo_generado = '';
    estado.enviando = false;
    actualizar_boton();
    mostrar_modal_carga(false);
    mostrar_modal_exito(false);
    mostrar_error(error?.message || 'No se pudo preparar el envío. Intente nuevamente.');
  }
}

function nueva_solicitud() {
  estado.solicitud_enviada = false;
  estado.codigo_generado = '';
  estado.fecha_generada = '';
  estado.progreso_carga = 0;

  estado.nombre_constancia = '';
  estado.tipo_doc_constancia = '';
  estado.num_doc_constancia = '';
  estado.email_constancia = '';
  estado.telefono_constancia = '';
  estado.destinatario_constancia = '';
  estado.asunto_constancia = '';

  limpiar_formulario();
  actualizar_boton();
  ocultar_error();
  mostrar_modal_carga(false);
  mostrar_modal_exito(false);
}

function iniciar() {
  $('formulario').addEventListener('submit', enviar_formulario);
  $('pdf').addEventListener('change', seleccionar_pdf);
  $('asunto').addEventListener('input', actualizar_asunto_largo);
  $('cerrar_modal').addEventListener('click', () => mostrar_modal_exito(false));
  $('nueva_solicitud').addEventListener('click', nueva_solicitud);
  $('descargar_constancia').addEventListener('click', descargar_constancia_pdf);
  $('enviar_codigo_correo').addEventListener('click', enviar_codigo_correo);
  $('verificar_codigo_correo').addEventListener('click', verificar_codigo_correo);
  $('email').addEventListener('input', () => {
    if (estado.email_verificado && estado.email_verificado !== $('email').value.trim().toLowerCase()) reiniciar_verificacion_correo();
  });

  actualizar_asunto_largo();
  actualizar_boton();
  cargar_oficinas();
  cargar_estado_verificacion();
}

document.addEventListener('DOMContentLoaded', iniciar);
