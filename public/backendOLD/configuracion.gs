function loginTrabajador_(e) {
  var user = String(getParam_(e, 'user') || getParam_(e, 'usuario') || '').trim().toLowerCase();
  var password = String(getParam_(e, 'password') || '').trim();

  if (!user || !password) {
    return json_({
      success: false,
      message: 'Ingrese usuario y contraseña.'
    });
  }

  var sheet = getSheet_(CONFIG.SHEETS.TRABAJADORES);
  var data = sheet.getDataRange().getDisplayValues();

  for (var i = 1; i < data.length; i++) {
    var rowUser = String(data[i][3] || '').trim().toLowerCase();
    var rowPassword = String(data[i][4] || '').trim();
    var rowRol = String(data[i][5] || '').trim().toLowerCase();

    if (rowUser === user && rowPassword === password) {
      if (rowRol === 'bloqueado') {
        return json_({
          success: false,
          message: 'Tu usuario se encuentra bloqueado. Comunícate con el administrador.'
        });
      }

      return json_({
        success: true,
        trabajador: {
          id: data[i][0] || '',
          nombre: data[i][1] || '',
          oficina: data[i][2] || '',
          user: data[i][3] || '',
          rol: rowRol || ''
        }
      });
    }
  }

  return json_({
    success: false,
    message: 'Usuario o contraseña incorrectos.'
  });
}
