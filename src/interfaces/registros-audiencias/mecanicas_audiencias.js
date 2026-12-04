/* ─────────────────────────────────────────────────────────
   GESTIÓN — Audiencias
   Cache: no re-fetchea al volver a la pestaña.
   Hora: type="time" (formato fijo HH:MM).
   Nombre del enlace: máx. 15 caracteres.
   ───────────────────────────────────────────────────────── */

window.GestionAudiencias = (() => {
  'use strict';

  let exp        = null;
  let expId      = null;
  let audiencias = [];
  let cargado    = false;
  let editando   = null;

  function panel() { return document.getElementById('panelAudiencias'); }
  function el(id)  { return document.getElementById(id); }

  /* ── API pública ── */
  function render(expediente) {
    const nuevaId = expediente?.idExpediente;

    if (cargado && nuevaId === expId) {
      // Volvemos a esta tab — solo re-pintar lista sin fetch
      renderLista();
      return;
    }

    exp = expediente; expId = nuevaId; cargado = false; audiencias = []; editando = null;
    const p = panel();
    if (!p || !exp) return;
    p.innerHTML = buildShell();
    bindPanel();
    cargar();
  }

  function reset() { exp = null; expId = null; cargado = false; audiencias = []; editando = null; }

  /* ── Shell ── */
  function buildShell() {
    return `
      <div class="tab-header">
        <h3 class="tab-titulo">Audiencias</h3>
        <button id="audBtnNueva" class="btn btn-pink btn-xs">+ Nueva audiencia</button>
      </div>

      <!-- Formulario crear/editar -->
      <div id="audForm" class="aud-form" hidden>
        <h4 id="audFormTitulo" class="aud-form-titulo">Nueva audiencia</h4>
        <div class="grid-form">
          <label>Título <span class="req">*</span>
            <input id="audTitulo" class="campo"
              placeholder="Ej: Primera audiencia de conciliación">
          </label>
          <label>Fecha
            <input id="audFecha" type="date" class="campo">
          </label>
          <label>Hora
            <input id="audHora" type="time" class="campo">
          </label>
          <label>Modalidad
            <select id="audModalidad" class="campo">
              <option value="">— Sin especificar —</option>
              <option>Virtual</option>
              <option>Presencial</option>
              <option>Híbrida</option>
            </select>
          </label>
          <label style="grid-column:1/-1">Descripción
            <textarea id="audDesc" class="campo" rows="2"
              placeholder="Resumen breve de la audiencia…"></textarea>
          </label>
          <label style="grid-column:1/-1">Enlace de la sala virtual o grabación
            <input id="audEnlace" class="campo" placeholder="https://…">
          </label>
          <label>Nombre del botón <small class="req">(máx. 15 caracteres)</small>
            <input id="audNombreEnlace" class="campo" maxlength="15"
              placeholder="Ej: Ver grabación">
          </label>
          <label>Estado
            <select id="audEstado" class="campo">
              <option>Programada</option>
              <option>Realizada</option>
              <option>Suspendida</option>
              <option>Cancelada</option>
            </select>
          </label>
          <label class="aud-check-label" style="grid-column:1/-1">
            <input type="checkbox" id="audPublicado">
            <span>Publicar (visible para las partes en su historial)</span>
          </label>
        </div>
        <input type="hidden" id="audIdActual">
        <p id="audFormMsg" class="tab-msg" hidden></p>
        <div class="acciones mt-3">
          <button id="audBtnGuardar" class="btn btn-pink">Guardar</button>
          <button id="audBtnCancelar" class="btn btn-soft">Cancelar</button>
        </div>
      </div>

      <p id="audMsg" class="tab-msg" hidden></p>
      <div id="audLista" class="aud-lista"></div>`;
  }

  function bindPanel() {
    el('audBtnNueva').onclick    = () => abrirForm(null);
    el('audBtnCancelar').onclick = cerrarForm;
    el('audBtnGuardar').onclick  = guardar;
  }

  /* ── Mensajes ── */
  function setMsg(elId, texto, tipo) {
    const m = el(elId);
    if (!m) return;
    m.textContent = texto;
    m.className = `tab-msg${tipo === 'ok' ? ' tab-msg-ok' : tipo === 'error' ? ' tab-msg-error' : ''}`;
    m.hidden = !texto;
  }

  /* ── Formulario ── */
  function abrirForm(aud) {
    editando = aud?.idAudiencia || null;
    el('audFormTitulo').textContent = aud ? 'Editar audiencia' : 'Nueva audiencia';
    el('audIdActual').value         = editando || '';
    el('audTitulo').value           = aud?.titulo       || '';
    el('audFecha').value            = aud?.fecha        || '';
    el('audHora').value             = aud?.hora         || '';
    el('audModalidad').value        = aud?.modalidad    || '';
    el('audDesc').value             = aud?.descripcion  || '';
    el('audEnlace').value           = aud?.enlace       || '';
    el('audNombreEnlace').value     = (aud?.nombreEnlace || '').slice(0, 15);
    el('audEstado').value           = aud?.estado       || 'Programada';
    el('audPublicado').checked      = aud?.publicado === 'SI';
    el('audForm').hidden = false;
    setMsg('audFormMsg', '', '');
    el('audTitulo').focus();
  }

  function cerrarForm() {
    el('audForm').hidden = true;
    editando = null;
    setMsg('audFormMsg', '', '');
  }

  /* ── Carga ── */
  async function cargar() {
    setMsg('audMsg', 'Cargando audiencias…', '');
    try {
      const res  = await cargarAudienciasBackend(exp.idExpediente);
      audiencias = res.data || [];
      cargado    = true;
      setMsg('audMsg', '', '');
      renderLista();
    } catch (e) {
      setMsg('audMsg', e.message || 'No se pudieron cargar las audiencias.', 'error');
    }
  }

  /* ── Lista ── */
  function renderLista() {
    const lista = el('audLista');
    if (!lista) return;

    if (!audiencias.length) {
      lista.innerHTML = '<p class="tab-vacio">No hay audiencias. Crea la primera con el botón de arriba.</p>';
      return;
    }

    lista.innerHTML = audiencias.map(a => {
      const horaFmt = a.hora ? a.hora.substring(0, 5) : '';  // "HH:MM"
      const meta = [a.fecha, horaFmt, a.modalidad].filter(Boolean).join(' · ');
      return `
        <div class="aud-card">
          <div class="aud-card-top">
            <div class="aud-card-nombres">
              <strong>${safe(a.titulo)}</strong>
              <span class="aud-badge-estado aud-est-${(a.estado||'programada').toLowerCase()}">${safe(a.estado||'Programada')}</span>
              <span class="aud-badge-pub ${a.publicado === 'SI' ? 'pub-si' : 'pub-no'}">${a.publicado === 'SI' ? '<i class="fas fa-check"></i> Publicada' : '<i class="fas fa-eye-slash"></i> Oculta'}</span>
            </div>
            <div class="acciones">
              <button class="btn btn-soft btn-xs aud-editar" data-id="${safe(a.idAudiencia)}"><i class="fas fa-pen-to-square"></i> Editar</button>
              <button class="btn btn-soft btn-xs aud-toggle" data-id="${safe(a.idAudiencia)}" data-pub="${safe(a.publicado)}">${a.publicado === 'SI' ? 'Ocultar' : 'Publicar'}</button>
              <button class="btn btn-soft btn-xs aud-del" data-id="${safe(a.idAudiencia)}" data-titulo="${safe(a.titulo)}"><i class="fas fa-trash-can"></i></button>
            </div>
          </div>
          <p class="aud-card-sub">${meta || 'Fecha y hora por confirmar'}</p>
          ${a.descripcion ? `<p class="aud-card-desc">${safe(a.descripcion)}</p>` : ''}
          ${a.enlace ? `<a class="aud-card-link" href="${safe(a.enlace)}" target="_blank" rel="noopener">${safe(a.nombreEnlace||a.enlace)}</a>` : ''}
        </div>`;
    }).join('');

    lista.querySelectorAll('.aud-editar').forEach(b =>
      b.onclick = () => abrirForm(audiencias.find(a => a.idAudiencia === b.dataset.id))
    );
    lista.querySelectorAll('.aud-toggle').forEach(b =>
      b.onclick = () => togglePub(b.dataset.id, b.dataset.pub !== 'SI')
    );
    lista.querySelectorAll('.aud-del').forEach(b =>
      b.onclick = () => eliminar(b.dataset.id, b.dataset.titulo)
    );
  }

  /* ── Guardar ── */
  async function guardar() {
    const btn = el('audBtnGuardar');
    const nombreEnlace = el('audNombreEnlace').value.trim().slice(0, 15);
    const datos = {
      idExpediente: exp.idExpediente,
      titulo:       el('audTitulo').value.trim(),
      fecha:        el('audFecha').value,
      hora:         el('audHora').value,       // "HH:MM" desde type=time
      modalidad:    el('audModalidad').value,
      descripcion:  el('audDesc').value.trim(),
      enlace:       el('audEnlace').value.trim(),
      nombreEnlace,
      estado:       el('audEstado').value,
      publicado:    el('audPublicado').checked ? 'SI' : 'NO'
    };

    if (!datos.titulo) { setMsg('audFormMsg', 'El título es obligatorio.', 'error'); return; }

    btn.disabled = true; btn.textContent = 'Guardando…';
    setMsg('audFormMsg', '', '');

    try {
      let res;
      if (editando) { datos.idAudiencia = editando; res = await actualizarAudienciaBackend(datos); }
      else          {                                 res = await crearAudienciaBackend(datos); }

      setMsg('audFormMsg', res.message || 'Guardado.', 'ok');
      cerrarForm();
      cargado = false; // forzar re-fetch
      await cargar();
    } catch (e) {
      setMsg('audFormMsg', e.message || 'No se pudo guardar.', 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Guardar';
    }
  }

  async function togglePub(idAudiencia, publicar) {
    setMsg('audMsg', 'Actualizando…', '');
    try {
      const res = await cambiarPublicacionAudienciaBackend(idAudiencia, publicar);
      setMsg('audMsg', res.message || 'Actualizado.', 'ok');
      cargado = false;
      await cargar();
    } catch (e) { setMsg('audMsg', e.message || 'Error.', 'error'); }
  }

  async function eliminar(idAudiencia, titulo) {
    if (!confirm(`¿Eliminar la audiencia "${titulo}"? Esta acción no se puede deshacer.`)) return;
    setMsg('audMsg', 'Eliminando…', '');
    try {
      const res = await eliminarAudienciaBackend(idAudiencia);
      setMsg('audMsg', res.message || 'Eliminada.', 'ok');
      cargado = false;
      await cargar();
    } catch (e) { setMsg('audMsg', e.message || 'Error.', 'error'); }
  }

  return { render, reset };
})();
