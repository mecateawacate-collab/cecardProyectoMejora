const sesionContactos = proteger();
let mensajesContacto = [];

function renderContactos() {
  const q = ($('#buscarContacto').value || '').trim().toLowerCase();
  const datos = mensajesContacto.filter(item => !q || [item.fecha, item.nombre, item.email, item.telefono, item.mensaje].join(' ').toLowerCase().includes(q));
  $('#contadorContactos').textContent = `${datos.length} mensajes visibles`;
  $('#tablaContactos').innerHTML = tableWrap(
    ['Fecha', 'Nombre', 'Contacto', 'Mensaje', 'Acciones'],
    datos.map(item => `<tr><td class="px-4 py-3 contacto-fecha">${safe(item.fecha)}</td><td class="px-4 py-3 font-bold">${safe(item.nombre)}</td><td class="px-4 py-3"><a href="mailto:${safe(item.email)}">${safe(item.email)}</a>${item.telefono ? `<br><a href="tel:${safe(item.telefono)}">${safe(item.telefono)}</a>` : ''}</td><td class="px-4 py-3 contacto-mensaje">${safe(item.mensaje)}</td><td class="px-4 py-3"><button class="btn btn-red eliminar-contacto" data-id="${safe(item.idContacto)}">Eliminar</button></td></tr>`).join('')
  );
  $$('.eliminar-contacto').forEach(b=>b.onclick=async()=>{const item=mensajesContacto.find(x=>String(x.idContacto)===b.dataset.id);if(!item||!confirm(`¿Eliminar el mensaje de ${item.nombre}? Esta accion no se puede deshacer.`))return;b.disabled=true;try{const r=await eliminarContactoBackend(item.idContacto);if(r.success===false)throw new Error(r.message);mensajesContacto=mensajesContacto.filter(x=>x.idContacto!==item.idContacto);renderContactos();msg(r.message||'Mensaje eliminado.');}catch(e){b.disabled=false;msg(e.message,'error');}});
}

async function cargarContactos() {
  msg('Cargando mensajes...');
  try {
    const res = await cargarContactosBackend();
    if (res.success === false) throw new Error(res.message || 'No se pudieron cargar los mensajes.');
    mensajesContacto = Array.isArray(res.data) ? res.data : [];
    msg('');
    renderContactos();
  } catch (e) {
    msg(e.message || 'No se pudieron cargar los mensajes.', 'error');
  }
}

if (sesionContactos) {
  layout('Mensajes recibidos - CECARD', `<section class="min-h-screen px-4 py-8"><div class="mx-auto max-w-7xl">${topBar('Mensajes recibidos', 'Consultas enviadas desde el formulario Contáctanos')}
    <div class="card mb-5 grid-form"><input id="buscarContacto" class="campo" placeholder="Buscar nombre, correo, teléfono o mensaje"><button id="actualizarContactos" class="btn btn-pink">Actualizar</button></div>
    <p id="contadorContactos" class="mb-3 text-sm font-bold text-gray-500"></p><div id="tablaContactos"></div>
  </div></section>`);
  bindSalir();
  $('#buscarContacto').oninput = renderContactos;
  $('#actualizarContactos').onclick = cargarContactos;
  cargarContactos();
}
