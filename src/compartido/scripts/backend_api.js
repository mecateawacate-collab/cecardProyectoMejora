(function (global) {
  'use strict';

  const VERSION = '2.1.0';

  const CONFIG = Object.freeze({
    GET_TIMEOUT_MS: 45000,
    GET_TOTAL_MS: 90000,
    GET_REINTENTOS: 2,
    POST_TIMEOUT_MS: 60000,
    POST_TOTAL_MS: 110000,
    STATUS_TIMEOUT_MS: 12000,
    STATUS_INTERVALO_MS: 1500,
    RETRY_BASE_MS: 700,
    MAX_REINTENTOS: 3
  });

  class CecardApiError extends Error {
    constructor(message, code = 'API_ERROR', retryable = false, uncertain = false) {
      super(message);
      this.name = 'CecardApiError';
      this.code = code;
      this.retryable = retryable;
      this.uncertain = uncertain;
    }
  }

  const lecturasEnCurso = new Map();

  const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

  function crearRequestId() {
    return global.crypto?.randomUUID
      ? global.crypto.randomUUID()
      : `REQ-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function crearErrorResultadoIncierto(id) {
    const error = new CecardApiError(
      `No se pudo confirmar el resultado de la operación. Actualice la lista antes de volver a guardar. Referencia: ${id}`,
      'RESULTADO_DESCONOCIDO',
      false,
      true
    );

    error.requestId = id;
    return error;
  }

  function crearUrl(base, params = {}) {
    let url;

    try {
      url = new URL(base);
    } catch {
      throw new CecardApiError(
        'La URL del backend no está configurada correctamente.',
        'CONFIGURACION'
      );
    }

    for (const [clave, valor] of Object.entries(params)) {
      if (valor !== undefined && valor !== null) {
        url.searchParams.set(clave, String(valor));
      }
    }

    return url.toString();
  }

  function identidadDe(obj = {}) {
    const identidad = {};

    for (const clave of ['token', 'tokenExpediente', 'tokenDecision']) {
      if (obj?.[clave]) identidad[clave] = obj[clave];
    }

    return identidad;
  }

  const esPaginaHtml = texto =>
    /^\s*(?:<!doctype\s+html|<html)/i.test(texto);

  function esGoogleusercontent(respuesta) {
    try {
      const url = new URL(respuesta?.url || '');

      return (
        url.hostname === 'script.googleusercontent.com' &&
        url.pathname.startsWith('/macros/echo')
      );
    } catch {
      return false;
    }
  }

  function es404TransitorioAppsScript(respuesta) {
    return respuesta?.status === 404 && esGoogleusercontent(respuesta);
  }

  async function leerRespuesta(respuesta) {
    let texto = '';

    try {
      texto = (await respuesta.text()).trim();
    } catch {
      throw new CecardApiError(
        'El servidor respondió, pero no fue posible descargar completamente la respuesta.',
        'RESPUESTA_INCOMPLETA',
        true,
        true
      );
    }

    if (!respuesta.ok) {
      let data = null;

      try {
        data = texto ? JSON.parse(texto) : null;
      } catch {}

      if (es404TransitorioAppsScript(respuesta)) {
        throw new CecardApiError(
          'Google Apps Script devolvió temporalmente un enlace de respuesta inválido.',
          'APPS_SCRIPT_REDIRECT_404',
          true,
          true
        );
      }

      const status = respuesta.status;
      const retryable =
        status === 408 ||
        status === 425 ||
        status === 429 ||
        status >= 500;

      throw new CecardApiError(
        data?.message ||
          data?.error ||
          `El servidor respondió HTTP ${status}.`,
        `HTTP_${status}`,
        retryable,
        retryable
      );
    }

    if (!texto) {
      throw new CecardApiError(
        'El servidor devolvió una respuesta vacía.',
        'RESPUESTA_VACIA',
        true,
        true
      );
    }

    if (esPaginaHtml(texto)) {
      const temporal = esGoogleusercontent(respuesta);

      throw new CecardApiError(
        temporal
          ? 'Google Apps Script devolvió temporalmente una página HTML en lugar de datos.'
          : 'El backend devolvió una página HTML en lugar de JSON. Revise la URL /exec, los permisos y la implementación de Apps Script.',
        temporal ? 'APPS_SCRIPT_HTML' : 'RESPUESTA_HTML',
        temporal,
        temporal
      );
    }

    let data;

    try {
      data = JSON.parse(texto);
    } catch {
      const temporal = esGoogleusercontent(respuesta);

      throw new CecardApiError(
        'La respuesta del backend no contiene JSON válido.',
        'JSON_INVALIDO',
        temporal,
        temporal
      );
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new CecardApiError(
        'La respuesta del backend tiene un formato inesperado.',
        'FORMATO_INVALIDO'
      );
    }

    return data;
  }

  async function fetchConTiempo(url, opciones = {}, timeoutMs) {
    const controlador = new AbortController();
    const timeout = Math.max(
      1,
      Number(timeoutMs) || CONFIG.GET_TIMEOUT_MS
    );

    const timer = setTimeout(
      () => controlador.abort(),
      timeout
    );

    try {
      const respuesta = await fetch(url, {
        ...opciones,
        signal: controlador.signal,
        cache: 'no-store',
        redirect: 'follow'
      });

      return await leerRespuesta(respuesta);
    } finally {
      clearTimeout(timer);
    }
  }

  function normalizarError(error) {
    if (error instanceof CecardApiError) {
      return error;
    }

    if (error?.name === 'AbortError') {
      return new CecardApiError(
        'Se agotó el tiempo de espera del servidor.',
        'TIMEOUT',
        true,
        true
      );
    }

    return new CecardApiError(
      'No se pudo conectar al backend. Revise la conexión y el acceso a la implementación.',
      'RED',
      true,
      true
    );
  }

  async function esperarReintento(intento, limite) {
    const demora = Math.min(
      CONFIG.RETRY_BASE_MS * (intento + 1) +
        Math.floor(Math.random() * 250),
      Math.max(0, limite - Date.now())
    );

    if (demora > 0) {
      await esperar(demora);
    }
  }

  async function consultarEstado(
    baseUrl,
    action,
    requestId,
    limite,
    identidad
  ) {
    while (Date.now() < limite) {
      const restante = limite - Date.now();

      if (restante <= 0) {
        break;
      }

      try {
        const estado = await fetchConTiempo(
          crearUrl(baseUrl, {
            ...identidad,
            action: 'getRequestStatus',
            originalAction: action,
            requestId,
            _: Date.now()
          }),
          {
            method: 'GET'
          },
          Math.min(
            CONFIG.STATUS_TIMEOUT_MS,
            restante
          )
        );

        if (estado?.completed) {
          return {
            confirmado: true,
            respuesta: estado.response
          };
        }

        if (
          estado?.uncertain === true ||
          estado?.success === false
        ) {
          break;
        }
      } catch (error) {
        if (!normalizarError(error).retryable) {
          break;
        }
      }

      const tiempoRestante =
        limite - Date.now();

      if (tiempoRestante <= 0) {
        break;
      }

      await esperar(
        Math.min(
          CONFIG.STATUS_INTERVALO_MS,
          tiempoRestante
        )
      );
    }

    return {
      confirmado: false
    };
  }

  async function solicitar(
    baseUrl,
    action,
    prepararSolicitud,
    opciones = {},
    identidad = {}
  ) {
    const escritura =
      opciones.escritura === true;

    const timeout = Math.max(
      1,
      Number(opciones.timeout) ||
        (
          escritura
            ? CONFIG.POST_TIMEOUT_MS
            : CONFIG.GET_TIMEOUT_MS
        )
    );

    const tiempoTotal = Math.max(
      1,
      Number(opciones.tiempoTotal) ||
        (
          escritura
            ? CONFIG.POST_TOTAL_MS
            : CONFIG.GET_TOTAL_MS
        )
    );

    const reintentos = escritura
      ? 0
      : Math.max(
          0,
          Math.min(
            CONFIG.MAX_REINTENTOS,
            Number.isFinite(Number(opciones.reintentos))
              ? Math.floor(Number(opciones.reintentos))
              : CONFIG.GET_REINTENTOS
          )
        );

    const limite =
      Date.now() + tiempoTotal;

    const id =
      opciones.requestId ||
      crearRequestId();

    for (
      let intento = 0;
      intento <= reintentos;
      intento++
    ) {
      let solicitudEnviada = false;

      try {
        if (Date.now() >= limite) {
          throw new CecardApiError(
            'Se agotó el tiempo total de consulta.',
            'TIMEOUT',
            true,
            escritura
          );
        }

        const solicitud =
          prepararSolicitud(id);

        solicitudEnviada = true;

        const data =
          await fetchConTiempo(
            solicitud.url,
            solicitud.fetchOptions,
            Math.min(
              timeout,
              Math.max(
                1,
                limite - Date.now()
              )
            )
          );

        if (
          !escritura ||
          !data?.pending
        ) {
          return data;
        }
      } catch (error) {
        const e =
          normalizarError(error);

        if (!escritura) {
          const quedanIntentos =
            intento < reintentos;

          const quedaTiempo =
            Date.now() +
              CONFIG.RETRY_BASE_MS <
            limite;

          if (
            !e.retryable ||
            !quedanIntentos ||
            !quedaTiempo
          ) {
            throw e;
          }

          console.warn(
            '[CECARD API]',
            action,
            e.code,
            `reintento ${intento + 1}/${reintentos}`
          );

          await esperarReintento(
            intento,
            limite
          );

          continue;
        }

        if (
          !solicitudEnviada ||
          !e.uncertain
        ) {
          throw e;
        }

        console.warn(
          '[CECARD API]',
          'Resultado incierto',
          {
            action,
            requestId: id,
            code: e.code
          }
        );
      }

      const estado =
        await consultarEstado(
          baseUrl,
          action,
          id,
          limite,
          identidad
        );

      if (estado.confirmado) {
        return estado.respuesta;
      }

      throw crearErrorResultadoIncierto(id);
    }

    throw new CecardApiError(
      'No fue posible completar la solicitud.',
      'SOLICITUD_INCOMPLETA'
    );
  }

  function get(
    baseUrl,
    action,
    params = {},
    opciones = {}
  ) {
    const ejecutar = () =>
      solicitar(
        baseUrl,
        action,
        id => ({
          url: crearUrl(
            baseUrl,
            {
              ...params,
              action,
              requestId: id,
              _: Date.now()
            }
          ),
          fetchOptions: {
            method: 'GET'
          }
        }),
        {
          ...opciones,
          escritura: false
        }
      );

    const esLectura =
      /^get/i.test(action) ||
      action === 'health';

    if (!esLectura) {
      return ejecutar();
    }

    const key = JSON.stringify([
      baseUrl,
      action,
      params,
      opciones
    ]);

    if (!lecturasEnCurso.has(key)) {
      lecturasEnCurso.set(
        key,
        ejecutar().finally(() =>
          lecturasEnCurso.delete(key)
        )
      );
    }

    return lecturasEnCurso.get(key);
  }

  function postJson(
    baseUrl,
    action,
    payload = {},
    opciones = {}
  ) {
    return solicitar(
      baseUrl,
      action,
      id => ({
        url: baseUrl,
        fetchOptions: {
          method: 'POST',
          headers: {
            'Content-Type':
              'text/plain;charset=utf-8'
          },
          body: JSON.stringify({
            ...payload,
            action,
            requestId: id
          })
        }
      }),
      {
        ...opciones,
        escritura: true
      },
      identidadDe(payload)
    );
  }

  function postForm(
    baseUrl,
    action,
    original,
    opciones = {}
  ) {
    if (!(original instanceof FormData)) {
      throw new CecardApiError(
        'postForm requiere un objeto FormData.',
        'FORMDATA_INVALIDO'
      );
    }

    const identidad =
      identidadDe(
        Object.fromEntries(
          original.entries()
        )
      );

    return solicitar(
      baseUrl,
      action,
      id => {
        const body =
          new FormData();

        for (
          const [clave, valor]
          of original.entries()
        ) {
          body.append(
            clave,
            valor
          );
        }

        body.set(
          'action',
          action
        );

        body.set(
          'requestId',
          id
        );

        return {
          url: baseUrl,
          fetchOptions: {
            method: 'POST',
            body
          }
        };
      },
      {
        ...opciones,
        escritura: true
      },
      identidad
    );
  }

  function postUrlEncoded(
    baseUrl,
    action,
    original = {},
    opciones = {}
  ) {
    const parametrosOriginales =
      new URLSearchParams(original);

    const identidad =
      identidadDe(
        Object.fromEntries(
          parametrosOriginales.entries()
        )
      );

    return solicitar(
      baseUrl,
      action,
      id => {
        const body =
          new URLSearchParams(
            parametrosOriginales
          );

        body.set(
          'action',
          action
        );

        body.set(
          'requestId',
          id
        );

        return {
          url: baseUrl,
          fetchOptions: {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/x-www-form-urlencoded;charset=UTF-8'
            },
            body: body.toString()
          }
        };
      },
      {
        ...opciones,
        escritura: true
      },
      identidad
    );
  }

  global.CecardApi = Object.freeze({
    version: VERSION,
    get,
    postJson,
    postForm,
    postUrlEncoded,
    CecardApiError
  });

  console.info(
    `[CECARD API] transporte v${VERSION} cargado`
  );
})(window);