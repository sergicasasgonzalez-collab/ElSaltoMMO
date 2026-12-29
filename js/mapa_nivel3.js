(function () {
  if (window.__mapaNivel3Installed) return;
  window.__mapaNivel3Installed = true;

  const UMBRAL_ZONAS_MAPA = 5;
  const META_ZONAS_NV2 = 10;

  // Posiciones opcionales en la macrocuadrícula (fuente principal: window.ZONAS)
  const POSICIONES_MACRO = {
    dunas: { x: 1, y: 0, region: "dunas" },
    villa: { x: 1, y: 1, region: "villa" },
    bosque: { x: 2, y: 1, region: "bosque" },
    bosque_este: { x: 3, y: 1, region: "bosque" },
    claro_del_este: { x: 3, y: 1, region: "bosque" },
    bosque_espeso: { x: 3, y: 2, region: "bosque" }
  };

  function escaparHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getState() {
    return window.state || window.__GAME_STATE__ || null;
  }

  function getYo() {
    const st = getState();
    return st && st.yo ? st.yo : null;
  }

  function getZonasData() {
    const st = getState();
    return (window.ZONAS && typeof window.ZONAS === "object")
      ? window.ZONAS
      : ((st && st.ZONAS && typeof st.ZONAS === "object") ? st.ZONAS : {});
  }

  function inferirRegion(id, zObj) {
    if (zObj && (zObj.region || zObj.padre || zObj.bioma)) {
      return String(zObj.region || zObj.padre || zObj.bioma).trim().toLowerCase();
    }
    if (POSICIONES_MACRO[id] && POSICIONES_MACRO[id].region) {
      return POSICIONES_MACRO[id].region;
    }
    if (id.startsWith("bosque")) return "bosque";
    if (id.startsWith("duna") || id.startsWith("ruina")) return "dunas";
    if (id.startsWith("villa")) return "villa";
    return id || "zona";
  }

  function inferirBiomaMaestria(id, zObj) {
    const raw = String(
      (zObj && (zObj.bioma || zObj.region || zObj.padre)) ||
      (POSICIONES_MACRO[id] && POSICIONES_MACRO[id].region) ||
      id || ""
    ).trim().toLowerCase();
    if (raw.includes("bosque")) return "bosques";
    if (raw.includes("desierto") || raw.includes("duna") || raw.includes("ruina")) return "desiertos";
    if (raw.includes("villa") || raw.includes("ciudad") || raw.includes("pueblo")) return "villas";
    return "";
  }

  function construirMacroZonas(exploradasSet) {
    const zonasData = getZonasData();
    const ids = new Set([
      ...Object.keys(zonasData),
      ...Object.keys(POSICIONES_MACRO),
      ...Array.from(exploradasSet || [])
    ]);

    let extraIdx = 0;
    return Array.from(ids)
      .filter(Boolean)
      .map((id) => {
        const zObj = zonasData[id] || {};
        const pos = POSICIONES_MACRO[id] || {
          x: extraIdx % 3,
          y: 3 + Math.floor(extraIdx / 3)
        };
        if (!POSICIONES_MACRO[id]) extraIdx += 1;

        const region = inferirRegion(id, zObj);
        const nombreRegion = (zonasData[region] && zonasData[region].nombre)
          ? zonasData[region].nombre
          : (region === "bosque" ? "Bosque Susurrante" : (region === "dunas" ? "Dunas" : region));

        const nombresDefecto = {
          villa: "Villa Robledal",
          dunas: "Dunas del Espejismo",
          bosque: "Bosque Susurrante",
          claro_del_este: "Claro del Este",
          bosque_espeso: "Bosque Espeso"
        };
        const nombreFinal = zObj.nombre || nombresDefecto[id] || id;
        return {
          id,
          nombre: nombreFinal,
          region,
          nombreRegion,
          x: pos.x,
          y: pos.y
        };
      })
      .sort((a, b) => (a.y - b.y) || (a.x - b.x) || a.id.localeCompare(b.id));
  }

  function getZonasExploradas(yo) {
    if (!yo) return [];
    if (!Array.isArray(yo.zonasExploradas)) yo.zonasExploradas = [];
    const set = new Set(yo.zonasExploradas.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean));
    set.add("villa");
    if (yo.zona) set.add(String(yo.zona).trim().toLowerCase());
    yo.zonasExploradas = Array.from(set);
    return yo.zonasExploradas;
  }

  function isMapaDesbloqueado(yo) {
    if (!yo) return false;
    if (yo.mapaNivel3Desbloqueado) return true;
    const exploradas = getZonasExploradas(yo);
    if (exploradas.length >= UMBRAL_ZONAS_MAPA) return true;
    const m = yo.maestrias;
    if (m && (m.desbloqueadas?.explorador || (Number(m.contadores?.explorador) || 0) > 0)) {
      return true;
    }
    return false;
  }

  let _guardandoPorZona = false;

  function registrarZonaActual(options = {}) {
    const yo = getYo();
    if (!yo || !yo.zona) return;
    const exploradas = getZonasExploradas(yo);
    const prevLen = exploradas.length;
    const zonaAct = String(yo.zona).trim().toLowerCase();
    if (!exploradas.includes(zonaAct)) {
      exploradas.push(zonaAct);
    }

    const zonasData = getZonasData();
    const bioma = inferirBiomaMaestria(zonaAct, zonasData[zonaAct]);

    let cambio = exploradas.length !== prevLen;
    if (typeof window.registrarExploracionZonaMaestria === "function") {
      const res = window.registrarExploracionZonaMaestria(zonaAct, UMBRAL_ZONAS_MAPA, bioma);
      if (res && res.desbloqueadoMapa) cambio = true;
    } else if (exploradas.length >= UMBRAL_ZONAS_MAPA && !yo.mapaNivel3Desbloqueado) {
      yo.mapaNivel3Desbloqueado = true;
      cambio = true;
    }

    refrescarBotonMapaNivel3();

    const permitirGuardado = options.permitirGuardado !== false;
    if (permitirGuardado && cambio && !_guardandoPorZona && typeof window.guardarPartida === "function") {
      _guardandoPorZona = true;
      try {
        window.guardarPartida();
      } finally {
        setTimeout(() => { _guardandoPorZona = false; }, 0);
      }
    }
  }

  function asegurarEstilosMapa() {
    if (document.getElementById("mapaNivel3Style")) return;
    const st = document.createElement("style");
    st.id = "mapaNivel3Style";
    st.textContent = `
      #mapaNivel3Modal .mapa-card {
        width: min(1040px, 96vw);
        max-width: 95vw;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      #mapaNivel3Grid {
        display: grid;
        grid-template-columns: repeat(var(--macro-cols, 8), minmax(118px, 1fr));
        gap: 6px;
        padding: 8px;
        border-radius: 12px;
        background: rgba(9, 14, 24, 0.92);
        border: 1px solid #2b3f5e;
        overflow: auto;
        max-height: 68vh;
      }
      .macro-sector {
        aspect-ratio: 1 / 1;
        min-height: 112px;
        padding: 0;
        border-radius: 8px;
        border: 1px solid #33486b;
        background: rgba(15, 23, 42, 0.85);
        display: block;
        position: relative;
        overflow: hidden;
      }
      .macro-vacio {
        aspect-ratio: 1 / 1;
        border-radius: 7px;
        border: 1px dashed rgba(51, 72, 107, 0.28);
        background: rgba(7, 11, 19, 0.4);
      }
      .macro-sector.bloqueada {
        opacity: 0.48;
        border-style: dashed;
        background: rgba(15, 23, 42, 0.42);
      }
      .macro-sector.actual {
        border-color: #38bdf8;
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.28);
      }
      .macro-sector-head {
        position: relative;
        z-index: 2;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 4px;
        padding: 5px 6px;
        font-size: 10px;
        line-height: 1.15;
        font-weight: 700;
        color: #f8fafc;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);
        background: linear-gradient(to bottom, rgba(7, 11, 19, 0.78), rgba(7, 11, 19, 0));
      }
      .macro-sector-head .pill {
        font-size: 8px !important;
        padding: 1px 4px !important;
        flex-shrink: 0;
      }
      .macro-sector-mini {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 2px;
        opacity: 0.55;
      }
      .macro-sector-mini span {
        height: 4px;
        border-radius: 1px;
        background: rgba(148, 163, 184, 0.35);
      }
      .macro-sector.descubierta .macro-sector-mini span {
        background: rgba(52, 211, 153, 0.55);
      }
      .macro-sector.region-bosque.descubierta {
        border-color: rgba(52, 211, 153, 0.55);
      }
      .macro-sector.region-dunas.descubierta {
        border-color: rgba(251, 191, 36, 0.55);
      }
      .macro-sector-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
        image-rendering: pixelated;
        z-index: 1;
      }
      .macro-sector-meta {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 2;
        padding: 4px 6px;
        font-size: 9px;
        line-height: 1.15;
        color: #e2e8f0;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95);
        background: linear-gradient(to top, rgba(7, 11, 19, 0.85), rgba(7, 11, 19, 0));
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `;
    document.head.appendChild(st);
  }

  function asegurarModalMapa() {
    asegurarEstilosMapa();
    let modal = document.getElementById("mapaNivel3Modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "mapaNivel3Modal";
      modal.className = "mercado-backdrop hidden";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.addEventListener("click", (e) => {
        if (e.target === modal) cerrarMapaNivel3();
      });
      modal.innerHTML = `
        <div class="modal-card mapa-card">
          <div class="modal-header-bar">
            <div>
              <h3 class="accent" style="margin:0;">Mapa · Nivel 3 (Macrocuadrícula 20×20)</h3>
              <div id="mapaNivel3Sub" class="muted" style="font-size:12px;"></div>
            </div>
            <button type="button" class="mini-btn" onclick="cerrarMapaNivel3()">Cerrar</button>
          </div>
          <div id="mapaNivel3Grid"></div>
          <div class="muted" style="font-size:12px;">
            Cada recuadro representa una cuadrícula 20×20. Las zonas no visitadas permanecen ocultas hasta que las explores.
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    } else if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    return modal;
  }

  const _miniCache = new Map();

  function obtenerTipoCasillaSeguro(zonaId, x, y) {
    if (typeof window.tipoCasilla === "function") {
      try {
        return window.tipoCasilla(zonaId, x, y);
      } catch (_e) {}
    }
    const st = getState();
    const ediciones = (st && st.EDICIONES_MAPA) || window.EDICIONES_MAPA || null;
    const ed = ediciones && ediciones[`${zonaId}:${x},${y}`];
    if (ed && ed.tipo) {
      if (ed.tipo === "camino") return "path";
      if (ed.tipo === "casa" || ed.tipo === "forja" || ed.tipo === "herreria") return "cantina";
      if (ed.tipo === "muro") return "wall";
      if (ed.tipo === "portal") return "portal";
      if (ed.tipo === "bosque") return "tree";
      if (ed.tipo === "piedra") return "stone";
      if (ed.tipo === "mena_carbon") return "stone_coal";
      if (ed.tipo === "mena_hierro") return "stone_iron";
      if (ed.tipo === "duna") return "sand";
      if (ed.tipo === "hierba") return "grass";
      if (ed.tipo === "rio" || ed.tipo === "agua") return "river";
      return ed.tipo;
    }
    const z = getZonasData()[zonaId];
    if (!z) return "grass";
    if (z.cantina && z.cantina[0] === x && z.cantina[1] === y) return "cantina";
    if (z.mercado && z.mercado[0] === x && z.mercado[1] === y) return "cantina";
    if (z.portal && z.portal[0] === x && z.portal[1] === y) return "portal";
    if (z.portalNorte && z.portalNorte[0] === x && z.portalNorte[1] === y) return "portal";
    if (z.portalEste && z.portalEste[0] === x && z.portalEste[1] === y) return "portal";
    if (z.portalSur && z.portalSur[0] === x && z.portalSur[1] === y) return "portal";
    if (zonaId === "villa" && x === 11 && y >= 1 && y <= 10) return "path";
    if (zonaId === "dunas" && x === 11 && y >= 10 && y <= 18) return "path";
    if (y === 10 && x >= 1 && x <= 18) return "path";
    if (zonaId === "bosque" && ((x * 5 + y * 3) % 8 === 0)) return "tree";
    if (zonaId === "dunas") return "sand";
    return "grass";
  }

  function firmaEdicionesZona(zonaId) {
    const st = getState();
    const edMap = (st && st.EDICIONES_MAPA) || window.EDICIONES_MAPA;
    if (!edMap || typeof edMap !== "object") return "0";
    let h = 0;
    const prefix = zonaId + ":";
    for (const k of Object.keys(edMap)) {
      if (k.startsWith(prefix)) {
        const v = edMap[k];
        const sig = `${v && v.tipo ? v.tipo : ""}:${v && v.puerta ? v.puerta : ""}`;
        for (let i = 0; i < sig.length; i++) {
          h = (h * 31 + sig.charCodeAt(i)) % 1000003;
        }
      }
    }
    return String(h);
  }

  function renderizarMiniCanvasZona(canvas, zonaId, region, esActual, yo) {
    if (!canvas) return;
    const size = 20;
    const scale = 4; // 80x80 px internos para nitidez
    canvas.width = size * scale;
    canvas.height = size * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const firma = `${region}|${firmaEdicionesZona(zonaId)}`;
    const cached = _miniCache.get(zonaId);
    let baseCanvas = cached && cached.firma === firma ? cached.canvas : null;

    if (!baseCanvas) {
      baseCanvas = document.createElement("canvas");
      baseCanvas.width = size * scale;
      baseCanvas.height = size * scale;
      const bctx = baseCanvas.getContext("2d");

      // Fondo por bioma con mayor contraste para lectura rápida
      bctx.fillStyle = region === "dunas"
        ? "#8a682c"
        : (region === "villa" ? "#2d4a36" : "#194732");
      bctx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const tc = obtenerTipoCasillaSeguro(zonaId, x, y);
          let color = null;
          if (tc === "river") color = "#0ea5e9";
          else if (tc === "path") color = "#e2cfa3";
          else if (tc === "sand") color = "#d4a84f";
          else if (tc === "tree") color = "#14532d";
          else if (tc === "stone" || tc === "stone_coal" || tc === "stone_iron") color = "#94a3b8";
          else if (tc === "wall") color = "#334155";
          else if (tc === "cantina") color = "#f59e0b";
          else if (tc === "portal") color = "#c084fc";

          if (color) {
            bctx.fillStyle = color;
            bctx.fillRect(x * scale, y * scale, scale, scale);
          }
        }
      }

      // Contorno sutil para casas/edificios aislados, puerta y ríos
      const st = getState();
      const ediciones = (st && st.EDICIONES_MAPA) || window.EDICIONES_MAPA || {};
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const tc = obtenerTipoCasillaSeguro(zonaId, x, y);
          if (tc === "cantina") {
            bctx.strokeStyle = "#fef3c7";
            bctx.lineWidth = 1;
            bctx.strokeRect(x * scale + 0.5, y * scale + 0.5, scale - 1, scale - 1);
            const ed = ediciones[`${zonaId}:${x},${y}`];
            const puerta = (ed && ed.puerta) || "sur";
            bctx.fillStyle = "#38bdf8";
            if (puerta === "norte") bctx.fillRect(x * scale + 1, y * scale, scale - 2, 1);
            else if (puerta === "este") bctx.fillRect((x + 1) * scale - 1, y * scale + 1, 1, scale - 2);
            else if (puerta === "oeste") bctx.fillRect(x * scale, y * scale + 1, 1, scale - 2);
            else bctx.fillRect(x * scale + 1, (y + 1) * scale - 1, scale - 2, 1);
          } else if (tc === "river") {
            bctx.fillStyle = "rgba(224, 242, 254, 0.38)";
            bctx.fillRect(x * scale + 1, y * scale + 1, scale - 2, 1);
          }
        }
      }
      _miniCache.set(zonaId, { firma, canvas: baseCanvas });
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseCanvas, 0, 0);

    // Marcador del jugador si está en esta zona
    if (esActual && yo && typeof yo.x === "number" && typeof yo.y === "number") {
      const px = (Number(yo.x) + 0.5) * scale;
      const py = (Number(yo.y) + 0.5) * scale;
      ctx.beginPath();
      ctx.arc(px, py, scale * 1.1, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();
    }
  }

  function pintarMapaNivel3() {
    const yo = getYo();
    if (!yo) return;
    const exploradas = new Set(getZonasExploradas(yo));
    const zonaActual = String(yo.zona || "").trim().toLowerCase();

    const sub = document.getElementById("mapaNivel3Sub");
    if (sub) {
      const metaDisplay = exploradas.size >= UMBRAL_ZONAS_MAPA ? META_ZONAS_NV2 : UMBRAL_ZONAS_MAPA;
      const notaTramo = exploradas.size >= UMBRAL_ZONAS_MAPA
        ? `Nv.1 activo · ${META_ZONAS_NV2} zonas para Nv.2`
        : `${UMBRAL_ZONAS_MAPA} zonas para Nv.1`;
      sub.textContent = `Zonas 20×20 descubiertas: ${exploradas.size} / ${metaDisplay} (${notaTramo}) · Actual: ${zonaActual || "—"}`;
    }

    const grid = document.getElementById("mapaNivel3Grid");
    if (!grid) return;

    const todas = construirMacroZonas(exploradas);
    const minX = Math.min(0, ...todas.map((z) => z.x));
    const maxX = Math.max(7, ...todas.map((z) => z.x));
    const minY = Math.min(0, ...todas.map((z) => z.y));
    const maxY = Math.max(5, ...todas.map((z) => z.y));
    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;

    grid.style.setProperty("--macro-cols", String(cols));

    const porCoord = new Map();
    todas.forEach((z) => {
      if (z.id === "bosque_este" && exploradas.has("claro_del_este")) return;
      if (z.id === "claro_del_este" && exploradas.has("bosque_este") && !exploradas.has("claro_del_este")) return;
      porCoord.set(`${z.x},${z.y}`, z);
    });

    const celdas = [];
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const z = porCoord.get(`${x},${y}`);
        if (!z) {
          celdas.push(`<div class="macro-vacio" aria-hidden="true"></div>`);
          continue;
        }
        const desc = exploradas.has(z.id);
        const esActual = z.id === zonaActual;
        const cls = [
          "macro-sector",
          desc ? "descubierta" : "bloqueada",
          esActual ? "actual" : "",
          "region-" + z.region
        ].join(" ");
        const titulo = desc ? escaparHtml(z.nombre) : "Zona sin explorar";
        const badge = esActual ? "AQUÍ" : (desc ? "20×20" : "🔒");
        const metaTxt = desc
          ? (z.region !== z.id ? `Región: ${escaparHtml(z.nombreRegion)}` : `Bioma: ${escaparHtml(z.region)}`)
          : "Bloqueada";
        const titleAttr = desc
          ? `${escaparHtml(z.nombre)} (${metaTxt})`
          : "Explora esta cuadrícula 20×20 para revelarla";
        const cuerpoMini = desc
          ? `<canvas class="macro-sector-canvas" data-zona-mini="${escaparHtml(z.id)}" data-region-mini="${escaparHtml(z.region)}" data-actual-mini="${esActual ? "1" : "0"}"></canvas>`
          : `<div class="macro-sector-mini"><span></span><span></span><span></span><span></span></div>`;
        celdas.push(`
          <div class="${cls}" style="grid-column:${x - minX + 1};grid-row:${y - minY + 1};" title="${titleAttr}">
            <div class="macro-sector-head">
              <span>${titulo}</span>
              <span class="pill" style="font-size:10px;padding:1px 6px;">${badge}</span>
            </div>
            ${cuerpoMini}
            <div class="macro-sector-meta">${metaTxt}</div>
          </div>
        `);
      }
    }
    grid.innerHTML = celdas.join("");
    grid.querySelectorAll("canvas[data-zona-mini]").forEach((cv) => {
      const zId = cv.getAttribute("data-zona-mini");
      const reg = cv.getAttribute("data-region-mini") || "zona";
      const act = cv.getAttribute("data-actual-mini") === "1";
      renderizarMiniCanvasZona(cv, zId, reg, act, yo);
    });
  }

  function encontrarContenedorTop() {
    return (
      document.querySelector("#screenJuego > .row") ||
      document.querySelector("#screenJuego .row") ||
      document.querySelector("header .row") ||
      document.querySelector(".topbar .row") ||
      document.getElementById("screenJuego") ||
      null
    );
  }

  function refrescarBotonMapaNivel3() {
    const yo = getYo();
    const topRow = encontrarContenedorTop();
    if (!topRow || !yo) return;

    let btn = document.getElementById("btnMapaNivel3Top");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btnMapaNivel3Top";
      btn.className = "mini-btn";
      btn.onclick = () => abrirMapaNivel3();
      const btnMaestrias = document.getElementById("btnMaestriasTop");
      if (btnMaestrias && btnMaestrias.parentNode === topRow) {
        topRow.insertBefore(btn, btnMaestrias);
      } else {
        topRow.appendChild(btn);
      }
    }

    const desbl = isMapaDesbloqueado(yo);
    const cnt = getZonasExploradas(yo).length;
    btn.disabled = !desbl;
    btn.classList.remove("hidden");
    btn.title = desbl
      ? "Abrir Mapa (Nivel 3 · Macrocuadrícula 20×20)"
      : `Bloqueado · Maestría Explorador (Nivel 0): explora ${UMBRAL_ZONAS_MAPA} zonas 20×20 (${cnt}/${UMBRAL_ZONAS_MAPA})`;
    btn.textContent = desbl ? "Mapa" : `Mapa 🔒 (${cnt}/${UMBRAL_ZONAS_MAPA})`;

    document.querySelectorAll("#btnMapaNivel3, #btnMapa, #botonMapaNivel3, #mapaNivel3Btn, #mapaNivel3Wrap, [data-mapa-nivel3], [data-requiere-explorador]").forEach((el) => {
      if (desbl) {
        el.classList.remove("hidden");
        el.removeAttribute("disabled");
      }
    });
  }

  function abrirMapaNivel3() {
    const yo = getYo();
    if (!yo) return;
    if (!isMapaDesbloqueado(yo)) {
      const cnt = getZonasExploradas(yo).length;
      if (typeof window.logMensaje === "function") {
        window.logMensaje(
          "Mapa",
          `Aún bloqueado. Revisa la maestría principal <strong>Explorador</strong> (Nv. 0): explora ${UMBRAL_ZONAS_MAPA} zonas 20×20 diferentes (${cnt}/${UMBRAL_ZONAS_MAPA}).`
        );
      }
      return;
    }
    const modal = asegurarModalMapa();
    pintarMapaNivel3();
    modal.style.zIndex = "10010";
    modal.classList.remove("hidden");
  }

  function cerrarMapaNivel3() {
    const modal = document.getElementById("mapaNivel3Modal");
    if (modal) modal.classList.add("hidden");
  }

  function instalarHooks() {
    if (typeof window.pintarTodo === "function" && !window.pintarTodo.__mapaN3Wrapped) {
      const orig = window.pintarTodo;
      const wrapped = function (...args) {
        const res = orig.apply(this, args);
        registrarZonaActual({ permitirGuardado: true });
        return res;
      };
      wrapped.__mapaN3Wrapped = true;
      window.pintarTodo = wrapped;
    }

    window.addEventListener("elSalto:mapaNivel3Desbloqueado", () => {
      refrescarBotonMapaNivel3();
    });
  }

  window.MapaNivel3 = {
    abrir: abrirMapaNivel3,
    cerrar: cerrarMapaNivel3,
    refrescarBoton: refrescarBotonMapaNivel3,
    registrarZona: registrarZonaActual,
    estaDesbloqueado: () => isMapaDesbloqueado(getYo())
  };
  window.abrirMapaNivel3 = abrirMapaNivel3;
  window.cerrarMapaNivel3 = cerrarMapaNivel3;
  window.refrescarBotonMapaNivel3 = refrescarBotonMapaNivel3;

  function arrancar() {
    instalarHooks();
    registrarZonaActual({ permitirGuardado: false });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
  } else {
    arrancar();
  }
})();
