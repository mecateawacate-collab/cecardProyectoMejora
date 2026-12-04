/** Panel Seguridad: interruptores operativos y auditoria del sistema. */
var SEGURIDAD_OPCIONES = {
  enviarCorreosInformativos: 'Permitir que el sistema mande correos informativos a informes@cecard.org luego de que los usuarios completen formularios.',
  confirmarCorreoSolicitud: 'Enviar un correo de confirmación al registrar una solicitud.',
  verificarCorreoSolicitantes: 'Exigir un codigo de un minuto antes de registrar una solicitud.',
  antiSpamContactanos: 'Limitar envíos repetidos en el formulario Contáctanos.',
  permitirMarcarNotificacionesLeidas: 'Permitir que la parte del expediente marque manualmente las notificaciones como leídas.'
};

function getEstadoVerificacionCorreo_() { return ok_({ activo: seguridadActiva_('verificarCorreoSolicitantes') }); }

function claveCorreoVerificacion_(email) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, lower_(email));
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/g, '').substring(0, 36);
}

function limpiarVerificacionesCorreo_() {
  var props=PropertiesService.getScriptProperties(), todas=props.getProperties(), ahora=Date.now();
  Object.keys(todas).forEach(function(k){
    if(k.indexOf('VERIFICAR_CORREO:')!==0&&k.indexOf('CORREO_VERIFICADO:')!==0)return;
    try{var x=JSON.parse(todas[k]);if(ahora>Number(x.vence||0))props.deleteProperty(k);}catch(e){props.deleteProperty(k);}
  });
}

function solicitarCodigoCorreo_(data) {
  if (!seguridadActiva_('verificarCorreoSolicitantes')) return ok_({ activo:false }, 'La verificacion de correo esta desactivada.');
  limpiarVerificacionesCorreo_();
  var email = lower_(data.email), valido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!valido.test(email)) return error_('Ingrese un correo electronico valido.');
  var cache = CacheService.getScriptCache(), limite = 'VC-LIM-' + claveCorreoVerificacion_(email);
  if (cache.get(limite)) return error_('Espere un minuto antes de solicitar otro codigo.');
  var token = id_('VC'), codigo = String(Math.floor(100000 + Math.random() * 900000)), registro = { email:email, codigo:codigo, vence:Date.now()+60000, intentos:0 };
  PropertiesService.getScriptProperties().setProperty('VERIFICAR_CORREO:' + token, JSON.stringify(registro));
  cache.put(limite, '1', 60);
  MailApp.sendEmail({ to:email, subject:'Codigo de verificacion CECARD', body:'Su codigo de verificacion es: ' + codigo + '\n\nEste codigo vence en 1 minuto.\n\nCECARD', htmlBody:'<p>Su codigo de verificacion es:</p><p style="font-size:28px;font-weight:bold;letter-spacing:5px">' + codigo + '</p><p>Este codigo vence en <strong>1 minuto</strong>.</p><p>CECARD</p>', name:'CECARD' });
  historial_(null, 'presentacion-solicitudes', 'solicitarCodigoCorreo', 'Enviar codigo', 'correo', email, 'Codigo temporal enviado', 'Correcto');
  return ok_({ activo:true, token:token, venceEn:60 }, 'Codigo enviado. Revise su correo.');
}

function verificarCodigoCorreo_(data) {
  var token = texto_(data.tokenVerificacion), codigo = texto_(data.codigo), props = PropertiesService.getScriptProperties(), key = 'VERIFICAR_CORREO:' + token, raw = props.getProperty(key);
  if (!raw) return error_('El codigo vencio. Solicite uno nuevo.');
  var registro; try { registro=JSON.parse(raw); } catch(e) { props.deleteProperty(key); return error_('El codigo vencio. Solicite uno nuevo.'); }
  if (Date.now()>Number(registro.vence||0)) { props.deleteProperty(key); return error_('El codigo vencio. Solicite uno nuevo.'); }
  registro.intentos=Number(registro.intentos||0)+1;
  if (registro.intentos>5) { props.deleteProperty(key); return error_('Se agotaron los intentos. Solicite otro codigo.'); }
  if (codigo!==registro.codigo) { props.setProperty(key,JSON.stringify(registro)); return error_('El codigo ingresado no es correcto.'); }
  props.deleteProperty(key);
  var sello=id_('MAIL'), verificado={email:registro.email,vence:Date.now()+600000};
  props.setProperty('CORREO_VERIFICADO:' + sello, JSON.stringify(verificado));
  return ok_({ selloCorreo:sello, email:registro.email }, 'Correo verificado correctamente.');
}

function validarSelloCorreo_(email, sello, consumir) {
  if (!seguridadActiva_('verificarCorreoSolicitantes')) return true;
  var props=PropertiesService.getScriptProperties(), key='CORREO_VERIFICADO:' + texto_(sello), raw=props.getProperty(key);
  if (!raw) return false;
  try { var x=JSON.parse(raw); if (Date.now()>Number(x.vence||0)||lower_(x.email)!==lower_(email)) { props.deleteProperty(key); return false; } if(consumir)props.deleteProperty(key); return true; }
  catch(e){props.deleteProperty(key);return false;}
}

function asegurarConfiguracionSeguridad_() {
  var t = asegurarCabeceras_(CECARD_CONFIG.HOJAS.SEGURIDAD);
  var faltantes = Object.keys(SEGURIDAD_OPCIONES).filter(function(clave) {
    return !t.filas.some(function(r) { return campo_(r, 'clave') === clave; });
  });
  if (faltantes.length) conBloqueo_(function() {
    invalidarTabla_(CECARD_CONFIG.HOJAS.SEGURIDAD, false);
    var actual = asegurarCabeceras_(CECARD_CONFIG.HOJAS.SEGURIDAD);
    var existentes = {};
    actual.filas.forEach(function(r) { existentes[campo_(r, 'clave')] = true; });
    faltantes.forEach(function(clave) {
      if (existentes[clave]) return;
      agregar_(CECARD_CONFIG.HOJAS.SEGURIDAD, {
        clave: clave,
        valor: 'NO',
        descripcion: SEGURIDAD_OPCIONES[clave],
        actualizadoPorId: '',
        actualizadoPor: 'Sistema',
        fechaEdicion: fechaAhora_()
      });
      existentes[clave] = true;
    });
  });
  if (faltantes.length) t = tabla_(CECARD_CONFIG.HOJAS.SEGURIDAD, true);
  return t;
}

function seguridadActiva_(clave) {
  var fila = asegurarConfiguracionSeguridad_().filas.filter(function(r) { return campo_(r, 'clave') === clave; })[0];
  return !!fila && si_(campo_(fila, 'valor'));
}

function getConfiguracionSeguridad_(data) {
  sesionTrabajador_(data, true);
  var items = asegurarConfiguracionSeguridad_().filas.filter(function(r) {
    return !!SEGURIDAD_OPCIONES[campo_(r, 'clave')];
  }).map(function(r) {
    return {
      clave: campo_(r, 'clave'),
      valor: si_(campo_(r, 'valor')),
      descripcion: campo_(r, 'descripcion', SEGURIDAD_OPCIONES[campo_(r, 'clave')]),
      actualizadoPor: campo_(r, 'actualizadoPor'),
      fechaEdicion: campo_(r, 'fechaEdicion')
    };
  });
  return ok_(items);
}

function actualizarConfiguracionSeguridad_(data) {
  var s = sesionTrabajador_(data, true);
  var clave = texto_(data.clave);
  if (!SEGURIDAD_OPCIONES[clave]) return error_('La opción de seguridad no existe.');
  var t = asegurarConfiguracionSeguridad_();
  var fila = t.filas.filter(function(r) { return campo_(r, 'clave') === clave; })[0];
  if (!fila) return error_('No se encontró la configuración.');
  var activo = /^(true|1|si|sí)$/i.test(texto_(data.valor));
  actualizarFila_(CECARD_CONFIG.HOJAS.SEGURIDAD, fila._fila, {
    valor: activo ? 'SI' : 'NO',
    descripcion: SEGURIDAD_OPCIONES[clave],
    actualizadoPorId: s.id,
    actualizadoPor: s.nombre,
    fechaEdicion: fechaAhora_()
  });
  historial_(s, 'panel-seguridad', 'actualizarConfiguracionSeguridad', 'Configurar', 'seguridad', clave, activo ? 'Activado' : 'Desactivado', 'Correcto');
  return ok_({ clave: clave, valor: activo }, 'Configuración actualizada.');
}

function getHistorialAdmin_(data) {
  sesionTrabajador_(data, true);
  var items = listarHistorial_(data.limite);
  return ok_(items);
}
