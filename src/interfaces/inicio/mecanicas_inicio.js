function initializeHeroCarousel() {
  const image = document.querySelector('#referImg');
  const title = document.querySelector('#textH1');
  const link = document.querySelector('#botonRefer');
  const previousButton = document.querySelector('#prev');
  const nextButton = document.querySelector('#next');

  if (!image || !title || !link || !previousButton || !nextButton) return;

  const slides = [
    {
      image: '/img/local/6.jpg',
      title: 'Conciliación Extrajudicial',
      href: '/servicios/conciliacion.html',
    },
    {
      image: '/img/local/exterior_mejorado.png',
      title: 'Arbitrajes',
      href: '/servicios/arbitraje.html',
    },
    {
      image: '/img/local/15.jpg',
      title: 'Juntas de Prevención y Resolución de Disputas',
      href: '/servicios/jprd.html',
    },
    {
      image: '/img/inicio/1.webp',
      title: 'Capacitaciones',
      href: '/servicios/capacitaciones.html',
    },
  ];

  const intervalTime = 5000;
  let currentIndex = 0;
  let intervalId;

  const updateSlide = () => {
    title.style.opacity = '0';
    title.style.transform = 'translateY(30px)';
    link.style.opacity = '0';
    link.style.transform = 'translateY(30px)';

    window.setTimeout(() => {
      const slide = slides[currentIndex];
      image.src = slide.image;
      title.textContent = slide.title;
      link.href = slide.href;

      window.setTimeout(() => {
        title.style.transition = 'all 0.6s ease';
        title.style.opacity = '1';
        title.style.transform = 'translateY(0)';
        link.style.transition = 'all 0.6s ease';
        link.style.opacity = '1';
        link.style.transform = 'translateY(0)';
      }, 50);
    }, 300);
  };

  const stopAutoSlide = () => window.clearInterval(intervalId);
  const startAutoSlide = () => {
    stopAutoSlide();
    intervalId = window.setInterval(() => changeSlide(1), intervalTime);
  };

  const changeSlide = (direction) => {
    currentIndex = (currentIndex + direction + slides.length) % slides.length;
    updateSlide();
    startAutoSlide();
  };

  previousButton.addEventListener('click', () => changeSlide(-1));
  nextButton.addEventListener('click', () => changeSlide(1));
  image.addEventListener('mouseenter', stopAutoSlide);
  image.addEventListener('mouseleave', startAutoSlide);

  updateSlide();
  startAutoSlide();
}

function initializeContactForm() {
  const form = document.querySelector('#contact-form');
  if (!(form instanceof HTMLFormElement)) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    const submitButton = form.querySelector('button[type="submit"]');
    const originalLabel = submitButton?.textContent ?? 'Enviar mensaje';

    if (submitButton instanceof HTMLButtonElement) {
      submitButton.disabled = true;
      submitButton.textContent = 'Enviando...';
    }

    try {
      await enviarContactoBackend(form);

      if (window.Swal) {
        await window.Swal.fire({
          icon: 'success',
          title: '¡Mensaje enviado!',
          text: 'Tu mensaje ha sido enviado correctamente.',
          confirmButtonColor: '#3B2E6D',
        });
      }

      form.reset();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

      if (window.Swal) {
        await window.Swal.fire({
          icon: 'error',
          title: 'Error al enviar',
          text: message,
          confirmButtonColor: '#d33',
        });
      } else {
        window.alert(message);
      }
    } finally {
      if (submitButton instanceof HTMLButtonElement) {
        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
      }
    }
  });
}

function initializeComunicadoModal() {
  const STORAGE_KEY = 'cecard_comunicado_inicio_visto';
  const dialog = document.getElementById('modalComunicadoInicio');
  const botonesCerrar = document.querySelectorAll('[data-cerrar-comunicado]');

  if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== 'function') return;

  const marcarComoVisto = () => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  };

  const cerrarModal = () => {
    if (dialog.open) {
      dialog.close();
    }
  };

  botonesCerrar.forEach((btn) => {
    btn.addEventListener('click', cerrarModal);
  });

  dialog.addEventListener('close', marcarComoVisto);

  // Fallback para navegadores sin soporte nativo de closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;

      const rect = dialog.getBoundingClientRect();
      const isDialogContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;

      if (isDialogContent) return;

      dialog.close();
    });
  }

  let yaVisto = false;
  try {
    yaVisto = window.sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    yaVisto = false;
  }

  if (!yaVisto && !dialog.open) {
    dialog.showModal();
    marcarComoVisto();
  }
}

function initializeConveniosCarousel() {
  const viewport = document.getElementById('conveniosMarqueeViewport');
  const track = document.getElementById('conveniosMarqueeTrack');

  if (!viewport || !track) return;

  const primaryGroup = track.querySelector('[data-marquee-group="primary"]');
  const cloneGroup = track.querySelector('[data-marquee-group="clone"]');

  if (!(primaryGroup instanceof HTMLElement) || !(cloneGroup instanceof HTMLElement)) return;

  const baseItems = Array.from(primaryGroup.children).filter(
    (item) => !item.hasAttribute('data-marquee-repeat'),
  );

  if (baseItems.length === 0) return;

  const syncMarqueeGroups = () => {
    primaryGroup.querySelectorAll('[data-marquee-repeat]').forEach((el) => el.remove());

    const viewportWidth = Math.max(viewport.clientWidth, window.innerWidth, 1200);
    let safetyCounter = 0;

    while (primaryGroup.scrollWidth < viewportWidth * 1.5 && safetyCounter < 12) {
      baseItems.forEach((item) => {
        const clone = item.cloneNode(true);
        if (clone instanceof HTMLElement) {
          clone.setAttribute('data-marquee-repeat', '');
          clone.setAttribute('aria-hidden', 'true');
          const img = clone.querySelector('img');
          if (img) {
            img.alt = '';
          }
          primaryGroup.appendChild(clone);
        }
      });
      safetyCounter += 1;
    }

    cloneGroup.innerHTML = '';
    Array.from(primaryGroup.children).forEach((item) => {
      const clone = item.cloneNode(true);
      if (clone instanceof HTMLElement) {
        clone.setAttribute('aria-hidden', 'true');
        const img = clone.querySelector('img');
        if (img) {
          img.alt = '';
        }
        cloneGroup.appendChild(clone);
      }
    });

    const pixelsPerSecond = 52;
    const durationSeconds = Math.max(23, Math.round(primaryGroup.scrollWidth / pixelsPerSecond));
    viewport.style.setProperty('--marquee-duration', `${durationSeconds}s`);
  };

  syncMarqueeGroups();

  let resizeTimer;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(syncMarqueeGroups, 150);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initializeComunicadoModal();
  initializeHeroCarousel();
  initializeConveniosCarousel();
  initializeContactForm();
});

