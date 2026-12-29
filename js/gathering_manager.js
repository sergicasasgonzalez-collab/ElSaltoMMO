// js/gathering_manager.js
// Mecánica de recolección (tala en casilla + minería en casillas colindantes).

(function () {
  const DURACION_TALA_MS = 3000;
  const DURACION_MINA_MS = 2800;
  const TIPOS_ARBOL = new Set(["bosque", "hierba", "tree"]);
  const TIPOS_NO_ARBOL = new Set([
    "stone",
    "stone_coal",
    "stone_iron",
    "wall",
    "cantina",
    "portal",
    "path",
    "camino"
  ]);

  const VECINOS_ORTO = [
    [0, -1], // norte
    [1, 0],  // este
    [0, 1],  // sur
    [-1, 0]  // oeste
  ];

  // 1 a 3 kg/unidades por rotura en piedra, carbón y hierro
  const MENAS_CONFIG = {
    stone_coal: {
      etiqueta: "mena de carbón",
      item: "Carbón",
      min: 1,
      max: 3,
      pesoKg: 1,
      cooldownMs: 45000
    },
    stone_iron: {
      etiqueta: "mena de hierro",
      item: "Hierro",
      min: 1,
      max: 3,
      pesoKg: 1,
      cooldownMs: 60000
    },
    stone: {
      etiqueta: "roca",
      item: "Piedra",
      min: 1,
      max: 3,
      pesoKg: 1,
      cooldownMs: 30000
    }
  };

  // Árboles ya talados en la entrada actual al mapa 20x20 (clave: "zona:x,y")
  const taladosEnMapaActual = new Set();
  // Cooldown de menas minadas (clave: "zona:x,y" -> timestamp ms)
  const cooldownMenas = new Map();

  let ultimaClaveMapa = "";
  let intervaloRec = null;
  let timeoutRec = null;
  let accionActiva = false;
  let modalCreado = false;

  function tieneCuchilloRecolector(yo) {
    const lista = [
      ...slotsEquipo(yo),
      ...(Array.isArray(yo?.mochila) ? yo.mochila : [])
    ];
    return lista.some((item) => {
      if (!item) return false;
      const nom = typeof item === "string" ? item : String(item.nombre || item.id || "");
      return /cuchillo\s+de\s+recolector/i.test(nom);
    });
  }

  function notificarRecoleccionMaestria(tipo, cantidad = 1) {
    const fn = window.registrarRecoleccionMaestria;
    if (typeof fn === "function") {
      try {
        return fn(tipo, cantidad);
      } catch (e) {}
    }
    return [];
  }


  function setVisible(el, visible) {
    if (!el) return;
    el.classList.toggle("hidden", !visible);
    el.style.display = visible ? "" : "none";
  }

  function obtenerEstado() {
    const st = window.__GAME_STATE__ || window.state || null;
    const yo = st && st.yo ? st.yo : window.yo || null;
    return { st, yo };
  }

  function claveCoord(zona, x, y) {
    return `${String(zona || "villa")}:${Number(x ?? 0)},${Number(y ?? 0)}`;
  }

  function claveCasilla(yo) {
    return claveCoord(yo.zona, yo.x, yo.y);
  }

  function normalizarTipo(raw) {
    const t = String(raw || "").toLowerCase().trim();
    if (t === "bosque") return "tree";
    if (t === "piedra") return "stone";
    if (t === "mena_carbon") return "stone_coal";
    if (t === "mena_hierro") return "stone_iron";
    if (t === "casa") return "cantina";
    if (t === "muro") return "wall";
    if (t === "camino") return "path";
    if (t === "duna") return "sand";
    return t;
  }

  function detectarTipoCasilla(st, zona, x, y) {
    if (x < 0 || x > 19 || y < 0 || y > 19) return "wall";

    // Respetar EDICIONES_MAPA (formato usado en combat.js)
    const edMap = st && st.EDICIONES_MAPA;
    const key = claveCoord(zona, x, y);
    if (edMap && edMap[key] && edMap[key].tipo) {
      return normalizarTipo(edMap[key].tipo);
    }

    // Respetar ediciones alternativas si existen
    const ediciones =
      (st && (st.edicionesMapa || st.mapaEdiciones || st.edicionesZona)) || null;
    if (ediciones) {
      const edZona = ediciones[zona] || ediciones;
      const edCasilla = edZona[`${x},${y}`] || edZona[`${x}_${y}`];
      if (edCasilla && edCasilla.tipo) {
        return normalizarTipo(edCasilla.tipo);
      }
    }

    const gridCandidato =
      (st && st.mapas && st.mapas[zona]) ||
      (st && st.grid && st.grid[zona]) ||
      (st && Array.isArray(st.grid20) ? st.grid20 : null);

    if (Array.isArray(gridCandidato) && gridCandidato[y] && gridCandidato[y][x]) {
      const celda = gridCandidato[y][x];
      if (typeof celda === "string") return normalizarTipo(celda);
      if (celda && celda.tipo) return normalizarTipo(celda.tipo);
    }

    if (zona === "bosque") return "tree";
    return "path";
  }

  function slotsEquipo(yo) {
    const eq = yo && yo.equipo;
    if (!eq) return [];
    return Array.isArray(eq) ? eq : Object.values(eq);
  }

  function tieneHachaEquipada(yo) {
    return slotsEquipo(yo).some((item) => {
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

  function tienePicoEquipado(yo) {
    return slotsEquipo(yo).some((item) => {
      if (!item) return false;
      if (typeof item === "string") {
        return item.toLowerCase().includes("pico");
      }
      const id = String(item.id || item.key || "").toLowerCase();
      const nombre = String(item.nombre || item.name || "").toLowerCase();
      const tipo = String(item.tipo || item.subtipo || "").toLowerCase();
      return id.includes("pico") || tipo.includes("pico") || nombre.includes("pico");
    });
  }

  function buscarMenasColindantes(st, yo) {
    const zona = String(yo.zona || "villa");
    const x = Number(yo.x ?? 0);
    const y = Number(yo.y ?? 0);
    const encontradas = [];

    for (const [dx, dy] of VECINOS_ORTO) {
      const nx = x + dx;
      const ny = y + dy;
      const tipo = detectarTipoCasilla(st, zona, nx, ny);
      if (MENAS_CONFIG[tipo]) {
        encontradas.push({
          x: nx,
          y: ny,
          tipo,
          clave: claveCoord(zona, nx, ny),
          cfg: MENAS_CONFIG[tipo]
        });
      }
    }
    return encontradas;
  }

  function anadirRecursoAMochila(yo, nombreItem, cantidad, precioVenta = 2, pesoUnitarioKg = 1) {
    if (!Array.isArray(yo.mochila)) yo.mochila = [];

    if (yo.mochila.length === 0 || typeof yo.mochila[0] === "string") {
      for (let i = 0; i < cantidad; i++) {
        yo.mochila.push(nombreItem);
      }
      return;
    }

    const objetivo = nombreItem.toLowerCase();
    const existente = yo.mochila.find(
      (obj) => obj && String(obj.nombre || obj.id || "").toLowerCase() === objetivo
    );
    if (existente) {
      existente.cantidad = Number(existente.cantidad || 1) + cantidad;
      if (typeof existente.pesoKg !== "number") existente.pesoKg = pesoUnitarioKg;
    } else {
      yo.mochila.push({
        id: objetivo.replace(/\s+/g, "_"),
        nombre: nombreItem,
        tipo: "material",
        cantidad,
        pesoKg: pesoUnitarioKg,
        precioVenta
      });
    }
  }

  function asegurarModalRecoleccion() {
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
      <div class="modal-card" style="max-width:440px; text-align:center;">
        <div class="modal-header-bar">
          <div>
            <h3 id="recTitulo" class="accent" style="margin:0;">Recolectando</h3>
            <div id="talaEstadoTxt" class="muted" style="font-size:12px;">Trabajando...</div>
          </div>
          <button type="button" class="close-x-btn" onclick="cancelarTalaArbol()">&times;</button>
        </div>
        <div style="margin:12px auto; padding:12px; border-radius:10px; border:1px solid #2a3a54; background:#090d16;">
          <svg id="recSvgEscena" viewBox="0 0 240 115" width="240" height="115" aria-hidden="true">
            <line x1="10" y1="102" x2="230" y2="102" stroke="#475569" stroke-width="3" />
            <!-- Personaje -->
            <circle cx="58" cy="48" r="9" fill="#fbbf24" />
            <line x1="58" y1="57" x2="58" y2="85" stroke="#e2e8f0" stroke-width="4" />
            <line x1="58" y1="85" x2="46" y2="102" stroke="#e2e8f0" stroke-width="4" />
            <line x1="58" y1="85" x2="70" y2="102" stroke="#e2e8f0" stroke-width="4" />
            <!-- Objetivo: Árbol -->
            <g id="recObjetivoArbol">
              <rect x="156" y="56" width="18" height="46" fill="#78350f" />
              <circle cx="165" cy="42" r="25" fill="#166534" />
              <circle cx="148" cy="50" r="16" fill="#15803d" />
              <circle cx="182" cy="50" r="16" fill="#15803d" />
            </g>
            <!-- Objetivo: Roca / Mena delante del personaje -->
            <g id="recObjetivoRoca" class="hidden">
              <polygon points="104,102 114,62 142,48 174,64 184,102" fill="#64748b" stroke="#334155" stroke-width="2.5" />
              <g id="recVetaColor">
                <circle cx="134" cy="74" r="6" fill="#1e293b" />
                <circle cx="152" cy="82" r="5" fill="#0f172a" />
                <circle cx="144" cy="63" r="4" fill="#334155" />
              </g>
            </g>
            <!-- Herramienta animada (hacha para tala / pico para minería) -->
            <g id="talaHachaGrupo" style="transform-origin: 68px 65px;">
              <line x1="68" y1="65" x2="112" y2="48" stroke="#d97706" stroke-width="4" />
              <g id="herramientaHacha">
                <polygon points="110,40 125,47 112,60" fill="#cbd5e1" />
              </g>
              <g id="herramientaPico" class="hidden">
                <path d="M 98 34 Q 118 46 126 68" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" />
                <polygon points="122,64 132,74 120,74" fill="#e2e8f0" />
              </g>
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

  function limpiarTimers() {
    if (intervaloRec) {
      clearInterval(intervaloRec);
      intervaloRec = null;
    }
    if (timeoutRec) {
      clearTimeout(timeoutRec);
      timeoutRec = null;
    }
    accionActiva = false;
  }

  window.cancelarTalaArbol = function () {
    limpiarTimers();
    const modal = document.getElementById("talaArbolModal");
    if (modal) modal.classList.add("hidden");
  };

  window.resetArbolesMapa20x20 = function () {
    taladosEnMapaActual.clear();
  };

  function aplicarEstiloVeta(tipoMena) {
    const veta = document.getElementById("recVetaColor");
    if (!veta) return;
    if (tipoMena === "stone_coal") {
      veta.innerHTML = `
        <circle cx="132" cy="74" r="6.5" fill="#090d16" />
        <circle cx="152" cy="83" r="5.5" fill="#111827" />
        <circle cx="144" cy="63" r="4.5" fill="#030712" />
      `;
    } else if (tipoMena === "stone_iron") {
      veta.innerHTML = `
        <circle cx="132" cy="74" r="6.5" fill="#b45309" />
        <circle cx="152" cy="83" r="5.5" fill="#d97706" />
        <circle cx="144" cy="63" r="4.5" fill="#92400e" />
      `;
    } else {
      veta.innerHTML = `
        <circle cx="132" cy="74" r="5.5" fill="#475569" />
        <circle cx="152" cy="83" r="4.5" fill="#334155" />
        <circle cx="144" cy="63" r="4" fill="#94a3b8" />
      `;
    }
  }

  function ejecutarProcesoRecoleccion({ titulo, estado, duracionMs, modo, tipoMena, alCompletar }) {
    asegurarModalRecoleccion();
    const modal = document.getElementById("talaArbolModal");
    const tituloEl = document.getElementById("recTitulo");
    const estadoEl = document.getElementById("talaEstadoTxt");
    const arbolEl = document.getElementById("recObjetivoArbol");
    const rocaEl = document.getElementById("recObjetivoRoca");
    const hachaSvg = document.getElementById("herramientaHacha");
    const picoSvg = document.getElementById("herramientaPico");
    const barra = document.getElementById("talaBarraFill");
    const cuenta = document.getElementById("talaCuentaTxt");
    const brazo = document.getElementById("talaHachaGrupo");

    if (tituloEl) tituloEl.textContent = titulo;
    if (estadoEl) estadoEl.textContent = estado;
    if (arbolEl) arbolEl.classList.toggle("hidden", modo !== "tala");
    if (rocaEl) rocaEl.classList.toggle("hidden", modo !== "mina");
    if (hachaSvg) hachaSvg.classList.toggle("hidden", modo !== "tala");
    if (picoSvg) picoSvg.classList.toggle("hidden", modo !== "mina");
    if (modo === "mina") aplicarEstiloVeta(tipoMena);

    if (barra) {
      barra.style.width = "0%";
      barra.style.background = modo === "mina" ? "#38bdf8" : "#22c55e";
    }
    if (modal) modal.classList.remove("hidden");

    accionActiva = true;
    const inicio = Date.now();

    intervaloRec = setInterval(() => {
      const transcurrido = Date.now() - inicio;
      const pct = Math.min(100, (transcurrido / duracionMs) * 100);
      const restante = Math.max(0, (duracionMs - transcurrido) / 1000).toFixed(1);
      if (barra) barra.style.width = `${pct}%`;
      if (cuenta) cuenta.textContent = `${restante} s restantes`;
      if (brazo) {
        const golpe = Math.sin(transcurrido / 140) * 26;
        brazo.style.transform = `rotate(${golpe}deg)`;
      }
    }, 80);

    timeoutRec = setTimeout(() => {
      limpiarTimers();
      if (modal) modal.classList.add("hidden");
      alCompletar();
      if (typeof window.guardarPartida === "function") {
        try { window.guardarPartida(); } catch (e) {}
      }
      if (typeof window.pintarTodo === "function") {
        window.pintarTodo();
      }
      actualizarBotonesRecoleccion();
    }, duracionMs);
  }

  window.talarArbolActual = function () {
    const { st, yo } = obtenerEstado();
    if (!yo || accionActiva) return;

    const tipo = detectarTipoCasilla(st, yo.zona, yo.x, yo.y);
    if (!TIPOS_ARBOL.has(tipo) || TIPOS_NO_ARBOL.has(tipo)) return;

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

    ejecutarProcesoRecoleccion({
      titulo: "Talando el árbol",
      estado: "Golpeando con el hacha de leñador...",
      duracionMs: DURACION_TALA_MS,
      modo: "tala",
      alCompletar: () => {
        const { yo: yoActual } = obtenerEstado();
        if (!yoActual) return;
        const bonoCuchillo = tieneCuchilloRecolector(yoActual) ? 1 : 0;
        const unidades = Math.floor(Math.random() * 3) + 1 + bonoCuchillo;
        anadirRecursoAMochila(yoActual, "Madera", unidades, 2, 1);
        taladosEnMapaActual.add(claveCasilla(yoActual));
        notificarRecoleccionMaestria("tala", 1);
        if (typeof window.logMensaje === "function") {
          window.logMensaje("Sistema", `Has talado el árbol y obtenido <strong>${unidades}</strong> de <strong>Madera</strong>.`);
        }
      }
    });
  };

  window.minarRocaColindanteActual = function (coordObj = null) {
    const { st, yo } = obtenerEstado();
    if (!yo || accionActiva) return false;

    const menas = buscarMenasColindantes(st, yo);
    if (!menas.length) return false;

    const objetivo = coordObj
      ? menas.find((m) => m.x === Number(coordObj.x) && m.y === Number(coordObj.y)) || menas[0]
      : menas[0];

    const hasta = Number(cooldownMenas.get(objetivo.clave) || 0);
    if (Date.now() < hasta) {
      const seg = Math.ceil((hasta - Date.now()) / 1000);
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Minería", `La ${objetivo.cfg.etiqueta} en (${objetivo.x}, ${objetivo.y}) está agotada (${seg} s).`);
      }
      return false;
    }

    if (!tienePicoEquipado(yo)) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Minería", "Necesitas tener equipado un <strong>Pico de minería</strong> para romper esta roca.");
      }
      return false;
    }

    ejecutarProcesoRecoleccion({
      titulo: `Rompiendo ${objetivo.cfg.etiqueta}`,
      estado: `Picando en (${objetivo.x}, ${objetivo.y}) desde casilla colindante...`,
      duracionMs: DURACION_MINA_MS,
      modo: "mina",
      tipoMena: objetivo.tipo,
      alCompletar: () => {
        const { yo: yoActual } = obtenerEstado();
        if (!yoActual) return;
        const { min, max, item, etiqueta, cooldownMs, pesoKg } = objetivo.cfg;
        const bonoCuchillo = tieneCuchilloRecolector(yoActual) ? 1 : 0;
        const kg = min + Math.floor(Math.random() * (max - min + 1)) + bonoCuchillo; // 1 a 3 kg + bono opcional
        anadirRecursoAMochila(yoActual, item, kg, 3, pesoKg);
        cooldownMenas.set(objetivo.clave, Date.now() + cooldownMs);
        notificarRecoleccionMaestria("mineria", 1);
        if (typeof window.logMensaje === "function") {
          window.logMensaje(
            "Minería",
            `Rompes la ${etiqueta} en (${objetivo.x}, ${objetivo.y}) y obtienes <strong>${kg} kg</strong> de <strong>${item}</strong>.`
          );
        }
      }
    });
    return true;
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

  function asegurarBotonMinar() {
    let btn = document.getElementById("btnMinarRoca");
    if (btn) return btn;
    const ancla = document.getElementById("btnTalarArbol") || document.getElementById("btnAccionN1");
    if (!ancla || !ancla.parentElement) return null;
    btn = document.createElement("button");
    btn.id = "btnMinarRoca";
    btn.type = "button";
    btn.className = "hidden";
    btn.textContent = "Romper Roca";
    btn.onclick = () => window.minarRocaColindanteActual();
    ancla.insertAdjacentElement("afterend", btn);
    return btn;
  }

  function actualizarBotonesRecoleccion() {
    const { st, yo } = obtenerEstado();
    const btnTala = asegurarBotonTalar();
    const btnMina = asegurarBotonMinar();

    if (!yo) {
      setVisible(btnTala, false);
      setVisible(btnMina, false);
      return;
    }

    const marcaMapa = String(yo.zona || "villa");
    if (ultimaClaveMapa && ultimaClaveMapa !== marcaMapa) {
      taladosEnMapaActual.clear();
    }
    ultimaClaveMapa = marcaMapa;

    const tipoActual = detectarTipoCasilla(st, yo.zona, yo.x, yo.y);
    const menas = buscarMenasColindantes(st, yo);
    const hayMenaCerca = menas.length > 0;
    const puedeTalarAqui = TIPOS_ARBOL.has(tipoActual) && !TIPOS_NO_ARBOL.has(tipoActual);

    // 1) Minería (casillas colindantes ortogonales): prioridad total sobre tala
    if (btnMina) {
      if (!hayMenaCerca) {
        setVisible(btnMina, false);
      } else {
        setVisible(btnMina, true);
        const obj = menas[0];
        const hasta = Number(cooldownMenas.get(obj.clave) || 0);
        const tienePico = tienePicoEquipado(yo);
        if (Date.now() < hasta) {
          btnMina.disabled = true;
          btnMina.textContent = `Veta agotada (${Math.ceil((hasta - Date.now()) / 1000)}s)`;
        } else if (!tienePico) {
          btnMina.disabled = true;
          btnMina.textContent = "Romper Roca (sin pico)";
        } else {
          btnMina.disabled = false;
          btnMina.textContent = "Romper Roca";
        }
      }
    }

    // 2) Tala: visible siempre que estés en casilla de árbol (compatible con botón de minería)
    if (btnTala) {
      if (!puedeTalarAqui) {
        setVisible(btnTala, false);
      } else {
        setVisible(btnTala, true);
        const yaTalado = taladosEnMapaActual.has(claveCasilla(yo));
        const tieneHacha = tieneHachaEquipada(yo);
        if (yaTalado) {
          btnTala.disabled = true;
          btnTala.textContent = "Árbol talado";
        } else if (!tieneHacha) {
          btnTala.disabled = true;
          btnTala.textContent = "Talar el árbol (sin hacha)";
        } else {
          btnTala.disabled = false;
          btnTala.textContent = "Talar el árbol";
        }
      }
    }
  }

  const pintarOriginal = window.pintarTodo;
  if (typeof pintarOriginal === "function") {
    window.pintarTodo = function (...args) {
      const res = pintarOriginal.apply(this, args);
      actualizarBotonesRecoleccion();
      return res;
    };
  }

  setInterval(actualizarBotonesRecoleccion, 600);
})();
