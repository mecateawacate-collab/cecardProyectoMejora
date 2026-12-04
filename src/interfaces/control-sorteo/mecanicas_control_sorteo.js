const CORREO_EMPRESA_SORTEO = 'informes@cecard.org';
const sesSorteo = proteger();
let arbitros = [];
let sorteos = [];
let arbitrosSeleccionados = new Set();

function activo(a) {
  return String(a.Activo || 'SI').toUpperCase() !== 'NO';
}

function idArbitro(a) {
  return String(a.Id || '').trim();
}

function modoSorteo() {
  const marcado = document.querySelector('input[name="modoSorteo"]:checked');
  return marcado ? marcado.value : 'todos';
}

function arbitrosVisibles() {
  const esp = $('#esp').value;
  return arbitros.filter(a => activo(a) && (!esp || a.Especialidad === esp));
}

function limpiarSeleccionFueraDelFiltro() {
  const visibles = new Set(arbitrosVisibles().map(idArbitro));
  arbitrosSeleccionados = new Set([...arbitrosSeleccionados].filter(id => visibles.has(id)));
}

function actualizarResumenSeleccion() {
  const resumen = $('#resumenSeleccion');
  if (!resumen) return;

  const total = arbitrosVisibles().length;
  const seleccionados = [...arbitrosSeleccionados].filter(Boolean).length;
  const modo = modoSorteo();

  if (modo === 'seleccionados') {
    resumen.textContent = `${seleccionados} árbitro(s) seleccionado(s). Deben ser mínimo 3.`;
    resumen.className = seleccionados >= 3
      ? 'text-sm font-bold text-green-700'
      : 'text-sm font-bold text-orange-600';
  } else {
    resumen.textContent = `Se sorteará entre todos los árbitros activos visibles: ${total}.`;
    resumen.className = 'text-sm font-bold text-[#3B2E6D]';
  }
}

function seleccionarTodosVisibles() {
  const radio = $('#modoSeleccionados');
  if (radio) radio.checked = true;

  arbitrosVisibles().forEach(a => {
    const id = idArbitro(a);
    if (id) arbitrosSeleccionados.add(id);
  });

  renderArbitros();
}

function limpiarSeleccion() {
  arbitrosSeleccionados.clear();
  renderArbitros();
}

function tablaConScroll(cabeceras, filas, extraClass = '') {
  return `<div class="overflow-y-auto rounded-2xl border border-gray-200 ${extraClass}">${tableWrap(cabeceras, filas)}</div>`;
}

function renderArbitros() {
  limpiarSeleccionFueraDelFiltro();

  const data = arbitrosVisibles().slice().sort((a,b)=>String(a.Nombre||'').localeCompare(String(b.Nombre||''),'es',{sensitivity:'base'}));
  const manual = modoSorteo() === 'seleccionados';
  const filas = data.map(a => {
    const id = idArbitro(a);
    const checked = arbitrosSeleccionados.has(id) ? 'checked' : '';
    const disabled = manual ? '' : 'disabled';

    return `<tr>
      <td class="px-4 py-3 text-center">
        <input type="checkbox" class="sel-arbitro h-4 w-4" data-id="${safe(id)}" ${checked} ${disabled}>
      </td>
      <td class="px-4 py-3 font-bold">${safe(a.Nombre)}</td>
      <td class="px-4 py-3">${safe(a.Profesion)}</td>
      <td class="px-4 py-3"><span class="badge">${safe(a.Especialidad)}</span></td>
    </tr>`;
  }).join('');

  $('#arbitros').innerHTML = `
    <div class="mb-3 flex flex-col gap-3 rounded-2xl border border-pink-100 bg-pink-50/40 p-4 md:flex-row md:items-center md:justify-between">
      <div>
        <p id="resumenSeleccion" class="text-sm font-bold text-[#3B2E6D]"></p>
        <p class="text-xs text-gray-500">Modo manual: marca solo a quienes participarán en el sorteo.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" id="btnSeleccionarTodos" class="btn btn-dark">Seleccionar visibles</button>
        <button type="button" id="btnLimpiarSeleccion" class="btn btn-pink">Limpiar selección</button>
      </div>
    </div>
    ${tablaConScroll(['Seleccionar', 'Nombre', 'Profesión', 'Especialidad'], filas, 'max-h-[520px]')}
  `;

  $$('.sel-arbitro').forEach(check => {
    check.onchange = () => {
      const id = check.dataset.id;
      if (check.checked) {
        arbitrosSeleccionados.add(id);
      } else {
        arbitrosSeleccionados.delete(id);
      }
      actualizarResumenSeleccion();
    };
  });

  $('#btnSeleccionarTodos').onclick = seleccionarTodosVisibles;
  $('#btnLimpiarSeleccion').onclick = limpiarSeleccion;
  actualizarResumenSeleccion();
}

function renderSorteos() {
  const q = $('#q').value.toLowerCase();
  const esp = $('#fesp').value;
  const correo = $('#fcorreo').value;

  const data = sorteos.filter(s =>
    (!q || [s.Id, s.Especialidad, s.Arbitro1, s.Arbitro2, s.Arbitro3, s.CreadoPor, s.Observacion].join(' ').toLowerCase().includes(q)) &&
    (esp === 'todos' || s.Especialidad === esp) &&
    (correo === 'todos' || String(s.CorreoEnviado || 'NO').toUpperCase() === correo)
  );

  const filas = data.map(s => {
    const enviado = String(s.CorreoEnviado || 'NO').toUpperCase() === 'SI';
    return `<tr>
      <td class="px-4 py-3">${safe(s.FechaSorteo)}</td>
      <td class="px-4 py-3"><span class="badge">${safe(s.Especialidad)}</span></td>
      <td class="px-4 py-3 font-bold">
        <span class="text-[#3B2E6D]">Titular:</span> ${safe(s.Arbitro1)}<br>
        <span class="text-[#3B2E6D]">Sub titular 1:</span> ${safe(s.Arbitro2)}<br>
        <span class="text-[#3B2E6D]">Sub titular 2:</span> ${safe(s.Arbitro3)}
      </td>
      <td class="px-4 py-3">
        <span class="font-bold ${enviado ? 'text-green-700' : 'text-orange-600'}">${safe(s.CorreoEnviado || 'NO')}</span>
        <p class="text-xs text-gray-500">${safe(s.CorreoDestino || '')}</p>
      </td>
      <td class="px-4 py-3">${safe(s.Observacion || '')}</td>
      <td class="px-4 py-3 min-w-[260px]">
        <input class="campo correo-historial mb-2" data-id="${safe(s.Id)}" placeholder="correo@dominio.com" value="${safe(s.CorreoDestino || '')}">
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-dark mail-empresa" data-id="${safe(s.Id)}">Enviar empresa</button>
          <button type="button" class="btn btn-pink mail-manual" data-id="${safe(s.Id)}">${enviado ? 'Reenviar' : 'Enviar'}</button>
          <button type="button" class="btn btn-red eliminar-sorteo" data-id="${safe(s.Id)}">Eliminar</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  $('#tablaSorteos').innerHTML = tablaConScroll(['Fecha', 'Especialidad', 'Resultado', 'Correo', 'Observación', 'Acciones'], filas, 'max-h-[620px]');

  $$('.mail-empresa').forEach(b => {
    b.onclick = () => enviar(sorteos.find(x => String(x.Id) === b.dataset.id), CORREO_EMPRESA_SORTEO);
  });

  $$('.mail-manual').forEach(b => {
    b.onclick = () => enviar(sorteos.find(x => String(x.Id) === b.dataset.id));
  });
  $$('.eliminar-sorteo').forEach(b=>{b.onclick=async()=>{const s=sorteos.find(x=>String(x.Id)===b.dataset.id);if(!s||!confirm(`¿Eliminar el sorteo del ${s.FechaSorteo}? Esta accion no se puede deshacer.`))return;b.disabled=true;try{const r=await sorteoEliminarBackend(s.Id);if(r.success===false)throw new Error(r.message);sorteos=sorteos.filter(x=>x.Id!==s.Id);renderSorteos();msg(r.message||'Sorteo eliminado.');}catch(e){b.disabled=false;msg(e.message,'error');}};});
}

async function cargar() {
  msg('Cargando datos...');

  try {
    const [ra, rs] = await Promise.all([
      arbitrosSorteoListarBackend(),
      sorteosListarBackend()
    ]);

    arbitros = okData(ra) || [];
    sorteos = okData(rs) || [];

    const esps = [...new Set(arbitros
      .filter(activo)
      .map(a => String(a.Especialidad || '').trim())
      .filter(Boolean)
    )].sort();

    $('#esp').innerHTML = esps.map(e => `<option>${safe(e)}</option>`).join('');
    $('#fesp').innerHTML = '<option value="todos">Todas las especialidades</option>' + esps.map(e => `<option>${safe(e)}</option>`).join('');

    msg('');
    renderArbitros();
    renderSorteos();
  } catch (e) {
    msg(e.message, 'error');
  }
}

function renderUltimoSorteo(s) {
  $('#ultimo').innerHTML = s ? `
    <div class="card mb-5 border-pink-200">
      <h2 class="text-xl font-black text-[#3B2E6D]">Último sorteo</h2>
      <p class="mt-2"><b>${safe(s.Especialidad)}</b></p>
      <p class="mt-2 leading-7">
        <b>Titular:</b> ${safe(s.Arbitro1)}<br>
        <b>Sub titular 1:</b> ${safe(s.Arbitro2)}<br>
        <b>Sub titular 2:</b> ${safe(s.Arbitro3)}
      </p>
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="button" id="ultimoEmpresa" class="btn btn-dark">Enviar a informes@cecard.org</button>
        <button type="button" id="ultimoManual" class="btn btn-pink">Enviar / reenviar manual</button>
      </div>
    </div>
  ` : '';

  if (s) {
    $('#ultimoEmpresa').onclick = () => enviar(s, CORREO_EMPRESA_SORTEO);
    $('#ultimoManual').onclick = () => enviar(s);
  }
}

async function sortear(e) {
  e.preventDefault();

  const especialidad = $('#esp').value;
  const modo = modoSorteo();
  const idsSeleccionados = modo === 'seleccionados'
    ? [...arbitrosSeleccionados].filter(Boolean)
    : [];

  if (!especialidad) {
    msg('Seleccione una especialidad.', 'error');
    return;
  }

  if (modo === 'seleccionados' && idsSeleccionados.length < 3) {
    msg('Seleccione al menos 3 árbitros para realizar el sorteo manual.', 'error');
    return;
  }

  try {
    msg('Realizando sorteo...');

    const r = await sorteoRealizarBackend({
      especialidad,
      arbitroIds: idsSeleccionados,
      observacion: $('#obs').value,
      correoDestino: $('#correo').value,
      creadoPor: sesSorteo.nombre || sesSorteo.user || ''
    });

    if (r.success === false) throw new Error(r.message || r.mensaje);

    const s = r.data?.sorteo;
    renderUltimoSorteo(s);
    $('#obs').value = '';

    await cargar();
    msg(r.data?.mensaje || 'Sorteo registrado.');
  } catch (e) {
    msg(e.message, 'error');
  }
}

function obtenerCorreoManual(id) {
  const input = [...$$('.correo-historial')].find(item => item.dataset.id === String(id));
  return input ? input.value.trim() : '';
}

async function enviar(s, correoFijo) {
  if (!s) {
    msg('No se encontró el sorteo seleccionado.', 'error');
    return;
  }

  const correo = String(correoFijo || obtenerCorreoManual(s.Id) || $('#correo').value || s.CorreoDestino || '').trim();

  if (!correo) {
    msg('Ingrese un correo de destino o use el correo de la empresa.', 'error');
    return;
  }

  try {
    const r = await sorteoEnviarCorreoBackend(s.Id, correo);

    if (r.success === false) throw new Error(r.message || r.mensaje);

    await cargar();
    msg('Correo enviado correctamente.');
  } catch (e) {
    msg(e.message, 'error');
  }
}

if (sesSorteo) {
  layout('Sorteo CECARD', `
    <section class="min-h-screen px-4 py-8">
      <div class="mx-auto max-w-7xl">
        ${topBar('Sorteo de árbitros', 'Selección aleatoria por especialidad')}

        <div class="grid gap-5 lg:grid-cols-3">
          <form id="formSorteo" class="card lg:col-span-1">
            <h2 class="text-xl font-black text-[#3B2E6D] mb-4">Nuevo sorteo</h2>

            <label class="text-sm font-bold">Especialidad</label>
            <select id="esp" class="campo mb-3"></select>

            <label class="text-sm font-bold">Participantes</label>
            <div class="mb-4 rounded-xl border border-gray-200 p-3 text-sm">
              <label class="mb-2 flex items-center gap-2 font-bold">
                <input type="radio" name="modoSorteo" value="todos" checked>
                Sortear entre todos los activos de la especialidad
              </label>
              <label class="flex items-center gap-2 font-bold">
                <input id="modoSeleccionados" type="radio" name="modoSorteo" value="seleccionados">
                Sortear solo entre los árbitros seleccionados
              </label>
            </div>

            <label class="text-sm font-bold">Correo rápido opcional</label>
            <div class="mb-3 flex gap-2">
              <input id="correo" class="campo" placeholder="correo@dominio.com">
              <button type="button" id="btnCorreoEmpresa" class="btn btn-dark whitespace-nowrap">Empresa</button>
            </div>

            <label class="text-sm font-bold">Observación</label>
            <textarea id="obs" class="campo mb-4" rows="4"></textarea>

            <button class="btn btn-pink w-full">Sortear</button>
          </form>

          <div class="lg:col-span-2">
            <div id="ultimo"></div>
            <h2 class="mb-3 text-xl font-black text-[#3B2E6D]">Árbitros activos</h2>
            <div id="arbitros"></div>
          </div>
        </div>

        <div class="card my-5 grid-form">
          <input id="q" class="campo" placeholder="Buscar historial">
          <select id="fesp" class="campo"></select>
          <select id="fcorreo" class="campo">
            <option value="todos">Todos los correos</option>
            <option>SI</option>
            <option>NO</option>
          </select>
        </div>

        <div id="tablaSorteos"></div>
      </div>
    </section>
  `);

  bindSalir();

  $('#formSorteo').onsubmit = sortear;
  $('#esp').onchange = renderArbitros;
  $('#btnCorreoEmpresa').onclick = () => { $('#correo').value = CORREO_EMPRESA_SORTEO; };

  $$('input[name="modoSorteo"]').forEach(radio => {
    radio.onchange = renderArbitros;
  });

  ['q', 'fesp', 'fcorreo'].forEach(id => $('#'+id).oninput = renderSorteos);

  cargar();
}
