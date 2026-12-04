const tiposFallback = ['ARB - CECARD', 'JPRD - CECARD'];

const $ = (id) => document.getElementById(id);
const form = $('formAccesoExpediente');
const tipoSelect = $('tipo');
const btnIngresar = $('btnIngresar');
const errorLogin = $('errorLogin');

function mostrarError(mensaje) {
  errorLogin.textContent = mensaje || '';
  errorLogin.classList.toggle('hidden', !mensaje);
}

function bloquearFormulario(bloqueado) {
  ['numeroExpediente', 'anio', 'tipo', 'password'].forEach((id) => $(id).disabled = bloqueado);
  btnIngresar.disabled = bloqueado;
  btnIngresar.textContent = bloqueado ? 'Validando...' : 'Ingresar';
}

function llenarTipos(tipos, cargando = false) {
  tipoSelect.innerHTML = '';
  const opcionInicial = document.createElement('option');
  opcionInicial.value = '';
  opcionInicial.textContent = cargando ? 'Cargando tipos...' : 'Selecciona una opción';
  tipoSelect.appendChild(opcionInicial);
  tipos.forEach((item) => {
    const option = document.createElement('option');
    option.value = item;
    option.textContent = item;
    tipoSelect.appendChild(option);
  });
}

async function cargarTipos() {
  llenarTipos([], true);
  tipoSelect.disabled = true;
  mostrarError('');
  try {
    const res = await cargarTiposSeguimientoBackend();
    llenarTipos(Array.isArray(res?.tipos) && res.tipos.length ? res.tipos : tiposFallback);
  } catch {
    mostrarError('No se pudieron cargar los tipos desde el servidor. Usando tipos por defecto.');
    llenarTipos(tiposFallback);
  } finally {
    tipoSelect.disabled = false;
  }
}

function validarLogin(expediente, anio, tipo, pass) {
  if (!expediente) return 'Ingresa el número de expediente.';
  if (!anio) return 'Ingresa el año.';
  if (!tipo) return 'Selecciona el tipo de expediente.';
  if (!pass) return 'Ingresa la contraseña.';
  return '';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  mostrarError('');
  const expediente = $('numeroExpediente').value.trim();
  const anio = $('anio').value.trim();
  const tipo = $('tipo').value.trim();
  const pass = $('password').value.trim();
  const error = validarLogin(expediente, anio, tipo, pass);
  if (error) { mostrarError(error); return; }

  bloquearFormulario(true);
  try {
    const res = await loginSeguimientoBackend(expediente, anio, tipo, pass);
    sessionStorage.setItem('expedienteActual', JSON.stringify(res));
    window.location.href = form?.dataset.destino || '/historial-expediente.html';
  } catch (err) {
    mostrarError(err?.name === 'AbortError' ? 'Se alcanzó el límite de tiempo. Intente otra vez.' : (err?.message || 'No se pudo conectar con el servidor.'));
  } finally {
    bloquearFormulario(false);
  }
});

document.addEventListener('DOMContentLoaded', cargarTipos);

