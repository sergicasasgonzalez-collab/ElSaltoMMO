import { state, normalizarFichaJugador, ganarXpYSubirNiveles } from "./state.js";

// Catálogo inicial de capas de la 4.ª zona (subsuelo / mazmorras).
// Reutiliza el motor 20x20 / 3D existente sin duplicar combate ni catálogo.
export const CAPAS_DUNGEON = {
  subsuelo_1: {
    id: "subsuelo_1",
    zonaBase: "subsuelo",
    nombre: "Subsuelo Nv. 1 · Galerías Húmedas",
    profundidad: 1,
    zonaPadre: "bosque_espeso",
    siguienteCapa: "subsuelo_2",
    iluminacion: "cueva",
    niebla: 0.35,
    esNocturna: true,
    entrada: { x: 10, y: 18 },
    salida: { x: 10, y: 19 },
    escaleraBajada: { x: 10, y: 1 },
    boss: {
      id: "boss_guardian_galerias",
      nombre: "Guardián de las Galerías",
      hpBase: 260,
      ataqueBase: 28,
      xpBase: 140,
      oroBase: 65,
      matchEnemigoId: "guardian_galerias"
    },
    cofre: {
      id: "cofre_subsuelo_1",
      nombre: "Cofre del Subsuelo Nv. 1",
      oro: 90,
      xp: 45,
      items: ["Poción Mayor", "Lingote de Hierro"],
      cooldownMs: 1000 * 60 * 60 * 24
    }
  },
  subsuelo_2: {
    id: "subsuelo_2",
    zonaBase: "subsuelo",
    nombre: "Subsuelo Nv. 2 · Fosa Profunda",
    profundidad: 2,
    zonaPadre: "subsuelo_1",
    siguienteCapa: null,
    iluminacion: "abismo",
    niebla: 0.55,
    esNocturna: true,
    entrada: { x: 10, y: 18 },
    salida: { x: 10, y: 19 },
    escaleraBajada: null,
    boss: {
      id: "boss_senor_del_eco",
      nombre: "Señor del Eco",
      hpBase: 420,
      ataqueBase: 38,
      xpBase: 220,
      oroBase: 110,
      matchEnemigoId: "senor_del_eco"
    },
    cofre: {
      id: "cofre_subsuelo_2",
      nombre: "Cofre del Abismo",
      oro: 160,
      xp: 80,
      items: ["Reliquia Subterránea"],
      cooldownMs: 1000 * 60 * 60 * 24
    }
  }
};

function asegurarEstadoDungeons() {
  normalizarFichaJugador();
  if (!state.dungeons || typeof state.dungeons !== "object") {
    state.dungeons = { capaActiva: null, instancias: {} };
  }
  if (!state.dungeons.instancias || typeof state.dungeons.instancias !== "object") {
    state.dungeons.instancias = {};
  }
  return state.dungeons;
}

export function registrarCapasDungeonEnZonas() {
  if (typeof window === "undefined") return;
  const zonas = window.ZONAS;
  if (!zonas || typeof zonas !== "object") return;
  Object.values(CAPAS_DUNGEON).forEach((cfg) => {
    if (!zonas[cfg.id]) {
      zonas[cfg.id] = {
        id: cfg.id,
        nombre: cfg.nombre,
        continente: "Subsuelo",
        zonaBase: "subsuelo",
        segura: false,
        spawn: [cfg.entrada.x, cfg.entrada.y],
        portal: [cfg.salida.x, cfg.salida.y],
        descripcion: `${cfg.nombre}. Salida en (${cfg.salida.x}, ${cfg.salida.y}).`
      };
    }
  });
}

export function obtenerInstanciaCapa(capaId) {
  const d = asegurarEstadoDungeons();
  if (!d.instancias[capaId]) {
    d.instancias[capaId] = {
      bossDerrotado: false,
      cofreReclamadoEn: 0,
      visitas: 0
    };
  }
  return d.instancias[capaId];
}

export function esCapaDungeon(zonaId) {
  const id = String(zonaId || "").trim().toLowerCase();
  return Boolean(CAPAS_DUNGEON[id]) || id === "subsuelo" || id.startsWith("subsuelo_");
}

export function obtenerConfigCapa(capaId = "subsuelo_1") {
  const id = String(capaId || "subsuelo_1").trim().toLowerCase();
  return CAPAS_DUNGEON[id] || CAPAS_DUNGEON.subsuelo_1;
}

export function esEntradaDungeon(zonaId, x, y, tipoCasilla = "") {
  const z = String(zonaId || "").trim().toLowerCase();
  const t = String(tipoCasilla || "").trim().toLowerCase();
  if (t === "entrada_cueva" || t === "cueva" || t === "boca_cueva") return true;
  if (z === "bosque_espeso" && Number(x) === 10 && Number(y) === 10) return true;
  if (typeof window !== "undefined" && window.edicionesMapa && typeof window.edicionesMapa === "object") {
    const ed =
      window.edicionesMapa[`${z}:${Number(x)},${Number(y)}`] ||
      window.edicionesMapa[`${Number(x)},${Number(y)}`];
    const tipoEd = String(ed?.tipo || ed?.terreno || ed?.brocha || "").trim().toLowerCase();
    if (tipoEd === "entrada_cueva" || tipoEd === "cueva" || tipoEd === "boca_cueva") return true;
  }
  return false;
}

function aplicarCambioZonaMotor(zonaDestino, x, y, metaCapa = null) {
  const yo = state.yo;
  if (!yo) return;
  registrarCapasDungeonEnZonas();
  state.enInteriorCasa = false;
  yo.zona = zonaDestino;
  if (typeof x === "number") yo.x = x;
  if (typeof y === "number") yo.y = y;

  if (typeof window !== "undefined") {
    window.__dungeonMetaActiva = metaCapa;
    if (typeof window.cambiarZona === "function") {
      try {
        window.cambiarZona(zonaDestino);
        yo.zona = zonaDestino;
        if (typeof x === "number") yo.x = x;
        if (typeof y === "number") yo.y = y;
        if (typeof window.mostrarNivel === "function") window.mostrarNivel(2);
        if (typeof window.pintarTodo === "function") window.pintarTodo();
        if (typeof window.guardarPartida === "function") window.guardarPartida();
        return;
      } catch (_) {}
    }
    if (typeof window.renderizarMapa === "function") {
      try { window.renderizarMapa(); } catch (_) {}
    }
    if (typeof window.actualizarHUD === "function") {
      try { window.actualizarHUD(); } catch (_) {}
    }
    if (typeof window.guardarPartida === "function") {
      try { window.guardarPartida(); } catch (_) {}
    }
  }
}

export function entrarDungeon(capaId = "subsuelo_1") {
  const cfg = obtenerConfigCapa(capaId);
  const d = asegurarEstadoDungeons();
  const inst = obtenerInstanciaCapa(cfg.id);
  inst.visitas = (Number(inst.visitas) || 0) + 1;
  d.capaActiva = cfg.id;

  aplicarCambioZonaMotor(cfg.id, cfg.entrada.x, cfg.entrada.y, {
    esDungeon: true,
    capaId: cfg.id,
    profundidad: cfg.profundidad,
    iluminacion: cfg.iluminacion,
    niebla: cfg.niebla,
    esNocturna: cfg.esNocturna
  });

  if (typeof window !== "undefined" && typeof window.logMensaje === "function") {
    window.logMensaje("Subsuelo", `Desciendes a <strong>${cfg.nombre}</strong>.`);
  }
  return { ok: true, capa: cfg, instancia: inst };
}

export function bajarSiguienteCapaDungeon() {
  const d = asegurarEstadoDungeons();
  const actualId = d.capaActiva || state.yo?.zona;
  const cfg = CAPAS_DUNGEON[actualId];
  if (!cfg || !cfg.siguienteCapa) {
    return { ok: false, motivo: "sin_siguiente_capa" };
  }
  return entrarDungeon(cfg.siguienteCapa);
}

export function salirDungeon() {
  const d = asegurarEstadoDungeons();
  const actualId = d.capaActiva || state.yo?.zona;
  const cfg = CAPAS_DUNGEON[actualId] || CAPAS_DUNGEON.subsuelo_1;
  d.capaActiva = null;

  const destino = cfg.zonaPadre && CAPAS_DUNGEON[cfg.zonaPadre]
    ? cfg.zonaPadre
    : (cfg.zonaPadre || "bosque_espeso");

  const coords = destino === "bosque_espeso"
    ? { x: 10, y: 10 }
    : (CAPAS_DUNGEON[destino]?.entrada || { x: 10, y: 10 });

  aplicarCambioZonaMotor(destino, coords.x, coords.y, null);

  if (typeof window !== "undefined" && typeof window.logMensaje === "function") {
    window.logMensaje("Superficie", `Regresas desde el subsuelo a <strong>${destino}</strong>.`);
  }
  return { ok: true, destino };
}

export function sincronizarEstadoDungeonAlCargar() {
  const yo = state.yo;
  if (!yo || !esCapaDungeon(yo.zona)) return;
  const cfg = obtenerConfigCapa(yo.zona);
  const d = asegurarEstadoDungeons();
  d.capaActiva = cfg.id;
  registrarCapasDungeonEnZonas();
  if (typeof window !== "undefined") {
    window.__dungeonMetaActiva = {
      esDungeon: true,
      capaId: cfg.id,
      profundidad: cfg.profundidad,
      iluminacion: cfg.iluminacion,
      niebla: cfg.niebla,
      esNocturna: cfg.esNocturna
    };
  }
}

export function marcarBossDungeonDerrotado(capaId) {
  const cfg = obtenerConfigCapa(capaId || state.dungeons?.capaActiva || state.yo?.zona);
  const inst = obtenerInstanciaCapa(cfg.id);
  inst.bossDerrotado = true;
  if (typeof window !== "undefined" && typeof window.logMensaje === "function") {
    window.logMensaje("Boss", `¡<strong>${cfg.boss.nombre}</strong> derrotado! El cofre de la sala está disponible.`);
  }
  return inst;
}

export function puedeReclamarCofreDungeon(capaId, ahoraMs = Date.now()) {
  const cfg = obtenerConfigCapa(capaId || state.dungeons?.capaActiva || state.yo?.zona);
  const inst = obtenerInstanciaCapa(cfg.id);
  if (!inst.bossDerrotado) return { ok: false, motivo: "boss_vivo" };
  const last = Number(inst.cofreReclamadoEn) || 0;
  const cd = Number(cfg.cofre?.cooldownMs) || 0;
  if (last > 0 && cd > 0 && (ahoraMs - last) < cd) {
    return { ok: false, motivo: "cooldown", restanteMs: cd - (ahoraMs - last) };
  }
  return { ok: true, motivo: "disponible" };
}

export function reclamarCofreDungeon(capaId) {
  const cfg = obtenerConfigCapa(capaId || state.dungeons?.capaActiva || state.yo?.zona);
  const check = puedeReclamarCofreDungeon(cfg.id);
  if (!check.ok) return { ok: false, ...check };

  const yo = state.yo;
  const inst = obtenerInstanciaCapa(cfg.id);
  inst.cofreReclamadoEn = Date.now();

  const oroGanado = Number(cfg.cofre?.oro) || 0;
  const xpGanada = Number(cfg.cofre?.xp) || 0;
  const items = Array.isArray(cfg.cofre?.items) ? [...cfg.cofre.items] : [];

  yo.oro = (Number(yo.oro) || 0) + oroGanado;
  if (!Array.isArray(yo.mochila)) yo.mochila = [];
  yo.mochila.push(...items);
  const resXp = ganarXpYSubirNiveles(xpGanada);

  if (typeof window !== "undefined") {
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Cofre", `Abriste <strong>${cfg.cofre.nombre}</strong>: +${oroGanado} oro, +${xpGanada} XP${items.length ? " y " + items.join(", ") : ""}.`);
    }
    if (typeof window.actualizarHUD === "function") {
      try { window.actualizarHUD(); } catch (_) {}
    }
    if (typeof window.guardarPartida === "function") {
      try { window.guardarPartida(); } catch (_) {}
    }
  }
  return { ok: true, oro: oroGanado, xp: xpGanada, items, niveles: resXp };
}

export function resetearInstanciaDungeon(capaId) {
  const cfg = obtenerConfigCapa(capaId);
  const d = asegurarEstadoDungeons();
  d.instancias[cfg.id] = {
    bossDerrotado: false,
    cofreReclamadoEn: 0,
    visitas: d.instancias[cfg.id]?.visitas || 0
  };
  return d.instancias[cfg.id];
}

registrarCapasDungeonEnZonas();

if (typeof window !== "undefined") {
  registrarCapasDungeonEnZonas();
  window.CAPAS_DUNGEON = CAPAS_DUNGEON;
  window.registrarCapasDungeonEnZonas = registrarCapasDungeonEnZonas;
  window.esCapaDungeon = esCapaDungeon;
  window.esEntradaDungeon = esEntradaDungeon;
  window.entrarDungeon = entrarDungeon;
  window.bajarSiguienteCapaDungeon = bajarSiguienteCapaDungeon;
  window.salirDungeon = salirDungeon;
  window.sincizarEstadoDungeonAlCargar = sincronizarEstadoDungeonAlCargar;
  window.sincronizarEstadoDungeonAlCargar = sincronizarEstadoDungeonAlCargar;
  window.marcarBossDungeonDerrotado = marcarBossDungeonDerrotado;
  window.puedeReclamarCofreDungeon = puedeReclamarCofreDungeon;
  window.reclamarCofreDungeon = reclamarCofreDungeon;
  window.resetearInstanciaDungeon = resetearInstanciaDungeon;
}