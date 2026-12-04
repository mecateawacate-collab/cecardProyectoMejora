// Modelos, utilidades de Open Graph, parser seguro de etiquetas <Examen>, resaltador y simulador de puntuación.

const OG_CACHE_CURSOS = new Map();

const REGLAS_SINTAXIS_CHATBOT = `Genera una evaluación utilizando EXCLUSIVAMENTE la siguiente sintaxis de etiquetas XML de CECARD:

1. Etiquetas raíz alternativas (debes elegir UNA sola como contenedor principal de toda la evaluación):
   - <examen> ... </examen>: Para una evaluación formal (deshabilita selección y copia de texto en la interfaz del participante).
   - <test> ... </test>: Para una evaluación educativa o de práctica (permite al participante seleccionar y copiar el texto para investigar y aprender).

2. Etiquetas internas permitidas (sensibles a la jerarquía):
   - <Hoja> ... </Hoja>: Agrupación visual de preguntas directamente dentro de <examen> o <test>. Puede haber una o varias hojas.
   - <Pregunta tipo="MODALIDAD"> ... </Pregunta>: Definición de cada pregunta dentro de <Hoja>.
   - <Encabezado> ... </Encabezado>: Enunciado de la pregunta dentro de <Pregunta>.
   - <Opcion correcta="true|false"> ... </Opcion>: Alternativa de respuesta dentro de <Pregunta>.

3. Modalidades permitidas en el atributo tipo de <Pregunta>:
   - tipo="unica": Selección de una sola alternativa (exactamente 1 opción debe tener correcta="true" y mínimo 2 opciones).
   - tipo="multiple": Selección de varias alternativas (al menos 1 opción debe tener correcta="true" y mínimo 2 opciones).
   - tipo="verdaderoFalso": Pregunta de Verdadero o Falso (exactamente 2 opciones, donde una es correcta="true" y otra correcta="false").

4. Restricciones estrictas:
   - No utilices etiquetas HTML adicionales (<p>, <b>, <br>, etc.) ni texto fuera de las etiquetas indicadas.
   - Toda etiqueta abierta debe cerrarse en el orden correspondiente.

Ejemplo con <examen>:
<examen>
    <Hoja>
        <Pregunta tipo="unica">
            <Encabezado>
                ¿Cuál es la finalidad de la conciliación?
            </Encabezado>

            <Opcion correcta="true">
                Resolver conflictos mediante acuerdos.
            </Opcion>

            <Opcion correcta="false">
                Imponer sentencias judiciales.
            </Opcion>
        </Pregunta>
    </Hoja>
</examen>

Ejemplo con <test>:
<test>
    <Hoja>
        <Pregunta tipo="unica">
            <Encabezado>
                ¿Cuál es la finalidad de la conciliación?
            </Encabezado>

            <Opcion correcta="true">
                Resolver conflictos mediante acuerdos.
            </Opcion>

            <Opcion correcta="false">
                Imponer sentencias judiciales.
            </Opcion>
        </Pregunta>
    </Hoja>
</test>`;

function extraerMiniaturaDirectaCurso(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch && ytMatch[1]) return `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  if (raw.includes('drive.google.com')) {
    const mFile = raw.match(/\/file\/d\/([^/?#]+)/);
    if (mFile && mFile[1]) return `https://drive.google.com/thumbnail?id=${mFile[1]}&sz=w800`;
    const mOpen = raw.match(/[?&]id=([^&]+)/);
    if (mOpen && mOpen[1]) return `https://drive.google.com/thumbnail?id=${mOpen[1]}&sz=w800`;
  }
  const dmMatch = raw.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([A-Za-z0-9]+)/i);
  if (dmMatch && dmMatch[1]) return `https://www.dailymotion.com/thumbnail/video/${dmMatch[1]}`;
  return '';
}

function obtenerMiniaturaVideoRecurso(link, ogBackend = '') {
  const b = String(ogBackend ?? '').trim();
  if (b) return b;
  const raw = String(link ?? '').trim();
  if (!raw) return '';
  const dir = extraerMiniaturaDirectaCurso(raw);
  if (dir) return dir;
  if (OG_CACHE_CURSOS.has(raw)) return OG_CACHE_CURSOS.get(raw) || '';
  try {
    const cached = sessionStorage.getItem(`cecard_og_${raw}`);
    if (cached) {
      OG_CACHE_CURSOS.set(raw, cached);
      return cached;
    }
  } catch { /* ignore */ }
  return '';
}

async function resolverOgImageRecursoCliente(link) {
  const raw = String(link ?? '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return '';
  const existente = obtenerMiniaturaVideoRecurso(raw);
  if (existente) return existente;
  try {
    const resp = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(raw)}`);
    if (resp.ok) {
      const json = await resp.json();
      const imgUrl = String(json?.data?.image?.url || json?.data?.logo?.url || '').trim();
      if (imgUrl) {
        OG_CACHE_CURSOS.set(raw, imgUrl);
        try { sessionStorage.setItem(`cecard_og_${raw}`, imgUrl); } catch { /* ignore */ }
        return imgUrl;
      }
    }
  } catch { /* ignore */ }
  try {
    const resp2 = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(raw)}`);
    if (resp2.ok) {
      const json2 = await resp2.json();
      const thumb = String(json2?.thumbnail_url || '').trim();
      if (thumb) {
        OG_CACHE_CURSOS.set(raw, thumb);
        try { sessionStorage.setItem(`cecard_og_${raw}`, thumb); } catch { /* ignore */ }
        return thumb;
      }
    }
  } catch { /* ignore */ }
  return '';
}

function decodificarTextoXml(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function extraerAtributoXml(attrStr, nombreAttr) {
  if (!attrStr) return '';
  const regex = new RegExp(`\\b${nombreAttr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`]+))', 'i');
  const m = String(attrStr).match(regex);
  if (!m) return '';
  return String(m[1] ?? m[2] ?? m[3] ?? '').trim();
}

function validarAtributosTag(attrStr, permitidos, tagName, errores) {
  if (!attrStr || !String(attrStr).trim()) return;
  const limpio = String(attrStr).trim();
  const regex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/g;
  const resto = limpio.replace(regex, '').trim();
  if (resto.length > 0) {
    errores.push(`Atributo mal formado en <${tagName}>: "${resto}".`);
  }
  let m;
  regex.lastIndex = 0;
  while ((m = regex.exec(limpio)) !== null) {
    const attr = m[1].toLowerCase();
    if (!permitidos.includes(attr)) {
      errores.push(`Atributo no permitido "${m[1]}" en <${tagName}>.`);
    }
  }
}

/**
 * Parser controlado de etiquetas XML de evaluación en el cliente.
 * No usa innerHTML con contenido no confiable.
 */
function parsearXmlEvaluacionCliente(xmlRaw, modalidadCorreccion = 'parcial') {
  const codigo = String(xmlRaw ?? '').trim();
  const errores = [];
  const incompletas = [];

  if (!codigo) {
    return {
      valido: false,
      vacio: true,
      errores: [],
      incompletas: [],
      estructura: {
        etiquetaRaiz: '',
        modalidadCorreccion,
        totalPreguntas: 0,
        puntajeTotal: 100,
        puntajePorPregunta: 0,
        hojas: []
      }
    };
  }

  const sinComentarios = codigo.replace(/<!--[\s\S]*?-->/g, '');
  const tokenRegex = /<\/?([a-zA-Z0-9_:-]+)([^>]*)>|([^<]+)/g;
  const pila = [];
  let raiz = null;
  let examenConteo = 0;
  let match;

  while ((match = tokenRegex.exec(sinComentarios)) !== null) {
    const fullToken = match[0];
    const tagNameRaw = match[1];
    const attrRaw = match[2] || '';
    const textNode = match[3];

    if (textNode !== undefined) {
      const limpio = textNode.trim();
      if (!limpio) continue;
      if (!pila.length) {
        errores.push(`Texto fuera de la etiqueta raíz (<examen> o <test>): "${limpio.slice(0, 35)}".`);
        continue;
      }
      const actual = pila[pila.length - 1];
      if (actual.tag === 'encabezado' || actual.tag === 'opcion') {
        actual.texto += (actual.texto ? ' ' : '') + decodificarTextoXml(limpio);
      } else {
        errores.push(`Texto suelto dentro de <${actual.tagOriginal}>: "${limpio.slice(0, 35)}".`);
      }
      continue;
    }

    const esCierre = fullToken.startsWith('</');
    const esAutoCerrado = /\/\s*>$/.test(fullToken);
    const tagNorm = String(tagNameRaw || '').toLowerCase();
    const permitidas = ['examen', 'test', 'hoja', 'pregunta', 'encabezado', 'opcion'];

    if (!permitidas.includes(tagNorm)) {
      errores.push(`Etiqueta no reconocida: <${tagNameRaw}>.`);
      continue;
    }
    if (esAutoCerrado) {
      errores.push(`La etiqueta <${tagNameRaw}> no debe ser autocerrada.`);
      continue;
    }

    if (!esCierre) {
      const padre = pila.length ? pila[pila.length - 1] : null;
      if (tagNorm === 'examen' || tagNorm === 'test') {
        examenConteo++;
        if (examenConteo > 1 || padre) {
          errores.push('Solo puede existir una única etiqueta raíz (<examen> o <test>).');
          continue;
        }
        validarAtributosTag(attrRaw, ['correccion', 'modalidad'], tagNameRaw, errores);
        raiz = { tag: tagNorm, etiquetaRaiz: tagNorm, tagOriginal: tagNameRaw, hojas: [] };
        pila.push(raiz);
      } else if (tagNorm === 'hoja') {
        if (!padre || (padre.tag !== 'examen' && padre.tag !== 'test')) {
          errores.push('<Hoja> debe colocarse directamente dentro de <examen> o <test>.');
          continue;
        }
        validarAtributosTag(attrRaw, ['titulo', 'nombre'], 'Hoja', errores);
        const titulo = extraerAtributoXml(attrRaw, 'titulo') || extraerAtributoXml(attrRaw, 'nombre') || '';
        const hoja = {
          tag: 'hoja',
          tagOriginal: tagNameRaw,
          idHoja: `H${padre.hojas.length + 1}`,
          titulo: decodificarTextoXml(titulo),
          preguntas: []
        };
        padre.hojas.push(hoja);
        pila.push(hoja);
      } else if (tagNorm === 'pregunta') {
        if (!padre || padre.tag !== 'hoja') {
          errores.push('<Pregunta> debe estar dentro de una <Hoja>.');
          continue;
        }
        validarAtributosTag(attrRaw, ['tipo', 'correccion'], 'Pregunta', errores);
        const tipoRaw = extraerAtributoXml(attrRaw, 'tipo');
        const tipoNorm = tipoRaw.toLowerCase();
        let tipoFinal = 'unica';
        if (!tipoNorm) {
          errores.push(`Una <Pregunta> en ${padre.idHoja} no tiene atributo tipo="unica|multiple|verdaderoFalso".`);
        } else if (!['unica', 'multiple', 'verdaderofalso'].includes(tipoNorm)) {
          errores.push(`Modalidad de pregunta inválida "${tipoRaw}". Usa "unica", "multiple" o "verdaderoFalso".`);
        } else {
          tipoFinal = tipoNorm === 'verdaderofalso' ? 'verdaderoFalso' : tipoNorm;
        }
        const preg = {
          tag: 'pregunta',
          tagOriginal: tagNameRaw,
          tipo: tipoFinal,
          encabezado: '',
          tieneEncabezado: false,
          opciones: []
        };
        padre.preguntas.push(preg);
        pila.push(preg);
      } else if (tagNorm === 'encabezado') {
        if (!padre || padre.tag !== 'pregunta') {
          errores.push('<Encabezado> debe estar dentro de <Pregunta>.');
          continue;
        }
        if (padre.tieneEncabezado) {
          errores.push('Una <Pregunta> tiene más de un <Encabezado>.');
        }
        validarAtributosTag(attrRaw, [], 'Encabezado', errores);
        padre.tieneEncabezado = true;
        pila.push({ tag: 'encabezado', tagOriginal: tagNameRaw, texto: '', preguntaRef: padre });
      } else if (tagNorm === 'opcion') {
        if (!padre || padre.tag !== 'pregunta') {
          errores.push('<Opcion> debe estar dentro de <Pregunta>.');
          continue;
        }
        validarAtributosTag(attrRaw, ['correcta'], 'Opcion', errores);
        const corr = extraerAtributoXml(attrRaw, 'correcta').toLowerCase();
        if (corr !== 'true' && corr !== 'false') {
          errores.push('Toda <Opcion> debe especificar correcta="true" o correcta="false".');
        }
        pila.push({
          tag: 'opcion',
          tagOriginal: tagNameRaw,
          correcta: corr === 'true',
          texto: '',
          preguntaRef: padre
        });
      }
    } else {
      if (!pila.length) {
        errores.push(`Etiqueta de cierre sin apertura: </${tagNameRaw}>.`);
        continue;
      }
      const tope = pila[pila.length - 1];
      if (tope.tag !== tagNorm) {
        errores.push(`Se esperaba cerrar </${tope.tagOriginal}> pero se encontró </${tagNameRaw}>.`);
        continue;
      }
      pila.pop();
      if (tope.tag === 'encabezado' && tope.preguntaRef) {
        tope.preguntaRef.encabezado = tope.texto.trim();
      } else if (tope.tag === 'opcion' && tope.preguntaRef) {
        tope.preguntaRef.opciones.push({
          idOpcion: `O${tope.preguntaRef.opciones.length + 1}`,
          texto: tope.texto.trim(),
          correcta: Boolean(tope.correcta)
        });
      }
    }
  }

  if (pila.length > 0) {
    pila.forEach(abierta => {
      errores.push(`Etiqueta abierta sin cerrar: <${abierta.tagOriginal}>.`);
    });
  }

  if (!raiz) {
    errores.push('Falta la etiqueta raíz contenedora (<examen> o <test>).');
    return {
      valido: false,
      vacio: false,
      errores,
      incompletas,
      estructura: {
        etiquetaRaiz: '',
        modalidadCorreccion,
        totalPreguntas: 0,
        puntajeTotal: 100,
        puntajePorPregunta: 0,
        hojas: []
      }
    };
  }

  if (!raiz.hojas.length) {
    errores.push(`La etiqueta <${raiz.etiquetaRaiz}> no contiene ninguna <Hoja>.`);
  }

  let contadorPreguntas = 0;

  raiz.hojas.forEach((hoja, hIdx) => {
    if (!hoja.preguntas.length) {
      incompletas.push(`La Hoja #${hIdx + 1} aún no tiene preguntas.`);
      errores.push(`La Hoja #${hIdx + 1} está vacía.`);
    }
    hoja.preguntas.forEach(p => {
      contadorPreguntas++;
      p.idPregunta = `P${contadorPreguntas}`;
      p.numero = contadorPreguntas;
      p.incompleta = false;
      p.motivosIncompleta = [];

      if (!p.encabezado) {
        p.incompleta = true;
        p.motivosIncompleta.push('Sin enunciado en <Encabezado>');
        incompletas.push(`Pregunta #${contadorPreguntas}: falta el enunciado.`);
        errores.push(`Pregunta #${contadorPreguntas}: <Encabezado> vacío.`);
      }

      const numCorrectas = p.opciones.filter(o => o.correcta).length;

      if (p.tipo === 'verdaderoFalso') {
        if (p.opciones.length !== 2) {
          p.incompleta = true;
          p.motivosIncompleta.push('Requiere exactamente 2 opciones (Verdadero / Falso)');
          incompletas.push(`Pregunta #${contadorPreguntas} (verdaderoFalso): tiene ${p.opciones.length} opción(es), requiere 2.`);
          errores.push(`Pregunta #${contadorPreguntas} (verdaderoFalso): debe tener exactamente 2 etiquetas <Opcion>.`);
        }
        if (numCorrectas !== 1) {
          p.incompleta = true;
          p.motivosIncompleta.push('Requiere 1 opción correcta="true"');
          errores.push(`Pregunta #${contadorPreguntas} (verdaderoFalso): debe tener exactamente 1 opción correcta.`);
        }
      } else if (p.tipo === 'unica') {
        if (p.opciones.length < 2) {
          p.incompleta = true;
          p.motivosIncompleta.push('Mínimo 2 opciones');
          incompletas.push(`Pregunta #${contadorPreguntas} (unica): requiere al menos 2 opciones.`);
          errores.push(`Pregunta #${contadorPreguntas} (unica): debe tener al menos 2 opciones.`);
        }
        if (numCorrectas !== 1) {
          p.incompleta = true;
          p.motivosIncompleta.push(`Tiene ${numCorrectas} correcta(s), requiere exactamente 1`);
          incompletas.push(`Pregunta #${contadorPreguntas} (unica): debe tener 1 sola opción correcta.`);
          errores.push(`Pregunta #${contadorPreguntas} (unica): debe tener exactamente 1 opción con correcta="true".`);
        }
      } else if (p.tipo === 'multiple') {
        if (p.opciones.length < 2) {
          p.incompleta = true;
          p.motivosIncompleta.push('Mínimo 2 opciones');
          incompletas.push(`Pregunta #${contadorPreguntas} (multiple): requiere al menos 2 opciones.`);
          errores.push(`Pregunta #${contadorPreguntas} (multiple): debe tener al menos 2 opciones.`);
        }
        if (numCorrectas < 1) {
          p.incompleta = true;
          p.motivosIncompleta.push('Sin opciones marcadas como correcta="true"');
          incompletas.push(`Pregunta #${contadorPreguntas} (multiple): marca al menos 1 opción correcta.`);
          errores.push(`Pregunta #${contadorPreguntas} (multiple): debe tener al menos 1 opción correcta.`);
        }
      }

      p.opciones.forEach((op, oIdx) => {
        if (!op.texto) {
          p.incompleta = true;
          p.motivosIncompleta.push(`Opción #${oIdx + 1} vacía`);
          incompletas.push(`Pregunta #${contadorPreguntas}: la opción #${oIdx + 1} no tiene texto.`);
          errores.push(`Pregunta #${contadorPreguntas}, Opción #${oIdx + 1}: texto vacío.`);
        }
      });
    });
  });

  if (contadorPreguntas === 0) {
    errores.push('Agrega al menos una <Pregunta> dentro de <Hoja>.');
  }

  const puntajePorPregunta = contadorPreguntas > 0
    ? Math.round((100 / contadorPreguntas) * 100) / 100
    : 0;

  const hojas = raiz.hojas.map((h, idx) => ({
    idHoja: h.idHoja,
    numero: idx + 1,
    titulo: h.titulo || `Hoja ${idx + 1}`,
    preguntas: h.preguntas.map(p => ({
      idPregunta: p.idPregunta,
      numero: p.numero,
      tipo: p.tipo,
      encabezado: p.encabezado,
      puntaje: puntajePorPregunta,
      incompleta: p.incompleta,
      motivosIncompleta: p.motivosIncompleta,
      opciones: p.opciones
    }))
  }));

  return {
    valido: errores.length === 0,
    vacio: false,
    errores,
    incompletas,
    estructura: {
      version: 1,
      etiquetaRaiz: raiz.etiquetaRaiz || 'examen',
      modalidadCorreccion: modalidadCorreccion === 'estricta' ? 'estricta' : 'parcial',
      totalPreguntas: contadorPreguntas,
      puntajeTotal: 100,
      puntajePorPregunta,
      xmlOriginal: codigo,
      hojas
    }
  };
}

/**
 * Resaltador de sintaxis seguro para las etiquetas XML del editor.
 * Escapa primero cualquier carácter especial y luego colorea tokens XML.
 */
function resaltarSintaxisXmlEvaluacion(codigoRaw) {
  const escapado = safe(String(codigoRaw ?? ''));
  return escapado.replace(
    /(&lt;\/?)([a-zA-Z0-9_:-]+)((?:\s+[a-zA-Z0-9_:-]+\s*=\s*(?:&quot;[^&]*&quot;|&#39;[^&]*&#39;))*)\s*(\/?&gt;)/g,
    (_, openBracket, tagName, attrs, closeBracket) => {
      const tagLower = tagName.toLowerCase();
      const esValida = ['examen', 'test', 'hoja', 'pregunta', 'encabezado', 'opcion'].includes(tagLower);
      const tagClass = esValida ? `cc-hl-tag cc-hl-tag-${tagLower === 'test' ? 'examen' : tagLower}` : 'cc-hl-tag-invalid';
      const attrsHighlighted = attrs.replace(
        /([a-zA-Z0-9_:-]+)(\s*=\s*)(&quot;[^&]*&quot;|&#39;[^&]*&#39;)/g,
        '<span class="cc-hl-attr">$1</span>$2<span class="cc-hl-val">$3</span>'
      );
      return `<span class="cc-hl-punct">${openBracket}</span><span class="${tagClass}">${tagName}</span>${attrsHighlighted}<span class="cc-hl-punct">${closeBracket}</span>`;
    }
  );
}

/**
 * Simulador de calificación en el editor (para el modo "Probar evaluación" del trabajador).
 */
function simularCalificacionEditor(estructura, respuestasPrueba, modalidadOverride) {
  const modalidad = (modalidadOverride || estructura?.modalidadCorreccion || 'parcial') === 'estricta' ? 'estricta' : 'parcial';
  const preguntas = [];
  (estructura?.hojas || []).forEach(h => {
    (h.preguntas || []).forEach(p => preguntas.push(p));
  });
  if (!preguntas.length) {
    return { nota: 0, modalidad, detalle: [] };
  }

  const puntosPregunta = 100 / preguntas.length;
  let suma = 0;
  const detalle = [];

  preguntas.forEach(p => {
    const sel = Array.isArray(respuestasPrueba?.[p.idPregunta]) ? respuestasPrueba[p.idPregunta] : [];
    const opcionesMap = {};
    let totalCorrectas = 0;
    let totalIncorrectas = 0;
    (p.opciones || []).forEach(o => {
      opcionesMap[o.idOpcion] = Boolean(o.correcta);
      if (o.correcta) totalCorrectas++;
      else totalIncorrectas++;
    });

    let aciertos = 0;
    let errores = 0;
    sel.forEach(idOp => {
      if (opcionesMap[idOp]) aciertos++;
      else errores++;
    });

    let proporcion = 0;
    if (p.tipo === 'unica' || p.tipo === 'verdaderoFalso') {
      proporcion = (aciertos === 1 && errores === 0) ? 1 : 0;
    } else if (modalidad === 'estricta') {
      proporcion = (aciertos === totalCorrectas && errores === 0 && totalCorrectas > 0) ? 1 : 0;
    } else if (totalCorrectas > 0) {
      const penalizacion = totalIncorrectas > 0 ? (errores / totalCorrectas) : errores;
      proporcion = Math.max(0, (aciertos / totalCorrectas) - penalizacion);
    }

    const pts = puntosPregunta * proporcion;
    suma += pts;
    detalle.push({
      idPregunta: p.idPregunta,
      numero: p.numero,
      puntosObtenidos: Math.round(pts * 100) / 100,
      puntosMaximos: Math.round(puntosPregunta * 100) / 100,
      estado: proporcion === 1 ? 'correcta' : proporcion > 0 ? 'parcial' : 'incorrecta'
    });
  });

  return {
    nota: Math.min(100, Math.max(0, Math.round(suma * 100) / 100)),
    modalidad,
    detalle
  };
}

function reconstruirXmlDesdeEstructura(estructura) {
  if (!estructura) return '';
  if (estructura.xmlOriginal && String(estructura.xmlOriginal).trim()) {
    return String(estructura.xmlOriginal).trim();
  }
  if (!Array.isArray(estructura.hojas) || !estructura.hojas.length) {
    return '';
  }
  const raizTag = String(estructura.etiquetaRaiz || 'examen').toLowerCase() === 'test' ? 'test' : 'examen';
  const lineas = [`<${raizTag}>`, ''];
  estructura.hojas.forEach(h => {
    lineas.push('    <Hoja>', '');
    (h.preguntas || []).forEach(p => {
      lineas.push(`        <Pregunta tipo="${p.tipo || 'unica'}">`, '');
      lineas.push('            <Encabezado>');
      lineas.push(`                ${p.encabezado || ''}`);
      lineas.push('            </Encabezado>', '');
      (p.opciones || []).forEach(o => {
        lineas.push(`            <Opcion correcta="${o.correcta ? 'true' : 'false'}">`);
        lineas.push(`                ${o.texto || ''}`);
        lineas.push('            </Opcion>', '');
      });
      lineas.push('        </Pregunta>', '');
    });
    lineas.push('    </Hoja>', '');
  });
  lineas.push(`</${raizTag}>`);
  return lineas.join('\n');
}
