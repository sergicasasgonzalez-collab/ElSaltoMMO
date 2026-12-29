(function () {
  if (window.__mapaNivel3Installed) return;
  window.__mapaNivel3Installed = true;

  const UMBRAL_ZONAS_MAPA = 5;
  const META_ZONAS_NV2 = 10;
  const ZOOM_NIVELES = [0.65, 0.8, 1, 1.25, 1.55, 1.9];
  const ZOOM_STORAGE_KEY = "elSalto:mapaNivel3Zoom";

  // Catálogo canónico de piezas de la macrocuadrícula (sin alias duplicados en el grid)
  const CATALOGO_MACRO = {
    dunas: {
      id: "dunas",
      nombre: "Dunas del Espejismo",
      bioma: "desiertos",
      etiquetaBioma: "Desierto",
      region: "Dunas del Espejismo",
      x: 1,
      y: 0
    },
    villa: {
      id: "villa",
      nombre: "Villa Robledal",
      bioma: "villas",
      etiquetaBioma: "Villa",
      region: "Villa Robledal",
      x: 1,
      y: 1
    },
    bosque: {
      id: "bosque",
      nombre: "Bosque Susurrante",
      bioma: "bosques",
      etiquetaBioma: "Bosque",
      region: "Bosque Susurrante",
      x: 2,
      y: 1
    },
    claro_del_este: {
      id: "claro_del_este",
      nombre: "Claro del Este",
      bioma: "bosques",
      etiquetaBioma: "Bosque",
      region: "Bosque Susurrante",
      x: 3,
      y: 1
    },
    bosque_espeso: {
      id: "bosque_espeso",
      nombre: "Bosque Espeso",
      bioma: "bosques",
      etiquetaBioma: "Bosque",
      region: "Bosque Susurrante",
      x: 3,
      y: 2
    }
  };

  // Compatibilidad con partidas antiguas que guardaron `bosque_este`
  const ALIAS_ZONA = {
    bosque_este: "claro_del_este"
  };

  const CONEXIONES_MACRO = [
    ["villa", "dunas"],
    ["villa", "bosque"],
    ["bosque", "claro_del_este"],
    ["claro_del_este", "bosque_espeso"]
  ];

  let _zoomIndex = 2; // 100% por defecto
  try {
    const saved = Number(localStorage.getItem(ZOOM_STORAGE_KEY));
    if (Number.isFinite(saved)) {
      const idx = ZOOM_NIVELES.findIndex((z) => Math.abs(z - saved) < 0.01);
      if (idx >= 0) _zoomIndex = idx;
    }
  } catch (_e) {}

  function getZoomActual() {
    return ZOOM_NIVELES[_zoomIndex] ?? 1;
  }

  function setZoomIndex(nextIdx) {
    const clamped = Math.max(0, Math.min(ZOOM_NIVELES.length - 1, nextIdx));
    if (clamped === _zoomIndex) return;
    _zoomIndex = clamped;
    try {
      localStorage.setItem(ZOOM_STORAGE_KEY, String(getZoomActual()));
    } catch (_e) {}
    actualizarControlesZoom();
    pintarMapaNivel3();
  }

  function zoomMas() { setZoomIndex(_zoomIndex + 1); }
  function zoomMenos() { setZoomIndex(_zoomIndex - 1); }
  function zoomReset() { setZoomIndex(2); }

  function actualizarControlesZoom() {
    const zoom = getZoomActual();
    const label = document.getElementById("mapaNivel3ZoomPct");
    if (label) label.textContent = `${Math.round(zoom * 100)}%`;
    const btnMenos = document.getElementById("btnMapaZoomMenos");
    const btnMas = document.getElementById("btnMapaZoomMas");
    if (btnMenos) btnMenos.disabled = _zoomIndex <= 0;
    if (btnMas) btnMas.disabled = _zoomIndex >= ZOOM_NIVELES.length - 1;
  }

  function escaparHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function canonizarZonaId(rawId) {
    const limp = String(rawId || "").trim().toLowerCase();
    if (!limp) return "";
    return ALIAS_ZONA[limp] || limp;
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

  function resolverMetaZona(idCanonico, zonasData, extraIdx) {
    const base = CATALOGO_MACRO[idCanonico] || null;
    const zObj = zonasData[idCanonico] || zonasData[
      Object.keys(ALIAS_ZONA).find((k) => ALIAS_ZONA[k] === idCanonico) || ""
    ] || {};

    const biomaRaw = String(zObj.bioma || base?.bioma || idCanonico || "").trim().toLowerCase();
    const bioma = biomaRaw.includes("bosque")
      ? "bosques"
      : (biomaRaw.includes("desierto") || biomaRaw.includes("duna") || biomaRaw.includes("ruina")
        ? "desiertos"
        : (biomaRaw.includes("villa") || biomaRaw.includes("ciudad") || biomaRaw.includes("pueblo")
          ? "villas"
          : biomaRaw));

    const etiquetaBioma = base?.etiquetaBioma
      || (bioma === "bosques" ? "Bosque" : (bioma === "desiertos" ? "Desierto" : (bioma === "villas" ? "Villa" : "Zona")));

    const region = String(zObj.region || base?.region || etiquetaBioma).trim();
    const nombre = String(zObj.nombre || base?.nombre || idCanonico).trim();
    const claseRegion = bioma === "bosques" ? "bosque" : (bioma === "desiertos" ? "dunas" : (bioma === "villas" ? "villa" : "zona"));

    const x = base ? base.x : (extraIdx % 3);
    const y = base ? base.y : (3 + Math.floor(extraIdx / 3));

    return {
      id: idCanonico,
      nombre,
      bioma,
      etiquetaBioma,
      region,
      claseRegion,
      x,
      y
    };
  }

  function construirMacroZonas(exploradasSet) {
    const zonasData = getZonasData();
    const ids = new Set(Object.keys(CATALOGO_MACRO));

    Object.keys(zonasData).forEach((rawId) => {
      const id = canonizarZonaId(rawId);
      if (id) ids.add(id);
    });
    Array.from(exploradasSet || []).forEach((rawId) => {
      const id = canonizarZonaId(rawId);
      if (id) ids.add(id);
    });

    let extraIdx = 0;
    return Array.from(ids)
      .map((id) => {
        const esExtra = !CATALOGO_MACRO[id];
        const meta = resolverMetaZona(id, zonasData, extraIdx);
        if (esExtra) extraIdx += 1;
        return meta;
      })
      .sort((a, b) => (a.y - b.y) || (a.x - b.x) || a.id.localeCompare(b.id));
  }

  function getZonasExploradas(yo) {
    if (!yo) return [];
    if (!Array.isArray(yo.zonasExploradas)) yo.zonasExploradas = [];
    const set = new Set(
      yo.zonasExploradas.map((z) => canonizarZonaId(z)).filter(Boolean)
    );
    set.add("villa");
    const actualCanon = canonizarZonaId(yo.zona);
    if (actualCanon) set.add(actualCanon);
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
    const zonaCanon = canonizarZonaId(yo.zona);
    if (!zonaCanon) return;

    const exploradas = getZonasExploradas(yo);
    const prevLen = exploradas.length;
    if (!exploradas.includes(zonaCanon)) {
      exploradas.push(zonaCanon);
    }

    const zonasData = getZonasData();
    const meta = resolverMetaZona(zonaCanon, zonasData, 0);

    let cambio = exploradas.length !== prevLen;
    if (typeof window.registrarExploracionZonaMaestria === "function") {
      const res = window.registrarExploracionZonaMaestria(zonaCanon, UMBRAL_ZONAS_MAPA, meta.bioma);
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
        width: 99vw;
        max-width: 99vw;
        height: 96vh;
        max-height: 96vh;
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 12px 14px;
        box-sizing: border-box;
      }
      #mapaNivel3Modal .modal-header-bar {
        margin: 0 !important;
        padding-bottom: 8px !important;
        border-bottom: 1px solid #2b3f5e;
      }
      .mapa-header-acciones {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .mapa-zoom-grupo {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 6px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid #33486b;
      }
      .mapa-zoom-pct {
        min-width: 44px;
        text-align: center;
        font-size: 11px;
        font-weight: 700;
        color: #e2e8f0;
        font-variant-numeric: tabular-nums;
      }
      #mapaNivel3Stage {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        margin-top: 0;
        padding: 8px;
        border-radius: 0 0 12px 12px;
        background: rgba(9, 14, 24, 0.92);
        border: 1px solid #2b3f5e;
        border-top: none;
        overflow: auto;
        max-height: none;
      }
      #mapaNivel3Grid {
        position: relative;
        z-index: 2;
        display: grid;
        grid-template-columns: repeat(var(--macro-cols, 8), var(--macro-cell, minmax(118px, 1fr)));
        grid-auto-rows: var(--macro-cell, auto);
        gap: var(--macro-gap, 9px);
        width: max-content;
        min-width: 100%;
      }
      #mapaNivel3RegionesSvg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1;
      }
      #mapaNivel3PuentesSvg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 3;
      }
      .macro-sector {
        width: var(--macro-cell, 100%);
        height: var(--macro-cell, auto);
        aspect-ratio: 1 / 1;
        min-height: 0;
        padding: 0;
        border-radius: 8px;
        border: 1px solid #33486b;
        background: rgba(15, 23, 42, 0.85);
        display: block;
        position: relative;
        overflow: hidden;
        box-sizing: border-box;
      }
      .macro-vacio {
        width: var(--macro-cell, 100%);
        height: var(--macro-cell, auto);
        aspect-ratio: 1 / 1;
        border-radius: 7px;
        border: 1px dashed rgba(51, 72, 107, 0.22);
        background: rgba(7, 11, 19, 0.32);
        box-sizing: border-box;
      }
      .macro-sector.bloqueada {
        opacity: 0.48;
        border-style: dashed;
        background: rgba(15, 23, 42, 0.42);
      }
      .macro-sector.actual {
        border-color: #38bdf8;
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.35);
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
      #mapaNivel3Grid.zoom-compacto .macro-sector-meta,
      #mapaNivel3Grid.zoom-compacto .macro-sector-head .pill {
        display: none;
      }
      #mapaNivel3Grid.zoom-compacto .macro-sector-head {
        font-size: 8.5px;
        padding: 3px 4px;
      }
      .mapa-leyenda-puentes {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        font-size: 11px;
        color: #cbd5e1;
        padding-top: 8px;
      }
      .mapa-leyenda-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .mapa-leyenda-linea {
        width: 14px;
        height: 8px;
        border-radius: 2px;
        background: #a855f7;
      }
      .mapa-leyenda-linea.bloqueada {
        background: rgba(148, 163, 184, 0.35);
        border: 1px dashed #94a3b8;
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
            <div class="mapa-header-acciones">
              <div class="mapa-zoom-grupo" aria-label="Control de zoom del mapa">
                <button type="button" id="btnMapaZoomMenos" class="mini-btn" title="Alejar mapa (-)">-</button>
                <button type="button" id="mapaNivel3ZoomPct" class="mini-btn mapa-zoom-pct" title="Restablecer zoom (100%)">100%</button>
                <button type="button" id="btnMapaZoomMas" class="mini-btn" title="Acercar mapa (+)">+</button>
              </div>
              <button type="button" class="mini-btn" onclick="cerrarMapaNivel3()">Cerrar</button>
            </div>
          </div>
          <div id="mapaNivel3Stage">
            <svg id="mapaNivel3RegionesSvg" aria-hidden="true"></svg>
            <div id="mapaNivel3Grid"></div>
            <svg id="mapaNivel3PuentesSvg" aria-hidden="true"></svg>
          </div>
          <div class="mapa-leyenda-puentes">
            <span class="mapa-leyenda-item"><span class="mapa-leyenda-linea"></span> Puente de portal entre zonas descubiertas</span>
            <span class="mapa-leyenda-item"><span class="mapa-leyenda-linea bloqueada"></span> Conexión hacia zona sin explorar</span>
            <span class="muted">Cada recuadro representa una cuadrícula 20×20.</span>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      document.getElementById("btnMapaZoomMenos")?.addEventListener("click", zoomMenos);
      document.getElementById("mapaNivel3ZoomPct")?.addEventListener("click", zoomReset);
      document.getElementById("btnMapaZoomMas")?.addEventListener("click", zoomMas);
    } else if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    actualizarControlesZoom();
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

  function renderizarMiniCanvasZona(canvas, zonaId, claseRegion, esActual, yo) {
    if (!canvas) return;
    const size = 20;
    const scale = 4;
    canvas.width = size * scale;
    canvas.height = size * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const firma = `${claseRegion}|${firmaEdicionesZona(zonaId)}`;
    const cached = _miniCache.get(zonaId);
    let baseCanvas = cached && cached.firma === firma ? cached.canvas : null;

    if (!baseCanvas) {
      baseCanvas = document.createElement("canvas");
      baseCanvas.width = size * scale;
      baseCanvas.height = size * scale;
      const bctx = baseCanvas.getContext("2d");

      bctx.fillStyle = claseRegion === "dunas"
        ? "#8a682c"
        : (claseRegion === "villa" ? "#2d4a36" : "#194732");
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

  function puntoBordeSector(rectA, rectB, stageRect) {
    const ax = rectA.left - stageRect.left;
    const ay = rectA.top - stageRect.top;
    const aw = rectA.width;
    const ah = rectA.height;
    const acx = ax + aw / 2;
    const acy = ay + ah / 2;

    const bx = rectB.left - stageRect.left;
    const by = rectB.top - stageRect.top;
    const bw = rectB.width;
    const bh = rectB.height;
    const bcx = bx + bw / 2;
    const bcy = by + bh / 2;

    const dx = bcx - acx;
    const dy = bcy - acy;

    let x1 = acx, y1 = acy, x2 = bcx, y2 = bcy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx > 0) {
        x1 = ax + aw;
        x2 = bx;
      } else {
        x1 = ax;
        x2 = bx + bw;
      }
      const midY = (acy + bcy) / 2;
      y1 = midY;
      y2 = midY;
    } else {
      if (dy > 0) {
        y1 = ay + ah;
        y2 = by;
      } else {
        y1 = ay;
        y2 = by + bh;
      }
      const midX = (acx + bcx) / 2;
      x1 = midX;
      x2 = midX;
    }
    return { x1, y1, x2, y2 };
  }

  const COLORES_REGION_SVG = {
    bosque: { stroke: "#34d399", fill: "rgba(52, 211, 153, 0.08)" },
    dunas: { stroke: "#fbbf24", fill: "rgba(251, 191, 36, 0.08)" },
    villa: { stroke: "#60a5fa", fill: "rgba(96, 165, 250, 0.08)" },
    zona: { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.06)" }
  };

  function dibujarContornosRegiones(exploradasSet, porCoord, minX, minY, grid) {
    const stage = document.getElementById("mapaNivel3Stage");
    const svg = document.getElementById("mapaNivel3RegionesSvg");
    if (!stage || !svg || !grid) return;

    svg.setAttribute("viewBox", `0 0 ${Math.max(1, stage.scrollWidth)} ${Math.max(1, stage.scrollHeight)}`);
    svg.style.width = `${stage.scrollWidth}px`;
    svg.style.height = `${stage.scrollHeight}px`;

    const gapVal = parseFloat(getComputedStyle(grid).getPropertyValue("--macro-gap")) || 9;
    const expand = Math.max(3, Math.round(gapVal * 0.55));
    const stageRect = stage.getBoundingClientRect();

    const grupos = new Map();
    grid.querySelectorAll(".macro-sector.descubierta[data-zona-id]").forEach((el) => {
      const zId = el.getAttribute("data-zona-id");
      const meta = Array.from(porCoord.values()).find((z) => z.id === zId);
      if (!meta || !exploradasSet.has(zId)) return;
      const key = meta.region || meta.claseRegion || "zona";
      if (!grupos.has(key)) {
        grupos.set(key, {
          region: key,
          claseRegion: meta.claseRegion || "zona",
          coords: new Set(),
          rects: []
        });
      }
      const g = grupos.get(key);
      g.coords.add(`${meta.x},${meta.y}`);
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        g.rects.push({
          x: meta.x,
          y: meta.y,
          left: r.left - stageRect.left - expand,
          top: r.top - stageRect.top - expand,
          right: r.right - stageRect.left + expand,
          bottom: r.bottom - stageRect.top + expand
        });
      }
    });

    const parts = [];
    grupos.forEach((g) => {
      if (!g.rects.length) return;
      const estilo = COLORES_REGION_SVG[g.claseRegion] || COLORES_REGION_SVG.zona;
      const segs = [];

      g.rects.forEach((rect) => {
        const hasN = g.coords.has(`${rect.x},${rect.y - 1}`);
        const hasS = g.coords.has(`${rect.x},${rect.y + 1}`);
        const hasE = g.coords.has(`${rect.x + 1},${rect.y}`);
        const hasW = g.coords.has(`${rect.x - 1},${rect.y}`);

        // Relleno suave por celda descubierta del grupo
        parts.push(
          `<rect x="${rect.left.toFixed(1)}" y="${rect.top.toFixed(1)}" width="${(rect.right - rect.left).toFixed(1)}" height="${(rect.bottom - rect.top).toFixed(1)}" rx="10" fill="${estilo.fill}" stroke="none" />`
        );

        // Solo bordes exteriores que no lindan con otra descubierta de la misma región
        if (!hasN) segs.push(`M ${rect.left.toFixed(1)} ${rect.top.toFixed(1)} L ${rect.right.toFixed(1)} ${rect.top.toFixed(1)}`);
        if (!hasE) segs.push(`M ${rect.right.toFixed(1)} ${rect.top.toFixed(1)} L ${rect.right.toFixed(1)} ${rect.bottom.toFixed(1)}`);
        if (!hasS) segs.push(`M ${rect.right.toFixed(1)} ${rect.bottom.toFixed(1)} L ${rect.left.toFixed(1)} ${rect.bottom.toFixed(1)}`);
        if (!hasW) segs.push(`M ${rect.left.toFixed(1)} ${rect.bottom.toFixed(1)} L ${rect.left.toFixed(1)} ${rect.top.toFixed(1)}`);
      });

      if (segs.length) {
        parts.push(
          `<path d="${segs.join(" ")}" fill="none" stroke="${estilo.stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />`
        );
      }
    });

    svg.innerHTML = parts.join("");
  }

  function dibujarPuentesPortales(exploradasSet) {
    const stage = document.getElementById("mapaNivel3Stage");
    const svg = document.getElementById("mapaNivel3PuentesSvg");
    const grid = document.getElementById("mapaNivel3Grid");
    if (!stage || !svg || !grid) return;

    const stageRect = stage.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${Math.max(1, stage.scrollWidth)} ${Math.max(1, stage.scrollHeight)}`);
    svg.style.width = `${stage.scrollWidth}px`;
    svg.style.height = `${stage.scrollHeight}px`;

    const sectores = new Map();
    grid.querySelectorAll(".macro-sector[data-zona-id]").forEach((el) => {
      sectores.set(el.getAttribute("data-zona-id"), el);
    });

    const parts = [];
    const grosor = Math.max(5, Math.round(8 * getZoomActual()));

    CONEXIONES_MACRO.forEach(([from, to]) => {
      const elA = sectores.get(from);
      const elB = sectores.get(to);
      if (!elA || !elB) return;

      const rA = elA.getBoundingClientRect();
      const rB = elB.getBoundingClientRect();
      if (rA.width === 0 || rB.width === 0) return;

      const { x1, y1, x2, y2 } = puntoBordeSector(rA, rB, stageRect);
      const activa = exploradasSet.has(from) && exploradasSet.has(to);
      const fill = activa ? "#a855f7" : "rgba(148, 163, 184, 0.25)";
      const stroke = activa ? "#d8b4fe" : "rgba(148, 163, 184, 0.55)";
      const dash = activa ? "" : ` stroke-dasharray="3 2"`;

      const esHorizontal = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const span = esHorizontal ? Math.max(4, Math.abs(x2 - x1)) : Math.max(4, Math.abs(y2 - y1));

      if (esHorizontal) {
        parts.push(
          `<rect x="${left.toFixed(1)}" y="${(top - grosor / 2).toFixed(1)}" width="${span.toFixed(1)}" height="${grosor}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1"${dash} />`
        );
      } else {
        parts.push(
          `<rect x="${(left - grosor / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${grosor}" height="${span.toFixed(1)}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1"${dash} />`
        );
      }
    });

    svg.innerHTML = parts.join("");
  }

  function ajustarTamanoCeldas(stage, grid, cols, rows) {
    if (!stage || !grid) return;
    const zoom = getZoomActual();
    const gap = Math.max(5, Math.round(9 * zoom));
    const pad = 16;
    const availH = Math.max(240, stage.clientHeight - pad);
    const availW = Math.max(320, stage.clientWidth - pad);
    const targetRows = Math.max(3, rows);
    const byHeight = Math.floor((availH - gap * (targetRows - 1)) / targetRows);
    const byWidth = Math.floor((availW - gap * (cols - 1)) / cols);
    const baseCell = Math.max(82, Math.min(byHeight, byWidth));
    const cell = Math.max(54, Math.round(baseCell * zoom));

    grid.style.setProperty("--macro-gap", `${gap}px`);
    grid.style.setProperty("--macro-cell", `${cell}px`);
    grid.classList.toggle("zoom-compacto", cell < 86);
  }

  function pintarMapaNivel3() {
    const yo = getYo();
    if (!yo) return;
    const exploradas = new Set(getZonasExploradas(yo));
    const zonaActual = canonizarZonaId(yo.zona);

    const sub = document.getElementById("mapaNivel3Sub");
    if (sub) {
      const metaDisplay = exploradas.size >= UMBRAL_ZONAS_MAPA ? META_ZONAS_NV2 : UMBRAL_ZONAS_MAPA;
      const notaTramo = exploradas.size >= UMBRAL_ZONAS_MAPA
        ? `Nv.1 activo · ${META_ZONAS_NV2} zonas para Nv.2`
        : `${UMBRAL_ZONAS_MAPA} zonas para Nv.1`;
      sub.textContent = `Zonas 20×20 descubiertas: ${exploradas.size} / ${metaDisplay} (${notaTramo}) · Actual: ${zonaActual || "—"}`;
    }

    const stage = document.getElementById("mapaNivel3Stage");
    const grid = document.getElementById("mapaNivel3Grid");
    if (!grid) return;

    const todas = construirMacroZonas(exploradas);
    const porCoord = new Map();
    todas.forEach((z) => {
      porCoord.set(`${z.x},${z.y}`, z);
    });

    const ocupadas = Array.from(porCoord.keys()).map((k) => k.split(",").map(Number));
    const minX = Math.min(-1, ...ocupadas.map(([x]) => x));
    const maxX = Math.max(6, ...ocupadas.map(([x]) => x));
    const minY = Math.min(-1, ...ocupadas.map(([, y]) => y));
    const maxY = Math.max(3, ...ocupadas.map(([, y]) => y));
    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;

    grid.style.setProperty("--macro-cols", String(cols));
    ajustarTamanoCeldas(stage, grid, cols, rows);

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
          "region-" + z.claseRegion
        ].join(" ");
        const titulo = desc ? escaparHtml(z.nombre) : "Zona sin explorar";
        const badge = esActual ? "AQUÍ" : (desc ? "20×20" : "🔒");
        const metaTxt = `Bioma: ${escaparHtml(z.etiquetaBioma)} · Región: ${escaparHtml(z.region)}`;
        const titleAttr = desc
          ? `${escaparHtml(z.nombre)} (${metaTxt})`
          : "Explora esta cuadrícula 20×20 para revelarla";
        const cuerpoMini = desc
          ? `<canvas class="macro-sector-canvas" data-zona-mini="${escaparHtml(z.id)}" data-region-mini="${escaparHtml(z.claseRegion)}" data-actual-mini="${esActual ? "1" : "0"}"></canvas>`
          : `<div class="macro-sector-mini"><span></span><span></span><span></span><span></span></div>`;
        celdas.push(`
          <div class="${cls}" data-zona-id="${escaparHtml(z.id)}" style="grid-column:${x - minX + 1};grid-row:${y - minY + 1};" title="${titleAttr}">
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

    requestAnimationFrame(() => {
      dibujarContornosRegiones(exploradas, porCoord, minX, minY, grid);
      dibujarPuentesPortales(exploradas);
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

    window.addEventListener("resize", () => {
      const modal = document.getElementById("mapaNivel3Modal");
      if (modal && !modal.classList.contains("hidden")) {
        const yo = getYo();
        if (yo) pintarMapaNivel3();
      }
    });
  }

  window.MapaNivel3 = {
    abrir: abrirMapaNivel3,
    cerrar: cerrarMapaNivel3,
    refrescarBoton: refrescarBotonMapaNivel3,
    registrarZona: registrarZonaActual,
    estaDesbloqueado: () => isMapaDesbloqueado(getYo()),
    zoomMas,
    zoomMenos,
    zoomReset,
    getZoom: getZoomActual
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
