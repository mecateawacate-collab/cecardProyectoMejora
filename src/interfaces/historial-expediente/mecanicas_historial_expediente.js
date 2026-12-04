const DESTINATARIO_TRIBUNAL_ARB = 'Tribunal Arbitral Colegiado y/o Único';
const DESTINATARIO_TRIBUNAL_JPRD = 'Tribunal Colegiado y/o Adjudicador Único';
const $ = id => document.getElementById(id);
let expediente = null, registros = [], notificaciones = [], decisiones = [], ordenesSecretaria = [], audiencias = [], permitirMarcarNotificacionesLeidas = false, seccionActiva = 'demandante';

function escapeHtml(v) { return String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c])); }
function tipoExpediente() { return String(expediente?.tipo || '').trim().toUpperCase(); }
function esJprd() { return tipoExpediente().startsWith('JPRD'); }
function etiquetaTribunal() { return tipoExpediente().startsWith('ARB') ? DESTINATARIO_TRIBUNAL_ARB : (tipoExpediente().startsWith('JPRD') ? DESTINATARIO_TRIBUNAL_JPRD : 'Tribunal'); }
function mostrarError(m) { $('mensajeHistorial').textContent=m||''; $('mensajeHistorial').classList.toggle('hidden',!m); }
function esLink(v) { try { const u=new URL(String(v||'').trim()); return /^https?:$/.test(u.protocol); } catch { return false; } }

function datosParte(parte) {
  const esPrimeraParte = parte === 'demandante';
  const etiqueta = esJprd()
    ? (esPrimeraParte ? 'Entidad' : 'Contratista')
    : (esPrimeraParte ? 'Demandante' : 'Demandado');
  const nombre = esJprd()
    ? (esPrimeraParte ? (expediente?.entidad || expediente?.demandante) : (expediente?.contratista || expediente?.demandado))
    : (esPrimeraParte ? expediente?.demandante : expediente?.demandado);
  const tituloDocumentos = etiqueta === 'Entidad'
    ? 'Documentos de la entidad'
    : `Documentos del ${etiqueta.toLowerCase()}`;
  return { etiqueta, nombre: nombre || 'No registrado', tituloDocumentos };
}

function tituloDecisiones() { return esJprd() ? 'Decisiones de la Junta' : 'Decisiones del tribunal'; }
function tituloNotificaciones() { return esJprd() ? 'Notificaciones del expediente' : 'Notificaciones de Secretaría Arbitral'; }
function tituloOrdenes() { return esJprd() ? 'Órdenes de Secretaría Técnica' : 'Órdenes de Secretaría General'; }
function tituloAudiencias() { return esJprd() ? 'Visita a Obra Modalidad-Virtual' : 'Audiencias'; }
function subMensajeAudiencias() { return esJprd() ? 'Enlaces a videos' : 'Enlaces a reuniones'; }

function cargarExpedienteSesion() {
  const data=sessionStorage.getItem('expedienteActual');
  if(!data){location.href='/seguimiento.html';return false;}
  try{expediente=JSON.parse(data);return true;}catch{sessionStorage.removeItem('expedienteActual');location.href='/seguimiento.html';return false;}
}

function renderExpediente() {
  const primeraParte = datosParte('demandante');
  const segundaParte = datosParte('demandado');
  $('historialContenido').classList.remove('hidden');
  $('infoExpediente').innerHTML=`
    <div class="info-dato"><span class="info-etiqueta">Nro. expediente</span><strong class="info-valor">${escapeHtml(expediente.expediente)}</strong></div>
    <div class="info-dato"><span class="info-etiqueta">Año</span><strong class="info-valor">${escapeHtml(expediente.anio)}</strong></div>
    <div class="info-dato"><span class="info-etiqueta">Tipo</span><strong class="info-valor">${escapeHtml(expediente.tipo)}</strong></div>
    <div class="info-dato"><span class="info-etiqueta">Estado</span><span class="estado-expediente"><span aria-hidden="true"></span>En trámite</span></div>
    <div class="info-dato info-dato-amplio"><span class="info-etiqueta">${escapeHtml(etiquetaTribunal())}</span><strong class="info-valor">${escapeHtml(expediente.tribunal||'No registrado')}</strong></div>
    <div class="info-dato"><span class="info-etiqueta">${escapeHtml(primeraParte.etiqueta)}</span><strong class="info-valor">${escapeHtml(primeraParte.nombre)}</strong></div>
    <div class="info-dato"><span class="info-etiqueta">${escapeHtml(segundaParte.etiqueta)}</span><strong class="info-valor">${escapeHtml(segundaParte.nombre)}</strong></div>`;
  $('botonesHistorial').innerHTML=`
    <button type="button" data-seccion="demandante" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-file-lines" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(primeraParte.tituloDocumentos)}</span><small>${escapeHtml(primeraParte.nombre)}</small></span></button>
    <button type="button" data-seccion="demandado" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-file-lines" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(segundaParte.tituloDocumentos)}</span><small>${escapeHtml(segundaParte.nombre)}</small></span></button>
    <button type="button" data-seccion="decisiones" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-scale-balanced" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(tituloDecisiones())}</span><small>Resoluciones y pronunciamientos</small></span></button>
    <button type="button" data-seccion="ordenes" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-file-signature" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(tituloOrdenes())}</span><small>Documentos emitidos</small></span></button>
    <button type="button" data-seccion="audiencias" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-video" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(tituloAudiencias())}</span><small>${escapeHtml(subMensajeAudiencias())}</small></span></button>
    <button type="button" data-seccion="notificaciones" aria-pressed="false"><span class="historial-menu-icon"><i class="fas fa-bell" aria-hidden="true"></i></span><span class="historial-menu-copy"><span>${escapeHtml(tituloNotificaciones())}</span><small>Comunicaciones del expediente</small></span></button>`;
  document.querySelectorAll('#botonesHistorial button').forEach(b=>b.onclick=()=>{seccionActiva=b.dataset.seccion;renderHistorial();});
}

function linksRegistro(r) {
  const links=[];
  if(esLink(r.pdf))links.push(filaArchivo(r.pdf,'Documento principal','Archivo PDF'));
  String(r.anexo||'').split(/\s*\|\s*/).filter(esLink).forEach((u,i)=>links.push(filaArchivo(u,`Anexo ${i+1}`,'Archivo adjunto')));
  return links.join('')||'<div class="archivo-vacio"><i class="fas fa-circle-info" aria-hidden="true"></i> Sin archivos visibles.</div>';
}

function filaArchivo(url,nombre,tipoArchivo) {
  const tipo=String(tipoArchivo||'').toLowerCase();
  const icono=tipo.includes('pdf')?'fa-file-pdf':(tipo.includes('word')?'fa-file-word':'fa-paperclip');
  return `<div class="archivo-fila"><div class="archivo-info"><span class="archivo-icono"><i class="fas ${icono}" aria-hidden="true"></i></span><span><strong>${escapeHtml(nombre)}</strong><small>${escapeHtml(tipoArchivo||'Documento')}</small></span></div><a class="archivo-accion" href="${escapeHtml(url)}" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i> Ver archivo</a></div>`;
}

function renderRegistro(r) {
  const estado=normalizarComparacion(r.estado);
  const esProcesado=estado==='procesado';
  const enRevision=estado==='revisando';
  const metadatos=[r.fechaEnvio||'Fecha no registrada',r.codigo].filter(Boolean).join(' · ');
  const badgeEstado=enRevision?`<span class="estado-registro estado-en-revision"><i class="fas fa-clock" aria-hidden="true"></i> Revisando</span>`:`<span class="estado-registro">${escapeHtml(r.estado||'Procesado')}</span>`;
  const seccionArchivos=esProcesado?`<div class="historial-links">${linksRegistro(r)}</div>`:enRevision?`<div class="historial-links"><div class="archivo-en-revision"><i class="fas fa-hourglass-half" aria-hidden="true"></i> Documento recibido y siendo revisado. Los archivos estarán disponibles una vez aprobado.</div></div>`:'';
  return `<article class="historial-item">${esProcesado?'':'<div class="historial-item-revision-banner"></div>'}<div class="historial-item-head"><span class="historial-item-icon"><i class="fas fa-file-lines" aria-hidden="true"></i></span><div class="historial-item-copy"><strong>${escapeHtml(r.materia||'Documento')}</strong><small>${escapeHtml(metadatos)}</small></div>${badgeEstado}</div><p class="historial-descripcion">${escapeHtml(r.sumilla||'Sin sumilla')}</p>${seccionArchivos}</article>`;
}

function normalizarComparacion(valor) {
  return String(valor||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}

function encabezadoSeccion(titulo,cantidad,singular,plural) {
  const etiquetaCantidad=`${cantidad} ${cantidad===1?singular:plural}`;
  return `<div class="historial-encabezado"><h2>${escapeHtml(titulo)}</h2><span>${escapeHtml(etiquetaCantidad)}</span></div>`;
}

function renderDocumentos(parte) {
  const datos=datosParte(parte);
  const esPrimeraParte=parte==='demandante';
  const nombresValidos=[datos.nombre,datos.etiqueta,esPrimeraParte?expediente?.demandante:expediente?.demandado,esPrimeraParte?expediente?.entidad:expediente?.contratista].map(normalizarComparacion).filter(Boolean);
  const lista=registros.filter(r=>{const e=normalizarComparacion(r.estado);return(e==='procesado'||e==='revisando')&&nombresValidos.includes(normalizarComparacion(r.emisor||r.parte||''));});
  const titulo=`${datos.tituloDocumentos}: ${datos.nombre}`;
  return `${encabezadoSeccion(titulo,lista.length,'documento','documentos')}<div class="historial-lista">${lista.length?lista.map(renderRegistro).join(''):'<p class="historial-vacio">No hay documentos procesados enviados por esta parte.</p>'}</div>`;
}

function linksAdjuntos(items) {
  const filas=(items||[]).filter(a=>esLink(a.url)).map(a=>filaArchivo(a.url,a.nombre||'Documento',a.tipoArchivo||'Archivo adjunto'));
  return filas.join('')||'<div class="archivo-vacio"><i class="fas fa-circle-info" aria-hidden="true"></i> Sin archivos visibles.</div>';
}

function renderDecisiones() {
  const responsable=esJprd()?'Junta':(decisiones[0]?.arbitro||'Tribunal');
  const items=decisiones.map(d=>{
    const metadatos=[d.fecha,d.adjudicador||d.arbitro||responsable].filter(Boolean).join(' · ');
    return `<article class="historial-item decision-item"><div class="historial-item-head"><span class="historial-item-icon"><i class="fas fa-scale-balanced" aria-hidden="true"></i></span><div class="historial-item-copy"><strong>${escapeHtml(d.asunto||tituloDecisiones())}</strong><small>${escapeHtml(metadatos)}</small></div><span class="estado-registro">${escapeHtml(d.estado||'Publicada')}</span></div><p class="historial-descripcion">${escapeHtml(d.mensaje||'Sin descripción adicional.')}</p><div class="historial-links">${linksAdjuntos(d.archivos)}</div></article>`;
  }).join('');
  return `${encabezadoSeccion(tituloDecisiones(),decisiones.length,'decisión','decisiones')}<div class="historial-lista">${items||'<p class="historial-vacio">Todavía no se publicaron decisiones.</p>'}</div>`;
}

function linksOrdenSecretaria(orden) {
  const filas=[];
  const cadenaDocs = String(orden.documento || orden.pdf || orden.url || orden.archivoPDF || '').trim();
  const urls = cadenaDocs ? cadenaDocs.split(/\s*\|\s*/).filter(esLink) : [];
  urls.forEach((u, i) => {
    const nombreDoc = urls.length > 1
      ? `${orden.nombreDocumento || orden.titulo || 'Orden de Secretaría'} · Doc ${i + 1}`
      : (orden.nombreDocumento || orden.titulo || 'Documento de la Orden');
    filas.push(filaArchivo(u, nombreDoc, 'Archivo PDF'));
  });
  (Array.isArray(orden.archivos)?orden.archivos:[]).filter(a=>esLink(a.url)).forEach(a=>filas.push(filaArchivo(a.url,a.nombre||'Documento adjunto',a.tipoArchivo||'Archivo adjunto')));
  return filas.join('')||'<div class="archivo-vacio"><i class="fas fa-circle-info" aria-hidden="true"></i> Sin documentos visibles.</div>';
}

function renderOrdenesSecretaria() {
  const items=ordenesSecretaria.map(orden=>{
    const metadatos=[orden.fecha,orden.codigo].filter(Boolean).join(' · ');
    const descripcion=orden.descripcion||orden.mensaje||orden.sumilla;
    return `<article class="historial-item orden-secretaria-item"><div class="historial-item-head"><span class="historial-item-icon"><i class="fas fa-file-signature" aria-hidden="true"></i></span><div class="historial-item-copy"><strong>${escapeHtml(orden.titulo||orden.asunto||tituloOrdenes())}</strong><small>${escapeHtml(metadatos||'Fecha no registrada')}</small></div><span class="estado-registro">${escapeHtml(orden.estado||'Publicada')}</span></div>${descripcion?`<p class="historial-descripcion">${escapeHtml(descripcion)}</p>`:''}<div class="historial-links">${linksOrdenSecretaria(orden)}</div></article>`;
  }).join('');
  return `${encabezadoSeccion(tituloOrdenes(),ordenesSecretaria.length,'documento','documentos')}<div class="historial-lista">${items||`<p class="historial-vacio">Todavía no hay órdenes de ${esJprd() ? 'Secretaría Técnica' : 'Secretaría General'} disponibles.</p>`}</div>`;
}

function filaAudiencia(url,nombre) {
  if(!esLink(url))return `<div class="archivo-vacio"><i class="fas fa-circle-info" aria-hidden="true"></i> ${esJprd() ? 'El enlace del video todavía no está disponible.' : 'El enlace de la reunión todavía no está disponible.'}</div>`;
  const subTexto = esJprd() ? 'Enlace a video' : 'Enlace de reunión';
  const accionTexto = esJprd() ? 'Ver video' : 'Ingresar';
  return `<div class="archivo-fila audiencia-enlace"><div class="archivo-info"><span class="archivo-icono"><i class="fas fa-video" aria-hidden="true"></i></span><span><strong>${escapeHtml(nombre||(esJprd()?'Video de la visita':'Sala virtual'))}</strong><small>${subTexto}</small></span></div><a class="archivo-accion" href="${escapeHtml(url)}" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i> ${accionTexto}</a></div>`;
}

function renderAudiencias() {
  const items=audiencias.map(audiencia=>{
    const metadatos=[audiencia.fecha,audiencia.hora,audiencia.modalidad||audiencia.plataforma].filter(Boolean).join(' · ');
    const descripcion=audiencia.descripcion||audiencia.mensaje;
    const enlace=audiencia.enlace||audiencia.enlaceReunion||audiencia.url||audiencia.link;
    const itemTitulo = audiencia.titulo||audiencia.asunto||(esJprd()?'Visita a Obra':'Audiencia');
    const enlaceTexto = audiencia.nombreEnlace||audiencia.sala||(esJprd()?'Ver video':'Ingresar a la audiencia');
    return `<article class="historial-item audiencia-item"><div class="historial-item-head"><span class="historial-item-icon"><i class="fas fa-video" aria-hidden="true"></i></span><div class="historial-item-copy"><strong>${escapeHtml(itemTitulo)}</strong><small>${escapeHtml(metadatos||'Fecha y hora por confirmar')}</small></div><span class="estado-registro">${escapeHtml(audiencia.estado||'Programada')}</span></div>${descripcion?`<p class="historial-descripcion">${escapeHtml(descripcion)}</p>`:''}<div class="historial-links">${filaAudiencia(enlace,enlaceTexto)}</div></article>`;
  }).join('');
  const tituloSecc = tituloAudiencias();
  const vacioMsg = esJprd() ? 'Todavía no hay enlaces a videos disponibles.' : 'Todavía no hay enlaces de audiencias disponibles.';
  const singular = esJprd() ? 'visita' : 'audiencia';
  const plural = esJprd() ? 'visitas' : 'audiencias';
  return `${encabezadoSeccion(tituloSecc,audiencias.length,singular,plural)}<div class="historial-lista">${items||`<p class="historial-vacio">${vacioMsg}</p>`}</div>`;
}

function renderNotificaciones() {
  const items=notificaciones.map(n=>{
    const leida=String(n.estado||'').toLowerCase()==='leida';
    const control=permitirMarcarNotificacionesLeidas?(leida?'<span class="lectura-ok"><i class="fas fa-check" aria-hidden="true"></i> Leída</span>':`<button type="button" class="leer-notificacion" data-id="${escapeHtml(n.idNotificacion)}">Marcar como leída</button>`):`<span class="estado-registro">${escapeHtml(n.estado||'Notificada')}</span>`;
    const metadatos=[n.fecha,n.destinatario?`Dirigida a: ${n.destinatario}`:''].filter(Boolean).join(' · ');
    return `<article class="historial-item notificacion-item"><div class="historial-item-head"><span class="historial-item-icon"><i class="fas fa-bell" aria-hidden="true"></i></span><div class="historial-item-copy"><strong>${escapeHtml(n.asunto||'Notificación')}</strong><small>${escapeHtml(metadatos)}</small></div>${control}</div><p class="historial-descripcion">${escapeHtml(n.mensaje||'Sin mensaje adicional.')}</p><div class="historial-links">${linksAdjuntos(n.archivos)}</div></article>`;
  }).join('');
  return `${encabezadoSeccion(tituloNotificaciones(),notificaciones.length,'notificación','notificaciones')}<div class="historial-lista">${items||'<p class="historial-vacio">Todavía no hay notificaciones.</p>'}</div>`;
}

function renderHistorial() {
  document.querySelectorAll('#botonesHistorial button').forEach(b=>{const activo=b.dataset.seccion===seccionActiva;b.classList.toggle('activo',activo);b.setAttribute('aria-pressed',String(activo));});
  const renderizadores={
    demandante:()=>renderDocumentos('demandante'),
    demandado:()=>renderDocumentos('demandado'),
    decisiones:renderDecisiones,
    ordenes:renderOrdenesSecretaria,
    audiencias:renderAudiencias,
    notificaciones:renderNotificaciones
  };
  $('historial').innerHTML=(renderizadores[seccionActiva]||renderizadores.demandante)();
  document.querySelectorAll('.leer-notificacion').forEach(b=>b.onclick=async()=>{try{await marcarNotificacionLeidaBackend(expediente,b.dataset.id);const n=notificaciones.find(x=>x.idNotificacion===b.dataset.id);if(n)n.estado='Leida';renderHistorial();}catch(e){mostrarError(e.message);}});
}

async function cargarRegistros() {
  mostrarError(''); $('historial').innerHTML='<p class="historial-vacio">Cargando seguimiento...</p>';
  try {
    const res=await cargarHistorialCompletoBackend(expediente);
    registros=(Array.isArray(res?.data?.registros)?res.data.registros:[]).filter(r=>{const e=normalizarComparacion(r.estado);return e==='procesado'||e==='revisando';});
    notificaciones=Array.isArray(res?.data?.notificaciones)?res.data.notificaciones:[];
    decisiones=Array.isArray(res?.data?.decisiones)?res.data.decisiones:[];
    ordenesSecretaria=Array.isArray(res?.data?.ordenesSecretaria)?res.data.ordenesSecretaria:[];
    audiencias=Array.isArray(res?.data?.audiencias)?res.data.audiencias:[];
    permitirMarcarNotificacionesLeidas=res?.data?.permitirMarcarLeida===true;
  }
  catch(e){registros=[];notificaciones=[];decisiones=[];ordenesSecretaria=[];audiencias=[];mostrarError(e.message||'No se pudo cargar el seguimiento.');}
  renderHistorial();
}

document.addEventListener('DOMContentLoaded',()=>{if(!cargarExpedienteSesion())return;renderExpediente();$('btnCerrarSesion').onclick=()=>{sessionStorage.removeItem('expedienteActual');location.href='/seguimiento.html';};cargarRegistros();});
