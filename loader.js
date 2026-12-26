// loader.js
(() => {
  const loader = document.getElementById("app-loader");
  const fill = document.getElementById("loader-fill");
  const status = document.getElementById("loader-status");

  const setProgreso = (pct, texto) => {
    if (fill) fill.style.width = `${pct}%`;
    if (status && texto) status.textContent = texto;
  };

  // Permite que animacion.js avance el porcentaje en hitos reales
  window.SimuladorLoader = {
    progreso: setProgreso,
    ocultar() {
      if (!loader) return;
      loader.setAttribute("aria-busy", "false");
      loader.classList.add("is-done");
      setTimeout(() => loader.remove(), 550);
    },
  };

  setProgreso(25, "Cargando estructura...");

  const esperarLoad =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise((r) => window.addEventListener("load", r, { once: true }));

  Promise.all([esperarLoad, document.fonts?.ready ?? Promise.resolve()]).then(() => {
    setProgreso(65, "Preparando chasis...");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.dispatchEvent(new CustomEvent("simulador:recursos-listos"));
      });
    });
  });
})();