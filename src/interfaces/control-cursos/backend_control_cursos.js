// Comunicación JSON exclusiva de la interfaz control-cursos.
const programasAdminListarBackend = () => apiGet('getProgramasCapacitacionAdmin');

const cursoGuardarBackend = (editando, payload) =>
  apiPost(editando ? 'actualizarCursoAdmin' : 'crearCursoAdmin', payload);

const cursoEstadoBackend = (idCurso, estado) =>
  apiPost('cambiarEstadoCursoAdmin', { idCurso, estado });

const cursoEliminarBackend = idCurso =>
  apiPost('eliminarCursoAdmin', { idCurso });

const recursoGuardarBackend = (editando, payload) =>
  apiPost(editando ? 'actualizarRecursoAdmin' : 'crearRecursoAdmin', payload);

const recursoPublicarBackend = (idRecurso, publicado) =>
  apiPost('cambiarPublicacionRecursoAdmin', { idRecurso, publicado });

const recursosOrdenBackend = (idCurso, ordenes) =>
  apiPost('actualizarOrdenRecursosAdmin', { idCurso, ordenes });

const recursoEliminarBackend = idRecurso =>
  apiPost('eliminarRecursoAdmin', { idRecurso });

const evaluacionGuardarBackend = (editando, payload) =>
  apiPost(editando ? 'actualizarEvaluacionAdmin' : 'crearEvaluacionAdmin', payload);

const evaluacionPublicarBackend = (idEvaluacion, publicado) =>
  apiPost('cambiarPublicacionEvaluacionAdmin', { idEvaluacion, publicado });

const evaluacionEliminarBackend = idEvaluacion =>
  apiPost('eliminarEvaluacionAdmin', { idEvaluacion });

const intentosAdminListarBackend = () =>
  apiGet('getIntentosEvaluacionAdmin');

const intentoEliminarBackend = (idIntento, idEvaluacion, dni) =>
  apiPost('eliminarIntentoEvaluacionAdmin', { idIntento, idEvaluacion, dni });
