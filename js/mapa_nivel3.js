(function () {
  if (window.__mapaNivel3Installed) return;
  window.__mapaNivel3Installed = true;

  const UMBRAL_ZONAS_MAPA = 5;

  // Macrocuadrícula base de cuadrículas 20x20 (ampliable al añadir nuevas zonas)
  const MACRO_ZONES = [
    { id: "villa", nombre: "Villa Robledal", bioma: "villa", x: 1, y: 1 },
    { id: "bosque", nombre: "Bosque", bioma: "bosque", x: 0, y: 1 },
    { id: "bosque_este", nombre: "Claro del Este", bioma: "bosque", x: 0, y: 2 },
    { id: "dunas", nombre: "Dunas", bioma: "dunas", x: 2, y: 1 },
    { id: "frontera_norte", nombre: "Frontera Norte", bioma: "bosque", x: 1, y: 0 },
    { id: "ruinas_sur", nombre: "Ruinas Sur", bioma: "dunas", x: 1, y: 2 }
  ];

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

    const extras = Array.from(exploradas)
      .filter((id) => !MACRO_ZONES.some((m) => m.id === id))
      .map((id, i) => ({ id, nombre: id, bioma: "zona", x: i % 3, y: 3 + Math.floor(i / 3) }));

    const todas = [...MACRO_ZONES, ...extras].sort((a, b) => (a.y - b.y) || (a.x - b.x));

    grid.innerHTML = todas.map((z) => {
      const desc = exploradas.has(z.id);
      const esActual = z.id === zonaActual;
      const cls = [
        "macro-sector",
        desc ? "descubierta" : "bloqueada",
        esActual ? "actual" : ""
      ].join(" ");
      const titulo = desc ? z.nombre : "Zona sin explorar";
      const badge = esActual ? "AQUÍ" : (desc ? "20×20" : "🔒");
      const miniCells = Array.from({ length: 8 }, () => "<span></span>").join("");
      return `
        <div class="${cls}" title="${desc ? z.nombre : "Explora esta cuadrícula 20×20 para revelarla"}">
          <div class="macro-sector-head">
            <span>${titulo}</span>
            <span class="pill" style="font-size:10px;padding:1px 6px;">${badge}</span>
          </div>
          <div class="macro-sector-mini">${miniCells}</div>
          <div class="macro-sector-meta">${desc ? ("Bioma: " + z.bioma) : "Bloqueada"}</div>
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
