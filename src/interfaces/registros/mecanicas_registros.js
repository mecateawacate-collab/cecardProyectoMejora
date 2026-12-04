/* ──────────────────────────────────────────────────────────
   GESTIÓN — Hub (registros.html)
   Carga todos los expedientes al inicio y los muestra en lista.
   El buscador filtra la lista en tiempo real.
   ────────────────────────────────────────────────────────── */

const sesionRegistros = proteger();

if (sesionRegistros) {

  let expActivo     = null;
  let expedientes   = [];
  let expCargados   = false;
  let cargandoExp   = null;
  let tabActiva     = 'documentos';
  let timerBusqueda = null;

  layout('Gestión', `
    <section class="gestion-wrap">
      <div class="gestion-inner">

        ${topBar('Gestión de Expedientes',
          'Selecciona un expediente para gestionar sus documentos, audiencias y notificaciones')}

        <!-- Paso 1: selector -->
        <div id="pasoSelector" class="card gestion-selector">
          <p class="gestion-selector-titulo">Busca o selecciona un expediente</p>
          <input id="buscarExp" class="campo"
            placeholder="Número, año, tipo, demandante, demandado…">
          <div id="listaExp" class="exp-lista-wrap">
            <p class="exp-hint">Cargando expedientes…</p>
          </div>
        </div>

        <!-- Paso 2: gestión -->
        <div id="pasoGestion" hidden>
          <div class="exp-activo-card">
            <div id="expInfo" class="exp-activo-info"></div>
            <button id="btnCambiarExp" class="btn btn-soft"><i class="fas fa-arrow-rotate-left"></i> Cambiar</button>
          </div>

          <nav class="gestion-tabs">
            <button class="gestion-tab tab-activa" data-tab="documentos"><i class="fas fa-file-lines text-base"></i> Documentos</button>
            <button class="gestion-tab" data-tab="audiencias"><i class="fas fa-video text-base"></i> Audiencias</button>
            <button class="gestion-tab" data-tab="notificaciones"><i class="fas fa-bell text-base"></i> Notificar</button>
            <button class="gestion-tab" data-tab="ordenes"><i class="fas fa-folder-open text-base"></i> Órdenes Secretaría</button>
            <button class="gestion-tab" data-tab="decisiones"><i class="fas fa-gavel text-base"></i> Decisiones tribunal</button>
          </nav>

          <div class="card gestion-panel">
            <div id="panelDocumentos"></div>
            <div id="panelAudiencias"     hidden></div>
            <div id="panelNotificaciones" hidden></div>
            <div id="panelOrdenes"        hidden></div>
            <div id="panelDecisiones"     hidden></div>
          </div>
        </div>

      </div>
    </section>
  `);

  bindSalir();

  const elBuscar   = $('#buscarExp');
  const elLista    = $('#listaExp');
  const elSelector = $('#pasoSelector');
  const elGestion  = $('#pasoGestion');
  const elExpInfo  = $('#expInfo');

  /* ── Tabs ── */
  function cambiarTab(tab) {
    tabActiva = tab;
    document.querySelectorAll('.gestion-tab').forEach(b =>
      b.classList.toggle('tab-activa', b.dataset.tab === tab)
    );
    ['documentos', 'audiencias', 'notificaciones', 'ordenes', 'decisiones'].forEach(id => {
      const p = document.getElementById('panel' + id.charAt(0).toUpperCase() + id.slice(1));
      if (p) p.hidden = id !== tab;
    });
    if (tab === 'documentos'     && window.GestionDocumentos)     window.GestionDocumentos.render(expActivo);
    if (tab === 'audiencias'     && window.GestionAudiencias)     window.GestionAudiencias.render(expActivo);
    if (tab === 'notificaciones' && window.GestionNotificaciones) window.GestionNotificaciones.render(expActivo);
    if (tab === 'ordenes'        && window.GestionOrdenes)        window.GestionOrdenes.render(expActivo);
    if (tab === 'decisiones'     && window.GestionDecisiones)     window.GestionDecisiones.render(expActivo);
  }

  /* ── Seleccionar expediente ── */
  function renderInfoExpediente(exp) {
    elExpInfo.innerHTML = `
      <div class="exp-activo-datos">
        <strong>${safe(exp.nroExpediente)}-${safe(exp.anio)}</strong>
        <span>${safe(exp.tipo)}</span>
      </div>
      <div class="exp-activo-partes">
        <span><em>Demandante:</em> ${safe(exp.demandante)}</span>
        <span><em>Demandado:</em>  ${safe(exp.demandado)}</span>
      </div>`;
  }

  function seleccionarExpediente(exp) {
    expActivo = exp;
    renderInfoExpediente(exp);
    elSelector.hidden = true;
    elGestion.hidden  = false;
    cambiarTab('documentos');
  }

  /* ── Volver al buscador ── */
  $('#btnCambiarExp').onclick = () => {
    expActivo = null;
    elSelector.hidden = false;
    elGestion.hidden  = true;
    elBuscar.value    = '';
    mostrarLista(expedientes);
    elBuscar.focus();
    window.GestionDocumentos?.reset();
    window.GestionAudiencias?.reset();
    window.GestionNotificaciones?.reset();
    window.GestionOrdenes?.reset();
    window.GestionDecisiones?.reset();
  };

  document.querySelectorAll('.gestion-tab').forEach(btn =>
    btn.addEventListener('click', () => cambiarTab(btn.dataset.tab))
  );

  /* ── Carga de expedientes ── */
  async function asegurarExpedientes() {
    if (expCargados) return;
    if (cargandoExp)  return cargandoExp;
    cargandoExp = cargarExpedientesRegistrosBackend()
      .then(res => { expedientes = res.data || res.expedientes || []; expCargados = true; })
      .finally(() => { cargandoExp = null; });
    return cargandoExp;
  }

  /* ── Filtro ── */
  function normalizar(v) {
    return String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function filtrar(texto) {
    if (!texto.trim()) return expedientes;
    const q = normalizar(texto);
    return expedientes.filter(e =>
      normalizar(`${e.nroExpediente} ${e.anio} ${e.tipo} ${e.demandante} ${e.demandado}`).includes(q)
    );
  }

  /* ── Render de la lista ── */
  function mostrarLista(lista) {
    if (!lista.length) {
      elLista.innerHTML = '<p class="exp-hint">No hay expedientes que coincidan.</p>';
      return;
    }

    elLista.innerHTML = `
      <p class="exp-lista-count">${lista.length} expediente${lista.length !== 1 ? 's' : ''}</p>
      <div class="exp-todos">
        ${lista.map(e => `
          <button class="exp-resultado" data-id="${safe(e.idExpediente)}">
            <span class="exp-res-nro">${safe(e.nroExpediente)}-${safe(e.anio)}</span>
            <span class="exp-res-tipo">${safe(e.tipo)}</span>
            <span class="exp-res-partes">
              ${safe(e.demandante)} <span class="exp-vs">vs</span> ${safe(e.demandado)}
            </span>
          </button>`).join('')}
      </div>`;

    elLista.querySelectorAll('.exp-resultado').forEach(btn => {
      btn.onclick = () => {
        const exp = expedientes.find(e => e.idExpediente === btn.dataset.id);
        if (exp) seleccionarExpediente(exp);
      };
    });
  }

  /* ── Buscador ── */
  elBuscar.addEventListener('input', () => {
    clearTimeout(timerBusqueda);
    timerBusqueda = setTimeout(() => mostrarLista(filtrar(elBuscar.value)), 200);
  });

  /* ── Carga inicial ── */
  asegurarExpedientes()
    .then(() => mostrarLista(expedientes))
    .catch(e => {
      elLista.innerHTML = `<p class="exp-hint exp-hint-error">${safe(e.message || 'No se pudieron cargar los expedientes.')}</p>`;
    });

  elBuscar.focus();
}