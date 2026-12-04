/* ─────────────────────────────────────────────────────────
   GESTIÓN — Órdenes de Secretaría
   Gestión completa de órdenes de secretaría para el expediente activo.
   Conectado con backend (Google Sheets hoja "ordenes" y carpeta "ordenes/" en Google Drive).
   Soporte para múltiples documentos subidos desde la PC.
   ───────────────────────────────────────────────────────── */

window.GestionOrdenes = (() => {
  'use strict';

  let exp                 = null;
  let expId               = null;
  let ordenes             = [];
  let cargado             = false;
  let editandoId          = null;
  let localFiles          = []; // File[] seleccionados desde la PC
  let archivosExistentes  = []; // string[] URLs ya asociadas a la orden en edición

  function panel() { return document.getElementById('panelOrdenes'); }
  function el(id)  { return document.getElementById(id); }

  /* ── API pública ────────────────────────────────────────── */
  function render(expediente) {
    const nuevaId = expediente?.idExpediente;

    if (cargado && nuevaId === expId) {
      renderLista();
      return;
    }

    exp                = expediente;
    expId              = nuevaId;
    cargado            = false;
    ordenes            = [];
    editandoId         = null;
    localFiles         = [];
    archivosExistentes = [];

    const p = panel();
    if (!p || !exp) return;

    p.innerHTML = buildShell();
    bindPanel();
    cargar();
  }

  function reset() {
    exp                = null;
    expId              = null;
    cargado            = false;
    ordenes            = [];
    editandoId         = null;
    localFiles         = [];
    archivosExistentes = [];
  }

  /* ── Shell principal ──────────────────────────────────── */
  function buildShell() {
    return `
      <!-- Cabecera + botón -->
      <div class="tab-header">
        <h3 class="tab-titulo">Órdenes de Secretaría</h3>
        <button id="ordBtnNueva" class="btn btn-pink btn-xs">+ Nueva orden</button>
      </div>

      <!-- Formulario nueva/editar orden (oculto por defecto) -->
      <div id="ordForm" class="ord-form" hidden>
        <h4 id="ordFormTitulo" class="ord-form-titulo">Nueva Orden de Secretaría</h4>
        <div class="grid-form">
          <label>N.º de Orden <span class="req">*</span>
            <input id="ordNro" class="campo" placeholder="Ej: 001-2026">
          </label>
          <label>Fecha
            <input id="ordFecha" type="date" class="campo">
          </label>
          <label>Tipo de orden
            <input id="ordTipo" type="text" class="campo" placeholder="Ej: Admisión, Citación, Requerimiento…">
          </label>
          <input type="hidden" id="ordEstado" value="Vigente">
          <label style="grid-column:1/-1">Descripción / Fundamento
            <textarea id="ordDesc" class="campo" rows="3"
              placeholder="Describe el objeto y fundamento de la orden…"></textarea>
          </label>
          <label style="grid-column:1/-1">Parte resolutiva
            <textarea id="ordResoluciones" class="campo" rows="2"
              placeholder="Indica qué se resuelve u ordena concretamente…"></textarea>
          </label>

          <!-- Documentos: múltiples archivos de la PC -->
          <div style="grid-column:1/-1" class="ord-adjunto-box">
            <span class="ord-adjunto-label">Documentos de la Orden (subir desde PC):</span>
            <label class="notif-upload-btn ord-file-btn">
              <input type="file" id="ordFileInput" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg">
              <i class="fas fa-folder-open"></i>
              <span>Seleccionar documentos desde mi PC</span>
            </label>
            <div id="ordArchivosExistentes" class="ord-files-existentes"></div>
            <div id="ordFilePreview" class="ord-file-preview"></div>
          </div>
        </div>

        <p id="ordFormMsg" class="tab-msg" hidden></p>
        <div class="acciones mt-3">
          <button id="ordBtnGuardar" class="btn btn-pink">Guardar orden</button>
          <button id="ordBtnCancelar" class="btn btn-soft">Cancelar</button>
        </div>
      </div>

      <!-- Tabla / lista de órdenes -->
      <div id="ordLista" class="ord-lista">
        <p class="tab-cargando">Cargando órdenes…</p>
      </div>
    `;
  }

  /* ── Bind panel principal ────────────────────────────── */
  function bindPanel() {
    el('ordBtnNueva').onclick    = () => abrirForm();
    el('ordBtnCancelar').onclick = cerrarForm;
    el('ordBtnGuardar').onclick  = guardarOrden;

    const fileInput = el('ordFileInput');
    if (fileInput) {
      fileInput.onchange = e => {
        const files = Array.from(e.target.files || []);
        if (files.length) {
          localFiles = [...localFiles, ...files];
          renderFilesPreview();
        }
        e.target.value = '';
      };
    }
  }

  /* ── Carga desde backend ─────────────────────────────── */
  async function cargar() {
    const lista = el('ordLista');
    if (lista && !ordenes.length) {
      lista.innerHTML = '<p class="tab-cargando">Cargando órdenes…</p>';
    }

    try {
      const res = await cargarOrdenesBackend(exp.idExpediente);
      ordenes = res.data || [];
      cargado = true;
      renderLista();
    } catch (e) {
      if (lista) {
        lista.innerHTML = `
          <div class="tab-error">
            <p>${safe(e.message || 'Error al cargar las órdenes de secretaría.')}</p>
            <button id="ordBtnReintentar" class="btn btn-soft btn-xs mt-2">Reintentar</button>
          </div>`;
        const btnR = el('ordBtnReintentar');
        if (btnR) btnR.onclick = () => cargar();
      }
    }
  }

  /* ── Formulario ──────────────────────────────────────── */
  function abrirForm(orden = null) {
    const form = el('ordForm');
    if (!form) return;

    form.hidden = false;
    setMsg('ordFormMsg', '', '');
    localFiles = [];

    if (orden) {
      // Modo edición
      editandoId = orden.idOrden;
      el('ordFormTitulo').textContent = 'Editar Orden de Secretaría';
      el('ordBtnGuardar').textContent = 'Actualizar orden';
      el('ordNro').value              = orden.nroOrden || '';
      el('ordFecha').value            = normalizarFechaInput(orden.fechaOrden);
      el('ordTipo').value             = orden.tipo || '';
      el('ordEstado').value           = 'Vigente';
      el('ordDesc').value             = orden.descripcion || '';
      el('ordResoluciones').value     = orden.resoluciones || '';

      const rawDocs = String(orden.archivoPDF || '').trim();
      archivosExistentes = rawDocs ? rawDocs.split(/\s*\|\s*/).filter(Boolean) : [];
    } else {
      // Modo nueva orden
      editandoId = null;
      archivosExistentes = [];
      el('ordFormTitulo').textContent = 'Nueva Orden de Secretaría';
      el('ordBtnGuardar').textContent = 'Guardar orden';
      el('ordNro').value              = '';
      el('ordFecha').value            = new Date().toISOString().slice(0, 10);
      el('ordTipo').value             = '';
      el('ordEstado').value           = 'Vigente';
      el('ordDesc').value             = '';
      el('ordResoluciones').value     = '';
    }

    renderArchivosExistentes();
    renderFilesPreview();
    el('ordNro').focus();
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function cerrarForm() {
    const form = el('ordForm');
    if (form) form.hidden = true;
    editandoId         = null;
    localFiles         = [];
    archivosExistentes = [];
    renderArchivosExistentes();
    renderFilesPreview();
    setMsg('ordFormMsg', '', '');
  }

  function renderArchivosExistentes() {
    const contenedor = el('ordArchivosExistentes');
    if (!contenedor) return;

    if (!archivosExistentes.length) {
      contenedor.innerHTML = '';
      return;
    }

    contenedor.innerHTML = `
      <div class="ord-archivos-existentes-wrap">
        <small class="ord-archivos-existentes-sub">Documentos ya guardados en esta orden:</small>
        <div class="ord-archivos-existentes-tags">
          ${archivosExistentes.map((url, i) => `
            <div class="ord-file-tag ord-file-tag-existente">
              <span class="ord-badge-tipo">Guardado</span>
              <a href="${safe(url)}" target="_blank" rel="noopener" class="ord-file-name" title="Abrir archivo"><i class="fas fa-file-lines mr-1"></i> Documento ${i + 1}</a>
              <button type="button" class="ord-file-del" data-idx="${i}" title="Quitar este documento"><i class="fas fa-xmark"></i></button>
            </div>`).join('')}
        </div>
      </div>`;

    contenedor.querySelectorAll('.ord-file-del').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.idx);
        archivosExistentes.splice(idx, 1);
        renderArchivosExistentes();
      };
    });
  }

  function renderFilesPreview() {
    const preview = el('ordFilePreview');
    if (!preview) return;

    if (!localFiles.length) {
      preview.innerHTML = '';
      return;
    }

    preview.innerHTML = `
      <div class="ord-local-files-wrap">
        <small class="ord-archivos-existentes-sub">Archivos nuevos por subir desde tu PC (${localFiles.length}):</small>
        <div class="ord-archivos-existentes-tags">
          ${localFiles.map((f, i) => `
            <div class="ord-file-tag">
              <span class="ord-badge-tipo">Por subir</span>
              <span class="ord-file-name" title="${safe(f.name)}">${safe(f.name)}</span>
              <span class="ord-file-size">${formatSize(f.size)}</span>
              <button type="button" class="ord-file-del" data-idx="${i}" title="Quitar archivo"><i class="fas fa-xmark"></i></button>
            </div>`).join('')}
        </div>
      </div>`;

    preview.querySelectorAll('.ord-file-del').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.idx);
        localFiles.splice(idx, 1);
        renderFilesPreview();
      };
    });
  }

  /* ── Guardar (Crear o Actualizar) ─────────────────────── */
  async function guardarOrden() {
    const nro  = (el('ordNro')?.value || '').trim();
    const tipo = (el('ordTipo')?.value || '').trim();
    const desc = (el('ordDesc')?.value || '').trim();

    if (!nro) { setMsg('ordFormMsg', 'El número de orden es obligatorio.', 'error'); return; }

    const btn = el('ordBtnGuardar');
    btn.disabled = true;
    setMsg('ordFormMsg', '', '');

    const urlsSubidas = [...archivosExistentes];

    try {
      // 1. Subir archivos locales a la carpeta ordenes/ de Drive
      if (localFiles.length > 0) {
        for (let i = 0; i < localFiles.length; i++) {
          const f = localFiles[i];
          btn.textContent = `Subiendo ${i + 1}/${localFiles.length}: ${f.name.slice(0, 22)}…`;

          const base64 = await fileToBase64(f);
          const resSubida = await subirArchivoOrdenBackend({
            nombre: f.name,
            mimeType: f.type || 'application/pdf',
            base64: base64
          });

          if (!resSubida?.data?.url) {
            throw new Error(`No se pudo subir: ${f.name}`);
          }

          urlsSubidas.push(resSubida.data.url);
        }
      }

      const stringArchivos = urlsSubidas.join(' | ');

      // 2. Guardar en backend
      btn.textContent = editandoId ? 'Actualizando orden…' : 'Guardando orden…';

      const datos = {
        nroOrden:     nro,
        fechaOrden:   el('ordFecha')?.value || '',
        tipo:         tipo,
        estado:       'Vigente',
        descripcion:  desc,
        resoluciones: (el('ordResoluciones')?.value || '').trim(),
        archivoPDF:   stringArchivos
      };

      if (editandoId) {
        datos.idOrden = editandoId;
        await actualizarOrdenBackend(datos);
        setMsg('ordFormMsg', 'Orden actualizada correctamente.', 'ok');
      } else {
        datos.idExpediente = exp.idExpediente;
        await crearOrdenBackend(datos);
        setMsg('ordFormMsg', 'Orden registrada correctamente.', 'ok');
      }

      setTimeout(async () => {
        cerrarForm();
        cargado = false;
        await cargar();
      }, 700);

    } catch (err) {
      setMsg('ordFormMsg', err.message || 'No se pudo guardar la orden.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = editandoId ? 'Actualizar orden' : 'Guardar orden';
    }
  }

  /* ── Eliminar orden ───────────────────────────────────── */
  async function confirmarEliminar(idOrden, nroOrden) {
    if (!confirm(`¿Estás seguro de que deseas eliminar la Orden N.º ${nroOrden}?`)) {
      return;
    }

    try {
      await eliminarOrdenBackend(idOrden);
      ordenes = ordenes.filter(o => o.idOrden !== idOrden);
      renderLista();
    } catch (err) {
      alert(err.message || 'No se pudo eliminar la orden.');
    }
  }

  /* ── Render lista ─────────────────────────────────────── */
  function renderLista() {
    const lista = el('ordLista');
    if (!lista) return;

    if (!ordenes.length) {
      lista.innerHTML = '<p class="tab-vacio">No hay órdenes de secretaría registradas para este expediente.</p>';
      return;
    }

    lista.innerHTML = `
      <p class="ord-contador">${ordenes.length} orden${ordenes.length !== 1 ? 'es' : ''} registrada${ordenes.length !== 1 ? 's' : ''}</p>
      <div class="ord-tabla-wrap">
        <table class="ord-tabla">
          <thead>
            <tr>
              <th>N.º Orden</th>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Descripción y Resoluciones</th>
              <th>Estado</th>
              <th>Documentos</th>
              <th style="text-align: right;">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${ordenes.map(o => {
              const rawDocs = String(o.archivoPDF || '').trim();
              const urls = rawDocs ? rawDocs.split(/\s*\|\s*/).filter(Boolean) : [];

              const docsHTML = urls.length === 0
                ? '<span class="ord-sin-pdf">—</span>'
                : urls.map((u, i) =>
                    `<a class="doc-badge ord-pdf-link" href="${safe(u)}" target="_blank" rel="noopener" title="Abrir archivo ${i + 1}"><i class="fas fa-file-pdf mr-1"></i> ${urls.length === 1 ? 'Ver PDF' : 'Doc ' + (i + 1)}</a>`
                  ).join(' ');

              return `
                <tr class="ord-fila" data-id="${safe(o.idOrden)}">
                  <td class="ord-nro">${safe(o.nroOrden)}</td>
                  <td class="ord-fecha">${safe(o.fechaOrden || '—')}</td>
                  <td><span class="ord-badge-tipo">${safe(o.tipo || 'Orden')}</span></td>
                  <td class="ord-desc">
                    <span>${safe(o.descripcion || '—')}</span>
                    ${o.resoluciones ? `<small class="ord-resoluciones"><strong>Resolución:</strong> ${safe(o.resoluciones)}</small>` : ''}
                  </td>
                  <td><span class="ord-badge-estado ord-est-${estadoSlug(o.estado)}">${safe(o.estado || 'Vigente')}</span></td>
                  <td>${docsHTML}</td>
                  <td style="text-align: right; white-space: nowrap;">
                    <button class="btn btn-soft btn-xs ord-btn-editar" data-id="${safe(o.idOrden)}" title="Editar orden"><i class="fas fa-pen-to-square"></i> Editar</button>
                    <button class="btn btn-soft btn-xs ord-btn-eliminar" data-id="${safe(o.idOrden)}" data-nro="${safe(o.nroOrden)}" title="Eliminar orden"><i class="fas fa-trash-can"></i></button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;

    // Vincular eventos de los botones en cada fila
    lista.querySelectorAll('.ord-btn-editar').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        const ord = ordenes.find(x => x.idOrden === id);
        if (ord) abrirForm(ord);
      };
    });

    lista.querySelectorAll('.ord-btn-eliminar').forEach(btn => {
      btn.onclick = () => {
        confirmarEliminar(btn.dataset.id, btn.dataset.nro);
      };
    });
  }

  /* ── Helpers ────────────────────────────────────────── */
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(new Error('No se pudo leer el archivo: ' + file.name));
      reader.readAsDataURL(file);
    });
  }

  function formatSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024)        return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function normalizarFechaInput(val) {
    if (!val) return '';
    try {
      const d = new Date(val);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    } catch {}
    return String(val).slice(0, 10);
  }

  function estadoSlug(e) {
    return (e || '').toLowerCase().replace(/\s+/g, '-');
  }

  function setMsg(elId, texto, tipo) {
    const m = el(elId);
    if (!m) return;
    m.textContent = texto;
    m.className = `tab-msg${tipo === 'ok' ? ' tab-msg-ok' : tipo === 'error' ? ' tab-msg-error' : ''}`;
    m.hidden = !texto;
  }

  return { render, reset };
})();
