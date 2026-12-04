/** Panel Contactos: consulta de mensajes recibidos desde la pagina Inicio. */
function getContactosAdmin_(data) {
  sesionTrabajador_(data, false);
  var t = asegurarCabeceras_(CECARD_CONFIG.HOJAS.CONTACTANOS), faltantes = t.filas.filter(function(r) { return !campo_(r, 'idContacto'); });
  if (faltantes.length) conBloqueo_(function() { invalidarTabla_(CECARD_CONFIG.HOJAS.CONTACTANOS, false); faltantes = tabla_(CECARD_CONFIG.HOJAS.CONTACTANOS, true).filas.filter(function(r) { return !campo_(r, 'idContacto'); }); faltantes.forEach(function(r) { actualizarFila_(CECARD_CONFIG.HOJAS.CONTACTANOS, r._fila, { idContacto:id_('CON') }); }); });
  var items = tabla_(CECARD_CONFIG.HOJAS.CONTACTANOS, true).filas.map(function(r) {
    return {
      idContacto: campo_(r, 'idContacto'),
      fecha: campo_(r, 'fecha'),
      nombre: campo_(r, 'nombre'),
      email: campo_(r, 'email'),
      telefono: campo_(r, 'telefono'),
      mensaje: campo_(r, 'mensaje'),
      rowNumber: r._fila
    };
  });
  items.reverse();
  return ok_(items);
}

function eliminarContacto_(data) {
  var s=sesionTrabajador_(data,false), fila=null;
  conBloqueo_(function(){ invalidarTabla_(CECARD_CONFIG.HOJAS.CONTACTANOS,false); fila=buscarFila_(CECARD_CONFIG.HOJAS.CONTACTANOS,'idContacto',data.idContacto); if(fila){eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.CONTACTANOS, fila._fila);invalidarTabla_(CECARD_CONFIG.HOJAS.CONTACTANOS,false);} });
  if(!fila)return error_('Mensaje no encontrado. Actualice la lista.');
  historial_(s,'panel-contactos','eliminarContacto','Eliminar','contacto',data.idContacto,campo_(fila,'email'),'Correcto');
  return ok_(null,'Mensaje eliminado.');
}
