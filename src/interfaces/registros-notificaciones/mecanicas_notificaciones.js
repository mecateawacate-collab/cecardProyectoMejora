/* ─────────────────────────────────────────────────────────
   GESTIÓN — Notificaciones
   Lista de notificaciones + formulario con:
   - Checklist de archivos del expediente
   - Subida de archivos desde la PC (múltiples)
   Cache activo.
   ───────────────────────────────────────────────────────── */

window.GestionNotificaciones = (() => {
  'use strict';

  let exp            = null;
  let expId          = null;
  let notificaciones = [];
  let docs           = [];
  let cargado        = false;
  let formVisible    = false;
  let localFiles     = []; // File[] seleccionados desde el PC

  function panel() { return document.getElementById('panelNotificaciones'); }
  function el(id)  { return document.getElementById(id); }

  /* ── API pública ── */
  function render(expediente) {
    const nuevaId = expediente?.idExpediente;
    if (cargado && nuevaId === expId) { renderLista(); return; }

    exp = expediente; expId = nuevaId;
    cargado = false; notificaciones = []; docs = []; formVisible = false; localFiles = [];

    const p = panel();
    if (!p || !exp) return;
    p.innerHTML = '<p class="tab-cargando">Cargando notificaciones…</p>';
    cargar();
  }

  function reset() {
    exp = null; expId = null; cargado = false;
    notificaciones = []; docs = []; formVisible = false; localFiles = [];
  }

  /* ── Fetch ── */
  async function cargar() {
    try {
      const [resNotif, resDocs] = await Promise.all([
        cargarNotificacionesAdminBackend(exp.idExpediente),
        cargarRegistrosExpedienteBackend(exp.idExpediente)
      ]);
      notificaciones = resNotif.data || [];
      docs           = resDocs.registros || resDocs.data || [];
      cargado = true;
      renderLista();
    } catch (e) {
      const p = panel();
      if (p) p.innerHTML = `<p class="tab-error">${safe(e.message || 'No se pudieron cargar las notificaciones.')}</p>`;
    }
  }

  /* ── Mensajes ── */
  function setMsg(texto, tipo) {
    const m = el('notifMsg');
    if (!m) return;
    m.textContent = texto;
    m.className = `tab-msg${tipo === 'ok' ? ' tab-msg-ok' : tipo === 'error' ? ' tab-msg-error' : ''}`;
    m.hidden = !texto;
  }

  /* ── Archivos del expediente (checkboxes) ── */
  function archivosReg(r) {
    const out = [];
    if (/^https?:\/\//i.test(r.pdf  || '')) out.push({ idRegistro: r.idRegistro, tipoArchivo: 'PDF',  nombre: `${r.codigo||r.idRegistro} · PDF`,  url: r.pdf  });
    if (/^https?:\/\//i.test(r.word || '')) out.push({ idRegistro: r.idRegistro, tipoArchivo: 'Word', nombre: `${r.codigo||r.idRegistro} · Word`, url: r.word });
    String(r.anexo || '').split(/\s*\|\s*/).filter(u => /^https?:\/\//i.test(u))
      .forEach((u, i) => out.push({ idRegistro: r.idRegistro, tipoArchivo: 'Anexo', nombre: `${r.codigo||r.idRegistro} · Anexo ${i+1}`, url: u }));
    return out;
  }

  function buildArchivosExpedienteHTML() {
    const conArchivos = docs.filter(r => archivosReg(r).length > 0);
    if (!conArchivos.length) return '<p class="tab-vacio">Sin archivos de las partes disponibles.</p>';
    return conArchivos.map(r => {
      const arcs = archivosReg(r);
      return `
        <div class="notif-doc">
          <p class="notif-doc-titulo">${safe(r.emisor||r.parte||'—')} · ${safe(r.fechaEnvio||'')}</p>
          <p class="notif-doc-sub">${safe(r.materia||'')}${r.sumilla ? ` — ${safe(r.sumilla)}` : ''}</p>
          <div class="notif-archivos-lista">
            ${arcs.map(a => `
              <label class="notif-archivo-label">
                <input type="checkbox" class="notif-chk"
                  data-registro="${safe(a.idRegistro)}"
                  data-tipo="${safe(a.tipoArchivo)}"
                  data-nombre="${safe(a.nombre)}"
                  data-url="${safe(a.url)}">
                <span class="notif-badge-tipo">${safe(a.tipoArchivo)}</span>
                <span>${safe(a.nombre)}</span>
              </label>`).join('')}
          </div>
        </div>`;
    }).join('');
  }

  /* ── Archivos locales (PC) ── */
  function formatSize(bytes) {
    if (bytes < 1024)        return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function renderLocalFiles() {
    const preview = el('notifFilesPreview');
    if (!preview) return;

    if (!localFiles.length) { preview.innerHTML = ''; return; }

    preview.innerHTML = localFiles.map((f, i) => `
      <div class="notif-local-file">
        <span class="notif-badge-tipo">Local</span>
        <span class="notif-local-nombre">${safe(f.name)}</span>
        <span class="notif-local-size">${formatSize(f.size)}</span>
        <button class="notif-local-del" data-idx="${i}" title="Quitar"><i class="fas fa-xmark"></i></button>
      </div>`).join('');

    preview.querySelectorAll('.notif-local-del').forEach(btn => {
      btn.onclick = () => {
        localFiles.splice(Number(btn.dataset.idx), 1);
        renderLocalFiles();
      };
    });
  }

  /* ── Render principal ── */
  function renderLista() {
    const p = panel();
    if (!p) return;

    const listaHTML = notificaciones.length === 0
      ? '<p class="tab-vacio">No hay notificaciones enviadas para este expediente.</p>'
      : notificaciones.map(n => {
          const totalArchivos = (n.archivos || []).length;
          return `
            <div class="notif-card">
              <div class="notif-card-top">
                <div>
                  <strong class="notif-card-asunto">${safe(n.asunto || '(Sin asunto)')}</strong>
                  <div class="notif-card-meta">
                    <span>${safe(n.fechaEnvio || n.fechaCreacion || '—')}</span>
                    <span class="notif-dot">·</span>
                    <span>Para: ${safe(n.destinatario || 'Ambos')}</span>
                    ${totalArchivos ? `<span class="notif-dot">·</span><span>${totalArchivos} archivo${totalArchivos !== 1 ? 's' : ''}</span>` : ''}
                    <span class="notif-badge-estado ${n.correoEnviado !== false ? 'notif-con-correo' : 'notif-sin-correo'}">
                      ${n.correoEnviado !== false ? '<i class="fas fa-check"></i> Correo enviado' : '<i class="fas fa-triangle-exclamation"></i> Sin correo'}
                    </span>
                  </div>
                </div>
              </div>
              ${n.archivos?.length ? `
                <div class="notif-card-archivos">
                  ${n.archivos.map(a => `<a class="doc-badge" href="${safe(a.url||a.enlace||'#')}" target="_blank" rel="noopener"><i class="fas fa-paperclip mr-1"></i> ${safe(a.tipoArchivo||a.tipo||'Archivo')}</a>`).join('')}
                </div>` : ''}
            </div>`;
        }).join('');

    p.innerHTML = `
      <div class="tab-header">
        <h3 class="tab-titulo">Notificaciones</h3>
        <button id="notifBtnNueva" class="btn btn-pink btn-xs"><i class="fas fa-plus"></i> Nueva notificación</button>
      </div>

      <!-- Formulario colapsable -->
      <div id="notifForm" class="aud-form" ${formVisible ? '' : 'hidden'}>
        <h4 class="aud-form-titulo">Nueva notificación</h4>

        <div class="notif-layout">

          <!-- COLUMNA: Archivos -->
          <div>
            <p class="notif-section-titulo">Archivos del expediente</p>
            <p class="notif-section-sub">Marca los archivos de las partes que deseas incluir.</p>
            <div class="notif-docs-scroll">${buildArchivosExpedienteHTML()}</div>

            <div class="notif-upload-sep"><span>Tus documentos</span></div>
            <label class="notif-upload-btn">
              <input type="file" id="notifFilesInput" multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg">
              <i class="fas fa-upload"></i>
              <span>Seleccionar desde mi PC</span>
            </label>
            <div id="notifFilesPreview" class="notif-files-preview"></div>
          </div>

          <!-- COLUMNA: Datos del envío -->
          <div>
            <p class="notif-section-titulo">Datos de la notificación</p>
            <div class="notif-form-campos">
              <label>Asunto <span class="req">*</span>
                <input id="notifAsunto" class="campo" placeholder="Asunto de la notificación">
              </label>
              <label>Mensaje <span class="opc-sub">(opcional)</span>
                <textarea id="notifMensaje" class="campo" rows="4"
                  placeholder="Escribe el mensaje para las partes (opcional)…"></textarea>
              </label>

              <!-- Sección separada: Envío de correo electrónico (opcional) -->
              <div class="notif-correo-card" id="notifCorreoCard">
                <label class="notif-chk-correo-label">
                  <input type="checkbox" id="notifEnviarCorreo">
                  <span class="notif-chk-correo-texto">Enviar notificación por correo electrónico</span>
                </label>

                <div id="notifCorreoCampos" class="notif-correo-campos" hidden>
                  <label>Destinatario
                    <select id="notifDest" class="campo">
                      <option value="Ambos">Ambos · ${safe(exp.demandante)} y ${safe(exp.demandado)}</option>
                      <option value="Demandante">Solo demandante · ${safe(exp.demandante)}</option>
                      <option value="Demandado">Solo demandado · ${safe(exp.demandado)}</option>
                    </select>
                  </label>
                  <div class="notif-correos-grid">
                    <label>Correo demandante
                      <input id="notifCorrDte" class="campo" type="email" value="${safe(exp.correoDemandante||'')}" placeholder="ejemplo@correo.com">
                    </label>
                    <label>Correo demandado
                      <input id="notifCorrDdo" class="campo" type="email" value="${safe(exp.correoDemandado||'')}" placeholder="ejemplo@correo.com">
                    </label>
                  </div>
                  <p class="notif-aviso-correo">Correos editados aquí aplican solo a este envío.</p>
                </div>
              </div>
            </div>
            <p id="notifMsg" class="tab-msg" hidden></p>
            <div class="acciones mt-3">
              <button id="btnEnviarNotif" class="btn btn-pink"><i class="fas fa-bullhorn"></i> Publicar</button>
              <button id="btnCancelarNotif" class="btn btn-soft">Cancelar</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Lista de notificaciones -->
      <div id="notifLista" class="aud-lista">${listaHTML}</div>`;

    /* Bind */
    el('notifBtnNueva').onclick = abrirForm;
    el('btnCancelarNotif')?.addEventListener('click', cerrarForm);
    el('btnEnviarNotif')?.addEventListener('click', enviar);
    el('notifEnviarCorreo')?.addEventListener('change', actualizarEstadoEnvioCorreo);
    el('notifFilesInput')?.addEventListener('change', e => {
      localFiles = [...localFiles, ...Array.from(e.target.files)];
      renderLocalFiles();
      e.target.value = ''; // permite re-seleccionar el mismo archivo
    });
    actualizarEstadoEnvioCorreo();
  }

  function actualizarEstadoEnvioCorreo() {
    const chk = el('notifEnviarCorreo');
    const campos = el('notifCorreoCampos');
    const btn = el('btnEnviarNotif');
    const enviarCorreo = !!(chk && chk.checked);

    if (campos) campos.hidden = !enviarCorreo;
    if (btn && !btn.disabled) {
      btn.innerHTML = enviarCorreo
        ? '<i class="fas fa-paper-plane"></i> Publicar y enviar correo'
        : '<i class="fas fa-bullhorn"></i> Publicar';
    }
  }

  /* ── Formulario abrir / cerrar ── */
  function abrirForm() {
    formVisible = true;
    const f = el('notifForm');
    if (f) {
      f.hidden = false;
      const chk = el('notifEnviarCorreo');
      if (chk) chk.checked = false;
      actualizarEstadoEnvioCorreo();
      f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function cerrarForm() {
    formVisible = false;
    const f = el('notifForm');
    if (f) f.hidden = true;
    setMsg('', '');
    const chk = el('notifEnviarCorreo');
    if (chk) chk.checked = false;
    actualizarEstadoEnvioCorreo();
    localFiles = [];
    renderLocalFiles();
  }

  /* ── Subir archivos locales a Drive ── */
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(new Error('No se pudo leer: ' + file.name));
      reader.readAsDataURL(file);
    });
  }

  async function subirArchivosLocales(btn) {
    const resultado = [];
    for (let i = 0; i < localFiles.length; i++) {
      const f = localFiles[i];
      if (btn) btn.textContent = `Subiendo ${i + 1}/${localFiles.length}: ${f.name.slice(0, 28)}…`;

      const base64 = await fileToBase64(f);
      const res = await subirArchivoNotificacionBackend({ nombre: f.name, mimeType: f.type || 'application/octet-stream', base64 });

      if (!res.data?.url) throw new Error(`No se pudo subir: ${f.name}`);

      resultado.push({ idRegistro: '', tipoArchivo: 'Del trabajador', nombre: f.name, url: res.data.url });
    }
    return resultado;
  }

  /* ── Enviar notificación ── */
  async function enviar() {
    const marcados = [...(panel()?.querySelectorAll('.notif-chk:checked') ?? [])].map(x => ({
      idRegistro: x.dataset.registro,
      tipoArchivo: x.dataset.tipo,
      nombre: x.dataset.nombre,
      url: x.dataset.url
    }));

    if (!marcados.length && !localFiles.length) {
      setMsg('Selecciona o sube al menos un archivo.', 'error'); return;
    }

    const asunto  = el('notifAsunto')?.value.trim()  || '';
    const mensaje = el('notifMensaje')?.value.trim() || '';
    if (!asunto) { setMsg('Completa el asunto de la notificación.', 'error'); return; }

    const enviarCorreo = !!(el('notifEnviarCorreo')?.checked);
    const dest = el('notifDest')?.value || 'Ambos';
    const corrDte = el('notifCorrDte')?.value.trim() || '';
    const corrDdo = el('notifCorrDdo')?.value.trim() || '';
    const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (enviarCorreo) {
      if (dest === 'Demandante' && !correoValido.test(corrDte)) {
        setMsg('Ingresa un correo válido para el demandante.', 'error');
        return;
      }
      if (dest === 'Demandado' && !correoValido.test(corrDdo)) {
        setMsg('Ingresa un correo válido para el demandado.', 'error');
        return;
      }
      if (dest === 'Ambos' && !correoValido.test(corrDte) && !correoValido.test(corrDdo)) {
        setMsg('Ingresa al menos un correo electrónico válido para enviar la notificación.', 'error');
        return;
      }
    }

    const btn = el('btnEnviarNotif');
    btn.disabled = true;
    setMsg('', '');

    /* 1. Subir archivos locales primero */
    let archivosLocales = [];
    if (localFiles.length) {
      try {
        archivosLocales = await subirArchivosLocales(btn);
      } catch (e) {
        btn.disabled = false;
        actualizarEstadoEnvioCorreo();
        setMsg(e.message || 'Error subiendo archivos.', 'error'); return;
      }
    }

    btn.innerHTML = enviarCorreo
      ? '<i class="fas fa-spinner fa-spin"></i> Publicando y enviando correo…'
      : '<i class="fas fa-spinner fa-spin"></i> Publicando notificación…';

    /* 2. Crear notificación con todos los archivos */
    try {
      const res = await notificarExpedienteBackend(exp, {
        destinatario:     dest,
        correoDemandante: corrDte,
        correoDemandado:  corrDdo,
        enviarCorreo:     enviarCorreo,
        asunto,
        mensaje,
        archivos: [...marcados, ...archivosLocales]
      });

      setMsg(res.message || 'Notificación publicada.', res.data?.correoEnviado === false && enviarCorreo ? 'error' : 'ok');

      // Limpiar formulario
      panel()?.querySelectorAll('.notif-chk').forEach(c => { c.checked = false; });
      if (el('notifAsunto')) el('notifAsunto').value  = '';
      if (el('notifMensaje')) el('notifMensaje').value = '';
      cerrarForm();

      // Recargar lista
      cargado = false;
      await cargar();

    } catch (e) {
      setMsg(e.message || 'No se pudo publicar la notificación.', 'error');
    } finally {
      btn.disabled = false;
      actualizarEstadoEnvioCorreo();
    }
  }

  return { render, reset };
})();
