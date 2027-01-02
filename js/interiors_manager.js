(function () {
  if (window.__interioresManagerInstalled) return;
  window.__interioresManagerInstalled = true;
  window.GAME_VERSION = "V0.52";
  window.GAME_RELEASE_TAG = "Interiores";

  const TIPOS_INTERIOR = new Set([
    "cantina",
    "casa",
    "mercado",
    "posada",
    "taberna",
    "tienda",
    "interior",
    "entrada_cueva",
    "cueva",
    "boca_cueva"
  ]);

  // Rutas por defecto de interior si una casilla interiorizable no tiene ruta explícita
  const INTERIORES_POR_DEFECTO = {
    mercado: "img/mercado_interior.jpg",
    tienda: "img/mercado_interior.jpg",
    cantina: "img/cantina_interior.jpg",
    casa: "img/casa_interior.jpg",
    posada: "img/cantina_interior.jpg",
    taberna: "img/cantina_interior.jpg",
    interior: "img/cantina_interior.jpg",
    entrada_cueva: "img/cueva_entrada.jpg",
    cueva: "img/cueva_entrada.jpg",
    boca_cueva: "img/cueva_entrada.jpg"
  };

  let ultimaCoord = "";
  let enInteriorFallback = false;
  let actualizandoVista = false;
  let salidaManualCoord = "";

  function getState() {
    return window.state || window.__GAME_STATE__ || null;
  }

  function normalizarRutaRelativa(ruta) {
    if (!ruta || typeof ruta !== "string") return "";
    const limpia = ruta.trim();
    if (!limpia) return "";
    if (limpia.startsWith("data:") || /^https?:\/\//i.test(limpia)) {
      return limpia;
    }
    return limpia.replace(/^\/+/, "");
  }

  function leerCoordsDesdeDOM() {
    const hud = document.getElementById("hud3dCoords");
    const lbl = document.getElementById("lblCoords");
    const txt = (hud && hud.textContent) || (lbl && lbl.textContent) || "";
    const m = txt.match(/(\d+)\s*,\s*(\d+)/);
    if (!m) return null;
    const zonaEl = document.getElementById("lblZona");
    const zonaTxt = (zonaEl && zonaEl.textContent) || "";
    let zona = "villa";
    if (/bosque/i.test(zonaTxt)) zona = "bosque";
    else if (/duna/i.test(zonaTxt)) zona = "dunas";
    return { zona, x: Number(m[1]), y: Number(m[2]) };
  }

  function getYo() {
    const st = getState();
    if (st && st.yo && typeof st.yo.x === "number" && typeof st.yo.y === "number") {
      return st.yo;
    }
    return leerCoordsDesdeDOM();
  }

  function hayCombateActivo() {
    const st = getState();
    if (st && st.estadoCombate) return true;
    const combatModal = document.getElementById("combatModal");
    return Boolean(combatModal && !combatModal.classList.contains("hidden"));
  }

  function getEnInterior() {
    const st = getState();
    if (st && typeof st.enInteriorCasa === "boolean") return st.enInteriorCasa;
    return enInteriorFallback;
  }

  function setEnInterior(val) {
    const st = getState();
    const boolVal = Boolean(val);
    enInteriorFallback = boolVal;
    if (st) st.enInteriorCasa = boolVal;
  }

  function getCoordKey(zona, x, y) {
    return `${zona || "villa"}:${Number(x)},${Number(y)}`;
  }

  function getEdicion(zona, x, y) {
    const st = getState();
    const map = st && st.EDICIONES_MAPA;
    if (!map || typeof map !== "object") return null;
    return map[getCoordKey(zona, x, y)] || null;
  }

  function getPuntual(zona, x, y) {
    const st = getState();
    const map = st && st.IMAGENES_PUNTUALES;
    if (!map || typeof map !== "object") return null;
    return map[getCoordKey(zona, x, y)] || null;
  }

  function getTipoActual(zona, x, y) {
    if (typeof window.tipoCasilla === "function") {
      try {
        return window.tipoCasilla(zona, x, y);
      } catch (_) {}
    }
    const ed = getEdicion(zona, x, y);
    return (ed && ed.tipo) || "";
  }

  function esMercadoEnCasilla(zona, x, y) {
    if (typeof window.esCasillaMercado === "function") {
      try {
        if (window.esCasillaMercado(zona, x, y)) return true;
      } catch (_) {}
    }
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const tipo = String(getTipoActual(zona, x, y) || "").toLowerCase();
    const titulo = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
    if (tipo === "mercado" || tipo === "tienda") return true;
    if (/(mercado|tienda|bazar|zoco)/.test(titulo)) return true;
    if (zona === "villa" && Number(x) === 11 && Number(y) === 8) return true;
    return false;
  }

  function esCuevaEnCasilla(zona, x, y) {
    const z = String(zona || "").trim().toLowerCase();
    const nx = Number(x);
    const ny = Number(y);
    const ed = getEdicion(zona, nx, ny);
    const punt = getPuntual(zona, nx, ny);
    const tipoEd = String((ed && (ed.tipo || ed.terreno || ed.brocha)) || "").trim().toLowerCase();
    if (tipoEd === "entrada_cueva" || tipoEd === "cueva" || tipoEd === "boca_cueva") return true;
    if (z === "bosque_espeso" && nx === 10 && ny === 10) return true;
    if (typeof window.esEntradaDungeon === "function") {
      try {
        if (window.esEntradaDungeon(zona, nx, ny, tipoEd)) return true;
      } catch (_) {}
    }
    const tit = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
    return tit.includes("entrada de cueva") || tit.includes("boca de cueva");
  }

  function entrarCuevaDesdeInterior() {
    salidaManualCoord = "";
    setEnInterior(false);
    cerrarMercadoSiAbierto();
    if (typeof window.entrarDungeon === "function") {
      try {
        window.entrarDungeon("subsuelo_1");
        return true;
      } catch (_) {}
    }
    return false;
  }

  function esEdificioInteriorizable(zona, x, y) {
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const tipo = String(getTipoActual(zona, x, y) || "").toLowerCase();
    const tipoEd = String((ed && ed.tipo) || "").toLowerCase();
    const titulo = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();

    if (esCuevaEnCasilla(zona, x, y)) return true;
    if (TIPOS_INTERIOR.has(tipo) || TIPOS_INTERIOR.has(tipoEd)) return true;
    if (esMercadoEnCasilla(zona, x, y)) return true;
    if (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior || ed.esInterior || ed.entrable)) return true;
    if (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior || punt.esInterior)) return true;
    if (/(cantina|casa|mercado|posada|taberna|tienda|mes[oó]n|forja|herrero|almac[eé]n|interior)/.test(titulo)) {
      return true;
    }
    return false;
  }

  function resolverImagenInterior(zona, x, y) {
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const raw =
      (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior)) ||
      (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior)) ||
      "";
    const normalizada = normalizarRutaRelativa(raw);
    if (normalizada) return normalizada;

    if (esCuevaEnCasilla(zona, x, y)) return INTERIORES_POR_DEFECTO.entrada_cueva;
    if (esMercadoEnCasilla(zona, x, y)) return INTERIORES_POR_DEFECTO.mercado;
    const tipo = String(getTipoActual(zona, x, y) || (ed && ed.tipo) || "").toLowerCase();
    if (INTERIORES_POR_DEFECTO[tipo]) return INTERIORES_POR_DEFECTO[tipo];

    const titulo = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
    if (/cantina|taberna|posada|mes[oó]n/.test(titulo)) return INTERIORES_POR_DEFECTO.cantina;
    if (/mercado|tienda|bazar|zoco/.test(titulo)) return INTERIORES_POR_DEFECTO.mercado;
    if (/casa/.test(titulo)) return INTERIORES_POR_DEFECTO.casa;
    return "";
  }

  function cerrarMercadoSiAbierto() {
    if (typeof window.cerrarMercadoModal === "function") {
      try {
        window.cerrarMercadoModal();
        return;
      } catch (_) {}
    }
    const modal = document.getElementById("mercadoModal");
    if (modal) modal.classList.add("hidden");
    const tabModal = document.getElementById("tablonModal");
    if (tabModal) tabModal.classList.add("hidden");
  }

  function abrirMercadoDesdeInterior() {
    if (!getEnInterior()) return false;
    if (typeof window.abrirMercadoModal === "function") {
      try {
        window.abrirMercadoModal();
        return true;
      } catch (_) {}
    }
    const modal = document.getElementById("mercadoModal");
    if (modal) {
      modal.classList.remove("hidden");
      return true;
    }
    return false;
  }

  function esGremioEnCasilla(zona, x, y) {
    if (typeof window.esCasillaTablonExacta === "function") {
      try {
        if (window.esCasillaTablonExacta(zona, x, y)) return true;
      } catch (_) {}
    }
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const tipo = String(getTipoActual(zona, x, y) || "").toLowerCase();
    const titulo = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
    if (tipo === "gremio" || (ed && ed.esTablon)) return true;
    if (/(gremio|tabl[oó]n|misiones)/.test(titulo)) return true;
    return false;
  }

  function esCantinaEnCasilla(zona, x, y) {
    if (esMercadoEnCasilla(zona, x, y) || esGremioEnCasilla(zona, x, y)) return false;
    if (typeof window.esCasillaCantinaExacta === "function") {
      try {
        if (window.esCasillaCantinaExacta(zona, x, y)) return true;
      } catch (_) {}
    }
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const tipo = String(getTipoActual(zona, x, y) || "").toLowerCase();
    const titulo = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
    return tipo === "cantina" || tipo === "posada" || tipo === "taberna" || /(cantina|posada|elfito)/.test(titulo);
  }

  function abrirGremioDesdeInterior() {
    if (!getEnInterior()) return false;
    if (typeof window.abrirTablonMisiones === "function") {
      try {
        const yo = getYo();
        window.abrirTablonMisiones(yo && yo.zona ? yo.zona : null);
        return true;
      } catch (_) {}
    }
    const modal = document.getElementById("tablonMisionesModal") || document.getElementById("tablonModal");
    if (modal) {
      modal.classList.remove("hidden");
      return true;
    }
    return false;
  }

  function abrirCantinaDesdeInterior() {
    if (!getEnInterior()) return false;
    if (typeof window.abrirPosadaModal === "function") {
      try {
        window.abrirPosadaModal();
        return true;
      } catch (_) {}
    }
    const modal = document.getElementById("posadaModal");
    if (modal) {
      modal.classList.remove("hidden");
      return true;
    }
    return false;
  }

  function asegurarControlesOverlay(box, opts) {
    if (!box) return;
    const esMercado = Boolean(opts && opts.esMercado);
    const esGremio = Boolean(opts && opts.esGremio);
    const esCantina = Boolean(opts && opts.esCantina);
    const esCueva = Boolean(opts && opts.esCueva);

    let wrap = document.getElementById("interioresOverlayControls");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "interioresOverlayControls";
      wrap.style.cssText = [
        "position:absolute",
        "top:10px",
        "right:10px",
        "z-index:20",
        "display:flex",
        "gap:8px",
        "align-items:center",
        "flex-wrap:wrap"
      ].join(";");
      box.appendChild(wrap);
    }

    let btnMercado = document.getElementById("interioresOverlayMercadoBtn");
    if (!btnMercado) {
      btnMercado = document.createElement("button");
      btnMercado.id = "interioresOverlayMercadoBtn";
      btnMercado.type = "button";
      btnMercado.textContent = "Abrir Mercado";
      btnMercado.style.cssText = [
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #38bdf8",
        "background:rgba(15,23,42,0.92)",
        "color:#bae6fd",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btnMercado.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirMercadoDesdeInterior();
      });
      wrap.appendChild(btnMercado);
    }
    btnMercado.style.display = esMercado ? "inline-flex" : "none";

    let btnGremio = document.getElementById("interioresOverlayGremioBtn");
    if (!btnGremio) {
      btnGremio = document.createElement("button");
      btnGremio.id = "interioresOverlayGremioBtn";
      btnGremio.type = "button";
      btnGremio.textContent = "Abrir Gremio";
      btnGremio.style.cssText = [
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #a78bfa",
        "background:rgba(15,23,42,0.92)",
        "color:#ede9fe",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btnGremio.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirGremioDesdeInterior();
      });
      wrap.appendChild(btnGremio);
    }
    btnGremio.style.display = esGremio ? "inline-flex" : "none";

    let btnCantina = document.getElementById("interioresOverlayCantinaBtn");
    if (!btnCantina) {
      btnCantina = document.createElement("button");
      btnCantina.id = "interioresOverlayCantinaBtn";
      btnCantina.type = "button";
      btnCantina.textContent = "Abrir Posada";
      btnCantina.style.cssText = [
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #34d399",
        "background:rgba(15,23,42,0.92)",
        "color:#d1fae5",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btnCantina.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirCantinaDesdeInterior();
      });
      wrap.appendChild(btnCantina);
    }
    btnCantina.style.display = esCantina ? "inline-flex" : "none";

    let btnCueva = document.getElementById("interioresOverlayCuevaBtn");
    if (!btnCueva) {
      btnCueva = document.createElement("button");
      btnCueva.id = "interioresOverlayCuevaBtn";
      btnCueva.type = "button";
      btnCueva.textContent = "Entrar a la cueva";
      btnCueva.style.cssText = [
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #ef4444",
        "background:rgba(69,10,10,0.92)",
        "color:#fecaca",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btnCueva.addEventListener("click", (e) => {
        e.stopPropagation();
        entrarCuevaDesdeInterior();
      });
      wrap.appendChild(btnCueva);
    }
    btnCueva.style.display = esCueva ? "inline-flex" : "none";

    let btnSalir = document.getElementById("interioresOverlaySalirBtn");
    if (!btnSalir) {
      btnSalir = document.createElement("button");
      btnSalir.id = "interioresOverlaySalirBtn";
      btnSalir.type = "button";
      btnSalir.textContent = "Salir al exterior";
      btnSalir.style.cssText = [
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #f59e0b",
        "background:rgba(15,23,42,0.92)",
        "color:#fde68a",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btnSalir.addEventListener("click", (e) => {
        e.stopPropagation();
        salirInterior();
      });
      wrap.appendChild(btnSalir);
    }
  }

  function aplicarVersionBadge() {
    const badge = document.getElementById("versionBadgeLogin");
    if (badge) badge.textContent = "V0.52 · Interiores"; if (badge.tagName === "A" && !badge.getAttribute("href")) badge.setAttribute("href", "./changelog.html");
    document.title = "ElSaltoMMO V0.52 — Interiores";
  }

  function aplicarVistaInterior() {
    if (actualizandoVista) return;
    actualizandoVista = true;
    try {
      aplicarVersionBadge();
      const yo = getYo();
      if (!yo) return;

      const coordKey = getCoordKey(yo.zona, yo.x, yo.y);
      const box = document.getElementById("vista3dImagenFrente");
      const img = document.getElementById("vista3dImagenFrenteImg");
      const tit = document.getElementById("vista3dImagenFrenteTitulo");
      const sub = document.getElementById("vista3dImagenFrenteSub");
      const canvas = document.getElementById("vista3dCanvas");
      const fallback = document.getElementById("vista3dFallback");
      const btnSalir = document.getElementById("btnSalirInterior");
      const btnAccion = document.getElementById("btnAccionN1");

      const puedeEntrar = esEdificioInteriorizable(yo.zona, yo.x, yo.y);
      const esCueva = esCuevaEnCasilla(yo.zona, yo.x, yo.y);
      const esMercado = !esCueva && esMercadoEnCasilla(yo.zona, yo.x, yo.y);
      const esGremio = !esCueva && esGremioEnCasilla(yo.zona, yo.x, yo.y);
      const esCantina = !esCueva && esCantinaEnCasilla(yo.zona, yo.x, yo.y);
      const src = puedeEntrar ? resolverImagenInterior(yo.zona, yo.x, yo.y) : "";

      const bloqueadoPorSalidaManual = salidaManualCoord === coordKey;
      const activo = Boolean(
        puedeEntrar &&
        src &&
        !hayCombateActivo() &&
        (getEnInterior() || !bloqueadoPorSalidaManual)
      );

      if (activo && !getEnInterior()) {
        setEnInterior(true);
      }

      if (btnSalir) btnSalir.classList.toggle("hidden", !activo);
      if (btnAccion && puedeEntrar && !hayCombateActivo()) {
        if (!activo) {
          btnAccion.textContent = esCueva ? "Ver entrada de cueva" : (esMercado ? "Entrar al Mercado" : (esGremio ? "Entrar al Gremio" : "Entrar al interior"));
        } else if (esCueva) {
          btnAccion.textContent = "Entrar a la cueva";
        } else if (esMercado) {
          btnAccion.textContent = "Abrir mostrador";
        } else if (esGremio) {
          btnAccion.textContent = "Abrir tablón";
        } else if (esCantina) {
          btnAccion.textContent = "Abrir posada";
        }
      }

      if (!activo) {
        if (canvas) canvas.style.visibility = "visible";
        if (box) {
          box.classList.add("hidden");
          box.style.display = "";
          box.style.pointerEvents = "none";
          box.style.zIndex = "4";
        }
        return;
      }

      asegurarControlesOverlay(box, { esMercado, esGremio, esCantina, esCueva });
      if (fallback) fallback.classList.add("hidden");
      if (canvas) canvas.style.visibility = "hidden";

      const ed = getEdicion(yo.zona, yo.x, yo.y);
      const punt = getPuntual(yo.zona, yo.x, yo.y);
      const nombreEdificio =
        (ed && ed.titulo) ||
        (punt && punt.titulo) ||
        (esCueva ? "Entrada de Cueva · Nivel Difícil" : (esMercado ? "Mercado de Villa Robledal" : "Edificio"));

      if (box) {
        box.classList.remove("hidden");
        box.style.display = "flex";
        box.style.pointerEvents = "auto";
        box.style.zIndex = "15";
      }

      if (img) {
        img.onerror = () => {
          img.style.display = "none";
          if (sub) {
            sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — No se pudo cargar la imagen interior («${src.slice(0, 60)}»)`;
          }
        };
        if (img.getAttribute("src") !== src) img.src = src;
        img.alt = `Interior de ${nombreEdificio}`;
        img.style.display = "block";
      }

      if (tit) tit.textContent = `Interior · ${nombreEdificio}`;
      if (sub) {
        if (esCueva) {
          sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — Zona oscura y peligrosa. Pulsa «Entrar a la cueva» para bajar o «Salir al exterior».`;
        } else if (esMercado) {
          sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — Interior activo: pulsa «Abrir Mercado» o «Salir al exterior»`;
        } else if (esGremio) {
          sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — Interior activo: pulsa «Abrir Gremio» o «Salir al exterior»`;
        } else if (esCantina) {
          sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — Interior activo: pulsa «Abrir Posada» o «Salir al exterior»`;
        } else {
          sub.textContent = `${yo.zona} (${yo.x}, ${yo.y}) — Interior activo: pulsa «Salir al exterior» para volver a la calle`;
        }
      }
    } finally {
      actualizandoVista = false;
    }
  }

  function entrarInterior() {
    const yo = getYo();
    if (!yo) return false;
    if (!esEdificioInteriorizable(yo.zona, yo.x, yo.y)) return false;
    salidaManualCoord = "";
    setEnInterior(true);
    if (typeof window.mostrarNivel === "function") {
      try {
        window.mostrarNivel(1);
      } catch (_) {}
    }
    aplicarVistaInterior();
    return true;
  }

  function salirInterior() {
    const yo = getYo();
    salidaManualCoord = yo ? getCoordKey(yo.zona, yo.x, yo.y) : "";
    setEnInterior(false);
    cerrarMercadoSiAbierto();
    aplicarVistaInterior();
    if (typeof window.actualizarEscena3D === "function") {
      try {
        window.actualizarEscena3D();
      } catch (_) {}
    }
  }

  function instalarHooks() {
    if (typeof window.actualizarEscena3D === "function" && !window.actualizarEscena3D.__interioresWrapped) {
      const orig = window.actualizarEscena3D;
      const wrapped = function (...args) {
        const res = orig.apply(this, args);
        aplicarVistaInterior();
        return res;
      };
      wrapped.__interioresWrapped = true;
      window.actualizarEscena3D = wrapped;
    }
  }

  function comprobarCambioPosicion() {
    const yo = getYo();
    if (!yo) return;
    const coord = getCoordKey(yo.zona, yo.x, yo.y);
    if (ultimaCoord && coord !== ultimaCoord) {
      salidaManualCoord = "";
      if (getEnInterior()) {
        setEnInterior(false);
        cerrarMercadoSiAbierto();
      }
    }
    ultimaCoord = coord;
    aplicarVistaInterior();
  }

  document.addEventListener(
    "click",
    (ev) => {
      if (hayCombateActivo()) return;
      const btn = ev.target && ev.target.closest ? ev.target.closest("#btnAccionN1") : null;
      if (!btn) return;
      const yo = getYo();
      if (!yo || !esEdificioInteriorizable(yo.zona, yo.x, yo.y)) return;

      if (!getEnInterior()) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        entrarInterior();
        return;
      }

      if (esCuevaEnCasilla(yo.zona, yo.x, yo.y)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        entrarCuevaDesdeInterior();
        return;
      }
      if (esMercadoEnCasilla(yo.zona, yo.x, yo.y)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        abrirMercadoDesdeInterior();
        return;
      }
      if (esGremioEnCasilla(yo.zona, yo.x, yo.y)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        abrirGremioDesdeInterior();
        return;
      }
      if (esCantinaEnCasilla(yo.zona, yo.x, yo.y)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        abrirCantinaDesdeInterior();
      }
    },
    true
  );

  function iniciarObserverCoords() {
    const obs = new MutationObserver(() => {
      instalarHooks();
      comprobarCambioPosicion();
    });
    const hud = document.getElementById("hud3dCoords");
    const lbl = document.getElementById("lblCoords");
    if (hud) obs.observe(hud, { childList: true, characterData: true, subtree: true });
    if (lbl) obs.observe(lbl, { childList: true, characterData: true, subtree: true });
  }

  window.InterioresManager = {
    version: "V0.52",
    releaseTag: "Interiores",
    entrar: entrarInterior,
    salir: salirInterior,
    abrirMercado: abrirMercadoDesdeInterior,
    refrescar: aplicarVistaInterior,
    esInteriorizable: esEdificioInteriorizable,
    esMercado: esMercadoEnCasilla,
    resolverImagen: resolverImagenInterior,
    estaDentro: getEnInterior
  };

  function arrancar() {
    instalarHooks();
    const yo = getYo();
    if (yo) ultimaCoord = getCoordKey(yo.zona, yo.x, yo.y);
    iniciarObserverCoords();
    aplicarVistaInterior();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
  } else {
    arrancar();
  }
})();
