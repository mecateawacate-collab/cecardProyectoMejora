// Modelos y utilidades del Aula Virtual (/curso.html).
const safeAula = val => String(val ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;'
}[c]));

function urlSeguraAula(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}

function urlImagenDriveAula(value) {
  const raw = urlSeguraAula(value);
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.hostname !== 'drive.google.com') return raw;
    if (u.pathname.includes('thumbnail')) return raw;
    const m = u.pathname.match(/\/file\/d\/([^/]+)/);
    if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400`;
    const id = u.searchParams.get('id');
    if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w400`;
  } catch { /* ignore */ }
  return raw;
}

function miniaturaVideoAula(link, ogImage = '') {
  const og = urlSeguraAula(ogImage);
  if (og) return og;
  const raw = urlSeguraAula(link);
  if (!raw) return '';
  const yt = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (yt && yt[1]) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
  if (raw.includes('drive.google.com')) return urlImagenDriveAula(raw);
  const dm = raw.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([A-Za-z0-9]+)/i);
  if (dm && dm[1]) return `https://www.dailymotion.com/thumbnail/video/${dm[1]}`;
  return '';
}

function fechaLegibleAula(fecha) {
  const s = String(fecha ?? '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s || '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}
