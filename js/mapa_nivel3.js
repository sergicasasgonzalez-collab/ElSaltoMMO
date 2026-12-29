(function () {
  if (window.__mapaNivel3Installed) return;
  window.__mapaNivel3Installed = true;

  const UMBRAL_ZONAS_MAPA = 5;

  // Posiciones opcionales en la macrocuadrícula (fuente principal: window.ZONAS)
  const POSICIONES_MACRO = {
    frontera_norte: { x: 1, y: 0, region: "bosque" },
    bosque: { x: 0, y: 1, region: "bosque" },
    villa: { x: 1, y: 1, region: "villa" },
    dunas: { x: 2, y: 1, region: "dunas" },
    bosque_este: { x: 1, y: 2, region: "bosque" },
    ruinas_sur: { x: 2, y: 2, region: "dunas" },
    bosque_espeso: { x: 1, y: 3, region: "bosque" }
  };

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

        return {
          id,
          nombre: zObj.nombre || id,
          region,
          nombreRegion,
          x: pos.x,
          y: pos.y
        };
      })
      .sort((a, b) => (a.y - b.y) || (a.x - b.x) || a.id.localeCompare(b.id));
  }

  function getState() {
    return window.state || window.__GAME_STATE__ || null;
  }

  function getYo() {
    const st = getState();
    return st && st.yo ? st.yo : null;
  }

  function getZonasExploradas(yo) {
    if (!yo) return [];
    if (!Array.isArray(yo.zonasExploradas)) yo.zonasExploradas = [];
    const set = new Set(yo.zonasExploradas.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean));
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

  function registrarZonaActual() {
    const yo = getYo();
    if (!yo || !yo.zona) return;
    const exploradas = getZonasExploradas(yo);
    const prevLen = exploradas.length;
    const zonaAct = String(yo.zona).trim().toLowerCase();
    if (!exploradas.includes(zonaAct)) {
      exploradas.push(zonaAct);
    }

    let cambio = exploradas.length !== prevLen;
    if (typeof window.registrarExploracionZonaMaestria === "function") {
      const res = window.registrarExploracionZonaMaestria(zonaAct, UMBRAL_ZONAS_MAPA);
      if (res && res.desbloqueadoMapa) cambio = true;
    } else if (exploradas.length >= UMBRAL_ZONAS_MAPA && !yo.mapaNivel3Desbloqueado) {
      yo.mapaNivel3Desbloqueado = true;
      cambio = true;
    }

    refrescarBotonMapaNivel3();
    if (cambio && typeof window.guardarPartida === "function") {
      try { window.guardarPartida(); } catch (_) {}
    }
  }

  function asegurarEstilosMapa() {
    if (document.getElementById("mapaNivel3Style")) return;
    const st = document.createElement("style");
    st.id = "mapaNivel3Style";
    st.textContent = `
      #mapaNivel3Modal .mapa-card {
        width: min(820px, 95vw);
        max-width: 95vw;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      #mapaNivel3Grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(140px, 1fr));
        gap: 12px;
        padding: 8px;
        border-radius: 12px;
        background: rgba(9, 14, 24, 0.92);
        border: 1px solid #2b3f5e;
      }
      .macro-sector {
        min-height: 112px;
        padding: 12px;
        border-radius: 10px;
        border: 1px solid #33486b;
        background: rgba(15, 23, 42, 0.85);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 6px;
      }
      .macro-sector.bloqueada {
        opacity: 0.52;
        border-style: dashed;
        background: rgba(15, 23, 42, 0.45);
      }
      .macro-sector.actual {
        border-color: #38bdf8;
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25);
      }
      .macro-sector-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 700;
      }
      .macro-sector-mini {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 2px;
        opacity: 0.55;
      }
      .macro-sector-mini span {
        height: 6px;
        border-radius: 2px;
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
      .macro-sector-meta {
        font-size: 11px;
        color: #94a3b8;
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
    }
    return modal;
  }

  function pintarMapaNivel3() {
    const yo = getYo();
    if (!yo) return;
    const exploradas = new Set(getZonasExploradas(yo));
    const zonaActual = String(yo.zona || "").trim().toLowerCase();

    const sub = document.getElementById("mapaNivel3Sub");
    if (sub) {
      sub.textContent = `Zonas 20×20 descubiertas: ${exploradas.size} / ${UMBRAL_ZONAS_MAPA} (para maestría Explorador) · Actual: ${zonaActual || "—"}`;
    }

    const grid = document.getElementById("mapaNivel3Grid");
    if (!grid) return;

    const todas = construirMacroZonas(exploradas);

    grid.innerHTML = todas.map((z) => {
      const desc = exploradas.has(z.id);
      const esActual = z.id === zonaActual;
      const cls = [
        "macro-sector",
        desc ? "descubierta" : "bloqueada",
        esActual ? "actual" : "",
        "region-" + z.region
      ].join(" ");
      const titulo = desc ? z.nombre : "Zona sin explorar";
      const badge = esActual ? "AQUÍ" : (desc ? "20×20" : "🔒");
      const miniCells = Array.from({ length: 8 }, () => "<span></span>").join("");
      const metaTxt = desc
        ? (z.region !== z.id ? `Región: ${z.nombreRegion}` : `Bioma: ${z.region}`)
        : "Bloqueada";
      return `
        <div class="${cls}" title="${desc ? `${z.nombre} (${metaTxt})` : "Explora esta cuadrícula 20×20 para revelarla"}">
          <div class="macro-sector-head">
            <span>${titulo}</span>
            <span class="pill" style="font-size:10px;padding:1px 6px;">${badge}</span>
          </div>
          <div class="macro-sector-mini">${miniCells}</div>
          <div class="macro-sector-meta">${metaTxt}</div>
        </div>
      `;
    }).join("");
  }

  function refrescarBotonMapaNivel3() {
    const yo = getYo();
    const topRow =
      document.querySelector("#screenJuego > .row") ||
      document.querySelector("#screenJuego .row") ||
      document.getElementById("screenJuego");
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
    btn.title = desbl
      ? "Abrir Mapa (Nivel 3 · Macrocuadrícula 20×20)"
      : `Bloqueado · Maestría Explorador (Nivel 0): explora 5 zonas 20×20 (${cnt}/${UMBRAL_ZONAS_MAPA})`;
    btn.textContent = desbl ? "Mapa" : `Mapa 🔒 (${cnt}/${UMBRAL_ZONAS_MAPA})`;
  }

  function abrirMapaNivel3() {
    const yo = getYo();
    if (!yo) return;
    if (!isMapaDesbloqueado(yo)) {
      const cnt = getZonasExploradas(yo).length;
      if (typeof window.logMensaje === "function") {
        window.logMensaje(
          "Mapa",
          `Aún bloqueado. Revisa la maestría principal <strong>Explorador</strong> (Nv. 0): explora 5 zonas 20×20 diferentes (${cnt}/${UMBRAL_ZONAS_MAPA}).`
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
        registrarZonaActual();
        return res;
      };
      wrapped.__mapaN3Wrapped = true;
      window.pintarTodo = wrapped;
    }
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
    registrarZonaActual();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
  } else {
    arrancar();
  }
})();
