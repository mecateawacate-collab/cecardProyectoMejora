/** Panel Arbitros y Sorteos: nomina, disponibilidad, sorteo e historial. */
function arbitroSalida_(r) {
  var idA = campo_(r, ['idArbitro', 'id']);
  return { Id: idA, id: idA, Nombre: campo_(r, 'nombre'), nombre: campo_(r, 'nombre'), Profesion: campo_(r, ['profesion', 'profecion']), profesion: campo_(r, ['profesion', 'profecion']), Especialidad: campo_(r, 'especialidad'), especialidad: campo_(r, 'especialidad'), Email: campo_(r, ['email', 'correo']), email: campo_(r, ['email', 'correo']), Administrativo: campo_(r, 'administrativo'), Contrataciones: campo_(r, 'contrataciones'), Arbitraje: campo_(r, 'arbitraje'), PuedePresidente: campo_(r, 'puedePresidente'), Activo: campo_(r, 'activo', 'SI'), activo: campo_(r, 'activo', 'SI'), _fila: r._fila };
}

function ordenarArbitrosNombre_(items) { return items.sort(function(a,b) { return texto_(a.Nombre).localeCompare(texto_(b.Nombre),'es',{sensitivity:'base'}); }); }
function getArbitrosAdmin_(data) { sesionTrabajador_(data, false); return ok_(ordenarArbitrosNombre_(tabla_(CECARD_CONFIG.HOJAS.ARBITROS, true).filas.map(arbitroSalida_))); }
function getArbitrosSorteo_(data) { sesionTrabajador_(data, false); return ok_(ordenarArbitrosNombre_(tabla_(CECARD_CONFIG.HOJAS.ARBITROS, true).filas.map(arbitroSalida_).filter(function(x) { return upperSi_(x.Activo); }))); }

function guardarArbitroAdmin_(data) {
  var s = sesionTrabajador_(data, false), idA = texto_(data.id || data.idArbitro), fila = idA ? buscarFila_(CECARD_CONFIG.HOJAS.ARBITROS, ['idArbitro','id'], idA) : null;
  if (!texto_(data.nombre) || !texto_(data.profesion || data.profecion) || !texto_(data.especialidad)) return error_('Complete nombre, profesión y especialidad.');
  idA = idA || id_('ARB'); var ahora = fechaAhora_();
  var c = { idArbitro: idA, nombre: texto_(data.nombre), profesion: texto_(data.profesion || data.profecion), especialidad: texto_(data.especialidad), email: texto_(data.email || data.correo), administrativo: sino_(data.administrativo), contrataciones: sino_(data.contrataciones), arbitraje: sino_(data.arbitraje), puedePresidente: sino_(data.puedePresidente), activo: sino_(data.activo || 'SI'), fechaEdicion: ahora };
  if (fila) actualizarFila_(CECARD_CONFIG.HOJAS.ARBITROS, fila._fila, c); else { c.fechaCreacion = ahora; agregar_(CECARD_CONFIG.HOJAS.ARBITROS, c); }
  historial_(s, 'panel-arbitros', 'guardarArbitro', fila ? 'Actualizar' : 'Crear', 'arbitro', idA, data.nombre, 'Correcto');
  return ok_({ id: idA }, fila ? 'Árbitro actualizado.' : 'Árbitro creado.');
}

function cambiarEstadoArbitroAdmin_(data) { var s = sesionTrabajador_(data, false), f = buscarFila_(CECARD_CONFIG.HOJAS.ARBITROS, ['idArbitro','id'], data.id || data.idArbitro); if (!f) return error_('Árbitro no encontrado.'); var a = sino_(data.activo); actualizarFila_(CECARD_CONFIG.HOJAS.ARBITROS, f._fila, { activo: a, fechaEdicion: fechaAhora_() }); historial_(s, 'panel-arbitros', 'cambiarEstadoArbitro', 'Cambiar estado', 'arbitro', data.id || data.idArbitro, a, 'Correcto'); return ok_(null, 'Estado actualizado.'); }
function sino_(v) { return texto_(v || 'NO').toUpperCase() === 'SI' ? 'SI' : 'NO'; }

function sorteoSalida_(r) {
  return { Id: campo_(r, ['idSorteo','id']), FechaSorteo: campo_(r, 'fechaSorteo'), Especialidad: campo_(r, 'especialidad'), Arbitro1: campo_(r, 'arbitro1'), Arbitro2: campo_(r, 'arbitro2'), Arbitro3: campo_(r, 'arbitro3'), Id1: campo_(r, ['idArbitro1','id1']), Id2: campo_(r, ['idArbitro2','id2']), Id3: campo_(r, ['idArbitro3','id3']), CreadoPor: campo_(r, ['creador','creadoPor']), CorreoDestino: campo_(r, 'correoDestino'), CorreoEnviado: campo_(r, 'correoEnviado','NO'), FechaEnvio: campo_(r, 'fechaEnvio'), Observacion: campo_(r, ['observaciones','observacion']), _fila: r._fila };
}
function getSorteosAdmin_(data) { sesionTrabajador_(data, false); var x = tabla_(CECARD_CONFIG.HOJAS.SORTEOS, true).filas.map(sorteoSalida_); x.reverse(); return ok_(x); }

function realizarSorteo_(data) {
  var s = sesionTrabajador_(data, false), esp = texto_(data.especialidad), ids = data.arbitroIds || [];
  if (typeof ids === 'string') try { ids = JSON.parse(ids); } catch(e) { ids = []; }
  var candidatos = tabla_(CECARD_CONFIG.HOJAS.ARBITROS, true).filas.map(arbitroSalida_).filter(function(a) { return upperSi_(a.Activo) && (!esp || a.Especialidad === esp) && (!ids.length || ids.indexOf(a.Id) >= 0); });
  if (!esp) return error_('Seleccione una especialidad.');
  if (candidatos.length < 3) return error_('Se necesitan al menos 3 árbitros activos para esta especialidad.');
  for (var i = candidatos.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = candidatos[i]; candidatos[i] = candidatos[j]; candidatos[j] = tmp; }
  var e = candidatos.slice(0, 3), idS = id_('SOR'), correo = texto_(data.correoDestino);
  agregar_(CECARD_CONFIG.HOJAS.SORTEOS, { idSorteo: idS, fechaSorteo: fechaAhora_(), especialidad: esp, arbitro1: e[0].Nombre, arbitro2: e[1].Nombre, arbitro3: e[2].Nombre, idArbitro1: e[0].Id, idArbitro2: e[1].Id, idArbitro3: e[2].Id, creador: s.nombre, correoDestino: correo, correoEnviado: 'NO', fechaEnvio: '', observaciones: texto_(data.observacion || data.observaciones) });
  var salida = { Id: idS, FechaSorteo: new Date().toLocaleString('es-PE'), Especialidad: esp, Arbitro1: e[0].Nombre, Arbitro2: e[1].Nombre, Arbitro3: e[2].Nombre, CreadoPor: s.nombre, CorreoDestino: correo, CorreoEnviado: 'NO', Observacion: texto_(data.observacion || data.observaciones) };
  historial_(s, 'panel-sorteos', 'realizarSorteo', 'Crear', 'sorteo', idS, esp + ': ' + e.map(function(x){return x.Nombre;}).join(', '), 'Correcto');
  return ok_({ sorteo: salida, mensaje: 'Sorteo registrado.' });
}

function enviarCorreoSorteo_(data) {
  var s = sesionTrabajador_(data, false), f = buscarFila_(CECARD_CONFIG.HOJAS.SORTEOS, ['idSorteo','id'], data.id), correo = texto_(data.correoDestino);
  if (!f || !correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return error_('Sorteo o correo inválido.');
  var so = sorteoSalida_(f);
  MailApp.sendEmail(correo, 'Resultado de sorteo de árbitros CECARD', 'Especialidad: ' + so.Especialidad + '\n\n1. ' + so.Arbitro1 + '\n2. ' + so.Arbitro2 + '\n3. ' + so.Arbitro3 + '\n\nObservaciones: ' + (so.Observacion || '-'));
  actualizarFila_(CECARD_CONFIG.HOJAS.SORTEOS, f._fila, { correoDestino: correo, correoEnviado: 'SI', fechaEnvio: fechaAhora_() });
  historial_(s, 'panel-sorteos', 'enviarCorreoSorteo', 'Enviar correo', 'sorteo', data.id, correo, 'Correcto'); return ok_(null, 'Correo enviado correctamente.');
}

function eliminarSorteo_(data) {
  var s=sesionTrabajador_(data,false), fila=null;
  conBloqueo_(function(){ invalidarTabla_(CECARD_CONFIG.HOJAS.SORTEOS,false); fila=buscarFila_(CECARD_CONFIG.HOJAS.SORTEOS,['idSorteo','id'],data.id); if(fila){eliminarFilaSeguro_(CECARD_CONFIG.HOJAS.SORTEOS, fila._fila);invalidarTabla_(CECARD_CONFIG.HOJAS.SORTEOS,false);} });
  if(!fila)return error_('Sorteo no encontrado. Actualice el historial.');
  historial_(s,'panel-sorteos','eliminarSorteo','Eliminar','sorteo',data.id,campo_(fila,'especialidad'),'Correcto');
  return ok_(null,'Sorteo eliminado del historial.');
}
