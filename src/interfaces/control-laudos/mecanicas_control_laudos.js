const sesionLaudos = proteger();

let laudos = [];
let editLaudo = null;
let ordenPendiente = false;
let guardandoOrden = false;
let guardandoLaudo = false;

const hoy = () => new Date().getFullYear();
const textoSesion = () => sesionLaudos?.nombre || sesionLaudos?.user || '';
const esFiltroOrden = () => $('#q').value.trim() || $('#pub').value !== 'todos';

const claseBtn = 'rounded-full px-4 py-2 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-35';
const claseIcono = 'rounded-full px-3 py-2 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-35';

function normalizarLaudo(l) {
  return {
    id: String(l.Id || l.id || ''),
    anio: Number(l.Anio || l.anio || hoy()),
    orden: Number(l.Orden || l.orden || 999),
    nombre: l.Nombre || l.nombre || '',
    pdfUrl: l.PdfUrl || l.pdfUrl || '',
    publicado: String(l.Publicado || l.publicado || 'SI').toUpperCase(),
    fechaActualizacion: formatearFecha(l.FechaActualizacion || l.fechaActualizacion || '')
  };
}

function formatearFecha(valor) {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function anios() {
  return [...new Set([hoy(), ...laudos.map(l => l.anio).filter(Boolean)])].sort((a, b) => b - a);
}

function laudosDelAnio() {
  const anio = Number($('#anio').value || hoy());
  return laudos
    .filter(l => l.anio === anio)
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
}

function lista() {
  const q = $('#q').value.trim().toLowerCase();
  const pub = $('#pub').value;

  return laudosDelAnio().filter(l => {
    const coincideTexto = !q || l.nombre.toLowerCase().includes(q);
    const coincidePublicado = pub === 'todos' || l.publicado === pub;
    return coincideTexto && coincidePublicado;
  });
}

function refrescarAnios() {
  const actual = $('#anio').value;
  const opciones = anios();
  $('#anio').innerHTML = opciones.map(a => `<option value="${a}">${a}</option>`).join('');

  if (opciones.includes(Number(actual))) {
    $('#anio').value = actual;
  } else {
    $('#anio').value = opciones[0] || hoy();
  }
}

function actualizarBotonOrden() {
  const btn = $('#guardarOrden');
  const aviso = $('#avisoOrden');
  if (!btn || !aviso) return;

  btn.hidden = !ordenPendiente;
  btn.disabled = guardandoOrden || !ordenPendiente;
  btn.innerHTML = `<i class="fas fa-save"></i> ${guardandoOrden ? 'Guardando...' : 'Guardar orden'}`;
  aviso.hidden = !ordenPendiente;
}

function badgePublicado(valor) {
  return valor === 'SI'
    ? '<span class="rounded-full bg-emerald-600/15 px-3 py-1 text-xs font-black text-emerald-700">Publicado</span>'
    : '<span class="rounded-full bg-gray-600/15 px-3 py-1 text-xs font-black text-gray-600">Oculto</span>';
}

function render() {
  const data = lista();
  const bloqueadoOrden = Boolean(esFiltroOrden());

  actualizarBotonOrden();

  if (!data.length) {
    $('#tabla').innerHTML = `<div class="rounded-3xl border border-gray-200 bg-white px-6 py-12 text-center text-sm font-bold text-gray-500 shadow-xl">No hay laudos registrados para el año ${safe($('#anio').value)} con esos filtros.</div>`;
    return;
  }

  $('#tabla').innerHTML = `
    <section class="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[900px] text-left text-sm">
          <thead class="bg-[#3B2E6D] text-white">
            <tr>
              <th class="px-5 py-4 font-black">Orden</th>
              <th class="px-5 py-4 font-black">Nombre visible</th>
              <th class="px-5 py-4 font-black">Publicado</th>
              <th class="px-5 py-4 font-black">Actualización</th>
              <th class="px-5 py-4 text-right font-black">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            ${data.map((l, i) => {
              const primero = i === 0;
              const ultimo = i === data.length - 1;
              return `
                <tr class="transition hover:bg-gray-50">
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-2">
                      <span class="min-w-10 rounded-full bg-[#A99BFF]/15 px-3 py-1 text-center font-black text-[#3B2E6D]">${l.orden}</span>
                      <button type="button" class="${claseIcono} bg-indigo-100 text-[#3B2E6D] hover:bg-[#3B2E6D] hover:text-white up" data-id="${safe(l.id)}" ${(primero || bloqueadoOrden) ? 'disabled' : ''} title="Subir"><i class="fas fa-arrow-up"></i></button>
                      <button type="button" class="${claseIcono} bg-indigo-100 text-[#3B2E6D] hover:bg-[#3B2E6D] hover:text-white down" data-id="${safe(l.id)}" ${(ultimo || bloqueadoOrden) ? 'disabled' : ''} title="Bajar"><i class="fas fa-arrow-down"></i></button>
                    </div>
                  </td>
                  <td class="px-5 py-4"><p class="max-w-2xl font-black text-gray-800">${safe(l.nombre)}</p></td>
                  <td class="px-5 py-4">${badgePublicado(l.publicado)}</td>
                  <td class="px-5 py-4 text-gray-500">${safe(l.fechaActualizacion || '-')}</td>
                  <td class="px-5 py-4">
                    <div class="flex flex-wrap justify-end gap-2">
                      ${l.pdfUrl ? `<a class="${claseBtn} bg-violet-100 text-[#3B2E6D] hover:bg-[#3B2E6D] hover:text-white" target="_blank" rel="noopener noreferrer" href="${safe(l.pdfUrl)}">PDF</a>` : ''}
                      <button type="button" class="${claseBtn} bg-blue-100 text-blue-700 hover:bg-blue-700 hover:text-white edit" data-id="${safe(l.id)}">Editar</button>
                      <button type="button" class="${claseBtn} ${l.publicado === 'SI' ? 'bg-amber-100 text-amber-700 hover:bg-amber-600' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-600'} hover:text-white pub" data-id="${safe(l.id)}">${l.publicado === 'SI' ? 'Ocultar' : 'Publicar'}</button>
                      <button type="button" class="${claseBtn} bg-red-100 text-red-600 hover:bg-red-600 hover:text-white del" data-id="${safe(l.id)}">Eliminar</button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>`;

  $$('.edit').forEach(b => b.onclick = () => abrir(laudos.find(x => x.id === b.dataset.id)));
  $$('.pub').forEach(b => b.onclick = () => publicar(laudos.find(x => x.id === b.dataset.id)));
  $$('.del').forEach(b => b.onclick = () => eliminar(laudos.find(x => x.id === b.dataset.id)));
  $$('.up').forEach(b => b.onclick = () => moverLocal(b.dataset.id, -1));
  $$('.down').forEach(b => b.onclick = () => moverLocal(b.dataset.id, 1));
}

async function cargar() {
  msg('Cargando laudos...');
  try {
    const r = await laudosAdminListarBackend();
    const d = okData(r);
    laudos = (Array.isArray(d) ? d : []).map(normalizarLaudo);
    ordenPendiente = false;
    refrescarAnios();
    msg('');
    render();
  } catch (e) {
    msg(e.message, 'error');
  }
}

function abrir(l = null) {
  editLaudo = l;
  $('#modal').hidden = false;
  $('#modalTitulo').textContent = l ? 'Editar laudo' : 'Nuevo laudo';
  $('#anioForm').value = l?.anio || $('#anio').value || hoy();
  $('#nombre').value = l?.nombre || '';
  $('#publicado').value = l?.publicado || 'SI';
  $('#pdf').value = '';
  $('#ayudaPdf').textContent = l ? 'Deja el PDF vacío para conservar el archivo actual.' : 'Selecciona el PDF del laudo.';
}

function cerrar() {
  if (guardandoLaudo) return;
  editLaudo = null;
  $('#modal').hidden = true;
}

async function guardar(e) {
  e.preventDefault();
  if (guardandoLaudo) return;

  const p = {
    id: editLaudo?.id || '',
    anio: Number($('#anioForm').value),
    nombre: $('#nombre').value.trim(),
    tipo: 'Laudo',
    descripcion: '',
    publicado: $('#publicado').value,
    creadoPor: textoSesion()
  };

  if (!p.anio || !p.nombre) {
    msg('Completa año y nombre visible.', 'error');
    return;
  }

  if (!editLaudo && !$('#pdf').files[0]) {
    msg('Selecciona un PDF para crear el laudo.', 'error');
    return;
  }

  try {
    guardandoLaudo = true;
    $('#btnGuardarLaudo').disabled = true;
    $('#btnGuardarLaudo').textContent = 'Guardando...';

    const f = await fileBase64($('#pdf').files[0]);
    if (f) {
      p.pdfBase64 = f.base64;
      p.pdfNombre = f.nombre;
      p.pdfMimeType = f.mimeType;
    }

    const estabaEditando = Boolean(editLaudo);
    const r = await laudoGuardarBackend(estabaEditando, p);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el laudo.');

    editLaudo = null;
    $('#modal').hidden = true;
    $('#anio').value = String(p.anio);
    await cargar();
    msg(estabaEditando ? 'Laudo actualizado correctamente.' : 'Laudo creado correctamente.');
  } catch (e) {
    msg(e.message, 'error');
  } finally {
    guardandoLaudo = false;
    $('#btnGuardarLaudo').disabled = false;
    $('#btnGuardarLaudo').textContent = 'Guardar laudo';
  }
}

function moverLocal(id, dir) {
  if (esFiltroOrden()) {
    msg('Para ordenar, limpia la búsqueda y muestra todos los laudos del año.', 'error');
    return;
  }

  const data = laudosDelAnio();
  const i = data.findIndex(x => x.id === id);
  const j = i + dir;

  if (i < 0 || j < 0 || j >= data.length) return;

  [data[i], data[j]] = [data[j], data[i]];

  data.forEach((item, index) => {
    const original = laudos.find(x => x.id === item.id);
    if (original) original.orden = index + 1;
  });

  ordenPendiente = true;
  msg('Orden modificado. Presiona Guardar orden para confirmar.');
  render();
}

async function guardarOrden() {
  if (guardandoOrden || !ordenPendiente) return;

  const anio = Number($('#anio').value);
  const ordenes = laudosDelAnio().map((x, k) => ({ id: x.id, orden: k + 1 }));

  try {
    guardandoOrden = true;
    actualizarBotonOrden();

    const r = await laudosOrdenBackend(anio, ordenes);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el orden.');

    ordenPendiente = false;
    msg('Orden guardado correctamente.');
    render();
  } catch (e) {
    msg(e.message, 'error');
  } finally {
    guardandoOrden = false;
    actualizarBotonOrden();
  }
}

async function publicar(l) {
  if (!l) return;

  const nuevoEstado = l.publicado === 'SI' ? 'NO' : 'SI';
  const texto = nuevoEstado === 'SI' ? 'publicar' : 'ocultar';
  if (!confirm(`¿Deseas ${texto} este laudo?`)) return;

  try {
    const r = await laudoPublicarBackend(l.id, nuevoEstado);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo actualizar la publicación.');

    l.publicado = nuevoEstado;
    l.fechaActualizacion = formatearFecha(new Date().toISOString());
    msg('Publicación actualizada correctamente.');
    render();
  } catch (e) {
    msg(e.message, 'error');
  }
}

async function eliminar(l) {
  if (!l) return;
  if (!confirm(`¿Eliminar definitivamente el laudo?\n\n${l.nombre}`)) return;

  try {
    const r = await laudoEliminarBackend(l.id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar el laudo.');

    laudos = laudos.filter(x => x.id !== l.id);
    laudosDelAnio().forEach((item, index) => {
      const original = laudos.find(x => x.id === item.id);
      if (original) original.orden = index + 1;
    });

    ordenPendiente = true;
    refrescarAnios();
    msg('Laudo eliminado. Presiona Guardar orden si deseas conservar la nueva numeración del año.');
    render();
  } catch (e) {
    msg(e.message, 'error');
  }
}

if (sesionLaudos) {
  layout('Laudos CECARD', `
    <section class="min-h-screen px-4 py-8">
      <div class="mx-auto max-w-7xl">
        ${topBar('Control de laudos', 'Sube PDFs, asígnales un nombre visible y ordénalos por año')}

        <div class="mb-5 rounded-3xl border border-gray-200 bg-white p-5 shadow-xl">
          <div class="grid grid-cols-1 gap-4 lg:grid-cols-[180px_1fr_180px_auto_auto] lg:items-end">
            <div>
              <label class="mb-2 block text-sm font-bold text-gray-700">Año de trabajo</label>
              <select id="anio" class="campo"></select>
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-gray-700">Buscar dentro del año</label>
              <input id="q" class="campo" placeholder="Nombre del expediente o laudo">
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-gray-700">Publicado</label>
              <select id="pub" class="campo">
                <option value="todos">Todos</option>
                <option value="SI">Publicado</option>
                <option value="NO">Oculto</option>
              </select>
            </div>

            <button id="actualizar" type="button" class="rounded-full border border-[#5B4B97]/40 px-6 py-3 text-sm font-black text-[#3B2E6D] transition hover:bg-[#3B2E6D] hover:text-white">Actualizar</button>
            <button id="nuevo" type="button" class="rounded-full bg-pink-600 px-6 py-3 text-sm font-black text-white shadow-lg transition hover:bg-pink-700"><i class="fas fa-file-circle-plus"></i> Nuevo laudo</button>
          </div>

          <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-xs leading-5 text-gray-500">Para ordenar usa las flechas del año seleccionado. El cambio no se guarda hasta presionar <strong class="text-emerald-700">Guardar orden</strong>.</p>
            <button id="guardarOrden" type="button" hidden class="rounded-full bg-emerald-600 px-6 py-3 text-sm font-black text-white shadow-lg transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"></button>
          </div>

          <p id="avisoOrden" hidden class="mt-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-700">Hay cambios de orden pendientes por guardar.</p>
        </div>

        <div id="tabla"></div>
      </div>
    </section>

    <div id="modal" class="modal" hidden>
      <form id="formLaudo" class="modal-box">
        <div class="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="modalTitulo" class="text-2xl font-black text-[#3B2E6D]"></h2>
            <p class="mt-1 text-sm text-gray-500">Solo necesitas año, nombre visible y PDF.</p>
          </div>
          <button type="button" id="cerrarX" class="text-2xl font-black text-gray-700 hover:text-pink-600">&times;</button>
        </div>

        <div class="grid-form">
          <input id="anioForm" type="number" class="campo" placeholder="Año">
          <select id="publicado" class="campo">
            <option value="SI">Sí, visible en la web</option>
            <option value="NO">No, oculto</option>
          </select>
          <input id="nombre" class="campo md:col-span-2" placeholder="Nombre visible">
          <input id="pdf" type="file" accept="application/pdf,.pdf" class="campo md:col-span-2">
        </div>

        <p id="ayudaPdf" class="mt-2 text-xs text-gray-500"></p>

        <div class="acciones mt-6">
          <button id="btnGuardarLaudo" class="btn btn-pink">Guardar laudo</button>
          <button type="button" id="cerrar" class="btn btn-soft">Cancelar</button>
        </div>
      </form>
    </div>`);

  bindSalir();
  $('#nuevo').onclick = () => abrir();
  $('#actualizar').onclick = cargar;
  $('#guardarOrden').onclick = guardarOrden;
  $('#cerrar').onclick = cerrar;
  $('#cerrarX').onclick = cerrar;
  $('#formLaudo').onsubmit = guardar;
  $('#modal').onclick = e => { if (e.target.id === 'modal') cerrar(); };
  $('#anio').onchange = () => { $('#q').value = ''; $('#pub').value = 'todos'; ordenPendiente = false; render(); };
  $('#q').oninput = render;
  $('#pub').onchange = render;

  cargar();
}
