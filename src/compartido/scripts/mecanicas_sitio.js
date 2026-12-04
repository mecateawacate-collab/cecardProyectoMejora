function initializeMobileNavigation() {
  const menuButton = document.querySelector('#menuBtn');
  const mobileMenu = document.querySelector('#mobileMenu');

  if (!menuButton || !mobileMenu) return;

  menuButton.addEventListener('click', () => {
    const isOpening = mobileMenu.classList.contains('hidden');
    mobileMenu.classList.toggle('hidden');
    menuButton.setAttribute('aria-expanded', String(isOpening));
  });

  mobileMenu.querySelectorAll('.accordion-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const content = button.nextElementSibling;
      if (!(content instanceof HTMLElement)) return;

      const isOpening = content.classList.contains('hidden');
      content.classList.toggle('hidden');
      button.setAttribute('aria-expanded', String(isOpening));
    });
  });
}

function initializeWhatsAppTooltip() {
  const tooltip = document.querySelector('#whatsappTooltip');
  if (!(tooltip instanceof HTMLElement)) return;

  const showTooltip = () => {
    tooltip.classList.remove('hidden', 'animate-fade');
    void tooltip.offsetWidth;
    tooltip.classList.add('animate-fade');

    window.setTimeout(() => {
      tooltip.classList.add('hidden');
      tooltip.classList.remove('animate-fade');
    }, 6000);
  };

  window.setTimeout(showTooltip, 5000);
  window.setInterval(showTooltip, 20000);
}

document.addEventListener('DOMContentLoaded', () => {
  initializeMobileNavigation();
  initializeWhatsAppTooltip();
});
