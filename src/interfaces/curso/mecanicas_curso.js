(function () {
  'use strict';

  const root = document.getElementById('aulaCecard');
  const app = root?.querySelector('[data-aula-app]');
  if (!root || !app) return;

  const params = new URLSearchParams(window.location.search);
  const idCursoUrl = (params.get('id') || '').trim();

  const state = {
    loadingCourse: true,
    errorCourse: '',
    course: null,
    dni: '',
    verifyingDni: false,
    dniError: '',
    results: [],
    // Estado cuando el participante está rindiendo una evaluación a pantalla completa
    activeExam: null,
    examSheetIdx: 0,
    examAnswers: {},
    examSubmitting: false,
    examError: '',
    examResult: null
  };

  function renderIdentificacionDni(c) {
    const doc = c.docente;
    const vigencia = (c.fechaInicio || c.fechaFin)
      ? `${c.fechaInicio ? `Inicio: ${fechaLegibleAula(c.fechaInicio)}` : ''}${c.fechaInicio && c.fechaFin ? ' · ' : ''}${c.fechaFin ? `Cierre: ${fechaLegibleAula(c.fechaFin)}` : ''}`
      : 'Curso disponible';

    return `
      <div class="aula-topbar">
        <a href="/servicios/capacitaciones.html?tab=cursos" class="aula-back-link">
          <i class="fas fa-arrow-left"></i> Volver al catálogo de cursos
        </a>
        <span class="aula-badge-inst">CURSO DE CAPACITACIÓN · CECARD</span>
      </div>

      <div class="aula-gate-layout">
        <article class="aula-course-summary">
          <span class="aula-eyebrow">${safeAula(vigencia)}</span>
          <h1>${safeAula(c.nombre)}</h1>
          ${c.descripcion ? `<p class="aula-course-desc">${safeAula(c.descripcion)}</p>` : ''}

          <div class="aula-summary-counts">
            <div>
              <strong>${(c.recursos || []).length}</strong>
              <span>Recursos educativos</span>
            </div>
            <div>
              <strong>${(c.evaluaciones || []).length}</strong>
              <span>Evaluaciones</span>
            </div>
          </div>

          ${doc && doc.nombre ? `
            <div class="aula-teacher-box">
              <div class="aula-teacher-avatar">
                ${doc.fotoUrl ? `<img src="${safeAula(urlImagenDriveAula(doc.fotoUrl))}" alt="${safeAula(doc.nombre)}">` : `<span>${safeAula(doc.nombre.slice(0, 2).toUpperCase())}</span>`}
              </div>
              <div class="aula-teacher-info">
                <span class="aula-eyebrow">${safeAula(doc.cargo || 'Docente del curso')}</span>
                <h3>${safeAula(doc.nombre)}</h3>
                ${doc.bio ? `<p>${safeAula(doc.bio)}</p>` : ''}
              </div>
            </div>
          ` : ''}
        </article>

        <aside class="aula-dni-card">
          <div class="aula-dni-icon"><i class="fas fa-id-card"></i></div>
          <h2>Ingreso al curso</h2>
          <p>Ingresa tu número de DNI para acceder a los materiales de estudio, rendir las evaluaciones y consultar tus notas.</p>

          <form id="formIngresoDni" class="aula-dni-form" novalidate>
            <label for="inputDniAula">Documento Nacional de Identidad (DNI)</label>
            <input
              id="inputDniAula"
              type="text"
              inputmode="numeric"
              maxlength="12"
              placeholder="Ej. 45678912"
              required
              autofocus
            >
            ${state.dniError ? `<div class="aula-alert-error">${safeAula(state.dniError)}</div>` : ''}
            <button type="submit" class="aula-btn aula-btn-primary aula-btn-full" ${state.verifyingDni ? 'disabled' : ''}>
              ${state.verifyingDni ? 'Ingresando...' : 'Ingresar al curso →'}
            </button>
          </form>
        </aside>
      </div>
    `;
  }

  function renderContenidoCurso(c) {
    const doc = c.docente;
    const recursos = Array.isArray(c.recursos) ? c.recursos : [];
    const evaluaciones = Array.isArray(c.evaluaciones) ? c.evaluaciones : [];
    const notasCurso = state.results.filter(r => r.idCurso === c.idCurso);

    return `
      <div class="aula-topbar">
        <a href="/servicios/capacitaciones.html?tab=cursos" class="aula-back-link">
          <i class="fas fa-arrow-left"></i> Volver al catálogo de cursos
        </a>
        <div class="aula-user-pill">
          <span><i class="fas fa-user-check"></i> DNI: <strong>${safeAula(state.dni)}</strong></span>
          <button type="button" class="aula-link-btn" data-cambiar-dni>Cambiar DNI</button>
        </div>
      </div>

      <header class="aula-header-card">
        <div>
          <span class="aula-eyebrow">CURSO HABILITADO</span>
          <h1>${safeAula(c.nombre)}</h1>
          ${c.descripcion ? `<p>${safeAula(c.descripcion)}</p>` : ''}
        </div>
        ${doc && doc.nombre ? `
          <div class="aula-header-teacher">
            <div class="aula-teacher-avatar">
              ${doc.fotoUrl ? `<img src="${safeAula(urlImagenDriveAula(doc.fotoUrl))}" alt="${safeAula(doc.nombre)}">` : `<span>${safeAula(doc.nombre.slice(0, 2).toUpperCase())}</span>`}
            </div>
            <div>
              <span class="aula-eyebrow">${safeAula(doc.cargo || 'Docente')}</span>
              <strong>${safeAula(doc.nombre)}</strong>
            </div>
          </div>
        ` : ''}
      </header>

      ${state.dniError ? `<div class="aula-alert-error">${safeAula(state.dniError)}</div>` : ''}

      <div class="aula-main-grid">
        <!-- COLUMNA IZQUIERDA: RECURSOS EDUCATIVOS -->
        <section class="aula-panel">
          <div class="aula-panel-head">
            <h2><i class="fas fa-folder-open"></i> Materiales y recursos</h2>
            <span class="aula-count">${recursos.length}</span>
          </div>

          ${!recursos.length ? `<p class="aula-empty-text">No hay recursos publicados en este curso todavía.</p>` : `
            <div class="aula-resources-list">
              ${recursos.map(rec => {
                const esVideo = String(rec.tipo || '').toLowerCase() === 'video';
                const thumb = esVideo ? miniaturaVideoAula(rec.url, rec.miniatura || rec.ogImage) : '';
                return `
                  <article class="aula-resource-item">
                    ${esVideo ? `
                      <a href="${safeAula(rec.url)}" target="_blank" rel="noopener noreferrer" class="aula-video-thumb">
                        ${thumb ? `<img src="${safeAula(thumb)}" alt="${safeAula(rec.nombre)}">` : `<div class="aula-video-fallback"><i class="fas fa-play"></i></div>`}
                        <span class="aula-video-play"><i class="fas fa-play"></i></span>
                      </a>
                    ` : `
                      <div class="aula-resource-icon">
                        <i class="fas ${String(rec.tipo).toLowerCase().includes('documento') ? 'fa-file-pdf' : 'fa-link'}"></i>
                      </div>
                    `}
                    <div class="aula-resource-body">
                      <span class="aula-eyebrow">${safeAula(rec.tipo || 'Recurso')}</span>
                      <h3>${safeAula(rec.nombre)}</h3>
                      ${rec.descripcion ? `<p>${safeAula(rec.descripcion)}</p>` : ''}
                    </div>
                    <a href="${safeAula(rec.url)}" target="_blank" rel="noopener noreferrer" class="aula-btn aula-btn-outline">
                      ${esVideo ? 'Ver video ↗' : 'Abrir ↗'}
                    </a>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>

        <!-- COLUMNA DERECHA: EVALUACIONES Y NOTAS -->
        <section class="aula-panel">
          <div class="aula-panel-head">
            <h2><i class="fas fa-file-signature"></i> Evaluaciones y calificaciones</h2>
            <span class="aula-count">${evaluaciones.length}</span>
          </div>

          ${!evaluaciones.length ? `<p class="aula-empty-text">No hay evaluaciones disponibles en este curso.</p>` : `
            <div class="aula-evals-list">
              ${evaluaciones.map(ev => {
                const reg = notasCurso.find(r => r.idEvaluacion === ev.idEvaluacion);
                const tipo = String(ev.tipo || 'test').toLowerCase();
                const intentosDesc = tipo === 'examen'
                  ? '1 único intento'
                  : tipo === 'test'
                    ? 'Intentos ilimitados (se conserva tu mejor nota)'
                    : `Máximo ${ev.intentosMaximos || 3} intentos`;

                const bloqueado = (reg && !reg.puedeIntentar) || ev.disponible === false;

                return `
                  <article class="aula-eval-card">
                    <div class="aula-eval-top">
                      <div>
                        <span class="aula-eval-tag aula-eval-tag--${safeAula(tipo)}">${safeAula(ev.tipoEtiqueta || 'Evaluación')}</span>
                        <h3>${safeAula(ev.nombre)}</h3>
                        ${ev.descripcion ? `<p>${safeAula(ev.descripcion)}</p>` : ''}
                        <small class="aula-eval-meta">${ev.totalPreguntas || 0} preguntas · ${safeAula(intentosDesc)}</small>
                      </div>

                      ${reg ? `
                        <div class="aula-grade-box">
                          <span>Mejor nota</span>
                          <strong>${reg.mejorNota}<small>/100</small></strong>
                          <small>${reg.cantidadIntentos} ${reg.cantidadIntentos === 1 ? 'intento' : 'intentos'}</small>
                        </div>
                      ` : `
                        <div class="aula-grade-box aula-grade-box--pending">
                          <span>Estado</span>
                          <strong>Sin rendir</strong>
                        </div>
                      `}
                    </div>

                    <div class="aula-eval-foot">
                      ${!bloqueado ? `
                        <button type="button" class="aula-btn aula-btn-primary" data-iniciar-eval="${safeAula(ev.idEvaluacion)}">
                          ${reg ? 'Realizar nuevo intento →' : 'Comenzar evaluación →'}
                        </button>
                      ` : `
                        <span class="aula-eval-closed">
                          ${ev.disponible === false ? safeAula(ev.motivoDisponibilidad || 'No disponible') : 'Intentos completados'}
                        </span>
                      `}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>
      </div>
    `;
  }

  function renderEvaluacionPantallaCompleta() {
    const ex = state.activeExam;
    if (!ex) return '';
    const est = ex.evaluacion || { hojas: [] };
    const hojas = Array.isArray(est.hojas) ? est.hojas : [];
    const idxHoja = Math.max(0, Math.min(state.examSheetIdx, hojas.length - 1));
    const hoja = hojas[idxHoja] || { titulo: 'Hoja 1', preguntas: [] };

    if (state.examResult) {
      const r = state.examResult;
      return `
        <div class="aula-exam-screen aula-no-select">
          <div class="aula-exam-result-card">
            <span class="aula-eyebrow">${safeAula(ex.tipoEtiqueta)} FINALIZADO</span>
            <h1>${safeAula(ex.nombre)}</h1>

            <div class="aula-result-score-big">
              <span>Calificación obtenida en este intento</span>
              <strong>${r.notaObtenida}<small>/100</small></strong>
            </div>

            <div class="aula-result-grid">
              <div>
                <span>DNI del participante</span>
                <strong>${safeAula(r.dni)}</strong>
              </div>
              <div>
                <span>Mejor nota registrada</span>
                <strong>${r.mejorNota} / 100</strong>
              </div>
              <div>
                <span>Intentos realizados</span>
                <strong>${r.cantidadIntentos}${r.intentosMaximos > 0 ? ` de ${r.intentosMaximos}` : ''}</strong>
              </div>
            </div>

            <button type="button" class="aula-btn aula-btn-primary" data-cerrar-examen>
              Volver al aula del curso
            </button>
          </div>
        </div>
      `;
    }

    const totalPreguntas = Number(est.totalPreguntas) || 0;
    const respondidas = Object.values(state.examAnswers).filter(a => Array.isArray(a) && a.length > 0).length;
    const esRaizTest = String(est.etiquetaRaiz || '').toLowerCase() === 'test';
    const claseCopia = esRaizTest ? 'aula-allow-select' : 'aula-no-select';
    const atributosCopia = esRaizTest
      ? ''
      : 'oncopy="return false" oncut="return false" oncontextmenu="return false"';

    return `
      <div class="aula-exam-screen ${claseCopia}" ${atributosCopia}>
        <header class="aula-exam-header">
          <div>
            <span class="aula-eyebrow">${safeAula(ex.nombreCurso || state.course?.nombre || 'CURSO CECARD')} · ${safeAula(ex.tipoEtiqueta)}</span>
            <h1>${safeAula(ex.nombre)}</h1>
          </div>
          <div class="aula-exam-header-right">
            <div class="aula-exam-progress">
              <span>Progreso: <strong>${respondidas} / ${totalPreguntas}</strong> respondidas</span>
              <span>DNI: <strong>${safeAula(state.dni)}</strong></span>
            </div>
            <button type="button" class="aula-btn aula-btn-outline" data-cerrar-examen ${state.examSubmitting ? 'disabled' : ''}>
              Salir sin enviar
            </button>
          </div>
        </header>

        ${hojas.length > 1 ? `
          <nav class="aula-exam-sheets" aria-label="Hojas de la evaluación">
            ${hojas.map((h, i) => `
              <button type="button" class="aula-sheet-tab ${i === idxHoja ? 'is-active' : ''}" data-ir-hoja="${i}">
                Hoja ${i + 1}${h.titulo && h.titulo !== `Hoja ${i + 1}` ? `: ${safeAula(h.titulo)}` : ''}
              </button>
            `).join('')}
          </nav>
        ` : ''}

        ${state.examError ? `<div class="aula-alert-error">${safeAula(state.examError)}</div>` : ''}

        <div class="aula-questions-container">
          ${(hoja.preguntas || []).map(p => {
            const esMultiple = p.tipo === 'multiple';
            const sel = Array.isArray(state.examAnswers[p.idPregunta]) ? state.examAnswers[p.idPregunta] : [];
            const indicacion = esMultiple
              ? 'Selección múltiple (puedes marcar varias alternativas)'
              : p.tipo === 'verdaderoFalso'
                ? 'Verdadero o Falso'
                : 'Opción única (marca una sola alternativa)';

            return `
              <article class="aula-question-card">
                <div class="aula-question-head">
                  <span class="aula-question-number">Pregunta ${p.numero}</span>
                  <span class="aula-question-meta">${safeAula(indicacion)} · ${p.puntaje} puntos</span>
                </div>
                <h3 class="aula-question-title">${safeAula(p.encabezado)}</h3>
                <div class="aula-options-grid">
                  ${(p.opciones || []).map(op => {
                    const checked = sel.includes(op.idOpcion);
                    return `
                      <label class="aula-option-item ${checked ? 'is-selected' : ''}">
                        <input
                          type="${esMultiple ? 'checkbox' : 'radio'}"
                          name="aula_q_${safeAula(p.idPregunta)}"
                          data-q-id="${safeAula(p.idPregunta)}"
                          data-op-id="${safeAula(op.idOpcion)}"
                          data-q-type="${safeAula(p.tipo)}"
                          ${checked ? 'checked' : ''}
                        >
                        <span>${safeAula(op.texto)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              </article>
            `;
          }).join('')}
        </div>

        <footer class="aula-exam-footer">
          <div class="aula-sheet-nav-btns">
            ${idxHoja > 0 ? `<button type="button" class="aula-btn aula-btn-outline" data-ir-hoja="${idxHoja - 1}">← Hoja anterior</button>` : ''}
            ${idxHoja < hojas.length - 1 ? `<button type="button" class="aula-btn aula-btn-outline" data-ir-hoja="${idxHoja + 1}">Siguiente hoja →</button>` : ''}
          </div>
          <button type="button" class="aula-btn aula-btn-primary aula-btn-submit" data-enviar-examen ${state.examSubmitting ? 'disabled' : ''}>
            ${state.examSubmitting ? 'Calificando evaluación...' : 'Finalizar y entregar evaluación ✓'}
          </button>
        </footer>
      </div>
    `;
  }

  function render() {
    if (state.loadingCourse) {
      app.innerHTML = `<div class="aula-loading">Cargando aula virtual…</div>`;
      return;
    }

    if (state.errorCourse || !state.course) {
      app.innerHTML = `
        <div class="aula-empty-card">
          <h2>${safeAula(state.errorCourse || 'Curso no encontrado')}</h2>
          <p>Selecciona un curso disponible desde el catálogo de capacitaciones.</p>
          <a href="/servicios/capacitaciones.html?tab=cursos" class="aula-btn aula-btn-primary">Ir al catálogo de cursos</a>
        </div>
      `;
      return;
    }

    document.title = `${state.course.nombre} — Aula Virtual CECARD`;

    if (state.activeExam) {
      app.innerHTML = renderEvaluacionPantallaCompleta();
      return;
    }

    if (!state.dni) {
      app.innerHTML = renderIdentificacionDni(state.course);
      return;
    }

    app.innerHTML = renderContenidoCurso(state.course);
  }

  async function verificarDni(dniInput) {
    const limpio = String(dniInput || '').trim().toUpperCase();
    if (!/^\d{8}$/.test(limpio) && !/^[A-Z0-9]{7,12}$/.test(limpio)) {
      state.dniError = 'Ingresa un número de DNI válido (8 dígitos).';
      render();
      return;
    }
    state.verifyingDni = true;
    state.dniError = '';
    render();
    try {
      const data = await consultarNotasDniCursoBackend(limpio, state.course.idCurso);
      state.dni = data.dni || limpio;
      state.results = Array.isArray(data.resultados) ? data.resultados : [];
      state.verifyingDni = false;
      render();
    } catch (e) {
      state.verifyingDni = false;
      state.dniError = e instanceof Error ? e.message : 'Error al verificar el DNI.';
      render();
    }
  }

  async function abrirEvaluacion(idEvaluacion) {
    state.dniError = '';
    try {
      const dataEval = await iniciarEvaluacionAulaBackend(state.dni, idEvaluacion);
      state.activeExam = dataEval;
      state.examSheetIdx = 0;
      state.examAnswers = {};
      state.examSubmitting = false;
      state.examError = '';
      state.examResult = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      state.dniError = e instanceof Error ? e.message : 'No se pudo iniciar la evaluación.';
      render();
    }
  }

  async function entregarEvaluacion() {
    const ex = state.activeExam;
    if (!ex || state.examSubmitting) return;

    const todas = [];
    (ex.evaluacion?.hojas || []).forEach(h => {
      (h.preguntas || []).forEach(p => todas.push(p));
    });

    const faltantes = todas.filter(p => {
      const r = state.examAnswers[p.idPregunta];
      return !Array.isArray(r) || r.length === 0;
    });

    if (faltantes.length > 0) {
      state.examError = `Falta responder ${faltantes.length} pregunta(s) (por ejemplo, la Pregunta ${faltantes[0].numero}).`;
      render();
      return;
    }

    state.examSubmitting = true;
    state.examError = '';
    render();

    try {
      const res = await enviarIntentoAulaBackend(state.dni, ex.idEvaluacion, state.examAnswers);
      state.examSubmitting = false;
      state.examResult = res;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const dataNotas = await consultarNotasDniCursoBackend(state.dni, state.course.idCurso);
      state.results = Array.isArray(dataNotas.resultados) ? dataNotas.resultados : [];
    } catch (e) {
      state.examSubmitting = false;
      state.examError = e instanceof Error ? e.message : 'No se pudo calificar la evaluación.';
      render();
    }
  }

  root.addEventListener('submit', e => {
    if (e.target.id === 'formIngresoDni') {
      e.preventDefault();
      const inp = document.getElementById('inputDniAula');
      verificarDni(inp ? inp.value : '');
    }
  });

  root.addEventListener('change', e => {
    const input = e.target.closest('input[data-q-id]');
    if (!input || !state.activeExam) return;
    const qId = input.dataset.qId;
    const opId = input.dataset.opId;
    const qType = input.dataset.qType;

    if (qType === 'multiple') {
      const cur = new Set(Array.isArray(state.examAnswers[qId]) ? state.examAnswers[qId] : []);
      if (input.checked) cur.add(opId);
      else cur.delete(opId);
      state.examAnswers[qId] = [...cur];
    } else {
      state.examAnswers[qId] = [opId];
    }
    render();
  });

  root.addEventListener('keydown', e => {
    if (!state.activeExam || state.examResult) return;
    const est = state.activeExam.evaluacion || {};
    const esRaizTest = String(est.etiquetaRaiz || '').toLowerCase() === 'test';
    if (!esRaizTest && (e.ctrlKey || e.metaKey) && ['c', 'x', 'a'].includes(String(e.key || '').toLowerCase())) {
      e.preventDefault();
    }
  });

  root.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.hasAttribute('data-cambiar-dni')) {
      state.dni = '';
      state.results = [];
      state.dniError = '';
      render();
    } else if (btn.hasAttribute('data-iniciar-eval')) {
      abrirEvaluacion(btn.dataset.iniciarEval);
    } else if (btn.hasAttribute('data-ir-hoja')) {
      state.examSheetIdx = Number(btn.dataset.irHoja) || 0;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (btn.hasAttribute('data-enviar-examen')) {
      entregarEvaluacion();
    } else if (btn.hasAttribute('data-cerrar-examen')) {
      state.activeExam = null;
      state.examResult = null;
      state.examError = '';
      render();
    }
  });

  async function init() {
    if (!idCursoUrl) {
      state.loadingCourse = false;
      state.errorCourse = 'No se especificó el curso a consultar.';
      render();
      return;
    }
    try {
      const lista = await cargarCursosPublicosAulaBackend();
      const encontrado = lista.find(c => String(c.idCurso || c.id) === idCursoUrl);
      if (!encontrado) {
        state.errorCourse = 'El curso solicitado no existe o no se encuentra publicado.';
      } else {
        state.course = encontrado;
      }
    } catch (e) {
      state.errorCourse = e instanceof Error ? e.message : 'No se pudo conectar con el servidor.';
    } finally {
      state.loadingCourse = false;
      render();
    }
  }

  init();
})();
