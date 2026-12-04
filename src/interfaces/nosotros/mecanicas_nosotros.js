(() => {
  function initProfileCards() {
    const profileCards = [
      ...document.querySelectorAll("#consejo-arbitraje article"),
      ...document.querySelectorAll("#personal-administrativo article")
    ];

    profileCards.forEach((card) => {
      const bioParagraphs = [...card.querySelectorAll("p.text-gray-700")];

      if (bioParagraphs.length === 0) return;

      const firstParagraph = bioParagraphs[0];
      const parent = firstParagraph.parentElement;

      if (!parent) return;

      // Evita crear nuevamente el bloque si Astro vuelve a cargar la página.
      if (parent.querySelector(":scope > .profile-bio-collapse")) return;

      const bioBox = document.createElement("div");
      bioBox.className = "profile-bio-collapse space-y-4";

      parent.insertBefore(bioBox, firstParagraph);

      bioParagraphs.forEach((paragraph) => {
        bioBox.appendChild(paragraph);
      });

      const button = document.createElement("button");
      button.type = "button";
      button.className = "profile-read-more";
      button.setAttribute("aria-expanded", "false");
      button.innerHTML = `
        <span>Ver más</span>
        <i class="fas fa-chevron-down" aria-hidden="true"></i>
      `;

      bioBox.insertAdjacentElement("afterend", button);

      requestAnimationFrame(() => {
        // Si el contenido ya cabe completo, no mostramos un botón innecesario.
        if (bioBox.scrollHeight <= bioBox.clientHeight + 8) {
          bioBox.classList.add("is-expanded");
          button.remove();
        }
      });

      button.addEventListener("click", () => {
        const opening = !bioBox.classList.contains("is-expanded");

        bioBox.classList.toggle("is-expanded", opening);
        button.classList.toggle("is-open", opening);
        button.setAttribute("aria-expanded", String(opening));

        const label = button.querySelector("span");
        if (label) {
          label.textContent = opening ? "Ver menos" : "Ver más";
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initProfileCards, { once: true });
  } else {
    initProfileCards();
  }

  // También funciona si más adelante activas View Transitions de Astro.
  document.addEventListener("astro:page-load", initProfileCards);
})();
