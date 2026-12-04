const cargarRegistrosBackend = (opciones = {}) => apiGet('getRegistrosAdmin', {
  pagina: opciones.pagina || 1,
  limite: opciones.limite ?? 50,
  q: opciones.q || '',
  estado: opciones.estado || '',
  ini: opciones.ini || '',
  fin: opciones.fin || '',
  idExpediente: opciones.idExpediente || '',
  incluirNotificaciones: '0'
});

const cargarRegistrosExpedienteBackend = idExpediente => apiGet('getRegistrosAdmin', {
  idExpediente,
  limite: 0,
  incluirNotificaciones: '0'
});

const cargarExpedientesRegistrosBackend = () => apiGet('getExpedientesAdmin');

const cambiarEstadoRegistroBackend = (registro, estado) => apiPost('actualizarEstadoRegistro', {
  idRegistro: registro.idRegistro || '',
  rowNumber: registro.rowNumber || '',
  codigo: registro.codigo || '',
  pdf: registro.pdf || '',
  word: registro.word || '',
  anexo: registro.anexo || '',
  estado
}, { requestId: `ESTADO-${registro.idRegistro || registro.codigo || registro.rowNumber}-${Date.now()}` });

const eliminarRegistroBackend = registro => {
  const primerAnexo = String(registro.anexo || '')
    .split(/\s*\|\s*/)
    .map(u => u.trim())
    .find(u => /^https?:\/\//i.test(u)) || '';
  const enlacePrincipal = registro.pdf || registro.word || primerAnexo || '';

  return apiPost('eliminarRegistroAdmin', {
    idRegistro:   registro.idRegistro || '',
    rowNumber:    registro.rowNumber || '',
    codigo:       registro.codigo || '',
    idExpediente: registro.idExpediente || registro.id_expediente || '',
    pdf:          registro.pdf || '',
    word:         registro.word || '',
    anexo:        registro.anexo || '',
    enlace:       enlacePrincipal,
    fechaEnvio:   registro.fechaEnvio || '',
    materia:      registro.materia || '',
    sumilla:      registro.sumilla || ''
  }, {
    requestId: `DEL-REG-${registro.idRegistro || registro.codigo || registro.rowNumber || Date.now()}-${Date.now()}`
  });
};

async function notificarExpedienteBackend(expediente, datos) {
  const res = await apiPost('crearNotificacionRegistro', {
    idExpediente: expediente.idExpediente,
    destinatario: datos.destinatario || 'Ambos',
    correoDemandante: datos.correoDemandante || '',
    correoDemandado: datos.correoDemandado || '',
    enviarCorreo: datos.enviarCorreo ? 'SI' : 'NO',
    asunto: datos.asunto || '',
    mensaje: datos.mensaje || '',
    archivos: datos.archivos || []
  }, { requestId: datos.requestId });

  if (res.success === false) {
    const error = new Error(res.message || 'No se pudo publicar la notificación.');
    error.code = 'BACKEND';
    throw error;
  }

  return res;
}

/* ── Audiencias ── */
const cargarAudienciasBackend = idExpediente =>
  apiGet('getAudienciasAdmin', { idExpediente });

const crearAudienciaBackend = datos =>
  apiPost('crearAudiencia', datos);

const actualizarAudienciaBackend = datos =>
  apiPost('actualizarAudiencia', datos);

const cambiarPublicacionAudienciaBackend = (idAudiencia, publicado) =>
  apiPost('cambiarPublicacionAudiencia', { idAudiencia, publicado: publicado ? 'SI' : 'NO' });

const eliminarAudienciaBackend = idAudiencia =>
  apiPost('eliminarAudiencia', { idAudiencia });

const cargarNotificacionesAdminBackend = idExpediente =>
  apiGet('getNotificacionesAdmin', { idExpediente });

/* Registra un nuevo documento directamente desde el panel de Gestión (registros.html) */
const crearDocumentoAdminBackend = datos =>
  apiPost('crearRegistroAdmin', datos, {
    timeout: 90000,
    tiempoTotal: 120000,
    requestId: datos.codigo ? `REGISTRO-ADMIN-${datos.codigo}` : undefined
  });

/* Sube un archivo del trabajador (base64) a Google Drive y devuelve la URL */
const subirArchivoNotificacionBackend = datos =>
  apiPost('subirArchivoNotificacion', datos);

/* ── Órdenes de Secretaría ── */
const cargarOrdenesBackend = idExpediente =>
  apiGet('getOrdenesAdmin', { idExpediente });

const crearOrdenBackend = datos =>
  apiPost('crearOrden', datos);

const actualizarOrdenBackend = datos =>
  apiPost('actualizarOrden', datos);

const eliminarOrdenBackend = idOrden =>
  apiPost('eliminarOrden', { idOrden });

const subirArchivoOrdenBackend = datos =>
  apiPost('subirArchivoOrden', datos);

/* ── Decisiones del Tribunal ── */
async function obtenerTokenDecisionFallback(expediente) {
  if (!expediente || !expediente.password) return '';
  if (expediente._tokenDecision) return expediente._tokenDecision;

  try {
    const resLogin = await apiPost('loginExpedienteArbitro', {
      expediente: expediente.nroExpediente,
      anio: expediente.anio,
      tipo: expediente.tipo,
      password: expediente.password
    });
    if (resLogin && resLogin.success !== false && resLogin.data?.tokenDecision) {
      expediente._tokenDecision = resLogin.data.tokenDecision;
      return expediente._tokenDecision;
    }
  } catch {}
  return '';
}

async function cargarPanelDecisionesAdminBackend(expediente) {
  if (!expediente) throw new Error('Seleccione un expediente válido.');

  const params = {
    idExpediente: expediente.idExpediente || '',
    nroExpediente: expediente.nroExpediente || '',
    anio: expediente.anio || '',
    tipo: expediente.tipo || '',
    ...(expediente._tokenDecision ? { tokenDecision: expediente._tokenDecision } : {})
  };

  let res = await apiGet('getPanelDecision', params);
  if (res && res.success !== false) return res;

  // Respaldo transparente si el Apps Script desplegado aún exige tokenDecision
  const tokenFallback = await obtenerTokenDecisionFallback(expediente);
  if (tokenFallback) {
    res = await apiGet('getPanelDecision', { ...params, tokenDecision: tokenFallback });
    if (res && res.success !== false) return res;
  }

  // Segundo respaldo: consultar registros del expediente + decisiones vía historial si hay clave del expediente
  const resDocs = await cargarRegistrosExpedienteBackend(expediente.idExpediente);
  const todosDocs = resDocs.registros || resDocs.data || [];
  const procesados = todosDocs.filter(r => String(r.estado || '').toLowerCase() === 'procesado');
  let decisiones = [];

  if (expediente.password) {
    try {
      const loginExp = await window.CecardApi.postJson(CECARD_API, 'loginExpediente', {
        expediente: expediente.nroExpediente,
        anio: expediente.anio,
        tipo: expediente.tipo,
        password: expediente.password
      }, API_POST_OPTIONS);
      const tokenExp = loginExp?.tokenExpediente || loginExp?.data?.tokenExpediente;
      if (tokenExp) {
        const hist = await window.CecardApi.get(CECARD_API, 'getHistorialExpediente', {
          tokenExpediente: tokenExp
        }, API_GET_OPTIONS);
        if (Array.isArray(hist?.data?.decisiones)) {
          decisiones = hist.data.decisiones;
        }
      }
    } catch {}
  }

  return {
    success: true,
    ok: true,
    data: {
      registros: procesados,
      decisiones
    }
  };
}

async function crearDecisionAdminBackend(expediente, datos) {
  if (!expediente) throw new Error('Seleccione un expediente válido.');

  const requestId = datos.requestId || (crypto.randomUUID?.() || `DEC-${Date.now()}`);
  const basePayload = {
    idExpediente: expediente.idExpediente || '',
    nroExpediente: expediente.nroExpediente || '',
    anio: expediente.anio || '',
    tipo: expediente.tipo || '',
    asunto: datos.asunto,
    mensaje: datos.mensaje || '',
    fecha: datos.fecha || '',
    fechaCreacion: datos.fechaCreacion || '',
    archivos: datos.archivos || [],
    archivosNuevos: datos.archivosNuevos || [],
    requestId
  };

  if (expediente._tokenDecision) {
    basePayload.tokenDecision = expediente._tokenDecision;
  }

  let res = await apiPost('crearDecision', basePayload, {
    requestId,
    timeout: 90000,
    tiempoTotal: 120000
  });

  if (res && res.success === false && /sesi[oó]n del expediente venci[oó]/i.test(res.message || '')) {
    const tokenFallback = await obtenerTokenDecisionFallback(expediente);
    if (tokenFallback) {
      const retryRequestId = `${requestId}-R`;
      res = await apiPost('crearDecision', {
        ...basePayload,
        tokenDecision: tokenFallback,
        requestId: retryRequestId
      }, {
        requestId: retryRequestId,
        timeout: 90000,
        tiempoTotal: 120000
      });
    }
  }

  if (!res || res.success === false) {
    throw new Error(res?.message || 'No se pudo publicar la decisión.');
  }

  return res;
}