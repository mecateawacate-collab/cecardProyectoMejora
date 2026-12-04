const ses = proteger();

let regs = [];
let editId = '';
let paginaActual = 1;
let filasPorPagina = 15;
let guardando = false;
let cargando = false;
let ordenPendiente = false;
let guardandoOrden = false;

const filtros = {
  texto: '',
  anio: 'todos',
  publicado: 'todos'
};

const opcionesFilas = [10, 15, 25, 50];
const usuarioSesion = () => ses?.nombre || ses?.user || '';

function valorReg(r, ...keys) {
  for (const key of keys) {
    if (r && r[key] !== undefined && r[key] !== null && r[key] !== '') return r[key];
  }
  return '';
}

function normalizarReglamento(r) {
  return {
    Id: String(valorReg(r, 'id', 'Id', 'idReglamento', 'IdReglamento')),
    Nombre: String(valorReg(r, 'nombre', 'Nombre')),
    Anio: String(valorReg(r, 'anio', 'Anio', 'año', 'Año') || new Date().getFullYear()),
    Descripcion: String(valorReg(r, 'descripcion', 'Descripcion')),
    PdfUrl: String(valorReg(r, 'pdfUrl', 'PdfUrl', 'pdf', 'Pdf', 'img', 'Img')),
    PdfId: String(valorReg(r, 'pdfId', 'PdfId', 'imgId', 'ImgId')),
    Publicado: String(valorReg(r, 'publicado', 'Publicado') || 'SI').toUpperCase(),
    Orden: Number(valorReg(r, 'orden', 'Orden') || 999),
    FechaCreacion: valorReg(r, 'fechaCreacion', 'FechaCreacion'),
    FechaEdicion: valorReg(r, 'fechaEdicion', 'FechaEdicion'),
    CreadoPor: String(valorReg(r, 'creador', 'Creador', 'creadoPor', 'CreadoPor'))
  };
}

function esPublicado(r) {
  return String(r.Publicado || '').toUpperCase() === 'SI';
}

function clasePublicado(valor) {
  return String(valor || '').toUpperCase() === 'SI'
    ? 'cc-badge cc-badge-green'
    : 'cc-badge cc-badge-gray';
}

function aniosDisponibles() {
  return [...new Set(regs.map(r => String(r.Anio || '').trim()).filter(Boolean))]
    .sort((a, b) => Number(b) - Number(a));
}

const esFiltroActivo = () => filtros.texto.trim() || filtros.anio !== 'todos' || filtros.publicado !== 'todos';

function datosFiltrados() {
  const q = filtros.texto.trim().toLowerCase();
  return regs.filter(r => {
    const texto = [r.Nombre, r.Descripcion, r.Anio].join(' ').toLowerCase();
    const coincideTexto = !q || texto.includes(q);
    const coincideAnio = filtros.anio === 'todos' || String(r.Anio) === String(filtros.anio);
    const coincidePublicado = filtros.publicado === 'todos' || r.Publicado === filtros.publicado;
    return coincideTexto && coincideAnio && coincidePublicado;
  }).sort((a, b) => a.Orden - b.Orden || Number(b.Anio) - Number(a.Anio) || a.Nombre.localeCompare(b.Nombre, 'es'));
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
  const total = regs.length;
  const publicados = regs.filter(esPublicado).length;
  const ocultos = total - publicados;
  const anios = aniosDisponibles().length;
  return `
    <section class="cc-stats">
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-purple"><i class="fas fa-file-pdf"></i></span>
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
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-pink"><i class="fas fa-calendar-alt"></i></span>
        <div><p>Años</p><strong>${anios}</strong></div>
      </article>
    </section>
  `;
}

function renderFormulario() {
  const item = editId ? regs.find(r => r.Id === editId) : null;
  return `
    <section class="cc-card cc-form-card" id="formularioPanel">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">${editId ? 'Editando reglamento' : 'Nuevo reglamento'}</p>
          <h2>${editId ? 'Editar reglamento' : 'Publicar nuevo reglamento'}</h2>
          <p>Adjunta el PDF del reglamento. Se guardará en Drive y aparecerá en la sección de reglamentos del sitio.</p>
        </div>
        ${editId ? `<button type="button" id="cancelarEdicion" class="cc-btn cc-btn-soft"><i class="fas fa-xmark"></i> Cancelar</button>` : ''}
      </div>
      <form id="formReg" class="cc-form">
        <div class="cc-field">
          <label for="nombre">Nombre del reglamento *</label>
          <input id="nombre" class="cc-input" placeholder="Ej. Reglamento de Conciliación CECARD" value="${safe(item?.Nombre || '')}">
        </div>
        <div class="cc-field">
          <label for="anio">Año *</label>
          <input id="anio" class="cc-input" type="number" min="2000" max="2099" placeholder="${new Date().getFullYear()}" value="${safe(item?.Anio || String(new Date().getFullYear()))}">
        </div>
        <div class="cc-field">
          <label for="publicado">Mostrar en la web</label>
          <select id="publicado" class="cc-input">
            <option value="SI" ${(!item || item.Publicado === 'SI') ? 'selected' : ''}>Sí, publicar</option>
            <option value="NO" ${(item && item.Publicado === 'NO') ? 'selected' : ''}>No, guardar oculto</option>
          </select>
        </div>
        <div class="cc-field cc-field-full">
          <label for="descripcion">Descripción</label>
          <textarea id="descripcion" class="cc-input" rows="3" placeholder="Breve descripción del reglamento...">${safe(item?.Descripcion || '')}</textarea>
        </div>
        <div class="cc-field cc-field-full">
          <label for="pdf">Archivo PDF ${editId ? '(opcional si ya existe)' : '*'}</label>
          <input id="pdf" type="file" accept="application/pdf,.pdf" class="cc-file">
          <p id="ayudaPdf" class="cc-help">${editId && item?.PdfUrl ? `PDF actual: <a href="${safe(item.PdfUrl)}" target="_blank" class="cc-link">Ver PDF actual</a>. Sube uno nuevo para reemplazarlo.` : 'Selecciona el archivo PDF del reglamento.'}</p>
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
  const anios = aniosDisponibles();
  const total = totalPaginas(data);
  const inicio = data.length ? ((paginaActual - 1) * filasPorPagina) + 1 : 0;
  const fin = Math.min(paginaActual * filasPorPagina, data.length);
  return `
    <section class="cc-card">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">Listado</p>
          <h2>Reglamentos registrados</h2>
          <p>Mostrando ${inicio}–${fin} de ${data.length}. Total: ${regs.length}.</p>
        </div>
        <button type="button" id="actualizarLista" class="cc-btn cc-btn-purple" ${cargando ? 'disabled' : ''}>
          <i class="fas fa-rotate-right"></i> ${cargando ? 'Cargando...' : 'Actualizar lista'}
        </button>
      </div>
      <div class="cc-year-chips">
        <button type="button" class="cc-chip ${filtros.anio === 'todos' ? 'active' : ''}" data-anio="todos">Todos</button>
        ${anios.map(a => `<button type="button" class="cc-chip ${String(filtros.anio) === String(a) ? 'active' : ''}" data-anio="${safe(a)}">${safe(a)}</button>`).join('')}
      </div>
      <div class="cc-filter-grid">
        <div class="cc-field">
          <label for="q">Buscar</label>
          <input id="q" class="cc-input" value="${safe(filtros.texto)}" placeholder="Nombre, descripción...">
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
        <p>Año: <strong>${filtros.anio === 'todos' ? 'Todos' : safe(filtros.anio)}</strong></p>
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
  if (cargando) return `<section class="cc-table-card"><div class="cc-empty">Cargando reglamentos...</div></section>`;
  if (!pagina.length) return `<section class="cc-table-card"><div class="cc-empty">No hay reglamentos para los filtros seleccionados.</div></section>`;
  return `
    <section class="cc-table-card">
      <div class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Nombre</th>
              <th>Año</th>
              <th>Descripción</th>
              <th>PDF</th>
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
                <td class="cc-title-cell"><p>${safe(item.Nombre)}</p></td>
                <td>${safe(item.Anio || '—')}</td>
                <td><span>${safe(item.Descripcion ? item.Descripcion.slice(0, 80) + (item.Descripcion.length > 80 ? '...' : '') : '—')}</span></td>
                <td>
                  ${item.PdfUrl
                    ? `<a href="${safe(item.PdfUrl)}" target="_blank" rel="noopener noreferrer" class="cc-link">Ver PDF</a>`
                    : `<span class="cc-muted">Sin PDF</span>`}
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
  layout('Reglamentos CECARD', `
    <section class="cc-panel">
      <div class="cc-shell">
        <header class="cc-hero">
          <div>
            <a href="/control.html" class="cc-back"><i class="fas fa-arrow-left"></i> Volver al panel</a>
            <p class="cc-eyebrow">Panel interno</p>
            <h1>Control de reglamentos</h1>
            <p>Publica y administra los reglamentos PDF visibles en la página de capacitaciones.</p>
          </div>
          <div class="cc-hero-actions">
            <button type="button" id="irNuevo" class="cc-btn cc-btn-pink"><i class="fas fa-plus"></i> Nuevo reglamento</button>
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
    mostrarMensaje('Para ordenar, limpia los filtros y muestra todos los reglamentos.', 'error');
    return;
  }
  const data = datosFiltrados();
  const i = data.findIndex(r => r.Id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= data.length) return;
  [data[i], data[j]] = [data[j], data[i]];
  data.forEach((item, index) => {
    const original = regs.find(r => r.Id === item.Id);
    if (original) original.Orden = index + 1;
  });
  ordenPendiente = true;
  mostrarMensaje('Orden modificado. Pulsa Guardar orden para confirmar.');
  render();
}

async function guardarOrden() {
  if (guardandoOrden || !ordenPendiente) return;
  const ordenes = [...regs].sort((a, b) => a.Orden - b.Orden).map((r, k) => ({ id: r.Id, orden: k + 1 }));
  try {
    guardandoOrden = true;
    render();
    const r = await reglamentosOrdenBackend(ordenes);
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
function limpiarFormulario() { editId = ''; render(); }
function limpiarFiltros() { filtros.texto = ''; filtros.anio = 'todos'; filtros.publicado = 'todos'; paginaActual = 1; render(); }

function cambiarPagina(modo) {
  const data = datosFiltrados();
  const total = totalPaginas(data);
  if (modo === 'first') paginaActual = 1;
  if (modo === 'prev') paginaActual = Math.max(1, paginaActual - 1);
  if (modo === 'next') paginaActual = Math.min(total, paginaActual + 1);
  if (modo === 'last') paginaActual = total;
  render();
}

function editar(id) {
  editId = id;
  paginaActual = 1;
  render();
  setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

async function cargar() {
  if (cargando) return false;
  cargando = true;
  render();
  try {
    const r = await reglamentosAdminListarBackend();
    const data = okData(r);
    regs = Array.isArray(data) ? data.map(normalizarReglamento) : [];
    paginaActual = 1;
    ordenPendiente = false;
    cargando = false;
    render();
    return true;
  } catch (e) {
    cargando = false;
    render();
    mostrarMensaje(e.message || 'Error al cargar reglamentos.', 'error');
    return false;
  }
}

async function guardar(e) {
  e.preventDefault();
  if (guardando) return;
  limpiarMensajes();

  const nombre = $('#nombre').value.trim();
  const anio = $('#anio').value.trim();
  if (!nombre) { mostrarMensaje('Ingresa el nombre del reglamento.', 'error'); return; }
  if (!anio) { mostrarMensaje('Ingresa el año del reglamento.', 'error'); return; }

  const pdfFile = $('#pdf').files[0];
  const estabaEditando = Boolean(editId);

  if (!estabaEditando && !pdfFile) { mostrarMensaje('Adjunta el PDF del reglamento.', 'error'); return; }

  try {
    guardando = true;
    const boton = $('#btnGuardar');
    if (boton) { boton.disabled = true; boton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...'; }

    const payload = {
      id: editId,
      nombre,
      anio,
      descripcion: $('#descripcion').value.trim(),
      publicado: $('#publicado').value,
      creadoPor: usuarioSesion()
    };

    if (pdfFile) {
      const archivo = await fileBase64(pdfFile);
      if (archivo) {
        payload.pdfNombre = archivo.nombre;
        payload.pdfMimeType = archivo.mimeType;
        payload.pdfBase64 = archivo.base64;
      }
    }

    const r = await reglamentoGuardarBackend(estabaEditando, payload);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el reglamento.');

    editId = '';
    guardando = false;

    const recargada = await cargar();
    if (!recargada) {
      mostrarMensaje('Reglamento guardado, pero no se pudo actualizar la lista. Pulse Actualizar lista.', 'error');
      return;
    }
    mostrarMensaje(estabaEditando ? 'Reglamento actualizado correctamente.' : 'Reglamento publicado correctamente.');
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
    mostrarMensaje(e.message || 'Error al guardar el reglamento.', 'error');
  }
}

async function cambiarPublicacion(id) {
  const item = regs.find(r => r.Id === id);
  if (!item) return;
  const nuevo = esPublicado(item) ? 'NO' : 'SI';
  try {
    const r = await reglamentoPublicarBackend(item.Id, nuevo);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo cambiar la publicación.');
    item.Publicado = nuevo;
    render();
    mostrarMensaje(nuevo === 'SI' ? 'Reglamento publicado.' : 'Reglamento ocultado.');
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
  const item = regs.find(r => r.Id === id);
  if (!item) return;
  if (!confirm(`¿Eliminar el reglamento "${item.Nombre}"?`)) return;
  try {
    const r = await reglamentoEliminarBackend(item.Id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar el reglamento.');
    regs = regs.filter(r => r.Id !== id);
    if (editId === id) editId = '';
    render();
    mostrarMensaje('Reglamento eliminado correctamente.');
  } catch (e) {
    if (e.uncertain) {
      if (editId === id) editId = '';
      await cargar();
      mostrarMensaje('Eliminación aplicada (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al eliminar el reglamento.', 'error');
  }
}

function bindEventos() {
  bindSalir();

  const irNuevo = $('#irNuevo');
  if (irNuevo) irNuevo.onclick = () => { editId = ''; render(); setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };

  const formReg = $('#formReg');
  if (formReg) formReg.onsubmit = guardar;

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

  $$('.cc-chip').forEach(btn => {
    btn.onclick = () => { filtros.anio = btn.dataset.anio || 'todos'; paginaActual = 1; render(); };
  });

  const pdfInput = $('#pdf');
  if (pdfInput) pdfInput.onchange = e => {
    const file = e.target.files[0];
    const ayuda = $('#ayudaPdf');
    if (ayuda) ayuda.textContent = file ? file.name : (editId ? 'Sube uno nuevo para reemplazar el actual.' : 'Selecciona el PDF del reglamento.');
  };
}

if (ses) { cargar(); }
