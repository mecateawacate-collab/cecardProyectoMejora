// Modelos y utilidades de la interfaz control-convenios.
function urlImagenConvenio(valor, idArchivo = '') {
  const raw = String(valor ?? '').trim();
  if (raw) {
    if (raw.includes('drive.google.com/thumbnail')) return raw;
    const matchFile = raw.match(/\/file\/d\/([^/?#]+)/);
    if (matchFile && matchFile[1]) {
      return `https://drive.google.com/thumbnail?id=${matchFile[1]}&sz=w1000`;
    }
    const matchOpen = raw.match(/[?&]id=([^&]+)/);
    if (matchOpen && matchOpen[1]) {
      return `https://drive.google.com/thumbnail?id=${matchOpen[1]}&sz=w1000`;
    }
  }
  if (idArchivo) {
    return `https://drive.google.com/thumbnail?id=${String(idArchivo).trim()}&sz=w1000`;
  }
  return raw;
}

function interpretarPublicado(valor) {
  if (valor === false || valor === 0) return false;
  if (valor === true || valor === 1) return true;
  const t = String(valor ?? 'SI').trim().toUpperCase();
  if (!t) return true;
  return !['NO', 'FALSE', 'FALSO', '0', 'OCULTO', 'PRIVADO'].includes(t);
}
