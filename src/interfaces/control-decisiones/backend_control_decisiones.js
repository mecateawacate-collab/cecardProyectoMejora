const cargarTiposDecisionBackend = () => apiGet('getTipos');
const loginExpedienteDecisionBackend = datos => apiPost('loginExpedienteArbitro', datos);
const cargarPanelDecisionBackend = tokenDecision => apiGet('getPanelDecision', {tokenDecision});
const crearDecisionBackend = (tokenDecision, datos) => apiPost('crearDecision', {tokenDecision, ...datos}, {requestId:datos.requestId});
