function initializeServiceTabs(container) {
  const buttons = [...container.querySelectorAll('.sidebar-btn[data-target]')];
  const cards = [...container.querySelectorAll('.content-card[id]')];

  if (!buttons.length || !cards.length) return;

  function activateTab(targetId) {
    const targetCard = cards.find((card) => card.id === targetId);
    if (!targetCard) return;

    cards.forEach((card) => card.classList.toggle('hidden', card !== targetCard));

    buttons.forEach((button) => {
      const isActive = button.dataset.target === targetId;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.target));
  });

  const initialTarget = buttons.find((button) => button.classList.contains('active'))?.dataset.target
    || buttons[0]?.dataset.target;

  if (initialTarget) activateTab(initialTarget);
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-service-tabs]').forEach(initializeServiceTabs);
});
