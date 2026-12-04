// Comunicación JSON exclusiva de la interfaz control-sorteo.
const arbitrosSorteoListarBackend = () => apiGet('getArbitrosSorteo');
const sorteosListarBackend = () => apiGet('getSorteosAdmin');
const sorteoRealizarBackend = payload => apiPost('realizarSorteo', payload);
const sorteoEnviarCorreoBackend = (id, correoDestino) => apiPost('enviarCorreoSorteo', {id, correoDestino});
const sorteoEliminarBackend = id => apiPost('eliminarSorteo', {id});
