(function (global) {
  'use strict';
  global.CECARD_CONFIG_UI = {
    versionInicial: '1',
    mostrarSelectorVersiones: true
  };
  const ZONA = 'America/Lima';
  const texto = value => String(value ?? '').trim();
  const normal = value => texto(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function fechaValida(y, m, d) {
    const date = new Date(Date.UTC(y, m - 1, d));
    return y >= 1900 && y <= 9999 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
      ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
  }
  function fechaEnLima(value = new Date()) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const get = type => parts.find(p => p.type === type).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  function normalizarFecha(value) {
    if (value instanceof Date) return fechaEnLima(value);
    const raw = texto(value);
    let match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) return fechaValida(+match[1], +match[2], +match[3]);
    match = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (match) return fechaValida(+match[3], +match[2], +match[1]);
    // Los timestamps requieren una zona explícita; las fechas civiles no se desplazan.
    match = raw.match(/^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i);
    if (match && fechaValida(+match[1], +match[2], +match[3])) return fechaEnLima(raw);
    return null;
  }
  function calcularEstado(fecha, estadoManual = '', hoy = fechaEnLima(), fechaFin = null) {
    const manual = normal(estadoManual);
    if (manual.includes('cancelad')) return 'Cancelado';
    if (manual.includes('suspendid')) return 'Suspendido';
    if (!fecha || !hoy) return 'Fecha por confirmar';
    if (fecha > hoy) return 'Próximamente';
    const fin = fechaFin && fechaFin >= fecha ? fechaFin : fecha;
    if (fin >= hoy) return 'En curso';
    return 'Finalizado';
  }
  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  }
  function urlSegura(value) {
    const raw = texto(value);
    if (!raw) return '';
    if (/^\/(?!\/)/.test(raw) && !/[\\\u0000-\u001f]/.test(raw)) return raw;
    try {
      const url = new URL(raw);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  // Convierte URLs de Drive viewer/edit a formato thumbnail embeddable como <img src>.
  // drive.google.com/file/d/ID/view → drive.google.com/thumbnail?id=ID&sz=w400
  // drive.google.com/open?id=ID     → drive.google.com/thumbnail?id=ID&sz=w400
  function urlImagen(value) {
    const raw = urlSegura(value);
    if (!raw) return '';
    try {
      const u = new URL(raw);
      if (u.hostname !== 'drive.google.com') return raw;
      // Ya es thumbnail → ok
      if (u.pathname === '/thumbnail' || u.searchParams.has('id') && u.pathname.includes('thumbnail')) return raw;
      // /file/d/ID/view o /file/d/ID/edit
      const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch) return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w400`;
      // ?id=ID (open link)
      const openId = u.searchParams.get('id');
      if (openId) return `https://drive.google.com/thumbnail?id=${openId}&sz=w400`;
    } catch { /* fall through */ }
    return raw;
  }
  function esPublicado(value) {
    if (value === false || value === 0) return false;
    return !['no', 'false', '0', 'oculto', 'borrador'].includes(normal(value));
  }
  function convertirEvento(item, hoy = fechaEnLima(), index = 0) {
    if (!item || typeof item !== 'object' || !esPublicado(item.Publicado ?? item.publicado)) return null;
    const fecha = normalizarFecha(item.Fecha ?? item.fecha);
    const fechaFin = normalizarFecha(item.FechaFin ?? item.fechaFin);
    const estadoManual = texto(item.EstadoManual ?? item.estadoManual ?? item.Estado ?? item.estado);
    const tipo = texto(item.Tipo ?? item.tipo) || 'Evento';
    const esPublicacion = ['publicacion', 'noticia', 'articulo', 'comunicado'].includes(normal(tipo));
    const titulo = texto(item.Titulo ?? item.titulo) || 'Capacitación CECARD';
    const docentes = item.DocentesIds ?? item.docentesIds ?? [];
    return {
      id: texto(item.Id ?? item.id) || `evento-${index}`,
      titulo, fecha, fechaFin, estadoManual,
      estado: esPublicacion ? 'Publicación' : calcularEstado(fecha, estadoManual, hoy, fechaFin),
      tipo, esPublicacion, esReglamento: normal(tipo) === 'reglamento', anio: /^\d{4}$/.test(texto(item.Anio ?? item.anio)) ? texto(item.Anio ?? item.anio) : fecha ? fecha.slice(0, 4) : 'Por confirmar',
      descripcion: texto(item.Descripcion ?? item.descripcion),
      imagen: urlSegura(item.ImagenUrl ?? item.imagenUrl ?? item.imagen ?? item.img),
      pdf: urlSegura(item.PdfUrl ?? item.pdfUrl ?? item.pdf),
      registro: urlSegura(item.RegistroUrl ?? item.registroUrl),
      modalidad: texto(item.Modalidad ?? item.modalidad),
      docentesIds: Array.isArray(docentes) ? docentes.map(texto) : texto(docentes).split(',').map(texto).filter(Boolean)
    };
  }
  function listaTexto(value) {
    return (Array.isArray(value) ? value : value ? [value] : []).map(texto).filter(Boolean);
  }
  function actividadCoincide(actividad, evento) {
    if (!actividad.fecha || actividad.fecha !== evento.fecha) return false;
    const titulo = normal(evento.titulo);
    return actividad.claves.length ? actividad.claves.some(clave => titulo.includes(normal(clave))) : titulo === normal(actividad.titulo);
  }
  function docenteParticipa(docente, evento) {
    return evento.docentesIds.includes(docente.id) || docente.eventosIds.includes(evento.id) || docente.actividades.some(a => actividadCoincide(a, evento));
  }
  function convertirDocente(item, index = 0) {
    if (!item || !esPublicado(item.publicado ?? item.Publicado)) return null;
    const nombre = texto(item.nombre ?? item.Nombre);
    if (!nombre) return null;
    const especialidades = item.especialidades ?? item.Especialidades ?? [];
    const ordenRaw = item.orden ?? item.Orden ?? item.order ?? item.Order;
    const orden = (ordenRaw !== undefined && ordenRaw !== null && ordenRaw !== '') ? Number(ordenRaw) : Infinity;
    return {
      id: texto(item.id ?? item.Id) || `docente-${index}`, nombre,
      orden: Number.isFinite(orden) ? orden : Infinity,
      cargo: texto(item.cargo ?? item.Cargo), bio: texto(item.bio ?? item.Bio),
      formacion: listaTexto(item.formacion ?? item.Formacion),
      experiencia: listaTexto(item.experiencia ?? item.Experiencia),
      eventosIds: listaTexto(item.eventosIds),
      actividades: (Array.isArray(item.actividades) ? item.actividades : []).filter(a => a && typeof a === 'object').map(a => ({
        fecha: normalizarFecha(a.fecha), titulo: texto(a.titulo), rol: texto(a.rol),
        modalidad: texto(a.modalidad), horario: texto(a.horario), claves: listaTexto(a.claves)
      })),
      foto: urlImagen(item.foto ?? item.Foto ?? item.fotoUrl ?? item.FotoUrl ?? item.imagenUrl ?? item.ImagenUrl), perfilUrl: urlSegura(item.perfilUrl ?? item.PerfilUrl),
      especialidades: (Array.isArray(especialidades) ? especialidades : texto(especialidades).split(',')).map(texto).filter(Boolean),
      iniciales: nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase()
    };
  }
  function convertirConvenio(item, index = 0) {
    if (!item || !esPublicado(item.publicado ?? item.Publicado ?? item.esPublicado)) return null;
    const nombre = texto(item.nombre ?? item.Nombre ?? item.titulo ?? item.Titulo);
    if (!nombre) return null;
    const imgId = texto(item.imgId ?? item.ImgId ?? item.imagenId ?? item.ImagenId);
    const imgRaw = texto(item.imgUrl ?? item.ImgUrl ?? item.imagenUrl ?? item.ImagenUrl ?? item.img ?? item.Img);
    const imagen = urlImagen(imgRaw || (imgId ? `https://drive.google.com/thumbnail?id=${imgId}&sz=w1000` : ''));
    const ordenRaw = item.orden ?? item.Orden ?? item.order ?? item.Order;
    const orden = (ordenRaw !== undefined && ordenRaw !== null && ordenRaw !== '') ? Number(ordenRaw) : Infinity;
    return {
      id: texto(item.Id ?? item.id) || `convenio-${index}`,
      nombre,
      descripcion: texto(item.descripcion ?? item.Descripcion),
      imagen,
      orden: Number.isFinite(orden) ? orden : Infinity
    };
  }
  function miniaturaVideo(link, ogImage = '') {
    const og = urlSegura(ogImage);
    if (og) return og;
    const raw = urlSegura(link);
    if (!raw) return '';
    const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
    if (ytMatch && ytMatch[1]) return `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    if (raw.includes('drive.google.com')) return urlImagen(raw);
    const dmMatch = raw.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([A-Za-z0-9]+)/i);
    if (dmMatch && dmMatch[1]) return `https://www.dailymotion.com/thumbnail/video/${dmMatch[1]}`;
    try {
      const cached = sessionStorage.getItem(`cecard_og_${raw}`);
      if (cached) return urlSegura(cached);
    } catch { /* ignore */ }
    return '';
  }
  async function resolverOgImage(link) {
    const raw = urlSegura(link);
    if (!raw) return '';
    const directa = miniaturaVideo(raw);
    if (directa) return directa;
    try {
      const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(raw)}`);
      if (r.ok) {
        const j = await r.json();
        const img = urlSegura(j?.data?.image?.url || j?.data?.logo?.url);
        if (img) {
          try { sessionStorage.setItem(`cecard_og_${raw}`, img); } catch { /* ignore */ }
          return img;
        }
      }
    } catch { /* ignore */ }
    try {
      const r2 = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(raw)}`);
      if (r2.ok) {
        const j2 = await r2.json();
        const thumb = urlSegura(j2?.thumbnail_url);
        if (thumb) {
          try { sessionStorage.setItem(`cecard_og_${raw}`, thumb); } catch { /* ignore */ }
          return thumb;
        }
      }
    } catch { /* ignore */ }
    return '';
  }
  function convertirVideo(item, index = 0) {
    if (!item || !esPublicado(item.publicado ?? item.Publicado ?? item.esPublicado)) return null;
    const nombre = texto(item.nombre ?? item.Nombre ?? item.titulo ?? item.Titulo);
    const link = urlSegura(item.link ?? item.Link ?? item.url ?? item.Url ?? item.videoUrl ?? item.VideoUrl);
    if (!nombre || !link) return null;
    const ogRaw = texto(item.ogImage ?? item.miniatura ?? item.OgImage ?? item.Miniatura);
    const miniatura = miniaturaVideo(link, ogRaw);
    const ordenRaw = item.orden ?? item.Orden ?? item.order ?? item.Order;
    const orden = (ordenRaw !== undefined && ordenRaw !== null && ordenRaw !== '') ? Number(ordenRaw) : Infinity;
    return {
      id: texto(item.Id ?? item.id) || `video-${index}`,
      nombre,
      descripcion: texto(item.descripcion ?? item.Descripcion),
      link,
      miniatura,
      orden: Number.isFinite(orden) ? orden : Infinity
    };
  }
  function convertirCurso(item, index = 0) {
    if (!item || typeof item !== 'object') return null;
    const estado = texto(item.estado ?? item.Estado ?? 'Publicado');
    if (normal(estado) !== 'publicado') return null;
    const nombre = texto(item.nombre ?? item.Nombre);
    if (!nombre) return null;
    const idCurso = texto(item.idCurso ?? item.Id ?? item.id) || `curso-${index}`;
    const docenteRaw = item.docente && typeof item.docente === 'object' ? item.docente : null;
    const docente = docenteRaw ? {
      id: texto(docenteRaw.id ?? docenteRaw.Id),
      nombre: texto(docenteRaw.nombre ?? docenteRaw.Nombre),
      cargo: texto(docenteRaw.cargo ?? docenteRaw.Cargo),
      bio: texto(docenteRaw.bio ?? docenteRaw.Bio),
      foto: urlImagen(docenteRaw.fotoUrl ?? docenteRaw.FotoUrl ?? docenteRaw.foto),
      especialidades: (Array.isArray(docenteRaw.especialidades)
        ? docenteRaw.especialidades
        : texto(docenteRaw.especialidades).split(',')).map(texto).filter(Boolean),
      iniciales: texto(docenteRaw.nombre ?? 'DC').split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase()
    } : null;

    const recursosRaw = Array.isArray(item.recursos) ? item.recursos : [];
    const recursos = recursosRaw
      .filter(r => r && esPublicado(r.publicado ?? r.Publicado ?? r.esPublicado ?? 'SI'))
      .map((r, ri) => {
        const tipo = texto(r.tipo ?? r.Tipo) || 'Enlace';
        const url = urlSegura(r.url ?? r.Url);
        const ogRaw = texto(r.miniatura ?? r.ogImage);
        const miniatura = normal(tipo) === 'video' ? miniaturaVideo(url, ogRaw) : '';
        return {
          idRecurso: texto(r.idRecurso ?? r.id) || `rec-${ri}`,
          idCurso,
          nombre: texto(r.nombre ?? r.Nombre) || 'Recurso educativo',
          descripcion: texto(r.descripcion ?? r.Descripcion),
          tipo,
          url,
          miniatura,
          orden: Number(r.orden ?? 999) || 999
        };
      })
      .sort((a, b) => a.orden - b.orden);

    const evalsRaw = Array.isArray(item.evaluaciones) ? item.evaluaciones : [];
    const evaluaciones = evalsRaw.map((ev, ei) => {
      const tipo = texto(ev.tipo ?? 'test').toLowerCase();
      const tipoEtiqueta = texto(ev.tipoEtiqueta) || (tipo === 'examen' ? 'Examen' : tipo === 'simulacro' ? 'Simulacro de examen' : 'Test');
      return {
        idEvaluacion: texto(ev.idEvaluacion ?? ev.id) || `ev-${ei}`,
        idCurso,
        nombre: texto(ev.nombre ?? 'Evaluación'),
        descripcion: texto(ev.descripcion),
        tipo,
        tipoEtiqueta,
        creditosRequeridos: Number(ev.creditosRequeridos) || 0,
        fechaInicio: normalizarFecha(ev.fechaInicio) || texto(ev.fechaInicio),
        fechaFin: normalizarFecha(ev.fechaFin) || texto(ev.fechaFin),
        disponible: ev.disponible !== false,
        estadoDisponibilidad: texto(ev.estadoDisponibilidad || 'Disponible'),
        motivoDisponibilidad: texto(ev.motivoDisponibilidad),
        intentosMaximos: Number(ev.intentosMaximos) || 0,
        totalPreguntas: Number(ev.totalPreguntas) || 0,
        modalidadCorreccion: texto(ev.modalidadCorreccion || 'parcial')
      };
    });

    return {
      idCurso,
      nombre,
      descripcion: texto(item.descripcion ?? item.Descripcion),
      idDocente: texto(item.idDocente),
      docente,
      estado,
      fechaInicio: normalizarFecha(item.fechaInicio) || texto(item.fechaInicio),
      fechaFin: normalizarFecha(item.fechaFin) || texto(item.fechaFin),
      recursos,
      evaluaciones
    };
  }
  function fechaTexto(fecha, larga = false) {
    if (!fecha) return 'Fecha por confirmar';
    const [y, m, d] = fecha.split('-');
    return larga ? `${+d} de ${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][+m - 1]} de ${y}` : `${d}/${m}/${y}`;
  }
  function ordenarEventos(items) {
    const rank = e => ({ 'En curso': 0, 'Próximamente': 1, 'Publicación': 2, 'Fecha por confirmar': 3, 'Finalizado': 4, 'Suspendido': 5, 'Cancelado': 6 }[e.estado] ?? 7);
    return [...items].sort((a, b) => rank(a) - rank(b) || (['En curso','Próximamente'].includes(a.estado) ? (a.fecha || '').localeCompare(b.fecha || '') : (b.fecha || '').localeCompare(a.fecha || '')) || a.titulo.localeCompare(b.titulo, 'es'));
  }
  global.CecardModels = Object.freeze({ ZONA, texto, normal, normalizarFecha, fechaEnLima, calcularEstado, safe, urlSegura, urlImagen, esPublicado, miniaturaVideo, resolverOgImage, convertirEvento, convertirDocente, convertirConvenio, convertirVideo, convertirCurso, fechaTexto, ordenarEventos, actividadCoincide, docenteParticipa });
})(globalThis);
