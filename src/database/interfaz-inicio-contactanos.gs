/** Pantalla Inicio: formulario Contactanos. */
function enviarContacto_(data) {
  var nombre = texto_(data.nombre);
  var email = texto_(data.email);
  var telefono = texto_(data.telefono);
  var mensaje = texto_(data.mensaje);
  if (!nombre || !email || !mensaje) return error_('Complete nombre, correo y mensaje.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error_('Ingrese un correo válido.');
  if (seguridadActiva_('antiSpamContactanos')) {
    if (texto_(data.website)) return error_('No se pudo validar el formulario.');
    var huella = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, lower_(email) + '|' + telefono)).substring(0, 32);
    var cache = CacheService.getScriptCache();
    try {
      if (cache.get('CONTACTO:' + huella)) return error_('Espere un minuto antes de enviar otro mensaje.');
      cache.put('CONTACTO:' + huella, '1', 60);
    } catch (ignorado) {}
  }
  var idContacto = id_('CON');
  agregar_(CECARD_CONFIG.HOJAS.CONTACTANOS, { fecha: fechaAhora_(), nombre: nombre, email: email, telefono: telefono, mensaje: mensaje, idContacto: idContacto });
  historial_(null, 'inicio', 'contactanos', 'Crear', 'contactanos', email, 'Mensaje recibido de ' + nombre, 'Correcto');
  return ok_({ idContacto:idContacto }, 'Mensaje enviado correctamente.');
}
