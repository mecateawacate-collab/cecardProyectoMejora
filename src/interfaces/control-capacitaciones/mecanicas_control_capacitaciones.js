const ses = proteger();

let caps = [];
let editId = '';
let paginaActual = 1;
let filasPorPagina = 15;
let guardando = false;
let cargando = false;

const filtros = {
  texto: '',
  anio: 'todos',
  estado: 'todos',
  publicado: 'todos'
};

const opcionesFilas = [10, 15, 25, 50, 100];

const usuarioSesion = () => ses?.nombre || ses?.user || '';

function valorCap(c, ...keys) {
  for (const key of keys) {
    if (c && c[key] !== undefined && c[key] !== null && c[key] !== '') return c[key];
  }
  return '';
}

function parseFecha(valor) {
  if (!valor) return null;

  if (valor instanceof Date && !Number.isNaN(valor.getTime())) return valor;

  const txt = String(valor).trim();
  if (!txt) return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(txt)) {
    const [anio, mes, dia] = txt.slice(0, 10).split('-').map(Number);
    return new Date(anio, mes - 1, dia);
  }

  const limpio = txt.replace(/-/g, '/');
  const partes = limpio.split('/').map(Number);

  if (partes.length >= 3 && partes.every(n => !Number.isNaN(n))) {
    const [dia, mes, anio] = partes;
    return new Date(anio, mes - 1, dia);
  }

  const fecha = new Date(txt);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function fechaInput(valor) {
  const fecha = parseFecha(valor);
  if (!fecha) return '';
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function fechaTexto(valor) {
  const fecha = parseFecha(valor);
  if (!fecha) return safe(valor || '-');
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function anioDeFecha(valor) {
  const fecha = parseFecha(valor);
  return fecha ? fecha.getFullYear() : '';
}

function estadoPorFecha(valor, estado) {
  const estadoActual = String(estado || '').trim();
  if (estadoActual) return estadoActual;

  const fecha = parseFecha(valor);
  if (!fecha) return 'Sin estado';

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  fecha.setHours(0, 0, 0, 0);

  return fecha >= hoy ? 'Programado' : 'Finalizado';
}

function normalizarCapacitacion(c) {
  const fecha = valorCap(c, 'Fecha', 'fecha');
  const anio = valorCap(c, 'Anio', 'anio') || anioDeFecha(fecha);

  return {
    Id: String(valorCap(c, 'Id', 'id')),
    Titulo: String(valorCap(c, 'Titulo', 'titulo')),
    Tipo: String(valorCap(c, 'Tipo', 'tipo') || 'Evento'),
    Fecha: fecha,
    Anio: anio,
    Descripcion: String(valorCap(c, 'Descripcion', 'descripcion')),
    ImagenUrl: String(valorCap(c, 'ImagenUrl', 'imagenUrl')),
    PdfUrl: String(valorCap(c, 'PdfUrl', 'pdfUrl')),
    Estado: estadoPorFecha(fecha, valorCap(c, 'Estado', 'estado')),
    Publicado: String(valorCap(c, 'Publicado', 'publicado') || 'SI').toUpperCase(),
    FechaActualizacion: valorCap(c, 'FechaActualizacion', 'fechaActualizacion'),
    CreadoPor: String(valorCap(c, 'CreadoPor', 'creadoPor'))
  };
}

function aniosDisponibles() {
  return [...new Set(caps.map(c => String(c.Anio || '').trim()).filter(Boolean))]
    .sort((a, b) => Number(b) - Number(a));
}

function estadosDisponibles() {
  return [...new Set(caps.map(c => c.Estado).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
}

function esPublicado(c) {
  return String(c.Publicado || '').toUpperCase() === 'SI';
}

function claseEstado(estado) {
  const e = String(estado || '').toLowerCase();
  if (e.includes('curso') || e.includes('program') || e.includes('próx') || e.includes('proxim')) {
    return 'cc-badge cc-badge-pink';
  }
  if (e.includes('final')) return 'cc-badge cc-badge-purple';
  return 'cc-badge cc-badge-gray';
}

function clasePublicado(valor) {
  return String(valor || '').toUpperCase() === 'SI'
    ? 'cc-badge cc-badge-green'
    : 'cc-badge cc-badge-gray';
}

function datosFiltrados() {
  const q = filtros.texto.trim().toLowerCase();

  return caps.filter(c => {
    const texto = [c.Titulo, c.Descripcion, c.Estado, c.Anio].join(' ').toLowerCase();
    const coincideTexto = !q || texto.includes(q);
    const coincideAnio = filtros.anio === 'todos' || String(c.Anio) === String(filtros.anio);
    const coincideEstado = filtros.estado === 'todos' || c.Estado === filtros.estado;
    const coincidePublicado = filtros.publicado === 'todos' || c.Publicado === filtros.publicado;

    return coincideTexto && coincideAnio && coincideEstado && coincidePublicado;
  }).sort((a, b) => {
    const fa = parseFecha(a.Fecha)?.getTime() || 0;
    const fb = parseFecha(b.Fecha)?.getTime() || 0;
    return fb - fa || a.Titulo.localeCompare(b.Titulo);
  });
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
  const total = caps.length;
  const publicados = caps.filter(esPublicado).length;
  const ocultos = total - publicados;
  const anios = aniosDisponibles().length;

  return `
    <section class="cc-stats">
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-purple"><i class="fas fa-chalkboard-teacher"></i></span>
        <div>
          <p>Total</p>
          <strong>${total}</strong>
        </div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-green"><i class="fas fa-eye"></i></span>
        <div>
          <p>Publicadas</p>
          <strong>${publicados}</strong>
        </div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-gray"><i class="fas fa-eye-slash"></i></span>
        <div>
          <p>Ocultas</p>
          <strong>${ocultos}</strong>
        </div>
      </article>
      <article class="cc-stat">
        <span class="cc-stat-icon cc-bg-pink"><i class="fas fa-calendar-alt"></i></span>
        <div>
          <p>Años</p>
          <strong>${anios}</strong>
        </div>
      </article>
    </section>
  `;
}

function renderFormulario() {
  return `
    <section class="cc-card cc-form-card" id="formularioPanel">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">${editId ? 'Editando registro' : 'Nuevo registro'}</p>
          <h2>${editId ? 'Editar capacitación' : 'Nueva Publicación'}</h2>
          <p>Para eventos y publicaciones, adjunta un afiche. Para reglamentos, adjunta un PDF; la imagen es opcional.</p>
        </div>

        ${editId ? `
          <button type="button" id="cancelarEdicion" class="cc-btn cc-btn-soft">
            <i class="fas fa-xmark"></i> Cancelar edición
          </button>
        ` : ''}
      </div>

      <form id="formCap" class="cc-form"><div class="cc-field"><label for="tipoContenido">Categoría</label><select id="tipoContenido" class="cc-input"><option value="Evento">Publicaciones y eventos — Evento</option><option value="Publicacion">Publicaciones y eventos — Publicación</option><option value="Reglamento">Reglamentos — PDF</option></select></div>
        <div class="cc-field">
          <label for="titulo">Título</label>
          <input id="titulo" class="cc-input" placeholder="Ej. Curso especializado en arbitraje">
        </div>

        <div class="cc-field">
          <label for="fecha">Fecha</label>
          <input id="fecha" type="date" class="cc-input">
        </div>

        <div class="cc-field">
          <label for="publicado">Mostrar en la web</label>
          <select id="publicado" class="cc-input">
            <option value="SI">Sí, publicar</option>
            <option value="NO">No, guardar oculto</option>
          </select>
        </div>

        <div class="cc-field cc-field-full">
          <label for="descripcion">Descripción</label>
          <textarea id="descripcion" class="cc-input" rows="3" placeholder="Escribe una descripción breve de la capacitación"></textarea>
        </div>

        <div class="cc-field">
          <label for="imagen">Afiche / imagen</label>
          <input id="imagen" type="file" accept="image/*" class="cc-file">
          <p id="ayudaImagen" class="cc-help">${editId ? 'Deja vacío para conservar el afiche actual.' : 'Selecciona una imagen.'}</p>
        </div>

        <div class="cc-field">
          <label for="pdf">PDF informativo</label>
          <input id="pdf" type="file" accept="application/pdf,.pdf" class="cc-file">
          <p id="ayudaPdf" class="cc-help">Opcional.</p>
        </div>

        <div class="cc-actions cc-field-full">
          <button type="button" id="limpiarForm" class="cc-btn cc-btn-soft">
            <i class="fas fa-broom"></i> Limpiar
          </button>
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
  const estados = estadosDisponibles();
  const total = totalPaginas(data);
  const inicio = data.length ? ((paginaActual - 1) * filasPorPagina) + 1 : 0;
  const fin = Math.min(paginaActual * filasPorPagina, data.length);

  return `
    <section class="cc-card">
      <div class="cc-section-head">
        <div>
          <p class="cc-eyebrow">Listado</p>
          <h2>Capacitaciones registradas</h2>
          <p>Mostrando ${inicio} - ${fin} de ${data.length} filtradas. Total: ${caps.length}.</p>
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
          <input id="q" class="cc-input" value="${safe(filtros.texto)}" placeholder="Título, descripción, estado...">
        </div>

        <div class="cc-field">
          <label for="estado">Estado</label>
          <select id="estado" class="cc-input">
            <option value="todos">Todos</option>
            ${estados.map(e => `<option value="${safe(e)}" ${filtros.estado === e ? 'selected' : ''}>${safe(e)}</option>`).join('')}
          </select>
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

        <button type="button" id="limpiarFiltros" class="cc-btn cc-btn-outline">
          <i class="fas fa-filter-circle-xmark"></i> Limpiar
        </button>
      </div>

      <div class="cc-pagination">
        <p>Filtro por año: <strong>${filtros.anio === 'todos' ? 'Todos' : safe(filtros.anio)}</strong></p>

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

  if (cargando) {
    return `<section class="cc-table-card"><div class="cc-empty">Cargando capacitaciones...</div></section>`;
  }

  if (!pagina.length) {
    return `<section class="cc-table-card"><div class="cc-empty">No hay capacitaciones registradas para los filtros seleccionados.</div></section>`;
  }

  return `
    <section class="cc-table-card">
      <div class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Afiche</th>
              <th>Título</th>
              <th>Año</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Publicado</th>
              <th>PDF</th>
              <th class="cc-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${pagina.map(item => `
              <tr>
                <td>
                  ${item.ImagenUrl
                    ? `<img src="${safe(item.ImagenUrl)}" alt="${safe(item.Titulo)}" class="cc-thumb">`
                    : `<div class="cc-no-img">Sin imagen</div>`}
                </td>
                <td class="cc-title-cell">
                  <p>${safe(item.Titulo)}</p><small>${safe(item.Tipo)}</small>
                  <span>${safe(item.Descripcion || 'Sin descripción')}</span>
                </td>
                <td>${safe(item.Anio || '-')}</td>
                <td>${fechaTexto(item.Fecha)}</td>
                <td><span class="${claseEstado(item.Estado)}">${safe(item.Estado)}</span></td>
                <td><span class="${clasePublicado(item.Publicado)}">${esPublicado(item) ? 'Sí' : 'No'}</span></td>
                <td>
                  ${item.PdfUrl
                    ? `<a href="${safe(item.PdfUrl)}" target="_blank" rel="noopener noreferrer" class="cc-link">Ver PDF</a>`
                    : `<span class="cc-muted">Sin PDF</span>`}
                </td>
                <td>
                  <div class="cc-row-actions">
                    <button type="button" class="cc-small cc-edit" data-id="${safe(item.Id)}">Editar</button>

                    <button type="button" class="cc-small cc-pub" data-id="${safe(item.Id)}">${esPublicado(item) ? 'Ocultar' : 'Publicar'}</button>
                    <button type="button" class="cc-small cc-delete" data-id="${safe(item.Id)}">Eliminar</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function render() {
  const data = datosFiltrados();

  layout('Capacitaciones CECARD', `
    <section class="cc-panel">
      <div class="cc-shell">
        <header class="cc-hero">
          <div>
            <a href="/control.html" class="cc-back"><i class="fas fa-arrow-left"></i> Volver al panel</a>
            <p class="cc-eyebrow">Panel interno</p>
            <h1>Control de capacitaciones</h1>
            <p>Publica afiches, adjunta PDFs y administra lo que aparece en la página pública.</p>
          </div>

          <div class="cc-hero-actions">
            <button type="button" id="irNuevo" class="cc-btn cc-btn-pink"><i class="fas fa-plus"></i> Nuevo evento</button>
            <a href="/control-reglamentos.html" class="cc-btn cc-btn-soft"><i class="fas fa-file-pdf"></i> Reglamentos</a>
            <a href="/control-docentes.html" class="cc-btn cc-btn-soft"><i class="fas fa-chalkboard-teacher"></i> Docentes</a>
          </div>
        </header>

        <div id="mensajes"></div>

        ${resumen(data)}
        ${renderFormulario()}
        ${renderFiltros(data)}
        ${renderTabla(data)}
      </div>
    </section>
  `);

  bindEventos();
  llenarFormulario();
}

function llenarFormulario() {
  const item = editId ? caps.find(c => c.Id === editId) : null;

  $('#titulo').value = item?.Titulo || '';
  $('#tipoContenido').value = item?.Tipo || 'Evento';
  $('#fecha').value = item ? fechaInput(item.Fecha) : '';
  $('#descripcion').value = item?.Descripcion || '';
  $('#publicado').value = item?.Publicado || 'SI';
}

function mostrarMensaje(texto, tipo = 'ok') {
  const cont = $('#mensajes');
  if (!cont) return;

  cont.innerHTML = texto
    ? `<div class="cc-message ${tipo === 'error' ? 'cc-message-error' : 'cc-message-ok'}">${safe(texto)}</div>`
    : '';
}

function limpiarMensajes() {
  mostrarMensaje('');
}

function editar(id) {
  editId = id;
  paginaActual = 1;
  render();
  setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

function limpiarFormulario() {
  editId = '';
  render();
}

function limpiarFiltros() {
  filtros.texto = '';
  filtros.estado = 'todos';
  filtros.publicado = 'todos';
  filtros.anio = 'todos';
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

async function cargar() {
  if (cargando) return false;
  cargando = true;
  render();

  try {
    const r = await capacitacionesAdminListarBackend();
    const data = okData(r);
    caps = Array.isArray(data) ? data.map(normalizarCapacitacion) : [];
    paginaActual = 1;
    cargando = false;
    render();
    return true;
  } catch (e) {
    cargando = false;
    render();
    mostrarMensaje(e.message || 'Error al cargar capacitaciones.', 'error');
    return false;
  }
}

function capacitacionEnEdicion() {
  return editId ? caps.find(c => c.Id === editId) || null : null;
}

function validarFormularioCapacitacion({ titulo, fecha, tipo, imagenFile, pdfFile }) {
  const actual = capacitacionEnEdicion();

  if (!titulo) return 'Ingresa el título de la capacitación.';
  if (!fecha) return 'Selecciona la fecha de la capacitación.';

  const tieneImagen = Boolean(imagenFile || actual?.ImagenUrl);
  const tienePdf = Boolean(pdfFile || actual?.PdfUrl);

  if (tipo === 'Reglamento' && !tienePdf) return 'Adjunta el PDF del reglamento.';
  if (tipo !== 'Reglamento' && !tieneImagen) return 'Selecciona un afiche para publicar la capacitación.';

  return '';
}

async function agregarArchivoAlPayload(payload, file, prefijo) {
  if (!file) return;

  const archivo = await fileBase64(file);
  if (!archivo) return;

  payload[`${prefijo}Nombre`] = archivo.nombre;
  payload[`${prefijo}MimeType`] = archivo.mimeType;
  payload[`${prefijo}Base64`] = archivo.base64;
}

function estadoBotonGuardar(cargandoBoton) {
  const boton = $('#btnGuardar');
  if (!boton) return;

  boton.disabled = cargandoBoton;
  boton.innerHTML = cargandoBoton
    ? '<i class="fas fa-spinner fa-spin"></i> Guardando...'
    : `<i class="fas fa-save"></i> ${editId ? 'Actualizar' : 'Publicar'}`;
}

async function guardar(e) {
  e.preventDefault();
  if (guardando) return;

  limpiarMensajes();

  const datos = {
    titulo: $('#titulo').value.trim(),
    fecha: $('#fecha').value,
    tipo: $('#tipoContenido').value,
    imagenFile: $('#imagen').files[0],
    pdfFile: $('#pdf').files[0]
  };

  const errorValidacion = validarFormularioCapacitacion(datos);
  if (errorValidacion) {
    mostrarMensaje(errorValidacion, 'error');
    return;
  }

  const estabaEditando = Boolean(editId);

  try {
    guardando = true;
    estadoBotonGuardar(true);

    const payload = {
      id: editId,
      tipo: datos.tipo,
      titulo: datos.titulo,
      fecha: datos.fecha,
      descripcion: $('#descripcion').value.trim(),
      publicado: $('#publicado').value,
      creadoPor: usuarioSesion()
    };

    await agregarArchivoAlPayload(payload, datos.imagenFile, 'imagen');
    await agregarArchivoAlPayload(payload, datos.pdfFile, 'pdf');

    const r = await capacitacionGuardarBackend(estabaEditando, payload);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo guardar la capacitación.');

    editId = '';
    guardando = false;

    const recargada = await cargar();
    if (!recargada) {
      mostrarMensaje('Se guardó la capacitación, pero no se pudo actualizar la lista. Pulse Actualizar lista; no vuelva a publicarla.', 'error');
      return;
    }

    mostrarMensaje(estabaEditando ? 'Capacitación actualizada correctamente.' : 'Capacitación publicada correctamente.');
  } catch (e) {
    guardando = false;
    estadoBotonGuardar(false);
    if (e.uncertain) {
      mostrarMensaje('La operación puede haberse completado (respuesta perdida). Se actualizó la lista. No vuelva a guardar.', 'error');
      editId = '';
      await cargar();
      return;
    }
    mostrarMensaje(e.message || 'Error al guardar la capacitación.', 'error');
  }
}

async function cambiarPublicacion(id) {
  const item = caps.find(c => c.Id === id);
  if (!item) return;

  const nuevo = esPublicado(item) ? 'NO' : 'SI';

  try {
    const r = await capacitacionPublicarBackend(item.Id, nuevo);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo cambiar la publicación.');

    item.Publicado = nuevo;
    render();
    mostrarMensaje(nuevo === 'SI' ? 'Capacitación publicada.' : 'Capacitación ocultada.');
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
  const item = caps.find(c => c.Id === id);
  if (!item) return;

  if (!confirm(`¿Eliminar la capacitación "${item.Titulo}"?`)) return;

  try {
    const r = await capacitacionEliminarBackend(item.Id);
    if (r.success === false) throw new Error(r.message || r.mensaje || 'No se pudo eliminar la capacitación.');

    caps = caps.filter(c => c.Id !== id);
    if (editId === id) editId = '';
    render();
    mostrarMensaje('Capacitación eliminada correctamente.');
  } catch (e) {
    if (e.uncertain) {
      if (editId === id) editId = '';
      await cargar();
      mostrarMensaje('Eliminación aplicada (lista actualizada para confirmar).');
      return;
    }
    mostrarMensaje(e.message || 'Error al eliminar la capacitación.', 'error');
  }
}

function bindEventos() {
  bindSalir();

  $('#irNuevo').onclick = () => {
    editId = '';
    render();
    setTimeout(() => document.getElementById('formularioPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  $('#formCap').onsubmit = guardar;
  $('#limpiarForm').onclick = limpiarFormulario;

  const cancelar = $('#cancelarEdicion');
  if (cancelar) cancelar.onclick = limpiarFormulario;

  $('#actualizarLista').onclick = cargar;
  $('#limpiarFiltros').onclick = limpiarFiltros;

  $('#q').oninput = e => {
    filtros.texto = e.target.value;
    paginaActual = 1;
    render();
  };

  $('#estado').onchange = e => {
    filtros.estado = e.target.value;
    paginaActual = 1;
    render();
  };

  $('#pub').onchange = e => {
    filtros.publicado = e.target.value;
    paginaActual = 1;
    render();
  };

  $('#filas').onchange = e => {
    filasPorPagina = Number(e.target.value) || 15;
    paginaActual = 1;
    render();
  };

  $$('.cc-chip').forEach(btn => {
    btn.onclick = () => {
      filtros.anio = btn.dataset.anio || 'todos';
      paginaActual = 1;
      render();
    };
  });

  $$('.cc-page-btn').forEach(btn => {
    btn.onclick = () => cambiarPagina(btn.dataset.page);
  });

  $$('.cc-edit').forEach(btn => {
    btn.onclick = () => editar(btn.dataset.id);
  });

  $$('.cc-pub').forEach(btn => {
    btn.onclick = () => cambiarPublicacion(btn.dataset.id);
  });

  $$('.cc-delete').forEach(btn => {
    btn.onclick = () => eliminar(btn.dataset.id);
  });

  $('#imagen').onchange = e => {
    const file = e.target.files[0];
    $('#ayudaImagen').textContent = file ? file.name : (editId ? 'Deja vacío para conservar el afiche actual.' : 'Selecciona una imagen.');
  };

  $('#pdf').onchange = e => {
    const file = e.target.files[0];
    $('#ayudaPdf').textContent = file ? file.name : 'Opcional.';
  };
}

if (ses) {
  cargar();
}
