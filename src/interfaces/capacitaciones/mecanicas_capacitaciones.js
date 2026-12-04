(function (global) {
  'use strict';
  const M = global.CecardModels;
  const s = M.safe;
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const estadoClase = estado => ({ 'Próximamente': 'next', 'En curso': 'live', 'Finalizado': 'past', 'Cancelado': 'cancel', 'Suspendido': 'cancel', 'Publicación': 'publication' }[estado] || 'pending');
  const etiqueta = e => `<span class="cc-status cc-status--${estadoClase(e.estado)}">${s(e.estado)}</span>`;
  const fecha = e => `<time${e.fecha ? ` datetime="${s(e.fecha)}"` : ''}>${s(M.fechaTexto(e.fecha))}</time>`;
  const empty = (title, description = '') => `<div class="cc-empty"><span class="cc-empty-mark" aria-hidden="true">—</span><h3>${s(title)}</h3>${description ? `<p>${s(description)}</p>` : ''}</div>`;
  
  function initialize() {
    const root = document.getElementById('cecardCampus');
    if (!root || root.dataset.ready === 'true') return;
    root.dataset.ready = 'true';
    const controller = new AbortController();
    const listen = (target, name, fn, options = {}) => target.addEventListener(name, fn, { ...options, signal: controller.signal });
    const $ = selector => root.querySelector(selector);
    const $$ = selector => [...root.querySelectorAll(selector)];
    
    const state = {
      raw: [],
      regulations: [],
      agreements: [],
      videos: [],
      courses: [],
      events: [],
      teachers: [],
      loading: true,
      pending: false,
      error: '',
      tab: 'eventos',
      today: '',
      yearsCollapsedByDefault: false,
      selectedCourseId: '',
      participantDni: '',
      participantResults: [],
      participantLoading: false,
      participantError: '',
      activeExam: null,
      activeExamSheetIndex: 0,
      activeExamAnswers: {},
      activeExamSubmitting: false,
      activeExamResult: null,
      activeExamError: ''
    };

    const currentDay = () => M.fechaEnLima();
    const badgeCount = (n, label) => `<span class="cc-count">${n} ${s(label)}</span>`;

    function eventActions(e, compact = false) {
      return `<div class="cc-actions"><button type="button" class="cc-button cc-button--primary" data-detail="${e.key}" aria-label="Ver información: ${s(e.titulo)}">${compact ? 'Ver detalle' : 'Ver información'} <span aria-hidden="true">↗</span></button>${e.imagen ? `<button type="button" class="cc-button cc-button--outline" data-image="${e.key}" aria-label="Ampliar afiche: ${s(e.titulo)}">Ampliar</button>` : ''}</div>`;
    }

    function art(e, index = 0) {
      const typography = `<div class="cc-poster cc-tone-${index % 3}" aria-hidden="true"><span class="cc-poster-brand">CECARD<span>FORMACIÓN ACADÉMICA</span></span><div class="cc-poster-title"><small>${s(e.tipo)}</small><strong>${s(e.titulo)}</strong></div><div class="cc-poster-bottom"><span>${s(M.fechaTexto(e.fecha))}</span><span>${s(e.modalidad || 'Comunidad académica')}</span></div></div>`;
      return `<div class="cc-art">${typography}${e.imagen ? `<button class="cc-image-button" type="button" data-image="${e.key}" aria-label="Ampliar afiche: ${s(e.titulo)}"><img src="${s(e.imagen)}" alt="Afiche de ${s(e.titulo)}" loading="lazy" decoding="async" data-poster-image></button>` : ''}</div>`;
    }

    function groupBy(items, getKey) {
      const groups = new Map();
      items.forEach(e => { const key = getKey(e); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(e); });
      return groups;
    }

    function renderMagazine() {
      if (!state.events.length) return '';
      const groups = groupBy(state.events, e => e.anio || 'Por confirmar');
      const sortedYears = [...groups.entries()].sort(([a], [b]) => 
        a === 'Por confirmar' ? 1 : b === 'Por confirmar' ? -1 : b.localeCompare(a)
      );

      return sortedYears.map(([year, items]) => {
        const isOpen = !state.yearsCollapsedByDefault;
        const [featured, ...rest] = items;
        
        const contentHtml = `
          <section class="cc-magazine-lead">
            <div class="cc-magazine-copy">
              <p class="cc-eyebrow">${['Próximamente', 'En curso'].includes(featured.estado) ? 'EN AGENDA' : 'PARA EXPLORAR'}</p>
              <div class="cc-meta">${etiqueta(featured)}${fecha(featured)}</div>
              <h3>${s(featured.titulo)}</h3>
              <p>${s(featured.descripcion || 'Consulta la información de esta actividad académica.')}</p>
              ${eventActions(featured)}
            </div>
            ${art(featured)}
          </section>
          ${rest.length ? `
            <div class="cc-section-heading">
              <h3>Más publicaciones y encuentros</h3>
              ${badgeCount(rest.length, 'para explorar')}
            </div>
            <div class="cc-editorial-list">
              ${rest.map((e, i) => `
                <article class="cc-editorial-item">
                  <span class="cc-editorial-number">${String(i + 2).padStart(2, '0')}</span>
                  <div>
                    <div class="cc-meta">${etiqueta(e)}${fecha(e)}</div>
                    <h3>${s(e.titulo)}</h3>
                    ${eventActions(e, true)}
                  </div>
                  ${art(e, i + 1)}
                </article>
              `).join('')}
            </div>
          ` : ''}
        `;

        return `
          <details class="cc-year-accordion" ${isOpen ? 'open' : ''}>
            <summary class="cc-year-bar">
              <div class="cc-year-bar-info">
                <span class="cc-year-title">Año ${s(year)}</span>
                ${badgeCount(items.length, 'actividades')}
              </div>
              <span class="cc-year-icon" aria-hidden="true">▼</span>
            </summary>
            <div class="cc-year-content">
              ${contentHtml}
            </div>
          </details>
        `;
      }).join('');
    }

    function avatar(d, clickable = false) {
      const tag = clickable ? 'button' : 'div';
      const attributes = clickable ? ` type="button" data-teacher="${d.key}" aria-label="Ver perfil de ${s(d.nombre)}"` : '';
      return `<${tag} class="cc-avatar${clickable ? ' cc-avatar-trigger' : ''}"${attributes}><span aria-hidden="true">${s(d.iniciales)}</span>${d.foto ? `<img src="${s(d.foto)}" alt="${s(d.nombre)}" loading="lazy" decoding="async" data-avatar-image>` : ''}</${tag}>`;
    }

    const teacherName = d => `<button type="button" class="cc-name-trigger" data-teacher="${d.key}" aria-label="Ver perfil de ${s(d.nombre)}">${s(d.nombre)}</button>`;
    const chips = d => `<div class="cc-chips">${d.especialidades.map(a => `<span>${s(a)}</span>`).join('')}</div>`;
    // desactivado temporalmente
    // const teacherButton = d => `<button type="button" class="cc-button cc-button--outline" data-teacher="${d.key}" aria-label="Ver perfil de ${s(d.nombre)}">Conocer perfil <span aria-hidden="true">↗</span></button>`;
    const teacherButton = () => '';
    const teacherCard = d => `<article class="cc-teacher-card">${avatar(d, true)}<div class="cc-teacher-content"><p class="cc-eyebrow">${s(d.cargo || 'DOCENTE')}</p><h3>${teacherName(d)}</h3>${chips(d)}${d.bio ? `<p class="cc-teacher-bio">${s(d.bio)}</p>` : ''}${teacherButton(d)}</div></article>`;

    function renderTeachers() {
      // Ordenar por campo `orden` (ascendente); sin orden van al final por nombre
      const teachers = [...state.teachers].sort((a, b) => {
        const oa = a.orden ?? Infinity;
        const ob = b.orden ?? Infinity;
        if (oa !== ob) return oa - ob;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
      // Sincronizar el array ordenado para que los detalles/diálogos funcionen
      state.teachers = teachers;
      const countEl = $('[data-teacher-count]');
      if (countEl) countEl.textContent = teachers.length;
      if (!teachers.length) {
        const docEl = $('[data-docentes]');
        if (docEl) docEl.innerHTML = empty('Próximamente, nuestro equipo docente', 'Los perfiles académicos estarán disponibles en esta sección.');
        return;
      }
      const intro = `<div class="cc-section-heading cc-teacher-heading cc-teacher-heading--centered"><div><p class="cc-eyebrow">COMUNIDAD ACADÉMICA</p><h3>Conoce a quienes comparten su experiencia.</h3></div>${badgeCount(teachers.length, 'docentes')}</div>`;
      const html = `<div class="cc-teacher-scroll-area"><div class="cc-teacher-grid-3col">${teachers.map(teacherCard).join('')}</div></div>`;
      const docEl = $('[data-docentes]');
      if (docEl) docEl.innerHTML = intro + html;
    }

    function renderRegulations() {
      const items = state.regulations;
      const countEl = $('[data-regulation-count]');
      if (countEl) countEl.textContent = items.length;
      const container = $('[data-reglamentos]');
      if (!container) return;
      if (state.error) { 
        container.innerHTML = `<div class="cc-empty" role="alert"><p>${s(state.error)}</p><button type="button" class="cc-button cc-button--primary" data-retry>Intentar nuevamente</button></div>`; 
        return; 
      }
      container.innerHTML = items.length ? [...groupBy(items, e => e.anio)].sort(([a],[b]) => b.localeCompare(a)).map(([year, docs]) => `<section class="cc-year"><div class="cc-year-heading"><h3>Reglamentos / ${s(year)}</h3>${badgeCount(docs.length, 'documentos')}</div><div class="cc-regulations">${docs.map(d => `<article class="cc-regulation"><div><span class="cc-eyebrow">DOCUMENTO PDF</span><h3>${s(d.titulo)}</h3><p>${s(d.descripcion)}</p></div>${d.pdf ? `<a class="cc-button cc-button--primary" href="${s(d.pdf)}" target="_blank" rel="noopener noreferrer" aria-label="Ver PDF: ${s(d.titulo)}">Ver PDF ↗</a>` : '<span>PDF no disponible</span>'}</article>`).join('')}</div></section>`).join('') : empty('No hay reglamentos publicados', 'Los documentos estarán disponibles en esta sección.');
    }

    function renderAgreements() {
      const agreements = [...state.agreements].sort((a, b) => {
        const oa = a.orden ?? Infinity;
        const ob = b.orden ?? Infinity;
        if (oa !== ob) return oa - ob;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
      state.agreements = agreements;
      const countEl = $('[data-agreement-count]');
      if (countEl) countEl.textContent = agreements.length;
      const container = $('[data-convenios]');
      if (!container) return;
      if (state.error) {
        container.innerHTML = `<div class="cc-empty" role="alert"><p>${s(state.error)}</p><button type="button" class="cc-button cc-button--primary" data-retry>Intentar nuevamente</button></div>`;
        return;
      }
      if (!agreements.length) {
        container.innerHTML = empty('No hay convenios publicados', 'Los convenios institucionales estarán disponibles en esta sección.');
        return;
      }
      container.innerHTML = `
        <section class="cc-year">
          <div class="cc-year-heading">
            <h3>Convenios institucionales</h3>
            ${badgeCount(agreements.length, agreements.length === 1 ? 'convenio' : 'convenios')}
          </div>
          <div class="cc-agreements">
            ${agreements.map(c => `
              <article class="cc-agreement">
                <div class="cc-agreement-media">
                  ${c.imagen
                    ? `<button type="button" class="cc-agreement-img-btn" data-agreement-image="${c.key}" aria-label="Ampliar imagen: ${s(c.nombre)}"><img src="${s(c.imagen)}" alt="${s(c.nombre)}" loading="lazy" decoding="async" data-agreement-img></button>`
                    : `<div class="cc-agreement-placeholder" aria-hidden="true"><span>CECARD</span></div>`}
                </div>
                <div class="cc-agreement-body">
                  <span class="cc-eyebrow">CONVENIO INSTITUCIONAL</span>
                  <h3>${s(c.nombre)}</h3>
                  ${c.descripcion ? `<p>${s(c.descripcion)}</p>` : ''}
                </div>
                ${c.imagen ? `<button type="button" class="cc-button cc-button--primary cc-agreement-action" data-agreement-image="${c.key}" aria-label="Ver imagen: ${s(c.nombre)}">Ver imagen ↗</button>` : ''}
              </article>
            `).join('')}
          </div>
        </section>
      `;
    }

    function renderVideos() {
      const videos = [...state.videos].sort((a, b) => {
        const oa = a.orden ?? Infinity;
        const ob = b.orden ?? Infinity;
        if (oa !== ob) return oa - ob;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
      state.videos = videos;
      const countEl = $('[data-video-count]');
      if (countEl) countEl.textContent = videos.length;
      const container = $('[data-videos]');
      if (!container) return;
      if (state.error) {
        container.innerHTML = `<div class="cc-empty" role="alert"><p>${s(state.error)}</p><button type="button" class="cc-button cc-button--primary" data-retry>Intentar nuevamente</button></div>`;
        return;
      }
      if (!videos.length) {
        container.innerHTML = empty('No hay videos publicados', 'El material audiovisual estará disponible en esta sección.');
        return;
      }
      container.innerHTML = `
        <section class="cc-year">
          <div class="cc-year-heading">
            <h3>Videos y sesiones académicas</h3>
            ${badgeCount(videos.length, videos.length === 1 ? 'video' : 'videos')}
          </div>
          <div class="cc-videos">
            ${videos.map(v => `
              <article class="cc-video">
                <a class="cc-video-media" href="${s(v.link)}" target="_blank" rel="noopener noreferrer" aria-label="Reproducir video: ${s(v.nombre)}">
                  ${v.miniatura
                    ? `<img src="${s(v.miniatura)}" alt="Miniatura de ${s(v.nombre)}" loading="lazy" decoding="async" data-video-img>`
                    : `<img data-og-video-link="${s(v.link)}" data-video-key="${s(v.key)}" alt="Miniatura de ${s(v.nombre)}" loading="lazy" decoding="async" data-video-img hidden><div class="cc-video-placeholder" data-video-fallback="${s(v.key)}" aria-hidden="true"><span>CECARD</span></div>`}
                  <span class="cc-video-play" aria-hidden="true">▶</span>
                </a>
                <div class="cc-video-body">
                  <span class="cc-eyebrow">CONTENIDO AUDIOVISUAL</span>
                  <h3><a href="${s(v.link)}" target="_blank" rel="noopener noreferrer">${s(v.nombre)}</a></h3>
                  ${v.descripcion ? `<p>${s(v.descripcion)}</p>` : ''}
                </div>
                <a class="cc-button cc-button--primary cc-video-action" href="${s(v.link)}" target="_blank" rel="noopener noreferrer" aria-label="Ver video: ${s(v.nombre)}">Ver video ↗</a>
              </article>
            `).join('')}
          </div>
        </section>
      `;
      $$('img[data-og-video-link]').forEach(async img => {
        const link = img.getAttribute('data-og-video-link');
        const key = img.getAttribute('data-video-key');
        if (!link || !M.resolverOgImage) return;
        const resolved = await M.resolverOgImage(link);
        if (!resolved || controller.signal.aborted) return;
        const found = state.videos.find(x => x.key === key);
        if (found) found.miniatura = resolved;
        if (img.isConnected) {
          img.src = resolved;
          img.hidden = false;
          const fb = $(`[data-video-fallback="${key}"]`);
          if (fb) fb.hidden = true;
        }
      });
    }

    function renderEvents() {
      const container = $('[data-eventos]');
      if (!container) return;
      const countEl = $('[data-event-count]');
      if (countEl) countEl.textContent = state.events.length;
      if (state.loading) {
        container.innerHTML = '<div class="cc-loading">Cargando publicaciones y eventos…</div>';
        return;
      }
      if (state.error) {
        container.innerHTML = `<div class="cc-empty">${s(state.error)}</div>`;
        return;
      }
      if (!state.events.length) {
        container.innerHTML = empty('Pronto tendremos nuevos encuentros');
        return;
      }
      container.innerHTML = renderMagazine();
    }

    function renderCourses() {
      const courses = state.courses;
      const countEl = $('[data-course-count]');
      if (countEl) countEl.textContent = courses.length;
      const container = $('[data-cursos]');
      if (!container) return;

      if (state.loading) {
        container.innerHTML = '<div class="cc-loading">Cargando catálogo de cursos…</div>';
        return;
      }

      if (!courses.length) {
        container.innerHTML = empty('No hay cursos publicados en este momento', 'Próximamente se habilitarán nuevos programas de capacitación y asesoría legal.');
        return;
      }

      const catalogCards = courses.map(c => {
        const fechasCurso = (c.fechaInicio || c.fechaFin)
          ? `${c.fechaInicio ? `Inicio: ${M.fechaTexto(c.fechaInicio)}` : ''}${c.fechaInicio && c.fechaFin ? ' · ' : ''}${c.fechaFin ? `Fin: ${M.fechaTexto(c.fechaFin)}` : ''}`
          : 'Acceso abierto';

        return `
          <article class="cc-catalog-course-card">
            <div class="cc-catalog-course-top">
              <div class="cc-meta">
                <span class="cc-status cc-status--live">Curso disponible</span>
                <span>${s(fechasCurso)}</span>
              </div>
              <h3>${s(c.nombre)}</h3>
              ${c.descripcion ? `<p class="cc-catalog-course-desc">${s(c.descripcion)}</p>` : ''}
            </div>

            ${c.docente ? `
              <div class="cc-catalog-course-teacher">
                <div class="cc-avatar">${c.docente.foto ? `<img src="${s(c.docente.foto)}" alt="${s(c.docente.nombre)}" loading="lazy" data-avatar-image>` : ''}<span>${s(c.docente.iniciales || 'DC')}</span></div>
                <div>
                  <span class="cc-eyebrow">${s(c.docente.cargo || 'DOCENTE')}</span>
                  <strong>${s(c.docente.nombre)}</strong>
                </div>
              </div>
            ` : ''}

            <div class="cc-catalog-course-foot">
              <div class="cc-course-counters">
                <span><strong>${c.recursos.length}</strong> ${c.recursos.length === 1 ? 'recurso' : 'recursos'}</span>
                <span><strong>${c.evaluaciones.length}</strong> ${c.evaluaciones.length === 1 ? 'evaluación' : 'evaluaciones'}</span>
              </div>
              <a class="cc-button cc-button--primary" href="/curso.html?id=${encodeURIComponent(c.idCurso)}">
                Ingresar al curso <span aria-hidden="true">→</span>
              </a>
            </div>
          </article>
        `;
      }).join('');

      container.innerHTML = `
        <section class="cc-year">
          <div class="cc-year-heading">
            <h3>Catálogo de cursos y programas</h3>
            ${badgeCount(courses.length, courses.length === 1 ? 'curso disponible' : 'cursos disponibles')}
          </div>
          <div class="cc-catalog-courses-grid">
            ${catalogCards}
          </div>
        </section>
      `;
    }

    function render() {
      const todayEl = $('[data-today]');
      if (todayEl) todayEl.textContent = M.fechaTexto(state.today);
      renderEvents(); 
      renderTeachers(); 
      renderRegulations();
      renderAgreements();
      renderVideos();
      renderCourses();
    }
    
    function refreshDates(force = false) {
      const today = currentDay();
      if (!force && state.today === today) return;
      state.today = today;
      const converted = M.ordenarEventos(state.raw.map((row, i) => {
        const event = M.convertirEvento(row, today, i);
        return event ? { ...event, key: `e${i}` } : null;
      }).filter(Boolean));
      state.events = converted.filter(e => !e.esReglamento);
      // Las regulaciones son estáticas, no se sobrescriben con 'raw'
      render();
    }

    async function load() {
      if (state.pending) return;
      state.pending = true; state.loading = true; state.error = ''; renderEvents();
      try {
        const [rows, docentesRaw, reglamentosRaw, conveniosRaw, videosRaw, cursosRaw] = await Promise.all([
          cargarCapacitacionesPublicasBackend(),
          cargarDocentesPublicosBackend(),
          cargarReglamentosPublicosBackend(),
          cargarConveniosPublicosBackend(),
          cargarVideosPublicosBackend(),
          cargarCursosPublicosBackend()
        ]);
        if (controller.signal.aborted) return;
        state.raw = rows;
        // Cargar docentes desde el backend
        state.teachers = docentesRaw.map(M.convertirDocente).filter(Boolean).map((d, i) => ({ ...d, key: `d${i}` }));
        // Cargar reglamentos desde el backend (mapear al formato esperado por renderRegulations)
        state.regulations = reglamentosRaw
          .filter(r => M.esPublicado(r.publicado ?? r.Publicado ?? 'SI'))
          .map(r => ({
            anio: String(r.anio ?? r.Anio ?? new Date().getFullYear()),
            titulo: String(r.nombre ?? r.Nombre ?? ''),
            descripcion: String(r.descripcion ?? r.Descripcion ?? ''),
            pdf: String(r.pdfUrl ?? r.PdfUrl ?? r.pdf ?? r.img ?? r.Img ?? '')
          }))
          .filter(r => r.titulo);
        // Cargar convenios desde el backend
        state.agreements = conveniosRaw
          .map(M.convertirConvenio)
          .filter(Boolean)
          .map((c, i) => ({ ...c, key: `c${i}` }));
        // Cargar videos desde el backend
        state.videos = videosRaw
          .map(M.convertirVideo)
          .filter(Boolean)
          .map((v, i) => ({ ...v, key: `v${i}` }));
        // Cargar cursos desde el backend
        state.courses = cursosRaw
          .map(M.convertirCurso)
          .filter(Boolean);
      } catch (error) {
        if (controller.signal.aborted) return;
        state.raw = [];
        state.error = error instanceof Error ? error.message : 'Vuelve a intentarlo en unos momentos.';
      } finally {
        if (!controller.signal.aborted) { state.pending = false; state.loading = false; refreshDates(true); }
      }
    }

    function changeTab(tab, focus = false) {
      state.tab = tab;
      $$('[data-tab]').forEach(b => { const active = b.dataset.tab === tab; b.setAttribute('aria-selected', String(active)); b.tabIndex = active ? 0 : -1; if (active && focus) b.focus(); });
      $$('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== tab; });
    }

    const dialog = $('[data-dialog]');
    let lastFocus = null;
    let oldOverflow = document.body.style.overflow;
    function closeDialog() { if (dialog?.open) { dialog.close(); document.body.style.overflow = oldOverflow; } }
    function openDialog(html, imageMode = false) {
      if (!dialog) return;
      if (!dialog.open) { lastFocus = document.activeElement; oldOverflow = document.body.style.overflow; }
      const contentEl = $('[data-dialog-content]');
      if (contentEl) contentEl.innerHTML = html;
      dialog.classList.toggle('cc-dialog--image', imageMode);
      if (!dialog.open) dialog.showModal();
      document.body.style.overflow = 'hidden';
      const closeBtn = $('[data-close-dialog]');
      if (closeBtn) closeBtn.focus();
    }

    function eventDetail(e) {
      const teachers = state.teachers.filter(d => M.docenteParticipa(d, e));
      const active = ['Próximamente', 'En curso'].includes(e.estado);
      const links = `${active && e.registro ? `<a class="cc-button cc-button--primary" href="${s(e.registro)}" target="_blank" rel="noopener noreferrer">Inscribirme ↗</a>` : ''}${e.pdf ? `<a class="cc-button cc-button--outline" href="${s(e.pdf)}" target="_blank" rel="noopener noreferrer">Ver documento ↗</a>` : ''}`;
      return `<div class="cc-detail-meta">${etiqueta(e)}<span>${s(e.tipo)}</span></div><h2 id="ccDialogTitle">${s(e.titulo)}</h2><p class="cc-detail-date">${s(M.fechaTexto(e.fecha, true))}${e.fechaFin && e.fechaFin > e.fecha ? ` · Hasta el ${s(M.fechaTexto(e.fechaFin, true))}` : ''}${e.modalidad ? ` · ${s(e.modalidad)}` : ''}</p><p class="cc-detail-description">${s(e.descripcion || 'La descripción de esta actividad aún no está disponible.')}</p>${e.estado === 'Finalizado' ? '<p class="cc-history-note">Este evento ya finalizó. Su información permanece disponible en el historial.</p>' : ''}${teachers.length ? `<h3>Docentes participantes</h3><div class="cc-related">${teachers.map(d => `<button type="button" data-teacher="${d.key}">${avatar(d)}<span>${s(d.nombre)}</span><span aria-hidden="true">↗</span></button>`).join('')}</div>` : ''}<div class="cc-actions">${links}${e.imagen ? `<button type="button" class="cc-button cc-button--outline" data-image="${e.key}">Ampliar afiche</button>` : ''}</div>`;
    }

    function teacherDetail(d) {
      const events = state.events.filter(e => M.docenteParticipa(d, e));
      const used = new Set();
      const activityCards = d.actividades.map(activity => {
        const related = events.find(e => M.actividadCoincide(activity, e));
        if (related) used.add(related.key);
        const status = related ? related.estado : M.calcularEstado(activity.fecha, '', state.today);
        const title = related ? related.titulo : activity.titulo;
        return `<article class="cc-profile-activity"><div class="cc-meta">${etiqueta({ estado: status })}<time${activity.fecha ? ` datetime="${s(activity.fecha)}"` : ''}>${s(M.fechaTexto(activity.fecha))}</time></div><h4>${s(title)}</h4><dl>${activity.rol ? `<div><dt>Participación</dt><dd>${s(activity.rol)}</dd></div>` : ''}${activity.modalidad ? `<div><dt>Modalidad</dt><dd>${s(activity.modalidad)}</dd></div>` : ''}${activity.horario ? `<div><dt>Horario anunciado</dt><dd>${s(activity.horario)}</dd></div>` : ''}</dl>${related ? `<button type="button" class="cc-button cc-button--outline" data-detail="${related.key}">Ver información del evento <span aria-hidden="true">↗</span></button>` : ''}</article>`;
      });
      events.filter(e => !used.has(e.key)).forEach(e => {
        activityCards.push(`<article class="cc-profile-activity"><div class="cc-meta">${etiqueta(e)}${fecha(e)}</div><h4>${s(e.titulo)}</h4><button type="button" class="cc-button cc-button--outline" data-detail="${e.key}">Ver información del evento <span aria-hidden="true">↗</span></button></article>`);
      });
      const listSection = (title, items) => items.length ? `<section class="cc-profile-section"><h3>${s(title)}</h3><ul class="cc-profile-list">${items.map(item => `<li>${s(item)}</li>`).join('')}</ul></section>` : '';
      return `<div class="cc-profile-head">${avatar(d)}<div><p class="cc-eyebrow">${s(d.cargo || 'DOCENTE')}</p><h2 id="ccDialogTitle">${s(d.nombre)}</h2></div></div><section class="cc-profile-section"><h3>Presentación</h3><p class="cc-detail-description">${s(d.bio || 'Verificado.')}</p></section>${d.especialidades.length ? `<section class="cc-profile-section"><h3>Temas de participación</h3>${chips(d)}</section>` : ''}${listSection('Formación y profesión', d.formacion)}${listSection('Experiencia profesional', d.experiencia)}${activityCards.length ? `<section class="cc-profile-section"><h3>Actividades académicas <span class="cc-profile-count">${activityCards.length}</span></h3><div class="cc-profile-activities">${activityCards.join('')}</div></section>` : ''}${d.perfilUrl ? `<a class="cc-button cc-button--primary" href="${s(d.perfilUrl)}" target="_blank" rel="noopener noreferrer">Ver perfil académico ↗</a>` : ''}`;
    }

    listen(root, 'click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-tab')) changeTab(button.dataset.tab);
      else if (button.hasAttribute('data-retry')) load();
      else if (button.hasAttribute('data-close-dialog')) closeDialog();
      else if (button.hasAttribute('data-detail')) {
        const e = state.events.find(e => e.key === button.dataset.detail); if (e) openDialog(eventDetail(e));
      } else if (button.hasAttribute('data-image')) {
        const e = state.events.find(e => e.key === button.dataset.image);
        if (e?.imagen) openDialog(`<h2 id="ccDialogTitle" class="cc-image-title">${s(e.titulo)}</h2><img class="cc-full-image" src="${s(e.imagen)}" alt="Afiche de ${s(e.titulo)}" data-full-image><p data-image-error hidden>No se pudo cargar el afiche. Puedes volver a intentarlo más tarde.</p>`, true);
      } else if (button.hasAttribute('data-agreement-image')) {
        const c = state.agreements.find(c => c.key === button.dataset.agreementImage);
        if (c?.imagen) openDialog(`<h2 id="ccDialogTitle" class="cc-image-title">${s(c.nombre)}</h2>${c.descripcion ? `<p class="cc-detail-description">${s(c.descripcion)}</p>` : ''}<img class="cc-full-image" src="${s(c.imagen)}" alt="Convenio: ${s(c.nombre)}" data-full-image><p data-image-error hidden>No se pudo cargar la imagen del convenio. Puedes volver a intentarlo más tarde.</p>`, true);
      } else if (button.hasAttribute('data-teacher')) {
        const d = state.teachers.find(d => d.key === button.dataset.teacher); if (d) openDialog(teacherDetail(d));
      }
    });

    listen(root, 'keydown', event => {
      const tab = event.target.closest('[data-tab]');
      if (!tab || !['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const tabs = ['eventos', 'docentes', 'reglamentos', 'convenios', 'videos', 'cursos'];
      const index = tabs.indexOf(state.tab);
      changeTab(tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length], true);
    });

    listen(root, 'error', event => {
      const image = event.target;
      if (image.hasAttribute?.('data-poster-image')) { image.parentElement.hidden = true; }
      if (image.hasAttribute?.('data-avatar-image')) image.hidden = true;
      if (image.hasAttribute?.('data-agreement-img')) image.hidden = true;
      if (image.hasAttribute?.('data-video-img')) image.hidden = true;
      if (image.hasAttribute?.('data-full-image')) { image.hidden = true; const err = $('[data-image-error]'); if (err) err.hidden = false; }
    }, { capture: true });

    if (dialog) {
      listen(dialog, 'close', () => {
        document.body.style.overflow = oldOverflow;
        const contentEl = $('[data-dialog-content]');
        if (contentEl) contentEl.innerHTML = '';
        if (lastFocus?.isConnected) lastFocus.focus();
        else $(`[data-tab="${state.tab}"]`)?.focus();
      });

      listen(dialog, 'click', event => {
        const rect = dialog.getBoundingClientRect();
        if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) closeDialog();
      });
    }

    listen(global, 'focus', () => refreshDates());
    listen(document, 'visibilitychange', () => { if (!document.hidden) refreshDates(); });
    const clock = setInterval(() => refreshDates(), 30000);
    
    listen(document, 'astro:before-swap', () => {
      closeDialog();
      clearInterval(clock); controller.abort(); root.dataset.ready = 'false';
    }, { once: true });
    
    const initialTab = new URLSearchParams(global.location?.search || '').get('tab');
    const validTabs = ['eventos', 'docentes', 'reglamentos', 'convenios', 'videos', 'cursos'];
    refreshDates(true);
    changeTab(validTabs.includes(initialTab) ? initialTab : 'eventos');
    load();
  }

  if (global.__cecardCampusLifecycle) document.removeEventListener('astro:page-load', global.__cecardCampusLifecycle);
  global.__cecardCampusLifecycle = initialize;
  document.addEventListener('astro:page-load', initialize);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})(window);