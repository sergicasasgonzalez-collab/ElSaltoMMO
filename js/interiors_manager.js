(function () {
  if (window.__interioresManagerInstalled) return;
  window.__interioresManagerInstalled = true;
  window.GAME_VERSION = "V0.51.1";

  const TIPOS_INTERIOR = new Set([
    "cantina",
    "casa",
    "mercado",
    "posada",
    "taberna",
    "tienda",
    "interior"
  ]);

  function getCoordKey(zona, x, y) {
    return `${zona || "villa"}:${Number(x)},${Number(y)}`;
  }

  function getEdicion(zona, x, y) {
    const st = window.state;
    const map = st && st.EDICIONES_MAPA;
    if (!map || typeof map !== "object") return null;
    return map[getCoordKey(zona, x, y)] || null;
  }

  function getPuntual(zona, x, y) {
    const st = window.state;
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

  function esEdificioInteriorizable(zona, x, y) {
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    const tipo = String(getTipoActual(zona, x, y) || "").toLowerCase();
    const tipoEd = String((ed && ed.tipo) || "").toLowerCase();
    const titulo = String(((ed && ed.titulo) || (punt && punt.titulo) || "")).toLowerCase();

    if (TIPOS_INTERIOR.has(tipo) || TIPOS_INTERIOR.has(tipoEd)) return true;
    if (ed && (ed.interiorSrc || ed.esInterior)) return true;
    if (punt && (punt.interiorSrc || punt.esInterior)) return true;
    if (/(cantina|casa|mercado|posada|taberna|tienda|mes[oó]n|forja|herrero|almac[eé]n|interior)/.test(titulo)) {
      return true;
    }
    return false;
  }

  function resolverImagenInterior(zona, x, y) {
    const ed = getEdicion(zona, x, y);
    const punt = getPuntual(zona, x, y);
    return (
      (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior)) ||
      (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior)) ||
      (ed && ed.src) ||
      (punt && punt.src) ||
      ""
    );
  }

  function asegurarBotonSalirEnOverlay(box) {
    if (!box) return;
    let btn = document.getElementById("interioresOverlaySalirBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "interioresOverlaySalirBtn";
      btn.type = "button";
      btn.textContent = "Salir al exterior";
      btn.style.cssText = [
        "position:absolute",
        "top:10px",
        "right:10px",
        "z-index:20",
        "padding:6px 12px",
        "border-radius:8px",
        "border:1px solid #f59e0b",
        "background:rgba(15,23,42,0.9)",
        "color:#fde68a",
        "font-weight:700",
        "font-size:12px",
        "cursor:pointer"
      ].join(";");
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        salirInterior();
      });
      box.appendChild(btn);
    }
  }

  function aplicarVersionBadge() {
    const badge = document.getElementById("versionBadgeLogin");
    if (badge) badge.textContent = "V0.51.1 3D";
    if (document.title && document.title.indexOf("V0.51.1") === -1) {
      document.title = document.title.replace(/ElSaltoMMO(\s+V[0-9.]+)?/, "ElSaltoMMO V0.51.1");
    }
  }

  function aplicarVistaInterior() {
    aplicarVersionBadge();
    const st = window.state;
    const yo = st && st.yo;
    if (!yo) return;

    const box = document.getElementById("vista3dImagenFrente");
    const img = document.getElementById("vista3dImagenFrenteImg");
    const tit = document.getElementById("vista3dImagenFrenteTitulo");
    const sub = document.getElementById("vista3dImagenFrenteSub");
    const canvas = document.getElementById("vista3dCanvas");
    const fallback = document.getElementById("vista3dFallback");
    const btnSalir = document.getElementById("btnSalirInterior");

    const puedeEntrar = esEdificioInteriorizable(yo.zona, yo.x, yo.y);
    const activo = Boolean(st.enInteriorCasa && puedeEntrar);

    if (btnSalir) btnSalir.classList.toggle("hidden", !activo);

    if (!activo) {
      if (canvas) canvas.style.visibility = "visible";
      if (box) {
        box.classList.add("hidden");
        box.style.display = "none";
      }
      return;
    }

    asegurarBotonSalirEnOverlay(box);
    if (fallback) fallback.classList.add("hidden");
    if (canvas) canvas.style.visibility = "hidden";

    const ed = getEdicion(yo.zona, yo.x, yo.y);
    const punt = getPuntual(yo.zona, yo.x, yo.y);
    const nombreEdificio = (ed && ed.titulo) || (punt && punt.titulo) || "Edificio";
    const src = resolverImagenInterior(yo.zona, yo.x, yo.y);

    if (box) {
      box.classList.remove("hidden");
      box.style.display = "flex";
      box.style.zIndex = "15";
    }
    if (img) {
      if (src) {
        if (img.getAttribute("src") !== src) img.src = src;
        img.alt = `Interior de ${nombreEdificio}`;
        img.style.display = "block";
      } else {
        img.removeAttribute("src");
        img.style.display = "none";
      }
    }
    if (tit) tit.textContent = `Interior · ${nombreEdificio}`;
    if (sub) {
      sub.textContent = src
        ? `${yo.zona} (${yo.x}, ${yo.y}) — Pulsa «Salir al exterior» para volver a la calle`
        : `${yo.zona} (${yo.x}, ${yo.y}) — Sin imagen interior configurada en Admin`;
    }
  }

  function entrarInterior() {
    const st = window.state;
    const yo = st && st.yo;
    if (!st || !yo) return false;
    if (!esEdificioInteriorizable(yo.zona, yo.x, yo.y)) return false;
    st.enInteriorCasa = true;
    aplicarVistaInterior();
    return true;
  }

  function salirInterior() {
    const st = window.state;
    if (!st) return;
    st.enInteriorCasa = false;
    aplicarVistaInterior();
    if (typeof window.actualizarEscena3D === "function") {
      try { window.actualizarEscena3D(); } catch (_) {}
    }
  }

  // Exponer API única de interiores
  window.InterioresManager = {
    entrar: entrarInterior,
    salir: salirInterior,
    refrescar: aplicarVistaInterior,
    esInteriorizable: esEdificioInteriorizable,
    resolverImagen: resolverImagenInterior
  };
  window.entrarInteriorCasa = entrarInterior;
  window.salirInteriorCasa = salirInterior;

  // Envolver actualizarEscena3D si existe para garantizar que el interior nunca quede tapado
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

  // Interceptar clics en "Actuar en este punto" para edificios interiorizables
  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("#btnAccionN1") : null;
    if (!btn) return;
    const st = window.state;
    const yo = st && st.yo;
    if (!st || !yo) return;
    if (esEdificioInteriorizable(yo.zona, yo.x, yo.y) && !st.enInteriorCasa) {
      setTimeout(() => {
        entrarInterior();
      }, 0);
    }
  }, true);

  // Vigilar cambios de posición o zona de forma ligera
  let ultPos = "";
  setInterval(() => {
    instalarHooks();
    const st = window.state;
    const yo = st && st.yo;
    if (!yo) return;
    const posActual = `${yo.zona}:${yo.x},${yo.y}:${Boolean(st.enInteriorCasa)}`;
    if (posActual !== ultPos) {
      if (ultPos && !posActual.endsWith(":true")) {
        const prevCoords = ultPos.split(":").slice(0, 2).join(":");
        const currCoords = `${yo.zona}:${yo.x},${yo.y}`;
        if (prevCoords !== currCoords && st.enInteriorCasa) {
          st.enInteriorCasa = false;
        }
      }
      ultPos = `${yo.zona}:${yo.x},${yo.y}:${Boolean(st.enInteriorCasa)}`;
      aplicarVistaInterior();
    }
  }, 150);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      instalarHooks();
      aplicarVistaInterior();
    });
  } else {
    instalarHooks();
    aplicarVistaInterior();
  }
})();
