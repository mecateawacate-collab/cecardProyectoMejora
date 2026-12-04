(function (global) {
  'use strict';

  // Cambia únicamente entre 'produccion' y 'pruebas'
  const ENTORNO_ACTUAL = 'produccion';

  const ENTORNOS = Object.freeze({
    pruebas: Object.freeze({
      nombre: 'Pruebas (Cuenta Personal)',
      url: 'https://script.google.com/macros/s/AKfycbwVhN4Zhk3AePYQ0AL8ALMzBOwu1Jb-KxDFsX_Yr5rU6rbCd6BNnQ0OI5rATpAsk2xeYg/exec',
      descripcion: 'Base de datos de pruebas para desarrollo y experimentos sin riesgo.'
    }),

    produccion: Object.freeze({
      nombre: 'En uso (Empresa / Producción)',
      url: 'https://script.google.com/macros/s/AKfycbwpCYzbjsQZ6-q-f_NFTemFC4LkTZKjkvMA3jaWGC2-hx_XIvmgswA0zQVK2xPVn_LwIA/exec',
      descripcion: 'Base de datos oficial en producción con expedientes y registros reales.'
    })
  });

  const entorno = ENTORNOS[ENTORNO_ACTUAL];

  if (!entorno) {
    throw new Error(`[CECARD] Entorno inválido: ${ENTORNO_ACTUAL}`);
  }

  const config = Object.freeze({
    version: '2.1.0',
    entorno: ENTORNO_ACTUAL,
    nombre: entorno.nombre,
    apiUrl: entorno.url,
    descripcion: entorno.descripcion,
    esPruebas: ENTORNO_ACTUAL === 'pruebas',
    esProduccion: ENTORNO_ACTUAL === 'produccion'
  });

  global.CecardConfig = config;
  global.CECARD_API = config.apiUrl;
  global.CECARD_API_URL = config.apiUrl;

  const estilo = config.esProduccion
    ? 'background:#b91c1c;color:#fff;font-weight:bold;padding:2px 6px;border-radius:4px'
    : 'background:#047857;color:#fff;font-weight:bold;padding:2px 6px;border-radius:4px';

  console.info(
    `%cCECARD%c ${config.nombre}\n${config.apiUrl}`,
    'background:#3B2E6D;color:#fff;font-weight:bold;padding:2px 6px;border-radius:4px',
    estilo
  );
})(window);