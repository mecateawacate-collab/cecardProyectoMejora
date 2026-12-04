/* ─────────────────────────────────────────────────────────
   GESTIÓN — Documentos
   Cache activo. Los estados quedan PENDIENTES hasta tocar
   "Guardar cambios" — no se guardan al cambiar el dropdown.
   Incluye formulario integrado para registrar un nuevo documento
   con selección manual de fecha/hora (d/M/yyyy HH:mm:ss) y
   marca "(Personal de Cecard)" en el emisor.
   ───────────────────────────────────────────────────────── */

window.GestionDocumentos = (() => {
  'use strict';

  const DESTINATARIO_SECRETARIA_GENERAL  = 'Secretaria General';
  const DESTINATARIO_TRIBUNAL_ARB        = 'Tribunal Arbitral Colegiado y/o Único';
  const DESTINATARIO_SECRETARIA_ARBITRAL = 'Secretaria Arbitral';
  const DESTINATARIO_TRIBUNAL_JPRD       = 'Tribunal Colegiado y/o Adjudicador Único';
  const DESTINATARIO_SECRETARIA_TECNICA  = 'Secretaria Técnica';

  const materiasTribunalArb = [
    'Demanda',
    'Ampliación de demanda',
    'Contestación de demanda',
    'Reconvención',
    'Contestación de Reconvención',
    'Excepción',
    'Alegato',
    'Otros'
  ];
  const materiasSecretariaGeneralArb = ['Pagos', 'Otros'];
  const materiasSecretariaArbitral   = ['Recusación', 'Otros'];
  const materiasTribunalJprd         = ['Función consultiva', 'Función Resolutiva', 'Otro'];
  const materiasSecretariaGeneralJprd = ['Recusación', 'Otro'];
  const materiasSecretariaTecnicaJprd = ['Pagos', 'Otros'];

  const SUFIJO_PERSONAL = '(Personal de Cecard)';

  let exp            = null;
  let expId          = null;
  let docs           = [];
  let cargado        = false;
  let pendingChanges = {}; // { idx: { r, nuevoEstado } }

  // Estado del formulario integrado de nuevo documento
  let formVisible    = false;
  let archivoPdf     = null;
  let archivoWord    = null;
  let archivosAnexos = [];

  function panel() { return document.getElementById('panelDocumentos'); }
  function el(id)  { return document.getElementById(id); }
  function qq(s)   { return [...(panel()?.querySelectorAll(s) ?? [])]; }

  /* ── API pública ── */
  function render(expediente) {
    const nuevaId = expediente?.idExpediente;
    if (cargado && nuevaId === expId) {
      renderDocs();
      return;
    }
    exp = expediente;
    expId = nuevaId;
    cargado = false;
    docs = [];
    pendingChanges = {};
    resetEstadoFormulario();

    const p = panel();
    if (!p || !exp) return;
    p.innerHTML = '<p class="tab-cargando">Cargando documentos…</p>';
    cargar();
  }

  function reset() {
    exp = null;
    expId = null;
    cargado = false;
    docs = [];
    pendingChanges = {};
    resetEstadoFormulario();
  }

  function resetEstadoFormulario() {
    formVisible    = false;
    archivoPdf     = null;
    archivoWord    = null;
    archivosAnexos = [];
  }

  /* ── Fetch ── */
  async function cargar() {
    try {
      const res = await cargarRegistrosExpedienteBackend(exp.idExpediente);
      docs    = res.registros || res.data || [];
      cargado = true;
      renderDocs();
    } catch (e) {
      const p = panel();
      if (p) p.innerHTML = `<p class="tab-error">${safe(e.message || 'No se pudieron cargar los documentos.')}</p>`;
    }
  }

  /* ── Helpers de tipo de expediente y destinatario/materia ── */
  function normalizarTexto(valor) {
    return String(valor || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
  }

  function tipoExpediente() {
    return String(exp?.tipo || '').trim().toUpperCase();
  }

  function esArb() {
    return tipoExpediente().startsWith('ARB');
  }

  function esJprd() {
    return tipoExpediente().startsWith('JPRD');
  }

  function destinatariosDisponibles() {
    if (esJprd()) {
      return [
        DESTINATARIO_TRIBUNAL_JPRD,
        DESTINATARIO_SECRETARIA_GENERAL,
        DESTINATARIO_SECRETARIA_TECNICA
      ];
    }
    if (esArb()) {
      return [
        DESTINATARIO_TRIBUNAL_ARB,
        DESTINATARIO_SECRETARIA_GENERAL,
        DESTINATARIO_SECRETARIA_ARBITRAL
      ];
    }
    return [DESTINATARIO_SECRETARIA_GENERAL];
  }

  function materiasDisponibles(destinatarioRaw) {
    const destinatario = normalizarTexto(destinatarioRaw);
    if (!exp || !destinatario) return [];

    if (esArb()) {
      const map = {
        [normalizarTexto(DESTINATARIO_TRIBUNAL_ARB)]: materiasTribunalArb,
        [normalizarTexto(DESTINATARIO_SECRETARIA_GENERAL)]: materiasSecretariaGeneralArb,
        [normalizarTexto(DESTINATARIO_SECRETARIA_ARBITRAL)]: materiasSecretariaArbitral
      };
      return map[destinatario] || ['Otros'];
    }

    if (esJprd()) {
      const map = {
        [normalizarTexto(DESTINATARIO_TRIBUNAL_JPRD)]: materiasTribunalJprd,
        [normalizarTexto(DESTINATARIO_SECRETARIA_GENERAL)]: materiasSecretariaGeneralJprd,
        [normalizarTexto(DESTINATARIO_SECRETARIA_TECNICA)]: materiasSecretariaTecnicaJprd
      };
      return map[destinatario] || ['Otro'];
    }

    return ['Demanda', 'Contestación de demanda', 'Alegato', 'Pagos', 'Recusación', 'Otros'];
  }

  function formatearEmisorPersonal(parte) {
    const base = String(parte || '')
      .trim()
      .replace(/\s*\(Personal de Cecard\)\s*$/i, '')
      .trim();
    return base ? `${base} ${SUFIJO_PERSONAL}` : '';
  }

  /* ── Helpers de fecha y hora (formato exacto: d/M/yyyy HH:mm:ss) ── */
  function pad2(n) {
    return String(Number(n) || 0).padStart(2, '0');
  }

  function obtenerFechaHoraActualInputs() {
    const ahora = new Date();
    const yyyy = ahora.getFullYear();
    const mm   = pad2(ahora.getMonth() + 1);
    const dd   = pad2(ahora.getDate());
    const hh   = pad2(ahora.getHours());
    const min  = pad2(ahora.getMinutes());
    const seg  = pad2(ahora.getSeconds());
    return {
      fechaInput: `${yyyy}-${mm}-${dd}`,
      horaInput:  `${hh}:${min}:${seg}`
    };
  }

  function construirFechaEnvioFormatoHoja(fechaISO, horaStr) {
    const f = String(fechaISO || '').trim();
    const h = String(horaStr || '').trim();
    if (!f) return '';

    const partesFecha = f.split('-');
    if (partesFecha.length !== 3) return '';

    const anio = Number(partesFecha[0]);
    const mes  = Number(partesFecha[1]); // Sin cero inicial (ej. 2/10/2025, 15/10/2025)
    const dia  = Number(partesFecha[2]); // Sin cero inicial (ej. 2/10/2025, 15/10/2025)
    if (!anio || !mes || !dia) return '';

    const partesHora = (h || '00:00:00').split(':');
    const hh  = pad2(partesHora[0] ?? 0);
    const min = pad2(partesHora[1] ?? 0);
    const seg = pad2(partesHora[2] ?? 0);

    return `${dia}/${mes}/${anio} ${hh}:${min}:${seg}`;
  }

  function generarCodigoComprobante() {
    const fecha = new Date();
    const anio = String(fecha.getFullYear()).slice(-2);
    const mes  = pad2(fecha.getMonth() + 1);
    const dia  = pad2(fecha.getDate());
    const aleatorio = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `EXP${anio}${mes}${dia}-${aleatorio}`;
  }

  function formatSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function superaLimiteMb(archivo, limiteMb) {
    return archivo.size / (1024 * 1024) > limiteMb;
  }

  function archivoBase64(archivo) {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => {
        const resultado = lector.result;
        if (typeof resultado !== 'string') return reject(new Error('No se pudo leer el archivo.'));
        const base64 = resultado.split(',')[1];
        if (!base64) return reject(new Error('No se pudo convertir el archivo.'));
        resolve(base64);
      };
      lector.onerror = () => reject(new Error('Error leyendo archivo: ' + archivo.name));
      lector.onabort = () => reject(new Error('Lectura cancelada.'));
      lector.readAsDataURL(archivo);
    });
  }

  /* ── Helpers de render de lista ── */
  const ESTADOS = ['Pendiente', 'Revisando', 'Procesado'];

  function archivos(r) {
    const out = [];
    if (/^https?:\/\//i.test(r.pdf  || '')) out.push({ tipo: 'PDF',  url: r.pdf  });
    if (/^https?:\/\//i.test(r.word || '')) out.push({ tipo: 'Word', url: r.word });
    String(r.anexo || '').split(/\s*\|\s*/).filter(u => /^https?:\/\//i.test(u))
      .forEach((u, i) => out.push({ tipo: `Anexo ${i + 1}`, url: u }));
    return out;
  }

  function claseEstado(e) {
    return e === 'Procesado' ? 'est-ok' : e === 'Revisando' ? 'est-rev' : 'est-pend';
  }

  /* ── Botón Guardar Estados ── */
  function setBtnGuardarContenido(btn, count) {
    if (!btn) return;
    btn.disabled = count === 0;
    btn.innerHTML = count > 0
      ? `<i class="fas fa-floppy-disk"></i> Guardar ${count} cambio${count !== 1 ? 's' : ''}`
      : '<i class="fas fa-floppy-disk"></i> Sin cambios pendientes';
  }

  function actualizarBtnGuardar() {
    const btn = document.getElementById('btnGuardarEstados');
    if (!btn) return;
    const count = Object.keys(pendingChanges).length;
    setBtnGuardarContenido(btn, count);
  }

  async function guardarCambios() {
    const entries = Object.entries(pendingChanges);
    if (!entries.length) return;

    const btn = document.getElementById('btnGuardarEstados');
    if (btn) { btn.disabled = true; }

    let errores = 0;
    let guardados = 0;

    for (const [idx, { r, nuevoEstado }] of entries) {
      if (btn) btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Guardando ${guardados + errores + 1}/${entries.length}…`;

      try {
        const res = await cambiarEstadoRegistroBackend(r, nuevoEstado);
        if (res.success === false) throw new Error(res.message || 'Error');
        r.estado = res.estado || nuevoEstado;
        delete pendingChanges[idx];
        guardados++;

        const sel = panel()?.querySelector(`.doc-estado-sel[data-idx="${idx}"]`);
        if (sel) {
          sel.className = `campo doc-estado-sel ${claseEstado(r.estado)}`;
          sel.closest('.doc-item')?.classList.remove('doc-item-dirty');
        }
      } catch (e) {
        errores++;
        const sel = panel()?.querySelector(`.doc-estado-sel[data-idx="${idx}"]`);
        if (sel) sel.value = r.estado;
        delete pendingChanges[idx];
      }
    }

    actualizarBtnGuardar();
    if (errores > 0) alert(`${errores} estado(s) no se pudieron guardar. Intenta de nuevo.`);
  }

  /* ── Modal de seguridad para eliminar documento (con espera de 5s) ── */
  let timerEliminar = null;

  function limpiarTimerEliminar() {
    if (timerEliminar) {
      clearInterval(timerEliminar);
      timerEliminar = null;
    }
  }

  function abrirModalEliminarDoc(r) {
    limpiarTimerEliminar();

    const dialogExistente = document.getElementById('modalConfirmarEliminarDoc');
    if (dialogExistente) dialogExistente.remove();

    const listaArchivos = archivos(r);
    const idRef = r.idRegistro || r.codigo || (listaArchivos[0]?.url ? 'Ubicado por enlace de Drive' : `Fila #${r.rowNumber || '—'}`);

    const dialog = document.createElement('dialog');
    dialog.id = 'modalConfirmarEliminarDoc';
    dialog.className = 'doc-del-dialog';
    dialog.innerHTML = `
      <div class="doc-del-modal-box">
        <div class="doc-del-header">
          <div class="doc-del-icon-wrap">
            <i class="fas fa-triangle-exclamation"></i>
          </div>
          <div>
            <span class="doc-del-kicker">Advertencia de seguridad</span>
            <h4 class="doc-del-titulo">¿Eliminar este documento de forma permanente?</h4>
          </div>
        </div>

        <div class="doc-del-body">
          <div class="doc-del-alerta">
            <i class="fas fa-shield-halved"></i>
            <p>
              Esta acción <strong>no se puede deshacer</strong>. El registro será eliminado permanentemente de la hoja de base de datos (Google Sheets) y también se borrarán sus archivos vinculados en <strong>Google Drive</strong>.
            </p>
          </div>

          <div class="doc-del-resumen">
            <div><span>Materia:</span> <strong>${safe(r.materia || 'Sin materia')}</strong></div>
            <div><span>Parte / Emisor:</span> <strong>${safe(r.emisor || r.parte || '—')}</strong></div>
            <div><span>Fecha de envío:</span> <strong>${safe(r.fechaEnvio || '—')}</strong></div>
            ${r.sumilla ? `<div><span>Sumilla:</span> <strong>${safe(r.sumilla)}</strong></div>` : ''}
            <div><span>Referencia:</span> <strong>${safe(idRef)} (${listaArchivos.length} archivo${listaArchivos.length !== 1 ? 's' : ''})</strong></div>
          </div>

          <p id="docDelErrorMsg" class="tab-msg tab-msg-error" hidden></p>
        </div>

        <div class="doc-del-footer">
          <button type="button" id="btnCancelarEliminarDoc" class="btn btn-soft">
            Cancelar
          </button>
          <button type="button" id="btnConfirmarEliminarDoc" class="btn doc-btn-confirm-del" disabled>
            <i class="fas fa-hourglass-half"></i>
            <span>Espere 5s para eliminar…</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);
    dialog.showModal();

    const btnCancelar  = document.getElementById('btnCancelarEliminarDoc');
    const btnConfirmar = document.getElementById('btnConfirmarEliminarDoc');
    const elError      = document.getElementById('docDelErrorMsg');

    let segundosRestantes = 5;

    const cerrarModal = () => {
      limpiarTimerEliminar();
      if (dialog.open) dialog.close();
      dialog.remove();
    };

    dialog.addEventListener('close', () => {
      limpiarTimerEliminar();
    });

    btnCancelar.onclick = cerrarModal;

    timerEliminar = setInterval(() => {
      segundosRestantes -= 1;
      if (segundosRestantes > 0) {
        btnConfirmar.innerHTML = `<i class="fas fa-hourglass-half"></i> <span>Espere ${segundosRestantes}s para eliminar…</span>`;
      } else {
        limpiarTimerEliminar();
        btnConfirmar.disabled = false;
        btnConfirmar.innerHTML = '<i class="fas fa-trash-can"></i> <span>Eliminar documento permanentemente</span>';
      }
    }, 1000);

    btnConfirmar.onclick = async () => {
      if (btnConfirmar.disabled) return;
      btnConfirmar.disabled = true;
      btnCancelar.disabled  = true;
      if (elError) { elError.hidden = true; elError.textContent = ''; }
      btnConfirmar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>Eliminando de base de datos y Drive…</span>';

      try {
        const res = await eliminarRegistroBackend(r);
        if (res.success === false) {
          throw new Error(res.message || 'No se pudo eliminar el documento.');
        }

        cerrarModal();
        pendingChanges = {};
        cargado = false;
        await cargar();
      } catch (err) {
        if (elError) {
          elError.textContent = err.message || 'Error al eliminar el documento.';
          elError.hidden = false;
        }
        btnConfirmar.disabled = false;
        btnCancelar.disabled  = false;
        btnConfirmar.innerHTML = '<i class="fas fa-trash-can"></i> <span>Eliminar documento permanentemente</span>';
      }
    };
  }

  /* ── Formulario integrado de Nuevo Documento ── */
  function buildFormularioNuevoDocHTML() {
    const { fechaInput, horaInput } = obtenerFechaHoraActualInputs();
    const previewFecha = construirFechaEnvioFormatoHoja(fechaInput, horaInput);
    const destinatarios = destinatariosDisponibles();
    const partes = [exp?.demandante, exp?.demandado].filter(Boolean);

    return `
      <div id="docNuevoForm" class="ord-form doc-nuevo-form" ${formVisible ? '' : 'hidden'}>
        <div class="doc-nuevo-header">
          <div>
            <h4 class="ord-form-titulo" style="margin-bottom:.2rem">
              <i class="fas fa-file-circle-plus mr-1"></i> Nuevo documento del expediente
            </h4>
            <p class="doc-nuevo-sub">
              El emisor se registrará con la etiqueta <strong>${SUFIJO_PERSONAL}</strong> para transparencia del expediente.
            </p>
          </div>
          <span class="doc-personal-badge">
            <i class="fas fa-user-check"></i> ${SUFIJO_PERSONAL}
          </span>
        </div>

        <div class="grid-form">
          <!-- Parte que presenta el documento -->
          <label>Parte que presenta el documento <span class="req">*</span>
            <select id="docFormParte" class="campo">
              <option value="">— Selecciona una opción —</option>
              ${partes.map(p => `<option value="${safe(p)}">${safe(formatearEmisorPersonal(p))}</option>`).join('')}
            </select>
          </label>

          <!-- Destinatario -->
          <label>Indique a quién va dirigido su escrito <span class="req">*</span>
            <select id="docFormDestinatario" class="campo">
              <option value="">— Selecciona una opción —</option>
              ${destinatarios.map(d => `<option value="${safe(d)}">${safe(d)}</option>`).join('')}
            </select>
          </label>

          <!-- Materia -->
          <label>Seleccione la materia de su escrito <span class="req">*</span>
            <select id="docFormMateria" class="campo" disabled>
              <option value="">Primero selecciona el destinatario</option>
            </select>
          </label>

          <!-- Fecha y hora de envío manual -->
          <div class="doc-fecha-hora-box">
            <div class="doc-fecha-hora-top">
              <span class="doc-fecha-hora-label">Fecha y hora de envío <span class="req">*</span></span>
              <button type="button" id="btnDocFechaAhora" class="doc-btn-ahora" title="Usar fecha y hora actual">
                <i class="fas fa-clock"></i> Ahora
              </button>
            </div>
            <div class="doc-fecha-hora-inputs">
              <input type="date" id="docFormFecha" class="campo" value="${safe(fechaInput)}">
              <input type="time" id="docFormHora" class="campo" step="1" value="${safe(horaInput)}">
            </div>
            <small class="doc-fecha-preview">
              Se guardará como: <strong id="docFechaFormatoPreview">${safe(previewFecha)}</strong>
            </small>
          </div>

          <!-- Sumilla -->
          <div style="grid-column:1/-1">
            <label for="docFormSumilla">
              Sumilla del escrito (máx. 80 caracteres) <span class="req">*</span>
            </label>
            <textarea
              id="docFormSumilla"
              class="campo"
              rows="2"
              maxlength="80"
              placeholder="Ejem. Cumple mandato"
              style="min-height:4.2rem"
            ></textarea>
            <div class="doc-sumilla-foot">
              <span>Resumen breve del escrito presentado</span>
              <strong id="docFormContadorSumilla">0/80</strong>
            </div>
          </div>

          <!-- Documento principal PDF -->
          <div style="grid-column:1/-1" class="ord-adjunto-box doc-upload-card">
            <span class="ord-adjunto-label">
              <i class="fas fa-file-pdf text-pink-600 mr-1"></i> Documento principal PDF <span class="req">*</span>
            </span>
            <div class="doc-upload-grid">
              <div>
                <label class="notif-upload-btn ord-file-btn">
                  <input type="file" id="docInputPdf" accept="application/pdf">
                  <i class="fas fa-upload"></i>
                  <span>Seleccionar archivo PDF (máx. 20 MB)</span>
                </label>
                <div id="docPreviewPdf" class="ord-file-preview"></div>
              </div>
              <div>
                <small class="doc-link-hint">O si pesa más de 20 MB, suba el PDF a la nube y pegue el enlace:</small>
                <input type="url" id="docLinkPdf" class="campo" placeholder="https://drive.google.com/…">
              </div>
            </div>
          </div>

          <!-- Documento principal Word -->
          <div style="grid-column:1/-1" class="ord-adjunto-box doc-upload-card">
            <span class="ord-adjunto-label">
              <i class="fas fa-file-word text-blue-600 mr-1"></i> Documento principal Word <span class="req">*</span>
            </span>
            <div class="doc-upload-grid">
              <div>
                <label class="notif-upload-btn ord-file-btn">
                  <input type="file" id="docInputWord" accept=".doc,.docx">
                  <i class="fas fa-upload"></i>
                  <span>Seleccionar archivo Word .doc/.docx (máx. 20 MB)</span>
                </label>
                <div id="docPreviewWord" class="ord-file-preview"></div>
              </div>
              <div>
                <small class="doc-link-hint">O si pesa más de 20 MB, suba el Word a la nube y pegue el enlace:</small>
                <input type="url" id="docLinkWord" class="campo" placeholder="https://drive.google.com/…">
              </div>
            </div>
          </div>

          <!-- Anexos -->
          <div style="grid-column:1/-1" class="ord-adjunto-box doc-upload-card">
            <span class="ord-adjunto-label">
              <i class="fas fa-paperclip mr-1"></i> Anexos (opcional)
            </span>
            <div class="doc-upload-grid">
              <div>
                <label class="notif-upload-btn ord-file-btn">
                  <input type="file" id="docInputAnexos" multiple>
                  <i class="fas fa-folder-plus"></i>
                  <span>Seleccionar anexos desde mi PC (máx. 20 MB c/u)</span>
                </label>
                <div id="docPreviewAnexos" class="ord-file-preview"></div>
              </div>
              <div>
                <small class="doc-link-hint">O si pesan más de 20 MB, especifique el enlace en la nube:</small>
                <input type="url" id="docLinkAnexos" class="campo" placeholder="https://drive.google.com/…">
              </div>
            </div>
          </div>
        </div>

        <p id="docFormMsg" class="tab-msg" hidden></p>

        <div class="acciones mt-3">
          <button type="button" id="btnGuardarNuevoDoc" class="btn btn-pink">
            <i class="fas fa-cloud-arrow-up"></i> Enviar formulario
          </button>
          <button type="button" id="btnCancelarNuevoDoc" class="btn btn-soft">
            Cancelar
          </button>
        </div>
      </div>
    `;
  }

  function setFormMsg(texto, tipo = 'error') {
    const m = el('docFormMsg');
    if (!m) return;
    m.textContent = texto;
    m.className = `tab-msg${tipo === 'ok' ? ' tab-msg-ok' : tipo === 'error' ? ' tab-msg-error' : ''}`;
    m.hidden = !texto;
  }

  function actualizarPreviewFechaEnvio() {
    const f = el('docFormFecha')?.value || '';
    const h = el('docFormHora')?.value || '';
    const preview = el('docFechaFormatoPreview');
    if (preview) {
      preview.textContent = construirFechaEnvioFormatoHoja(f, h) || 'Seleccione fecha y hora';
    }
  }

  function actualizarSelectMaterias() {
    const dest = el('docFormDestinatario')?.value || '';
    const selMateria = el('docFormMateria');
    if (!selMateria) return;

    const lista = materiasDisponibles(dest);
    selMateria.disabled = !dest;
    selMateria.innerHTML = dest
      ? `<option value="">— Selecciona una opción —</option>${lista.map(m => `<option value="${safe(m)}">${safe(m)}</option>`).join('')}`
      : '<option value="">Primero selecciona el destinatario</option>';
  }

  function renderPreviewArchivos() {
    const prevPdf    = el('docPreviewPdf');
    const prevWord   = el('docPreviewWord');
    const prevAnexos = el('docPreviewAnexos');

    if (prevPdf) {
      prevPdf.innerHTML = archivoPdf
        ? `<div class="ord-local-files-wrap">
             <div class="ord-archivos-existentes-tags">
               <div class="ord-file-tag">
                 <span class="ord-badge-tipo">PDF</span>
                 <span class="ord-file-name" title="${safe(archivoPdf.name)}">${safe(archivoPdf.name)}</span>
                 <span class="ord-file-size">${formatSize(archivoPdf.size)}</span>
                 <button type="button" id="btnQuitarPdf" class="ord-file-del" title="Quitar PDF"><i class="fas fa-xmark"></i></button>
               </div>
             </div>
           </div>`
        : '';
      el('btnQuitarPdf')?.addEventListener('click', () => {
        archivoPdf = null;
        if (el('docInputPdf')) el('docInputPdf').value = '';
        renderPreviewArchivos();
      });
    }

    if (prevWord) {
      prevWord.innerHTML = archivoWord
        ? `<div class="ord-local-files-wrap">
             <div class="ord-archivos-existentes-tags">
               <div class="ord-file-tag">
                 <span class="ord-badge-tipo">Word</span>
                 <span class="ord-file-name" title="${safe(archivoWord.name)}">${safe(archivoWord.name)}</span>
                 <span class="ord-file-size">${formatSize(archivoWord.size)}</span>
                 <button type="button" id="btnQuitarWord" class="ord-file-del" title="Quitar Word"><i class="fas fa-xmark"></i></button>
               </div>
             </div>
           </div>`
        : '';
      el('btnQuitarWord')?.addEventListener('click', () => {
        archivoWord = null;
        if (el('docInputWord')) el('docInputWord').value = '';
        renderPreviewArchivos();
      });
    }

    if (prevAnexos) {
      prevAnexos.innerHTML = archivosAnexos.length
        ? `<div class="ord-local-files-wrap">
             <div class="ord-archivos-existentes-tags">
               ${archivosAnexos.map((f, i) => `
                 <div class="ord-file-tag">
                   <span class="ord-badge-tipo">Anexo ${i + 1}</span>
                   <span class="ord-file-name" title="${safe(f.name)}">${safe(f.name)}</span>
                   <span class="ord-file-size">${formatSize(f.size)}</span>
                   <button type="button" class="ord-file-del btn-quitar-anexo" data-idx="${i}" title="Quitar anexo"><i class="fas fa-xmark"></i></button>
                 </div>`).join('')}
             </div>
           </div>`
        : '';
      prevAnexos.querySelectorAll('.btn-quitar-anexo').forEach(btn => {
        btn.onclick = () => {
          archivosAnexos.splice(Number(btn.dataset.idx), 1);
          renderPreviewArchivos();
        };
      });
    }
  }

  function abrirFormNuevoDoc() {
    formVisible = true;
    const f = el('docNuevoForm');
    if (!f) return;

    const { fechaInput, horaInput } = obtenerFechaHoraActualInputs();
    if (el('docFormFecha')) el('docFormFecha').value = fechaInput;
    if (el('docFormHora'))  el('docFormHora').value  = horaInput;
    actualizarPreviewFechaEnvio();

    f.hidden = false;
    setFormMsg('', '');
    el('docFormParte')?.focus();
    f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function cerrarFormNuevoDoc() {
    formVisible = false;
    archivoPdf = null;
    archivoWord = null;
    archivosAnexos = [];

    const f = el('docNuevoForm');
    if (f) f.hidden = true;

    if (el('docFormParte'))        el('docFormParte').value = '';
    if (el('docFormDestinatario')) el('docFormDestinatario').value = '';
    actualizarSelectMaterias();
    if (el('docFormSumilla'))      el('docFormSumilla').value = '';
    if (el('docFormContadorSumilla')) el('docFormContadorSumilla').textContent = '0/80';
    if (el('docLinkPdf'))          el('docLinkPdf').value = '';
    if (el('docLinkWord'))         el('docLinkWord').value = '';
    if (el('docLinkAnexos'))       el('docLinkAnexos').value = '';
    if (el('docInputPdf'))         el('docInputPdf').value = '';
    if (el('docInputWord'))        el('docInputWord').value = '';
    if (el('docInputAnexos'))      el('docInputAnexos').value = '';

    renderPreviewArchivos();
    setFormMsg('', '');
  }

  async function guardarNuevoDocumento() {
    const parteBase    = (el('docFormParte')?.value || '').trim();
    const destinatario = (el('docFormDestinatario')?.value || '').trim();
    const materia      = (el('docFormMateria')?.value || '').trim();
    const fechaISO     = (el('docFormFecha')?.value || '').trim();
    const horaStr      = (el('docFormHora')?.value || '').trim();
    const sumilla      = (el('docFormSumilla')?.value || '').trim();
    const linkPdf      = (el('docLinkPdf')?.value || '').trim();
    const linkWord     = (el('docLinkWord')?.value || '').trim();
    const linkAnexos   = (el('docLinkAnexos')?.value || '').trim();

    if (!parteBase)    { setFormMsg('Selecciona la parte que presenta el documento.'); return; }
    if (!destinatario) { setFormMsg('Selecciona a quién va dirigido el escrito.'); return; }
    if (!materia)      { setFormMsg('Selecciona la materia del escrito.'); return; }

    const fechaEnvio = construirFechaEnvioFormatoHoja(fechaISO, horaStr);
    if (!fechaEnvio)   { setFormMsg('Selecciona una fecha y hora de envío válidas.'); return; }

    if (!sumilla)      { setFormMsg('Ingresa la sumilla del escrito (máx. 80 caracteres).'); return; }
    if (!archivoPdf && !linkPdf)   { setFormMsg('Adjunta el documento principal PDF o coloca su enlace en la nube.'); return; }
    if (!archivoWord && !linkWord) { setFormMsg('Adjunta el documento principal Word o coloca su enlace en la nube.'); return; }

    const emisorConMarca = formatearEmisorPersonal(parteBase);
    const codigo = generarCodigoComprobante();

    const btnGuardar  = el('btnGuardarNuevoDoc');
    const btnCancelar = el('btnCancelarNuevoDoc');
    if (btnGuardar)  btnGuardar.disabled  = true;
    if (btnCancelar) btnCancelar.disabled = true;
    setFormMsg('', '');

    try {
      if (btnGuardar) btnGuardar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Preparando archivos…';

      const pdfBase64      = archivoPdf ? await archivoBase64(archivoPdf) : '';
      const wordBase64     = archivoWord ? await archivoBase64(archivoWord) : '';
      const anexosBase64   = await Promise.all(archivosAnexos.map(archivoBase64));
      const anexosNombres  = archivosAnexos.map(a => a.name);

      if (btnGuardar) btnGuardar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Subiendo y registrando documento…';

      const res = await crearDocumentoAdminBackend({
        codigo,
        idExpediente:        exp.idExpediente,
        id_expediente:       exp.idExpediente,
        expediente:          String(exp.nroExpediente || exp.expediente || ''),
        anio:                String(exp.anio || ''),
        tipo:                String(exp.tipo || ''),
        parte:               emisorConMarca,
        emisor:              emisorConMarca,
        destinatario,
        materia,
        sumilla,
        fechaEnvio,
        link_pdf:            linkPdf,
        link_word:           linkWord,
        link_anexo:          linkAnexos,
        pdf_base64:          pdfBase64,
        pdf_filename:        archivoPdf?.name || '',
        word_base64:         wordBase64,
        word_filename:       archivoWord?.name || '',
        anexo_base64_list:   JSON.stringify(anexosBase64),
        anexo_filename_list: JSON.stringify(anexosNombres)
      });

      if (res?.success === false) {
        throw new Error(res.detail || res.message || 'No se pudo registrar el documento.');
      }

      setFormMsg(
        `Documento registrado correctamente (Código: ${res.codigo || codigo} · Fecha: ${fechaEnvio}).`,
        'ok'
      );

      setTimeout(async () => {
        cerrarFormNuevoDoc();
        pendingChanges = {};
        cargado = false;
        await cargar();
      }, 650);

    } catch (err) {
      setFormMsg(err.message || 'No se pudo registrar el documento.', 'error');
    } finally {
      if (btnGuardar) {
        btnGuardar.disabled = false;
        btnGuardar.innerHTML = '<i class="fas fa-cloud-arrow-up"></i> Enviar formulario';
      }
      if (btnCancelar) btnCancelar.disabled = false;
    }
  }

  function bindEventosFormularioNuevoDoc() {
    el('btnCancelarNuevoDoc')?.addEventListener('click', cerrarFormNuevoDoc);
    el('btnGuardarNuevoDoc')?.addEventListener('click', guardarNuevoDocumento);

    el('docFormDestinatario')?.addEventListener('change', () => {
      actualizarSelectMaterias();
      setFormMsg('', '');
    });

    el('docFormFecha')?.addEventListener('input', actualizarPreviewFechaEnvio);
    el('docFormHora')?.addEventListener('input', actualizarPreviewFechaEnvio);

    el('btnDocFechaAhora')?.addEventListener('click', () => {
      const { fechaInput, horaInput } = obtenerFechaHoraActualInputs();
      if (el('docFormFecha')) el('docFormFecha').value = fechaInput;
      if (el('docFormHora'))  el('docFormHora').value  = horaInput;
      actualizarPreviewFechaEnvio();
    });

    el('docFormSumilla')?.addEventListener('input', e => {
      const len = (e.target.value || '').length;
      const cont = el('docFormContadorSumilla');
      if (cont) cont.textContent = `${len}/80`;
    });

    el('docInputPdf')?.addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
        setFormMsg('El documento principal debe ser un archivo PDF.');
        e.target.value = '';
        return;
      }
      if (superaLimiteMb(f, 20)) {
        setFormMsg('El PDF supera los 20 MB. Súbelo a la nube y coloca el enlace.');
        e.target.value = '';
        return;
      }
      archivoPdf = f;
      setFormMsg('', '');
      renderPreviewArchivos();
    });

    el('docInputWord')?.addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (!f) return;
      const nombre = f.name.toLowerCase();
      if (!nombre.endsWith('.doc') && !nombre.endsWith('.docx')) {
        setFormMsg('El documento Word debe ser .doc o .docx.');
        e.target.value = '';
        return;
      }
      if (superaLimiteMb(f, 20)) {
        setFormMsg('El Word supera los 20 MB. Súbelo a la nube y coloca el enlace.');
        e.target.value = '';
        return;
      }
      archivoWord = f;
      setFormMsg('', '');
      renderPreviewArchivos();
    });

    el('docInputAnexos')?.addEventListener('change', e => {
      const nuevos = Array.from(e.target.files || []);
      const pesado = nuevos.find(a => superaLimiteMb(a, 20));
      if (pesado) {
        setFormMsg(`El anexo "${pesado.name}" supera los 20 MB. Súbelo a la nube y coloca el enlace.`);
        e.target.value = '';
        return;
      }
      archivosAnexos = [...archivosAnexos, ...nuevos];
      e.target.value = '';
      setFormMsg('', '');
      renderPreviewArchivos();
    });
  }

  /* ── Render Principal ── */
  function renderDocs() {
    const p = panel();
    if (!p) return;

    const lista = docs.length === 0
      ? '<p class="tab-vacio">Este expediente no tiene documentos registrados.</p>'
      : `<p class="doc-contador">${docs.length} documento${docs.length !== 1 ? 's' : ''}</p>
         <div class="doc-lista">
           ${docs.map((r, i) => `
             <div class="doc-item">
               <div class="doc-meta">
                 <span class="doc-fecha">${safe(r.fechaEnvio || '—')}</span>
                 <span class="doc-emisor" title="${safe(r.emisor || r.parte || '—')}">${safe(r.emisor || r.parte || '—')}</span>
               </div>
               <div class="doc-cuerpo">
                 <strong class="doc-materia">${safe(r.materia || 'Sin materia')}</strong>
                 ${r.sumilla ? `<p class="doc-sumilla">${safe(r.sumilla)}</p>` : ''}
                 <div class="doc-archivos">
                   ${archivos(r).map(a =>
                     `<a class="doc-badge" href="${safe(a.url)}" target="_blank" rel="noopener"><i class="fas fa-file-arrow-down mr-1"></i> ${safe(a.tipo)}</a>`
                   ).join('')}
                 </div>
               </div>
               <div class="doc-estado-wrap">
                 <select class="campo doc-estado-sel ${claseEstado(r.estado)}" data-idx="${i}">
                   ${ESTADOS.map(e => `<option ${e === r.estado ? 'selected' : ''}>${e}</option>`).join('')}
                 </select>
                 <button type="button" class="btn doc-btn-eliminar btn-xs" data-idx="${i}" title="Eliminar documento permanentemente">
                   <i class="fas fa-trash-can"></i>
                   <span>Eliminar</span>
                 </button>
               </div>
             </div>`).join('')}
         </div>`;

    p.innerHTML = `
      <div class="tab-header">
        <h3 class="tab-titulo">Documentos</h3>
        <div class="tab-header-acciones">
          <button id="btnGuardarEstados" class="btn btn-guardar-pending btn-xs" disabled>
            <i class="fas fa-floppy-disk"></i> Sin cambios pendientes
          </button>
          <button id="btnNuevoDoc" class="btn btn-pink btn-xs"><i class="fas fa-plus"></i> Nuevo documento</button>
        </div>
      </div>

      ${buildFormularioNuevoDocHTML()}

      ${lista}`;

    // Botones de cabecera
    document.getElementById('btnGuardarEstados')?.addEventListener('click', guardarCambios);
    document.getElementById('btnNuevoDoc')?.addEventListener('click', () => {
      if (formVisible) {
        cerrarFormNuevoDoc();
      } else {
        abrirFormNuevoDoc();
      }
    });

    bindEventosFormularioNuevoDoc();
    renderPreviewArchivos();

    // Botones de eliminar documento
    qq('.doc-btn-eliminar').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        const r   = docs[idx];
        if (r) abrirModalEliminarDoc(r);
      });
    });

    // Dropdowns — solo marcan pendiente, NO guardan
    qq('.doc-estado-sel').forEach(sel => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.dataset.idx);
        const r   = docs[idx];
        if (!r) return;

        const item = sel.closest('.doc-item');
        if (sel.value !== r.estado) {
          pendingChanges[idx] = { r, nuevoEstado: sel.value };
          item?.classList.add('doc-item-dirty');
        } else {
          delete pendingChanges[idx];
          item?.classList.remove('doc-item-dirty');
        }
        actualizarBtnGuardar();
        sel.className = `campo doc-estado-sel ${claseEstado(sel.value)}`;
      });
    });
  }

  return { render, reset };
})();
