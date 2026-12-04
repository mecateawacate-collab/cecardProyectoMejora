const form = $('#formLogin'), errorBox = $('#errorLogin'), btn = $('#btnLogin'), pass = $('#password');
$('#verPass').onclick = () => { pass.type = pass.type === 'password' ? 'text' : 'password'; $('#verPass i').className = pass.type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash'; };
form.onsubmit = async (e) => {
  e.preventDefault(); errorBox.hidden = true;
  const user = $('#usuario').value.trim(); const password = pass.value.trim();
  if(!user || !password){ errorBox.textContent='Ingrese usuario y contraseña.'; errorBox.hidden=false; return; }
  btn.disabled = true; btn.textContent = 'Validando acceso...';
  try{
    const res = await iniciarSesionTrabajadorBackend(user,password);
    if(!res.success || !res.trabajador) throw new Error(res.message || 'Acceso denegado.');
    setTrabajador(res.trabajador); location.href = PANEL_PAGE;
  }catch(err){ errorBox.textContent = err.message || 'No se pudo conectar con el servidor.'; errorBox.hidden=false; }
  finally{ btn.disabled=false; btn.innerHTML='Ingresar al panel <i class="fas fa-arrow-right text-xs"></i>'; }
};
