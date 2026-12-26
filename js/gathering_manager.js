// js/gathering_manager.js
// Mecánica de recolección (talar árboles en Nivel 2) sin alterar el mapa compartido.

(function () {
  const DURACION_TALA_MS = 3000;
  const TIPOS_ARBOL = new Set(["bosque", "hierba"]);

  // Árboles ya talados en la entrada actual al mapa 20x20 (clave: "zona:x,y")
  const taladosEnMapaActual = new Set();

  let ultimaClaveMapa = "";
  let intervaloTala = null;
  let timeoutTala = null;
  let talaActiva = false;
  let modalCreado = false;

  function obtenerEstado() {
    const st = window.__GAME_STATE__ || window.state || null;
    const yo = st && st.yo ? st.yo : window.yo || null;
    return { st, yo };
  }

  function claveCasilla(yo) {
    const zona = String(yo.zona || "villa");
    const x = Number(yo.x ?? 0);
    const y = Number(yo.y ?? 0);
    return `${zona}:${x},${y}`;
  }

  function detectarTipoCasillaActual(st, yo) {
    const zona = String(yo.zona || "villa");
    const x = Number(yo.x ?? 0);
    const y = Number(yo.y ?? 0);

    // Respetar ediciones locales/nube si existen en state
    const ediciones =
      (st && (st.edicionesMapa || st.mapaEdiciones || st.edicionesZona)) || null;
    if (ediciones) {
      const edZona = ediciones[zona] || ediciones;
      const edCasilla = edZona[`${x},${y}`] || edZona[`${x}_${y}`];
      if (edCasilla && edCasilla.tipo) {
        return String(edCasilla.tipo).toLowerCase();
      }
    }

    // Buscar en posibles matrices/grids expuestas en state
    const gridCandidato =
      (st && st.mapas && st.mapas[zona]) ||
      (st && st.grid && st.grid[zona]) ||
      (st && Array.isArray(st.grid20) ? st.grid20 : null);

    if (Array.isArray(gridCandidato) && gridCandidato[y] && gridCandidato[y][x]) {
      const celda = gridCandidato[y][x];
      if (typeof celda === "string") return celda.toLowerCase();
      if (celda && celda.tipo) return String(celda.tipo).toLowerCase();
    }

    // Fallback por zona hostil de bosque
    if (zona === "bosque") return "bosque";
    return "camino";
  }

  function tieneHachaEquipada(yo) {
    const eq = yo && yo.equipo;
    if (!eq) return false;

    const valores = Array.isArray(eq) ? eq : Object.values(eq);
    return valores.some((item) => {
      if (!item) return false;
      if (typeof item === "string") {
        const s = item.toLowerCase();
        return s.includes("hacha") && (s.includes("leñador") || s.includes("lenador") || s === "hacha_lenador");
      }
      const id = String(item.id || item.key || "").toLowerCase();
      const nombre = String(item.nombre || item.name || "").toLowerCase();
      const tipo = String(item.tipo || item.subtipo || "").toLowerCase();
      return (
        id === "hacha_lenador" ||
        tipo === "hacha_lenador" ||
        (nombre.includes("hacha") && (nombre.includes("leñador") || nombre.includes("lenador")))
      );
    });
  }

  function anadirMaderaAMochila(yo, cantidad) {
    if (!Array.isArray(yo.mochila)) yo.mochila = [];

    // Si la mochila guarda strings (como ["Tetera de 3 EUR", ...])
    if (yo.mochila.length === 0 || typeof yo.mochila[0] === "string") {
      for (let i = 0; i < cantidad; i++) {
        yo.mochila.push("Madera");
      }
      return;
    }

    // Si la mochila guarda objetos { nombre, cantidad }
    const existente = yo.mochila.find(
      (obj) => obj && String(obj.nombre || obj.id || "").toLowerCase() === "madera"
    );
    if (existente) {
      existente.cantidad = Number(existente.cantidad || 1) + cantidad;
    } else {
      yo.mochila.push({
        id: "madera",
        nombre: "Madera",
        tipo: "material",
        cantidad,
        precioVenta: 2
      });
    }
  }

  function asegurarModalTala() {
    if (modalCreado || document.getElementById("talaArbolModal")) {
      modalCreado = true;
      return;
    }
    const wrap = document.createElement("div");
    wrap.id = "talaArbolModal";
    wrap.className = "mercado-backdrop hidden";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = `
      <div class="modal-card" style="max-width:420px; text-align:center;">
        <div class="modal-header-bar">
          <div>
            <h3 class="accent" style="margin:0;">Talando el árbol</h3>
            <div id="talaEstadoTxt" class="muted" style="font-size:12px;">Golpeando con el hacha de leñador...</div>
          </div>
          <button type="button" class="close-x-btn" onclick="cancelarTalaArbol()">&times;</button>
        </div>
        <div style="margin:12px auto; padding:12px; border-radius:10px; border:1px solid #2a3a54; background:#090d16;">
          <svg viewBox="0 0 220 110" width="220" height="110" aria-hidden="true">
            <line x1="10" y1="98" x2="210" y2="98" stroke="#475569" stroke-width="3" />
            <!-- Árbol -->
            <rect x="132" y="54" width="16" height="44" fill="#78350f" />
            <circle cx="140" cy="40" r="24" fill="#166534" />
            <circle cx="124" cy="48" r="16" fill="#15803d" />
            <circle cx="156" cy="48" r="16" fill="#15803d" />
            <!-- Leñador esquemático -->
            <circle cx="64" cy="46" r="9" fill="#fbbf24" />
            <line x1="64" y1="55" x2="64" y2="82" stroke="#e2e8f0" stroke-width="4" />
            <line x1="64" y1="82" x2="52" y2="98" stroke="#e2e8f0" stroke-width="4" />
            <line x1="64" y1="82" x2="76" y2="98" stroke="#e2e8f0" stroke-width="4" />
            <!-- Hacha animada -->
            <g id="talaHachaGrupo" style="transform-origin: 72px 62px;">
              <line x1="72" y1="62" x2="116" y2="48" stroke="#d97706" stroke-width="4" />
              <polygon points="114,40 128,46 116,58" fill="#cbd5e1" />
            </g>
          </svg>
        </div>
        <div style="height:10px; border-radius:999px; background:#1e293b; overflow:hidden; border:1px solid #33486b;">
          <div id="talaBarraFill" style="height:100%; width:0%; background:#22c55e; transition:width 0.1s linear;"></div>
        </div>
        <div id="talaCuentaTxt" class="muted" style="margin-top:8px; font-size:12px;">3.0 s restantes</div>
        <div class="row" style="justify-content:center; margin-top:12px;">
          <button type="button" onclick="cancelarTalaArbol()">Cancelar</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    modalCreado = true;
  }

  function limpiarTimersTala() {
    if (intervaloTala) {
      clearInterval(intervaloTala);
      intervaloTala = null;
    }
    if (timeoutTala) {
      clearTimeout(timeoutTala);
      timeoutTala = null;
    }
    talaActiva = false;
  }

  window.cancelarTalaArbol = function () {
    limpiarTimersTala();
    const modal = document.getElementById("talaArbolModal");
    if (modal) modal.classList.add("hidden");
  };

  window.resetArbolesMapa20x20 = function () {
    taladosEnMapaActual.clear();
  };

  window.talarArbolActual = function () {
    const { st, yo } = obtenerEstado();
    if (!yo || talaActiva) return;

    const tipo = detectarTipoCasillaActual(st, yo);
    if (!TIPOS_ARBOL.has(tipo)) return;

    const clave = claveCasilla(yo);
    if (taladosEnMapaActual.has(clave)) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Sistema", "Este árbol ya fue talado en esta entrada al mapa 20x20.");
      }
      return;
    }

    if (!tieneHachaEquipada(yo)) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Sistema", "Necesitas tener equipada un <strong>Hacha de leñador</strong> para talar este árbol.");
      }
      return;
    }

    asegurarModalTala();
    const modal = document.getElementById("talaArbolModal");
    const barra = document.getElementById("talaBarraFill");
    const cuenta = document.getElementById("talaCuentaTxt");
    const hacha = document.getElementById("talaHachaGrupo");

    talaActiva = true;
    const inicio = Date.now();
    if (barra) barra.style.width = "0%";
    if (modal) modal.classList.remove("hidden");

    intervaloTala = setInterval(() => {
      const transcurrido = Date.now() - inicio;
      const pct = Math.min(100, (transcurrido / DURACION_TALA_MS) * 100);
      const restante = Math.max(0, (DURACION_TALA_MS - transcurrido) / 1000).toFixed(1);
      if (barra) barra.style.width = `${pct}%`;
      if (cuenta) cuenta.textContent = `${restante} s restantes`;
      if (hacha) {
        const golpe = Math.sin(transcurrido / 140) * 24;
        hacha.style.transform = `rotate(${golpe}deg)`;
      }
    }, 80);

    timeoutTala = setTimeout(() => {
      limpiarTimersTala();
      if (modal) modal.classList.add("hidden");

      const { yo: yoActual } = obtenerEstado();
      if (!yoActual) return;

      const unidades = Math.floor(Math.random() * 3) + 1; // 1 a 3
      anadirMaderaAMochila(yoActual, unidades);
      taladosEnMapaActual.add(claveCasilla(yoActual));

      if (typeof window.logMensaje === "function") {
        window.logMensaje(
          "Sistema",
          `Has talado el árbol y obtenido <strong>${unidades}</strong> de <strong>Madera</strong>.`
        );
      }

      if (typeof window.guardarPartida === "function") {
        try { window.guardarPartida(); } catch (e) {}
      }
      if (typeof window.pintarTodo === "function") {
        window.pintarTodo();
      }
      actualizarBotonTalar();
    }, DURACION_TALA_MS);
  };

  function asegurarBotonTalar() {
    let btn = document.getElementById("btnTalarArbol");
    if (btn) return btn;

    const btnAccion = document.getElementById("btnAccionN1");
    if (!btnAccion || !btnAccion.parentElement) return null;

    btn = document.createElement("button");
    btn.id = "btnTalarArbol";
    btn.type = "button";
    btn.className = "hidden";
    btn.textContent = "Talar el árbol";
    btn.onclick = () => window.talarArbolActual();

    btnAccion.insertAdjacentElement("afterend", btn);
    return btn;
  }

  function actualizarBotonTalar() {
    const { st, yo } = obtenerEstado();
    const btn = asegurarBotonTalar();
    if (!btn) return;

    if (!yo) {
      btn.classList.add("hidden");
      return;
    }

    const marcaMapa = `${String(yo.zona || "villa")}`;
    if (ultimaClaveMapa && ultimaClaveMapa !== marcaMapa) {
      // Al cambiar de zona/mapa 20x20 se resetean los árboles talados de la entrada anterior
      taladosEnMapaActual.clear();
    }
    ultimaClaveMapa = marcaMapa;

    const tipo = detectarTipoCasillaActual(st, yo);
    if (!TIPOS_ARBOL.has(tipo)) {
      btn.classList.add("hidden");
      return;
    }

    btn.classList.remove("hidden");
    const yaTalado = taladosEnMapaActual.has(claveCasilla(yo));
    const tieneHacha = tieneHachaEquipada(yo);

    if (yaTalado) {
      btn.disabled = true;
      btn.title = "Árbol ya talado en esta entrada al mapa";
      btn.textContent = "Árbol talado";
    } else if (!tieneHacha) {
      btn.disabled = true;
      btn.title = "Equipa un Hacha de leñador para talar";
      btn.textContent = "Talar el árbol (sin hacha)";
    } else {
      btn.disabled = false;
      btn.title = "Talar este árbol (3 s)";
      btn.textContent = "Talar el árbol";
    }
  }

  // Enganchar suave a pintarTodo sin modificar ui.js
  const pintarOriginal = window.pintarTodo;
  if (typeof pintarOriginal === "function") {
    window.pintarTodo = function (...args) {
      const res = pintarOriginal.apply(this, args);
      actualizarBotonTalar();
      return res;
    };
  }

  // Respaldo por si se entra/sale de partida o se cambia de zona sin disparar pintarTodo
  setInterval(actualizarBotonTalar, 600);
})();