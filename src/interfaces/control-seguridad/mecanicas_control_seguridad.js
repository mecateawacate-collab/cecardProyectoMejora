const sesionSeguridad = proteger(true);
let eventosSeguridad = [];
let opcionesSeguridad = [];

const etiquetasSeguridad = {
  enviarCorreosInformativos: {
    titulo: '¿Permitir que el sistema mande correos informativos a informes@cecard.org luego de que los usuarios completen formularios?',
    detalle: 'Envía un aviso interno al completar Presentación de solicitudes o Mesa de partes. Si el correo falla, el registro del usuario no se pierde.',
    icono: 'fa-envelope-open-text'
  },
  verificarCorreoSolicitantes: {
    titulo: 'Verificar correo electrónico para solicitantes',
    detalle: 'Exige un código de seis dígitos con un minuto de duración antes de aceptar una solicitud.',
    icono: 'fa-envelope-circle-check'
  },
  confirmarCorreoSolicitud: {
    titulo: 'Confirmación por correo',
    detalle: 'Envía al solicitante un correo con su código después de registrar correctamente la solicitud.',
    icono: 'fa-paper-plane'
  },
  antiSpamContactanos: {
    titulo: 'Antispam de Contáctanos',
    detalle: 'Bloquea durante un minuto los envíos repetidos del mismo correo y teléfono.',
    icono: 'fa-shield-virus'
  },
  permitirMarcarNotificacionesLeidas: {
    titulo: 'Lectura manual de notificaciones',
    detalle: 'Permite que cada parte use el botón “Marcar como leída” en el seguimiento. Desactivado, el botón no aparece.',
    icono: 'fa-envelope-circle-check'
  }
};

function renderConfiguracionSeguridad() {
  const contenedor = $('#opcionesSeguridad');
  if (!contenedor) return;
  contenedor.innerHTML = opcionesSeguridad.map(opcion => {
    const meta = etiquetasSeguridad[opcion.clave] || {titulo: opcion.clave, detalle: opcion.descripcion, icono: 'fa-gear'};
    const activo = opcion.valor === true;
    return `<article class="seguridad-opcion ${activo ? 'activa' : ''}">
      <div class="seguridad-icono"><i class="fas ${meta.icono}"></i></div>
      <div class="seguridad-copy">
        <div class="seguridad-titulo"><h3>${safe(meta.titulo)}</h3><span>${activo ? 'Activado' : 'Desactivado'}</span></div>
        <p>${safe(meta.detalle)}</p>
        <small>Último cambio: ${safe(opcion.fechaEdicion || 'Configuración inicial')} ${opcion.actualizadoPor ? `· ${safe(opcion.actualizadoPor)}` : ''}</small>
      </div>
      <button type="button" class="seguridad-switch" role="switch" aria-checked="${activo}" data-clave="${safe(opcion.clave)}" title="${activo ? 'Desactivar' : 'Activar'} ${safe(meta.titulo)}"><span></span></button>
    </article>`;
  }).join('') || '<div class="card">No se encontraron opciones de seguridad.</div>';

  $$('.seguridad-switch').forEach(boton => {
    boton.onclick = async () => {
      const opcion = opcionesSeguridad.find(x => x.clave === boton.dataset.clave);
      if (!opcion || boton.disabled) return;
      boton.disabled = true;
      msg('Guardando configuración...');
      try {
        const res = await actualizarConfiguracionSeguridadBackend(opcion.clave, !opcion.valor);
        if (res.success === false) throw new Error(res.message || 'No se pudo actualizar.');
        opcion.valor = !opcion.valor;
        opcion.fechaEdicion = 'Ahora';
        opcion.actualizadoPor = sesionSeguridad.nombre;
        msg(res.message || 'Configuración actualizada.');
        renderConfiguracionSeguridad();
        await cargarHistorialSeguridad(false);
      } catch (e) {
        msg(e.message || 'No se pudo actualizar la configuración.', 'error');
        boton.disabled = false;
      }
    };
  });
}

function renderSeguridad() {
  const q = ($('#buscarHistorial').value || '').toLowerCase();
  const data = eventosSeguridad.filter(x => !q || [x.responsable, x.interfaz, x.funcion, x.accion, x.entidad, x.detalle, x.resultado].join(' ').toLowerCase().includes(q));
  $('#contadorHistorial').textContent = `${data.length} eventos visibles`;
  $('#tablaHistorial').innerHTML = tableWrap(
    ['Fecha', 'Responsable', 'Interfaz / función', 'Acción', 'Entidad', 'Detalle', 'Resultado'],
    data.map(x => `<tr><td class="px-4 py-3">${safe(x.fechaHora)}</td><td class="px-4 py-3 font-bold">${safe(x.responsable || 'Público')}</td><td class="px-4 py-3">${safe(x.interfaz)}<br><small>${safe(x.funcion)}</small></td><td class="px-4 py-3">${safe(x.accion)}</td><td class="px-4 py-3">${safe(x.entidad)}<br><small>${safe(x.entidadId)}</small></td><td class="px-4 py-3 max-w-sm">${safe(x.detalle)}</td><td class="px-4 py-3"><span class="badge">${safe(x.resultado)}</span></td></tr>`).join('')
  );
}

async function cargarConfiguracionSeguridad() {
  const r = await cargarConfiguracionSeguridadBackend();
  opcionesSeguridad = Array.isArray(r.data) ? r.data : [];
  renderConfiguracionSeguridad();
}

async function cargarHistorialSeguridad(mostrarMensaje = true) {
  if (mostrarMensaje) msg('Cargando auditoría...');
  const r = await cargarHistorialSeguridadBackend(500);
  eventosSeguridad = Array.isArray(r.data) ? r.data : [];
  if (mostrarMensaje) msg('');
  renderSeguridad();
}

async function cargarPanelSeguridad() {
  msg('Cargando configuración y auditoría...');
  const resultados = await Promise.allSettled([cargarConfiguracionSeguridad(), cargarHistorialSeguridad(false)]);
  const fallos = resultados.filter(x => x.status === 'rejected');
  if (fallos.length) msg(fallos.map(x => x.reason?.message || 'No se pudo cargar una sección.').join(' '), 'error');
  else msg('');
}

if (sesionSeguridad) {
  layout('Seguridad - CECARD', `<section class="min-h-screen px-4 py-8"><div class="mx-auto max-w-7xl">${topBar('Seguridad y funcionamiento', 'Configura servicios opcionales y consulta la auditoría del sistema')}
    <section class="mb-10"><div class="seguridad-encabezado"><div><p>Interruptores del sistema</p><h2>Funciones configurables</h2></div><span>Solo administradores</span></div><div id="opcionesSeguridad" class="seguridad-opciones"><div class="card">Cargando opciones...</div></div></section>
    <section><div class="seguridad-encabezado"><div><p>Auditoría</p><h2>Historial de acciones</h2></div></div><div class="card mb-5 grid-form"><input id="buscarHistorial" class="campo" placeholder="Buscar usuario, interfaz, acción o detalle"><button id="actualizarHistorial" class="btn btn-pink">Actualizar historial</button></div><p id="contadorHistorial" class="mb-3 text-sm font-bold text-gray-500"></p><div id="tablaHistorial"></div></section>
  </div></section>`);
  bindSalir();
  $('#buscarHistorial').oninput = renderSeguridad;
  $('#actualizarHistorial').onclick = () => cargarHistorialSeguridad(true).catch(e => msg(e.message, 'error'));
  cargarPanelSeguridad();
}
