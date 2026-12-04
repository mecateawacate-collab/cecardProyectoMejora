/**
 * Módulo de Capacitaciones y Asesoría Legal: Cursos, Recursos, Evaluaciones e Intentos.
 *
 * TABLAS:
 * - cursos             (CECARD_CONFIG.HOJAS.CURSOS)
 * - recursos           (CECARD_CONFIG.HOJAS.RECURSOS)
 * - evaluaciones       (CECARD_CONFIG.HOJAS.EVALUACIONES)
 * - intentosEvaluacion (CECARD_CONFIG.HOJAS.INTENTOS_EVALUACION)
 * - docentes           (CECARD_CONFIG.HOJAS.DOCENTES - reutilizada)
 */

var HOJA_CURSOS_ = CECARD_CONFIG.HOJAS.CURSOS || 'cursos';
var HOJA_RECURSOS_ = CECARD_CONFIG.HOJAS.RECURSOS || 'recursos';
var HOJA_EVALUACIONES_ = CECARD_CONFIG.HOJAS.EVALUACIONES || 'evaluaciones';
var HOJA_INTENTOS_EVAL_ = CECARD_CONFIG.HOJAS.INTENTOS_EVALUACION || 'intentosEvaluacion';

/* ──────────────────────────────────────────────────────────────────────────
   UTILIDADES Y NORMALIZADORES DEL MÓDULO
   ────────────────────────────────────────────────────────────────────────── */

function normalizarEstadoCurso_(valor, defecto) {
  var v = texto_(valor || defecto || 'Publicado').toLowerCase();
  if (v === 'archivado' || v === 'archived') return 'Archivado';
  if (v === 'despublicado' || v === 'oculto' || v === 'borrador' || v === 'no' || v === 'false') return 'Despublicado';
  return 'Publicado';
}

function esCursoPublicado_(estado) {
  return normalizarEstadoCurso_(estado, 'Despublicado') === 'Publicado';
}

function normalizarTipoRecurso_(valor) {
  var v = lower_(valor);
  if (v === 'video') return 'Video';
  if (v === 'documento' || v === 'pdf') return 'Documento';
  if (v === 'material' || v === 'material descargable' || v === 'descargable') return 'Material descargable';
  return 'Enlace';
}

function normalizarTipoEvaluacion_(valor) {
  var v = lower_(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (v === 'examen' || v === 'oficial') return 'examen';
  if (v === 'simulacro' || v === 'simulacro de examen' || v === 'practica') return 'simulacro';
  return 'test';
}

function etiquetaTipoEvaluacion_(tipo) {
  var t = normalizarTipoEvaluacion_(tipo);
  if (t === 'examen') return 'Examen';
  if (t === 'simulacro') return 'Simulacro de examen';
  return 'Test';
}

function normalizarModalidadCorreccion_(valor) {
  var v = lower_(valor);
  return v === 'estricta' ? 'estricta' : 'parcial';
}

function normalizarDniParticipante_(dni) {
  return texto_(dni).replace(/\s+/g, '').toUpperCase();
}

function esDniParticipanteValido_(dni) {
  var limpio = normalizarDniParticipante_(dni);
  // Acepta DNI peruano de 8 dígitos o documento de identidad alfanumérico de 7 a 12 caracteres
  return /^\d{8}$/.test(limpio) || /^[A-Z0-9]{7,12}$/.test(limpio);
}

function mapaDocentesPorId_() {
  var mapa = {};
  tabla_(HOJA_DOCENTES_, true).filas.forEach(function(r) {
    var d = docenteSalida_(r);
    if (d.id) {
      mapa[d.id] = {
        id: d.id,
        Id: d.id,
        nombre: d.nombre,
        cargo: d.cargo,
        bio: d.bio,
        especialidades: d.especialidades,
        fotoUrl: convertirUrlFotoDocente_(d.fotoUrl, d.fotoId),
        fotoId: d.fotoId,
        publicado: d.publicado
      };
    }
  });
  return mapa;
}

function fechaIsoTexto_(v) {
  var t = texto_(v);
  if (!t) return '';
  var m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  var m2 = t.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m2) {
    return m2[3] + '-' + ('0' + m2[2]).slice(-2) + '-' + ('0' + m2[1]).slice(-2);
  }
  var d = new Date(t);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, Session.getScriptTimeZone() || 'America/Lima', 'yyyy-MM-dd');
  }
  return '';
}

function hoyLimaIso_() {
  return Utilities.formatDate(new Date(), 'America/Lima', 'yyyy-MM-dd');
}

function verificarDisponibilidadFechas_(fechaInicio, fechaFin) {
  var hoy = hoyLimaIso_();
  var ini = fechaIsoTexto_(fechaInicio);
  var fin = fechaIsoTexto_(fechaFin);

  if (ini && hoy < ini) {
    return {
      disponible: false,
      estado: 'Programada',
      motivo: 'Esta evaluación estará disponible a partir del ' + ini + '.'
    };
  }
  if (fin && hoy > fin) {
    return {
      disponible: false,
      estado: 'Cerrada',
      motivo: 'El plazo de esta evaluación finalizó el ' + fin + '.'
    };
  }
  return {
    disponible: true,
    estado: 'Disponible',
    motivo: ''
  };
}

/* ──────────────────────────────────────────────────────────────────────────
   PARSER SEGURO DE ETIQUETAS XML (<Examen>, <Hoja>, <Pregunta>, <Encabezado>, <Opcion>)
   ────────────────────────────────────────────────────────────────────────── */

function decodificarEntidadesBasicas_(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function extraerAtributoTag_(attrStr, nombreAttr) {
  if (!attrStr) return '';
  var regex = new RegExp('\\b' + nombreAttr + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))', 'i');
  var match = String(attrStr).match(regex);
  if (!match) return '';
  return String(match[1] !== undefined ? match[1] : (match[2] !== undefined ? match[2] : match[3])).trim();
}

function validarAtributosPermitidos_(attrStr, permitidos, nombreEtiqueta, errores) {
  if (!attrStr || !String(attrStr).trim()) return;
  var limpio = String(attrStr).trim();
  var regex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/g;
  var m;
  var consumido = limpio.replace(regex, '').trim();
  if (consumido.length > 0) {
    errores.push('Atributo mal formado en <' + nombreEtiqueta + '>: "' + consumido + '".');
  }
  regex.lastIndex = 0;
  while ((m = regex.exec(limpio)) !== null) {
    var attrName = m[1].toLowerCase();
    if (permitidos.indexOf(attrName) === -1) {
      errores.push('Atributo no permitido "' + m[1] + '" en <' + nombreEtiqueta + '>.');
    }
  }
}

/**
 * Parsea la sintaxis XML de evaluaciones en un árbol controlado y seguro.
 * Acepta únicamente: Examen, Hoja, Pregunta, Encabezado, Opcion.
 */
function parsearEtiquetasEvaluacion_(xmlRaw, modalidadDefault) {
  var codigo = texto_(xmlRaw);
  var errores = [];
  var advertencias = [];

  if (!codigo) {
    return {
      valido: false,
      errores: ['El código de la evaluación está vacío.'],
      advertencias: [],
      estructura: null
    };
  }

  // Eliminar comentarios XML si los hubiera
  var sinComentarios = codigo.replace(/<!--[\s\S]*?-->/g, '');

  var tokenRegex = /<\/?([a-zA-Z0-9_:-]+)([^>]*)>|([^<]+)/g;
  var match;
  var pila = [];
  var raiz = null;
  var examenConteo = 0;

  while ((match = tokenRegex.exec(sinComentarios)) !== null) {
    var fullToken = match[0];
    var tagNameRaw = match[1];
    var attrRaw = match[2] || '';
    var textNode = match[3];

    if (textNode !== undefined) {
      var textoLimpio = textNode.trim();
      if (!textoLimpio) continue;

      if (!pila.length) {
        errores.push('Texto fuera de la etiqueta raíz (<examen> o <test>): "' + textoLimpio.substring(0, 40) + '".');
        continue;
      }

      var actual = pila[pila.length - 1];
      if (actual.tag === 'encabezado' || actual.tag === 'opcion') {
        actual.texto += (actual.texto ? ' ' : '') + decodificarEntidadesBasicas_(textoLimpio);
      } else {
        errores.push('Texto suelto no permitido dentro de <' + actual.tagOriginal + '>: "' + textoLimpio.substring(0, 40) + '".');
      }
      continue;
    }

    var esCierre = fullToken.indexOf('</') === 0;
    var esAutoCerrado = /\/\s*>$/.test(fullToken);
    var tagNorm = String(tagNameRaw || '').toLowerCase();

    var etiquetasValidas = ['examen', 'test', 'hoja', 'pregunta', 'encabezado', 'opcion'];
    if (etiquetasValidas.indexOf(tagNorm) === -1) {
      errores.push('Etiqueta desconocida o no permitida: <' + tagNameRaw + '>.');
      continue;
    }

    if (esAutoCerrado) {
      errores.push('La etiqueta <' + tagNameRaw + '> no puede estar vacía o autocerrada.');
      continue;
    }

    if (!esCierre) {
      var padre = pila.length ? pila[pila.length - 1] : null;

      if (tagNorm === 'examen' || tagNorm === 'test') {
        examenConteo++;
        if (examenConteo > 1 || padre) {
          errores.push('Solo debe existir una única etiqueta raíz (<examen> o <test>).');
          continue;
        }
        validarAtributosPermitidos_(attrRaw, ['correccion', 'modalidad'], tagNameRaw, errores);
        var modAttr = extraerAtributoTag_(attrRaw, 'correccion') || extraerAtributoTag_(attrRaw, 'modalidad') || modalidadDefault || 'parcial';
        raiz = {
          tag: tagNorm,
          etiquetaRaiz: tagNorm,
          tagOriginal: tagNameRaw,
          modalidadCorreccion: normalizarModalidadCorreccion_(modAttr),
          hojas: []
        };
        pila.push(raiz);
      } else if (tagNorm === 'hoja') {
        if (!padre || (padre.tag !== 'examen' && padre.tag !== 'test')) {
          errores.push('<Hoja> debe estar directamente dentro de la etiqueta raíz (<examen> o <test>).');
          continue;
        }
        validarAtributosPermitidos_(attrRaw, ['titulo', 'nombre'], 'Hoja', errores);
        var tituloHoja = extraerAtributoTag_(attrRaw, 'titulo') || extraerAtributoTag_(attrRaw, 'nombre') || '';
        var nuevaHoja = {
          tag: 'hoja',
          tagOriginal: tagNameRaw,
          idHoja: 'H' + (padre.hojas.length + 1),
          titulo: decodificarEntidadesBasicas_(tituloHoja),
          preguntas: []
        };
        padre.hojas.push(nuevaHoja);
        pila.push(nuevaHoja);
      } else if (tagNorm === 'pregunta') {
        if (!padre || padre.tag !== 'hoja') {
          errores.push('<Pregunta> debe ubicarse dentro de una <Hoja>.');
          continue;
        }
        validarAtributosPermitidos_(attrRaw, ['tipo', 'correccion'], 'Pregunta', errores);
        var tipoRaw = extraerAtributoTag_(attrRaw, 'tipo');
        var tipoNorm = lower_(tipoRaw);
        if (!tipoNorm) {
          errores.push('Una <Pregunta> en la Hoja ' + padre.idHoja + ' no tiene el atributo obligatorio tipo="unica|multiple|verdaderoFalso".');
          tipoNorm = 'unica';
        } else if (tipoNorm !== 'unica' && tipoNorm !== 'multiple' && tipoNorm !== 'verdaderofalso') {
          errores.push('Tipo de pregunta no válido "' + tipoRaw + '". Use "unica", "multiple" o "verdaderoFalso".');
          tipoNorm = 'unica';
        }
        var tipoFinal = tipoNorm === 'verdaderofalso' ? 'verdaderoFalso' : tipoNorm;
        var nuevaPregunta = {
          tag: 'pregunta',
          tagOriginal: tagNameRaw,
          tipo: tipoFinal,
          encabezado: '',
          tieneEncabezado: false,
          opciones: []
        };
        padre.preguntas.push(nuevaPregunta);
        pila.push(nuevaPregunta);
      } else if (tagNorm === 'encabezado') {
        if (!padre || padre.tag !== 'pregunta') {
          errores.push('<Encabezado> debe estar dentro de <Pregunta>.');
          continue;
        }
        if (padre.tieneEncabezado) {
          errores.push('Una <Pregunta> solo puede tener un <Encabezado>.');
        }
        validarAtributosPermitidos_(attrRaw, [], 'Encabezado', errores);
        padre.tieneEncabezado = true;
        pila.push({
          tag: 'encabezado',
          tagOriginal: tagNameRaw,
          texto: '',
          preguntaRef: padre
        });
      } else if (tagNorm === 'opcion') {
        if (!padre || padre.tag !== 'pregunta') {
          errores.push('<Opcion> debe estar dentro de <Pregunta>.');
          continue;
        }
        validarAtributosPermitidos_(attrRaw, ['correcta'], 'Opcion', errores);
        var correctaRaw = lower_(extraerAtributoTag_(attrRaw, 'correcta'));
        if (correctaRaw !== 'true' && correctaRaw !== 'false') {
          errores.push('La etiqueta <Opcion> requiere el atributo correcta="true" o correcta="false".');
        }
        pila.push({
          tag: 'opcion',
          tagOriginal: tagNameRaw,
          correcta: correctaRaw === 'true',
          texto: '',
          preguntaRef: padre
        });
      }
    } else {
      if (!pila.length) {
        errores.push('Etiqueta de cierre inesperada </' + tagNameRaw + '>.');
        continue;
      }
      var tope = pila[pila.length - 1];
      if (tope.tag !== tagNorm) {
        errores.push('Se esperaba cerrar </' + tope.tagOriginal + '> pero se encontró </' + tagNameRaw + '>.');
        continue;
      }
      pila.pop();
      if (tope.tag === 'encabezado' && tope.preguntaRef) {
        tope.preguntaRef.encabezado = tope.texto.trim();
      } else if (tope.tag === 'opcion' && tope.preguntaRef) {
        tope.preguntaRef.opciones.push({
          idOpcion: 'O' + (tope.preguntaRef.opciones.length + 1),
          texto: tope.texto.trim(),
          correcta: Boolean(tope.correcta)
        });
      }
    }
  }

  if (pila.length > 0) {
    pila.forEach(function(abierta) {
      errores.push('Falta cerrar la etiqueta <' + abierta.tagOriginal + '>.');
    });
  }

  if (!raiz) {
    errores.push('No se encontró la etiqueta raíz (<examen> o <test>).');
    return {
      valido: false,
      errores: errores,
      advertencias: advertencias,
      estructura: null
    };
  }

  if (!raiz.hojas.length) {
    errores.push('La evaluación (<' + raiz.etiquetaRaiz + '>) debe contener al menos una <Hoja>.');
  }

  var contadorPreguntas = 0;

  raiz.hojas.forEach(function(hoja, hIdx) {
    if (!hoja.preguntas.length) {
      errores.push('La Hoja #' + (hIdx + 1) + ' no contiene preguntas.');
    }
    hoja.preguntas.forEach(function(preg) {
      contadorPreguntas++;
      preg.idPregunta = 'P' + contadorPreguntas;
      preg.numero = contadorPreguntas;

      if (!preg.encabezado) {
        errores.push('Pregunta #' + contadorPreguntas + ': falta el texto del <Encabezado>.');
      }

      // Si es verdaderoFalso y no definió opciones, o tiene 2 opciones
      if (preg.tipo === 'verdaderoFalso') {
        if (preg.opciones.length !== 2) {
          errores.push('Pregunta #' + contadorPreguntas + ' (verdaderoFalso): debe tener exactamente 2 etiquetas <Opcion> (ej. Verdadero y Falso).');
        }
        var correctasVF = preg.opciones.filter(function(o) { return o.correcta; }).length;
        if (correctasVF !== 1) {
          errores.push('Pregunta #' + contadorPreguntas + ' (verdaderoFalso): debe tener exactamente 1 opción con correcta="true".');
        }
      } else if (preg.tipo === 'unica') {
        if (preg.opciones.length < 2) {
          errores.push('Pregunta #' + contadorPreguntas + ' (unica): debe tener al menos 2 opciones.');
        }
        var correctasUnica = preg.opciones.filter(function(o) { return o.correcta; }).length;
        if (correctasUnica !== 1) {
          errores.push('Pregunta #' + contadorPreguntas + ' (unica): debe tener exactamente 1 opción con correcta="true" (actualmente tiene ' + correctasUnica + ').');
        }
      } else if (preg.tipo === 'multiple') {
        if (preg.opciones.length < 2) {
          errores.push('Pregunta #' + contadorPreguntas + ' (multiple): debe tener al menos 2 opciones.');
        }
        var correctasMult = preg.opciones.filter(function(o) { return o.correcta; }).length;
        if (correctasMult < 1) {
          errores.push('Pregunta #' + contadorPreguntas + ' (multiple): debe tener al menos 1 opción con correcta="true".');
        }
      }

      preg.opciones.forEach(function(op, oIdx) {
        if (!op.texto) {
          errores.push('Pregunta #' + contadorPreguntas + ', Opción #' + (oIdx + 1) + ': el texto de la opción está vacío.');
        }
      });
    });
  });

  if (contadorPreguntas === 0) {
    errores.push('La evaluación debe incluir al menos una <Pregunta>.');
  }

  var puntajePorPregunta = contadorPreguntas > 0
    ? Math.round((100 / contadorPreguntas) * 100) / 100
    : 0;

  var hojasLimpias = raiz.hojas.map(function(hoja, idx) {
    return {
      idHoja: hoja.idHoja,
      numero: idx + 1,
      titulo: hoja.titulo || ('Hoja ' + (idx + 1)),
      preguntas: hoja.preguntas.map(function(p) {
        return {
          idPregunta: p.idPregunta,
          numero: p.numero,
          tipo: p.tipo,
          encabezado: p.encabezado,
          puntaje: puntajePorPregunta,
          opciones: p.opciones
        };
      })
    };
  });

  var estructura = {
    version: 1,
    etiquetaRaiz: raiz.etiquetaRaiz || 'examen',
    modalidadCorreccion: normalizarModalidadCorreccion_(modalidadDefault || raiz.modalidadCorreccion),
    totalPreguntas: contadorPreguntas,
    puntajeTotal: 100,
    puntajePorPregunta: puntajePorPregunta,
    xmlOriginal: codigo,
    hojas: hojasLimpias
  };

  return {
    valido: errores.length === 0,
    errores: errores,
    advertencias: advertencias,
    estructura: estructura
  };
}

function leerContenidoEvaluacion_(contenidoRaw) {
  var txt = texto_(contenidoRaw);
  if (!txt) return null;

  if (txt.charAt(0) === '{') {
    try {
      var parsed = JSON.parse(txt);
      if (parsed && Array.isArray(parsed.hojas)) {
        return parsed;
      }
    } catch (e) {}
  }

  if (txt.indexOf('<') !== -1) {
    var res = parsearEtiquetasEvaluacion_(txt, 'parcial');
    return res.estructura;
  }

  return null;
}

/**
 * Sanitiza la estructura de una evaluación para la interfaz pública:
 * NUNCA envía el atributo `correcta` ni `xmlOriginal` al frontend público.
 */
function sanitizarContenidoEvaluacionPublico_(contenidoObj) {
  if (!contenidoObj || !Array.isArray(contenidoObj.hojas)) {
    return {
      etiquetaRaiz: 'examen',
      modalidadCorreccion: 'parcial',
      totalPreguntas: 0,
      puntajeTotal: 100,
      puntajePorPregunta: 0,
      hojas: []
    };
  }

  var raizTag = lower_(contenidoObj.etiquetaRaiz) === 'test' ? 'test' : 'examen';

  return {
    etiquetaRaiz: raizTag,
    modalidadCorreccion: contenidoObj.modalidadCorreccion || 'parcial',
    totalPreguntas: Number(contenidoObj.totalPreguntas) || 0,
    puntajeTotal: 100,
    puntajePorPregunta: Number(contenidoObj.puntajePorPregunta) || 0,
    hojas: contenidoObj.hojas.map(function(hoja) {
      return {
        idHoja: hoja.idHoja,
        numero: hoja.numero,
        titulo: hoja.titulo,
        preguntas: (hoja.preguntas || []).map(function(p) {
          return {
            idPregunta: p.idPregunta,
            numero: p.numero,
            tipo: p.tipo,
            encabezado: p.encabezado,
            puntaje: p.puntaje,
            opciones: (p.opciones || []).map(function(op) {
              return {
                idOpcion: op.idOpcion,
                texto: op.texto
              };
            })
          };
        })
      };
    })
  };
}

/**
 * Calcula la nota de una evaluación sobre 100 puntos en el backend.
 * Soporta corrección 'estricta' y 'parcial'.
 */
function calificarEvaluacionBackend_(contenidoObj, respuestasUsuario, modalidadForzada) {
  if (!contenidoObj || !Array.isArray(contenidoObj.hojas)) {
    throw new Error('La evaluación no tiene preguntas configuradas.');
  }

  var modalidad = normalizarModalidadCorreccion_(
    modalidadForzada || contenidoObj.modalidadCorreccion || 'parcial'
  );

  var todasPreguntas = [];
  contenidoObj.hojas.forEach(function(h) {
    (h.preguntas || []).forEach(function(p) {
      todasPreguntas.push(p);
    });
  });

  var totalPreguntas = todasPreguntas.length;
  if (!totalPreguntas) {
    throw new Error('La evaluación no contiene preguntas válidas.');
  }

  var puntosPregunta = 100 / totalPreguntas;
  var sumaPuntos = 0;
  var detallePreguntas = [];
  var respuestasLimpias = {};

  todasPreguntas.forEach(function(pregunta) {
    var idP = pregunta.idPregunta;
    var seleccionRaw = respuestasUsuario ? respuestasUsuario[idP] : [];
    var seleccionadas = Array.isArray(seleccionRaw)
      ? seleccionRaw.map(texto_).filter(Boolean)
      : (texto_(seleccionRaw) ? [texto_(seleccionRaw)] : []);

    // Eliminar duplicados y filtrar solo opciones existentes en la pregunta
    var opcionesMap = {};
    var totalCorrectas = 0;
    var totalIncorrectas = 0;

    (pregunta.opciones || []).forEach(function(op) {
      opcionesMap[op.idOpcion] = Boolean(op.correcta);
      if (op.correcta) totalCorrectas++;
      else totalIncorrectas++;
    });

    var seleccionValida = [];
    var vistos = {};
    seleccionadas.forEach(function(idOp) {
      if (Object.prototype.hasOwnProperty.call(opcionesMap, idOp) && !vistos[idOp]) {
        vistos[idOp] = true;
        seleccionValida.push(idOp);
      }
    });

    // En preguntas de opción única o verdadero/falso solo se toma la primera selección
    if ((pregunta.tipo === 'unica' || pregunta.tipo === 'verdaderoFalso') && seleccionValida.length > 1) {
      seleccionValida = [seleccionValida[0]];
    }

    respuestasLimpias[idP] = seleccionValida;

    var aciertos = 0;
    var errores = 0;
    seleccionValida.forEach(function(idOp) {
      if (opcionesMap[idOp]) aciertos++;
      else errores++;
    });

    var proporcion = 0;

    if (pregunta.tipo === 'unica' || pregunta.tipo === 'verdaderoFalso') {
      proporcion = (aciertos === 1 && errores === 0) ? 1 : 0;
    } else {
      // Pregunta múltiple
      if (modalidad === 'estricta') {
        proporcion = (aciertos === totalCorrectas && errores === 0 && totalCorrectas > 0) ? 1 : 0;
      } else {
        // Corrección parcial: distribuye proporcionalmente puntos entre correctas y penaliza incorrectas, sin negativos
        if (totalCorrectas > 0) {
          var penalizacion = totalIncorrectas > 0 ? (errores / totalCorrectas) : errores;
          proporcion = Math.max(0, (aciertos / totalCorrectas) - penalizacion);
        }
      }
    }

    var puntosObtenidos = puntosPregunta * proporcion;
    sumaPuntos += puntosObtenidos;

    detallePreguntas.push({
      idPregunta: idP,
      numero: pregunta.numero,
      puntosObtenidos: Math.round(puntosObtenidos * 100) / 100,
      puntosMaximos: Math.round(puntosPregunta * 100) / 100,
      correcta: proporcion === 1,
      parcial: proporcion > 0 && proporcion < 1
    });
  });

  var notaFinal = Math.min(100, Math.max(0, Math.round(sumaPuntos * 100) / 100));

  return {
    nota: notaFinal,
    modalidadCorreccion: modalidad,
    totalPreguntas: totalPreguntas,
    respuestasLimpias: respuestasLimpias,
    detalle: detallePreguntas
  };
}

/* ──────────────────────────────────────────────────────────────────────────
   MAPEO DE SALIDA DE TABLAS
   ────────────────────────────────────────────────────────────────────────── */

function cursoSalida_(r, mapaDocentes) {
  var id = campo_(r, ['idCurso', 'Id', 'id']);
  var idDocente = campo_(r, ['idDocente', 'docente']);
  var estado = normalizarEstadoCurso_(campo_(r, 'estado', 'Publicado'));
  var docenteObj = (mapaDocentes && idDocente && mapaDocentes[idDocente]) ? mapaDocentes[idDocente] : null;

  return {
    idCurso: id,
    id: id,
    nombre: campo_(r, 'nombre'),
    descripcion: campo_(r, 'descripcion'),
    idDocente: idDocente,
    docente: docenteObj,
    estado: estado,
    publicado: estado === 'Publicado' ? 'SI' : 'NO',
    fechaInicio: fechaIsoTexto_(campo_(r, 'fechaInicio')) || campo_(r, 'fechaInicio'),
    fechaFin: fechaIsoTexto_(campo_(r, 'fechaFin')) || campo_(r, 'fechaFin'),
    fechaCreacion: campo_(r, 'fechaCreacion'),
    fechaEdicion: campo_(r, 'fechaEdicion'),
    _fila: r._fila
  };
}

function recursoSalida_(r) {
  var id = campo_(r, ['idRecurso', 'Id', 'id']);
  var idCurso = campo_(r, 'idCurso');
  var tipo = normalizarTipoRecurso_(campo_(r, 'tipo'));
  var url = campo_(r, ['url', 'urlVideo', 'urlPdf', 'link']);
  var archivoId = campo_(r, 'archivoId');
  var orden = Number(campo_(r, 'orden')) || 999;
  var pubRaw = campo_(r, ['publicado', 'publico'], 'SI');
  var publicado = upperSi_(pubRaw) ? 'SI' : 'NO';
  var miniatura = tipo === 'Video' ? obtenerOgImageVideo_(url) : '';

  return {
    idRecurso: id,
    id: id,
    idCurso: idCurso,
    nombre: campo_(r, 'nombre'),
    descripcion: campo_(r, 'descripcion'),
    tipo: tipo,
    url: url,
    archivoId: archivoId,
    miniatura: miniatura,
    ogImage: miniatura,
    orden: orden,
    publicado: publicado,
    esPublicado: publicado === 'SI',
    fechaCreacion: campo_(r, 'fechaCreacion'),
    _fila: r._fila
  };
}

function evaluacionSalida_(r, incluirContenidoCompleto) {
  var id = campo_(r, ['idEvaluacion', 'Id', 'id']);
  var idCurso = campo_(r, 'idCurso');
  var tipo = normalizarTipoEvaluacion_(campo_(r, 'tipo'));
  var contenidoRaw = campo_(r, 'contenido');
  var contenidoObj = leerContenidoEvaluacion_(contenidoRaw);
  var pubRaw = campo_(r, ['publicado', 'publico'], 'SI');
  var publicado = upperSi_(pubRaw) ? 'SI' : 'NO';
  var intentosMaxRaw = Number(campo_(r, 'intentosMaximos'));
  var intentosMaximos = tipo === 'examen'
    ? 1
    : (tipo === 'test'
      ? 0
      : (isFinite(intentosMaxRaw) && intentosMaxRaw > 0 ? Math.floor(intentosMaxRaw) : 3));

  var fechaInicio = fechaIsoTexto_(campo_(r, 'fechaInicio')) || campo_(r, 'fechaInicio');
  var fechaFin = fechaIsoTexto_(campo_(r, 'fechaFin')) || campo_(r, 'fechaFin');
  var disp = verificarDisponibilidadFechas_(fechaInicio, fechaFin);

  var salida = {
    idEvaluacion: id,
    id: id,
    idCurso: idCurso,
    nombre: campo_(r, 'nombre'),
    descripcion: campo_(r, 'descripcion'),
    tipo: tipo,
    tipoEtiqueta: etiquetaTipoEvaluacion_(tipo),
    creditosRequeridos: Number(campo_(r, 'creditosRequeridos')) || 0,
    fechaInicio: fechaInicio,
    fechaFin: fechaFin,
    disponible: disp.disponible,
    estadoDisponibilidad: disp.estado,
    motivoDisponibilidad: disp.motivo,
    intentosMaximos: intentosMaximos,
    publicado: publicado,
    esPublicado: publicado === 'SI',
    totalPreguntas: contenidoObj ? (Number(contenidoObj.totalPreguntas) || 0) : 0,
    modalidadCorreccion: contenidoObj ? (contenidoObj.modalidadCorreccion || 'parcial') : 'parcial',
    fechaCreacion: campo_(r, 'fechaCreacion'),
    fechaEdicion: campo_(r, 'fechaEdicion'),
    _fila: r._fila
  };

  if (incluirContenidoCompleto) {
    salida.contenido = contenidoRaw;
    salida.estructura = contenidoObj;
    salida.xmlOriginal = contenidoObj && contenidoObj.xmlOriginal ? contenidoObj.xmlOriginal : '';
  } else {
    salida.estructuraPublica = sanitizarContenidoEvaluacionPublico_(contenidoObj);
  }

  return salida;
}

function intentoEvaluacionSalida_(r) {
  var id = campo_(r, ['idIntento', 'Id', 'id']);
  return {
    idIntento: id,
    id: id,
    idEvaluacion: campo_(r, 'idEvaluacion'),
    dni: normalizarDniParticipante_(campo_(r, 'dni')),
    nota: Number(campo_(r, 'nota')) || 0,
    cantidadIntentos: Number(campo_(r, 'cantidadIntentos')) || 0,
    respuestas: campo_(r, 'respuestas'),
    fechaPrimerIntento: campo_(r, 'fechaPrimerIntento'),
    fechaUltimoIntento: campo_(r, 'fechaUltimoIntento'),
    estado: campo_(r, 'estado', 'Completado'),
    _fila: r._fila
  };
}

/* ──────────────────────────────────────────────────────────────────────────
   ENDPOINTS PÚBLICOS (CURSOS, RECURSOS, EVALUACIONES Y NOTAS POR DNI)
   ────────────────────────────────────────────────────────────────────────── */

function getCursosPublicos_() {
  var mapaDocentes = mapaDocentesPorId_();

  var cursos = tabla_(HOJA_CURSOS_, true)
    .filas
    .map(function(r) { return cursoSalida_(r, mapaDocentes); })
    .filter(function(c) { return esCursoPublicado_(c.estado); });

  var idsCursosPublicos = {};
  cursos.forEach(function(c) { idsCursosPublicos[c.idCurso] = true; });

  var recursosPorCurso = {};
  tabla_(HOJA_RECURSOS_, true)
    .filas
    .map(recursoSalida_)
    .filter(function(rec) { return rec.esPublicado && idsCursosPublicos[rec.idCurso]; })
    .sort(function(a, b) { return (a.orden || 999) - (b.orden || 999); })
    .forEach(function(rec) {
      if (!recursosPorCurso[rec.idCurso]) recursosPorCurso[rec.idCurso] = [];
      recursosPorCurso[rec.idCurso].push(rec);
    });

  var evaluacionesPorCurso = {};
  tabla_(HOJA_EVALUACIONES_, true)
    .filas
    .map(function(r) { return evaluacionSalida_(r, false); })
    .filter(function(ev) { return ev.esPublicado && idsCursosPublicos[ev.idCurso]; })
    .forEach(function(ev) {
      if (!evaluacionesPorCurso[ev.idCurso]) evaluacionesPorCurso[ev.idCurso] = [];
      evaluacionesPorCurso[ev.idCurso].push({
        idEvaluacion: ev.idEvaluacion,
        idCurso: ev.idCurso,
        nombre: ev.nombre,
        descripcion: ev.descripcion,
        tipo: ev.tipo,
        tipoEtiqueta: ev.tipoEtiqueta,
        creditosRequeridos: ev.creditosRequeridos,
        fechaInicio: ev.fechaInicio,
        fechaFin: ev.fechaFin,
        disponible: ev.disponible,
        estadoDisponibilidad: ev.estadoDisponibilidad,
        motivoDisponibilidad: ev.motivoDisponibilidad,
        intentosMaximos: ev.intentosMaximos,
        totalPreguntas: ev.totalPreguntas,
        modalidadCorreccion: ev.modalidadCorreccion
      });
    });

  var resultado = cursos.map(function(c) {
    return {
      idCurso: c.idCurso,
      nombre: c.nombre,
      descripcion: c.descripcion,
      idDocente: c.idDocente,
      docente: c.docente,
      estado: c.estado,
      fechaInicio: c.fechaInicio,
      fechaFin: c.fechaFin,
      recursos: recursosPorCurso[c.idCurso] || [],
      evaluaciones: evaluacionesPorCurso[c.idCurso] || []
    };
  });

  return ok_(resultado);
}

function getEstadoEvaluacionesParticipante_(data) {
  var dni = normalizarDniParticipante_(data.dni);
  if (!esDniParticipanteValido_(dni)) {
    return error_('Ingrese un DNI o documento válido (8 dígitos).');
  }

  var idCursoFiltro = texto_(data.idCurso);

  var cursosMap = {};
  tabla_(HOJA_CURSOS_, true).filas.forEach(function(r) {
    var c = cursoSalida_(r, null);
    if (esCursoPublicado_(c.estado)) {
      cursosMap[c.idCurso] = c;
    }
  });

  var evaluacionesMap = {};
  tabla_(HOJA_EVALUACIONES_, true).filas.forEach(function(r) {
    var ev = evaluacionSalida_(r, false);
    if (ev.esPublicado && cursosMap[ev.idCurso]) {
      evaluacionesMap[ev.idEvaluacion] = ev;
    }
  });

  var intentosParticipante = [];
  tabla_(HOJA_INTENTOS_EVAL_, true).filas.forEach(function(r) {
    var intento = intentoEvaluacionSalida_(r);
    if (intento.dni !== dni) return;
    var ev = evaluacionesMap[intento.idEvaluacion];
    if (!ev) return;
    if (idCursoFiltro && ev.idCurso !== idCursoFiltro) return;

    var curso = cursosMap[ev.idCurso];
    var puedeIntentar = true;
    if (ev.tipo === 'examen' && intento.cantidadIntentos >= 1) {
      puedeIntentar = false;
    } else if (ev.tipo === 'simulacro' && ev.intentosMaximos > 0 && intento.cantidadIntentos >= ev.intentosMaximos) {
      puedeIntentar = false;
    }

    intentosParticipante.push({
      idEvaluacion: intento.idEvaluacion,
      idCurso: ev.idCurso,
      nombreCurso: curso ? curso.nombre : '',
      nombreEvaluacion: ev.nombre,
      tipoEvaluacion: ev.tipo,
      tipoEtiqueta: ev.tipoEtiqueta,
      mejorNota: intento.nota,
      cantidadIntentos: intento.cantidadIntentos,
      intentosMaximos: ev.intentosMaximos,
      puedeIntentar: puedeIntentar && ev.disponible,
      fechaPrimerIntento: intento.fechaPrimerIntento,
      fechaUltimoIntento: intento.fechaUltimoIntento,
      estado: intento.estado
    });
  });

  return ok_({
    dni: dni,
    resultados: intentosParticipante
  });
}

function iniciarEvaluacionPublica_(data) {
  var dni = normalizarDniParticipante_(data.dni);
  var idEvaluacion = texto_(data.idEvaluacion);

  if (!esDniParticipanteValido_(dni)) {
    return error_('Ingrese un número de DNI válido para acceder a la evaluación.');
  }
  if (!idEvaluacion) {
    return error_('Seleccione una evaluación válida.');
  }

  var filaEval = buscarFila_(HOJA_EVALUACIONES_, ['idEvaluacion', 'id'], idEvaluacion);
  if (!filaEval) return error_('La evaluación solicitada no existe.');

  var ev = evaluacionSalida_(filaEval, false);
  if (!ev.esPublicado) return error_('Esta evaluación no se encuentra publicada.');

  var filaCurso = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], ev.idCurso);
  if (!filaCurso || !esCursoPublicado_(campo_(filaCurso, 'estado', 'Publicado'))) {
    return error_('El curso asociado a esta evaluación no está disponible.');
  }

  if (!ev.disponible) {
    return error_(ev.motivoDisponibilidad || 'La evaluación no está disponible en esta fecha.');
  }

  // Buscar si el participante ya tiene registro de intento
  var intentoExistente = buscarIntentoPorEvaluacionYDni_(idEvaluacion, dni);
  var cantidadIntentos = intentoExistente ? (Number(campo_(intentoExistente, 'cantidadIntentos')) || 0) : 0;
  var mejorNota = intentoExistente ? (Number(campo_(intentoExistente, 'nota')) || 0) : null;

  if (ev.tipo === 'examen' && cantidadIntentos >= 1) {
    return error_('Ya has finalizado este examen oficial. Solo se permite un (1) intento.');
  }

  if (ev.tipo === 'simulacro' && ev.intentosMaximos > 0 && cantidadIntentos >= ev.intentosMaximos) {
    return error_('Has alcanzado el límite máximo de ' + ev.intentosMaximos + ' intentos para este simulacro.');
  }

  if (!ev.estructuraPublica || !ev.estructuraPublica.totalPreguntas) {
    return error_('Esta evaluación aún no tiene preguntas habilitadas.');
  }

  return ok_({
    idEvaluacion: ev.idEvaluacion,
    idCurso: ev.idCurso,
    nombreCurso: campo_(filaCurso, 'nombre'),
    nombre: ev.nombre,
    descripcion: ev.descripcion,
    tipo: ev.tipo,
    tipoEtiqueta: ev.tipoEtiqueta,
    intentosMaximos: ev.intentosMaximos,
    intentosRealizados: cantidadIntentos,
    mejorNotaActual: mejorNota,
    evaluacion: ev.estructuraPublica
  });
}

function buscarIntentoPorEvaluacionYDni_(idEvaluacion, dni) {
  var idEvTarget = texto_(idEvaluacion);
  var dniTarget = normalizarDniParticipante_(dni);
  var filas = tabla_(HOJA_INTENTOS_EVAL_, true).filas;

  for (var i = 0; i < filas.length; i++) {
    var f = filas[i];
    if (
      texto_(campo_(f, 'idEvaluacion')) === idEvTarget &&
      normalizarDniParticipante_(campo_(f, 'dni')) === dniTarget
    ) {
      return f;
    }
  }
  return null;
}

/**
 * Procesa el envío de respuestas de una evaluación en el backend.
 * Protegido mediante bloqueo atómico (CECARD_ATOMICAS_) para evitar duplicados por concurrencia.
 * Garantiza UNA ÚNICA FILA por combinación de idEvaluacion y dni.
 */
function enviarIntentoEvaluacion_(data) {
  var dni = normalizarDniParticipante_(data.dni);
  var idEvaluacion = texto_(data.idEvaluacion);

  if (!esDniParticipanteValido_(dni)) {
    return error_('Ingrese un número de DNI válido.');
  }
  if (!idEvaluacion) {
    return error_('Falta el identificador de la evaluación.');
  }

  // Invalidar caché en memoria para leer el estado exacto bajo el bloqueo
  invalidarTabla_(HOJA_INTENTOS_EVAL_, false);

  var filaEval = buscarFila_(HOJA_EVALUACIONES_, ['idEvaluacion', 'id'], idEvaluacion);
  if (!filaEval) return error_('Evaluación no encontrada.');

  var ev = evaluacionSalida_(filaEval, true);
  if (!ev.esPublicado) return error_('Esta evaluación no está publicada.');

  var filaCurso = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], ev.idCurso);
  if (!filaCurso || !esCursoPublicado_(campo_(filaCurso, 'estado', 'Publicado'))) {
    return error_('El curso asociado no se encuentra activo.');
  }

  if (!ev.disponible) {
    return error_(ev.motivoDisponibilidad || 'La evaluación se encuentra fuera del rango de fechas permitido.');
  }

  if (!ev.estructura) {
    return error_('La evaluación no cuenta con una estructura válida de preguntas.');
  }

  var respuestasRecibidas = data.respuestas;
  if (typeof respuestasRecibidas === 'string') {
    try {
      respuestasRecibidas = JSON.parse(respuestasRecibidas);
    } catch (e) {
      return error_('El formato de las respuestas enviadas no es válido.');
    }
  }
  if (!respuestasRecibidas || typeof respuestasRecibidas !== 'object') {
    return error_('No se recibieron respuestas para calificar.');
  }

  var existente = buscarIntentoPorEvaluacionYDni_(idEvaluacion, dni);
  var intentosPrevios = existente ? (Number(campo_(existente, 'cantidadIntentos')) || 0) : 0;

  // Control de intentos según modalidad
  if (ev.tipo === 'examen' && intentosPrevios >= 1) {
    return error_('Este examen oficial permite un único intento y ya fue registrado anteriormente.');
  }

  if (ev.tipo === 'simulacro' && ev.intentosMaximos > 0 && intentosPrevios >= ev.intentosMaximos) {
    return error_('Ya alcanzaste el número máximo de intentos permitidos (' + ev.intentosMaximos + ') para este simulacro.');
  }

  var calificacion = calificarEvaluacionBackend_(ev.estructura, respuestasRecibidas);
  var notaObtenida = calificacion.nota;
  var ahora = fechaAhora_();
  var nuevoContador = intentosPrevios + 1;
  var mejorNota = notaObtenida;
  var mejoroNota = true;
  var respuestasJson = JSON.stringify(calificacion.respuestasLimpias);

  var estadoIntento = ev.tipo === 'examen'
    ? 'Finalizado'
    : (ev.tipo === 'simulacro' && ev.intentosMaximos > 0 && nuevoContador >= ev.intentosMaximos
      ? 'Intentos agotados'
      : 'Completado');

  if (!existente) {
    var idIntento = id_('INT');
    agregar_(HOJA_INTENTOS_EVAL_, {
      idIntento: idIntento,
      idEvaluacion: idEvaluacion,
      dni: dni,
      nota: mejorNota,
      cantidadIntentos: 1,
      respuestas: respuestasJson,
      fechaPrimerIntento: ahora,
      fechaUltimoIntento: ahora,
      estado: estadoIntento
    });
  } else {
    var notaAlmacenada = Number(campo_(existente, 'nota')) || 0;
    var respuestasAlmacenadas = campo_(existente, 'respuestas');

    if (notaObtenida > notaAlmacenada) {
      mejorNota = notaObtenida;
      mejoroNota = true;
    } else {
      mejorNota = notaAlmacenada;
      mejoroNota = false;
      respuestasJson = respuestasAlmacenadas || respuestasJson;
    }

    actualizarFila_(HOJA_INTENTOS_EVAL_, existente._fila, {
      nota: mejorNota,
      cantidadIntentos: nuevoContador,
      respuestas: respuestasJson,
      fechaUltimoIntento: ahora,
      estado: estadoIntento
    });
  }

  return ok_({
    idEvaluacion: idEvaluacion,
    dni: dni,
    tipo: ev.tipo,
    tipoEtiqueta: ev.tipoEtiqueta,
    notaObtenida: notaObtenida,
    mejorNota: mejorNota,
    mejoroNota: mejoroNota,
    cantidadIntentos: nuevoContador,
    intentosMaximos: ev.intentosMaximos,
    estado: estadoIntento,
    totalPreguntas: calificacion.totalPreguntas,
    detalle: calificacion.detalle
  }, 'Evaluación calificada y registrada correctamente.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ENDPOINTS ADMINISTRATIVOS: CURSOS
   ────────────────────────────────────────────────────────────────────────── */

function getProgramasCapacitacionAdmin_(data) {
  sesionTrabajador_(data, false);
  var mapaDocentes = mapaDocentesPorId_();

  var cursos = tabla_(HOJA_CURSOS_, true)
    .filas
    .map(function(r) { return cursoSalida_(r, mapaDocentes); });

  var recursos = tabla_(HOJA_RECURSOS_, true)
    .filas
    .map(recursoSalida_)
    .sort(function(a, b) { return (a.orden || 999) - (b.orden || 999); });

  var evaluaciones = tabla_(HOJA_EVALUACIONES_, true)
    .filas
    .map(function(r) { return evaluacionSalida_(r, true); });

  var intentos = tabla_(HOJA_INTENTOS_EVAL_, true)
    .filas
    .map(intentoEvaluacionSalida_);

  var docentes = tabla_(HOJA_DOCENTES_, true)
    .filas
    .map(docenteSalida_);

  return ok_({
    cursos: cursos,
    recursos: recursos,
    evaluaciones: evaluaciones,
    intentos: intentos,
    docentes: docentes
  });
}

function crearCursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var nombre = texto_(data.nombre);
  if (!nombre) return error_('Ingrese el nombre del curso.');

  var idDocente = texto_(data.idDocente);
  if (idDocente) {
    var docFila = buscarFila_(HOJA_DOCENTES_, ['Id', 'id'], idDocente);
    if (!docFila) return error_('El docente seleccionado no existe.');
  }

  var fechaInicio = fechaIsoTexto_(data.fechaInicio);
  var fechaFin = fechaIsoTexto_(data.fechaFin);
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    return error_('La fecha de fin no puede ser anterior a la fecha de inicio.');
  }

  var idCurso = id_('CUR');
  var estado = normalizarEstadoCurso_(data.estado, 'Publicado');
  var ahora = fechaAhora_();

  agregar_(HOJA_CURSOS_, {
    idCurso: idCurso,
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    idDocente: idDocente,
    estado: estado,
    fechaInicio: fechaInicio,
    fechaFin: fechaFin,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  });

  historial_(sesion, 'panel-cursos', 'crearCursoAdmin', 'Crear', 'curso', idCurso, nombre, 'Correcto');
  return ok_({ idCurso: idCurso }, 'Curso creado correctamente.');
}

function actualizarCursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idCurso = texto_(data.idCurso || data.id);
  if (!idCurso) return error_('Falta el identificador del curso.');

  tabla_(HOJA_CURSOS_, true);
  var fila = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], idCurso);
  if (!fila) return error_('Curso no encontrado.');

  var nombre = texto_(data.nombre);
  if (!nombre) return error_('Ingrese el nombre del curso.');

  var idDocente = texto_(data.idDocente);
  if (idDocente) {
    var docFila = buscarFila_(HOJA_DOCENTES_, ['Id', 'id'], idDocente);
    if (!docFila) return error_('El docente seleccionado no existe.');
  }

  var fechaInicio = fechaIsoTexto_(data.fechaInicio);
  var fechaFin = fechaIsoTexto_(data.fechaFin);
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    return error_('La fecha de fin no puede ser anterior a la fecha de inicio.');
  }

  var estado = normalizarEstadoCurso_(data.estado, campo_(fila, 'estado', 'Publicado'));

  actualizarFila_(HOJA_CURSOS_, fila._fila, {
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    idDocente: idDocente,
    estado: estado,
    fechaInicio: fechaInicio,
    fechaFin: fechaFin,
    fechaEdicion: fechaAhora_()
  });

  historial_(sesion, 'panel-cursos', 'actualizarCursoAdmin', 'Actualizar', 'curso', idCurso, nombre, 'Correcto');
  return ok_({ idCurso: idCurso }, 'Curso actualizado correctamente.');
}

function cambiarEstadoCursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idCurso = texto_(data.idCurso || data.id);
  if (!idCurso) return error_('Falta el identificador del curso.');

  tabla_(HOJA_CURSOS_, true);
  var fila = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], idCurso);
  if (!fila) return error_('Curso no encontrado.');

  var nuevoEstado = normalizarEstadoCurso_(data.estado, 'Publicado');

  actualizarFila_(HOJA_CURSOS_, fila._fila, {
    estado: nuevoEstado,
    fechaEdicion: fechaAhora_()
  });

  historial_(sesion, 'panel-cursos', 'cambiarEstadoCursoAdmin', 'Cambiar estado', 'curso', idCurso, nuevoEstado, 'Correcto');
  return ok_({ idCurso: idCurso, estado: nuevoEstado }, 'Estado del curso actualizado a ' + nuevoEstado + '.');
}

function eliminarCursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idCurso = texto_(data.idCurso || data.id);
  if (!idCurso) return error_('Falta el identificador del curso.');

  tabla_(HOJA_CURSOS_, true);
  var fila = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], idCurso);
  if (!fila) return error_('Curso no encontrado.');

  var nombre = campo_(fila, 'nombre');
  eliminarFilaSeguro_(HOJA_CURSOS_, fila._fila);

  historial_(sesion, 'panel-cursos', 'eliminarCursoAdmin', 'Eliminar', 'curso', idCurso, nombre, 'Correcto');
  return ok_(null, 'Curso eliminado correctamente.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ENDPOINTS ADMINISTRATIVOS: RECURSOS DEL CURSO
   ────────────────────────────────────────────────────────────────────────── */

function siguienteOrdenRecursoCurso_(idCurso) {
  var target = texto_(idCurso);
  var max = 0;
  tabla_(HOJA_RECURSOS_, true).filas.forEach(function(f) {
    if (texto_(campo_(f, 'idCurso')) !== target) return;
    var o = Number(campo_(f, 'orden')) || 0;
    if (o > max) max = o;
  });
  return max + 1;
}

function guardarArchivoRecursoDrive_(data, idRecurso) {
  return guardarBase64_(
    'recursos',
    data.pdfBase64 || data.archivoBase64,
    data.pdfNombre || data.archivoNombre,
    data.pdfMimeType || data.archivoMimeType || 'application/pdf',
    idRecurso,
    { nombreAlternativo: data.nombre }
  );
}

function crearRecursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idCurso = texto_(data.idCurso);
  var nombre = texto_(data.nombre);
  var tipo = normalizarTipoRecurso_(data.tipo);

  if (!idCurso) return error_('Seleccione el curso al que pertenece el recurso.');
  if (!nombre) return error_('Ingrese el nombre del recurso.');

  var cursoFila = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], idCurso);
  if (!cursoFila) return error_('El curso indicado no existe.');

  var idRecurso = id_('REC');
  var url = texto_(data.url);
  var archivoId = '';

  var tieneArchivo = !!(texto_(data.pdfBase64 || data.archivoBase64) && texto_(data.pdfNombre || data.archivoNombre));

  if (tieneArchivo) {
    var subido = guardarArchivoRecursoDrive_(data, idRecurso);
    url = subido.url;
    archivoId = subido.id;
  }

  if (!url) {
    return error_(
      (tipo === 'Documento' || tipo === 'Material descargable')
        ? 'Adjunte un archivo PDF o indique una URL válida para el recurso.'
        : 'Ingrese una URL válida (http:// o https://) para el recurso.'
    );
  }

  if (!/^https?:\/\/[^\s]+$/i.test(url)) {
    return error_('La URL del recurso debe comenzar con http:// o https://.');
  }

  var orden = siguienteOrdenRecursoCurso_(idCurso);
  var publicado = normalizarPublicado_(data.publicado, 'SI');
  var ahora = fechaAhora_();

  agregar_(HOJA_RECURSOS_, {
    idRecurso: idRecurso,
    idCurso: idCurso,
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    tipo: tipo,
    url: url,
    archivoId: archivoId,
    orden: orden,
    publicado: publicado,
    fechaCreacion: ahora
  });

  var miniatura = tipo === 'Video' ? obtenerOgImageVideo_(url) : '';

  historial_(sesion, 'panel-cursos', 'crearRecursoAdmin', 'Crear', 'recurso', idRecurso, nombre, 'Correcto');
  return ok_({ idRecurso: idRecurso, url: url, archivoId: archivoId, miniatura: miniatura }, 'Recurso creado correctamente.');
}

function actualizarRecursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idRecurso = texto_(data.idRecurso || data.id);
  if (!idRecurso) return error_('Falta el identificador del recurso.');

  tabla_(HOJA_RECURSOS_, true);
  var fila = buscarFila_(HOJA_RECURSOS_, ['idRecurso', 'id'], idRecurso);
  if (!fila) return error_('Recurso no encontrado.');

  var nombre = texto_(data.nombre);
  if (!nombre) return error_('Ingrese el nombre del recurso.');

  var tipo = normalizarTipoRecurso_(data.tipo || campo_(fila, 'tipo'));
  var url = texto_(data.url) || campo_(fila, 'url');
  var archivoId = campo_(fila, 'archivoId');

  var tieneArchivo = !!(texto_(data.pdfBase64 || data.archivoBase64) && texto_(data.pdfNombre || data.archivoNombre));
  if (tieneArchivo) {
    var subido = guardarArchivoRecursoDrive_(data, idRecurso);
    url = subido.url;
    archivoId = subido.id;
  }

  if (!url || !/^https?:\/\/[^\s]+$/i.test(url)) {
    return error_('El recurso debe contar con un archivo o enlace válido (http:// o https://).');
  }

  var cambios = {
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    tipo: tipo,
    url: url,
    archivoId: archivoId,
    publicado: normalizarPublicado_(data.publicado, campo_(fila, 'publicado', 'SI'))
  };

  if (texto_(data.idCurso)) {
    cambios.idCurso = texto_(data.idCurso);
  }

  actualizarFila_(HOJA_RECURSOS_, fila._fila, cambios);

  historial_(sesion, 'panel-cursos', 'actualizarRecursoAdmin', 'Actualizar', 'recurso', idRecurso, nombre, 'Correcto');
  return ok_({ idRecurso: idRecurso, url: url, archivoId: archivoId }, 'Recurso actualizado correctamente.');
}

function cambiarPublicacionRecursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idRecurso = texto_(data.idRecurso || data.id);
  if (!idRecurso) return error_('Falta el identificador del recurso.');

  tabla_(HOJA_RECURSOS_, true);
  var fila = buscarFila_(HOJA_RECURSOS_, ['idRecurso', 'id'], idRecurso);
  if (!fila) return error_('Recurso no encontrado.');

  var publicado = normalizarPublicado_(data.publicado, 'SI');
  actualizarFila_(HOJA_RECURSOS_, fila._fila, {
    publicado: publicado
  });

  historial_(sesion, 'panel-cursos', 'cambiarPublicacionRecursoAdmin', 'Publicar/ocultar', 'recurso', idRecurso, publicado, 'Correcto');
  return ok_({ idRecurso: idRecurso, publicado: publicado }, 'Visibilidad del recurso actualizada.');
}

function actualizarOrdenRecursosAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var ordenes = data.ordenes;

  if (typeof ordenes === 'string') {
    try { ordenes = JSON.parse(ordenes); } catch (e) { return error_('El orden no es JSON válido.'); }
  }
  if (!Array.isArray(ordenes) || !ordenes.length) {
    return error_('Indique la lista de órdenes.');
  }

  var filas = tabla_(HOJA_RECURSOS_, true).filas;
  var mapa = {};
  var vistos = {};

  filas.forEach(function(f) {
    mapa[texto_(campo_(f, ['idRecurso', 'id']))] = f;
  });

  for (var i = 0; i < ordenes.length; i++) {
    var item = ordenes[i];
    var id = item ? texto_(item.id || item.idRecurso) : '';
    var orden = item ? Number(item.orden) : NaN;
    if (!item || !mapa[id] || vistos[id] || !isFinite(orden) || orden < 0) {
      return error_('La lista de recursos contiene un ID u orden inválido.');
    }
    vistos[id] = true;
  }

  ordenes.forEach(function(item) {
    var id = texto_(item.id || item.idRecurso);
    actualizarFila_(HOJA_RECURSOS_, mapa[id]._fila, {
      orden: Number(item.orden)
    });
  });

  historial_(sesion, 'panel-cursos', 'actualizarOrdenRecursosAdmin', 'Reordenar', 'recursos', texto_(data.idCurso), 'Orden actualizado', 'Correcto');
  return ok_(null, 'Orden de recursos guardado.');
}

function eliminarRecursoAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idRecurso = texto_(data.idRecurso || data.id);
  if (!idRecurso) return error_('Falta el identificador del recurso.');

  tabla_(HOJA_RECURSOS_, true);
  var fila = buscarFila_(HOJA_RECURSOS_, ['idRecurso', 'id'], idRecurso);
  if (!fila) return error_('Recurso no encontrado.');

  var nombre = campo_(fila, 'nombre');
  eliminarFilaSeguro_(HOJA_RECURSOS_, fila._fila);

  historial_(sesion, 'panel-cursos', 'eliminarRecursoAdmin', 'Eliminar', 'recurso', idRecurso, nombre, 'Correcto');
  return ok_(null, 'Recurso eliminado.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ENDPOINTS ADMINISTRATIVOS: EVALUACIONES
   ────────────────────────────────────────────────────────────────────────── */

function prepararContenidoEvaluacionGuardar_(data) {
  var modalidad = normalizarModalidadCorreccion_(data.modalidadCorreccion || 'parcial');
  var xml = texto_(data.xmlContenido || data.contenidoXml);
  var raw = texto_(data.contenido);

  if (xml || (raw && raw.indexOf('<') !== -1 && raw.charAt(0) !== '{')) {
    var fuenteXml = xml || raw;
    var parsed = parsearEtiquetasEvaluacion_(fuenteXml, modalidad);
    if (!parsed.valido) {
      return {
        error: 'Error en las etiquetas de la evaluación: ' + parsed.errores.join(' ')
      };
    }
    return {
      json: JSON.stringify(parsed.estructura),
      estructura: parsed.estructura
    };
  }

  if (raw && raw.charAt(0) === '{') {
    try {
      var obj = JSON.parse(raw);
      if (obj && obj.xmlOriginal) {
        var reParsed = parsearEtiquetasEvaluacion_(obj.xmlOriginal, obj.modalidadCorreccion || modalidad);
        if (!reParsed.valido) {
          return { error: 'Error en las etiquetas: ' + reParsed.errores.join(' ') };
        }
        return {
          json: JSON.stringify(reParsed.estructura),
          estructura: reParsed.estructura
        };
      }
      if (obj && Array.isArray(obj.hojas)) {
        return {
          json: JSON.stringify(obj),
          estructura: obj
        };
      }
    } catch (e) {
      return { error: 'El contenido de la evaluación no es válido.' };
    }
  }

  return { error: 'Escriba las etiquetas de la evaluación (<Examen>...</Examen>) antes de guardar.' };
}

function crearEvaluacionAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idCurso = texto_(data.idCurso);
  var nombre = texto_(data.nombre);

  if (!idCurso) return error_('Seleccione el curso al que pertenece la evaluación.');
  if (!nombre) return error_('Ingrese el nombre de la evaluación.');

  var cursoFila = buscarFila_(HOJA_CURSOS_, ['idCurso', 'id'], idCurso);
  if (!cursoFila) return error_('El curso seleccionado no existe.');

  var fechaInicio = fechaIsoTexto_(data.fechaInicio);
  var fechaFin = fechaIsoTexto_(data.fechaFin);
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    return error_('La fecha de fin de la evaluación no puede ser anterior a la fecha de inicio.');
  }

  var prep = prepararContenidoEvaluacionGuardar_(data);
  if (prep.error) return error_(prep.error);

  var tipo = normalizarTipoEvaluacion_(data.tipo);
  var intentosMaxNumber = Number(data.intentosMaximos);
  var intentosMaximos = tipo === 'examen'
    ? 1
    : (tipo === 'test'
      ? 0
      : (isFinite(intentosMaxNumber) && intentosMaxNumber > 0 ? Math.floor(intentosMaxNumber) : 3));

  var creditos = Math.max(0, Number(data.creditosRequeridos) || 0);
  var publicado = normalizarPublicado_(data.publicado, 'SI');
  var idEvaluacion = id_('EVA');
  var ahora = fechaAhora_();

  agregar_(HOJA_EVALUACIONES_, {
    idEvaluacion: idEvaluacion,
    idCurso: idCurso,
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    tipo: tipo,
    contenido: prep.json,
    creditosRequeridos: creditos,
    fechaInicio: fechaInicio,
    fechaFin: fechaFin,
    intentosMaximos: intentosMaximos,
    publicado: publicado,
    fechaCreacion: ahora,
    fechaEdicion: ahora
  });

  historial_(sesion, 'panel-cursos', 'crearEvaluacionAdmin', 'Crear', 'evaluacion', idEvaluacion, nombre, 'Correcto');
  return ok_({ idEvaluacion: idEvaluacion }, 'Evaluación creada correctamente.');
}

function actualizarEvaluacionAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idEvaluacion = texto_(data.idEvaluacion || data.id);
  if (!idEvaluacion) return error_('Falta el identificador de la evaluación.');

  tabla_(HOJA_EVALUACIONES_, true);
  var fila = buscarFila_(HOJA_EVALUACIONES_, ['idEvaluacion', 'id'], idEvaluacion);
  if (!fila) return error_('Evaluación no encontrada.');

  var nombre = texto_(data.nombre);
  if (!nombre) return error_('Ingrese el nombre de la evaluación.');

  var fechaInicio = fechaIsoTexto_(data.fechaInicio);
  var fechaFin = fechaIsoTexto_(data.fechaFin);
  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    return error_('La fecha de fin no puede ser anterior a la fecha de inicio.');
  }

  var prep = prepararContenidoEvaluacionGuardar_(data);
  if (prep.error) return error_(prep.error);

  var tipo = normalizarTipoEvaluacion_(data.tipo || campo_(fila, 'tipo'));
  var intentosMaxNumber = Number(data.intentosMaximos);
  var intentosMaximos = tipo === 'examen'
    ? 1
    : (tipo === 'test'
      ? 0
      : (isFinite(intentosMaxNumber) && intentosMaxNumber > 0 ? Math.floor(intentosMaxNumber) : 3));

  var creditos = Math.max(0, Number(data.creditosRequeridos) || 0);
  var publicado = normalizarPublicado_(data.publicado, campo_(fila, 'publicado', 'SI'));

  var cambios = {
    nombre: nombre,
    descripcion: texto_(data.descripcion),
    tipo: tipo,
    contenido: prep.json,
    creditosRequeridos: creditos,
    fechaInicio: fechaInicio,
    fechaFin: fechaFin,
    intentosMaximos: intentosMaximos,
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  };

  if (texto_(data.idCurso)) {
    cambios.idCurso = texto_(data.idCurso);
  }

  actualizarFila_(HOJA_EVALUACIONES_, fila._fila, cambios);

  historial_(sesion, 'panel-cursos', 'actualizarEvaluacionAdmin', 'Actualizar', 'evaluacion', idEvaluacion, nombre, 'Correcto');
  return ok_({ idEvaluacion: idEvaluacion }, 'Evaluación actualizada correctamente.');
}

function cambiarPublicacionEvaluacionAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idEvaluacion = texto_(data.idEvaluacion || data.id);
  if (!idEvaluacion) return error_('Falta el identificador de la evaluación.');

  tabla_(HOJA_EVALUACIONES_, true);
  var fila = buscarFila_(HOJA_EVALUACIONES_, ['idEvaluacion', 'id'], idEvaluacion);
  if (!fila) return error_('Evaluación no encontrada.');

  var publicado = normalizarPublicado_(data.publicado, 'SI');
  actualizarFila_(HOJA_EVALUACIONES_, fila._fila, {
    publicado: publicado,
    fechaEdicion: fechaAhora_()
  });

  historial_(sesion, 'panel-cursos', 'cambiarPublicacionEvaluacionAdmin', 'Publicar/ocultar', 'evaluacion', idEvaluacion, publicado, 'Correcto');
  return ok_({ idEvaluacion: idEvaluacion, publicado: publicado }, 'Publicación de la evaluación actualizada.');
}

function eliminarEvaluacionAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idEvaluacion = texto_(data.idEvaluacion || data.id);
  if (!idEvaluacion) return error_('Falta el identificador de la evaluación.');

  tabla_(HOJA_EVALUACIONES_, true);
  var fila = buscarFila_(HOJA_EVALUACIONES_, ['idEvaluacion', 'id'], idEvaluacion);
  if (!fila) return error_('Evaluación no encontrada.');

  var nombre = campo_(fila, 'nombre');
  eliminarFilaSeguro_(HOJA_EVALUACIONES_, fila._fila);

  historial_(sesion, 'panel-cursos', 'eliminarEvaluacionAdmin', 'Eliminar', 'evaluacion', idEvaluacion, nombre, 'Correcto');
  return ok_(null, 'Evaluación eliminada.');
}

/* ──────────────────────────────────────────────────────────────────────────
   ENDPOINTS ADMINISTRATIVOS: CONSULTA Y ELIMINACIÓN DE RESULTADOS / INTENTOS
   ────────────────────────────────────────────────────────────────────────── */

function getIntentosEvaluacionAdmin_(data) {
  sesionTrabajador_(data, false);

  var cursosMap = {};
  tabla_(HOJA_CURSOS_, true).filas.forEach(function(r) {
    var idC = campo_(r, ['idCurso', 'id']);
    cursosMap[idC] = campo_(r, 'nombre');
  });

  var evalsMap = {};
  tabla_(HOJA_EVALUACIONES_, true).filas.forEach(function(r) {
    var idE = campo_(r, ['idEvaluacion', 'id']);
    var idC = campo_(r, 'idCurso');
    evalsMap[idE] = {
      idEvaluacion: idE,
      idCurso: idC,
      nombreCurso: cursosMap[idC] || 'Curso no disponible',
      nombreEvaluacion: campo_(r, 'nombre'),
      tipo: normalizarTipoEvaluacion_(campo_(r, 'tipo')),
      tipoEtiqueta: etiquetaTipoEvaluacion_(campo_(r, 'tipo'))
    };
  });

  var intentos = tabla_(HOJA_INTENTOS_EVAL_, true)
    .filas
    .map(function(r) {
      var item = intentoEvaluacionSalida_(r);
      var infoEv = evalsMap[item.idEvaluacion] || {};
      item.idCurso = infoEv.idCurso || '';
      item.nombreCurso = infoEv.nombreCurso || '—';
      item.nombreEvaluacion = infoEv.nombreEvaluacion || '—';
      item.tipoEvaluacion = infoEv.tipo || 'test';
      item.tipoEtiqueta = infoEv.tipoEtiqueta || 'Test';
      return item;
    });

  return ok_(intentos);
}

/**
 * Elimina el registro completo de un participante para una evaluación específica.
 * No permite modificar notas manualmente; elimina nota, contador y respuestas
 * liberando la participación para que el usuario pueda comenzar nuevamente.
 */
function eliminarIntentoEvaluacionAdmin_(data) {
  var sesion = sesionTrabajador_(data, false);
  var idIntento = texto_(data.idIntento || data.id);
  var idEvaluacion = texto_(data.idEvaluacion);
  var dni = normalizarDniParticipante_(data.dni);

  tabla_(HOJA_INTENTOS_EVAL_, true);
  var filas = tabla_(HOJA_INTENTOS_EVAL_, true).filas;
  var objetivo = null;

  for (var i = 0; i < filas.length; i++) {
    var f = filas[i];
    var fId = texto_(campo_(f, ['idIntento', 'id']));
    var fEval = texto_(campo_(f, 'idEvaluacion'));
    var fDni = normalizarDniParticipante_(campo_(f, 'dni'));

    if (idIntento && fId === idIntento) {
      if (idEvaluacion && fEval !== idEvaluacion) continue;
      if (dni && fDni !== dni) continue;
      objetivo = f;
      break;
    } else if (!idIntento && idEvaluacion && dni && fEval === idEvaluacion && fDni === dni) {
      objetivo = f;
      break;
    }
  }

  if (!objetivo) {
    return error_('No se encontró el registro del participante para la evaluación seleccionada.');
  }

  var dniEliminado = normalizarDniParticipante_(campo_(objetivo, 'dni'));
  var evalEliminada = texto_(campo_(objetivo, 'idEvaluacion'));

  eliminarFilaSeguro_(HOJA_INTENTOS_EVAL_, objetivo._fila);

  historial_(
    sesion,
    'panel-cursos',
    'eliminarIntentoEvaluacionAdmin',
    'Reiniciar participación',
    'intentoEvaluacion',
    evalEliminada + ':' + dniEliminado,
    'DNI ' + dniEliminado + ' en evaluación ' + evalEliminada,
    'Correcto'
  );

  return ok_(
    { idEvaluacion: evalEliminada, dni: dniEliminado },
    'Registro eliminado. El participante con DNI ' + dniEliminado + ' puede realizar nuevamente la evaluación.'
  );
}
