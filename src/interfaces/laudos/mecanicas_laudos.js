const ANIO_INICIAL = 2022;

let anios = [];
let anioSeleccionado = ANIO_INICIAL;
let expedientes = [];
let cargando = false;
let errorCarga = '';

const yearsContainer = document.getElementById('years-container');
const expedientesContainer = document.getElementById('expedientes-container');

function safe(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function generarAnios() {
  const anioActual = Math.max(new Date().getFullYear(), ANIO_INICIAL);
  anios = [];

  for (let anio = ANIO_INICIAL; anio <= anioActual; anio += 1) {
    anios.push(anio);
  }

  anioSeleccionado = anios[0] || ANIO_INICIAL;
}

function convertirLaudo(item) {
  return {
    id: String(item.Id || item.id || item.PdfUrl || item.pdfUrl || item.Nombre || item.nombre || '').trim(),
    anio: Number(item.Anio || item.anio || ANIO_INICIAL),
    orden: Number(item.Orden || item.orden || 9999),
    nombre: String(item.Nombre || item.nombre || '').trim(),
    archivo: String(item.PdfUrl || item.pdfUrl || item.archivo || '').trim(),
    publicado: String(item.Publicado || item.publicado || 'SI').toUpperCase(),
  };
}

function expedientesSeleccionados() {
  return expedientes
    .filter((expediente) => expediente.anio === Number(anioSeleccionado))
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
}

function renderAnios() {
  if (!yearsContainer) return;

  yearsContainer.innerHTML = anios.map((anio) => {
    const activo = Number(anioSeleccionado) === Number(anio);

    return `
      <button
        type="button"
        data-year="${safe(anio)}"
        aria-current="${activo ? 'true' : 'false'}"
        class="year-btn rounded-full border px-6 py-2 font-bold shadow-sm ${activo ? 'border-[#3B2E6D] bg-[#3B2E6D] text-white shadow-lg ring-2 ring-[#A52A5A]' : 'border-[#3B2E6D] bg-white text-[#1E1B3A] hover:bg-[#3B2E6D] hover:text-white'}"
      >
        ${safe(anio)}
      </button>`;
  }).join('');
}

function renderEstado() {
  if (!expedientesContainer) return;

  renderAnios();

  if (cargando) {
    expedientesContainer.innerHTML = '<p class="py-10 text-center font-semibold text-[#6B7280]">Cargando expedientes...</p>';
    return;
  }

  if (errorCarga) {
    expedientesContainer.innerHTML = `
      <div class="rounded-xl border border-red-200 bg-red-50 px-6 py-6 text-center">
        <p class="text-sm font-semibold text-red-700">${safe(errorCarga)}</p>
        <button id="btnReintentarLaudos" type="button" class="mt-4 rounded-full bg-red-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-red-700">
          Intentar nuevamente
        </button>
      </div>`;

    document.getElementById('btnReintentarLaudos')?.addEventListener('click', cargarLaudos);
    return;
  }

  const data = expedientesSeleccionados();

  if (!data.length) {
    expedientesContainer.innerHTML = `
      <p class="py-10 text-center font-semibold text-[#6B7280]">
        No hay expedientes disponibles para el año ${safe(anioSeleccionado)}
      </p>`;
    return;
  }

  expedientesContainer.innerHTML = `
    <h2 class="mb-6 text-center text-xl font-extrabold text-[#1E1B3A]">
      Expedientes del año ${safe(anioSeleccionado)}
    </h2>
    <div class="grid gap-4">
      ${data.map(crearTarjetaExpediente).join('')}
    </div>`;

  window.setTimeout(() => {
    document.querySelectorAll('.expediente-item').forEach((item, index) => {
      item.style.animationDelay = `${index * 0.05}s`;
    });
  }, 10);
}

function crearTarjetaExpediente(expediente) {
  return `
    <div class="expediente-item fade-in flex flex-col gap-4 rounded-lg border border-[#D9D4E8] bg-[#FAFAFC] p-4 shadow-sm hover:translate-x-1 hover:border-[#A52A5A] hover:bg-white hover:shadow-md sm:flex-row sm:items-center">
      <div class="flex items-center gap-4 sm:grow">
        <div class="rounded-lg bg-[#FEE2E2] p-3 shadow-sm">
          <i class="fas fa-file-pdf text-xl text-[#DC2626]"></i>
        </div>
        <p class="font-bold text-[#001F3F]">${safe(expediente.nombre)}</p>
      </div>
      <a
        href="${safe(expediente.archivo)}"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B2E6D] px-5 py-2 text-center text-sm font-bold text-white shadow-md transition-all duration-300 hover:bg-[#A52A5A] hover:shadow-lg"
      >
        <i class="fas fa-download"></i>
        Descargar
      </a>
    </div>`;
}

async function cargarLaudos() {
  cargando = true;
  errorCarga = '';
  renderEstado();

  try {
    const registros = await cargarLaudosPublicosBackend();
    expedientes = registros
      .map(convertirLaudo)
      .filter((item) => item.anio >= ANIO_INICIAL && item.nombre && item.archivo && item.publicado !== 'NO');
  } catch (error) {
    expedientes = [];
    errorCarga = error instanceof Error ? error.message : 'No se pudieron cargar los laudos.';
  } finally {
    cargando = false;
    renderEstado();
  }
}

function seleccionarAnio(anio) {
  anioSeleccionado = Number(anio);
  renderEstado();
}

function configurarBotonesDeAnio() {
  yearsContainer?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const button = target.closest('.year-btn[data-year]');
    if (!(button instanceof HTMLButtonElement)) return;

    seleccionarAnio(button.dataset.year);
  });
}

function iniciar() {
  if (!yearsContainer || !expedientesContainer) return;

  generarAnios();
  configurarBotonesDeAnio();
  cargarLaudos();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar, { once: true });
} else {
  iniciar();
}
