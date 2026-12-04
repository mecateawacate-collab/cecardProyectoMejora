/* ─────────────────────────────────────────────────────────
   GESTIÓN — Decisiones del Tribunal
   Formulario reciclado de control-decisiones.html integrado
   directamente en registros.html (sin login adicional).
   Guarda en las hojas "decisiones" y "decision_archivos".
   ───────────────────────────────────────────────────────── */

window.GestionDecisiones = (() => {
  'use strict';

  let exp                  = null;
  let expId                = null;
  let registrosDecision    = [];
  let decisionesPublicadas = [];
  let cargado              = false;
  let localFiles           = [];

  function panel() { return document.getElementById('panelDecisiones'); }
  function el(id)  { return document.getElementById(id); }

  /* ── API pública ── */
  function render(expediente) {
    const nuevaId = expediente?.idExpediente;
    if (cargado && nuevaId === expId) {
      renderPanelDecision();
      return;
    }

    exp                  = expediente;
    expId                = nuevaId;
    cargado              = false;
    registrosDecision    = [];
    decisionesPublicadas = [];
    localFiles           = [];

    const p = panel();
    if (!p || !exp) return;

    p.innerHTML = '<p class="tab-cargando">Cargando decisiones y documentos del expediente…</p>';
    cargarPanel();
  }

  function reset() {
    exp                  = null;
    expId                = null;
    cargado              = false;
    registrosDecision    = [];
    decisionesPublicadas = [];
    localFiles           = [];
  }

  /* ── Enlaces de archivos de un registro procesado ── */
  function archivoLinksRegistro(r) {
    const out = [];
    if (/^https?:\/\//i.test(r.pdf || '')) {
      out.push({
        idRegistro: r.idRegistro,
        tipoArchivo: 'PDF',
        nombre: `${r.codigo || r.idRegistro} - PDF`,
        url: r.pdf
      });
    }
    if (/^https?:\/\//i.test(r.word || '')) {
      out.push({
        idRegistro: r.idRegistro,
        tipoArchivo: 'Word',
        nombre: `${r.codigo || r.idRegistro} - Word`,
        url: r.word
      });
    }
    String(r.anexo || '')
      .split(/\s*\|\s*/)
      .filter(x => /^https?:\/\//i.test(x))
      .forEach((url, i) => {
        out.push({
          idRegistro: r.idRegistro,
          tipoArchivo: 'Anexo',
          nombre: `${r.codigo || r.idRegistro} - Anexo ${i + 1}`,
          url
        });
      });
    return out;
  }

  function formatSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function setMsg(texto, tipo) {
    const m = el('decMsg');
    if (!m) return;
    m.textContent = texto;
    m.className = `tab-msg${tipo === 'ok' ? ' tab-msg-ok' : tipo === 'error' ? ' tab-msg-error' : ''}`;
    m.hidden = !texto;
  }

  function archivosSeleccionados() {
    return [...(panel()?.querySelectorAll('.archivo-decision:checked') ?? [])].map(x => ({
      idRegistro: x.dataset.registro,
      tipoArchivo: x.dataset.tipo,
      nombre: x.dataset.nombre,
      url: x.dataset.url
    }));
  }

  async function archivosNuevos() {
    const inputFiles = Array.from(el('archivosDecision')?.files || []);
    const fuente = localFiles.length ? localFiles : inputFiles;
    return Promise.all(
      fuente.map(async f => {
        const x = await fileBase64(f);
        return {
          nombre: x.nombre,
          mimeType: x.mimeType,
          base64: x.base64
        };
      })
    );
  }

  /* ── Carga de datos desde el backend ── */
  async function cargarPanel(mensajeExito = '') {
    const p = panel();
    if (!p || !exp) return;

    try {
      const r = await cargarPanelDecisionesAdminBackend(exp);
      registrosDecision    = r.data?.registros || [];
      decisionesPublicadas = r.data?.decisiones || [];
      cargado              = true;
      renderPanelDecision();
      if (mensajeExito) setMsg(mensajeExito, 'ok');
    } catch (error) {
      p.innerHTML = `
        <div class="tab-error">
          <p>${safe(error.message || 'No se pudieron cargar las decisiones del tribunal.')}</p>
          <button type="button" id="decBtnReintentar" class="btn btn-soft btn-xs mt-2">
            <i class="fas fa-rotate-right"></i> Reintentar
          </button>
        </div>`;
      const btnReintentar = el('decBtnReintentar');
      if (btnReintentar) btnReintentar.onclick = () => cargarPanel();
    }
  }

  /* ── Vista previa de archivos locales seleccionados ── */
  function renderFilesPreview() {
    const preview = el('decFilesPreview');
    if (!preview) return;

    if (!localFiles.length) {
      preview.innerHTML = '';
      return;
    }

    preview.innerHTML = `
      <div class="ord-local-files-wrap">
        <small class="ord-archivos-existentes-sub">Archivos nuevos por adjuntar (${localFiles.length}):</small>
        <div class="ord-archivos-existentes-tags">
          ${localFiles.map((f, i) => `
            <div class="ord-file-tag">
              <span class="ord-badge-tipo"><i class="fas fa-file-lines"></i> Nuevo</span>
              <span class="ord-file-name" title="${safe(f.name)}">${safe(f.name)}</span>
              <span class="ord-file-size">${formatSize(f.size)}</span>
              <button type="button" class="ord-file-del" data-idx="${i}" title="Quitar archivo">
                <i class="fas fa-xmark"></i>
              </button>
            </div>`).join('')}
        </div>
      </div>
    `;

    preview.querySelectorAll('.ord-file-del').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.idx);
        localFiles.splice(idx, 1);
        renderFilesPreview();
      };
    });
  }

  /* ── Render del formulario reciclado y lista de decisiones ── */
  function renderPanelDecision() {
    const p = panel();
    if (!p || !exp) return;

    const registrosHtml = registrosDecision
      .map(r => {
        const archivos = archivoLinksRegistro(r);
        if (!archivos.length) return '';
        return `
          <article class="decision-registro">
            <div class="decision-registro-head">
              <strong>${safe(r.codigo || r.idRegistro)}</strong>
              <small>${safe(r.fechaEnvio || '—')} · ${safe(r.emisor || r.parte || '—')}</small>
            </div>
            ${r.materia ? `<p class="decision-registro-materia">${safe(r.materia)}</p>` : ''}
            <p>${safe(r.sumilla || '')}</p>
            <div class="decision-archivos">
              ${archivos.map(a => `
                <label class="decision-archivo-item">
                  <input type="checkbox" class="archivo-decision"
                    data-registro="${safe(a.idRegistro)}"
                    data-tipo="${safe(a.tipoArchivo)}"
                    data-nombre="${safe(a.nombre)}"
                    data-url="${safe(a.url)}">
                  <span class="notif-badge-tipo">${safe(a.tipoArchivo)}</span>
                  <span class="decision-archivo-nombre">${safe(a.nombre)}</span>
                  <a href="${safe(a.url)}" target="_blank" rel="noopener" class="decision-archivo-ver" title="Ver documento">
                    <i class="fas fa-arrow-up-right-from-square"></i>
                  </a>
                </label>`).join('')}
            </div>
          </article>`;
      })
      .filter(Boolean)
      .join('');

    const trabajadorActivo = typeof getTrabajador === 'function' ? getTrabajador() : null;
    const rolTrabajador = String(trabajadorActivo?.rol || 'trabajador').trim();
    const esRolArbitro = rolTrabajador.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === 'arbitro';
    const etiquetaResponsable = esRolArbitro
      ? `${trabajadorActivo?.nombre || 'Árbitro'} (Rol: arbitro · ID: ${trabajadorActivo?.id || '—'})`
      : `${trabajadorActivo?.nombre || 'Trabajador'} (Rol: ${rolTrabajador} · ID: ${trabajadorActivo?.id || '—'})`;

    const decisionesHtml = decisionesPublicadas
      .map(d => `
        <article class="decision-publicada">
          <div class="decision-publicada-top">
            <div>
              <strong>${safe(d.asunto || 'Decisión del Tribunal')}</strong>
              <small>${safe(d.fecha || d.fechaCreacion || '—')}${d.arbitro ? ` · Publicado por: ${safe(d.arbitro)}` : ''}${d.arbitroUsuarioId ? ` (ID: ${safe(d.arbitroUsuarioId)})` : ''}</small>
            </div>
            <span class="ord-badge-estado ord-est-vigente">${safe(d.estado || 'Publicada')}</span>
          </div>
          <p>${safe(d.mensaje || '')}</p>
          <div class="decision-links">
            ${(d.archivos || []).map(a => `
              <a href="${safe(a.url)}" target="_blank" rel="noopener">
                <i class="fas fa-paperclip"></i> ${safe(a.tipoArchivo || 'Archivo')}: ${safe(a.nombre || 'Documento')}
              </a>`).join('')}
          </div>
        </article>`)
      .join('');

    p.innerHTML = `
      <!-- Cabecera + botones -->
      <div class="tab-header">
        <h3 class="tab-titulo">
          <i class="fas fa-gavel mr-1"></i> Decisiones del Tribunal
        </h3>
        <div style="display:flex;gap:.5rem;align-items:center;">
          <button type="button" id="decBtnActualizar" class="btn btn-soft btn-xs" title="Actualizar lista">
            <i class="fas fa-rotate-right"></i> Actualizar
          </button>
          <button type="button" id="decBtnNueva" class="btn btn-pink btn-xs">
            + Nueva decisión
          </button>
        </div>
      </div>

      <!-- Formulario nueva decisión (oculto por defecto) -->
      <div id="decForm" class="ord-form" hidden>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-bottom:.75rem;">
          <h4 id="decFormTitulo" class="ord-form-titulo" style="margin-bottom:0;">Nueva Decisión del Tribunal</h4>
          <span class="doc-personal-badge" title="Se registrará el rol e ID del trabajador que realiza la publicación">
            <i class="fas fa-user-check"></i> ${safe(etiquetaResponsable)}
          </span>
        </div>

        <div class="grid-form">
          <label>Asunto de la decisión <span class="req">*</span>
            <input id="asuntoDecision" class="campo" type="text"
              placeholder="Asunto de la decisión (Ej: Resolución N.º 01 — Admisión de demanda)">
          </label>

          <label>Fecha
            <input id="decFecha" type="date" class="campo">
          </label>

          <label style="grid-column:1/-1">Descripción o mensaje <small class="text-xs text-gray-500 font-normal">(opcional)</small>
            <textarea id="mensajeDecision" class="campo" rows="3"
              placeholder="Descripción o mensaje de la decisión del tribunal…"></textarea>
          </label>

          <!-- Documentos procesados del expediente (desplegable, opcional) -->
          <div style="grid-column:1/-1" class="ord-adjunto-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;">
              <span class="ord-adjunto-label" style="margin-bottom:0;">
                Documentos procesados del expediente <small class="text-xs text-gray-500 font-normal">(opcional)</small>:
              </span>
              <button type="button" id="decToggleDocs" class="btn btn-soft btn-xs">
                <i class="fas fa-chevron-down mr-1"></i> Desplegar documentos (${registrosDecision.length})
              </button>
            </div>
            <div id="decRegistrosContenedor" style="display:none;margin-top:.6rem;">
              <div class="decision-registros" style="margin-bottom:0;">
                ${registrosHtml || '<p class="decision-vacio-docs">No hay documentos procesados disponibles en este expediente.</p>'}
              </div>
            </div>
          </div>

          <!-- Documentos desde la PC (subir desde PC, opcional) -->
          <div style="grid-column:1/-1" class="ord-adjunto-box">
            <span class="ord-adjunto-label">Documentos desde la PC (subir desde PC) <small class="text-xs text-gray-500 font-normal">(opcional)</small>:</span>
            <label class="notif-upload-btn ord-file-btn">
              <input type="file" id="archivosDecision" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,image/*">
              <i class="fas fa-folder-open"></i>
              <span>Seleccionar documentos desde mi PC</span>
            </label>
            <div id="decFilesPreview" class="ord-file-preview"></div>
          </div>
        </div>

        <p id="decMsg" class="tab-msg" hidden></p>

        <div class="acciones mt-3">
          <button type="button" id="decBtnGuardar" class="btn btn-pink">Publicar decisión</button>
          <button type="button" id="decBtnCancelar" class="btn btn-soft">Cancelar</button>
        </div>
      </div>

      <!-- Lista de decisiones publicadas -->
      <section class="decision-publicadas-sec">
        <div class="tab-header">
          <h4 class="tab-titulo">
            Decisiones publicadas (${decisionesPublicadas.length})
          </h4>
        </div>
        <div class="decision-lista">
          ${decisionesHtml || '<div class="tab-vacio">Todavía no hay decisiones publicadas para este expediente.</div>'}
        </div>
      </section>
    `;

    renderFilesPreview();
    bindEventos();
  }

  function abrirForm() {
    const form = el('decForm');
    if (!form) return;

    form.hidden = false;
    setMsg('', '');
    localFiles = [];
    if (el('asuntoDecision')) el('asuntoDecision').value = '';
    if (el('decFecha')) el('decFecha').value = new Date().toISOString().slice(0, 10);
    if (el('mensajeDecision')) el('mensajeDecision').value = '';
    panel()?.querySelectorAll('.archivo-decision').forEach(chk => { chk.checked = false; });
    if (el('archivosDecision')) el('archivosDecision').value = '';

    const contenedorDocs = el('decRegistrosContenedor');
    if (contenedorDocs) contenedorDocs.style.display = 'none';
    const btnToggle = el('decToggleDocs');
    if (btnToggle) {
      btnToggle.innerHTML = `<i class="fas fa-chevron-down mr-1"></i> Desplegar documentos (${registrosDecision.length})`;
    }

    renderFilesPreview();
    el('asuntoDecision')?.focus();
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function cerrarForm() {
    const form = el('decForm');
    if (form) form.hidden = true;
    if (el('asuntoDecision')) el('asuntoDecision').value = '';
    if (el('decFecha')) el('decFecha').value = '';
    if (el('mensajeDecision')) el('mensajeDecision').value = '';
    panel()?.querySelectorAll('.archivo-decision').forEach(chk => { chk.checked = false; });
    if (el('archivosDecision')) el('archivosDecision').value = '';

    const contenedorDocs = el('decRegistrosContenedor');
    if (contenedorDocs) contenedorDocs.style.display = 'none';
    const btnToggle = el('decToggleDocs');
    if (btnToggle) {
      btnToggle.innerHTML = `<i class="fas fa-chevron-down mr-1"></i> Desplegar documentos (${registrosDecision.length})`;
    }

    localFiles = [];
    renderFilesPreview();
    setMsg('', '');
  }

  function bindEventos() {
    const btnNueva = el('decBtnNueva');
    if (btnNueva) btnNueva.onclick = () => abrirForm();

    const btnCancelar = el('decBtnCancelar');
    if (btnCancelar) btnCancelar.onclick = cerrarForm;

    const btnGuardar = el('decBtnGuardar');
    if (btnGuardar) btnGuardar.onclick = publicarDecision;

    const btnToggleDocs = el('decToggleDocs');
    const contenedorDocs = el('decRegistrosContenedor');
    if (btnToggleDocs && contenedorDocs) {
      btnToggleDocs.onclick = () => {
        const estaOculto = contenedorDocs.style.display === 'none' || !contenedorDocs.style.display;
        if (estaOculto) {
          contenedorDocs.style.display = 'block';
          btnToggleDocs.innerHTML = `<i class="fas fa-chevron-up mr-1"></i> Plegar documentos (${registrosDecision.length})`;
        } else {
          contenedorDocs.style.display = 'none';
          btnToggleDocs.innerHTML = `<i class="fas fa-chevron-down mr-1"></i> Desplegar documentos (${registrosDecision.length})`;
        }
      };
    }

    const fileInput = el('archivosDecision');
    if (fileInput) {
      fileInput.onchange = e => {
        const seleccionados = Array.from(e.target.files || []);
        if (seleccionados.length) {
          localFiles = [...localFiles, ...seleccionados];
          renderFilesPreview();
          fileInput.value = '';
        }
      };
    }

    const btnActualizar = el('decBtnActualizar');
    if (btnActualizar) {
      btnActualizar.onclick = () => {
        cargado = false;
        cargarPanel();
      };
    }
  }

  function fechaHoyDDMMAAAA() {
    const ahora = new Date();
    const d = String(ahora.getDate()).padStart(2, '0');
    const m = String(ahora.getMonth() + 1).padStart(2, '0');
    const y = ahora.getFullYear();
    return `${d}/${m}/${y}`;
  }

  function normalizarFechaDDMMAAAA(valorFecha) {
    if (!valorFecha) return fechaHoyDDMMAAAA();
    if (/^\d{4}-\d{2}-\d{2}$/.test(valorFecha)) {
      const [y, m, d] = valorFecha.split('-');
      return `${d}/${m}/${y}`;
    }
    return valorFecha;
  }

  /* ── Publicar decisión en "decisiones" y "decision_archivos" ── */
  async function publicarDecision(e) {
    if (e?.preventDefault) e.preventDefault();

    const asunto = (el('asuntoDecision')?.value || '').trim();
    if (!asunto) {
      setMsg('El asunto de la decisión es obligatorio.', 'error');
      return;
    }

    const fechaInput = el('decFecha')?.value || '';
    const fechaVal = normalizarFechaDDMMAAAA(fechaInput);
    const fechaCreacionVal = fechaHoyDDMMAAAA();
    const mensaje = (el('mensajeDecision')?.value || '').trim();
    const existentes = archivosSeleccionados();

    const btn = el('decBtnGuardar');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publicando…';
    }
    setMsg('', '');

    try {
      const nuevos = await archivosNuevos();
      const requestId = crypto.randomUUID?.() || `DEC-${Date.now()}`;
      const r = await crearDecisionAdminBackend(exp, {
        asunto,
        mensaje,
        fecha: fechaVal,
        fechaCreacion: fechaCreacionVal,
        archivos: existentes,
        archivosNuevos: nuevos,
        requestId
      });

      setMsg(r.message || 'Decisión publicada correctamente.', 'ok');
      setTimeout(async () => {
        cerrarForm();
        cargado = false;
        await cargarPanel();
      }, 700);
    } catch (error) {
      setMsg(error.message || 'No se pudo publicar la decisión.', 'error');
    } finally {
      const b = el('decBtnGuardar');
      if (b) {
        b.disabled = false;
        b.innerHTML = 'Publicar decisión';
      }
    }
  }

  return { render, reset };
})();

