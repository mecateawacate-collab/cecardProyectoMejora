const ses = proteger();

let docs = [];
let editId = '';
let paginaActual = 1;
let filasPorPagina = 15;
let guardando = false;
let cargando = false;
let ordenPendiente = false;
let guardandoOrden = false;

const filtros = {
  texto: '',
  publicado: 'todos'
};

const opcionesFilas = [10, 15, 25, 50];
const usuarioSesion = () => ses?.nombre || ses?.user || '';

function valorDoc(d, ...keys) {
  for (const key of keys) {
    if (d && d[key] !== undefined && d[key] !== null && d[key] !== '') return d[key];
  }
  return '';
}

function normalizarDocente(d) {
  const especialidades = valorDoc(d, 'especialidades', 'Especialidades');
  return {
    Id: String(valorDoc(d, 'id', 'Id')),
    Nombre: String(valorDoc(d, 'nombre', 'Nombre')),
    Cargo: String(valorDoc(d, 'cargo', 'Cargo')),
    Bio: String(valorDoc(d, 'bio', 'Bio', 'descripcion', 'Descripcion')),
    Especialidades: Array.isArray(especialidades)
      ? especialidades.map(String).filter(Boolean)
      : String(especialidades || '').split(',').map(s => s.trim()).filter(Boolean),
    FotoUrl: String(valorDoc(d, 'fotoUrl', 'FotoUrl', 'foto', 'Foto', 'imagenUrl', 'ImagenUrl')),
    FotoId: String(valorDoc(d, 'fotoId', 'FotoId', 'imagenId', 'ImagenId')),
    Publicado: String(valorDoc(d, 'publicado', 'Publicado') || 'SI').toUpperCase(),
    Orden: Number(valorDoc(d, 'orden', 'Orden') || 999),
    FechaCreacion: valorDoc(d, 'fechaCreacion', 'FechaCreacion'),
    FechaEdicion: valorDoc(d, 'fechaEdicion', 'FechaEdicion'),
    CreadoPor: String(valorDoc(d, 'creadoPor', 'CreadoPor'))
  };
}

function esPublicado(d) {
  return String(d.Publicado || '').toUpperCase() === 'SI';
}

function clasePublicado(valor) {
  return String(valor || '').toUpperCase() === 'SI'
    ? 'cc-badge cc-badge-green'
    : 'cc-badge cc-badge-gray';
}

const esFiltroActivo = () => filtros.texto.trim() || filtros.publicado !== 'todos';

function datosFiltrados() {
  const q = filtros.texto.trim().toLowerCase();
  return docs.filter(d => {
    const texto = [d.Nombre, d.Cargo, d.Bio, d.Especialidades.join(' ')].join(' ').toLowerCase();
    const coincideTexto = !q || texto.includes(q);
    const coincidePublicado = filtros.publicado === 'todos' || d.Publicado === filtros.publicado;
    return coincideTexto && coincidePublicado;
  }).sort((a, b) => a.Orden - b.Orden || a.Nombre.localeCompare(b.Nombre, 'es'));
}

function totalPaginas(data) {
  return Math.max(1, Math.ceil(data.length / filasPorPagina));
}

function datosPagina(data) {
  const total = totalPaginas(data);
  if (paginaActual > total) paginaActual = total;
  if (paginaActual < 1) paginaActual = 1;
  const inicio = (paginaActual - 1) * filasPorPagina;
  return data.slice(inicio, inicio + filasPorPagina);
}

function resumen() {
  const total = docs.length;
  const publicados = docs.filter(esPublicado).length;
  const ocultos = total - publicados;
  return `
    <section class="cc-stats">
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-purple"><i class="fas fa-chalkboard-teacher"></i></span>
        <div><p>Total</p><strong>${total}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-green"><i class="fas fa-eye"></i></span>
        <div><p>Publicados</p><strong>${publicados}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-gray"><i class="fas fa-eye-slash"></i></span>
        <div><p>Ocultos</p><strong>${ocultos}</strong></div>
      </article>
    </section>
  `;
}

function renderFormulario() {
  const item = editId ? docs.find(d => d.Id === editId) : null;
  return `
    <section class="cc-card cc-form-card" id="formularioPanel">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">${editId ? 'Editando docente' : 'Nuevo docente'}</p>
          <h2>${editId ? 'Editar docente' : 'Publicar nuevo docente'}</h2>
          <p>Completa los datos del docente. La imagen de perfil se guardará en Drive.</p>
        </div>
        ${editId ? `<button type="button" id="cancelarEdicion" class="cc-btn cc-btn-soft"><i class="fas fa-xmark"></i> Cancelar</button>` : ''}
      </div>
      <form id="formDoc" class="cc-form">
        <div class="cc-field">
          <label for="nombre">Nombre completo *</label>
          <input id="nombre" class="cc-input" placeholder="Ej. Dr. Juan Pérez García" value="${safe(item?.Nombre || '')}">
        </div>
        <div class="cc-field">
          <label for="cargo">Cargo / título</label>
          <input id="cargo" class="cc-input" placeholder="Ej. Árbitro y conciliador" value="${safe(item?.Cargo || '')}">
        </div>
        <div class="cc-field">
          <label for="publicado">Mostrar en la web</label>
          <select id="publicado" class="cc-input">
            <option value="SI" ${(!item || item.Publicado === 'SI') ? 'selected' : ''}>Sí, publicar</option>
            <option value="NO" ${(item && item.Publicado === 'NO') ? 'selected' : ''}>No, guardar oculto</option>
          </select>
        </div>
        <div class="cc-field cc-field-full">
          <label for="bio">Descripción / biografía</label>
          <textarea id="bio" class="cc-input" rows="4" placeholder="Breve presentación del docente...">${safe(item?.Bio || '')}</textarea>
        </div>
        <div class="cc-field cc-field-full">
          <label for="especialidades">Especialidades (separadas por comas)</label>
          <input id="especialidades" class="cc-input" placeholder="Ej. Arbitraje, Conciliación, Contratos" value="${safe((item?.Especialidades || []).join(', '))}">
        </div>
        <div class="cc-field">
          <label for="imagen">Foto de perfil</label>
          <input id="imagen" type="file" accept="image/*" class="cc-file">
          <p id="ayudaImagen" class="cc-help">${editId ? 'Deja vacío para conservar la foto actual.' : 'Selecciona una imagen de perfil.'}</p>
          ${item?.FotoUrl ? `<img src="${safe(item.FotoUrl)}" alt="Foto actual" class="cc-thumb cc-thumb-round" style="margin-top:8px;">` : ''}
        </div>
        <div class="cc-actions cc-field-full">
          <button type="button" id="limpiarForm" class="cc-btn cc-btn-soft"><i class="fas fa-broom"></i> Limpiar</button>
          <button type="submit" id="btnGuardar" class="cc-btn cc-btn-pink" ${guardando ? 'disabled' : ''}>
            <i class="fas fa-save"></i> ${guardando ? 'Guardando...' : (editId ? 'Actualizar' : 'Publicar')}
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderFiltros(data) {
  const total = totalPaginas(data);
  const inicio = data.length ? ((paginaActual - 1) * filasPorPagina) + 1 : 0;
  const fin = Math.min(paginaActual * filasPorPagina, data.length);
  return `
    <section class="cc-card">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">Listado</p>
          <h2>Docentes registrados</h2>
          <p>Mostrando ${inicio}–${fin} de ${data.length}. Total: ${docs.length}.</p>
        </div>
        <button type="button" id="actualizarLista" class="cc-btn cc-btn-purple" ${cargando ? 'disabled' : ''}>
          <i class="fas fa-rotate-right"></i> ${cargando ? 'Cargando...' : 'Actualizar lista'}
        </button>
      </div>
      <div class="cc-filter-grid">
        <div class="cc-field">
          <label for="q">Buscar</label>
          <input id="q" class="cc-input" value="${safe(filtros.texto)}" placeholder="Nombre, cargo, especialidad...">
        </div>
        <div class="cc-field">
          <label for="pub">Publicado</label>
          <select id="pub" class="cc-input">
            <option value="todos" ${filtros.publicado === 'todos' ? 'selected' : ''}>Todos</option>
            <option value="SI" ${filtros.publicado === 'SI' ? 'selected' : ''}>Publicado</option>
            <option value="NO" ${filtros.publicado === 'NO' ? 'selected' : ''}>Oculto</option>
          </select>
        </div>
        <div class="cc-field">
          <label for="filas">Filas</label>
          <select id="filas" class="cc-input">
            ${opcionesFilas.map(n => `<option value="${n}" ${filasPorPagina === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </div>
        <button type="button" id="limpiarFiltros" class="cc-btn cc-btn-outline"><i class="fas fa-filter-circle-xmark"></i> Limpiar</button>
      </div>
      <div class="cc-pagination">
        <p>&nbsp;</p>
        <div>
          <button type="button" class="cc-page-btn" data-page="first" ${paginaActual === 1 ? 'disabled' : ''}>Primera</button>
          <button type="button" class="cc-page-btn" data-page="prev" ${paginaActual === 1 ? 'disabled' : ''}>Anterior</button>
          <span class="cc-page-current">Página ${paginaActual} / ${total}</span>
          <button type="button" class="cc-page-btn" data-page="next" ${paginaActual === total ? 'disabled' : ''}>Siguiente</button>
          <button type="button" class="cc-page-btn" data-page="last" ${paginaActual === total ? 'disabled' : ''}>Última</button>
        </div>
      </div>
    </section>
  `;
}

function renderTabla(data) {
  const pagina = datosPagina(data);
  const bloqueadoOrden = Boolean(esFiltroActivo());
  if (cargando) return `<section class="cc-table-card"><div class="cc-empty">Cargando docentes...</div></section>`;
  if (!pagina.length) return `<section class="cc-table-card"><div class="cc-empty">No hay docentes para los filtros seleccionados.</div></section>`;
  return `
    <section class="cc-table-card">
      <div class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Foto</th>
              <th>Nombre</th>
              <th>Cargo</th>
              <th>Especialidades</th>
              <th>Publicado</th>
              <th class="cc-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${pagina.map((item, i) => {
              const primero = i === 0 && paginaActual === 1;
              const ultimo = i === pagina.length - 1 && paginaActual === totalPaginas(data);
              return `
              <tr>
                <td>
                  <div class="cc-row-order">
                    <span class="cc-order-num">${item.Orden}</span>
                    <button type="button" class="cc-order-btn cc-up" data-id="${safe(item.Id)}" ${primero || bloqueadoOrden ? 'disabled' : ''} title="Subir"><i class="fas fa-arrow-up"></i></button>
                    <button type="button" class="cc-order-btn cc-down" data-id="${safe(item.Id)}" ${ultimo || bloqueadoOrden ? 'disabled' : ''} title="Bajar"><i class="fas fa-arrow-down"></i></button>
                  </div>
                </td>
                <td>
                  ${item.FotoUrl
                    ? `<img src="${safe(item.FotoUrl)}" alt="${safe(item.Nombre)}" class="cc-thumb-round">`
                    : `<div class="cc-no-img-round"><i class="fas fa-user"></i></div>`}
                </td>
                <td class="cc-title-cell">
                  <p>${safe(item.Nombre)}</p>
                  <span>${safe(item.Bio ? item.Bio.slice(0, 80) + (item.Bio.length > 80 ? '...' : '') : 'Sin descripción')}</span>
                </td>
                <td>${safe(item.Cargo || '—')}</td>
                <td>
                  <div class="cc-chips-sm">
                    ${item.Especialidades.slice(0, 3).map(e => `<span>${safe(e)}</span>`).join('')}
                    ${item.Especialidades.length > 3 ? `<span>+${item.Especialidades.length - 3}</span>` : ''}
                  </div>
                </td>
                <td><span class="${clasePublicado(item.Publicado)}">${esPublicado(item) ? 'Sí' : 'No'}</span></td>
                <td>
                  <div class="cc-row-actions">
                    <button type="button" class="cc-small cc-edit" data-id="${safe(item.Id)}">Editar</button>
                    <button type="button" class="cc-small cc-pub" data-id="${safe(item.Id)}">${esPublicado(item) ? 'Ocultar' : 'Publicar'}</button>
                    <button type="button" class="cc-small cc-delete" data-id="${safe(item.Id)}">Eliminar</button>
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function render() {
  const data = datosFiltrados();
  layout('Docentes CECARD', `
    <section class="cc-panel">
      <div class="cc-shell">
        <header class="cc-hero">
          <div>
            <a href="/control.html" class="cc-back"><i class="fas fa-arrow-left"></i> Volver al panel</a>
            <p class="cc-eyebrow">Panel interno</p>
            <h1>Control de docentes</h1>
            <p>Publica y administra los perfiles de docentes visibles en la página de capacitaciones.</p>
          </div>
          <div class="cc-hero-actions">
            <button type="button" id="irNuevo" class="cc-btn cc-btn-pink"><i class="fas fa-plus"></i> Nuevo docente</button>
          </div>
        </header>
        ${ordenPendiente ? `
          <div class="cc-orden-aviso">
            <span><i class="fas fa-sort"></i> Hay cambios de orden sin guardar.</span>
            <button type="button" id="guardarOrden" class="cc-btn cc-btn-green" ${guardandoOrden ? 'disabled' : ''}>
              <i class="fas fa-save"></i> ${guardandoOrden ? 'Guardando...' : 'Guardar orden'}
            </button>
          </div>` : ''}
        <div id="mensajes"></div>
        ${resumen()}
        ${renderFormulario()}
        ${renderFiltros(data)}
        ${renderTabla(data)}
      </div>
    </section>
  `);
  bindEventos();
}

function moverLocal(id, dir) {
  if (esFiltroActivo()) {
    mostrarMensaje('Para ordenar, limpia los filtros y muestra todos los docentes.', 'error');
    return;
  }
  const data = datosFiltrados();
  const i = data.findIndex(d => d.Id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= data.length) return;
  [data[i], data[j]] = [data[j], data[i]];
  data.forEach((item, index) => {
    const original = docs.find(d => d.Id === item.Id);
    if (original) original.Orden = index + 1;
  });
  ordenPendiente = true;
  mostrarMensaje('Orden modificado. Pulsa Guardar orden para confirmar.');
  render();
}

async function guardarOrden() {
  if (guardandoOrden || !ordenPendiente) return;
  const ordenes = [...docs].sort((a, b) => a.Orden - b.Orden).map((d, k) => ({ id: d.Id, orden: k + 1 }));
  try {
    guardandoOrden = true;
    render();
    const r = await docentesOrdenBackend(ordenes);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el orden.');
    ordenPendiente = false;
    mostrarMensaje('Orden guardado correctamente.');
    render();
  } catch (e) {
    mostrarMensaje(e.message || 'Error al guardar el orden.', 'error');
  } finally {
    guardandoOrden = false;
    render();
  }
}


function mostrarMensaje(texto, tipo = 'ok') {
  const cont = $('#mensajes');
  if (!cont) return;
  cont.innerHTML = texto
    ? `<div class="cc-message ${tipo === 'error' ? 'cc-message-error' : 'cc-message-ok'}">${safe(texto)}</div>`
    : '';
}

function limpiarMensajes() { mostrarMensaje(''); }

function editar(id) {
  editId = id;
  paginaActual = 1;
  render();
  setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

function limpiarFormulario() { editId = ''; render(); }
function limpiarFiltros() { filtros.texto = ''; filtros.publicado = 'todos'; paginaActual = 1; render(); }

function cambiarPagina(modo) {
  const data = datosFiltrados();
  const total = totalPaginas(data);
  if (modo === 'first') paginaActual = 1;
  if (modo === 'prev') paginaActual = Math.max(1, paginaActual - 1);
  if (modo === 'next') paginaActual = Math.min(total, paginaActual + 1);
  if (modo === 'last') paginaActual = total;
  render();
}

async function cargar() {
  if (cargando) return false;
  cargando = true;
  render();
  try {
    const r = await docentesAdminListarBackend();
    const data = okData(r);
    docs = Array.isArray(data) ? data.map(normalizarDocente) : [];
    paginaActual = 1;
    ordenPendiente = false;
    cargando = false;
    render();
    return true;
  } catch (e) {
    cargando = false;
    render();
    mostrarMensaje(e.message || 'Error al cargar docentes.', 'error');
    return false;
  }
}

async function guardar(e) {
  e.preventDefault();
  if (guardando) return;
  limpiarMensajes();

  const nombre = $('#nombre').value.trim();
  if (!nombre) { mostrarMensaje('Ingresa el nombre del docente.', 'error'); return; }

  const estabaEditando = Boolean(editId);

  try {
    guardando = true;
    const boton = $('#btnGuardar');
    if (boton) { boton.disabled = true; boton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...'; }

    const payload = {
      id: editId,
      nombre,
      cargo: $('#cargo').value.trim(),
      bio: $('#bio').value.trim(),
      especialidades: $('#especialidades').value.split(',').map(s => s.trim()).filter(Boolean).join(','),
      publicado: $('#publicado').value,
      creadoPor: usuarioSesion()
    };

    const imagenFile = $('#imagen').files[0];
    if (imagenFile) {
      const archivo = await fileBase64(imagenFile);
      if (archivo) {
        payload.imagenNombre = archivo.nombre;
        payload.imagenMimeType = archivo.mimeType;
        payload.imagenBase64 = archivo.base64;
      }
    }

    const r = await docenteGuardarBackend(estabaEditando, payload);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el docente.');

    editId = '';
    guardando = false;

    const recargada = await cargar();
    if (!recargada) {
      mostrarMensaje('Docente guardado, pero no se pudo actualizar la lista. Pulse Actualizar lista.', 'error');
      return;
    }
    mostrarMensaje(estabaEditando ? 'Docente actualizado correctamente.' : 'Docente publicado correctamente.');
  } catch (e) {
    guardando = false;
    const boton = $('#btnGuardar');
    if (boton) { boton.disabled = false; boton.innerHTML = `<i class="fas fa-save"></i> ${editId ? 'Actualizar' : 'Publicar'}`; }
    if (e.uncertain) {
      mostrarMensaje('La operación puede haberse completado (respuesta perdida). Se actualizó la lista. No vuelva a guardar.', 'error');
      editId = '';
      await cargar();
      return;
    }
    mostrarMensaje(e.message || 'Error al guardar el docente.', 'error');
  }
}

async function cambiarPublicacion(id) {
  const item = docs.find(d => d.Id === id);
  if (!item) return;
  const nuevo = esPublicado(item) ? 'NO' : 'SI';
  try {
    const r = await docentePublicarBackend(item.Id, nuevo);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo cambiar la publicación.');
    item.Publicado = nuevo;
    render();
    mostrarMensaje(nuevo === 'SI' ? 'Docente publicado.' : 'Docente ocultado.');
  } catch (e) {
    if (e.uncertain) {
      await cargar();
      mostrarMensaje('Cambio aplicado (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al cambiar la publicación.', 'error');
  }
}

async function eliminar(id) {
  const item = docs.find(d => d.Id === id);
  if (!item) return;
  if (!confirm(`¿Eliminar al docente "${item.Nombre}"?`)) return;
  try {
    const r = await docenteEliminarBackend(item.Id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar el docente.');
    docs = docs.filter(d => d.Id !== id);
    if (editId === id) editId = '';
    render();
    mostrarMensaje('Docente eliminado correctamente.');
  } catch (e) {
    if (e.uncertain) {
      if (editId === id) editId = '';
      await cargar();
      mostrarMensaje('Eliminación aplicada (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al eliminar el docente.', 'error');
  }
}

function bindEventos() {
  bindSalir();

  const irNuevo = $('#irNuevo');
  if (irNuevo) irNuevo.onclick = () => { editId = ''; render(); setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };

  const formDoc = $('#formDoc');
  if (formDoc) formDoc.onsubmit = guardar;

  const limpiarBtn = $('#limpiarForm');
  if (limpiarBtn) limpiarBtn.onclick = limpiarFormulario;

  const cancelar = $('#cancelarEdicion');
  if (cancelar) cancelar.onclick = limpiarFormulario;

  const actualizarBtn = $('#actualizarLista');
  if (actualizarBtn) actualizarBtn.onclick = cargar;

  const limpiarFiltrosBtn = $('#limpiarFiltros');
  if (limpiarFiltrosBtn) limpiarFiltrosBtn.onclick = limpiarFiltros;

  const qInput = $('#q');
  if (qInput) qInput.oninput = e => { filtros.texto = e.target.value; paginaActual = 1; render(); };

  const pubSelect = $('#pub');
  if (pubSelect) pubSelect.onchange = e => { filtros.publicado = e.target.value; paginaActual = 1; render(); };

  const filasSelect = $('#filas');
  if (filasSelect) filasSelect.onchange = e => { filasPorPagina = Number(e.target.value) || 15; paginaActual = 1; render(); };

  $$('.cc-page-btn').forEach(btn => { btn.onclick = () => cambiarPagina(btn.dataset.page); });
  $$('.cc-edit').forEach(btn => { btn.onclick = () => editar(btn.dataset.id); });
  $$('.cc-pub').forEach(btn => { btn.onclick = () => cambiarPublicacion(btn.dataset.id); });
  $$('.cc-delete').forEach(btn => { btn.onclick = () => eliminar(btn.dataset.id); });
  $$('.cc-up').forEach(btn => { btn.onclick = () => moverLocal(btn.dataset.id, -1); });
  $$('.cc-down').forEach(btn => { btn.onclick = () => moverLocal(btn.dataset.id, 1); });

  const btnGuardarOrden = $('#guardarOrden');
  if (btnGuardarOrden) btnGuardarOrden.onclick = guardarOrden;

  const imagenInput = $('#imagen');
  if (imagenInput) imagenInput.onchange = e => {
    const file = e.target.files[0];
    const ayuda = $('#ayudaImagen');
    if (ayuda) ayuda.textContent = file ? file.name : (editId ? 'Deja vacío para conservar la foto actual.' : 'Selecciona una imagen de perfil.');
  };
}

if (ses) { cargar(); }
