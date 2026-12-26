document.addEventListener("DOMContentLoaded", () => {
  const btnSimular = document.getElementById("btn-simular");
  const svg = document.querySelector("#vehiculo-container svg");
  const lucesDelanteras = document.getElementById("lucesdelanteras");

  // 1. CREAR LOS HACES CÓNICOS Y DEGRADADOS EN EL SVG AUTOMÁTICAMENTE
  function crearHacesDeLuz() {
    const svgNS = "http://www.w3.org/2000/svg";

    // Asegurar que exista <defs> en el SVG
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svg.prepend(defs);
    }

    // Degradado vertical (brillante en el foco y se desvanece hacia arriba)
    const grad = document.createElementNS(svgNS, "linearGradient");
    grad.setAttribute("id", "gradiente-faro");
    grad.setAttribute("x1", "0%");
    grad.setAttribute("y1", "100%"); // Base en el faro
    grad.setAttribute("x2", "0%");
    grad.setAttribute("y2", "0%");   // Punta hacia arriba

    grad.innerHTML = `
      <stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.75" />
      <stop offset="45%" stop-color="#38BDF8" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
    `;
    defs.appendChild(grad);

    // Filtro de desenfoque suave para que la luz no tenga bordes duros
    const blur = document.createElementNS(svgNS, "filter");
    blur.setAttribute("id", "blur-faro");
    blur.setAttribute("x", "-30%");
    blur.setAttribute("y", "-30%");
    blur.setAttribute("width", "160%");
    blur.setAttribute("height", "160%");
    blur.innerHTML = `<feGaussianBlur stdDeviation="8" />`;
    defs.appendChild(blur);

    // Grupo contenedor para ambos conos de luz
    const grupoHaces = document.createElementNS(svgNS, "g");
    grupoHaces.setAttribute("id", "haces-delanteros");
    grupoHaces.setAttribute("filter", "url(#blur-faro)");

    // Cono Izquierdo (nace en el faro izquierdo X:120..180, Y:105 y se abre hacia arriba Y:-40)
    const conoIzq = document.createElementNS(svgNS, "polygon");
    conoIzq.setAttribute("points", "122,108 180,92 215,-40 70,-40");
    conoIzq.setAttribute("fill", "url(#gradiente-faro)");

    // Cono Derecho (nace en el faro derecho X:370..430, Y:105 y se abre hacia arriba Y:-40)
    const conoDer = document.createElementNS(svgNS, "polygon");
    conoDer.setAttribute("points", "370,92 428,108 480,-40 335,-40");
    conoDer.setAttribute("fill", "url(#gradiente-faro)");

    grupoHaces.appendChild(conoIzq);
    grupoHaces.appendChild(conoDer);

    // Insertar los haces justo detrás de los focos para que el cristal quede nítido encima
    lucesDelanteras.parentNode.insertBefore(grupoHaces, lucesDelanteras);
    return grupoHaces;
  }

  const hacesDelanteros = crearHacesDeLuz();

  // 2. ESTADO INICIAL EN REPOSO (Faros y haces apagados)
  function prepararEstadoInicial() {
    gsap.set(lucesDelanteras, { opacity: 0.15, filter: "none" });
    gsap.set(hacesDelanteros, {
      opacity: 0,
      scaleY: 0.2,
      transformOrigin: "50% 100%" // Crece desde el faro hacia arriba
    });

    // Ocultar el grupo de sables generado por JS
    if (sablesData && sablesData.contenedorSables) {
      gsap.set(sablesData.contenedorSables, { opacity: 0 });
    }

    // Si tampoco quieres ver los cables base del SVG antes de simular, apágalos aquí:
    if (grupoCablesOriginal) {
      gsap.set(grupoCablesOriginal, { opacity: 0 }); // O pon 0.15 si prefieres verlos muy tenues
    }
    
    // En prepararEstadoInicial():
    if (rectanguloEncOriginal) {
      gsap.killTweensOf(rectanguloEncOriginal);
      gsap.set(rectanguloEncOriginal, { opacity: 0 });
    }
    if (capaRectNaranja) {
      gsap.killTweensOf(capaRectNaranja);
      gsap.set(capaRectNaranja, { opacity: 0 });
    }
  }

  // 3. MÓDULO 1: ANIMACIÓN DE ARRANQUE (Encendido de faros + proyección cónica)
  function animarArranqueLuces() {
    const tl = gsap.timeline();

    // Destello rápido de encendido de los focos
    tl.to(lucesDelanteras, {
      opacity: 1,
      filter: "drop-shadow(0 0 12px #E0F2FE)",
      duration: 0.15
    })
    .to(lucesDelanteras, { opacity: 0.4, duration: 0.08 })
    .to(lucesDelanteras, { opacity: 1, duration: 0.25 })

    // Proyección del haz cónico hacia arriba simultáneamente
    .to(hacesDelanteros, {
      opacity: 1,
      scaleY: 1,
      duration: 0.65,
      ease: "power3.out"
    }, "-=0.25");

    return tl;
  }
  //----------------------------------------------------------------------------------------

  // --- MÓDULO 2: HUELLAS DINÁMICAS, GLOW DE CURVAS Y RODADURA DE LLANTAS ---
  const arcosGlowLlantas = [];
  const clipsLlantasPorId = {};

  function crearHuellasLlantas() {
      const svgEl = document.querySelector("#vehiculo-container svg");
      if (!svgEl) return [];

      const svgNS = "http://www.w3.org/2000/svg";
      let defs = svgEl.querySelector("defs");
      if (!defs) {
        defs = document.createElementNS(svgNS, "defs");
        svgEl.prepend(defs);
      }

      // Limpiar filtros, máscaras, gradientes y capas de glow previos
      [
        "glow-curva-externa",
        "glow-curva-media",
        "glow-llanta-centro",
        "llantas-glow-arcos",
      ].forEach((id) => {
        const prev = document.getElementById(id);
        if (prev) prev.remove();
      });
      svgEl
        .querySelectorAll(
          '[id^="mask-llanta-"], [id^="grad-llanta-"], [id^="burbuja-llanta-"], [id^="rampa-llanta-"]'
        )
        .forEach((el) => el.remove());

      const crearBlur = (id, stdX, stdY = stdX) => {
        const f = document.createElementNS(svgNS, "filter");
        f.setAttribute("id", id);
        f.setAttribute("x", "-120%");
        f.setAttribute("y", "-90%");
        f.setAttribute("width", "340%");
        f.setAttribute("height", "280%");
        f.innerHTML = `<feGaussianBlur stdDeviation="${stdX} ${stdY}" />`;
        defs.appendChild(f);
      };

      // Menos ancho en X, manteniendo altura/dispersión vertical (Y)
      crearBlur("glow-curva-externa", 6.5, 4.5);
      crearBlur("glow-curva-media", 1.5, 1.8);
      crearBlur("glow-llanta-centro", 10, 6.5);

      const capaArcosGlow = document.createElementNS(svgNS, "g");
      capaArcosGlow.setAttribute("id", "llantas-glow-arcos");
      capaArcosGlow.setAttribute("fill", "none");
      capaArcosGlow.setAttribute("stroke-linecap", "round");
      capaArcosGlow.setAttribute("stroke-linejoin", "round");

      const idsLlantas = ["llanta1", "llanta2", "llanta3", "llanta4"];
      const pistasAnimables = [];
      arcosGlowLlantas.length = 0;

      idsLlantas.forEach((id) => {
        const pathLlanta = document.getElementById(id);
        if (!pathLlanta) return;

        let bbox;
        try {
          bbox = pathLlanta.getBBox();
          if (!bbox || bbox.width === 0 || bbox.height === 0) return;
        } catch (err) {
          console.warn(`No se pudo obtener getBBox() para #${id}:`, err);
          return;
        }

        // 1. Recorte (clipPath) exacto con la forma de la llanta
        const clipId = `clip-${id}`;
        const clipExistente = document.getElementById(clipId);
        if (clipExistente) clipExistente.remove();

        const clip = document.createElementNS(svgNS, "clipPath");
        clip.setAttribute("id", clipId);

        const clonForma = pathLlanta.cloneNode(true);
        clonForma.removeAttribute("id");
        clonForma.setAttribute("fill", "#ffffff");
        clonForma.setAttribute("stroke", "none");
        clip.appendChild(clonForma);
        defs.appendChild(clip);
        clipsLlantasPorId[id] = clipId;

        // 2. Contenedor recortado sobre la llanta para huellas + luz interna sutil
        const grupoRecortado = document.createElementNS(svgNS, "g");
        grupoRecortado.setAttribute("clip-path", `url(#${clipId})`);

        // 3. Tira amplia de labrado con rombos entrelazados
        const tiraHuellas = document.createElementNS(svgNS, "g");
        const pasoY = 12;
        const pasoX = 9;
        const radioX = 3.6;
        const radioY = 4.6;
        const inicioY = bbox.y - pasoY * 65;
        const finY = bbox.y + bbox.height + pasoY * 12;

        let fila = 0;
        for (let y = inicioY; y <= finY; y += pasoY) {
          const offsetX = fila % 2 === 0 ? 0 : pasoX / 2;
          for (let x = bbox.x - pasoX + offsetX; x <= bbox.x + bbox.width + pasoX; x += pasoX) {
            const rombo = document.createElementNS(svgNS, "path");
            rombo.setAttribute(
              "d",
              `M ${x} ${y - radioY} L ${x + radioX} ${y} L ${x} ${y + radioY} L ${x - radioX} ${y} Z`
            );
            rombo.setAttribute("fill", "#202732");
            rombo.setAttribute("fill-opacity", "0.32");
            rombo.setAttribute("stroke", "#3a4d68");
            rombo.setAttribute("stroke-width", "0.7");
            rombo.setAttribute("stroke-opacity", "0.35");
            tiraHuellas.appendChild(rombo);
          }
          fila++;
        }

        grupoRecortado.appendChild(tiraHuellas);

        // 4. Conectar curva de iluminación (#iluminacionllanta1..4)
        const numLlanta = id.replace("llanta", "");
        const curvaOriginal = document.getElementById(`iluminacionllanta${numLlanta}`);

        // Llantas 1 y 3 a la izquierda (-X); 2 y 4 a la derecha (+X)
        const esIzquierda = numLlanta === "1" || numLlanta === "3";
        const dirExterior = esIzquierda ? -1 : 1;

        if (curvaOriginal) {
          const dCurva = curvaOriginal.getAttribute("d");
          gsap.set(curvaOriginal, { opacity: 0 });

          if (dCurva) {
            const gradId = `grad-llanta-${id}`;
            const maskId = `mask-llanta-${id}`;
            const rampaId = `rampa-llanta-${id}`;
            const burbujaGradId = `burbuja-llanta-${id}`;

            // Máscara vertical (se mantiene igual en Y)
            const grad = document.createElementNS(svgNS, "linearGradient");
            grad.setAttribute("id", gradId);
            grad.setAttribute("gradientUnits", "userSpaceOnUse");
            grad.setAttribute("x1", "0");
            grad.setAttribute("y1", String(bbox.y - 10));
            grad.setAttribute("x2", "0");
            grad.setAttribute("y2", String(bbox.y + bbox.height + 10));
            grad.innerHTML = `
              <stop offset="0%" stop-color="#000000"/>
              <stop offset="22%" stop-color="#3a3a3a"/>
              <stop offset="50%" stop-color="#ffffff"/>
              <stop offset="78%" stop-color="#3a3a3a"/>
              <stop offset="100%" stop-color="#000000"/>
            `;
            defs.appendChild(grad);

            const maskDisp = document.createElementNS(svgNS, "mask");
            maskDisp.setAttribute("id", maskId);
            maskDisp.setAttribute("maskUnits", "userSpaceOnUse");
            maskDisp.setAttribute("x", String(bbox.x - 90));
            maskDisp.setAttribute("y", String(bbox.y - 30));
            maskDisp.setAttribute("width", String(bbox.width + 180));
            maskDisp.setAttribute("height", String(bbox.height + 60));
            maskDisp.innerHTML = `<rect x="${bbox.x - 90}" y="${bbox.y - 30}" width="${bbox.width + 180}" height="${bbox.height + 60}" fill="url(#${gradId})"/>`;
            defs.appendChild(maskDisp);

            // Rampa lateral más corta en X (36px en vez de 64px)
            const xBorde = esIzquierda ? bbox.x : bbox.x + bbox.width;
            const xFin = xBorde + dirExterior * 36;
            const rampa = document.createElementNS(svgNS, "linearGradient");
            rampa.setAttribute("id", rampaId);
            rampa.setAttribute("gradientUnits", "userSpaceOnUse");
            rampa.setAttribute("x1", String(xBorde));
            rampa.setAttribute("y1", "0");
            rampa.setAttribute("x2", String(xFin));
            rampa.setAttribute("y2", "0");
            rampa.innerHTML = `
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
              <stop offset="12%" stop-color="#7DD3FC" stop-opacity="0.75"/>
              <stop offset="32%" stop-color="#0257DD" stop-opacity="0.95"/>
              <stop offset="68%" stop-color="#012577" stop-opacity="0.6"/>
              <stop offset="100%" stop-color="#000717" stop-opacity="0"/>
            `;
            defs.appendChild(rampa);

            // Burbuja más pegada al borde y más angosta en X (rx), conservando ry
            const gradBurbuja = document.createElementNS(svgNS, "radialGradient");
            gradBurbuja.setAttribute("id", burbujaGradId);
            gradBurbuja.setAttribute("cx", esIzquierda ? "82%" : "18%");
            gradBurbuja.setAttribute("cy", "50%");
            gradBurbuja.setAttribute("r", "68%");
            gradBurbuja.innerHTML = `
              <stop offset="0%" stop-color="#0257DD" stop-opacity="0.58"/>
              <stop offset="45%" stop-color="#0257DD" stop-opacity="0.34"/>
              <stop offset="78%" stop-color="#012577" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#000717" stop-opacity="0"/>
            `;
            defs.appendChild(gradBurbuja);

            const burbuja = document.createElementNS(svgNS, "ellipse");
            const cxBurbuja = esIzquierda ? bbox.x - 8 : bbox.x + bbox.width + 8;
            const cyBurbuja = bbox.y + bbox.height * 0.5;
            burbuja.setAttribute("cx", String(cxBurbuja));
            burbuja.setAttribute("cy", String(cyBurbuja));
            burbuja.setAttribute("rx", String(Math.max(12, bbox.width * 0.24)));
            burbuja.setAttribute("ry", String(bbox.height * 0.43));
            burbuja.setAttribute("fill", `url(#${burbujaGradId})`);
            burbuja.setAttribute("filter", "url(#glow-curva-externa)");
            burbuja.setAttribute("mask", `url(#${maskId})`);

            // 1) Transición fría oscura hacia el fondo (#000717)
            const pAzulOscuro = document.createElementNS(svgNS, "path");
            pAzulOscuro.setAttribute("d", dCurva);
            pAzulOscuro.setAttribute("stroke", "#012577");
            pAzulOscuro.setAttribute("stroke-width", "14");
            pAzulOscuro.setAttribute("stroke-opacity", "0.55");
            pAzulOscuro.setAttribute("transform", `translate(${dirExterior * 6}, 0)`);
            pAzulOscuro.setAttribute("filter", "url(#glow-llanta-centro)");
            pAzulOscuro.setAttribute("mask", `url(#${maskId})`);

            // 2) Dispersión centrada con rampa multicolor (ancho reducido)
            const pCentroDispersion = document.createElementNS(svgNS, "path");
            pCentroDispersion.setAttribute("d", dCurva);
            pCentroDispersion.setAttribute("stroke", `url(#${rampaId})`);
            pCentroDispersion.setAttribute("stroke-width", "18");
            pCentroDispersion.setAttribute("stroke-opacity", "0.9");
            pCentroDispersion.setAttribute("transform", `translate(${dirExterior * 5.5}, 0)`);
            pCentroDispersion.setAttribute("filter", "url(#glow-llanta-centro)");
            pCentroDispersion.setAttribute("mask", `url(#${maskId})`);

            // 3) Cuerpo azul #0257DD bien visible
            const pAzulCuerpo = document.createElementNS(svgNS, "path");
            pAzulCuerpo.setAttribute("d", dCurva);
            pAzulCuerpo.setAttribute("stroke", "#0257DD");
            pAzulCuerpo.setAttribute("stroke-width", "10");
            pAzulCuerpo.setAttribute("stroke-opacity", "0.82");
            pAzulCuerpo.setAttribute("transform", `translate(${dirExterior * 3}, 0)`);
            pAzulCuerpo.setAttribute("filter", "url(#glow-curva-externa)");

            // 4) Puente cian claro muy contenido
            const pCianPuente = document.createElementNS(svgNS, "path");
            pCianPuente.setAttribute("d", dCurva);
            pCianPuente.setAttribute("stroke", "#7DD3FC");
            pCianPuente.setAttribute("stroke-width", "3.4");
            pCianPuente.setAttribute("stroke-opacity", "0.32");
            pCianPuente.setAttribute("transform", `translate(${dirExterior * 1.2}, 0)`);
            pCianPuente.setAttribute("filter", "url(#glow-curva-media)");

            // 5) Filo blanco nítido (sin tocar)
            const pTrazo = document.createElementNS(svgNS, "path");
            pTrazo.setAttribute("d", dCurva);
            pTrazo.setAttribute("stroke", "#FFFFFF");
            pTrazo.setAttribute("stroke-width", "2.1");
            pTrazo.setAttribute("stroke-opacity", "0.96");
            pTrazo.setAttribute("filter", "url(#glow-curva-media)");

            // 6) Reflejo sutil hacia el interior de la llanta
            const pReflejoInterior = document.createElementNS(svgNS, "path");
            pReflejoInterior.setAttribute("d", dCurva);
            pReflejoInterior.setAttribute("stroke", "#FFFFFF");
            pReflejoInterior.setAttribute("stroke-width", "4.5");
            pReflejoInterior.setAttribute("stroke-opacity", "0.14");
            pReflejoInterior.setAttribute("transform", `translate(${-dirExterior * 3}, 0)`);
            pReflejoInterior.setAttribute("filter", "url(#glow-curva-media)");
            pReflejoInterior.setAttribute("clip-path", `url(#${clipId})`);

            capaArcosGlow.appendChild(pAzulOscuro);
            capaArcosGlow.appendChild(burbuja);
            capaArcosGlow.appendChild(pCentroDispersion);
            capaArcosGlow.appendChild(pAzulCuerpo);
            capaArcosGlow.appendChild(pCianPuente);
            capaArcosGlow.appendChild(pTrazo);
            capaArcosGlow.appendChild(pReflejoInterior);
          }
        }

        pathLlanta.parentNode.insertBefore(grupoRecortado, pathLlanta);
        pistasAnimables.push(tiraHuellas);
      });

      // 5. Conectar curvas de iluminación de los visores (#iluminacionvisor1 y #iluminacionvisor2)
      const configuracionVisores = [
        { id: "iluminacionvisor1", dirExterior: -1 },
        { id: "iluminacionvisor2", dirExterior: 1 },
      ];

      configuracionVisores.forEach(({ id: idVisor, dirExterior }) => {
        const visorOriginal = document.getElementById(idVisor);
        if (!visorOriginal) return;

        const dVisor = visorOriginal.getAttribute("d");
        gsap.set(visorOriginal, { opacity: 0 });

        if (!dVisor) return;

        const pVisorHaloLejano = document.createElementNS(svgNS, "path");
        pVisorHaloLejano.setAttribute("d", dVisor);
        pVisorHaloLejano.setAttribute("stroke", "#012577");
        pVisorHaloLejano.setAttribute("stroke-width", "11");
        pVisorHaloLejano.setAttribute("stroke-opacity", "0.45");
        pVisorHaloLejano.setAttribute("transform", `translate(${dirExterior * 7}, 0)`);
        pVisorHaloLejano.setAttribute("filter", "url(#glow-curva-externa)");

        const pVisorProyeccion = document.createElementNS(svgNS, "path");
        pVisorProyeccion.setAttribute("d", dVisor);
        pVisorProyeccion.setAttribute("stroke", "#0257DD");
        pVisorProyeccion.setAttribute("stroke-width", "6.5");
        pVisorProyeccion.setAttribute("stroke-opacity", "0.65");
        pVisorProyeccion.setAttribute("transform", `translate(${dirExterior * 3.5}, 0)`);
        pVisorProyeccion.setAttribute("filter", "url(#glow-curva-externa)");

        const pVisorCian = document.createElementNS(svgNS, "path");
        pVisorCian.setAttribute("d", dVisor);
        pVisorCian.setAttribute("stroke", "#7DD3FC");
        pVisorCian.setAttribute("stroke-width", "3.2");
        pVisorCian.setAttribute("stroke-opacity", "0.35");
        pVisorCian.setAttribute("transform", `translate(${dirExterior * 1.2}, 0)`);
        pVisorCian.setAttribute("filter", "url(#glow-curva-media)");

        const pVisorTrazo = document.createElementNS(svgNS, "path");
        pVisorTrazo.setAttribute("d", dVisor);
        pVisorTrazo.setAttribute("stroke", "#FFFFFF");
        pVisorTrazo.setAttribute("stroke-width", "2.1");
        pVisorTrazo.setAttribute("stroke-opacity", "0.96");
        pVisorTrazo.setAttribute("filter", "url(#glow-curva-media)");

        capaArcosGlow.appendChild(pVisorHaloLejano);
        capaArcosGlow.appendChild(pVisorProyeccion);
        capaArcosGlow.appendChild(pVisorCian);
        capaArcosGlow.appendChild(pVisorTrazo);
      });

      const grupoLlantas = document.getElementById("llantas");
      if (grupoLlantas) {
        grupoLlantas.appendChild(capaArcosGlow);
      } else {
        svgEl.appendChild(capaArcosGlow);
      }

      arcosGlowLlantas.push(capaArcosGlow);
      return pistasAnimables;
  }

  const pistasLlantas = crearHuellasLlantas();

  // Ocultar al iniciar la página
  if (arcosGlowLlantas.length > 0) {
    gsap.set(arcosGlowLlantas, { opacity: 0 });
  }

  function animarRodaduraLlantas() {
    const tl = gsap.timeline();
    const duracionRodadura = 4.5;
    const duracionFadeOut = 0.35;
    const tiempoApagado = duracionRodadura - duracionFadeOut;

    if (pistasLlantas.length > 0) {
      gsap.killTweensOf(pistasLlantas);
      gsap.set(pistasLlantas, { y: 0 });

      tl.to(pistasLlantas, {
        y: 720,
        duration: duracionRodadura,
        ease: "power1.out"
      }, 0);
    }

    if (arcosGlowLlantas.length > 0) {
      gsap.killTweensOf(arcosGlowLlantas);
      gsap.set(arcosGlowLlantas, { opacity: 0 });

      // Enciende las curvas con glow hacia afuera y leve reflejo hacia adentro
      tl.to(arcosGlowLlantas, {
        opacity: 1,
        duration: 0.25,
        ease: "power2.out"
      }, 0)
      // Pulso suave durante la fase
      .to(arcosGlowLlantas, {
        opacity: 0.78,
        duration: 0.3,
        yoyo: true,
        repeat: 5,
        ease: "sine.inOut"
      }, 0.4)
      // Se apagan al cerrar los 4.5s de la fase de llantas
      .to(arcosGlowLlantas, {
        opacity: 0,
        duration: duracionFadeOut,
        overwrite: "auto",
        ease: "power2.in"
      }, tiempoApagado);
    }

    return tl;
  }
  //-----------------------------------------------------------------------------------

  // --- MÓDULO 3: HACES CÓNICOS Y ENCENDIDO DE LUCES DE FRENO ---
  const lucesFrenos = document.getElementById("lucesfrenos");

  function crearHacesFrenos() {
    const svgEl = document.querySelector("#vehiculo-container svg");
    if (!svgEl || !lucesFrenos) return null;

    const svgNS = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svgEl.prepend(defs);
    }

    // Limpiar previos si se re-ejecuta
    ["gradiente-freno", "blur-freno", "haces-frenos"].forEach((id) => {
      const prev = document.getElementById(id);
      if (prev) prev.remove();
    });

    // Degradado vertical de arriba (en el foco trasero) hacia abajo (se desvanece)
    const grad = document.createElementNS(svgNS, "linearGradient");
    grad.setAttribute("id", "gradiente-freno");
    grad.setAttribute("x1", "0%");
    grad.setAttribute("y1", "0%");   // Base en el foco rojo
    grad.setAttribute("x2", "0%");
    grad.setAttribute("y2", "100%"); // Punta proyectada hacia abajo

    grad.innerHTML = `
      <stop offset="0%" stop-color="#EF4444" stop-opacity="0.72" />
      <stop offset="45%" stop-color="#DC2626" stop-opacity="0.26" />
      <stop offset="100%" stop-color="#DC2626" stop-opacity="0" />
    `;
    defs.appendChild(grad);

    // Filtro de desenfoque suave para los conos rojos
    const blur = document.createElementNS(svgNS, "filter");
    blur.setAttribute("id", "blur-freno");
    blur.setAttribute("x", "-30%");
    blur.setAttribute("y", "-30%");
    blur.setAttribute("width", "160%");
    blur.setAttribute("height", "160%");
    blur.innerHTML = `<feGaussianBlur stdDeviation="8" />`;
    defs.appendChild(blur);

    const grupoHacesFreno = document.createElementNS(svgNS, "g");
    grupoHacesFreno.setAttribute("id", "haces-frenos");
    grupoHacesFreno.setAttribute("filter", "url(#blur-freno)");

    // Cono Freno Izquierdo (simétrico al trasero en X: 115..156, Y: 775..910)
    const conoFrenoIzq = document.createElementNS(svgNS, "polygon");
    conoFrenoIzq.setAttribute("points", "115,775 156,798 120,910 65,910");
    conoFrenoIzq.setAttribute("fill", "url(#gradiente-freno)");

    // Cono Freno Derecho (alineado con Vector 20 en X: 394..436, Y: 775..910)
    const conoFrenoDer = document.createElementNS(svgNS, "polygon");
    conoFrenoDer.setAttribute("points", "394,798 435,775 485,910 430,910");
    conoFrenoDer.setAttribute("fill", "url(#gradiente-freno)");

    grupoHacesFreno.appendChild(conoFrenoIzq);
    grupoHacesFreno.appendChild(conoFrenoDer);

    // Insertar detrás de #lucesfrenos para mantener los focos nítidos encima
    lucesFrenos.parentNode.insertBefore(grupoHacesFreno, lucesFrenos);
    return grupoHacesFreno;
  }

  const hacesFrenos = crearHacesFrenos();

  // Asegurar estado inicial apagado al cargar
  if (lucesFrenos) gsap.set(lucesFrenos, { opacity: 0.2, filter: "none" });
  if (hacesFrenos) {
    gsap.set(hacesFrenos, {
      opacity: 0,
      scaleY: 0.2,
      transformOrigin: "50% 0%" // Crece desde el foco hacia abajo
    });
  }

  function animarLucesFreno() {
    const tl = gsap.timeline();

    if (lucesFrenos) {
      gsap.set(lucesFrenos, { opacity: 0.2, filter: "none" });
      tl.to(lucesFrenos, {
        opacity: 1,
        filter: "drop-shadow(0 0 12px #EF4444)",
        duration: 0.2
      }, 0);
    }

    if (hacesFrenos) {
      gsap.set(hacesFrenos, {
        opacity: 0,
        scaleY: 0.2,
        transformOrigin: "50% 0%"
      });
      tl.to(hacesFrenos, {
        opacity: 1,
        scaleY: 1,
        duration: 0.55,
        ease: "power3.out"
      }, 0.05);
    }

    return tl;
  }
  //-------------------------------------------------------------------------------------------

  // --- MÓDULO 4: CABLES CON NÚCLEO BLANCO + HALO INTENSO (ESTILO SABLE DE LUZ) ---
  const cableCeleste = document.getElementById("cableceleste");
  const cableNaranja = document.getElementById("cablenaranga");
  const grupoCablesOriginal = document.getElementById("cables");

  function crearSablesDeLuz() {
    const svgEl = document.querySelector("#vehiculo-container svg");
    if (!svgEl || !grupoCablesOriginal) return null;

    const svgNS = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svgEl.prepend(defs);
    }

    // Limpiar previos
    ["halo-externo", "halo-medio", "nucleo-brillo", "cables-sable"].forEach((id) => {
      const prev = document.getElementById(id);
      if (prev) prev.remove();
    });

    // Filtros de desenfoque por capa
    const crearBlur = (id, stdDev) => {
      const f = document.createElementNS(svgNS, "filter");
      f.setAttribute("id", id);
      f.setAttribute("x", "-80%");
      f.setAttribute("y", "-80%");
      f.setAttribute("width", "260%");
      f.setAttribute("height", "260%");
      f.innerHTML = `<feGaussianBlur stdDeviation="${stdDev}" />`;
      defs.appendChild(f);
    };

    crearBlur("halo-externo", 13);
    crearBlur("halo-medio", 5);
    crearBlur("nucleo-brillo", 1.2);

    const contenedorSables = document.createElementNS(svgNS, "g");
    contenedorSables.setAttribute("id", "cables-sable");
    contenedorSables.setAttribute("stroke-linecap", "round");
    contenedorSables.setAttribute("stroke-linejoin", "round");
    contenedorSables.setAttribute("fill", "none");

    const configs = [
      {
        el: cableNaranja,
        externo: "#FF5E00",
        medio: "#FF9E00",
        nucleo: "#FFFBEB"
      },
      {
        el: cableCeleste,
        externo: "#0284C7",
        medio: "#00E5FF",
        nucleo: "#F0F9FF"
      }
    ];

    const trazosAnimables = [];

    configs.forEach(({ el, externo, medio, nucleo }) => {
      if (!el) return;

      const d = el.getAttribute("d");
      const grupoCable = document.createElementNS(svgNS, "g");

      // 1. Halo externo (ancho y difuso)
      const pExterno = document.createElementNS(svgNS, "path");
      pExterno.setAttribute("d", d);
      pExterno.setAttribute("stroke", externo);
      pExterno.setAttribute("stroke-width", "14");
      pExterno.setAttribute("stroke-opacity", "0.55");
      pExterno.setAttribute("filter", "url(#halo-externo)");

      // 2. Capa media (color vibrante)
      const pMedio = document.createElementNS(svgNS, "path");
      pMedio.setAttribute("d", d);
      pMedio.setAttribute("stroke", medio);
      pMedio.setAttribute("stroke-width", "6.5");
      pMedio.setAttribute("stroke-opacity", "0.95");
      pMedio.setAttribute("filter", "url(#halo-medio)");

      // 3. Núcleo interno (casi blanco)
      const pNucleo = document.createElementNS(svgNS, "path");
      pNucleo.setAttribute("d", d);
      pNucleo.setAttribute("stroke", nucleo);
      pNucleo.setAttribute("stroke-width", "2.3");
      pNucleo.setAttribute("stroke-opacity", "1");
      pNucleo.setAttribute("filter", "url(#nucleo-brillo)");

      // Configurar recorrido (stroke-dasharray) en las 3 capas del cable
      [pExterno, pMedio, pNucleo].forEach((pathCapa) => {
        const len = pathCapa.getTotalLength();
        pathCapa.style.strokeDasharray = `${len}`;
        pathCapa.style.strokeDashoffset = `${len}`;
        trazosAnimables.push(pathCapa);
      });

      grupoCable.appendChild(pExterno);
      grupoCable.appendChild(pMedio);
      grupoCable.appendChild(pNucleo);
      contenedorSables.appendChild(grupoCable);
    });

    grupoCablesOriginal.parentNode.insertBefore(contenedorSables, grupoCablesOriginal.nextSibling);
    return { contenedorSables, trazosAnimables };
  }

  const sablesData = crearSablesDeLuz();

  if (sablesData) {
    gsap.set(sablesData.contenedorSables, { opacity: 0 });
  }

  function animarCablesSableLuz() {
    const tl = gsap.timeline();
    if (!sablesData) return tl;

    const { contenedorSables, trazosAnimables } = sablesData;
    const duracionActiva = 4.5; // Misma duración que duracionRodadura

    // Ocultos antes de arrancar
    gsap.set(contenedorSables, { opacity: 0 });
    trazosAnimables.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });

    // Aparecen ya encendidos y recorren el trayecto a la par (sin stagger)
    tl.to(contenedorSables, {
      opacity: 1,
      duration: 0.2,
      ease: "power2.out"
    }, 0)
    .to(trazosAnimables, {
      strokeDashoffset: 0,
      duration: 1.1,
      ease: "power2.out"
    }, 0)
    // Pulso energético mientras las llantas siguen rodando
    .to(contenedorSables, {
      opacity: 0.85,
      duration: 0.3,
      yoyo: true,
      repeat: 5,
      ease: "sine.inOut"
    }, 0.6)
    // Al terminar la animación de las llantas, vuelven a ocultarse
    .to(contenedorSables, {
      opacity: 0,
      duration: 0.35,
      ease: "power2.in"
    }, duracionActiva - 0.35);

    return tl;
  }
  //-------------------------------------------------------------------------------------

  // --- MÓDULO 5: ENCENDIDO CELESTE DEL MÓDULO DE CHIPS (#chip) ---
  const grupoChipOriginal = document.getElementById("chip");

  function crearCapaChipCeleste() {
    const svgEl = document.querySelector("#vehiculo-container svg");
    if (!svgEl || !grupoChipOriginal) return null;

    const svgNS = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svgEl.prepend(defs);
    }

    // Limpiar previos si se re-ejecuta
    ["glow-chip-celeste", "chip-celeste"].forEach((id) => {
      const prev = document.getElementById(id);
      if (prev) prev.remove();
    });

    // Filtro celeste eléctrico similar al de los cables celestes
    const filtroChip = document.createElementNS(svgNS, "filter");
    filtroChip.setAttribute("id", "glow-chip-celeste");
    filtroChip.setAttribute("x", "-70%");
    filtroChip.setAttribute("y", "-70%");
    filtroChip.setAttribute("width", "240%");
    filtroChip.setAttribute("height", "240%");
    filtroChip.innerHTML = `
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="nucleo" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="halo" />
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="nucleo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    `;
    defs.appendChild(filtroChip);

    const capaChip = document.createElementNS(svgNS, "g");
    capaChip.setAttribute("id", "chip-celeste");
    capaChip.setAttribute("fill", "none");
    capaChip.setAttribute("stroke-linecap", "round");
    capaChip.setAttribute("stroke-linejoin", "round");
    capaChip.setAttribute("filter", "url(#glow-chip-celeste)");

    const pathsChip = Array.from(grupoChipOriginal.querySelectorAll("path"));
    const trazosChip = [];

    pathsChip.forEach((origPath) => {
      const d = origPath.getAttribute("d");
      if (!d) return;

      // Capa celeste vibrante (mismo tono cian que los cables)
      const pCeleste = document.createElementNS(svgNS, "path");
      pCeleste.setAttribute("d", d);
      pCeleste.setAttribute("stroke", "#00E5FF");
      pCeleste.setAttribute("stroke-width", "2.4");

      // Hilo central casi blanco para que brille con fuerza sobre el dorado
      const pCentro = document.createElementNS(svgNS, "path");
      pCentro.setAttribute("d", d);
      pCentro.setAttribute("stroke", "#F0F9FF");
      pCentro.setAttribute("stroke-width", "0.9");

      [pCeleste, pCentro].forEach((p) => {
        const len = p.getTotalLength();
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;
        trazosChip.push(p);
      });

      capaChip.appendChild(pCeleste);
      capaChip.appendChild(pCentro);
    });

    grupoChipOriginal.parentNode.insertBefore(capaChip, grupoChipOriginal.nextSibling);
    return { capaChip, trazosChip };
  }

  const chipData = crearCapaChipCeleste();

  // Asegurar oculto en reposo
  if (chipData && chipData.capaChip) {
    gsap.set(chipData.capaChip, { opacity: 0 });
  }

  function animarChipCeleste() {
    const tl = gsap.timeline();
    if (!chipData) return tl;

    const { capaChip, trazosChip } = chipData;
    const duracionActiva = 4.5; // Misma duración que los cables y la rodadura

    gsap.set(capaChip, { opacity: 0 });
    trazosChip.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });

    // 1. Aparece encendido en celeste y recorre pines + núcleo del chip
    tl.to(capaChip, {
      opacity: 1,
      duration: 0.2,
      ease: "power2.out"
    }, 0)
    .to(trazosChip, {
      strokeDashoffset: 0,
      duration: 0.85,
      stagger: 0.03,
      ease: "power2.out"
    }, 0)
    // 2. Pulso energético sutil mientras fluye la energía
    .to(capaChip, {
      opacity: 0.8,
      duration: 0.3,
      yoyo: true,
      repeat: 5,
      ease: "sine.inOut"
    }, 0.55)
    // 3. Se apaga al mismo tiempo que los cables al cerrar la fase
    .to(capaChip, {
      opacity: 0,
      duration: 0.35,
      ease: "power2.in"
    }, duracionActiva - 0.35);

    return tl;
  }
  //------------------------------------------------------------------------------------

  // --- MÓDULO 6: ENCENDIDO CON RELLENO CELESTE DEL SUPERCAPACITOR (#9celdascelestes) ---
  const grupoCeldasOriginal = document.getElementById("9celdascelestes");

  function crearCapaSupercapacitorCeleste() {
    const svgEl = document.querySelector("#vehiculo-container svg");
    if (!svgEl || !grupoCeldasOriginal) return null;

    const svgNS = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svgEl.prepend(defs);
    }

    // Limpiar previos si se re-ejecuta
    ["glow-supercap-celeste", "grad-celda-carga", "supercapacitor-celeste"].forEach((id) => {
      const prev = document.getElementById(id);
      if (prev) prev.remove();
    });

    // Degradado de carga celeste intenso (brillo cian vivo con centro luminoso)
    const gradCelda = document.createElementNS(svgNS, "linearGradient");
    gradCelda.setAttribute("id", "grad-celda-carga");
    gradCelda.setAttribute("x1", "0%");
    gradCelda.setAttribute("y1", "0%");
    gradCelda.setAttribute("x2", "0%");
    gradCelda.setAttribute("y2", "100%");
    gradCelda.innerHTML = `
      <stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.95" />
      <stop offset="50%" stop-color="#00E5FF" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#0284C7" stop-opacity="0.95" />
    `;
    defs.appendChild(gradCelda);

    // Filtro de iluminación cian para relleno + borde
    const filtroSupercap = document.createElementNS(svgNS, "filter");
    filtroSupercap.setAttribute("id", "glow-supercap-celeste");
    filtroSupercap.setAttribute("x", "-60%");
    filtroSupercap.setAttribute("y", "-60%");
    filtroSupercap.setAttribute("width", "220%");
    filtroSupercap.setAttribute("height", "220%");
    filtroSupercap.innerHTML = `
      <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="brilloCorto" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="haloCeleste" />
      <feMerge>
        <feMergeNode in="haloCeleste" />
        <feMergeNode in="brilloCorto" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    `;
    defs.appendChild(filtroSupercap);

    const capaSupercap = document.createElementNS(svgNS, "g");
    capaSupercap.setAttribute("id", "supercapacitor-celeste");
    capaSupercap.setAttribute("filter", "url(#glow-supercap-celeste)");

    const filasPaths = Array.from(grupoCeldasOriginal.querySelectorAll("path"));
    const celdasAnimables = [];

    filasPaths.forEach((origPath) => {
      const d = origPath.getAttribute("d");
      if (!d) return;

      const celdaBrillante = document.createElementNS(svgNS, "path");
      celdaBrillante.setAttribute("d", d);
      celdaBrillante.setAttribute("fill", "url(#grad-celda-carga)");
      celdaBrillante.setAttribute("stroke", "#E0F2FE");
      celdaBrillante.setAttribute("stroke-width", "1.2");
      celdaBrillante.setAttribute("stroke-opacity", "0.85");

      capaSupercap.appendChild(celdaBrillante);
      celdasAnimables.push(celdaBrillante);
    });

    grupoCeldasOriginal.parentNode.insertBefore(capaSupercap, grupoCeldasOriginal.nextSibling);
    return { capaSupercap, celdasAnimables };
  }

  const supercapData = crearCapaSupercapacitorCeleste();

  // Oculto en reposo
  if (supercapData && supercapData.capaSupercap) {
    gsap.set(supercapData.capaSupercap, { opacity: 0 });
  }

  function animarSupercapacitorCeleste() {
    const tl = gsap.timeline();
    if (!supercapData) return tl;

    const { capaSupercap, celdasAnimables } = supercapData;
    const duracionTotalFase = 4.5;
    const retrasoEnFase = 0; // Coincide con .add(animarSupercapacitorCeleste(), "faseLlantas")
    const duracionFadeOut = 0.35;
    const tiempoApagado = duracionTotalFase - retrasoEnFase - duracionFadeOut; // 4.15s

    // Limpiar cualquier tween residual previo en capaSupercap
    gsap.killTweensOf(capaSupercap);
    gsap.set(capaSupercap, { opacity: 0 });
    gsap.set(celdasAnimables, { opacity: 0 });

    // 1. Muestra el contenedor y carga las filas de celdas en celeste brillante
    tl.to(capaSupercap, {
      opacity: 1,
      duration: 0.15,
      ease: "power2.out"
    }, 0)
    .to(celdasAnimables, {
      opacity: 1,
      duration: 0.65,
      stagger: 0.14,
      ease: "power2.out"
    }, 0.05)
    // 2. Pulso suave mientras dura la fase
    .to(capaSupercap, {
      opacity: 0.82,
      duration: 0.3,
      yoyo: true,
      repeat: 5, // Termina en 0.75 + (6 * 2 * 0.3) = 4.35s, o ajusta a 4 para terminar antes del fadeOut
      ease: "sine.inOut"
    }, 0.75)
    // 3. Apagado sincronizado al mismo tiempo que los cables y el chip
    .to(capaSupercap, {
      opacity: 0,
      duration: duracionFadeOut,
      overwrite: "auto",
      ease: "power2.in"
    }, tiempoApagado);

    return tl;
  }
  //---------------------------------------------------------------------------------------

  // --- MÓDULO 7: ENCENDIDO CON NÚCLEO BLANCO + HALO NARANJA DE #rectanguloEnc ---
  const rectanguloEncOriginal = document.getElementById("rectanguloEnc");

  function crearCapaRectanguloNaranja() {
    const svgEl = document.querySelector("#vehiculo-container svg");
    if (!svgEl || !rectanguloEncOriginal) return null;

    const svgNS = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(svgNS, "defs");
      svgEl.prepend(defs);
    }

    ["glow-rect-halo", "glow-rect-nucleo", "grad-rect-sable-naranja", "rectangulo-enc-naranja"].forEach((id) => {
      const prev = document.getElementById(id);
      if (prev) prev.remove();
    });

    // Degradado con centro cálido claro y bordes naranja intenso (sin borde blanco)
    const gradRect = document.createElementNS(svgNS, "linearGradient");
    gradRect.setAttribute("id", "grad-rect-sable-naranja");
    gradRect.setAttribute("x1", "0%");
    gradRect.setAttribute("y1", "0%");
    gradRect.setAttribute("x2", "100%");
    gradRect.setAttribute("y2", "0%");
    gradRect.innerHTML = `
      <stop offset="0%" stop-color="#FF6A00" stop-opacity="0.95" />
      <stop offset="28%" stop-color="#FF9E00" stop-opacity="0.98" />
      <stop offset="50%" stop-color="#FFE8B3" stop-opacity="0.95" />
      <stop offset="72%" stop-color="#FF9E00" stop-opacity="0.98" />
      <stop offset="100%" stop-color="#FF6A00" stop-opacity="0.95" />
    `;
    defs.appendChild(gradRect);

    // Filtro de halo externo naranja
    const filtroHalo = document.createElementNS(svgNS, "filter");
    filtroHalo.setAttribute("id", "glow-rect-halo");
    filtroHalo.setAttribute("x", "-90%");
    filtroHalo.setAttribute("y", "-90%");
    filtroHalo.setAttribute("width", "280%");
    filtroHalo.setAttribute("height", "280%");
    filtroHalo.innerHTML = `<feGaussianBlur stdDeviation="8" />`;
    defs.appendChild(filtroHalo);

    // Filtro de luz interior difusa
    const filtroNucleo = document.createElementNS(svgNS, "filter");
    filtroNucleo.setAttribute("id", "glow-rect-nucleo");
    filtroNucleo.setAttribute("x", "-60%");
    filtroNucleo.setAttribute("y", "-60%");
    filtroNucleo.setAttribute("width", "220%");
    filtroNucleo.setAttribute("height", "220%");
    filtroNucleo.innerHTML = `<feGaussianBlur stdDeviation="2.5" />`;
    defs.appendChild(filtroNucleo);

    const capaRect = document.createElementNS(svgNS, "g");
    capaRect.setAttribute("id", "rectangulo-enc-naranja");

    const d = rectanguloEncOriginal.getAttribute("d");
    if (d) {
      // 1. Halo exterior naranja difuso
      const pHalo = document.createElementNS(svgNS, "path");
      pHalo.setAttribute("d", d);
      pHalo.setAttribute("fill", "#FF6A00");
      pHalo.setAttribute("fill-opacity", "0.65");
      pHalo.setAttribute("stroke", "none");
      pHalo.setAttribute("filter", "url(#glow-rect-halo)");

      // 2. Cuerpo con degradado cálido en el centro
      const pCuerpo = document.createElementNS(svgNS, "path");
      pCuerpo.setAttribute("d", d);
      pCuerpo.setAttribute("fill", "url(#grad-rect-sable-naranja)");
      pCuerpo.setAttribute("stroke", "none");

      // 3. Luz interior difusa sin trazo duro
      const pNucleo = document.createElementNS(svgNS, "path");
      pNucleo.setAttribute("d", d);
      pNucleo.setAttribute("fill", "#FFFBEB");
      pNucleo.setAttribute("fill-opacity", "0.45");
      pNucleo.setAttribute("stroke", "none");
      pNucleo.setAttribute("filter", "url(#glow-rect-nucleo)");

      capaRect.appendChild(pHalo);
      capaRect.appendChild(pCuerpo);
      capaRect.appendChild(pNucleo);
    }

    rectanguloEncOriginal.parentNode.insertBefore(capaRect, rectanguloEncOriginal.nextSibling);
    svgEl.appendChild(capaRect);
    return capaRect;
  }

  const capaRectNaranja = crearCapaRectanguloNaranja();

  if (rectanguloEncOriginal) {
    gsap.set(rectanguloEncOriginal, { opacity: 0 });
  }
  if (capaRectNaranja) {
    gsap.set(capaRectNaranja, { opacity: 0 });
  }

  function animarRectanguloEncNaranja() {
    const tl = gsap.timeline();
    if (!capaRectNaranja) return tl;

    const duracionTotalFase = 4.5;
    const retrasoEnFase = 0;
    const duracionFadeOut = 0.35;
    const tiempoApagado = duracionTotalFase - retrasoEnFase - duracionFadeOut;

    gsap.killTweensOf(capaRectNaranja);
    gsap.set(capaRectNaranja, { opacity: 0 });

    tl.to(capaRectNaranja, {
      opacity: 1,
      duration: 0.2,
      ease: "power2.out"
    }, 0)
    .to(capaRectNaranja, {
      opacity: 0.85,
      duration: 0.3,
      yoyo: true,
      repeat: 5,
      ease: "sine.inOut"
    }, 0.5)
    .to(capaRectNaranja, {
      opacity: 0,
      duration: duracionFadeOut,
      overwrite: "auto",
      ease: "power2.in"
    }, tiempoApagado);

    return tl;
  }
  //-----------------------------------------------------------------------------------------

function aplicarEstiloMetalicoCarcasa() {
  const svgEl = document.querySelector("#vehiculo-container svg");
  const grupoCarcasa = svgEl?.querySelector("#carcasa");
  if (!grupoCarcasa || !svgEl) return;

  const svgNS = "http://www.w3.org/2000/svg";
  let defs = svgEl.querySelector("defs");
  if (!defs) {
    defs = document.createElementNS(svgNS, "defs");
    svgEl.prepend(defs);
  }

  // Limpiar capas previas
  svgEl
    .querySelectorAll('[id^="clip-carcasa-"], #filtro-sombra-carcasa, #carcasa-sombreado-interior')
    .forEach((el) => el.remove());

  const filtro = document.createElementNS(svgNS, "filter");
  filtro.setAttribute("id", "filtro-sombra-carcasa");
  filtro.setAttribute("x", "-30%");
  filtro.setAttribute("y", "-30%");
  filtro.setAttribute("width", "160%");
  filtro.setAttribute("height", "160%");
  filtro.innerHTML = `<feGaussianBlur in="SourceGraphic" stdDeviation="5" />`;
  defs.appendChild(filtro);

  const capaInterior = document.createElementNS(svgNS, "g");
  capaInterior.setAttribute("id", "carcasa-sombreado-interior");
  capaInterior.setAttribute("pointer-events", "none");

  const idsCerrados = [
    // Base de #carcasa
    "Vector 23", "Vector 22", "Vector 21", "Vector 31", "Vector 32",
    "Vector 34", "Vector 33", "Vector 36", "guardabarro-tras-izq",
    "guardabarro-tras-der",

    // #detalles_detras
    "c_d_c_1", "c_d_c_2", "c_d_c_3", "c_d_c_4", "c_d_c_5", "c_d_c_6",
    "c_d_c_7", "c_d_c_8", "c_d_c_9", "c_d_c_10", "c_d_c_11", "c_d_c_12",
    "c_d_c_13", "c_d_c_14", "c_d_c_15", "c_d_c_16", "c_d_c_17", "c_d_c_18",

    // #detalles_delante
    "c_f_c_1", "c_f_c_2", "c_f_c_3", "c_f_c_4", "c_f_c_5", "c_f_c_6",
    "c_f_c_7", "c_f_c_8", "c_f_c_9", "c_f_c_10", "c_f_c_11", "c_f_c_12",
    "c_f_c_13", "c_f_c_14", "c_f_c_15",
  ];

  const obtenerGeometria = (orig) => {
    const tag = orig.tagName.toLowerCase();
    if (tag === "path") return orig.getAttribute("d");
    if (tag === "circle") {
      const cx = +orig.getAttribute("cx"), cy = +orig.getAttribute("cy"), r = +orig.getAttribute("r");
      return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    }
    if (tag === "ellipse") {
      const cx = +orig.getAttribute("cx"), cy = +orig.getAttribute("cy");
      const rx = +orig.getAttribute("rx"), ry = +orig.getAttribute("ry");
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    if (tag === "rect") {
      const x = +orig.getAttribute("x"), y = +orig.getAttribute("y"), w = +orig.getAttribute("width"), h = +orig.getAttribute("height");
      return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
    }
    return null;
  };

  idsCerrados.forEach((idPath, idx) => {
    // Busca en todo #carcasa (incluyendo subgrupos)
    const orig = grupoCarcasa.querySelector(`[id="${CSS.escape(idPath)}"]`);
    const d = orig ? obtenerGeometria(orig) : null;
    if (!d) return;

    const clipId = `clip-carcasa-${idx}`;
    const clip = document.createElementNS(svgNS, "clipPath");
    clip.setAttribute("id", clipId);
    const clipShape = document.createElementNS(svgNS, "path");
    clipShape.setAttribute("d", d);
    clip.appendChild(clipShape);
    defs.appendChild(clip);

    const gPieza = document.createElementNS(svgNS, "g");
    gPieza.setAttribute("clip-path", `url(#${clipId})`);

    const base = document.createElementNS(svgNS, "path");
    base.setAttribute("d", d);
    base.setAttribute("fill", "#0f172a");
    base.setAttribute("fill-opacity", "0.25");

    const sombraInterior = document.createElementNS(svgNS, "path");
    sombraInterior.setAttribute("d", d);
    sombraInterior.setAttribute("fill", "none");
    sombraInterior.setAttribute("stroke", "#60a5fa");
    sombraInterior.setAttribute("stroke-width", "10");
    sombraInterior.setAttribute("stroke-opacity", "0.22");
    sombraInterior.setAttribute("filter", "url(#filtro-sombra-carcasa)");

    gPieza.appendChild(base);
    gPieza.appendChild(sombraInterior);
    capaInterior.appendChild(gPieza);
  });

  grupoCarcasa.insertBefore(capaInterior, grupoCarcasa.firstChild);
}

aplicarEstiloMetalicoCarcasa();

  // 4. ORQUESTADOR PRINCIPAL
  function iniciarSimulacion() {
    prepararEstadoInicial();

    const masterTimeline = gsap.timeline({
      onStart: () => {
        btnSimular.disabled = true;
        btnSimular.innerHTML = "⏳ Simulando...";
      },
      onComplete: () => {
        btnSimular.disabled = false;
        btnSimular.innerHTML = "↻ Simular Nuevamente";
        window.ModuloChartRC?.mostrarResultados();
      }
    });

    // Fase 1: Arranque de luces delanteras
    masterTimeline
    .add(animarArranqueLuces())
    .add("faseLlantas", "-=0.3")                 // Marca el momento en que arrancan las llantas
    .add(animarRodaduraLlantas(), "faseLlantas") // 2a. Llantas empiezan aquí
    .add(animarCablesSableLuz(), "faseLlantas")  // 2b. Cables se despliegan al mismo tiempo
    .add(animarChipCeleste(), "faseLlantas")
    .add(animarSupercapacitorCeleste(), "faseLlantas")
    .add(animarRectanguloEncNaranja(), "faseLlantas")
    .add(animarLucesFreno(), "faseLlantas+=2.8");// 3. Frenos entran después (ajusta +=2.8 a tu gusto)
  }

  // Inicializar al cargar y conectar el botón
  prepararEstadoInicial();
  btnSimular.addEventListener("click", iniciarSimulacion);

  // Cerrar el loader cuando el navegador ya pintó el estado inicial
  const cerrarCuandoPinte = () => {
    window.SimuladorLoader?.progreso(100, "Listo");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => window.SimuladorLoader?.ocultar());
    });
  };

  if (document.readyState === "complete") {
    cerrarCuandoPinte();
  } else {
    window.addEventListener("load", cerrarCuandoPinte, { once: true });
  }
});