function notificacionArchivosPorId_(permitidos) {
  var mapa = {};

  tabla_(CECARD_CONFIG.HOJAS.NOTIFICACION_ARCHIVOS, true).filas.forEach(function(r) {
    var id = campo_(r, 'idNotificacion');
    if (!id || (permitidos && !permitidos[id])) return;

    if (!mapa[id]) mapa[id] = [];

    mapa[id].push({
      idArchivoNotificacion: campo_(r, 'idArchivoNotificacion'),
      idRegistro: campo_(r, 'idRegistro'),
      tipoArchivo: campo_(r, 'tipoArchivo'),
      nombre: campo_(r, 'nombre'),
      url: campo_(r, 'url'),
      orden: campo_(r, 'orden')
    });
  });

  Object.keys(mapa).forEach(function(id) {
    mapa[id].sort(function(a, b) {
      return Number(a.orden || 0) - Number(b.orden || 0);
    });
  });

  return mapa;
}

function notificacionAdminSalida_(r, archivos) {
  var id = campo_(r, 'idNotificacion') || ('LEGACY-NOT-' + r._fila);
  var lista = (archivos || []).slice();
  var documento = campo_(r, 'documento');

  if (!lista.length && documento) {
    lista.push({
      idArchivoNotificacion: '',
      idRegistro: campo_(r, 'idRegistro'),
      tipoArchivo: 'Documento',
      nombre: 'Documento notificado',
      url: documento,
      orden: 1
    });
  }

  return {
    idNotificacion: id,
    fecha: campo_(r, 'fecha'),
    idExpediente: campo_(r, 'idExpediente'),
    idRegistro: campo_(r, 'idRegistro'),
    destinatario: campo_(r, 'destinatario', 'Ambos'),
    asunto: campo_(r, 'asunto'),
    mensaje: campo_(r, 'mensaje'),
    documento: documento,
    creador: campo_(r, 'creador'),
    estado: campo_(r, 'estado', 'No leida'),
    fechaLectura: campo_(r, 'fechaLectura'),
    correoDemandanteUsado: campo_(r, 'correoDemandanteUsado'),
    correoDemandadoUsado: campo_(r, 'correoDemandadoUsado'),
    cantidadArchivos: campo_(r, 'cantidadArchivos', lista.length),
    detalleEnvioCorreo: campo_(r, 'detalleEnvioCorreo'),
    correoEnviado: campo_(r, 'correoEnviado') ? si_(campo_(r, 'correoEnviado')) : (campo_(r, 'detalleEnvioCorreo') ? !/^(no enviado|sin env[ií]o|sin correo)/i.test(campo_(r, 'detalleEnvioCorreo').trim()) : false),
    archivos: lista
  };
}

function registroAdminSalida_(r, notificaciones) {
  var idExpediente = campo_(r, ['idExpediente', 'id_expediente']);
  var nroExpediente = campo_(r, ['nroExpediente', 'expediente']);
  var emisor = campo_(r, ['emisor', 'parte', 'parte que presenta el documento']);
  var receptor = campo_(r, ['receptor', 'destinatario']);

  return {
    idRegistro: campo_(r, 'idRegistro'),
    rowNumber: r._fila,
    fechaEnvio: campo_(r, ['fechaEnvio', 'fecha de envio']),
    idExpediente: idExpediente,
    id_expediente: idExpediente,
    nroExpediente: nroExpediente,
    expediente: nroExpediente,
    anio: campo_(r, 'anio'),
    tipo: campo_(r, 'tipo'),
    emisor: emisor,
    parte: emisor,
    receptor: receptor,
    destinatario: receptor,
    materia: campo_(r, 'materia'),
    sumilla: campo_(r, 'sumilla'),
    pdf: campo_(r, 'pdf'),
    word: campo_(r, 'word'),
    anexo: campo_(r, 'anexo'),
    codigo: campo_(r, 'codigo'),
    estado: normalizarEstadoRegistro_(campo_(r, 'estado')),
    responsableRevisionId: campo_(r, 'responsableRevisionId'),
    responsableRevision: campo_(r, 'responsableRevision'),
    fechaRevision: campo_(r, 'fechaRevision'),
    notificaciones: notificaciones || []
  };
}

function fechaRegistroMs_(valor) {
  var s = texto_(valor);
  if (!s) return 0;

  var m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);

  if (m) {
    return new Date(
      Number(m[3]),
      Number(m[2]) - 1,
      Number(m[1]),
      Number(m[4] || 0),
      Number(m[5] || 0),
      Number(m[6] || 0)
    ).getTime();
  }

  var iso = Date.parse(s);
  return isNaN(iso) ? 0 : iso;
}

function claveBusquedaExpediente_(r) {
  return [
    normalizarNumeroExpediente_(campo_(r, ['nroExpediente', 'expediente'])),
    texto_(campo_(r, 'anio')),
    normalizarTipoExpediente_(campo_(r, 'tipo'))
  ].join('|');
}

function mapaBusquedaExpedientes_() {
  var porId = {};
  var porClave = {};

  tabla_(CECARD_CONFIG.HOJAS.EXPEDIENTES, true).filas.forEach(function(e) {
    var busqueda = [
      campo_(e, 'demandante'),
      campo_(e, 'demandado'),
      campo_(e, 'correoDemandante'),
      campo_(e, 'correoDemandado')
    ].join(' ').toLowerCase();

    var id = texto_(campo_(e, ['idExpediente', 'id_expediente']));

    if (id) porId[id] = busqueda;
    porClave[claveBusquedaExpediente_(e)] = busqueda;
  });

  return {
    porId: porId,
    porClave: porClave
  };
}

function filtrarRegistrosAdmin_(filas, data) {
  var q = lower_(data.q);
  var estado = texto_(data.estado);
  var ini = texto_(data.ini);
  var fin = texto_(data.fin);
  var idExpediente = texto_(data.idExpediente);

  var desde = ini ? new Date(ini + 'T00:00:00').getTime() : 0;
  var hasta = fin ? new Date(fin + 'T23:59:59').getTime() : 0;

  var expedienteFiltro = idExpediente
    ? expedientePorId_(idExpediente)
    : null;

  var mapaExpedientes = q
    ? mapaBusquedaExpedientes_()
    : null;

  return filas.filter(function(r) {
    if (
      estado &&
      normalizarEstadoRegistro_(campo_(r, 'estado')) !== estado
    ) {
      return false;
    }

    if (idExpediente) {
      var idFila = texto_(
        campo_(r, ['idExpediente', 'id_expediente'])
      );

      var pertenece =
        idFila === idExpediente ||
        (
          expedienteFiltro &&
          mismoExpediente_(r, expedienteFiltro)
        );

      if (!pertenece) return false;
    }

    if (desde || hasta) {
      var fecha = fechaRegistroMs_(
        campo_(r, ['fechaEnvio', 'fecha de envio'])
      );

      if (!fecha) return false;
      if (desde && fecha < desde) return false;
      if (hasta && fecha > hasta) return false;
    }

    if (q) {
      var idFilaExp = texto_(
        campo_(r, ['idExpediente', 'id_expediente'])
      );

      var expedienteTexto =
        mapaExpedientes.porId[idFilaExp] ||
        mapaExpedientes.porClave[claveBusquedaExpediente_(r)] ||
        '';

      var contenido = [
        campo_(r, ['fechaEnvio', 'fecha de envio']),
        campo_(r, ['nroExpediente', 'expediente']),
        campo_(r, 'anio'),
        campo_(r, 'tipo'),
        campo_(r, ['emisor', 'parte', 'parte que presenta el documento']),
        campo_(r, ['receptor', 'destinatario']),
        campo_(r, 'materia'),
        campo_(r, 'sumilla'),
        campo_(r, 'codigo'),
        expedienteTexto
      ].join(' ').toLowerCase();

      if (contenido.indexOf(q) < 0) return false;
    }

    return true;
  });
}

function leerRegistrosAdmin_(data) {
  data = data || {};

  var limite = Math.floor(
    Number(data.limite || data.limit || 0)
  );

  var pagina = Math.max(
    1,
    Math.floor(Number(data.pagina || data.page || 1))
  );

  var tieneFiltros = !!(
    texto_(data.q) ||
    texto_(data.estado) ||
    texto_(data.ini) ||
    texto_(data.fin) ||
    texto_(data.idExpediente)
  );

  if (limite) {
    limite = Math.max(1, Math.min(200, limite));
  }

  if (!tieneFiltros && limite) {
    var t = estructuraTabla_(
      CECARD_CONFIG.HOJAS.REGISTROS,
      true
    );

    var ultimaFila = t.hoja.getLastRow();
    var total = Math.max(0, ultimaFila - 1);
    var paginas = Math.max(1, Math.ceil(total / limite));

    pagina = Math.min(pagina, paginas);

    if (!total) {
      return {
        filas: [],
        total: 0,
        pagina: pagina,
        limite: limite,
        paginas: paginas
      };
    }

    var offset = (pagina - 1) * limite;
    var filaFinal = ultimaFila - offset;

    if (filaFinal < 2) {
      return {
        filas: [],
        total: total,
        pagina: pagina,
        limite: limite,
        paginas: paginas
      };
    }

    var filaInicial = Math.max(
      2,
      filaFinal - limite + 1
    );

    var cantidad =
      filaFinal - filaInicial + 1;

    var valores = t.hoja
      .getRange(
        filaInicial,
        1,
        cantidad,
        t.cabeceras.length
      )
      .getDisplayValues();

    var filas = valores.map(function(row, i) {
      return filaObjeto_(
        t,
        filaInicial + i,
        row
      );
    });

    filas.reverse();

    return {
      filas: filas,
      total: total,
      pagina: pagina,
      limite: limite,
      paginas: paginas
    };
  }

  var filas = tabla_(
    CECARD_CONFIG.HOJAS.REGISTROS,
    true
  ).filas.slice();

  if (tieneFiltros) {
    filas = filtrarRegistrosAdmin_(
      filas,
      data
    );
  }

  filas.reverse();

  var totalFiltrado = filas.length;

  if (!limite) {
    return {
      filas: filas,
      total: totalFiltrado,
      pagina: 1,
      limite: 0,
      paginas: 1
    };
  }

  var totalPaginas = Math.max(
    1,
    Math.ceil(totalFiltrado / limite)
  );

  pagina = Math.min(
    pagina,
    totalPaginas
  );

  var inicio =
    (pagina - 1) * limite;

  return {
    filas: filas.slice(
      inicio,
      inicio + limite
    ),
    total: totalFiltrado,
    pagina: pagina,
    limite: limite,
    paginas: totalPaginas
  };
}

function getRegistrosAdmin_(data) {
  sesionTrabajador_(data, false);

  data = data || {};

  var lectura = leerRegistrosAdmin_(data);

  var incluirNotificaciones =
    texto_(data.incluirNotificaciones) !== '0';

  var notificaciones = incluirNotificaciones
    ? notificacionesPorRegistros_(lectura.filas)
    : {};

  var items = lectura.filas.map(function(r) {
    var id = campo_(r, 'idRegistro');

    return registroAdminSalida_(
      r,
      notificaciones[id] || []
    );
  });

  var salida = {
    success: true,
    ok: true,
    registros: items,
    data: items
  };

  if (lectura.limite) {
    salida.paginacion = {
      pagina: lectura.pagina,
      limite: lectura.limite,
      total: lectura.total,
      paginas: lectura.paginas,
      hayAnterior: lectura.pagina > 1,
      haySiguiente: lectura.pagina < lectura.paginas
    };
  }

  return salida;
}

function notificacionesPorRegistros_(registros) {
  var idsRegistros = {};

  registros.forEach(function(r) {
    var id = campo_(r, 'idRegistro');
    if (id) idsRegistros[id] = true;
  });

  var seleccionadas = [];
  var idsNotificaciones = {};

  tabla_(CECARD_CONFIG.HOJAS.NOTIFICACIONES, true).filas.forEach(function(n) {
    var idRegistro = campo_(n, 'idRegistro');
    if (!idRegistro || !idsRegistros[idRegistro]) return;

    var id = campo_(n, 'idNotificacion') || ('LEGACY-NOT-' + n._fila);

    seleccionadas.push({
      fila: n,
      id: id,
      idRegistro: idRegistro
    });

    idsNotificaciones[id] = true;
  });

  var archivos = notificacionArchivosPorId_(idsNotificaciones);
  var porRegistro = {};

  seleccionadas.forEach(function(n) {
    if (!porRegistro[n.idRegistro]) porRegistro[n.idRegistro] = [];
    porRegistro[n.idRegistro].push(notificacionAdminSalida_(n.fila, archivos[n.id] || []));
  });

  return porRegistro;
}
function extraerUrlsRegistro_(obj) {
  var urls = [];
  if (!obj) return urls;

  var candidatos = [
    campo_(obj, 'pdf') || obj.pdf || '',
    campo_(obj, 'word') || obj.word || '',
    campo_(obj, 'anexo') || obj.anexo || '',
    obj.enlace || ''
  ];

  candidatos.forEach(function(item) {
    texto_(item)
      .split(/\s*\|\s*/)
      .map(function(u) { return texto_(u); })
      .filter(function(u) { return /^https?:\/\//i.test(u); })
      .forEach(function(u) {
        if (urls.indexOf(u) < 0) urls.push(u);
      });
  });

  return urls;
}

function extraerDriveFileId_(url) {
  var s = texto_(url);
  if (!s) return '';

  var patrones = [
    /\/file\/d\/([a-zA-Z0-9_-]{10,})/i,
    /\/(?:document|spreadsheets|presentation|forms)\/d\/([a-zA-Z0-9_-]{10,})/i,
    /\/d\/([a-zA-Z0-9_-]{10,})/i,
    /[?&]id=([a-zA-Z0-9_-]{10,})/i
  ];

  for (var i = 0; i < patrones.length; i++) {
    var m = s.match(patrones[i]);
    if (m && m[1]) return m[1];
  }

  return '';
}

function localizarRegistro_(data) {
  data = data || {};
  var idRegistro = texto_(data.idRegistro);
  var codigo = texto_(data.codigo);
  var row = Math.floor(Number(data.rowNumber || 0));
  var urlsBuscadas = extraerUrlsRegistro_(data);

  var filas = tabla_(CECARD_CONFIG.HOJAS.REGISTROS, true).filas;

  if (idRegistro) {
    for (var i = 0; i < filas.length; i++) {
      if (texto_(campo_(filas[i], 'idRegistro')) === idRegistro) {
        return filas[i];
      }
    }
  }

  if (codigo) {
    for (var j = 0; j < filas.length; j++) {
      if (texto_(campo_(filas[j], 'codigo')) === codigo) {
        return filas[j];
      }
    }
  }

  if (urlsBuscadas.length) {
    var coincidenciasUrl = filas.filter(function(f) {
      var urlsFila = extraerUrlsRegistro_(f);
      return urlsBuscadas.some(function(u) {
        return urlsFila.indexOf(u) >= 0;
      });
    });

    if (coincidenciasUrl.length === 1) {
      return coincidenciasUrl[0];
    }

    if (coincidenciasUrl.length > 1) {
      if (row >= 2) {
        for (var k = 0; k < coincidenciasUrl.length; k++) {
          if (coincidenciasUrl[k]._fila === row) return coincidenciasUrl[k];
        }
      }
      var idExp = texto_(data.idExpediente);
      var fechaEnvio = texto_(data.fechaEnvio);
      var sumilla = texto_(data.sumilla);
      for (var m = 0; m < coincidenciasUrl.length; m++) {
        var cand = coincidenciasUrl[m];
        var coincideExp = !idExp || texto_(campo_(cand, ['idExpediente', 'id_expediente'])) === idExp;
        var coincideFecha = !fechaEnvio || texto_(campo_(cand, ['fechaEnvio', 'fecha de envio'])) === fechaEnvio;
        var coincideSumilla = !sumilla || texto_(campo_(cand, 'sumilla')) === sumilla;
        if (coincideExp && coincideFecha && coincideSumilla) return cand;
      }
      return coincidenciasUrl[0];
    }
  }

  if (row >= 2) {
    for (var n = 0; n < filas.length; n++) {
      if (filas[n]._fila === row) return filas[n];
    }
  }

  return null;
}

function actualizarEstadoRegistro_(data) {
  var s = sesionTrabajador_(data, false);
  var fila = localizarRegistro_(data);

  if (!fila) return error_('No se encontró el registro.');

  var estado = normalizarEstadoRegistro_(data.estado);

  if (['Pendiente', 'Revisando', 'Procesado'].indexOf(estado) < 0) {
    return error_('Estado inválido.');
  }

  var idRegistro = campo_(fila, 'idRegistro') || id_('REG');

  actualizarFila_(CECARD_CONFIG.HOJAS.REGISTROS, fila._fila, {
    idRegistro: idRegistro,
    estado: estado,
    responsableRevisionId: s.id,
    responsableRevision: s.nombre,
    fechaRevision: fechaAhora_()
  });

  historial_(
    s,
    'panel-registros',
    'actualizarEstadoRegistro',
    'Cambiar estado',
    'registro',
    idRegistro,
    estado,
    'Correcto'
  );

  return {
    success: true,
    ok: true,
    idRegistro: idRegistro,
    rowNumber: fila._fila,
    estado: estado,
    message: 'Estado actualizado correctamente.'
  };
}

function eliminarRegistroAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var fila = localizarRegistro_(data);

  if (!fila) {
    return error_('No se encontró el documento en la hoja de registros. Actualice la lista e intente nuevamente.');
  }

  var urlsFila = extraerUrlsRegistro_(fila);
  var urlsData = extraerUrlsRegistro_(data);
  var todasUrls = urlsFila.slice();

  urlsData.forEach(function(u) {
    if (todasUrls.indexOf(u) < 0) todasUrls.push(u);
  });

  var idsVistos = {};
  var driveEliminados = 0;
  var driveOmitidos = 0;

  todasUrls.forEach(function(url) {
    var fileId = extraerDriveFileId_(url);
    if (!fileId || idsVistos[fileId]) return;
    idsVistos[fileId] = true;

    try {
      var archivo = DriveApp.getFileById(fileId);
      archivo.setTrashed(true);
      driveEliminados++;
    } catch (errDrive) {
      // Si el archivo ya fue eliminado manualmente en Drive, no existe o no es accesible,
      // ignoramos el error para no colgar ni interrumpir la limpieza de la hoja.
      driveOmitidos++;
    }
  });

  var refId = campo_(fila, 'idRegistro') || campo_(fila, 'codigo') || ('FILA-' + fila._fila);
  var refDetalle = [
    campo_(fila, ['nroExpediente', 'expediente']) + '-' + campo_(fila, 'anio'),
    campo_(fila, 'materia'),
    campo_(fila, 'sumilla')
  ].filter(Boolean).join(' · ');

  eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.REGISTROS, fila._fila);
  invalidarTabla_(CECARD_CONFIG.HOJAS.REGISTROS, true);

  historial_(
    s,
    'panel-registros',
    'eliminarRegistroAdmin',
    'Eliminar documento',
    'registro',
    refId,
    refDetalle || 'Documento eliminado',
    'Correcto'
  );

  return ok_(
    {
      idRegistro: refId,
      rowNumber: fila._fila,
      driveEliminados: driveEliminados,
      driveOmitidos: driveOmitidos
    },
    'Documento eliminado permanentemente.'
  );
}

function parseLista_(valor) {
  if (Array.isArray(valor)) return valor;

  try {
    var x = JSON.parse(texto_(valor) || '[]');
    return Array.isArray(x) ? x : [];
  } catch (e) {
    return [];
  }
}

function expedientePorId_(idExpediente) {
  idExpediente = texto_(idExpediente);
  if (!idExpediente) return null;

  return buscarFila_(
    CECARD_CONFIG.HOJAS.EXPEDIENTES,
    ['idExpediente', 'id_expediente'],
    idExpediente
  );
}


function getResumenControl_(data) {
  sesionTrabajador_(data, false);

  var resumen = {
    total: 0,
    pendientes: 0,
    revision: 0,
    procesados: 0
  };

  var t = estructuraTabla_(CECARD_CONFIG.HOJAS.REGISTROS, true);
  var colEstado = t.indice[claveCabecera_('estado')];
  var ultimaFila = t.hoja.getLastRow();

  if (ultimaFila > 1 && colEstado !== undefined) {
    var estados = t.hoja
      .getRange(2, colEstado + 1, ultimaFila - 1, 1)
      .getDisplayValues();

    estados.forEach(function(row) {
      var estado = normalizarEstadoRegistro_(row[0]);

      resumen.total++;

      if (estado === 'Pendiente') resumen.pendientes++;
      else if (estado === 'Revisando') resumen.revision++;
      else if (estado === 'Procesado') resumen.procesados++;
    });
  }

  return {
    success: true,
    ok: true,
    resumen: resumen,
    data: resumen
  };
}

function formatearFechaRegistroTexto_(valor) {
  var s = texto_(valor);
  if (s) {
    var m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
    if (m) {
      return (
        Number(m[1]) + '/' +
        Number(m[2]) + '/' +
        Number(m[3]) + ' ' +
        cecardPad2_(Number(m[4] || 0)) + ':' +
        cecardPad2_(Number(m[5] || 0)) + ':' +
        cecardPad2_(Number(m[6] || 0))
      );
    }

    var iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (iso) {
      return (
        Number(iso[3]) + '/' +
        Number(iso[2]) + '/' +
        Number(iso[1]) + ' ' +
        cecardPad2_(Number(iso[4] || 0)) + ':' +
        cecardPad2_(Number(iso[5] || 0)) + ':' +
        cecardPad2_(Number(iso[6] || 0))
      );
    }
  }

  var ahora = new Date();
  return (
    ahora.getDate() + '/' +
    (ahora.getMonth() + 1) + '/' +
    ahora.getFullYear() + ' ' +
    cecardPad2_(ahora.getHours()) + ':' +
    cecardPad2_(ahora.getMinutes()) + ':' +
    cecardPad2_(ahora.getSeconds())
  );
}

function crearRegistroAdmin_(data) {
  var s = sesionTrabajador_(data, false);
  var idExpediente = texto_(data.idExpediente || data.id_expediente);
  if (!idExpediente) return error_('Indique el expediente.');

  var expFila = expedientePorId_(idExpediente);
  if (!expFila) return error_('Expediente no encontrado.');

  var exp = expedienteSalida_(expFila);
  var codigo = texto_(data.codigo) || codigoRegistro_();

  var existente = buscarFila_(CECARD_CONFIG.HOJAS.REGISTROS, 'codigo', codigo);
  if (existente) {
    return {
      success: true,
      ok: true,
      codigo: codigo,
      idRegistro: campo_(existente, 'idRegistro'),
      yaProcesado: true,
      message: 'El documento ya había sido registrado correctamente.'
    };
  }

  var parteRaw = texto_(data.parte || data.emisor);
  var parteBase = parteRaw.replace(/\s*\(Personal de Cecard\)\s*$/i, '').trim();
  if (!parteBase) return error_('Seleccione la parte que presenta el documento.');

  var demandante = texto_(exp.demandante);
  var demandado = texto_(exp.demandado);
  if (parteBase !== demandante && parteBase !== demandado) {
    return error_('La parte seleccionada no pertenece al expediente.');
  }

  var emisor = parteBase + ' (Personal de Cecard)';
  var receptor = parteBase === demandante ? demandado : demandante;
  var destinatario = texto_(data.destinatario) || receptor;
  var materia = texto_(data.materia);
  var sumilla = texto_(data.sumilla);

  if (!materia || !sumilla) {
    return error_('Faltan datos obligatorios del documento.');
  }

  var fechaEnvio = formatearFechaRegistroTexto_(data.fechaEnvio);

  var pdf = guardarBase64_('registros', data.pdf_base64, data.pdf_filename, 'application/pdf');
  var word = guardarBase64_(
    'registros',
    data.word_base64,
    data.word_filename,
    /\.doc$/i.test(texto_(data.word_filename))
      ? 'application/msword'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );

  var anexos = [];
  try {
    var bases = parseLista_(data.anexo_base64_list);
    var nombres = parseLista_(data.anexo_filename_list);
    for (var i = 0; i < bases.length; i++) {
      var guardado = guardarBase64_(
        'registros',
        bases[i],
        nombres[i] || ('anexo-' + (i + 1)),
        'application/octet-stream'
      );
      if (guardado.url) anexos.push(guardado.url);
    }
  } catch (ignorado) {}

  var urlPdfFinal = pdf.url || texto_(data.link_pdf);
  var urlWordFinal = word.url || texto_(data.link_word);
  var urlAnexoFinal = anexos.join(' | ') || texto_(data.link_anexo);

  if (!urlPdfFinal) return error_('Adjunte el documento principal PDF o indique su enlace.');
  if (!urlWordFinal) return error_('Adjunte el documento principal Word o indique su enlace.');

  var idRegistro = id_('REG');
  var duplicado = null;

  conBloqueo_(function() {
    invalidarTabla_(CECARD_CONFIG.HOJAS.REGISTROS, false);
    duplicado = buscarFila_(CECARD_CONFIG.HOJAS.REGISTROS, 'codigo', codigo);
    if (duplicado) return;

    agregar_(CECARD_CONFIG.HOJAS.REGISTROS, {
      idRegistro: idRegistro,
      fechaEnvio: fechaEnvio,
      idExpediente: exp.idExpediente,
      nroExpediente: exp.nroExpediente,
      anio: exp.anio,
      tipo: exp.tipo,
      emisor: emisor,
      receptor: receptor,
      materia: materia,
      sumilla: sumilla,
      pdf: urlPdfFinal,
      word: urlWordFinal,
      anexo: urlAnexoFinal,
      codigo: codigo,
      estado: 'Pendiente',
      responsableRevisionId: '',
      responsableRevision: '',
      fechaRevision: ''
    });
  });

  if (duplicado) {
    return {
      success: true,
      ok: true,
      codigo: codigo,
      idRegistro: campo_(duplicado, 'idRegistro'),
      yaProcesado: true,
      message: 'El documento ya había sido registrado correctamente.'
    };
  }

  historial_(
    s,
    'panel-registros',
    'crearRegistroAdmin',
    'Crear documento',
    'registro',
    idRegistro,
    codigo + ' · ' + emisor,
    'Correcto'
  );

  enviarCorreoInformativoSeguro_('mesa-partes', {
    id: idRegistro,
    expediente: exp.nroExpediente,
    anio: exp.anio,
    tipo: exp.tipo,
    parte: emisor,
    destinatario: destinatario,
    materia: materia,
    sumilla: sumilla,
    codigo: codigo,
    pdfUrl: pdf.url,
    wordUrl: word.url,
    anexoUrl: anexos.join(' | '),
    linkPdf: texto_(data.link_pdf),
    linkWord: texto_(data.link_word),
    linkAnexo: texto_(data.link_anexo)
  });

  return {
    success: true,
    ok: true,
    codigo: codigo,
    idRegistro: idRegistro,
    fechaEnvio: fechaEnvio,
    emisor: emisor,
    message: 'Documento registrado correctamente.'
  };
}

