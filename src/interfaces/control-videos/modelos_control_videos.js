// Modelos y utilidades de og:image para la interfaz control-videos.
const OG_MEM_CACHE = new Map();

function extraerMiniaturaDirecta(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch && ytMatch[1]) {
    return `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  }

  // Google Drive: /file/d/ID o ?id=ID
  if (raw.includes('drive.google.com')) {
    const matchFile = raw.match(/\/file\/d\/([^/?#]+)/);
    if (matchFile && matchFile[1]) {
      return `https://drive.google.com/thumbnail?id=${matchFile[1]}&sz=w800`;
    }
    const matchOpen = raw.match(/[?&]id=([^&]+)/);
    if (matchOpen && matchOpen[1]) {
      return `https://drive.google.com/thumbnail?id=${matchOpen[1]}&sz=w800`;
    }
  }

  // Dailymotion
  const dmMatch = raw.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([A-Za-z0-9]+)/i);
  if (dmMatch && dmMatch[1]) {
    return `https://www.dailymotion.com/thumbnail/video/${dmMatch[1]}`;
  }

  return '';
}

function obtenerMiniaturaVideo(link, ogImageBackend = '') {
  const backendUrl = String(ogImageBackend ?? '').trim();
  if (backendUrl) return backendUrl;

  const raw = String(link ?? '').trim();
  if (!raw) return '';

  const directa = extraerMiniaturaDirecta(raw);
  if (directa) return directa;

  if (OG_MEM_CACHE.has(raw)) return OG_MEM_CACHE.get(raw) || '';
  try {
    const cached = sessionStorage.getItem(`cecard_og_${raw}`);
    if (cached) {
      OG_MEM_CACHE.set(raw, cached);
      return cached;
    }
  } catch { /* ignore */ }

  return '';
}

async function resolverOgImageCliente(link) {
  const raw = String(link ?? '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return '';

  const existente = obtenerMiniaturaVideo(raw);
  if (existente) return existente;

  try {
    const resp = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(raw)}`);
    if (resp.ok) {
      const json = await resp.json();
      const imgUrl = String(json?.data?.image?.url || json?.data?.logo?.url || '').trim();
      if (imgUrl) {
        OG_MEM_CACHE.set(raw, imgUrl);
        try { sessionStorage.setItem(`cecard_og_${raw}`, imgUrl); } catch { /* ignore */ }
        return imgUrl;
      }
    }
  } catch { /* ignore */ }

  try {
    const respNoembed = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(raw)}`);
    if (respNoembed.ok) {
      const json = await respNoembed.json();
      const thumb = String(json?.thumbnail_url || '').trim();
      if (thumb) {
        OG_MEM_CACHE.set(raw, thumb);
        try { sessionStorage.setItem(`cecard_og_${raw}`, thumb); } catch { /* ignore */ }
        return thumb;
      }
    }
  } catch { /* ignore */ }

  return '';
}

function interpretarPublicadoVideo(valor) {
  if (valor === false || valor === 0) return false;
  if (valor === true || valor === 1) return true;
  const t = String(valor ?? 'SI').trim().toUpperCase();
  if (!t) return true;
  return !['NO', 'FALSE', 'FALSO', '0', 'OCULTO', 'PRIVADO'].includes(t);
}
