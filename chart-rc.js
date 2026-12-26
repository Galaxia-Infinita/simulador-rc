// chart-rc.js — Cálculos RC, gráfica V(t) y 3 KPIs (se actualizan al terminar la simulación)
(() => {
  const inputMasa = document.getElementById("param-masa");
  const inputVelocidad = document.getElementById("param-velocidad");
  const inputCapacitancia = document.getElementById("param-capacitancia");
  const inputResistencia = document.getElementById("param-resistencia");

  const valMasa = document.getElementById("val-masa");
  const valVelocidad = document.getElementById("val-velocidad");
  const valCapacitancia = document.getElementById("val-capacitancia");
  const valResistencia = document.getElementById("val-resistencia");

  const kpiEnergia = document.getElementById("kpi-energia");
  const kpiPerdidas = document.getElementById("kpi-perdidas");
  const kpiTau = document.getElementById("kpi-tau");

  const canvasVoltaje = document.getElementById("graficoVoltajeRC");
  let chartVoltaje = null;

  function actualizarVisualSlider(slider) {
    if (!slider) return;
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    const val = parseFloat(slider.value);
    const ratio = max > min ? (val - min) / (max - min) : 0;

    const thumbSize = 14;
    const anchoTotal = slider.clientWidth || 240;
    const recorridoUtil = Math.max(0, anchoTotal - thumbSize);
    const posicionCentroPx = thumbSize / 2 + ratio * recorridoUtil;

    slider.style.setProperty("--fill-px", `${posicionCentroPx.toFixed(1)}px`);
  }

// Solo actualiza el numerito y la barrita azul al mover los circulitos
  function actualizarBadgesYSliders() {
    if (valMasa && inputMasa) valMasa.textContent = parseFloat(inputMasa.value).toFixed(0);
    if (valVelocidad && inputVelocidad) valVelocidad.textContent = parseFloat(inputVelocidad.value).toFixed(0);
    if (valCapacitancia && inputCapacitancia) valCapacitancia.textContent = parseFloat(inputCapacitancia.value).toFixed(0);
    if (valResistencia && inputResistencia) valResistencia.textContent = parseFloat(inputResistencia.value).toFixed(1);

    [inputMasa, inputVelocidad, inputCapacitancia, inputResistencia].forEach(actualizarVisualSlider);
  }

function formatearEnergiaKJ(joules) {
    return `${(joules / 1000).toFixed(2)} kJ`;
  }

  function calcularModeloRC() {
    const m = parseFloat(inputMasa?.value ?? 1200);
    const v0 = parseFloat(inputVelocidad?.value ?? 25);
    const C = parseFloat(inputCapacitancia?.value ?? 50);
    const R = parseFloat(inputResistencia?.value ?? 2.5);

    const energiaCineticaJ = 0.5 * m * v0 * v0;
    const tau = R * C;

    // Reparto 50% energía recuperada / 50% pérdidas Joule (en Joules para cálculo de V, y mostrado en kJ)
    const energiaRecuperadaJ = energiaCineticaJ * 0.5;
    const perdidasJouleJ = energiaCineticaJ * 0.5;

    const voltajeFinal = Math.sqrt((2 * energiaRecuperadaJ) / Math.max(C, 0.01));

    // Ventana temporal hasta 5*tau para apreciar toda la curva de carga V(t)
    const tiempoTotal = Math.max(tau * 5, 0.5);
    const numPuntos = 40;
    const etiquetasTiempo = [];
    const datosVoltaje = [];

    for (let i = 0; i <= numPuntos; i++) {
      const t = (i / numPuntos) * tiempoTotal;
      etiquetasTiempo.push(`${t.toFixed(2)}s`);
      const vt = voltajeFinal * (1 - Math.exp(-t / Math.max(tau, 0.01)));
      datosVoltaje.push(Number(vt.toFixed(2)));
    }

    return {
      tau,
      energiaRecuperadaJ,
      perdidasJouleJ,
      etiquetasTiempo,
      datosVoltaje
    };
  }

  function actualizarKPIs(modelo) {
    if (kpiEnergia) kpiEnergia.textContent = formatearEnergiaKJ(modelo.energiaRecuperadaJ);
    if (kpiPerdidas) kpiPerdidas.textContent = formatearEnergiaKJ(modelo.perdidasJouleJ);
    if (kpiTau) kpiTau.textContent = `${modelo.tau.toFixed(2)} s`;
  }

  function crearEstiloLuminosoRC(ctx, altoCanvas) {
    const alto = altoCanvas || 190;
    const gradienteArea = ctx.createLinearGradient(0, 0, 0, alto);
    gradienteArea.addColorStop(0, "rgba(56, 189, 248, 0.36)");
    gradienteArea.addColorStop(0.55, "rgba(59, 130, 246, 0.14)");
    gradienteArea.addColorStop(1, "rgba(37, 99, 235, 0.0)");

    return {
      borderColor: "#38BDF8",
      backgroundColor: gradienteArea
    };
  }

  const pluginGlowCurvaRC = {
    id: "glowCurvaRC",
    beforeDatasetDraw(chart, args) {
      if (args.index !== 0) return;
      const { ctx } = chart;
      ctx.save();
      ctx.shadowColor = "rgba(56, 189, 248, 0.75)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    },
    afterDatasetDraw(chart, args) {
      if (args.index !== 0) return;
      chart.ctx.restore();
    }
  };

  function inicializarGraficaRC() {
    if (!canvasVoltaje || typeof Chart === "undefined") return;

    const ctx = canvasVoltaje.getContext("2d");
    const inicial = calcularModeloRC();

    if (chartVoltaje) {
      chartVoltaje.destroy();
    }

    const estilo = crearEstiloLuminosoRC(ctx, canvasVoltaje.clientHeight);
    const pluginsActivos = typeof pluginGlowCurvaRC !== "undefined" ? [pluginGlowCurvaRC] : [];

    chartVoltaje = new Chart(ctx, {
      type: "line",
      plugins: pluginsActivos,
      data: {
        labels: inicial.etiquetasTiempo,
        datasets: [
          {
            label: "Voltaje del Capacitor V(t) [V]",
            data: inicial.datosVoltaje,
            borderColor: estilo.borderColor,
            backgroundColor: estilo.backgroundColor,
            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.35,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 450
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#0b1426",
            titleColor: "#f8fafc",
            bodyColor: "#93c5fd",
            borderColor: "rgba(56, 189, 248, 0.3)",
            borderWidth: 1
          }
        },
        scales: {
          x: {
            grid: { color: "rgba(148, 163, 184, 0.08)" },
            ticks: { color: "#64748b", maxTicksLimit: 5, font: { size: 11 } }
          },
          y: {
            beginAtZero: true,
            grid: { color: "rgba(148, 163, 184, 0.12)" },
            ticks: { color: "#64748b", maxTicksLimit: 5, font: { size: 11 } }
          }
        }
      }
    });

    actualizarKPIs(inicial);
  }
  
  // Se llama SOLO después de presionar Simular Rendimiento y terminar la simulación
  function mostrarResultadosSimulacionRC() {
    const modelo = calcularModeloRC();
    actualizarKPIs(modelo);

    if (chartVoltaje) {
      chartVoltaje.data.labels = modelo.etiquetasTiempo;
      chartVoltaje.data.datasets[0].data = modelo.datosVoltaje;
      chartVoltaje.update();
    }
  }

  [inputMasa, inputVelocidad, inputCapacitancia, inputResistencia].forEach((input) => {
    if (input) {
      input.addEventListener("input", actualizarBadgesYSliders);
    }
  });

  window.addEventListener("resize", actualizarBadgesYSliders);

  document.addEventListener("DOMContentLoaded", () => {
    actualizarBadgesYSliders();
    inicializarGraficaRC();
  });

  window.ModuloChartRC = {
    mostrarResultados: mostrarResultadosSimulacionRC
  };
})();