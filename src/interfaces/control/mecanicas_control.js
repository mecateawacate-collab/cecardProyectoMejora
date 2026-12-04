const trabajador = proteger();

if (trabajador) {
  const admin = String(trabajador.rol || '').toLowerCase() === 'admin';
  const arbitro = String(trabajador.rol || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === 'arbitro';
  const nombre = safe(trabajador.nombre || 'Trabajador CECARD');
  const oficina = safe(trabajador.oficina || 'No registrada');
  const rol = safe(trabajador.rol || 'Sin rol');

  const grupos = [
    {
      titulo: 'Gestión y alimentación de expedientes',
      subtitulo: 'Control de procesos arbitrales, recepción de escritos y expedientes',
      icono: 'fa-folder-tree',
      cards: [
        {
          url: '/registros.html',
          icono: 'fa-table',
          titulo: 'Alimentar Expedientes',
          texto: 'Gestionar documentos recibidos, audiencias, notificaciones y órdenes de secretaría.',
          tono: 'morado',
          etiqueta: 'Documentos'
        },
        {
          url: '/control-expedientes.html',
          icono: 'fa-folder-open',
          titulo: 'Expedientes',
          texto: 'Consultar expedientes, revisar estados y preparar la gestión centralizada de cada proceso.',
          tono: 'cian',
          etiqueta: 'Procesos'
        },
        ...(arbitro ? [{
          url: '/control-decisiones.html',
          icono: 'fa-gavel',
          titulo: 'Decisiones del tribunal',
          texto: 'Ingresar a un expediente, revisar documentos y publicar decisiones visibles para ambas partes.',
          tono: 'morado',
          etiqueta: 'Tribunal'
        }] : [])
      ]
    },
    {
      titulo: 'Centro de Formación Especializada',
      subtitulo: 'Programas de capacitación, plana docente, reglamentos y convenios institucionales',
      icono: 'fa-graduation-cap',
      cards: [
        {
          url: '/control-cursos.html',
          icono: 'fa-laptop-code',
          titulo: 'Gestión de programas de capacitación',
          texto: 'Administrar cursos, asignar docentes, subir recursos en Drive, crear evaluaciones y consultar resultados.',
          tono: 'violeta',
          etiqueta: 'Cursos y Evaluaciones'
        },
        {
          url: '/control-capacitaciones.html',
          icono: 'fa-chalkboard-teacher',
          titulo: 'Capacitaciones',
          texto: 'Publicar afiches, adjuntar PDFs y administrar las capacitaciones visibles en la web.',
          tono: 'rosa',
          etiqueta: 'Web pública'
        },
        {
          url: '/control-docentes.html',
          icono: 'fa-user-graduate',
          titulo: 'Docentes',
          texto: 'Publicar y administrar perfiles de docentes visibles en la sección de capacitaciones.',
          tono: 'morado',
          etiqueta: 'Capacitaciones'
        },
        {
          url: '/control-reglamentos.html',
          icono: 'fa-file-pdf',
          titulo: 'Reglamentos',
          texto: 'Publicar PDFs de reglamentos y controlar cuáles aparecen en la web.',
          tono: 'ambar',
          etiqueta: 'Capacitaciones'
        },
        {
          url: '/control-convenios.html',
          icono: 'fa-handshake',
          titulo: 'Convenios',
          texto: 'Publicar imágenes de convenios institucionales, ordenarlos y controlar cuáles aparecen en la web.',
          tono: 'verde',
          etiqueta: 'Capacitaciones'
        },
        {
          url: '/control-videos.html',
          icono: 'fa-video',
          titulo: 'Videos',
          texto: 'Publicar videos y controlar cuáles aparecen en la web.',
          tono: 'azul',
          etiqueta: 'Capacitaciones'
        }
      ]
    },
    {
      titulo: 'Contenido',
      subtitulo: 'Publicaciones oficiales y laudos arbitrales emitidos',
      icono: 'fa-newspaper',
      cards: [
        {
          url: '/control-laudos.html',
          icono: 'fa-file-pdf',
          titulo: 'Laudos',
          texto: 'Publicar PDFs, ordenar expedientes por año y controlar qué laudos aparecen en la web.',
          tono: 'rojo',
          etiqueta: 'Transparencia'
        }
      ]
    },
    {
      titulo: 'Recepción',
      subtitulo: 'Canal de comunicación y consultas de la web pública',
      icono: 'fa-inbox',
      cards: [
        {
          url: '/control-contactos.html',
          icono: 'fa-envelope-open-text',
          titulo: 'Mensajes',
          texto: 'Consultar los mensajes recibidos desde el formulario Contáctanos de la web.',
          tono: 'verde',
          etiqueta: 'Contáctanos'
        }
      ]
    },
    {
      titulo: 'Gestión de Árbitros y Adjudicadores',
      subtitulo: 'Nómina oficial de árbitros y asignación mediante sorteos',
      icono: 'fa-scale-balanced',
      cards: [
        {
          url: '/control-arbitros.html',
          icono: 'fa-user-tie',
          titulo: 'Árbitros',
          texto: 'Administrar la nómina, especialidades, disponibilidad y estado de los árbitros.',
          tono: 'violeta',
          etiqueta: 'Nómina'
        },
        {
          url: '/control-sorteo.html',
          icono: 'fa-scale-balanced',
          titulo: 'Sorteos',
          texto: 'Realizar sorteos de árbitros, guardar historial y enviar correo.',
          tono: 'ambar',
          etiqueta: 'Árbitros'
        }
      ]
    },
    ...(admin ? [{
      titulo: 'Seguridad y funcionamiento del sistema',
      subtitulo: 'Gestión de accesos, roles de trabajadores y políticas de seguridad',
      icono: 'fa-shield-halved',
      cards: [
        {
          url: '/control-seguridad.html',
          icono: 'fa-shield-halved',
          titulo: 'Seguridad',
          texto: 'Supervisar accesos, sesiones, alertas y políticas de protección del panel interno.',
          tono: 'azul',
          etiqueta: 'Accesos'
        },
        {
          url: '/control-usuarios.html',
          icono: 'fa-users',
          titulo: 'Usuarios',
          texto: 'Crear trabajadores, cambiar contraseñas, asignar roles y bloquear accesos.',
          tono: 'verde',
          etiqueta: 'Administrador'
        }
      ]
    }] : [])
  ];

  const totalModulos = grupos.reduce((acc, g) => acc + g.cards.length, 0);

  let contadorGlobal = 0;
  function renderCard(c) {
    contadorGlobal++;
    return `
      <a href="${c.url}" class="panel-card panel-card-${c.tono}" style="--delay:${contadorGlobal * 45}ms">
        <div class="panel-card-glow"></div>
        <div class="panel-card-head">
          <div class="panel-icon">
            <i class="fas ${c.icono}"></i>
          </div>
          <span class="panel-tag">${c.etiqueta}</span>
        </div>
        <h2>${c.titulo}</h2>
        <p>${c.texto}</p>
        <div class="panel-card-foot">
          <span>Entrar al módulo</span>
          <i class="fas fa-arrow-right"></i>
        </div>
      </a>`;
  }

  const seccionesHTML = grupos.map(g => `
    <section class="panel-categoria">
      <div class="panel-categoria-header">
        <div class="panel-categoria-info">
          <div class="panel-categoria-icono">
            <i class="fas ${g.icono}"></i>
          </div>
          <div>
            <h2 class="panel-categoria-titulo">${g.titulo}</h2>
            <p class="panel-categoria-sub">${g.subtitulo}</p>
          </div>
        </div>
        <span class="panel-categoria-count">${g.cards.length} ${g.cards.length === 1 ? 'módulo' : 'módulos'}</span>
      </div>
      <div class="panel-grid">
        ${g.cards.map(renderCard).join('')}
      </div>
    </section>
  `).join('');

  layout('Panel interno CECARD', `
    <section class="panel-wrap">
      <div class="panel-shell">
        <header class="panel-hero">
          <div class="panel-hero-bg"></div>
          <div class="panel-hero-content">
            <div class="panel-hero-text">
              <a href="/configuracion.html" class="panel-back">
                <i class="fas fa-arrow-left"></i>
                Volver al acceso interno
              </a>

              <p class="panel-kicker">Panel interno</p>
              <h1>Bienvenido, ${nombre}</h1>
              <p class="panel-subtitle">Administra los módulos internos de CECARD organizados por áreas de trabajo.</p>

              <div class="panel-meta">
                <span><i class="fas fa-building"></i> ${oficina}</span>
                <span><i class="fas fa-user-shield"></i> ${rol}</span>
                <span><i class="fas fa-layer-group"></i> ${totalModulos} módulos</span>
              </div>
            </div>

            <div class="panel-actions">
              <button id="btnSalir" type="button" class="panel-logout">
                <i class="fas fa-right-from-bracket"></i>
                Cerrar sesión
              </button>
            </div>
          </div>
        </header>

        <section class="panel-resumen" aria-label="Resumen del panel">
          <article>
            <i class="fas fa-circle-check"></i>
            <div>
              <strong>Sesión activa</strong>
              <span>Acceso validado para el trabajador.</span>
            </div>
          </article>

          <article>
            <i class="fas fa-compass"></i>
            <div>
              <strong>Acceso rápido</strong>
              <span>Elige un módulo y continúa el trabajo.</span>
            </div>
          </article>

          <article>
            <i class="fas fa-lock"></i>
            <div>
              <strong>Rol aplicado</strong>
              <span>${admin ? 'Opciones administrativas habilitadas.' : 'Opciones limitadas al rol asignado.'}</span>
            </div>
          </article>
        </section>

        <div class="panel-section-title">
          <div>
            <p>Módulos de gestión</p>
            <h2>Áreas de trabajo</h2>
          </div>
        </div>

        ${seccionesHTML}
      </div>
    </section>
  `);

  $('#btnSalir').onclick = () => {
    clearTrabajador();
    location.href = LOGIN_PAGE;
  };
}
