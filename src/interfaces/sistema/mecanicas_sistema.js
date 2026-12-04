// Mecánicas locales exclusivas de la interfaz sistema.
(function () {
  function inicializarModalGuia() {
    const dialog = document.getElementById('modalGuiaSistema');
    const btnAbrir = document.getElementById('btnAbrirGuiaSistema');
    const botonesCerrar = document.querySelectorAll('[data-cerrar-guia]');

    if (!dialog || typeof dialog.showModal !== 'function') return;

    const abrirModal = () => {
      if (!dialog.open) {
        dialog.showModal();
      }
    };

    const cerrarModal = () => {
      if (dialog.open) {
        dialog.close();
      }
    };

    if (btnAbrir) {
      btnAbrir.addEventListener('click', abrirModal);
    }

    botonesCerrar.forEach((btn) => {
      btn.addEventListener('click', cerrarModal);
    });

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

    // Mostrar automáticamente cada vez que se ingresa a sistema.html
    abrirModal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarModalGuia);
  } else {
    inicializarModalGuia();
  }
})();

