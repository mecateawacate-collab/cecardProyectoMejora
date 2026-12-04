const CECARD_API = window.CecardConfig?.apiUrl || window.CECARD_API || '';

const LOGIN_PAGE = '/configuracion.html';
const PANEL_PAGE = '/control.html';

const API_GET_OPTIONS = Object.freeze({
  timeout: 45000,
  tiempoTotal: 90000,
  reintentos: 2
});

const API_POST_OPTIONS = Object.freeze({
  timeout: 60000,
  tiempoTotal: 110000
});

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const safe = (v = '') => String(v ?? '').replace(
  /[&<>'"]/g,
  c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  })[c]
);

function exigirApiConfigurada() {
  if (!CECARD_API) {
    throw new Error('No se encontró la URL del backend. Revise backend_config.js.');
  }

  if (!window.CecardApi) {
    throw new Error('CecardApi no está disponible. Cargue backend_api.js antes de backend_sistema.js.');
  }
}

function getTrabajador() {
  const raw =
    localStorage.getItem('trabajadorCecard') ||
    localStorage.getItem('trabajador') ||
    sessionStorage.getItem('trabajador_cecard');

  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    clearTrabajador();
    return null;
  }
}

function setTrabajador(trabajador) {
  if (!trabajador) {
    clearTrabajador();
    return;
  }

  const raw = JSON.stringify(trabajador);

  localStorage.setItem('trabajadorCecard', raw);
  localStorage.setItem('trabajador', raw);
  sessionStorage.setItem('trabajador_cecard', raw);
}

function clearTrabajador() {
  localStorage.removeItem('trabajadorCecard');
  localStorage.removeItem('trabajador');
  sessionStorage.removeItem('trabajador_cecard');
}

function proteger(admin = false) {
  const trabajador = getTrabajador();
  const rol = String(trabajador?.rol || '').trim().toLowerCase();
  const estado = String(trabajador?.estado || 'activo').trim().toLowerCase();

  if (!trabajador?.token || estado !== 'activo' || (admin && rol !== 'admin')) {
    clearTrabajador();
    location.href = LOGIN_PAGE;
    return null;
  }

  return trabajador;
}

function datosSesionBackend() {
  const trabajador = getTrabajador();
  return trabajador?.token ? { token: trabajador.token } : {};
}

function sesionVencida(data) {
  if (!data || data.success !== false) return false;

  const mensaje = String(data.message || data.mensaje || '');

  return /sesión venció|sesion vencio|sesión expirada|sesion expirada|inicie sesión|inicie sesion|token inválido|token invalido/i.test(mensaje);
}

function revisarSesionBackend(data) {
  if (sesionVencida(data)) clearTrabajador();
  return data;
}

async function apiGet(action, params = {}, opciones = {}) {
  exigirApiConfigurada();

  const respuesta = await window.CecardApi.get(
    CECARD_API,
    action,
    { ...datosSesionBackend(), ...params },
    { ...API_GET_OPTIONS, ...opciones }
  );

  return revisarSesionBackend(respuesta);
}

async function apiPost(action, payload = {}, opciones = {}) {
  exigirApiConfigurada();

  const respuesta = await window.CecardApi.postJson(
    CECARD_API,
    action,
    { ...datosSesionBackend(), ...payload },
    { ...API_POST_OPTIONS, ...opciones }
  );

  return revisarSesionBackend(respuesta);
}

function okData(respuesta) {
  if (!respuesta || respuesta.success === false || respuesta.ok === false) {
    throw new Error(
      respuesta?.message ||
      respuesta?.mensaje ||
      'Error en el servidor.'
    );
  }

  return respuesta.data ??
    respuesta.registros ??
    respuesta.usuarios ??
    respuesta;
}

function msg(texto, tipo = 'ok') {
  const box = $('#mensajeGlobal');
  if (!box) return;

  box.className = tipo === 'error'
    ? 'mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700'
    : 'mb-4 rounded-2xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700';

  box.textContent = texto || '';
  box.hidden = !texto;
}

function fileBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const maximo = 25 * 1024 * 1024;

    if (file.size > maximo) {
      reject(new Error('El archivo supera el máximo de 25 MB.'));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const contenido = String(reader.result || '');
      const base64 = contenido.includes(',')
        ? contenido.substring(contenido.indexOf(',') + 1)
        : '';

      resolve({
        nombre: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64
      });
    };

    reader.onerror = () => {
      reject(new Error(`No se pudo leer el archivo "${file.name}".`));
    };

    reader.readAsDataURL(file);
  });
}

function layout(title, body) {
  const root = document.getElementById('app') || document.body;
  root.innerHTML = body;
  document.title = title;
}

function topBar(titulo, subtitulo = '') {
  const trabajador = getTrabajador();

  return `
    <header class="mb-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-xl">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <a class="text-sm font-bold text-pink-600" href="${PANEL_PAGE}">
            <i class="fas fa-arrow-left mr-1"></i> Volver al panel
          </a>
          <h1 class="mt-2 text-3xl font-black text-[#3B2E6D]">${safe(titulo)}</h1>
          <p class="mt-1 text-sm text-gray-500">
            ${safe(subtitulo || `Sesión: ${trabajador?.nombre || 'Trabajador'} · ${trabajador?.rol || ''}`)}
          </p>
        </div>
        <button id="btnSalir" class="rounded-full bg-pink-600 px-5 py-3 text-sm font-black text-white hover:bg-pink-700">
          Cerrar sesión
        </button>
      </div>
    </header>
    <div id="mensajeGlobal" hidden></div>
  `;
}

function bindSalir() {
  const boton = $('#btnSalir');
  if (!boton) return;

  boton.onclick = async () => {
    boton.disabled = true;

    try {
      await apiPost('cerrarSesion');
    } catch (error) {
      console.warn('[CECARD] No se pudo cerrar la sesión en el backend:', error?.code || error?.message);
    } finally {
      clearTrabajador();
      location.href = LOGIN_PAGE;
    }
  };
}

function tableWrap(head, rows) {
  const contenido = rows || `
    <tr>
      <td class="px-4 py-8 text-center text-gray-400" colspan="${head.length}">
        Sin registros.
      </td>
    </tr>
  `;

  return `
    <div class="overflow-x-auto rounded-3xl border border-gray-200 bg-white shadow-xl">
      <table class="min-w-full text-left text-sm">
        <thead class="bg-[#F8F6FC] text-[#3B2E6D]">
          <tr>
            ${head.map(h => `<th class="px-4 py-3 font-black">${safe(h)}</th>`).join('')}
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">${contenido}</tbody>
      </table>
    </div>
  `;
}