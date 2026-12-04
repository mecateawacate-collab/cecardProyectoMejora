const ses = proteger();

let convs = [];
let editId = '';
let paginaActual = 1;
let filasPorPagina = 15;
let guardando = false;
let cargando = false;
let ordenPendiente = false;
let guardandoOrden = false;
let previewDataUrl = '';
let previewNombre = '';

const filtros = {
  texto: '',
  publicado: 'todos'
};

const opcionesFilas = [10, 15, 25, 50];
const usuarioSesion = () => ses?.nombre || ses?.user || '';

function valorConv(c, ...keys) {
  for (const key of keys) {
    if (c && c[key] !== undefined && c[key] !== null && c[key] !== '') return c[key];
  }
  return '';
}

function normalizarConvenio(c) {
  const imgId = String(valorConv(c, 'imgId', 'ImgId', 'imagenId', 'ImagenId'));
  const imgRaw = String(valorConv(c, 'imgUrl', 'ImgUrl', 'imagenUrl', 'ImagenUrl', 'img', 'Img'));
  const pubRaw = c?.esPublicado !== undefined ? c.esPublicado : valorConv(c, 'publicado', 'Publicado', 'publico', 'Publico');
  const esPub = interpretarPublicado(pubRaw);

  return {
    Id: String(valorConv(c, 'Id', 'id', 'idConvenio', 'IdConvenio')),
    Nombre: String(valorConv(c, 'nombre', 'Nombre')),
    Descripcion: String(valorConv(c, 'descripcion', 'Descripcion')),
    ImgUrl: urlImagenConvenio(imgRaw, imgId),
    ImgId: imgId,
    Publicado: esPub ? 'SI' : 'NO',
    EsPublicado: esPub,
    Orden: Number(valorConv(c, 'orden', 'Orden') || 999),
    FechaCreacion: valorConv(c, 'fechaCreacion', 'FechaCreacion'),
    FechaEdicion: valorConv(c, 'fechaEdicion', 'FechaEdicion', 'fechaActualizacion', 'FechaActualizacion'),
    CreadoPor: String(valorConv(c, 'creadoPor', 'CreadoPor', 'creador', 'Creador'))
  };
}

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function esPublicado(c) {
  return Boolean(c && c.EsPublicado);
}

const esFiltroActivo = () => Boolean(filtros.texto.trim() || filtros.publicado !== 'todos');

function datosFiltrados() {
  const q = filtros.texto.trim().toLowerCase();
  return convs.filter(c => {
    const texto = [c.Nombre, c.Descripcion, c.CreadoPor].join(' ').toLowerCase();
    const coincideTexto = !q || texto.includes(q);
    const coincidePublicado = filtros.publicado === 'todos' || c.Publicado === filtros.publicado;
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
  const total = convs.length;
  const publicados = convs.filter(esPublicado).length;
  const privados = total - publicados;
  return `
    <section class="cc-stats">
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-purple"><i class="fas fa-handshake"></i></span>
        <div><p>Total de convenios</p><strong>${total}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-green"><i class="fas fa-globe"></i></span>
        <div><p>Públicos (Sí / True)</p><strong>${publicados}</strong></div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-gray"><i class="fas fa-lock"></i></span>
        <div><p>Privados (No / False)</p><strong>${privados}</strong></div>
      </article>
    </section>
  `;
}

function renderFormulario() {
  const item = editId ? convs.find(c => c.Id === editId) : null;
  const imgPreview = previewDataUrl || item?.ImgUrl || '';
  return `
    <section class="cc-card cc-form-card" id="formularioPanel">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">${editId ? 'Editando convenio' : 'Nuevo convenio'}</p>
          <h2>${editId ? 'Editar convenio institucional' : 'Publicar nuevo convenio'}</h2>
          <p>Ingresa el nombre y sube la imagen del convenio. La descripción es opcional y por defecto se publicará automáticamente en la web.</p>
        </div>
        ${editId ? `<button type="button" id="cancelarEdicion" class="cc-btn cc-btn-soft"><i class="fas fa-xmark"></i> Cancelar edición</button>` : ''}
      </div>
      <form id="formConv" class="cc-form" novalidate>
        <div class="cc-form-main">
          <div class="cc-field">
            <label for="nombre">Nombre o título del convenio <span class="cc-req">*</span></label>
            <input id="nombre" class="cc-input" placeholder="Ej. Convenio de Cooperación Interinstitucional con el CIP" value="${safe(item?.Nombre || '')}">
          </div>

          <div class="cc-field">
            <label for="imagen">Imagen del convenio ${editId ? '(opcional si ya tiene imagen)' : '<span class="cc-req">*</span>'}</label>
            <input id="imagen" type="file" accept="image/*" class="cc-file">
            <p id="ayudaImagen" class="cc-help">${previewNombre ? `Archivo seleccionado: ${safe(previewNombre)}` : (editId && item?.ImgUrl ? 'Ya cuenta con una imagen en Drive. Selecciona otra solo si deseas reemplazarla.' : 'Formatos recomendados: JPG, PNG o WEBP (se guardará en la carpeta convenios de Drive).')}</p>
          </div>

          <div class="cc-field cc-field-full">
            <label for="descripcion">Descripción <span class="cc-opt">(opcional)</span></label>
            <textarea id="descripcion" class="cc-input" rows="3" placeholder="Agrega una breve descripción sobre el convenio si lo deseas...">${safe(item?.Descripcion || '')}</textarea>
          </div>

          <div class="cc-publish-note cc-field-full">
            <i class="fas fa-circle-info"></i>
            <span>${editId
              ? `Estado actual: <strong>${esPublicado(item) ? 'Público (Sí / True)' : 'Privado (No / False)'}</strong>. Puedes alternar si es público o privado directamente en la columna <strong>Publicado</strong> de la tabla.`
              : 'Por defecto este convenio se publicará como <strong>Público (Sí / True)</strong>. Luego podrás cambiar si es público o privado en la columna <strong>Publicado</strong>.'}</span>
          </div>
        </div>

        <div class="cc-preview-box">
          <span class="cc-preview-label">Vista previa de la imagen</span>
          ${imgPreview
            ? `<div class="cc-preview-frame"><img src="${safe(imgPreview)}" alt="Vista previa del convenio"></div>`
            : `<div class="cc-preview-empty"><i class="fas fa-image"></i><p>Selecciona una imagen para ver cómo lucirá el convenio</p></div>`}
        </div>

        <div class="cc-actions cc-field-full">
          <button type="button" id="limpiarForm" class="cc-btn cc-btn-soft"><i class="fas fa-broom"></i> Limpiar</button>
          <button type="submit" id="btnGuardar" class="cc-btn cc-btn-green" ${guardando ? 'disabled' : ''}>
            <i class="fas ${guardando ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}"></i>
            ${guardando ? 'Guardando...' : (editId ? 'Actualizar convenio' : 'Publicar convenio')}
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
          <h2>Convenios registrados</h2>
          <p>Mostrando ${inicio}–${fin} de ${data.length}. Usa las flechas de la columna <strong>Orden</strong> (igual que en Laudos) y presiona <strong>Guardar orden</strong> para confirmar la posición en la web.</p>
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
          <span><i class="fas fa-sort"></i> Hay cambios de orden pendientes por guardar. Presiona <strong>Guardar orden</strong> para aplicar la nueva secuencia.</span>
          <button type="button" id="guardarOrden" class="cc-btn cc-btn-green" ${guardandoOrden ? 'disabled' : ''}>
            <i class="fas fa-save"></i> ${guardandoOrden ? 'Guardando...' : 'Guardar orden'}
          </button>
        </div>
      ` : ''}

      <div class="cc-filter-grid">
        <div class="cc-field">
          <label for="q">Buscar convenio</label>
          <input id="q" class="cc-input" value="${safe(filtros.texto)}" placeholder="Nombre o descripción del convenio...">
        </div>
        <div class="cc-field">
          <label for="pub">Columna Publicado</label>
          <select id="pub" class="cc-input">
            <option value="todos" ${filtros.publicado === 'todos' ? 'selected' : ''}>Todos</option>
            <option value="SI" ${filtros.publicado === 'SI' ? 'selected' : ''}>Sí · Público (true)</option>
            <option value="NO" ${filtros.publicado === 'NO' ? 'selected' : ''}>No · Privado (false)</option>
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
        <p>Total registrados: <strong>${convs.length}</strong></p>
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
  if (cargando) return `<section class="cc-table-card"><div class="cc-empty">Cargando convenios...</div></section>`;
  if (!pagina.length) return `<section class="cc-table-card"><div class="cc-empty">No hay convenios registrados con los filtros seleccionados.</div></section>`;
  return `
    <section class="cc-table-card">
      <div class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Imagen</th>
              <th>Nombre del convenio</th>
              <th>Descripción</th>
              <th>Publicado (Sí / No)</th>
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
                  ${item.ImgUrl
                    ? `<a href="${safe(item.ImgUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir imagen"><img src="${safe(item.ImgUrl)}" alt="${safe(item.Nombre)}" class="cc-thumb-conv" loading="lazy"></a>`
                    : `<div class="cc-no-img"><i class="fas fa-image"></i></div>`}
                </td>
                <td class="cc-title-cell">
                  <p>${safe(item.Nombre)}</p>
                  <span>${item.CreadoPor ? `Por ${safe(item.CreadoPor)}` : 'Convenio institucional'}</span>
                </td>
                <td class="cc-desc-cell">
                  <span>${safe(item.Descripcion ? (item.Descripcion.length > 100 ? item.Descripcion.slice(0, 100) + '...' : item.Descripcion) : 'Sin descripción')}</span>
                </td>
                <td>
                  <button
                    type="button"
                    class="cc-pub-switch ${pub ? 'is-public' : 'is-private'} cc-pub"
                    data-id="${safe(item.Id)}"
                    title="Clic para cambiar entre Público (Sí/True) y Privado (No/False)"
                  >
                    <span class="cc-pub-dot"></span>
                    <span>${pub ? 'Sí · Público' : 'No · Privado'}</span>
                  </button>
                </td>
                <td>${safe(formatearFecha(item.FechaEdicion || item.FechaCreacion))}</td>
                <td>
                  <div class="cc-row-actions">
                    ${item.ImgUrl ? `<a href="${safe(item.ImgUrl)}" target="_blank" rel="noopener noreferrer" class="cc-small cc-view">Imagen</a>` : ''}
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

function render() {
  const data = datosFiltrados();
  layout('Convenios CECARD', `
    <section class="cc-panel">
      <div class="cc-shell">
        <header class="cc-hero">
          <div>
            <a href="/control.html" class="cc-back"><i class="fas fa-arrow-left"></i> Volver al panel</a>
            <p class="cc-eyebrow">Capacitaciones · Panel interno</p>
            <h1>Control de convenios</h1>
            <p>Publica imágenes de convenios institucionales, ordénalos y controla cuáles aparecen en la página de capacitaciones.</p>
          </div>
          <div class="cc-hero-actions">
            <button type="button" id="irNuevo" class="cc-btn cc-btn-green"><i class="fas fa-plus"></i> Nuevo convenio</button>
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
}

function moverLocal(id, dir) {
  if (esFiltroActivo()) {
    mostrarMensaje('Para ordenar, limpia los filtros de búsqueda y muestra todos los convenios.', 'error');
    return;
  }
  const data = datosFiltrados();
  const i = data.findIndex(c => c.Id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= data.length) return;

  [data[i], data[j]] = [data[j], data[i]];

  data.forEach((item, index) => {
    const original = convs.find(c => c.Id === item.Id);
    if (original) original.Orden = index + 1;
  });

  ordenPendiente = true;
  render();
  mostrarMensaje('Orden modificado. Presiona "Guardar orden" para confirmar.');
}

async function guardarOrden() {
  if (guardandoOrden || !ordenPendiente) return;
  const ordenes = [...convs]
    .sort((a, b) => a.Orden - b.Orden)
    .map((c, k) => ({ id: c.Id, orden: k + 1 }));

  try {
    guardandoOrden = true;
    render();
    const r = await conveniosOrdenBackend(ordenes);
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
  previewDataUrl = '';
  previewNombre = '';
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
  previewDataUrl = '';
  previewNombre = '';
  paginaActual = 1;
  render();
  setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

async function cargar() {
  if (cargando) return false;
  cargando = true;
  render();
  try {
    const r = await conveniosAdminListarBackend();
    const data = okData(r);
    convs = Array.isArray(data) ? data.map(normalizarConvenio) : [];
    paginaActual = 1;
    ordenPendiente = false;
    cargando = false;
    render();
    return true;
  } catch (e) {
    cargando = false;
    render();
    mostrarMensaje(e.message || 'Error al cargar convenios.', 'error');
    return false;
  }
}

async function guardar(e) {
  e.preventDefault();
  if (guardando) return;
  limpiarMensajes();

  const nombre = $('#nombre').value.trim();
  const descripcion = $('#descripcion').value.trim();
  const imagenFile = $('#imagen').files[0];
  const estabaEditando = Boolean(editId);
  const itemActual = estabaEditando ? convs.find(c => c.Id === editId) : null;

  if (!nombre) {
    mostrarMensaje('El nombre del convenio es obligatorio.', 'error');
    $('#nombre')?.focus();
    return;
  }

  if (!estabaEditando && !imagenFile) {
    mostrarMensaje('La imagen del convenio es obligatoria.', 'error');
    $('#imagen')?.focus();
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
      descripcion,
      // Por defecto al crear siempre se publica ('SI'); al editar conserva su estado actual
      publicado: estabaEditando ? (itemActual?.Publicado || 'SI') : 'SI',
      creadoPor: usuarioSesion()
    };

    if (imagenFile) {
      const archivo = await fileBase64(imagenFile);
      if (archivo) {
        payload.imagenNombre = archivo.nombre;
        payload.imagenMimeType = archivo.mimeType;
        payload.imagenBase64 = archivo.base64;
      }
    }

    const r = await convenioGuardarBackend(estabaEditando, payload);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar el convenio.');

    editId = '';
    previewDataUrl = '';
    previewNombre = '';
    guardando = false;

    const recargada = await cargar();
    if (!recargada) {
      mostrarMensaje('Convenio guardado, pero no se pudo actualizar la lista. Pulsa Actualizar lista.', 'error');
      return;
    }
    mostrarMensaje(estabaEditando ? 'Convenio actualizado correctamente.' : 'Convenio publicado correctamente.');
  } catch (e) {
    guardando = false;
    const boton = $('#btnGuardar');
    if (boton) {
      boton.disabled = false;
      boton.innerHTML = `<i class="fas fa-cloud-arrow-up"></i> ${editId ? 'Actualizar convenio' : 'Publicar convenio'}`;
    }
    if (e.uncertain) {
      mostrarMensaje('La operación puede haberse completado. Se actualizó la lista para verificar.', 'error');
      editId = '';
      previewDataUrl = '';
      previewNombre = '';
      await cargar();
      return;
    }
    mostrarMensaje(e.message || 'Error al guardar el convenio.', 'error');
  }
}

async function cambiarPublicacion(id) {
  const item = convs.find(c => c.Id === id);
  if (!item) return;
  const nuevoPublicado = esPublicado(item) ? 'NO' : 'SI';
  try {
    const r = await convenioPublicarBackend(item.Id, nuevoPublicado);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo cambiar el estado de publicación.');
    item.Publicado = nuevoPublicado;
    item.EsPublicado = nuevoPublicado === 'SI';
    item.FechaEdicion = new Date().toISOString();
    render();
    mostrarMensaje(nuevoPublicado === 'SI' ? 'Convenio marcado como Público (Sí / True).' : 'Convenio marcado como Privado (No / False).');
  } catch (e) {
    if (e.uncertain) {
      await cargar();
      mostrarMensaje('Estado actualizado (lista recargada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al cambiar la publicación.', 'error');
  }
}

async function eliminar(id) {
  const item = convs.find(c => c.Id === id);
  if (!item) return;
  if (!confirm(`¿Eliminar definitivamente el convenio "${item.Nombre}"?`)) return;
  try {
    const r = await convenioEliminarBackend(item.Id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar el convenio.');
    convs = convs.filter(c => c.Id !== id);
    if (editId === id) {
      editId = '';
      previewDataUrl = '';
      previewNombre = '';
    }
    // Reenumerar orden como en Laudos
    convs.sort((a, b) => a.Orden - b.Orden).forEach((c, idx) => {
      c.Orden = idx + 1;
    });
    if (convs.length) ordenPendiente = true;
    render();
    mostrarMensaje('Convenio eliminado. Presiona "Guardar orden" si deseas conservar la nueva numeración.');
  } catch (e) {
    if (e.uncertain) {
      if (editId === id) editId = '';
      await cargar();
      mostrarMensaje('Eliminación aplicada (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al eliminar el convenio.', 'error');
  }
}

function bindEventos() {
  bindSalir();

  const irNuevo = $('#irNuevo');
  if (irNuevo) {
    irNuevo.onclick = () => {
      editId = '';
      previewDataUrl = '';
      previewNombre = '';
      render();
      setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };
  }

  const formConv = $('#formConv');
  if (formConv) formConv.onsubmit = guardar;

  const limpiarBtn = $('#limpiarForm');
  if (limpiarBtn) limpiarBtn.onclick = limpiarFormulario;

  const cancelar = $('#cancelarEdicion');
  if (cancelar) cancelar.onclick = limpiarFormulario;

  const actualizarBtn = $('#actualizarLista');
  if (actualizarBtn) actualizarBtn.onclick = cargar;

  const limpiarFiltrosBtn = $('#limpiarFiltros');
  if (limpiarFiltrosBtn) limpiarFiltrosBtn.onclick = limpiarFiltros;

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

  const imagenInput = $('#imagen');
  if (imagenInput) {
    imagenInput.onchange = e => {
      const file = e.target.files[0];
      if (!file) {
        previewDataUrl = '';
        previewNombre = '';
        return;
      }
      previewNombre = file.name;
      const ayuda = $('#ayudaImagen');
      if (ayuda) ayuda.textContent = `Archivo seleccionado: ${file.name}`;
      const reader = new FileReader();
      reader.onload = ev => {
        previewDataUrl = String(ev.target?.result || '');
        const box = $('.cc-preview-box');
        if (box && previewDataUrl) {
          box.innerHTML = `<span class="cc-preview-label">Vista previa de la imagen</span><div class="cc-preview-frame"><img src="${safe(previewDataUrl)}" alt="Vista previa"></div>`;
        }
      };
      reader.readAsDataURL(file);
    };
  }
}

if (ses) { cargar(); }
