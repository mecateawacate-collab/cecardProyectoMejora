const ses = proteger();

let cursos = [];
let recursos = [];
let evaluaciones = [];
let intentos = [];
let docentes = [];

let vistaActiva = 'cursos'; // 'cursos' | 'recursos' | 'evaluaciones' | 'resultados'
let cursoSeleccionadoId = '';

// Estado de Cursos
let editCursoId = '';
let guardandoCurso = false;
const filtroCursos = { texto: '', estado: 'todos' };

// Estado de Recursos
let editRecursoId = '';
let guardandoRecurso = false;
let ordenRecursosPendiente = false;
let guardandoOrdenRecursos = false;
let previewRecursoOgUrl = '';
let previewRecursoLinkActual = '';

// Estado de Evaluaciones y Editor Doble Panel
let editEvaluacionId = '';
let guardandoEvaluacion = false;
let editorAbierto = false;
let editorForm = {
  idCurso: '',
  nombre: '',
  descripcion: '',
  tipo: 'test',
  modalidadCorreccion: 'parcial',
  creditosRequeridos: 0,
  fechaInicio: '',
  fechaFin: '',
  intentosMaximos: 3,
  publicado: 'SI',
  xml: ''
};
let editorHojaActiva = 0;
let editorModoPrueba = false;
let editorRespuestasPrueba = {};
let editorResultadoPrueba = null;

// Estado de Resultados
const filtroResultados = { idCurso: 'todos', idEvaluacion: 'todos', dni: '' };
let cargandoGeneral = false;

function formatearFechaHora(valor) {
  if (!valor) return '—';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return String(valor);
  return d.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatearFechaSimple(valor) {
  if (!valor) return '—';
  const s = String(valor).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function mostrarAviso(texto, tipo = 'ok') {
  const box = $('#mensajesModulo');
  if (!box) return;
  box.innerHTML = texto
    ? `<div class="cp-alert ${tipo === 'error' ? 'cp-alert-error' : 'cp-alert-ok'}"><i class="fas ${tipo === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${safe(texto)}</span></div>`
    : '';
}

function cursoActual() {
  if (!cursoSeleccionadoId) return null;
  return cursos.find(c => c.idCurso === cursoSeleccionadoId) || null;
}

function asegurarCursoSeleccionado() {
  if (cursoSeleccionadoId && !cursos.some(c => c.idCurso === cursoSeleccionadoId)) {
    cursoSeleccionadoId = '';
  }
}

function recursosDelCurso(idCurso) {
  return recursos
    .filter(r => r.idCurso === idCurso)
    .sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
}

function evaluacionesDelCurso(idCurso) {
  return evaluaciones.filter(e => e.idCurso === idCurso);
}

function badgeEstadoCurso(estado) {
  const e = String(estado || 'Publicado');
  if (e === 'Archivado') return `<span class="cp-badge cp-badge-gray"><i class="fas fa-box-archive"></i> Archivado</span>`;
  if (e === 'Despublicado') return `<span class="cp-badge cp-badge-amber"><i class="fas fa-eye-slash"></i> Despublicado</span>`;
  return `<span class="cp-badge cp-badge-green"><i class="fas fa-globe"></i> Publicado</span>`;
}

let mostrarFormNuevoCurso = false;

function renderEstadisticas() {
  return '';
}

function renderNavegacionModulo() {
  const c = cursoActual();
  if (!c) return '';

  const nRec = recursosDelCurso(c.idCurso).length;
  const nEv = evaluacionesDelCurso(c.idCurso).length;
  const nInt = intentos.filter(i => i.idCurso === c.idCurso).length;

  return `
    <div class="cp-active-course-banner">
      <div class="cp-active-course-info">
        <button type="button" class="cp-btn cp-btn-soft" id="btnVolverCatalogoCursos">
          <i class="fas fa-arrow-left"></i> Volver a la lista de cursos
        </button>
        <div>
          <h2>${safe(c.nombre)}</h2>
          <p>Docente: <strong>${safe(c.docente?.nombre || 'Sin docente')}</strong> · ${badgeEstadoCurso(c.estado)}</p>
        </div>
      </div>
      <a href="/curso.html?id=${encodeURIComponent(c.idCurso)}" class="cp-btn cp-btn-soft">
        <i class="fas fa-eye"></i> Ver vista pública
      </a>
    </div>

    <nav class="cp-nav-tabs" aria-label="Gestión del curso">
      <button type="button" class="cp-nav-tab ${vistaActiva === 'recursos' ? 'is-active' : ''}" data-vista="recursos">
        <i class="fas fa-folder-plus"></i> Recursos (${nRec})
      </button>
      <button type="button" class="cp-nav-tab ${vistaActiva === 'evaluaciones' ? 'is-active' : ''}" data-vista="evaluaciones">
        <i class="fas fa-file-signature"></i> Evaluaciones (${nEv})
      </button>
      <button type="button" class="cp-nav-tab ${vistaActiva === 'resultados' ? 'is-active' : ''}" data-vista="resultados">
        <i class="fas fa-users"></i> Notas por DNI (${nInt})
      </button>
      <button type="button" class="cp-nav-tab ${vistaActiva === 'datosCurso' ? 'is-active' : ''}" data-vista="datosCurso">
        <i class="fas fa-pen"></i> Datos del curso
      </button>
    </nav>
  `;
}

function renderSelectorCursoBarra() {
  return '';
}

/* ──────────────────────────────────────────────────────────────────────────
   VISTA 1: GESTIÓN DE CURSOS
   ────────────────────────────────────────────────────────────────────────── */

function renderFormularioCurso(item) {
  return `
    <section class="cp-card" id="panelFormCurso">
      <div class="cp-section-head">
        <div>
          <h2>${item ? `Editar curso: ${item.nombre}` : 'Nuevo curso'}</h2>
        </div>
        ${!cursoActual() ? `<button type="button" id="btnCancelarCurso" class="cp-btn cp-btn-soft"><i class="fas fa-xmark"></i> Cerrar</button>` : ''}
      </div>

      <form id="formCurso" class="cp-form-grid" novalidate>
        <div class="cp-field cp-col-2">
          <label for="cursoNombre">Nombre del curso <span class="cp-req">*</span></label>
          <input id="cursoNombre" class="cp-input" placeholder="Ej. Curso de Conciliación Extrajudicial" value="${safe(item?.nombre || '')}">
        </div>

        <div class="cp-field">
          <label for="cursoDocente">Docente</label>
          <select id="cursoDocente" class="cp-input">
            <option value="">— Seleccionar docente —</option>
            ${docentes.map(d => `<option value="${safe(d.id)}" ${item?.idDocente === d.id ? 'selected' : ''}>${safe(d.nombre)}</option>`).join('')}
          </select>
        </div>

        <div class="cp-field">
          <label for="cursoEstado">Estado</label>
          <select id="cursoEstado" class="cp-input">
            <option value="Publicado" ${(!item || item.estado === 'Publicado') ? 'selected' : ''}>Publicado</option>
            <option value="Despublicado" ${item?.estado === 'Despublicado' ? 'selected' : ''}>Despublicado</option>
            <option value="Archivado" ${item?.estado === 'Archivado' ? 'selected' : ''}>Archivado</option>
          </select>
        </div>

        <div class="cp-field">
          <label for="cursoFechaInicio">Fecha de inicio</label>
          <input id="cursoFechaInicio" type="date" class="cp-input" value="${safe(item?.fechaInicio || '')}">
        </div>

        <div class="cp-field">
          <label for="cursoFechaFin">Fecha de fin</label>
          <input id="cursoFechaFin" type="date" class="cp-input" value="${safe(item?.fechaFin || '')}">
        </div>

        <div class="cp-field cp-col-2">
          <label for="cursoDescripcion">Descripción</label>
          <textarea id="cursoDescripcion" class="cp-input" rows="2" placeholder="Descripción breve del curso...">${safe(item?.descripcion || '')}</textarea>
        </div>

        <div class="cp-actions cp-col-2">
          <button type="submit" id="btnGuardarCurso" class="cp-btn cp-btn-purple" ${guardandoCurso ? 'disabled' : ''}>
            <i class="fas ${guardandoCurso ? 'fa-spinner fa-spin' : 'fa-check'}"></i>
            ${guardandoCurso ? 'Guardando...' : (item ? 'Guardar cambios' : 'Crear curso')}
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderVistaCursos() {
  const item = editCursoId ? cursos.find(c => c.idCurso === editCursoId) : null;
  const q = filtroCursos.texto.trim().toLowerCase();
  const filtrados = cursos.filter(c => {
    const matchQ = !q || [c.nombre, c.descripcion, c.docente?.nombre || ''].join(' ').toLowerCase().includes(q);
    const matchEst = filtroCursos.estado === 'todos' || c.estado === filtroCursos.estado;
    return matchQ && matchEst;
  });

  return `
    ${(mostrarFormNuevoCurso || item) ? renderFormularioCurso(item) : ''}

    <section class="cp-card">
      <div class="cp-section-head">
        <div>
          <h2>Cursos (${filtrados.length})</h2>
          <p>Selecciona un curso para administrar sus recursos, evaluaciones y notas.</p>
        </div>
        <div class="cp-filter-bar">
          <input id="filtroCursoTexto" class="cp-input" placeholder="Buscar curso..." value="${safe(filtroCursos.texto)}">
          <button type="button" id="btnAbrirNuevoCurso" class="cp-btn cp-btn-purple">
            <i class="fas fa-plus"></i> Nuevo curso
          </button>
        </div>
      </div>

      ${!filtrados.length ? `<div class="cp-empty">No hay cursos registrados. Haz clic en <strong>+ Nuevo curso</strong> para crear el primero.</div>` : `
        <div class="cp-table-wrap">
          <table class="cp-table">
            <thead>
              <tr>
                <th>Curso</th>
                <th>Docente</th>
                <th>Estado</th>
                <th>Resumen</th>
                <th class="cp-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${filtrados.map(c => {
                const nRec = recursosDelCurso(c.idCurso).length;
                const nEv = evaluacionesDelCurso(c.idCurso).length;
                const nPart = intentos.filter(i => i.idCurso === c.idCurso).length;
                return `
                  <tr>
                    <td>
                      <strong class="cp-cell-title">${safe(c.nombre)}</strong>
                      ${c.descripcion ? `<p class="cp-cell-sub">${safe(c.descripcion.length > 85 ? c.descripcion.slice(0, 85) + '...' : c.descripcion)}</p>` : ''}
                    </td>
                    <td>${safe(c.docente?.nombre || '—')}</td>
                    <td>${badgeEstadoCurso(c.estado)}</td>
                    <td>
                      <span class="cp-cell-sub">${nRec} recursos · ${nEv} evaluaciones · ${nPart} participantes</span>
                    </td>
                    <td>
                      <div class="cp-row-actions">
                        <button type="button" class="cp-btn cp-btn-purple cp-btn-enter-course" data-enter-admin-course="${safe(c.idCurso)}">
                          Administrar →
                        </button>
                        ${c.estado !== 'Publicado' ? `<button type="button" class="cp-small cp-small-green" data-estado-curso="${safe(c.idCurso)}" data-nuevo-estado="Publicado">Publicar</button>` : ''}
                        ${c.estado === 'Publicado' ? `<button type="button" class="cp-small cp-small-amber" data-estado-curso="${safe(c.idCurso)}" data-nuevo-estado="Despublicado">Ocultar</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </section>
  `;
}

/* ──────────────────────────────────────────────────────────────────────────
   VISTA 2: GESTIÓN DE RECURSOS DEL CURSO
   ────────────────────────────────────────────────────────────────────────── */

function renderVistaRecursos() {
  if (!cursos.length) return renderSelectorCursoBarra();
  const actual = cursoActual();
  const listaRec = actual ? recursosDelCurso(actual.idCurso) : [];
  const item = editRecursoId ? recursos.find(r => r.idRecurso === editRecursoId) : null;
  const tipoSeleccionado = $('#recursoTipo')?.value || item?.tipo || 'Video';
  const esDoc = tipoSeleccionado === 'Documento' || tipoSeleccionado === 'Material descargable';
  const esVideo = tipoSeleccionado === 'Video';
  const linkVal = previewRecursoLinkActual || item?.url || '';
  const thumbPreview = previewRecursoOgUrl || (item ? obtenerMiniaturaVideoRecurso(item.url, item.miniatura) : '');

  return `
    ${renderSelectorCursoBarra()}

    <section class="cp-card" id="panelFormRecurso">
      <div class="cp-section-head">
        <div>
          <p class="cp-eyebrow">${item ? 'Editando recurso' : 'Nuevo recurso educativo'}</p>
          <h2>${item ? 'Editar recurso del curso' : `Agregar recurso a: ${actual?.nombre || ''}`}</h2>
          <p>Los documentos PDF se almacenan en Google Drive dentro de la carpeta <code>/recursos</code>. Los videos registran su enlace externo y obtienen automáticamente su miniatura mediante Open Graph.</p>
        </div>
        ${item ? `<button type="button" id="btnCancelarRecurso" class="cp-btn cp-btn-soft"><i class="fas fa-xmark"></i> Cancelar edición</button>` : ''}
      </div>

      <form id="formRecurso" class="cp-form-grid" novalidate>
        <div class="cp-field">
          <label for="recursoNombre">Nombre del recurso <span class="cp-req">*</span></label>
          <input id="recursoNombre" class="cp-input" placeholder="Ej. Módulo 1: Marco normativo de la conciliación" value="${safe(item?.nombre || '')}">
        </div>

        <div class="cp-field">
          <label for="recursoTipo">Tipo de recurso <span class="cp-req">*</span></label>
          <select id="recursoTipo" class="cp-input">
            <option value="Video" ${tipoSeleccionado === 'Video' ? 'selected' : ''}>Video (URL externa con miniatura Open Graph)</option>
            <option value="Documento" ${tipoSeleccionado === 'Documento' ? 'selected' : ''}>Documento PDF (Subir a Google Drive /recursos)</option>
            <option value="Material descargable" ${tipoSeleccionado === 'Material descargable' ? 'selected' : ''}>Material descargable (PDF en Drive o URL)</option>
            <option value="Enlace" ${tipoSeleccionado === 'Enlace' ? 'selected' : ''}>Enlace externo</option>
          </select>
        </div>

        <div class="cp-field ${esDoc ? '' : 'cp-col-2'}">
          <label for="recursoUrl">${esVideo ? 'URL externa del video *' : esDoc ? 'URL externa (opcional si subes archivo PDF)' : 'URL del enlace *'}</label>
          <input id="recursoUrl" type="url" class="cp-input" placeholder="https://..." value="${safe(linkVal)}">
        </div>

        ${esDoc ? `
          <div class="cp-field">
            <label for="recursoPdf">Subir archivo PDF a Google Drive (<code>/recursos</code>) ${item ? '(opcional para conservar actual)' : '*'}</label>
            <input id="recursoPdf" type="file" accept="application/pdf,.pdf" class="cp-input">
          </div>
        ` : ''}

        <div class="cp-field cp-col-2">
          <label for="recursoDescripcion">Descripción del recurso</label>
          <textarea id="recursoDescripcion" class="cp-input" rows="2" placeholder="Indicaciones o resumen del material...">${safe(item?.descripcion || '')}</textarea>
        </div>

        ${esVideo ? `
          <div class="cp-video-preview-box cp-col-2" id="boxPreviewVideoRecurso">
            <span class="cp-preview-label">Vista previa de miniatura Open Graph</span>
            ${thumbPreview
              ? `<div class="cp-video-preview-frame"><img src="${safe(thumbPreview)}" alt="Miniatura del video"><span class="cp-video-play-icon"><i class="fas fa-play"></i></span></div>`
              : `<div class="cp-video-preview-empty"><i class="fas fa-clapperboard"></i><span>Pega el enlace del video para obtener su miniatura Open Graph</span></div>`}
          </div>
        ` : ''}

        <div class="cp-actions cp-col-2">
          <button type="submit" id="btnGuardarRecurso" class="cp-btn cp-btn-blue" ${guardandoRecurso ? 'disabled' : ''}>
            <i class="fas ${guardandoRecurso ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}"></i>
            ${guardandoRecurso ? 'Guardando...' : (item ? 'Actualizar recurso' : 'Guardar recurso')}
          </button>
        </div>
      </form>
    </section>

    <section class="cp-card">
      <div class="cp-section-head">
        <div>
          <p class="cp-eyebrow">Recursos del curso</p>
          <h2>Materiales registrados (${listaRec.length})</h2>
        </div>
        ${ordenRecursosPendiente ? `
          <button type="button" id="btnGuardarOrdenRecursos" class="cp-btn cp-btn-green" ${guardandoOrdenRecursos ? 'disabled' : ''}>
            <i class="fas fa-save"></i> ${guardandoOrdenRecursos ? 'Guardando orden...' : 'Guardar nuevo orden'}
          </button>
        ` : ''}
      </div>

      ${!listaRec.length ? `<div class="cp-empty">Este curso aún no tiene recursos. Agrega videos, documentos PDF o enlaces en el formulario superior.</div>` : `
        <div class="cp-table-wrap">
          <table class="cp-table">
            <thead>
              <tr>
                <th>Orden</th>
                <th>Vista / Tipo</th>
                <th>Nombre y descripción</th>
                <th>Publicado</th>
                <th class="cp-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${listaRec.map((r, i) => {
                const primero = i === 0;
                const ultimo = i === listaRec.length - 1;
                const pub = r.publicado === 'SI';
                const thumb = r.tipo === 'Video' ? obtenerMiniaturaVideoRecurso(r.url, r.miniatura) : '';
                return `
                  <tr>
                    <td>
                      <div class="cp-order-controls">
                        <span class="cp-order-badge">${i + 1}</span>
                        <button type="button" class="cp-order-btn" data-move-rec="${safe(r.idRecurso)}" data-dir="-1" ${primero ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
                        <button type="button" class="cp-order-btn" data-move-rec="${safe(r.idRecurso)}" data-dir="1" ${ultimo ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
                      </div>
                    </td>
                    <td>
                      ${r.tipo === 'Video' ? `
                        <a href="${safe(r.url)}" target="_blank" rel="noopener noreferrer" class="cp-rec-video-thumb">
                          ${thumb
                            ? `<img src="${safe(thumb)}" alt="${safe(r.nombre)}">`
                            : `<img data-og-rec-resolve="${safe(r.url)}" data-id="${safe(r.idRecurso)}" alt="${safe(r.nombre)}" hidden><div class="cp-rec-video-fallback" data-og-rec-fb="${safe(r.idRecurso)}"><i class="fas fa-play"></i></div>`}
                        </a>
                      ` : `<span class="cp-badge cp-badge-blue">${safe(r.tipo)}</span>`}
                    </td>
                    <td>
                      <strong class="cp-cell-title">${safe(r.nombre)}</strong>
                      ${r.descripcion ? `<p class="cp-cell-sub">${safe(r.descripcion)}</p>` : ''}
                      <a href="${safe(r.url)}" target="_blank" rel="noopener noreferrer" class="cp-link-sub">${safe(r.url.length > 55 ? r.url.slice(0, 55) + '...' : r.url)} ↗</a>
                    </td>
                    <td>
                      <button type="button" class="cp-badge ${pub ? 'cp-badge-green' : 'cp-badge-gray'}" data-toggle-pub-rec="${safe(r.idRecurso)}">
                        ${pub ? 'Publicado (Sí)' : 'Oculto (No)'}
                      </button>
                    </td>
                    <td>
                      <div class="cp-row-actions">
                        <a href="${safe(r.url)}" target="_blank" rel="noopener noreferrer" class="cp-small cp-small-view">Abrir</a>
                        <button type="button" class="cp-small cp-small-edit" data-edit-rec="${safe(r.idRecurso)}">Editar</button>
                        <button type="button" class="cp-small cp-small-amber" data-toggle-pub-rec="${safe(r.idRecurso)}">${pub ? 'Despublicar' : 'Publicar'}</button>
                        <button type="button" class="cp-small cp-small-red" data-del-rec="${safe(r.idRecurso)}">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </section>
  `;
}

/* ──────────────────────────────────────────────────────────────────────────
   VISTA 3: EVALUACIONES Y EDITOR DE DOBLE PANEL EN TIEMPO REAL
   ────────────────────────────────────────────────────────────────────────── */

function renderPanelIzquierdoVistaPrevia(parsed) {
  const est = parsed.estructura;
  const hojas = est?.hojas || [];
  if (editorHojaActiva >= hojas.length) editorHojaActiva = Math.max(0, hojas.length - 1);
  const hojaActual = hojas[editorHojaActiva] || null;

  return `
    <div class="cp-preview-header">
      <div>
        <span class="cp-eyebrow">PANEL IZQUIERDO · VISTA PREVIA EN TIEMPO REAL</span>
        <h3>${safe(editorForm.nombre || 'Evaluación sin título')}</h3>
        <div class="cp-preview-badges">
          <span class="cp-badge cp-badge-purple">${editorForm.tipo === 'examen' ? 'Examen (1 intento)' : editorForm.tipo === 'simulacro' ? `Simulacro (${editorForm.intentosMaximos || 3} intentos)` : 'Test (Intentos ilimitados)'}</span>
          <span class="cp-badge cp-badge-blue">${est.totalPreguntas} preguntas · 100 pts (${est.puntajePorPregunta} pts c/u)</span>
          <span class="cp-badge cp-badge-green">Corrección: ${editorForm.modalidadCorreccion === 'estricta' ? 'Estricta' : 'Parcial'}</span>
        </div>
      </div>
      <div class="cp-preview-mode-actions">
        <button type="button" id="btnAlternarPruebaEditor" class="cp-btn ${editorModoPrueba ? 'cp-btn-pink' : 'cp-btn-soft'}">
          <i class="fas ${editorModoPrueba ? 'fa-rotate-left' : 'fa-vial-circle-check'}"></i>
          ${editorModoPrueba ? 'Salir de modo prueba' : 'Probar evaluación'}
        </button>
      </div>
    </div>

    ${hojas.length > 1 ? `
      <div class="cp-preview-sheets-bar">
        ${hojas.map((h, idx) => `
          <button type="button" class="cp-sheet-pill ${idx === editorHojaActiva ? 'is-active' : ''}" data-editor-sheet="${idx}">
            Hoja ${idx + 1}${h.titulo && h.titulo !== `Hoja ${idx + 1}` ? `: ${safe(h.titulo)}` : ''} (${h.preguntas.length})
          </button>
        `).join('')}
      </div>
    ` : ''}

    ${editorModoPrueba && editorResultadoPrueba ? `
      <div class="cp-test-score-banner">
        <div>
          <strong>Resultado de simulación (${editorResultadoPrueba.modalidad === 'estricta' ? 'Corrección estricta' : 'Corrección parcial'}):</strong>
          <span>Nota calculada sobre 100 puntos</span>
        </div>
        <div class="cp-test-score-value">${editorResultadoPrueba.nota} / 100</div>
      </div>
    ` : ''}

    ${!hojaActual ? `
      <div class="cp-preview-empty">
        <i class="fas fa-file-circle-plus"></i>
        <p>${parsed.vacio
          ? 'El editor está vacío. Comienza tu evaluación eligiendo una etiqueta raíz o usa los botones del panel derecho para agregar hojas y preguntas.'
          : 'Escribe o inserta una estructura válida con <code>&lt;examen&gt;</code> o <code>&lt;test&gt;</code> y al menos una <code>&lt;Hoja&gt;</code> en el panel derecho.'}</p>
        ${parsed.vacio ? `
          <div class="cp-preview-start-actions">
            <button type="button" class="cp-btn cp-btn-purple" data-insert-xml="iniciarExamen">
              <i class="fas fa-shield-halved"></i> Iniciar con &lt;examen&gt; (Protegido contra copia)
            </button>
            <button type="button" class="cp-btn cp-btn-blue" data-insert-xml="iniciarTest">
              <i class="fas fa-book-open-reader"></i> Iniciar con &lt;test&gt; (Permite copiar para estudio)
            </button>
          </div>
        ` : ''}
      </div>
    ` : `
      <div class="cp-preview-questions">
        ${hojaActual.preguntas.map(p => {
          const esMultiple = p.tipo === 'multiple';
          const sel = Array.isArray(editorRespuestasPrueba[p.idPregunta]) ? editorRespuestasPrueba[p.idPregunta] : [];
          const detSim = editorResultadoPrueba?.detalle?.find(d => d.idPregunta === p.idPregunta);
          return `
            <article class="cp-prev-question ${p.incompleta ? 'is-incomplete' : ''}">
              <div class="cp-prev-qhead">
                <div class="cp-prev-q badges">
                  <span class="cp-prev-qnum">Pregunta ${p.numero}</span>
                  <span class="cp-prev-qtype">${p.tipo === 'multiple' ? 'Opción múltiple' : p.tipo === 'verdaderoFalso' ? 'Verdadero / Falso' : 'Opción única'}</span>
                  <span class="cp-prev-qpts">${p.puntaje} pts</span>
                </div>
                ${p.incompleta ? `<span class="cp-badge cp-badge-amber"><i class="fas fa-triangle-exclamation"></i> Incompleta: ${safe(p.motivosIncompleta.join(', '))}</span>` : ''}
                ${detSim ? `<span class="cp-badge ${detSim.estado === 'correcta' ? 'cp-badge-green' : detSim.estado === 'parcial' ? 'cp-badge-amber' : 'cp-badge-red'}">${detSim.puntosObtenidos} / ${detSim.puntosMaximos} pts</span>` : ''}
              </div>
              <p class="cp-prev-qtitle">${safe(p.encabezado || '(Falta el enunciado en <Encabezado>)')}</p>
              <div class="cp-prev-options">
                ${p.opciones.map(op => {
                  const marcada = sel.includes(op.idOpcion);
                  const mostrarClave = !editorModoPrueba;
                  return `
                    <label class="cp-prev-option ${marcada ? 'is-checked' : ''} ${mostrarClave && op.correcta ? 'is-correct-answer' : ''}">
                      <input
                        type="${esMultiple ? 'checkbox' : 'radio'}"
                        name="prev_${safe(p.idPregunta)}"
                        data-test-q="${safe(p.idPregunta)}"
                        data-test-op="${safe(op.idOpcion)}"
                        data-test-type="${safe(p.tipo)}"
                        ${marcada ? 'checked' : ''}
                      >
                      <span class="cp-prev-op-text">${safe(op.texto || '(Opción vacía)')}</span>
                      ${mostrarClave ? `<span class="cp-prev-op-tag ${op.correcta ? 'is-true' : 'is-false'}">${op.correcta ? 'Correcta' : 'Incorrecta'}</span>` : ''}
                    </label>
                  `;
                }).join('')}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `}

    ${editorModoPrueba && hojaActual ? `
      <div class="cp-preview-test-footer">
        <button type="button" id="btnCalcularPruebaEditor" class="cp-btn cp-btn-green">
          <i class="fas fa-calculator"></i> Calcular puntuación de prueba
        </button>
        <button type="button" id="btnLimpiarPruebaEditor" class="cp-btn cp-btn-soft">
          Reiniciar respuestas
        </button>
      </div>
    ` : ''}
  `;
}

function renderEstadoValidacionEditor(parsed) {
  if (parsed.vacio) {
    return `
      <div class="cp-editor-status is-neutral">
        <i class="fas fa-circle-info"></i>
        <span>Editor listo · Inicia tu evaluación con la etiqueta raíz <code>&lt;examen&gt;</code> (formal, bloquea copia) o <code>&lt;test&gt;</code> (educativo, permite copia) o presiona cualquiera de los botones de inserción.</span>
      </div>
    `;
  }
  if (parsed.valido) {
    const esRaizTest = parsed.estructura.etiquetaRaiz === 'test';
    return `
      <div class="cp-editor-status is-valid">
        <i class="fas fa-circle-check"></i>
        <span>Sintaxis XML válida · Raíz: <strong>&lt;${safe(parsed.estructura.etiquetaRaiz)}&gt;</strong> (${esRaizTest ? 'Permite seleccionar/copiar' : 'Protegido contra copia'}) · <strong>${parsed.estructura.hojas.length}</strong> hoja(s) · <strong>${parsed.estructura.totalPreguntas}</strong> pregunta(s) · <strong>${parsed.estructura.puntajePorPregunta} pts</strong> por pregunta (Total: 100 pts).</span>
      </div>
    `;
  }
  return `
    <div class="cp-editor-status is-invalid">
      <div class="cp-editor-status-head">
        <i class="fas fa-triangle-exclamation"></i>
        <strong>Se detectaron ${parsed.errores.length} observación(es) en las etiquetas:</strong>
      </div>
      <ul>
        ${parsed.errores.slice(0, 6).map(err => `<li>${safe(err)}</li>`).join('')}
      </ul>
    </div>
  `;
}

function renderVistaEvaluaciones() {
  if (!cursos.length) return renderSelectorCursoBarra();
  const actual = cursoActual();
  const listaEv = actual ? evaluacionesDelCurso(actual.idCurso) : [];
  const parsed = parsearXmlEvaluacionCliente(editorForm.xml, editorForm.modalidadCorreccion);

  return `
    ${renderSelectorCursoBarra()}

    <section class="cp-card">
      <div class="cp-section-head">
        <div>
          <p class="cp-eyebrow">Evaluaciones del curso</p>
          <h2>Tests, exámenes y simulacros (${listaEv.length})</h2>
          <p>Administra las evaluaciones del curso seleccionado o abre el editor interactivo de doble panel.</p>
        </div>
        <button type="button" id="btnNuevaEvaluacion" class="cp-btn cp-btn-pink">
          <i class="fas fa-plus"></i> Nueva evaluación en editor
        </button>
      </div>

      ${!listaEv.length ? `<div class="cp-empty">No hay evaluaciones creadas para este curso. Haz clic en <strong>Nueva evaluación en editor</strong> para comenzar.</div>` : `
        <div class="cp-table-wrap">
          <table class="cp-table">
            <thead>
              <tr>
                <th>Nombre de la evaluación</th>
                <th>Modalidad</th>
                <th>Preguntas / Corrección</th>
                <th>Intentos máx.</th>
                <th>Disponibilidad</th>
                <th>Publicado</th>
                <th class="cp-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${listaEv.map(ev => {
                const pub = ev.publicado === 'SI';
                return `
                  <tr>
                    <td>
                      <strong class="cp-cell-title">${safe(ev.nombre)}</strong>
                      ${ev.descripcion ? `<p class="cp-cell-sub">${safe(ev.descripcion)}</p>` : ''}
                    </td>
                    <td><span class="cp-badge cp-badge-purple">${safe(ev.tipoEtiqueta)}</span></td>
                    <td>
                      <strong>${ev.totalPreguntas} preguntas</strong>
                      <p class="cp-cell-sub">Corrección ${ev.modalidadCorreccion === 'estricta' ? 'Estricta' : 'Parcial'}</p>
                    </td>
                    <td>${ev.tipo === 'examen' ? '1 (Único)' : ev.tipo === 'test' ? 'Ilimitados' : ev.intentosMaximos}</td>
                    <td>
                      <span class="cp-dates-text">${ev.fechaInicio ? formatearFechaSimple(ev.fechaInicio) : 'Abierto'} — ${ev.fechaFin ? formatearFechaSimple(ev.fechaFin) : 'Abierto'}</span>
                    </td>
                    <td>
                      <button type="button" class="cp-badge ${pub ? 'cp-badge-green' : 'cp-badge-gray'}" data-toggle-pub-eval="${safe(ev.idEvaluacion)}">
                        ${pub ? 'Publicado' : 'Oculto'}
                      </button>
                    </td>
                    <td>
                      <div class="cp-row-actions">
                        <button type="button" class="cp-small cp-small-edit" data-edit-eval="${safe(ev.idEvaluacion)}"><i class="fas fa-code"></i> Abrir en editor</button>
                        <button type="button" class="cp-small cp-small-amber" data-toggle-pub-eval="${safe(ev.idEvaluacion)}">${pub ? 'Despublicar' : 'Publicar'}</button>
                        <button type="button" class="cp-small cp-small-red" data-del-eval="${safe(ev.idEvaluacion)}">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </section>

    ${editorAbierto ? `
      <section class="cp-card cp-editor-shell" id="panelEditorEvaluacion">
        <div class="cp-section-head">
          <div>
            <p class="cp-eyebrow">${editEvaluacionId ? 'Editando evaluación' : 'Creando nueva evaluación'}</p>
            <h2>Editor de evaluaciones CECARD (Vista previa + Etiquetas XML)</h2>
          </div>
          <div class="cp-head-buttons">
            <button type="button" id="btnCopiarReglasPrompt" class="cp-btn cp-btn-soft" title="Copia las reglas de etiquetas para pegarlas en un chatbot externo">
              <i class="fas fa-copy"></i> Copiar reglas para generar preguntas
            </button>
            <button type="button" id="btnCerrarEditorEval" class="cp-btn cp-btn-soft">
              <i class="fas fa-xmark"></i> Cerrar editor
            </button>
          </div>
        </div>

        <div class="cp-form-grid cp-editor-meta-grid">
          <div class="cp-field">
            <label for="evalNombre">Título de la evaluación <span class="cp-req">*</span></label>
            <input id="evalNombre" class="cp-input" placeholder="Ej. Evaluación Final de Conciliación Extrajudicial" value="${safe(editorForm.nombre)}">
          </div>

          <div class="cp-field">
            <label for="evalTipo">Modalidad de evaluación <span class="cp-req">*</span></label>
            <select id="evalTipo" class="cp-input">
              <option value="test" ${editorForm.tipo === 'test' ? 'selected' : ''}>Test (Intentos ilimitados · conserva mejor nota)</option>
              <option value="examen" ${editorForm.tipo === 'examen' ? 'selected' : ''}>Examen oficial (1 único intento)</option>
              <option value="simulacro" ${editorForm.tipo === 'simulacro' ? 'selected' : ''}>Simulacro de examen (Práctica · intentos configurables)</option>
            </select>
          </div>

          <div class="cp-field">
            <label for="evalCorreccion">Modalidad de corrección (sobre 100 pts)</label>
            <select id="evalCorreccion" class="cp-input">
              <option value="parcial" ${editorForm.modalidadCorreccion === 'parcial' ? 'selected' : ''}>Parcial (Proporcional en múltiples con penalización sin negativos)</option>
              <option value="estricta" ${editorForm.modalidadCorreccion === 'estricta' ? 'selected' : ''}>Estricta (Todo o nada en preguntas múltiples)</option>
            </select>
          </div>

          <div class="cp-field">
            <label for="evalIntentosMax">Intentos máximos ${editorForm.tipo === 'simulacro' ? '*' : ''}</label>
            <input id="evalIntentosMax" type="number" min="1" max="99" class="cp-input"
              value="${editorForm.tipo === 'examen' ? 1 : editorForm.tipo === 'test' ? 0 : (editorForm.intentosMaximos || 3)}"
              ${editorForm.tipo !== 'simulacro' ? 'disabled' : ''}>
          </div>

          <div class="cp-field">
            <label for="evalFechaInicio">Fecha de inicio</label>
            <input id="evalFechaInicio" type="date" class="cp-input" value="${safe(editorForm.fechaInicio)}">
          </div>

          <div class="cp-field">
            <label for="evalFechaFin">Fecha de cierre</label>
            <input id="evalFechaFin" type="date" class="cp-input" value="${safe(editorForm.fechaFin)}">
          </div>

          <div class="cp-field">
            <label for="evalCreditos">Créditos requeridos</label>
            <input id="evalCreditos" type="number" min="0" class="cp-input" value="${Number(editorForm.creditosRequeridos) || 0}">
          </div>

          <div class="cp-field">
            <label for="evalPublicado">Visibilidad al guardar</label>
            <select id="evalPublicado" class="cp-input">
              <option value="SI" ${editorForm.publicado === 'SI' ? 'selected' : ''}>Publicada (Visible)</option>
              <option value="NO" ${editorForm.publicado === 'NO' ? 'selected' : ''}>Oculta (Borrador)</option>
            </select>
          </div>

          <div class="cp-field cp-col-full">
            <label for="evalDescripcion">Instrucciones o descripción para el participante</label>
            <input id="evalDescripcion" class="cp-input" placeholder="Indicaciones breves sobre la evaluación..." value="${safe(editorForm.descripcion)}">
          </div>
        </div>

        <div id="contenedorEstadoValidacionEditor">
          ${renderEstadoValidacionEditor(parsed)}
        </div>

        <div class="cp-split-editor">
          <!-- PANEL IZQUIERDO: VISTA PREVIA EN TIEMPO REAL -->
          <div class="cp-split-left" id="panelIzquierdoPreview">
            ${renderPanelIzquierdoVistaPrevia(parsed)}
          </div>

          <!-- PANEL DERECHO: EDITOR DE ETIQUETAS CON RESALTADO DE SINTAXIS -->
          <div class="cp-split-right">
            <div class="cp-code-toolbar">
              <div>
                <span class="cp-eyebrow">PANEL DERECHO · EDITOR DE ETIQUETAS XML</span>
                <h4>Código de la evaluación</h4>
              </div>
              <div class="cp-code-insert-btns">
                <button type="button" class="cp-tiny-btn" data-insert-xml="iniciarExamen">&lt;examen&gt;</button>
                <button type="button" class="cp-tiny-btn" data-insert-xml="iniciarTest">&lt;test&gt;</button>
                <button type="button" class="cp-tiny-btn" data-insert-xml="hoja">+ &lt;Hoja&gt;</button>
                <button type="button" class="cp-tiny-btn" data-insert-xml="unica">+ Pregunta única</button>
                <button type="button" class="cp-tiny-btn" data-insert-xml="multiple">+ Pregunta múltiple</button>
                <button type="button" class="cp-tiny-btn" data-insert-xml="vf">+ Verdadero/Falso</button>
              </div>
            </div>

            <div class="cp-code-editor-container">
              <pre class="cp-code-highlight" id="xmlHighlightLayer" aria-hidden="true"><code>${resaltarSintaxisXmlEvaluacion(editorForm.xml)}\n</code></pre>
              <textarea
                id="xmlEditorTextarea"
                class="cp-code-textarea"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                placeholder="<examen>\n    <Hoja>\n        ...\n    </Hoja>\n</examen>"
              >${safe(editorForm.xml)}</textarea>
            </div>
          </div>
        </div>

        <div class="cp-editor-footer">
          <p class="cp-muted">Al guardar, el sistema valida las etiquetas y las convierte a JSON seguro antes de almacenarlas en <code>evaluaciones.contenido</code>.</p>
          <div class="cp-actions">
            <button type="button" id="btnGuardarEvaluacion" class="cp-btn cp-btn-purple" ${guardandoEvaluacion ? 'disabled' : ''}>
              <i class="fas ${guardandoEvaluacion ? 'fa-spinner fa-spin' : 'fa-floppy-disk'}"></i>
              ${guardandoEvaluacion ? 'Guardando evaluación...' : (editEvaluacionId ? 'Guardar cambios de la evaluación' : 'Crear y guardar evaluación')}
            </button>
          </div>
        </div>
      </section>
    ` : ''}
  `;
}

/* ──────────────────────────────────────────────────────────────────────────
   VISTA 4: CONSULTA Y REINICIO DE RESULTADOS DE PARTICIPANTES
   ────────────────────────────────────────────────────────────────────────── */

function renderVistaResultados() {
  const actual = cursoActual();
  const idCursoEfectivo = actual ? actual.idCurso : filtroResultados.idCurso;
  const dniQ = filtroResultados.dni.trim().toUpperCase();
  const evalsDisponibles = idCursoEfectivo === 'todos'
    ? evaluaciones
    : evaluaciones.filter(e => e.idCurso === idCursoEfectivo);

  const filtrados = intentos.filter(item => {
    const matchCurso = idCursoEfectivo === 'todos' || item.idCurso === idCursoEfectivo;
    const matchEval = filtroResultados.idEvaluacion === 'todos' || item.idEvaluacion === filtroResultados.idEvaluacion;
    const matchDni = !dniQ || String(item.dni || '').toUpperCase().includes(dniQ);
    return matchCurso && matchEval && matchDni;
  });

  return `
    <section class="cp-card">
      <div class="cp-section-head">
        <div>
          <p class="cp-eyebrow">Consulta de resultados</p>
          <h2>${actual ? `Participantes y notas en: ${actual.nombre} (${filtrados.length})` : `Participantes y mejores notas (${filtrados.length})`}</h2>
          <p>Existe un único registro por combinación de <code>idEvaluacion</code> y <code>dni</code> con la mejor nota y el total de intentos. Por integridad académica no se permite editar notas manualmente; puedes eliminar el registro de un participante para reiniciar su contador y permitirle rendir nuevamente.</p>
        </div>
      </div>

      <div class="cp-filter-grid-3">
        ${!actual ? `
          <div class="cp-field">
            <label for="resFiltroCurso">Filtrar por curso</label>
            <select id="resFiltroCurso" class="cp-input">
              <option value="todos">Todos los cursos</option>
              ${cursos.map(c => `<option value="${safe(c.idCurso)}" ${filtroResultados.idCurso === c.idCurso ? 'selected' : ''}>${safe(c.nombre)}</option>`).join('')}
            </select>
          </div>
        ` : ''}

        <div class="cp-field">
          <label for="resFiltroEval">Filtrar por evaluación</label>
          <select id="resFiltroEval" class="cp-input">
            <option value="todos">Todas las evaluaciones${actual ? ' del curso' : ''}</option>
            ${evalsDisponibles.map(e => `<option value="${safe(e.idEvaluacion)}" ${filtroResultados.idEvaluacion === e.idEvaluacion ? 'selected' : ''}>${safe(e.nombre)} (${safe(e.tipoEtiqueta)})</option>`).join('')}
          </select>
        </div>

        <div class="cp-field">
          <label for="resFiltroDni">Buscar por DNI</label>
          <input id="resFiltroDni" class="cp-input" placeholder="Ej. 12345678..." value="${safe(filtroResultados.dni)}">
        </div>
      </div>

      ${!filtrados.length ? `<div class="cp-empty">No hay registros de participantes con los filtros aplicados.</div>` : `
        <div class="cp-table-wrap">
          <table class="cp-table">
            <thead>
              <tr>
                <th>DNI Participante</th>
                <th>Curso</th>
                <th>Evaluación</th>
                <th>Mejor nota</th>
                <th>Cantidad de intentos</th>
                <th>Primer intento</th>
                <th>Último intento</th>
                <th class="cp-right">Acción administrativa</th>
              </tr>
            </thead>
            <tbody>
              ${filtrados.map(r => `
                <tr>
                  <td><strong class="cp-dni-badge">${safe(r.dni)}</strong></td>
                  <td>${safe(r.nombreCurso)}</td>
                  <td>
                    <strong class="cp-cell-title">${safe(r.nombreEvaluacion)}</strong>
                    <span class="cp-badge cp-badge-purple">${safe(r.tipoEtiqueta)}</span>
                  </td>
                  <td>
                    <span class="cp-grade-pill">${Number(r.nota)} / 100</span>
                  </td>
                  <td><strong>${r.cantidadIntentos}</strong></td>
                  <td>${safe(formatearFechaHora(r.fechaPrimerIntento))}</td>
                  <td>${safe(formatearFechaHora(r.fechaUltimoIntento))}</td>
                  <td class="cp-right">
                    <button
                      type="button"
                      class="cp-small cp-small-red"
                      data-del-intento="${safe(r.idIntento)}"
                      data-eval-id="${safe(r.idEvaluacion)}"
                      data-dni="${safe(r.dni)}"
                      data-eval-nombre="${safe(r.nombreEvaluacion)}"
                    >
                      <i class="fas fa-rotate-left"></i> Eliminar y liberar intento
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </section>
  `;
}

/* ──────────────────────────────────────────────────────────────────────────
   RENDER GENERAL Y EVENTOS
   ────────────────────────────────────────────────────────────────────────── */

function render() {
  asegurarCursoSeleccionado();
  const actual = cursoActual();
  let contenidoVista = '';

  if (!actual) {
    if (vistaActiva === 'resultados') contenidoVista = renderVistaResultados();
    else {
      vistaActiva = 'cursos';
      contenidoVista = renderVistaCursos();
    }
  } else {
    if (vistaActiva === 'cursos') vistaActiva = 'recursos';
    if (vistaActiva === 'recursos') contenidoVista = renderVistaRecursos();
    else if (vistaActiva === 'evaluaciones') contenidoVista = renderVistaEvaluaciones();
    else if (vistaActiva === 'resultados') contenidoVista = renderVistaResultados();
    else if (vistaActiva === 'datosCurso') {
      editCursoId = actual.idCurso;
      contenidoVista = renderFormularioCurso(actual);
    }
  }

  layout('Gestión de programas de capacitación — CECARD', `
    <section class="cp-panel">
      <div class="cp-shell">
        <header class="cp-hero">
          <div>
            <a href="/control.html" class="cp-back"><i class="fas fa-arrow-left"></i> Volver al panel interno</a>
            <p class="cp-eyebrow">Centro de Formación Especializada · Panel interno</p>
            <h1>Gestión de programas de capacitación</h1>
            <p>Administra cursos, asigna docentes, publica recursos en Google Drive y videos Open Graph, diseña evaluaciones en tiempo real y consulta los resultados de los participantes.</p>
          </div>
          <div class="cp-hero-actions">
            <button type="button" id="btnRecargarTodo" class="cp-btn cp-btn-soft" ${cargandoGeneral ? 'disabled' : ''}>
              <i class="fas ${cargandoGeneral ? 'fa-spinner fa-spin' : 'fa-rotate-right'}"></i> Actualizar datos
            </button>
            <button type="button" id="btnSalir" class="cp-btn cp-btn-pink">
              <i class="fas fa-right-from-bracket"></i> Cerrar sesión
            </button>
          </div>
        </header>

        <div id="mensajesModulo"></div>
        ${renderEstadisticas()}
        ${renderNavegacionModulo()}
        ${contenidoVista}
      </div>
    </section>
  `);

  bindEventos();
  hidratarMiniaturasRecursos();
}

function hidratarMiniaturasRecursos() {
  $$('img[data-og-rec-resolve]').forEach(async img => {
    const link = img.getAttribute('data-og-rec-resolve');
    const id = img.getAttribute('data-id');
    if (!link) return;
    const url = await resolverOgImageRecursoCliente(link);
    if (!url) return;
    const item = recursos.find(r => r.idRecurso === id);
    if (item) item.miniatura = url;
    if (img.isConnected) {
      img.src = url;
      img.hidden = false;
      const fb = $(`[data-og-rec-fb="${id}"]`);
      if (fb) fb.hidden = true;
    }
  });
}

async function cargarTodo() {
  if (cargandoGeneral) return;
  cargandoGeneral = true;
  render();
  try {
    const [resProg, resInt] = await Promise.all([
      programasAdminListarBackend(),
      intentosAdminListarBackend()
    ]);
    const dataProg = okData(resProg) || {};
    const dataInt = okData(resInt) || [];

    cursos = Array.isArray(dataProg.cursos) ? dataProg.cursos : [];
    recursos = Array.isArray(dataProg.recursos) ? dataProg.recursos : [];
    evaluaciones = Array.isArray(dataProg.evaluaciones) ? dataProg.evaluaciones : [];
    docentes = Array.isArray(dataProg.docentes) ? dataProg.docentes : [];
    intentos = Array.isArray(dataInt) ? dataInt : [];

    asegurarCursoSeleccionado();
    cargandoGeneral = false;
    render();
  } catch (e) {
    cargandoGeneral = false;
    render();
    mostrarAviso(e.message || 'No se pudieron cargar los datos del módulo.', 'error');
  }
}

/* ── Acciones de Cursos ── */

async function guardarCurso(e) {
  e.preventDefault();
  if (guardandoCurso) return;

  const nombre = $('#cursoNombre')?.value.trim() || '';
  const idDocente = $('#cursoDocente')?.value || '';
  const estado = $('#cursoEstado')?.value || 'Publicado';
  const fechaInicio = $('#cursoFechaInicio')?.value || '';
  const fechaFin = $('#cursoFechaFin')?.value || '';
  const descripcion = $('#cursoDescripcion')?.value.trim() || '';

  if (!nombre) {
    mostrarAviso('Ingresa el nombre del curso.', 'error');
    $('#cursoNombre')?.focus();
    return;
  }
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    mostrarAviso('La fecha de fin no puede ser menor que la fecha de inicio.', 'error');
    return;
  }

  try {
    guardandoCurso = true;
    render();
    const editando = Boolean(editCursoId);
    const r = await cursoGuardarBackend(editando, {
      idCurso: editCursoId,
      nombre,
      idDocente,
      estado,
      fechaInicio,
      fechaFin,
      descripcion
    });
    if (r.success === false) throw new Error(r.message || 'Error al guardar el curso.');
    if (!editando && r.data?.idCurso) {
      cursoSeleccionadoId = r.data.idCurso;
      vistaActiva = 'recursos';
    }
    editCursoId = '';
    mostrarFormNuevoCurso = false;
    guardandoCurso = false;
    await cargarTodo();
    mostrarAviso(editando ? 'Datos del curso actualizados correctamente.' : 'Curso creado. Ahora puedes agregarle sus recursos y evaluaciones.');
  } catch (err) {
    guardandoCurso = false;
    render();
    mostrarAviso(err.message || 'No se pudo guardar el curso.', 'error');
  }
}

async function cambiarEstadoCurso(idCurso, nuevoEstado) {
  try {
    const r = await cursoEstadoBackend(idCurso, nuevoEstado);
    if (r.success === false) throw new Error(r.message || 'No se pudo cambiar el estado.');
    await cargarTodo();
    mostrarAviso(`Estado del curso actualizado a ${nuevoEstado}.`);
  } catch (err) {
    mostrarAviso(err.message || 'Error al actualizar el estado del curso.', 'error');
  }
}

/* ── Acciones de Recursos ── */

async function guardarRecurso(e) {
  e.preventDefault();
  if (guardandoRecurso) return;
  const actual = cursoActual();
  if (!actual) return;

  const nombre = $('#recursoNombre')?.value.trim() || '';
  const tipo = $('#recursoTipo')?.value || 'Video';
  const url = $('#recursoUrl')?.value.trim() || '';
  const descripcion = $('#recursoDescripcion')?.value.trim() || '';
  const fileInput = $('#recursoPdf');
  const archivo = fileInput?.files?.[0] || null;

  if (!nombre) {
    mostrarAviso('Ingresa el nombre del recurso.', 'error');
    $('#recursoNombre')?.focus();
    return;
  }

  const editando = Boolean(editRecursoId);
  if (!editando && !url && !archivo) {
    mostrarAviso('Ingresa una URL válida o adjunta un archivo PDF.', 'error');
    return;
  }

  try {
    guardandoRecurso = true;
    render();

    const payload = {
      idRecurso: editRecursoId,
      idCurso: actual.idCurso,
      nombre,
      tipo,
      url,
      descripcion,
      publicado: 'SI'
    };

    if (archivo) {
      const b64 = await fileBase64(archivo);
      if (b64) {
        payload.pdfBase64 = b64.base64;
        payload.pdfNombre = b64.nombre;
        payload.pdfMimeType = b64.mimeType;
      }
    }

    const r = await recursoGuardarBackend(editando, payload);
    if (r.success === false) throw new Error(r.message || 'No se pudo guardar el recurso.');

    editRecursoId = '';
    previewRecursoOgUrl = '';
    previewRecursoLinkActual = '';
    guardandoRecurso = false;
    await cargarTodo();
    mostrarAviso(editando ? 'Recurso actualizado correctamente.' : 'Recurso agregado correctamente.');
  } catch (err) {
    guardandoRecurso = false;
    render();
    mostrarAviso(err.message || 'Error al guardar el recurso.', 'error');
  }
}

function moverRecursoLocal(idRecurso, dir) {
  const actual = cursoActual();
  if (!actual) return;
  const lista = recursosDelCurso(actual.idCurso);
  const i = lista.findIndex(r => r.idRecurso === idRecurso);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  lista.forEach((item, idx) => {
    const orig = recursos.find(r => r.idRecurso === item.idRecurso);
    if (orig) orig.orden = idx + 1;
  });
  ordenRecursosPendiente = true;
  render();
}

async function guardarOrdenRecursos() {
  const actual = cursoActual();
  if (!actual || guardandoOrdenRecursos) return;
  const ordenes = recursosDelCurso(actual.idCurso).map((r, idx) => ({
    idRecurso: r.idRecurso,
    orden: idx + 1
  }));
  try {
    guardandoOrdenRecursos = true;
    render();
    const r = await recursosOrdenBackend(actual.idCurso, ordenes);
    if (r.success === false) throw new Error(r.message || 'No se pudo guardar el orden.');
    ordenRecursosPendiente = false;
    guardandoOrdenRecursos = false;
    await cargarTodo();
    mostrarAviso('Orden de recursos actualizado.');
  } catch (err) {
    guardandoOrdenRecursos = false;
    render();
    mostrarAviso(err.message || 'Error al guardar el orden.', 'error');
  }
}

/* ── Acciones del Editor de Evaluaciones ── */

function sincronizarCamposEditorDom() {
  if (!editorAbierto) return;
  if ($('#evalNombre')) editorForm.nombre = $('#evalNombre').value;
  if ($('#evalTipo')) editorForm.tipo = $('#evalTipo').value;
  if ($('#evalCorreccion')) editorForm.modalidadCorreccion = $('#evalCorreccion').value;
  if ($('#evalIntentosMax')) editorForm.intentosMaximos = Number($('#evalIntentosMax').value) || 3;
  if ($('#evalFechaInicio')) editorForm.fechaInicio = $('#evalFechaInicio').value;
  if ($('#evalFechaFin')) editorForm.fechaFin = $('#evalFechaFin').value;
  if ($('#evalCreditos')) editorForm.creditosRequeridos = Number($('#evalCreditos').value) || 0;
  if ($('#evalPublicado')) editorForm.publicado = $('#evalPublicado').value;
  if ($('#evalDescripcion')) editorForm.descripcion = $('#evalDescripcion').value;
  if ($('#xmlEditorTextarea')) editorForm.xml = $('#xmlEditorTextarea').value;
}

function actualizarVistaPreviaEnTiempoReal() {
  sincronizarCamposEditorDom();
  const parsed = parsearXmlEvaluacionCliente(editorForm.xml, editorForm.modalidadCorreccion);

  const layer = $('#xmlHighlightLayer');
  const ta = $('#xmlEditorTextarea');
  if (layer) {
    layer.innerHTML = `<code>${resaltarSintaxisXmlEvaluacion(editorForm.xml)}\n</code>`;
    if (ta) {
      layer.scrollTop = ta.scrollTop;
      layer.scrollLeft = ta.scrollLeft;
    }
  }

  const statusCont = $('#contenedorEstadoValidacionEditor');
  if (statusCont) {
    statusCont.innerHTML = renderEstadoValidacionEditor(parsed);
  }

  const leftPanel = $('#panelIzquierdoPreview');
  if (leftPanel) {
    const prevLeftScroll = leftPanel.scrollTop;
    leftPanel.innerHTML = renderPanelIzquierdoVistaPrevia(parsed);
    leftPanel.scrollTop = prevLeftScroll;
    bindEventosPanelIzquierdo();
  }
}

function encontrarPosicionInsercionValida(contenido, posCursor, esHoja) {
  if (esHoja) {
    // Una <Hoja> debe insertarse dentro de <examen> o <test>, nunca fuera de la raíz
    const matchCloseRaiz = /<\/(examen|test)\s*>/i.exec(contenido);
    const matchOpenRaiz = /<(examen|test)(\s[^>]*)?>/i.exec(contenido);
    if (!matchCloseRaiz || !matchOpenRaiz) return contenido.length;

    const minPos = matchOpenRaiz.index + matchOpenRaiz[0].length;
    const maxPos = matchCloseRaiz.index;

    // Si el cursor está dentro de una <Hoja>...</Hoja>, insertar después del cierre </Hoja> más cercano o antes de </examen>
    const antesCursor = contenido.slice(0, posCursor);
    const hojasAbiertasAntes = (antesCursor.match(/<Hoja(\s[^>]*)?>/gi) || []).length;
    const hojasCerradasAntes = (antesCursor.match(/<\/Hoja\s*>/gi) || []).length;
    if (hojasAbiertasAntes > hojasCerradasAntes) {
      const cierreHojaPosterior = contenido.slice(posCursor).search(/<\/Hoja\s*>/i);
      if (cierreHojaPosterior !== -1) {
        const matchCierre = /<\/Hoja\s*>/i.exec(contenido.slice(posCursor));
        return posCursor + cierreHojaPosterior + (matchCierre ? matchCierre[0].length : 7);
      }
    }

    if (posCursor >= minPos && posCursor <= maxPos) return posCursor;
    return maxPos;
  }

  // Para preguntas: deben insertarse siempre dentro de una <Hoja>...</Hoja>
  const regexHojas = /<Hoja(?:\s[^>]*)?>[\s\S]*?<\/Hoja\s*>/gi;
  let m;
  let ultimaHojaCierreIdx = -1;

  while ((m = regexHojas.exec(contenido)) !== null) {
    const inicioHoja = m.index;
    const textoHoja = m[0];
    const cierreMatch = /<\/Hoja\s*>$/i.exec(textoHoja);
    const posAntesCierre = inicioHoja + textoHoja.length - (cierreMatch ? cierreMatch[0].length : 7);
    const matchApertura = /^<Hoja(?:\s[^>]*)?>/i.exec(textoHoja);
    const posDespuesApertura = inicioHoja + (matchApertura ? matchApertura[0].length : 6);

    ultimaHojaCierreIdx = posAntesCierre;

    // Si el cursor está dentro de esta hoja
    if (posCursor >= posDespuesApertura && posCursor <= posAntesCierre) {
      // Verificar que no esté en medio de una <Pregunta>...</Pregunta> abierta
      const subAntes = contenido.slice(posDespuesApertura, posCursor);
      const pregAbiertas = (subAntes.match(/<Pregunta(\s[^>]*)?>/gi) || []).length;
      const pregCerradas = (subAntes.match(/<\/Pregunta\s*>/gi) || []).length;
      if (pregAbiertas > pregCerradas) {
        const resto = contenido.slice(posCursor, posAntesCierre);
        const cierrePreg = /<\/Pregunta\s*>/i.exec(resto);
        if (cierrePreg) {
          return posCursor + cierrePreg.index + cierrePreg[0].length;
        }
      }
      return posCursor;
    }
  }

  if (ultimaHojaCierreIdx !== -1) return ultimaHojaCierreIdx;
  return contenido.length;
}

function insertarFragmentoXml(tipoBloque) {
  const ta = $('#xmlEditorTextarea');
  if (!ta) return;

  // Preservar posiciones de scroll de la ventana, del editor y de la vista previa
  const winScrollX = window.scrollX;
  const winScrollY = window.scrollY;
  const taScrollTop = ta.scrollTop;
  const taScrollLeft = ta.scrollLeft;
  const leftPanel = $('#panelIzquierdoPreview');
  const leftScrollTop = leftPanel ? leftPanel.scrollTop : 0;

  const bloquesPregunta = {
    unica: `<Pregunta tipo="unica">\n    <Encabezado>\n\n    </Encabezado>\n\n    <Opcion correcta="true">\n\n    </Opcion>\n\n    <Opcion correcta="false">\n\n    </Opcion>\n</Pregunta>`,
    multiple: `<Pregunta tipo="multiple">\n    <Encabezado>\n\n    </Encabezado>\n\n    <Opcion correcta="true">\n\n    </Opcion>\n\n    <Opcion correcta="true">\n\n    </Opcion>\n\n    <Opcion correcta="false">\n\n    </Opcion>\n</Pregunta>`,
    vf: `<Pregunta tipo="verdaderoFalso">\n    <Encabezado>\n\n    </Encabezado>\n\n    <Opcion correcta="true">\n        Verdadero\n    </Opcion>\n\n    <Opcion correcta="false">\n        Falso\n    </Opcion>\n</Pregunta>`
  };

  const indentarBloque = (txt, espacios) =>
    txt.split('\n').map(linea => (linea.trim() ? ' '.repeat(espacios) + linea : '')).join('\n');

  let contenido = ta.value;
  const tieneCursorActivo = document.activeElement === ta || (typeof ta.selectionStart === 'number');
  let posCursor = tieneCursorActivo ? ta.selectionStart : contenido.length;
  let nuevoCursorPos = posCursor;

  if (tipoBloque === 'iniciarExamen' || tipoBloque === 'iniciarTest') {
    const tagRaiz = tipoBloque === 'iniciarTest' ? 'test' : 'examen';
    if (!contenido.trim()) {
      const estructuraInicial = `<${tagRaiz}>\n    <Hoja>\n        \n    </Hoja>\n</${tagRaiz}>`;
      contenido = estructuraInicial;
      nuevoCursorPos = `<${tagRaiz}>\n    <Hoja>\n        `.length;
    } else if (/^<(examen|test)\b/i.test(contenido.trim())) {
      // Si ya tiene una etiqueta raíz, cambia la etiqueta raíz existente entre <examen> y <test>
      contenido = contenido
        .replace(/<(examen|test)(\s[^>]*)?>/i, `<${tagRaiz}$2>`)
        .replace(/<\/(examen|test)\s*>/i, `</${tagRaiz}>`);
      nuevoCursorPos = Math.min(posCursor, contenido.length);
    } else {
      contenido = `<${tagRaiz}>\n${contenido}\n</${tagRaiz}>`;
      nuevoCursorPos = contenido.length;
    }
  } else if (tipoBloque === 'hoja') {
    const raizDefault = editorForm.tipo === 'examen' ? 'examen' : 'test';
    if (!contenido.trim()) {
      contenido = `<${raizDefault}>\n    <Hoja>\n        \n    </Hoja>\n</${raizDefault}>`;
      nuevoCursorPos = `<${raizDefault}>\n    <Hoja>\n        `.length;
    } else {
      if (!/<(examen|test)(\s[^>]*)?>/i.test(contenido)) {
        contenido = `<${raizDefault}>\n${contenido}\n</${raizDefault}>`;
      }
      const posInsert = encontrarPosicionInsercionValida(contenido, posCursor, true);
      const bloqueHoja = `\n    <Hoja>\n        \n    </Hoja>\n`;
      contenido = contenido.slice(0, posInsert) + bloqueHoja + contenido.slice(posInsert);
      nuevoCursorPos = posInsert + `\n    <Hoja>\n        `.length;
    }
  } else if (bloquesPregunta[tipoBloque]) {
    const raizDefault = editorForm.tipo === 'examen' ? 'examen' : 'test';
    const preguntaIndentada = `\n${indentarBloque(bloquesPregunta[tipoBloque], 8)}\n`;

    if (!contenido.trim()) {
      const apertura = `<${raizDefault}>\n    <Hoja>`;
      const cierre = `    </Hoja>\n</${raizDefault}>`;
      contenido = `${apertura}${preguntaIndentada}${cierre}`;
      const idxEnc = contenido.indexOf('<Encabezado>');
      nuevoCursorPos = idxEnc !== -1 ? idxEnc + '<Encabezado>\n'.length : contenido.length;
    } else {
      if (!/<(examen|test)(\s[^>]*)?>/i.test(contenido)) {
        contenido = `<${raizDefault}>\n${contenido}\n</${raizDefault}>`;
      }
      if (!/<Hoja(\s[^>]*)?>/i.test(contenido)) {
        const posHoja = encontrarPosicionInsercionValida(contenido, posCursor, true);
        contenido = contenido.slice(0, posHoja) + `\n    <Hoja>\n    </Hoja>\n` + contenido.slice(posHoja);
      }
      const posInsert = encontrarPosicionInsercionValida(contenido, posCursor, false);
      contenido = contenido.slice(0, posInsert) + preguntaIndentada + contenido.slice(posInsert);
      const offsetEnc = preguntaIndentada.indexOf('<Encabezado>');
      nuevoCursorPos = offsetEnc !== -1
        ? posInsert + offsetEnc + '<Encabezado>\n'.length
        : posInsert + preguntaIndentada.length;
    }
  }

  ta.value = contenido;
  editorForm.xml = contenido;

  // Actualizar vista previa y resaltado conservando los scrolls
  actualizarVistaPreviaEnTiempoReal();

  // Restaurar foco y selección sin provocar salto de scroll en la ventana
  try {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(nuevoCursorPos, nuevoCursorPos);
  } catch { /* ignore */ }

  ta.scrollTop = taScrollTop;
  ta.scrollLeft = taScrollLeft;
  const layer = $('#xmlHighlightLayer');
  if (layer) {
    layer.scrollTop = taScrollTop;
    layer.scrollLeft = taScrollLeft;
  }
  if (leftPanel) {
    leftPanel.scrollTop = leftScrollTop;
  }
  if (window.scrollX !== winScrollX || window.scrollY !== winScrollY) {
    window.scrollTo(winScrollX, winScrollY);
  }
}

async function guardarEvaluacion() {
  if (guardandoEvaluacion) return;
  sincronizarCamposEditorDom();
  const actual = cursoActual();
  if (!actual) return;

  if (!editorForm.nombre.trim()) {
    mostrarAviso('Ingresa el título de la evaluación.', 'error');
    $('#evalNombre')?.focus();
    return;
  }

  const parsed = parsearXmlEvaluacionCliente(editorForm.xml, editorForm.modalidadCorreccion);
  if (!parsed.valido) {
    mostrarAviso(`Corrige los errores de etiquetas antes de guardar: ${parsed.errores[0]}`, 'error');
    return;
  }

  try {
    guardandoEvaluacion = true;
    render();
    const editando = Boolean(editEvaluacionId);
    const r = await evaluacionGuardarBackend(editando, {
      idEvaluacion: editEvaluacionId,
      idCurso: actual.idCurso,
      nombre: editorForm.nombre.trim(),
      descripcion: editorForm.descripcion.trim(),
      tipo: editorForm.tipo,
      modalidadCorreccion: editorForm.modalidadCorreccion,
      intentosMaximos: editorForm.intentosMaximos,
      fechaInicio: editorForm.fechaInicio,
      fechaFin: editorForm.fechaFin,
      creditosRequeridos: editorForm.creditosRequeridos,
      publicado: editorForm.publicado,
      xmlContenido: editorForm.xml,
      contenido: JSON.stringify(parsed.estructura)
    });

    if (r.success === false) throw new Error(r.message || 'No se pudo guardar la evaluación.');

    guardandoEvaluacion = false;
    editorAbierto = false;
    editEvaluacionId = '';
    await cargarTodo();
    mostrarAviso(editando ? 'Evaluación actualizada correctamente.' : 'Evaluación creada correctamente.');
  } catch (err) {
    guardandoEvaluacion = false;
    render();
    mostrarAviso(err.message || 'Error al guardar la evaluación.', 'error');
  }
}

function bindEventosPanelIzquierdo() {
  const btnPrueba = $('#btnAlternarPruebaEditor');
  if (btnPrueba) {
    btnPrueba.onclick = () => {
      editorModoPrueba = !editorModoPrueba;
      editorRespuestasPrueba = {};
      editorResultadoPrueba = null;
      actualizarVistaPreviaEnTiempoReal();
    };
  }

  $$('[data-editor-sheet]').forEach(btn => {
    btn.onclick = () => {
      editorHojaActiva = Number(btn.dataset.editorSheet) || 0;
      actualizarVistaPreviaEnTiempoReal();
    };
  });

  $$('input[data-test-q]').forEach(inp => {
    inp.onchange = () => {
      if (!editorModoPrueba) {
        editorModoPrueba = true;
      }
      const idP = inp.dataset.testQ;
      const idOp = inp.dataset.testOp;
      const qtype = inp.dataset.testType;
      if (qtype === 'multiple') {
        const set = new Set(Array.isArray(editorRespuestasPrueba[idP]) ? editorRespuestasPrueba[idP] : []);
        if (inp.checked) set.add(idOp);
        else set.delete(idOp);
        editorRespuestasPrueba[idP] = [...set];
      } else {
        editorRespuestasPrueba[idP] = [idOp];
      }
      editorResultadoPrueba = null;
      actualizarVistaPreviaEnTiempoReal();
    };
  });

  const btnCalc = $('#btnCalcularPruebaEditor');
  if (btnCalc) {
    btnCalc.onclick = () => {
      const parsed = parsearXmlEvaluacionCliente(editorForm.xml, editorForm.modalidadCorreccion);
      editorResultadoPrueba = simularCalificacionEditor(
        parsed.estructura,
        editorRespuestasPrueba,
        editorForm.modalidadCorreccion
      );
      actualizarVistaPreviaEnTiempoReal();
    };
  }

  const btnClearPrueba = $('#btnLimpiarPruebaEditor');
  if (btnClearPrueba) {
    btnClearPrueba.onclick = () => {
      editorRespuestasPrueba = {};
      editorResultadoPrueba = null;
      actualizarVistaPreviaEnTiempoReal();
    };
  }

  $$('#panelIzquierdoPreview [data-insert-xml]').forEach(btn => {
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = e => {
      e.preventDefault();
      insertarFragmentoXml(btn.dataset.insertXml);
    };
  });
}

function bindEventos() {
  bindSalir();

  const btnRecargar = $('#btnRecargarTodo');
  if (btnRecargar) btnRecargar.onclick = cargarTodo;

  $$('[data-vista]').forEach(btn => {
    btn.onclick = () => {
      vistaActiva = btn.dataset.vista;
      render();
    };
  });

  const btnVolverCatalogo = $('#btnVolverCatalogoCursos');
  if (btnVolverCatalogo) {
    btnVolverCatalogo.onclick = () => {
      cursoSeleccionadoId = '';
      editCursoId = '';
      editRecursoId = '';
      editorAbierto = false;
      vistaActiva = 'cursos';
      render();
    };
  }

  $$('[data-enter-admin-course]').forEach(btn => {
    btn.onclick = () => {
      cursoSeleccionadoId = btn.dataset.enterAdminCourse;
      vistaActiva = 'recursos';
      render();
    };
  });

  $$('[data-manage-resultados]').forEach(btn => {
    btn.onclick = () => {
      cursoSeleccionadoId = btn.dataset.manageResultados;
      vistaActiva = 'resultados';
      render();
    };
  });

  const selCurso = $('#selectCursoActivo');
  if (selCurso) {
    selCurso.onchange = e => {
      cursoSeleccionadoId = e.target.value;
      editRecursoId = '';
      ordenRecursosPendiente = false;
      render();
    };
  }

  /* Eventos Vista Cursos */
  const formCurso = $('#formCurso');
  if (formCurso) formCurso.onsubmit = guardarCurso;

  const btnAbrirNuevoCurso = $('#btnAbrirNuevoCurso');
  if (btnAbrirNuevoCurso) {
    btnAbrirNuevoCurso.onclick = () => {
      editCursoId = '';
      mostrarFormNuevoCurso = true;
      render();
      $('#panelFormCurso')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  const btnCancelarCurso = $('#btnCancelarCurso');
  if (btnCancelarCurso) {
    btnCancelarCurso.onclick = () => {
      editCursoId = '';
      mostrarFormNuevoCurso = false;
      render();
    };
  }

  const fTextoCurso = $('#filtroCursoTexto');
  if (fTextoCurso) {
    fTextoCurso.oninput = e => {
      filtroCursos.texto = e.target.value;
      render();
      const el = $('#filtroCursoTexto');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    };
  }

  const fEstadoCurso = $('#filtroCursoEstado');
  if (fEstadoCurso) {
    fEstadoCurso.onchange = e => {
      filtroCursos.estado = e.target.value;
      render();
    };
  }

  $$('[data-edit-curso]').forEach(btn => {
    btn.onclick = () => {
      editCursoId = btn.dataset.editCurso;
      render();
      $('#panelFormCurso')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });

  $$('[data-estado-curso]').forEach(btn => {
    btn.onclick = () => cambiarEstadoCurso(btn.dataset.estadoCurso, btn.dataset.nuevoEstado);
  });

  $$('[data-manage-recursos]').forEach(btn => {
    btn.onclick = () => {
      cursoSeleccionadoId = btn.dataset.manageRecursos;
      vistaActiva = 'recursos';
      render();
    };
  });

  $$('[data-manage-evals]').forEach(btn => {
    btn.onclick = () => {
      cursoSeleccionadoId = btn.dataset.manageEvals;
      vistaActiva = 'evaluaciones';
      render();
    };
  });

  /* Eventos Vista Recursos */
  const formRecurso = $('#formRecurso');
  if (formRecurso) formRecurso.onsubmit = guardarRecurso;

  const recTipo = $('#recursoTipo');
  if (recTipo) {
    recTipo.onchange = () => {
      previewRecursoLinkActual = $('#recursoUrl')?.value || '';
      render();
    };
  }

  const recUrl = $('#recursoUrl');
  if (recUrl) {
    recUrl.oninput = async e => {
      previewRecursoLinkActual = e.target.value;
      const box = $('#boxPreviewVideoRecurso');
      if (!box) return;
      const val = e.target.value.trim();
      const dir = obtenerMiniaturaVideoRecurso(val);
      if (dir) {
        previewRecursoOgUrl = dir;
        box.innerHTML = `<span class="cp-preview-label">Vista previa de miniatura Open Graph</span><div class="cp-video-preview-frame"><img src="${safe(dir)}" alt="Miniatura del video"><span class="cp-video-play-icon"><i class="fas fa-play"></i></span></div>`;
        return;
      }
      const res = await resolverOgImageRecursoCliente(val);
      if (res && $('#recursoUrl')?.value.trim() === val) {
        previewRecursoOgUrl = res;
        box.innerHTML = `<span class="cp-preview-label">Vista previa de miniatura Open Graph</span><div class="cp-video-preview-frame"><img src="${safe(res)}" alt="Miniatura del video"><span class="cp-video-play-icon"><i class="fas fa-play"></i></span></div>`;
      }
    };
  }

  const btnCancelarRec = $('#btnCancelarRecurso');
  if (btnCancelarRec) {
    btnCancelarRec.onclick = () => {
      editRecursoId = '';
      previewRecursoOgUrl = '';
      previewRecursoLinkActual = '';
      render();
    };
  }

  $$('[data-edit-rec]').forEach(btn => {
    btn.onclick = () => {
      editRecursoId = btn.dataset.editRec;
      const item = recursos.find(r => r.idRecurso === editRecursoId);
      previewRecursoLinkActual = item?.url || '';
      previewRecursoOgUrl = item?.miniatura || '';
      render();
      $('#panelFormRecurso')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });

  $$('[data-toggle-pub-rec]').forEach(btn => {
    btn.onclick = async () => {
      const rec = recursos.find(r => r.idRecurso === btn.dataset.togglePubRec);
      if (!rec) return;
      const nuevo = rec.publicado === 'SI' ? 'NO' : 'SI';
      try {
        const r = await recursoPublicarBackend(rec.idRecurso, nuevo);
        if (r.success === false) throw new Error(r.message);
        await cargarTodo();
        mostrarAviso(`Recurso ${nuevo === 'SI' ? 'publicado' : 'ocultado'}.`);
      } catch (err) {
        mostrarAviso(err.message || 'Error al actualizar recurso.', 'error');
      }
    };
  });

  $$('[data-del-rec]').forEach(btn => {
    btn.onclick = async () => {
      const rec = recursos.find(r => r.idRecurso === btn.dataset.delRec);
      if (!rec || !confirm(`¿Eliminar el recurso "${rec.nombre}"?`)) return;
      try {
        const r = await recursoEliminarBackend(rec.idRecurso);
        if (r.success === false) throw new Error(r.message);
        await cargarTodo();
        mostrarAviso('Recurso eliminado.');
      } catch (err) {
        mostrarAviso(err.message || 'Error al eliminar recurso.', 'error');
      }
    };
  });

  $$('[data-move-rec]').forEach(btn => {
    btn.onclick = () => moverRecursoLocal(btn.dataset.moveRec, Number(btn.dataset.dir));
  });

  const btnOrdenRec = $('#btnGuardarOrdenRecursos');
  if (btnOrdenRec) btnOrdenRec.onclick = guardarOrdenRecursos;

  /* Eventos Vista Evaluaciones y Editor Doble Panel */
  const btnNuevaEval = $('#btnNuevaEvaluacion');
  if (btnNuevaEval) {
    btnNuevaEval.onclick = () => {
      const actual = cursoActual();
      editEvaluacionId = '';
      editorAbierto = true;
      editorHojaActiva = 0;
      editorModoPrueba = false;
      editorRespuestasPrueba = {};
      editorResultadoPrueba = null;
      editorForm = {
        idCurso: actual?.idCurso || '',
        nombre: '',
        descripcion: '',
        tipo: 'test',
        modalidadCorreccion: 'parcial',
        creditosRequeridos: 0,
        fechaInicio: '',
        fechaFin: '',
        intentosMaximos: 3,
        publicado: 'SI',
        xml: ''
      };
      render();
      setTimeout(() => $('#panelEditorEvaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };
  }

  $$('[data-edit-eval]').forEach(btn => {
    btn.onclick = () => {
      const ev = evaluaciones.find(e => e.idEvaluacion === btn.dataset.editEval);
      if (!ev) return;
      editEvaluacionId = ev.idEvaluacion;
      editorAbierto = true;
      editorHojaActiva = 0;
      editorModoPrueba = false;
      editorRespuestasPrueba = {};
      editorResultadoPrueba = null;
      const xmlReconstruido = ev.xmlOriginal || reconstruirXmlDesdeEstructura(ev.estructura);
      editorForm = {
        idCurso: ev.idCurso,
        nombre: ev.nombre || '',
        descripcion: ev.descripcion || '',
        tipo: ev.tipo || 'test',
        modalidadCorreccion: ev.modalidadCorreccion || 'parcial',
        creditosRequeridos: Number(ev.creditosRequeridos) || 0,
        fechaInicio: ev.fechaInicio || '',
        fechaFin: ev.fechaFin || '',
        intentosMaximos: ev.intentosMaximos || 3,
        publicado: ev.publicado || 'SI',
        xml: xmlReconstruido
      };
      render();
      setTimeout(() => $('#panelEditorEvaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };
  });

  $$('[data-toggle-pub-eval]').forEach(btn => {
    btn.onclick = async () => {
      const ev = evaluaciones.find(e => e.idEvaluacion === btn.dataset.togglePubEval);
      if (!ev) return;
      const nuevo = ev.publicado === 'SI' ? 'NO' : 'SI';
      try {
        const r = await evaluacionPublicarBackend(ev.idEvaluacion, nuevo);
        if (r.success === false) throw new Error(r.message);
        await cargarTodo();
        mostrarAviso(`Evaluación ${nuevo === 'SI' ? 'publicada' : 'ocultada'}.`);
      } catch (err) {
        mostrarAviso(err.message || 'Error al cambiar visibilidad.', 'error');
      }
    };
  });

  $$('[data-del-eval]').forEach(btn => {
    btn.onclick = async () => {
      const ev = evaluaciones.find(e => e.idEvaluacion === btn.dataset.delEval);
      if (!ev || !confirm(`¿Eliminar la evaluación "${ev.nombre}"?`)) return;
      try {
        const r = await evaluacionEliminarBackend(ev.idEvaluacion);
        if (r.success === false) throw new Error(r.message);
        if (editEvaluacionId === ev.idEvaluacion) {
          editorAbierto = false;
          editEvaluacionId = '';
        }
        await cargarTodo();
        mostrarAviso('Evaluación eliminada.');
      } catch (err) {
        mostrarAviso(err.message || 'Error al eliminar evaluación.', 'error');
      }
    };
  });

  const btnCerrarEditor = $('#btnCerrarEditorEval');
  if (btnCerrarEditor) {
    btnCerrarEditor.onclick = () => {
      editorAbierto = false;
      editEvaluacionId = '';
      render();
    };
  }

  const btnCopiarReglas = $('#btnCopiarReglasPrompt');
  if (btnCopiarReglas) {
    btnCopiarReglas.onclick = async () => {
      try {
        await navigator.clipboard.writeText(REGLAS_SINTAXIS_CHATBOT);
        mostrarAviso('Reglas de sintaxis XML copiadas al portapapeles. Pégalas en tu chatbot externo para generar preguntas.');
      } catch {
        mostrarAviso('No se pudo copiar automáticamente.', 'error');
      }
    };
  }

  const taXml = $('#xmlEditorTextarea');
  const preXml = $('#xmlHighlightLayer');
  if (taXml) {
    taXml.oninput = () => actualizarVistaPreviaEnTiempoReal();
    taXml.onscroll = () => {
      if (preXml) {
        preXml.scrollTop = taXml.scrollTop;
        preXml.scrollLeft = taXml.scrollLeft;
      }
    };
  }

  ['#evalNombre', '#evalCorreccion', '#evalIntentosMax', '#evalDescripcion'].forEach(sel => {
    const el = $(sel);
    if (el) el.oninput = () => actualizarVistaPreviaEnTiempoReal();
  });

  const selTipoEval = $('#evalTipo');
  if (selTipoEval) {
    selTipoEval.onchange = () => {
      sincronizarCamposEditorDom();
      const inpMax = $('#evalIntentosMax');
      if (inpMax) {
        inpMax.disabled = editorForm.tipo !== 'simulacro';
        inpMax.value = editorForm.tipo === 'examen' ? 1 : editorForm.tipo === 'test' ? 0 : (editorForm.intentosMaximos || 3);
      }
      actualizarVistaPreviaEnTiempoReal();
    };
  }

  $$('[data-insert-xml]').forEach(btn => {
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = e => {
      e.preventDefault();
      insertarFragmentoXml(btn.dataset.insertXml);
    };
  });

  const btnGuardarEval = $('#btnGuardarEvaluacion');
  if (btnGuardarEval) btnGuardarEval.onclick = guardarEvaluacion;

  bindEventosPanelIzquierdo();

  /* Eventos Vista Resultados */
  const resCurso = $('#resFiltroCurso');
  if (resCurso) {
    resCurso.onchange = e => {
      filtroResultados.idCurso = e.target.value;
      filtroResultados.idEvaluacion = 'todos';
      render();
    };
  }

  const resEval = $('#resFiltroEval');
  if (resEval) {
    resEval.onchange = e => {
      filtroResultados.idEvaluacion = e.target.value;
      render();
    };
  }

  const resDni = $('#resFiltroDni');
  if (resDni) {
    resDni.oninput = e => {
      filtroResultados.dni = e.target.value;
      render();
      const el = $('#resFiltroDni');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    };
  }

  $$('[data-del-intento]').forEach(btn => {
    btn.onclick = async () => {
      const idIntento = btn.dataset.delIntento;
      const idEvaluacion = btn.dataset.evalId;
      const dni = btn.dataset.dni;
      const nombreEv = btn.dataset.evalNombre;

      const confirmado = confirm(
        `¿Confirmas eliminar el registro completo del participante con DNI ${dni} en la evaluación "${nombreEv}"?\n\n` +
        `Esta acción:\n` +
        `• Eliminará su nota registrada.\n` +
        `• Reiniciará su contador de intentos a cero.\n` +
        `• Eliminará sus respuestas asociadas.\n` +
        `• Liberará su participación para que pueda comenzar nuevamente.\n` +
        `(No afectará resultados del participante en otras evaluaciones).`
      );
      if (!confirmado) return;

      try {
        const r = await intentoEliminarBackend(idIntento, idEvaluacion, dni);
        if (r.success === false) throw new Error(r.message || 'No se pudo eliminar el registro.');
        await cargarTodo();
        mostrarAviso(`Registro del DNI ${dni} eliminado. Su participación en "${nombreEv}" ha sido reiniciada.`);
      } catch (err) {
        mostrarAviso(err.message || 'Error al eliminar el registro del participante.', 'error');
      }
    };
  });
}

if (ses) {
  cargarTodo();
}
