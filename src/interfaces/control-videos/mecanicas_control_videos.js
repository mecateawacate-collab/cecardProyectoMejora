const ses = proteger();

let vids = [];
let editId = '';
let paginaActual = 1;
let filasPorPagina = 15;
let guardando = false;
let cargando = false;
let ordenPendiente = false;
let guardandoOrden = false;
let previewOgUrl = '';
let previewLinkActual = '';

const filtros = {
  texto: '',
  publicado: 'todos'
};

const opcionesFilas = [10, 15, 25, 50];
const usuarioSesion = () => ses?.nombre || ses?.user || '';

function valorVid(v, ...keys) {
  for (const key of keys) {
    if (v && v[key] !== undefined && v[key] !== null && v[key] !== '') return v[key];
  }
  return '';
}

function normalizarVideo(v) {
  const link = String(valorVid(v, 'link', 'Link', 'url', 'Url', 'videoUrl', 'VideoUrl'));
  const ogBackend = String(valorVid(v, 'ogImage', 'miniatura', 'OgImage', 'Miniatura'));
  const pubRaw = v?.esPublicado !== undefined ? v.esPublicado : valorVid(v, 'publicado', 'Publicado', 'publico', 'Publico');
  const esPub = interpretarPublicadoVideo(pubRaw);

  return {
    Id: String(valorVid(v, 'Id', 'id', 'idVideo', 'IdVideo')),
    Nombre: String(valorVid(v, 'nombre', 'Nombre')),
    Descripcion: String(valorVid(v, 'descripcion', 'Descripcion')),
    Link: link,
    Miniatura: obtenerMiniaturaVideo(link, ogBackend),
    Publicado: esPub ? 'SI' : 'NO',
    EsPublicado: esPub,
    Orden: Number(valorVid(v, 'orden', 'Orden') || 999),
    FechaCreacion: valorVid(v, 'fechaCreacion', 'FechaCreacion'),
    FechaEdicion: valorVid(v, 'fechaEdicion', 'FechaEdicion', 'fechaActualizacion', 'FechaActualizacion'),
    CreadoPor: String(valorVid(v, 'creadoPor', 'CreadoPor', 'creador', 'Creador'))
  };
}

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function esPublicado(v) {
  return Boolean(v && v.EsPublicado);
}

const esFiltroActivo = () => Boolean(filtros.texto.trim() || filtros.publicado !== 'todos');

function datosFiltrados() {
  const q = filtros.texto.trim().toLowerCase();
  return vids.filter(v => {
    const texto = [v.Nombre, v.Descripcion, v.Link, v.CreadoPor].join(' ').toLowerCase();
    const coincideTexto = !q || texto.includes(q);
    const coincidePublicado = filtros.publicado === 'todos' || v.Publicado === filtros.publicado;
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
  const total = vids.length;
  const publicados = vids.filter(esPublicado).length;
  const privados = total - publicados;
  return `
    <section class="cc-stats">
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-blue"><i class="fas fa-video"></i></span>
        <div><p>Total de videos</p><strong>${total}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-green"><i class="fas fa-globe"></i></span>
        <div><p>Visibles (True / Sí)</p><strong>${publicados}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-gray"><i class="fas fa-eye-slash"></i></span>
        <div><p>Ocultos (False / No)</p><strong>${privados}</strong></div>
      </article>
    </section>
  `;
}

function renderFormulario() {
  const item = editId ? vids.find(v => v.Id === editId) : null;
  const linkValor = previewLinkActual || item?.Link || '';
  const thumbPreview = previewOgUrl || (item ? item.Miniatura : '');

  return `
    <section class="cc-card cc-form-card" id="formularioPanel">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">${editId ? 'Editando video' : 'Nuevo video'}</p>
          <h2>${editId ? 'Editar video publicado' : 'Publicar nuevo video'}</h2>
          <p>Ingresa el nombre y el enlace del video. La miniatura (<code>og:image</code>) se obtiene automáticamente a partir del link sin ocupar almacenamiento en Drive.</p>
        </div>
        ${editId ? `<button type="button" id="cancelarEdicion" class="cc-btn cc-btn-soft"><i class="fas fa-xmark"></i> Cancelar edición</button>` : ''}
      </div>
      <form id="formVid" class="cc-form" novalidate>
        <div class="cc-form-main">
          <div class="cc-field">
            <label for="nombre">Nombre o título del video <span class="cc-req">*</span></label>
            <input id="nombre" class="cc-input" placeholder="Ej. Seminario de Arbitraje en Contrataciones del Estado" value="${safe(item?.Nombre || '')}">
          </div>

          <div class="cc-field">
            <label for="link">Link del video <span class="cc-req">*</span></label>
            <input id="link" type="url" class="cc-input" placeholder="https://www.youtube.com/watch?v=... o enlace del video" value="${safe(linkValor)}">
            <p id="ayudaLink" class="cc-help">Pega el enlace de YouTube, Facebook, Vimeo, TikTok o Drive para generar la miniatura <code>og:image</code> automáticamente.</p>
          </div>

          <div class="cc-field cc-field-full">
            <label for="descripcion">Descripción <span class="cc-opt">(opcional)</span></label>
            <textarea id="descripcion" class="cc-input" rows="3" placeholder="Breve descripción o resumen del video (opcional)...">${safe(item?.Descripcion || '')}</textarea>
          </div>

          <div class="cc-publish-note cc-field-full">
            <i class="fas fa-circle-info"></i>
            <span>${editId
              ? `Visibilidad actual: <strong>${esPublicado(item) ? 'Visible (True / Sí)' : 'Oculto (False / No)'}</strong>. Puedes alternar su estado desde la columna <strong>Publicado</strong> de la tabla.`
              : 'Por defecto la publicación será <strong>Visible (True / Sí)</strong>. Podrás cambiar su visibilidad a <strong>False / No</strong> en cualquier momento desde la tabla.'}</span>
          </div>
        </div>

        <div class="cc-preview-box" id="previewBoxVideo">
          <span class="cc-preview-label">Miniatura detectada (og:image)</span>
          ${thumbPreview
            ? `<div class="cc-preview-frame"><img src="${safe(thumbPreview)}" alt="Miniatura del video"><span class="cc-preview-play"><i class="fas fa-play"></i></span></div>`
            : `<div class="cc-preview-empty"><i class="fas fa-clapperboard"></i><p>Pega el link del video para previsualizar su miniatura <code>og:image</code></p></div>`}
        </div>

        <div class="cc-actions cc-field-full">
          <button type="button" id="limpiarForm" class="cc-btn cc-btn-soft"><i class="fas fa-broom"></i> Limpiar</button>
          <button type="submit" id="btnGuardar" class="cc-btn cc-btn-blue" ${guardando ? 'disabled' : ''}>
            <i class="fas ${guardando ? 'fa-spinner fa-spin' : 'fa-circle-play'}"></i>
            ${guardando ? 'Guardando...' : (editId ? 'Actualizar video' : 'Publicar video')}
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
          <p class="cc-eyebrow">Listado y ordenamiento</p>
          <h2>Videos registrados</h2>
          <p>Mostrando ${inicio}–${fin} de ${data.length}. Usa las flechas de la columna <strong>Orden</strong> y presiona <strong>Guardar orden</strong> para definir qué video aparece primero.</p>
        </div>
        <div class="cc-head-buttons">
          <button type="button" id="guardarOrdenTop" class="cc-btn cc-btn-green" ${!ordenPendiente || guardandoOrden ? 'hidden' : ''} ${guardandoOrden ? 'disabled' : ''}>
            <i class="fas fa-save"></i> ${guardandoOrden ? 'Guardando...' : 'Guardar orden'}
          </button>
          <button type="button" id="actualizarLista" class="cc-btn cc-btn-purple" ${cargando ? 'disabled' : ''}>
            <i class="fas fa-rotate-right"></i> ${cargando ? 'Cargando...' : 'Actualizar lista'}
          </button>
        </div>
      </div>

      ${ordenPendiente ? `
        <div class="cc-orden-aviso">
          <span><i class="fas fa-sort"></i> Hay cambios de orden pendientes por guardar. Presiona <strong>Guardar orden</strong> para confirmar la nueva secuencia.</span>
          <button type="button" id="guardarOrden" class="cc-btn cc-btn-green" ${guardandoOrden ? 'disabled' : ''}>
            <i class="fas fa-save"></i> ${guardandoOrden ? 'Guardando...' : 'Guardar orden'}
          </button>
        </div>
      ` : ''}

      <div class="cc-filter-grid">
        <div class="cc-field">
          <label for="q">Buscar video</label>
          <input id="q" class="cc-input" value="${safe(filtros.texto)}" placeholder="Nombre, descripción o link...">
        </div>
        <div class="cc-field">
          <label for="pub">Columna Publicado</label>
          <select id="pub" class="cc-input">
            <option value="todos" ${filtros.publicado === 'todos' ? 'selected' : ''}>Todos</option>
            <option value="SI" ${filtros.publicado === 'SI' ? 'selected' : ''}>Visible (True / Sí)</option>
            <option value="NO" ${filtros.publicado === 'NO' ? 'selected' : ''}>Oculto (False / No)</option>
          </select>
        </div>
        <div class="cc-field">
          <label for="filas">Filas</label>
          <select id="filas" class="cc-input">
            ${opcionesFilas.map(n => `<option value="${n}" ${filasPorPagina === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </div>
        <button type="button" id="limpiarFiltros" class="cc-btn cc-btn-outline"><i class="fas fa-filter-circle-xmark"></i> Limpiar filtros</button>
      </div>

      <div class="cc-pagination">
        <p>Total registrados: <strong>${vids.length}</strong></p>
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
  const bloqueadoOrden = esFiltroActivo();
  if (cargando) return `<section class="cc-table-card"><div class="cc-empty">Cargando videos...</div></section>`;
  if (!pagina.length) return `<section class="cc-table-card"><div class="cc-empty">No hay videos registrados con los filtros seleccionados.</div></section>`;
  return `
    <section class="cc-table-card">
      <div class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Miniatura (og:image)</th>
              <th>Nombre del video</th>
              <th>Descripción</th>
              <th>Publicado (True / False)</th>
              <th>Actualización</th>
              <th class="cc-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${pagina.map((item, i) => {
              const primero = i === 0 && paginaActual === 1;
              const ultimo = i === pagina.length - 1 && paginaActual === totalPaginas(data);
              const pub = esPublicado(item);
              return `
              <tr>
                <td>
                  <div class="cc-row-order">
                    <span class="cc-order-num">${item.Orden}</span>
                    <button type="button" class="cc-order-btn cc-up" data-id="${safe(item.Id)}" ${primero || bloqueadoOrden ? 'disabled' : ''} title="Subir posición"><i class="fas fa-arrow-up"></i></button>
                    <button type="button" class="cc-order-btn cc-down" data-id="${safe(item.Id)}" ${ultimo || bloqueadoOrden ? 'disabled' : ''} title="Bajar posición"><i class="fas fa-arrow-down"></i></button>
                  </div>
                </td>
                <td>
                  <a href="${safe(item.Link)}" target="_blank" rel="noopener noreferrer" class="cc-thumb-video-wrap" title="Abrir video">
                    ${item.Miniatura
                      ? `<img src="${safe(item.Miniatura)}" alt="${safe(item.Nombre)}" class="cc-thumb-video" loading="lazy">`
                      : `<img data-og-resolve="${safe(item.Link)}" data-id="${safe(item.Id)}" alt="${safe(item.Nombre)}" class="cc-thumb-video" hidden><div class="cc-no-img" data-og-fallback="${safe(item.Id)}"><i class="fas fa-circle-play"></i></div>`}
                    <span class="cc-thumb-play"><i class="fas fa-play"></i></span>
                  </a>
                </td>
                <td class="cc-title-cell">
                  <p>${safe(item.Nombre)}</p>
                  <a href="${safe(item.Link)}" target="_blank" rel="noopener noreferrer" class="cc-video-link-sub">${safe(item.Link.length > 52 ? item.Link.slice(0, 52) + '...' : item.Link)} ↗</a>
                </td>
                <td class="cc-desc-cell">
                  <span>${safe(item.Descripcion ? (item.Descripcion.length > 95 ? item.Descripcion.slice(0, 95) + '...' : item.Descripcion) : 'Sin descripción')}</span>
                </td>
                <td>
                  <button
                    type="button"
                    class="cc-pub-switch ${pub ? 'is-public' : 'is-private'} cc-pub"
                    data-id="${safe(item.Id)}"
                    title="Clic para cambiar entre Visible (True / Sí) y Oculto (False / No)"
                  >
                    <span class="cc-pub-dot"></span>
                    <span>${pub ? 'Sí · Visible' : 'No · Oculto'}</span>
                  </button>
                </td>
                <td>${safe(formatearFecha(item.FechaEdicion || item.FechaCreacion))}</td>
                <td>
                  <div class="cc-row-actions">
                    ${item.Link ? `<a href="${safe(item.Link)}" target="_blank" rel="noopener noreferrer" class="cc-small cc-view">Ver video</a>` : ''}
                    <button type="button" class="cc-small cc-edit" data-id="${safe(item.Id)}">Editar</button>
                    <button type="button" class="cc-small cc-pub" data-id="${safe(item.Id)}">${pub ? 'Ocultar' : 'Publicar'}</button>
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

function hidratarMiniaturasPendientes() {
  $$('img[data-og-resolve]').forEach(async img => {
    const link = img.getAttribute('data-og-resolve');
    const id = img.getAttribute('data-id');
    if (!link) return;
    const url = await resolverOgImageCliente(link);
    if (!url) return;
    const item = vids.find(v => v.Id === id);
    if (item) item.Miniatura = url;
    if (img.isConnected) {
      img.src = url;
      img.hidden = false;
      const fb = $(`[data-og-fallback="${id}"]`);
      if (fb) fb.hidden = true;
    }
  });
}

function render() {
  const data = datosFiltrados();
  layout('Videos CECARD', `
    <section class="cc-panel">
      <div class="cc-shell">
        <header class="cc-hero">
          <div>
            <a href="/control.html" class="cc-back"><i class="fas fa-arrow-left"></i> Volver al panel</a>
            <p class="cc-eyebrow">Capacitaciones · Panel interno</p>
            <h1>Control de videos</h1>
            <p>Publica enlaces de videos con miniatura automática (<code>og:image</code>), ordénalos y controla cuáles aparecen en la página de capacitaciones.</p>
          </div>
          <div class="cc-hero-actions">
            <button type="button" id="irNuevo" class="cc-btn cc-btn-blue"><i class="fas fa-plus"></i> Nuevo video</button>
            <button type="button" id="btnSalir" class="cc-btn cc-btn-pink"><i class="fas fa-right-from-bracket"></i> Cerrar sesión</button>
          </div>
        </header>
        <div id="mensajes"></div>
        ${resumen()}
        ${renderFormulario()}
        ${renderFiltros(data)}
        ${renderTabla(data)}
      </div>
    </section>
  `);
  bindEventos();
  hidratarMiniaturasPendientes();
}

function moverLocal(id, dir) {
  if (esFiltroActivo()) {
    mostrarMensaje('Para ordenar, limpia los filtros de búsqueda y muestra todos los videos.', 'error');
    return;
  }
  const data = datosFiltrados();
  const i = data.findIndex(v => v.Id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= data.length) return;

  [data[i], data[j]] = [data[j], data[i]];

  data.forEach((item, index) => {
    const original = vids.find(v => v.Id === item.Id);
    if (original) original.Orden = index + 1;
  });

  ordenPendiente = true;
  render();
  mostrarMensaje('Orden modificado. Presiona "Guardar orden" para confirmar.');
}

async function guardarOrden() {
  if (guardandoOrden || !ordenPendiente) return;
  const ordenes = [...vids]
    .sort((a, b) => a.Orden - b.Orden)
    .map((v, k) => ({ id: v.Id, orden: k + 1 }));

  try {
    guardandoOrden = true;
    render();
    const r = await videosOrdenBackend(ordenes);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el orden.');
    ordenPendiente = false;
    guardandoOrden = false;
    render();
    mostrarMensaje('Orden guardado correctamente.');
  } catch (e) {
    guardandoOrden = false;
    render();
    mostrarMensaje(e.message || 'Error al guardar el orden.', 'error');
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

function limpiarFormulario() {
  editId = '';
  previewOgUrl = '';
  previewLinkActual = '';
  render();
}

function limpiarFiltros() {
  filtros.texto = '';
  filtros.publicado = 'todos';
  paginaActual = 1;
  render();
}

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
  const item = vids.find(v => v.Id === id);
  previewLinkActual = item?.Link || '';
  previewOgUrl = item?.Miniatura || '';
  paginaActual = 1;
  render();
  setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

async function cargar() {
  if (cargando) return false;
  cargando = true;
  render();
  try {
    const r = await videosAdminListarBackend();
    const data = okData(r);
    vids = Array.isArray(data) ? data.map(normalizarVideo) : [];
    paginaActual = 1;
    ordenPendiente = false;
    cargando = false;
    render();
    return true;
  } catch (e) {
    cargando = false;
    render();
    mostrarMensaje(e.message || 'Error al cargar videos.', 'error');
    return false;
  }
}

async function guardar(e) {
  e.preventDefault();
  if (guardando) return;
  limpiarMensajes();

  const nombre = $('#nombre').value.trim();
  const link = $('#link').value.trim();
  const descripcion = $('#descripcion').value.trim();
  const estabaEditando = Boolean(editId);
  const itemActual = estabaEditando ? vids.find(v => v.Id === editId) : null;

  if (!nombre) {
    mostrarMensaje('El nombre del video es obligatorio.', 'error');
    $('#nombre')?.focus();
    return;
  }

  if (!link) {
    mostrarMensaje('El link del video es obligatorio.', 'error');
    $('#link')?.focus();
    return;
  }

  if (!/^https?:\/\/[^\s]+$/i.test(link)) {
    mostrarMensaje('Ingresa un link válido que inicie con http:// o https://.', 'error');
    $('#link')?.focus();
    return;
  }

  try {
    guardando = true;
    const boton = $('#btnGuardar');
    if (boton) {
      boton.disabled = true;
      boton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
    }

    const payload = {
      id: editId,
      nombre,
      link,
      descripcion,
      // Por defecto siempre se publica como visible ('SI' / true); al editar conserva su estado actual
      publicado: estabaEditando ? (itemActual?.Publicado || 'SI') : 'SI',
      creadoPor: usuarioSesion()
    };

    const r = await videoGuardarBackend(estabaEditando, payload);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el video.');

    editId = '';
    previewOgUrl = '';
    previewLinkActual = '';
    guardando = false;

    const recargada = await cargar();
    if (!recargada) {
      mostrarMensaje('Video guardado, pero no se pudo actualizar la lista. Pulsa Actualizar lista.', 'error');
      return;
    }
    mostrarMensaje(estabaEditando ? 'Video actualizado correctamente.' : 'Video publicado correctamente.');
  } catch (e) {
    guardando = false;
    const boton = $('#btnGuardar');
    if (boton) {
      boton.disabled = false;
      boton.innerHTML = `<i class="fas fa-circle-play"></i> ${editId ? 'Actualizar video' : 'Publicar video'}`;
    }
    if (e.uncertain) {
      mostrarMensaje('La operación puede haberse completado. Se actualizó la lista para verificar.', 'error');
      editId = '';
      previewOgUrl = '';
      previewLinkActual = '';
      await cargar();
      return;
    }
    mostrarMensaje(e.message || 'Error al guardar el video.', 'error');
  }
}

async function cambiarPublicacion(id) {
  const item = vids.find(v => v.Id === id);
  if (!item) return;
  const nuevoPublicado = esPublicado(item) ? 'NO' : 'SI';
  try {
    const r = await videoPublicarBackend(item.Id, nuevoPublicado);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo cambiar la visibilidad.');
    item.Publicado = nuevoPublicado;
    item.EsPublicado = nuevoPublicado === 'SI';
    item.FechaEdicion = new Date().toISOString();
    render();
    mostrarMensaje(nuevoPublicado === 'SI' ? 'Video marcado como Visible (True / Sí).' : 'Video marcado como Oculto (False / No).');
  } catch (e) {
    if (e.uncertain) {
      await cargar();
      mostrarMensaje('Estado actualizado (lista recargada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al cambiar la visibilidad.', 'error');
  }
}

async function eliminar(id) {
  const item = vids.find(v => v.Id === id);
  if (!item) return;
  if (!confirm(`¿Eliminar definitivamente el video "${item.Nombre}"?`)) return;
  try {
    const r = await videoEliminarBackend(item.Id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar el video.');
    vids = vids.filter(v => v.Id !== id);
    if (editId === id) {
      editId = '';
      previewOgUrl = '';
      previewLinkActual = '';
    }
    vids.sort((a, b) => a.Orden - b.Orden).forEach((v, idx) => {
      v.Orden = idx + 1;
    });
    if (vids.length) ordenPendiente = true;
    render();
    mostrarMensaje('Video eliminado. Presiona "Guardar orden" si deseas conservar la nueva numeración.');
  } catch (e) {
    if (e.uncertain) {
      if (editId === id) editId = '';
      await cargar();
      mostrarMensaje('Eliminación aplicada (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al eliminar el video.', 'error');
  }
}

let debouncePreviewTimer = null;
function actualizarVistaPreviaLink(linkValor) {
  previewLinkActual = linkValor;
  const box = $('#previewBoxVideo');
  if (!box) return;

  const trimmed = linkValor.trim();
  if (!trimmed) {
    previewOgUrl = '';
    box.innerHTML = `<span class="cc-preview-label">Miniatura detectada (og:image)</span><div class="cc-preview-empty"><i class="fas fa-clapperboard"></i><p>Pega el link del video para previsualizar su miniatura <code>og:image</code></p></div>`;
    return;
  }

  const directa = obtenerMiniaturaVideo(trimmed);
  if (directa) {
    previewOgUrl = directa;
    box.innerHTML = `<span class="cc-preview-label">Miniatura detectada (og:image)</span><div class="cc-preview-frame"><img src="${safe(directa)}" alt="Miniatura del video"><span class="cc-preview-play"><i class="fas fa-play"></i></span></div>`;
    return;
  }

  box.innerHTML = `<span class="cc-preview-label">Miniatura detectada (og:image)</span><div class="cc-preview-empty"><i class="fas fa-spinner fa-spin"></i><p>Obteniendo <code>og:image</code> del enlace...</p></div>`;

  clearTimeout(debouncePreviewTimer);
  debouncePreviewTimer = setTimeout(async () => {
    const resuelta = await resolverOgImageCliente(trimmed);
    if ($('#link')?.value.trim() !== trimmed) return;
    const currentBox = $('#previewBoxVideo');
    if (!currentBox) return;
    if (resuelta) {
      previewOgUrl = resuelta;
      currentBox.innerHTML = `<span class="cc-preview-label">Miniatura detectada (og:image)</span><div class="cc-preview-frame"><img src="${safe(resuelta)}" alt="Miniatura del video"><span class="cc-preview-play"><i class="fas fa-play"></i></span></div>`;
    } else {
      previewOgUrl = '';
      currentBox.innerHTML = `<span class="cc-preview-label">Miniatura detectada (og:image)</span><div class="cc-preview-empty"><i class="fas fa-circle-play"></i><p>El servidor extraerá <code>og:image</code> al publicar el video</p></div>`;
    }
  }, 350);
}

function bindEventos() {
  bindSalir();

  const irNuevo = $('#irNuevo');
  if (irNuevo) {
    irNuevo.onclick = () => {
      editId = '';
      previewOgUrl = '';
      previewLinkActual = '';
      render();
      setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };
  }

  const formVid = $('#formVid');
  if (formVid) formVid.onsubmit = guardar;

  const limpiarBtn = $('#limpiarForm');
  if (limpiarBtn) limpiarBtn.onclick = limpiarFormulario;

  const cancelar = $('#cancelarEdicion');
  if (cancelar) cancelar.onclick = limpiarFormulario;

  const actualizarBtn = $('#actualizarLista');
  if (actualizarBtn) actualizarBtn.onclick = cargar;

  const limpiarFiltrosBtn = $('#limpiarFiltros');
  if (limpiarFiltrosBtn) limpiarFiltrosBtn.onclick = limpiarFiltros;

  const linkInput = $('#link');
  if (linkInput) {
    linkInput.oninput = e => actualizarVistaPreviaLink(e.target.value);
  }

  const qInput = $('#q');
  if (qInput) {
    qInput.oninput = e => {
      filtros.texto = e.target.value;
      paginaActual = 1;
      render();
      const input = $('#q');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    };
  }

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

  const btnGuardarOrdenTop = $('#guardarOrdenTop');
  if (btnGuardarOrdenTop) btnGuardarOrdenTop.onclick = guardarOrden;
}

if (ses) { cargar(); }
