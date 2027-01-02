import {
  CATALOGO_OBJETOS,
  EQUIPO_DROPS_POOL,
  RELIQUIAS,
  ZONAS,
  normalizarIdPieza
} from "./data.js";
import {
  calcularBonosEquipo,
  calcularPmMaximos,
  calcularVidaMaxima,
  calcularXpEnemigo,
  ganarXpYSubirNiveles,
  marcarEnemigoDescubierto,
  nombreSlotLegible,
  normalizarFichaJugador,
  obtenerEnemigosZona,
  state,
  xpNecesariaParaNivel
} from "./state.js";
import { guardarPartida } from "./db.js";
import { resolverDropsCriatura } from "./admin_criaturas.js";
import {
  abrirTablonMisiones,
  esTablonDeGremioEnInterior,
  esTablonMurallaPoblado,
  registrarEventoMision
} from "./quests.js";
import {
  obtenerBonusCombateMaestria,
  registrarExploracionZonaMaestria,
  registrarVictoriaMaestria
} from "./maestrias.js";

function esZonaSubsuelo(zId) {
  const id = String(normalizarIdPieza(zId) || "").trim().toLowerCase();
  return id === "subsuelo" || id.startsWith("subsuelo_");
}

function obtenerZonaSegura(zId) {
  const pId = normalizarIdPieza(zId);
  if (ZONAS[pId]) return ZONAS[pId];
  if (typeof window !== "undefined" && window.ZONAS && window.ZONAS[pId]) {
    return window.ZONAS[pId];
  }
  return null;
}

function tipoCasillaSubsuelo(pId, x, y) {
  if (x === 0 || x === 19 || y === 0 || y === 19) {
    if (x === 10 && y === 19) return "portal";
    return "wall";
  }
  if (pId === "subsuelo_1" && x === 10 && y === 1) return "portal";
  if (x === 10 && y >= 1 && y <= 18) return "path";
  if (y === 10 && x >= 4 && x <= 15) return "path";
  if ((x === 5 || x === 15) && y >= 4 && y <= 15) return "path";
  if ((x === 3 || x === 16) && (y === 6 || y === 13)) return "stone_iron";
  if ((x === 7 || x === 12) && (y === 7 || y === 12)) return "stone_coal";
  if ((x === 8 || x === 11) && (y === 3 || y === 16)) return "stone";
  if (pId === "subsuelo_2" && ((x + y) % 5 === 0)) return "stone";
  return "stone";
}

function obtenerEdicionCasilla(zId, x, y) {
  if (!state.EDICIONES_MAPA) return null;
  const pId = normalizarIdPieza(zId);
  return state.EDICIONES_MAPA[pId + ":" + x + "," + y] || state.EDICIONES_MAPA[zId + ":" + x + "," + y] || null;
}

function obtenerPuntualCasilla(zId, x, y) {
  if (!state.IMAGENES_PUNTUALES) return null;
  const pId = normalizarIdPieza(zId);
  return state.IMAGENES_PUNTUALES[pId + ":" + x + "," + y] || state.IMAGENES_PUNTUALES[zId + ":" + x + "," + y] || null;
}

export function tipoCasilla(zId, x, y) {
  const pId = normalizarIdPieza(zId);
  const ed = obtenerEdicionCasilla(zId, x, y);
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
  }
  if (esZonaSubsuelo(pId)) {
    return tipoCasillaSubsuelo(pId, x, y);
  }
  const z = obtenerZonaSegura(pId);
  if (!z) return "grass";
  const zonaBase = z.zonaBase || pId;
  if (z.cantina && z.cantina[0] === x && z.cantina[1] === y) return "cantina";
  if (z.mercado && z.mercado[0] === x && z.mercado[1] === y) return "cantina";
  if (z.portal && z.portal[0] === x && z.portal[1] === y) return "portal";
  if (z.portalNorte && z.portalNorte[0] === x && z.portalNorte[1] === y) return "portal";
  if (z.portalEste && z.portalEste[0] === x && z.portalEste[1] === y) return "portal";
  if (z.portalSur && z.portalSur[0] === x && z.portalSur[1] === y) return "portal";
  if (pId === "villa" && x === 11 && y >= 1 && y <= 10) return "path";
  if (pId === "dunas" && x === 11 && y >= 10 && y <= 18) return "path";
  if (y === 10 && x >= 1 && x <= 18) return "path";
  if (zonaBase === "bosque" && ((x * 5 + y * 3) % 8 === 0)) return "tree";
  if (zonaBase === "dunas") return "sand";
  return "grass";
}

export function puertaDeCasa(zId, x, y) {
  const ed = obtenerEdicionCasilla(zId, x, y);
  if (ed && ed.puerta) return ed.puerta;
  return "sur";
}

export function vectorPuerta(dir) {
  if (dir === "norte") return [0, -1];
  if (dir === "sur") return [0, 1];
  if (dir === "este") return [1, 0];
  if (dir === "oeste") return [-1, 0];
  return [0, 1];
}

export function esCasaEntrable(zId, x, y) {
  const ed = obtenerEdicionCasilla(zId, Number(x), Number(y));
  const punt = obtenerPuntualCasilla(zId, Number(x), Number(y));
  if (ed && ed.entrable === false) return false;
  if (ed && (ed.entrable === true || ed.abierta === true)) return true;
  const interiorSrc =
    (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior)) ||
    (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior)) ||
    "";
  return Boolean(interiorSrc);
}

export function puedeMoverDeA(zId, ox, oy, dx, dy) {
  if (dx < 0 || dx > 19 || dy < 0 || dy > 19) {
    return { ok: false, motivo: "Límite del mapa." };
  }
  if (ox === dx && oy === dy) return { ok: true };

  const tipoOrigen = tipoCasilla(zId, ox, oy);
  const tipoDestino = tipoCasilla(zId, dx, dy);

  if (tipoOrigen === "cantina") {
    const puertaOri = puertaDeCasa(zId, ox, oy);
    const vOri = vectorPuerta(puertaOri);
    const salidaX = ox + vOri[0];
    const salidaY = oy + vOri[1];
    if (dx !== salidaX || dy !== salidaY) {
      return {
        ok: false,
        motivo: "No puedes atravesar las paredes de la casa. Su puerta da al " + puertaOri.toUpperCase() + "."
      };
    }
  }

  if (tipoDestino === "wall") {
    return { ok: false, motivo: "El muro bloquea el paso: es infranqueable." };
  }
  if (tipoDestino === "stone" || tipoDestino === "stone_coal" || tipoDestino === "stone_iron") {
    const etiqueta = tipoDestino === "stone_coal"
      ? "Una roca con veta de carbón"
      : (tipoDestino === "stone_iron" ? "Una roca con veta de hierro" : "Una piedra grande");
    return { ok: false, motivo: etiqueta + " bloquea el paso: rodea este obstáculo natural." };
  }

  if (tipoDestino === "cantina") {
    const puertaDest = puertaDeCasa(zId, dx, dy);
    const vDest = vectorPuerta(puertaDest);
    const entradaX = dx + vDest[0];
    const entradaY = dy + vDest[1];
    if (ox !== entradaX || oy !== entradaY) {
      return {
        ok: false,
        motivo: "Casa cerrada por ese lado. Solo puedes entrar por su puerta (cara " + puertaDest.toUpperCase() + ")."
      };
    }
    if (!esCasaEntrable(zId, dx, dy)) {
      return {
        ok: false,
        motivo: "Puerta cerrada, no puedes pasar.",
        puertaCerrada: true
      };
    }
  }

  return { ok: true };
}

export function direccionSalidaPortal(zId, x, y) {
  const z = obtenerZonaSegura(zId);
  if (y === 0 || (z && z.portalNorte && z.portalNorte[0] === x && z.portalNorte[1] === y && y <= 1)) return { dx: 0, dy: -1, borde: "norte" };
  if (y === 19 || (z && z.portalSur && z.portalSur[0] === x && z.portalSur[1] === y)) return { dx: 0, dy: 1, borde: "sur" };
  if (x === 19 || (z && z.portal && z.portal[0] === x && z.portal[1] === y && x >= 18)) return { dx: 1, dy: 0, borde: "este" };
  if (x === 0 || (z && z.portal && z.portal[0] === x && z.portal[1] === y && x <= 1)) return { dx: -1, dy: 0, borde: "oeste" };
  return null;
}

export function rumboEntradaDesdePortal(zId, x, y, destinoZona) {
  const pId = normalizarIdPieza(zId);
  if (pId === "bosque_espeso" && y <= 1) return 2;
  if (y === 0) return 2;
  if (x === 19) return 3;
  if (y === 19) return 0;
  if (x === 0) return 1;
  return 0;
}

export function obtenerDestinoPortalActual(zId, x, y) {
  const pId = normalizarIdPieza(zId);
  const z = obtenerZonaSegura(pId) || ZONAS.villa;

  if (pId === "subsuelo_2") {
    return {
      destinoZona: "subsuelo_1",
      destX: 10,
      destY: 18,
      etiqueta: "Escalera hacia Subsuelo Nv. 1",
      mensajeLlegada: "Subes de vuelta a Subsuelo Nv. 1 · Galerías Húmedas (10, 18)."
    };
  }
  if (pId === "subsuelo_1") {
    if (x === 10 && y === 1 && typeof window !== "undefined" && window.CAPAS_DUNGEON?.subsuelo_2) {
      return {
        destinoZona: "subsuelo_2",
        destX: 10,
        destY: 18,
        etiqueta: "Escalera hacia Subsuelo Nv. 2",
        mensajeLlegada: "Desciendes a Subsuelo Nv. 2 · Fosa Profunda (10, 18)."
      };
    }
    return {
      destinoZona: normalizarIdPieza("bosque_espeso"),
      destX: 10,
      destY: 10,
      etiqueta: "Salida hacia Bosque espeso",
      mensajeLlegada: "Sales de la cueva y regresas a la entrada en Bosque espeso (10, 10)."
    };
  }

  if (pId === "villa") {
    if (z.portalNorte && x === z.portalNorte[0] && y === z.portalNorte[1]) {
      const pDunas = ZONAS.dunas.portal;
      return {
        destinoZona: normalizarIdPieza("dunas"),
        destX: pDunas[0],
        destY: pDunas[1],
        etiqueta: "Portal Norte hacia Dunas del Espejismo",
        mensajeLlegada: "Atraviesas el portal y apareces en el portal Sur de Dunas del Espejismo (" + pDunas[0] + ", " + pDunas[1] + ")."
      };
    }
    if ((z.portalSur && x === z.portalSur[0] && y === z.portalSur[1]) || y === 19) {
      const destSur = ZONAS.robledal_sur;
      if (destSur) {
        const destX = Math.max(0, Math.min(19, Number(x) || 0));
        const destY = 0;
        return {
          destinoZona: normalizarIdPieza("robledal_sur"),
          destX,
          destY,
          etiqueta: "Lindero Sur hacia Robledal Sur",
          mensajeLlegada: "Cruzas el lindero sur y entras en Robledal Sur (" + destX + ", " + destY + ")."
        };
      }
    }
    const pBosque = ZONAS.bosque.portal;
    return {
      destinoZona: normalizarIdPieza("bosque"),
      destX: pBosque[0],
      destY: pBosque[1],
      etiqueta: "Portal Este hacia el Bosque Susurrante",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Oeste del Bosque Susurrante (" + pBosque[0] + ", " + pBosque[1] + ")."
    };
  }
  if (pId === "robledal_sur") {
    const destX = Math.max(0, Math.min(19, Number(x) || 0));
    const destY = 19;
    return {
      destinoZona: normalizarIdPieza("villa"),
      destX,
      destY,
      etiqueta: "Lindero Norte hacia Villa Robledal",
      mensajeLlegada: "Subes de vuelta hacia Villa Robledal (" + destX + ", " + destY + ")."
    };
  }
  if (pId === "bosque") {
    if (z.portalEste && x === z.portalEste[0] && y === z.portalEste[1]) {
      const destEste = ZONAS.claro_del_este || {};
      const pEste = Array.isArray(destEste.spawn) ? destEste.spawn : [0, 10];
      return {
        destinoZona: normalizarIdPieza("claro_del_este"),
        destX: pEste[0],
        destY: pEste[1],
        etiqueta: "Sendero Este hacia Claro del Este",
        mensajeLlegada: "Cruzas el lindero oriental del bosque y entras en Claro del Este (" + pEste[0] + ", " + pEste[1] + ")."
      };
    }
    const pVillaEste = ZONAS.villa.portal;
    return {
      destinoZona: normalizarIdPieza("villa"),
      destX: pVillaEste[0],
      destY: pVillaEste[1],
      etiqueta: "Portal de regreso hacia Villa Robledal",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Este de Villa Robledal (" + pVillaEste[0] + ", " + pVillaEste[1] + ")."
    };
  }
  if (pId === "claro_del_este") {
    if (z.portalSur && x === z.portalSur[0] && y === z.portalSur[1] && ZONAS.bosque_espeso) {
      const destEspeso = ZONAS.bosque_espeso;
      const pEspeso = Array.isArray(destEspeso.spawn) ? destEspeso.spawn : [10, 1];
      return {
        destinoZona: normalizarIdPieza("bosque_espeso"),
        destX: pEspeso[0],
        destY: pEspeso[1],
        etiqueta: "Senda Sur hacia Bosque espeso",
        mensajeLlegada: "Bajas por la senda sur y entras en el Bosque espeso (" + pEspeso[0] + ", " + pEspeso[1] + ")."
      };
    }
    const pBosque = (ZONAS.bosque && ZONAS.bosque.portalEste) || [19, 10];
    return {
      destinoZona: normalizarIdPieza("bosque"),
      destX: pBosque[0],
      destY: pBosque[1],
      etiqueta: "Sendero Oeste hacia Bosque Susurrante",
      mensajeLlegada: "Cruzas de vuelta hacia el Bosque Susurrante (" + pBosque[0] + ", " + pBosque[1] + ")."
    };
  }
  if (pId === "bosque_espeso") {
    const pEsteSur = (ZONAS.claro_del_este && ZONAS.claro_del_este.portalSur) || [10, 19];
    const destX = pEsteSur[0];
    const destY = Math.max(0, pEsteSur[1] - 1);
    return {
      destinoZona: normalizarIdPieza("claro_del_este"),
      destX,
      destY,
      etiqueta: "Senda Norte hacia Claro del Este",
      mensajeLlegada: "Subes de vuelta hacia Claro del Este (" + destX + ", " + destY + ")."
    };
  }
  if (pId === "dunas") {
    const pVillaNorte = ZONAS.villa.portalNorte;
    return {
      destinoZona: normalizarIdPieza("villa"),
      destX: pVillaNorte[0],
      destY: pVillaNorte[1],
      etiqueta: "Portal Sur de regreso hacia Villa Robledal",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Norte de Villa Robledal (" + pVillaNorte[0] + ", " + pVillaNorte[1] + ")."
    };
  }
  return {
    destinoZona: normalizarIdPieza("villa"),
    destX: z.spawn[0],
    destY: z.spawn[1],
    etiqueta: "Portal hacia Villa Robledal",
    mensajeLlegada: "Atraviesas el portal hacia Villa Robledal."
  };
}

export function atravesarPortalActual(conTransicionSuave) {
  const yo = state.yo;
  const t = tipoCasilla(yo.zona, yo.x, yo.y);
  if (t !== "portal") return false;
  const dest = obtenerDestinoPortalActual(yo.zona, yo.x, yo.y);
  if (!obtenerZonaSegura(dest.destinoZona) && !esZonaSubsuelo(dest.destinoZona)) return false;

  const ejecutarCruce = () => {
    yo.zona = normalizarIdPieza(dest.destinoZona);
    yo.x = dest.destX;
    yo.y = dest.destY;
    if (esZonaSubsuelo(yo.zona) && typeof window !== "undefined") {
      if (state.dungeons && typeof state.dungeons === "object") {
        state.dungeons.capaActiva = yo.zona;
      }
      if (typeof window.sincronizarEstadoDungeonAlCargar === "function") {
        try { window.sincronizarEstadoDungeonAlCargar(); } catch (_) {}
      }
    }
    const nuevoRumbo = rumboEntradaDesdePortal(yo.zona, yo.x, yo.y, dest.destinoZona);
    if (typeof window.establecerRumboCamara3D === "function") {
      window.establecerRumboCamara3D(nuevoRumbo);
    }
    if (typeof window.mostrarNivel === "function") window.mostrarNivel(2);
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    try { registrarExploracionZonaMaestria(yo.zona, 5); } catch (_) {}
    if (typeof window.logMensaje === "function") window.logMensaje("Viaje", dest.mensajeLlegada);
    guardarPartida();
  };

  if (!conTransicionSuave) {
    ejecutarCruce();
    return true;
  }

  const fadeEl = document.getElementById("vista3dFadeNiebla");
  const gridEl = document.getElementById("grid20");
  state.transicionPortalEnCurso = true;
  if (fadeEl) fadeEl.style.opacity = "1";
  if (gridEl) {
    gridEl.style.transition = "opacity 0.3s ease";
    gridEl.style.opacity = "0.25";
  }

  setTimeout(() => {
    ejecutarCruce();
    requestAnimationFrame(() => {
      if (fadeEl) fadeEl.style.opacity = "0";
      if (gridEl) gridEl.style.opacity = "1";
      setTimeout(() => {
        state.transicionPortalEnCurso = false;
      }, 300);
    });
  }, 300);

  return true;
}

export function resolverCasilla(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const pId = normalizarIdPieza(zId);
  const coordKey = `${pId}:${nx},${ny}`;
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  const t = tipoCasilla(zId, nx, ny);
  const puerta = puertaDeCasa(zId, nx, ny);
  const titulo =
    (ed && ed.titulo && ed.titulo.trim()) ||
    (punt && punt.titulo && punt.titulo.trim()) ||
    (esCasillaMercado(zId, nx, ny) ? "Mercado de Villarobledal" : "");
  const fachadaSrc = (ed && ed.src) || (punt && punt.src) || "";
  const interiorSrc =
    (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior)) ||
    (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior)) ||
    "";
  const esMercado = esCasillaMercado(zId, nx, ny);
  const esCueva = esCasillaCueva(zId, nx, ny);
  const entrable = esCasaEntrable(zId, nx, ny) || esCueva;
  const esInteriorizable = (t === "cantina" && entrable) || Boolean(interiorSrc) || esMercado || esCueva;
  return {
    zona: zId,
    x: nx,
    y: ny,
    coordKey,
    tipo: t,
    puerta,
    titulo: titulo || (esCueva ? "Entrada de Cueva" : ""),
    fachadaSrc,
    interiorSrc,
    entrable,
    esMercado,
    esCueva,
    esInteriorizable
  };
}

export function esCasillaInterior(zId, x, y, tipoConcreto) {
  const t = tipoConcreto || tipoCasilla(zId, x, y);
  const ed = obtenerEdicionCasilla(zId, x, y);
  const punt = obtenerPuntualCasilla(zId, x, y);
  const interiorSrc =
    (ed && (ed.interiorSrc || ed.imagenInterior || ed.interior)) ||
    (punt && (punt.interiorSrc || punt.imagenInterior || punt.interior)) ||
    "";
  if (t === "cantina") return esCasaEntrable(zId, x, y) || Boolean(interiorSrc);
  if (ed && (interiorSrc || ed.esInterior || ed.tipo === "interior" || ed.tipo === "posada" || ed.tipo === "taberna" || ed.tipo === "tienda" || ed.tipo === "mercado")) {
    return true;
  }
  if (punt && punt.interiorSrc) return true;
  if (esCasillaCueva(zId, x, y)) return true;
  return false;
}

export function esCasillaForja(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  if (ed && (ed.tipo === "forja" || ed.tipo === "herreria")) return true;
  const tit = ((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  return tit.includes("forja") || tit.includes("herrería") || tit.includes("herreria");
}

export function esCasillaCantinaExacta(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const z = obtenerZonaSegura(zId);
  if (z && Array.isArray(z.cantina) && Number(z.cantina[0]) === nx && Number(z.cantina[1]) === ny) {
    return true;
  }
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  if (ed && (ed.tipo === "cantina" || ed.tipo === "posada" || ed.tipo === "taberna")) return true;
  const tit = ((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  return tit.includes("cantina") || tit.includes("posada") || tit.includes("elfito");
}

export function esCasillaTablonExacta(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  if (esCasillaCantinaExacta(zId, nx, ny) || esCasillaMercado(zId, nx, ny)) {
    return false;
  }
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  const tit = ((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  if (tit.includes("tablon") || tit.includes("tablón") || tit.includes("gremio") || tit.includes("misiones")) {
    return true;
  }
  return (
    esTablonDeGremioEnInterior(zId, nx, ny, Boolean(state.enInteriorCasa)) ||
    esTablonMurallaPoblado(zId, nx, ny)
  );
}

export function esCasillaCueva(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const pId = normalizarIdPieza(zId);
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  const tipoEd = String((ed && (ed.tipo || ed.terreno || ed.brocha)) || "").trim().toLowerCase();
  if (tipoEd === "entrada_cueva" || tipoEd === "cueva" || tipoEd === "boca_cueva") return true;
  if (pId === "bosque_espeso" && nx === 10 && ny === 10) return true;
  if (typeof window !== "undefined" && typeof window.esEntradaDungeon === "function") {
    try {
      if (window.esEntradaDungeon(zId, nx, ny, tipoEd)) return true;
    } catch (_) {}
  }
  const tit = String((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  return tit.includes("entrada de cueva") || tit.includes("boca de cueva");
}

export function esCasillaMercado(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const z = obtenerZonaSegura(zId);
  if (z && Array.isArray(z.mercado) && Number(z.mercado[0]) === nx && Number(z.mercado[1]) === ny) return true;
  const ed = obtenerEdicionCasilla(zId, nx, ny);
  const punt = obtenerPuntualCasilla(zId, nx, ny);
  if (ed && (ed.tipo === "mercado" || ed.tipo === "tienda")) return true;
  const tit = ((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  return tit.includes("mercado");
}

export function obtenerNombreMercadoActual() {
  const ed = obtenerEdicionCasilla(state.yo.zona, Number(state.yo.x), Number(state.yo.y));
  const punt = obtenerPuntualCasilla(state.yo.zona, Number(state.yo.x), Number(state.yo.y));
  const tit = (ed && ed.titulo && ed.titulo.trim()) || (punt && punt.titulo && punt.titulo.trim()) || "";
  return tit || "Mercado de Villarobledal";
}

export function abrirMercadoModal() {
  const modal = document.getElementById("mercadoModal");
  if (!modal) return;
  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  const titEl = document.getElementById("mercadoModalTitulo") || document.getElementById("mercadoTitulo");
  const msgM = document.getElementById("msgMercadoModal");
  if (titEl) titEl.textContent = obtenerNombreMercadoActual();
  if (msgM) msgM.textContent = "Estás dentro del mercado. El elfo tendero te atiende en el mostrador.";
  if (typeof window.pintarTienda === "function") window.pintarTienda();
  modal.style.zIndex = "9999";
  modal.classList.remove("hidden");
}

export function cerrarMercadoModal() {
  const modal = document.getElementById("mercadoModal");
  if (modal) modal.classList.add("hidden");
}

export function obtenerEscudoPosada() {
  return Math.max(0, Number(state.yo && state.yo.escudoPosada) || 0);
}

function normalizarMomentoDia(raw) {
  const v = String(raw || "siempre").trim().toLowerCase();
  if (v === "dia" || v === "día" || v === "day") return "dia";
  if (v === "noche" || v === "night") return "noche";
  return "siempre";
}

function obtenerFaseActualSegura() {
  if (typeof window !== "undefined") {
    if (typeof window.obtenerFaseDiaActual === "function") {
      const f = window.obtenerFaseDiaActual();
      if (f === "dia" || f === "noche") return f;
    }
    if (typeof window.__obtenerEstadoReloj === "function") {
      try {
        const st = window.__obtenerEstadoReloj();
        if (st && (st.fase === "dia" || st.fase === "noche")) return st.fase;
      } catch (_) {}
    }
  }
  return "dia";
}

export function elegirEnemigoParaZona(zId) {
  const rawPool = obtenerEnemigosZona(zId);
  const basePool = Array.isArray(rawPool) && rawPool.length > 0
    ? rawPool
    : [{
        id: "criatura_errante",
        nombre: "Criatura errante",
        elemento: zId === "dunas" ? "fuego" : "viento",
        momentoDia: "siempre",
        hpBase: 40,
        ataqueBase: 8,
        xpBase: 30,
        oroBase: 6,
        svgArte: "👾"
      }];
  const faseActual = obtenerFaseActualSegura();
  let pool = basePool;
  if (typeof window !== "undefined" && typeof window.filtrarEnemigosPorFaseActual === "function") {
    pool = window.filtrarEnemigosPorFaseActual(basePool, faseActual);
  } else {
    const compatibles = basePool.filter((en) => {
      const m = normalizarMomentoDia(en && (en.momentoDia || en.horario));
      return m === "siempre" || m === faseActual;
    });
    if (compatibles.length > 0) {
      pool = compatibles;
    } else {
      const siemprePool = basePool.filter((en) => normalizarMomentoDia(en && (en.momentoDia || en.horario)) === "siempre");
      pool = siemprePool.length > 0 ? siemprePool : basePool;
    }
  }
  const plantilla = pool[Math.floor(Math.random() * pool.length)];
  const nv = Math.max(1, state.yo.nivel || 1);
  const escala = 1 + ((nv - 1) * 0.08);
  const maxHp = Math.max(15, Math.round(plantilla.hpBase * escala));
  return {
    id: plantilla.id,
    nombre: plantilla.nombre,
    elemento: plantilla.elemento || (zId === "dunas" ? "fuego" : "viento"),
    momentoDia: normalizarMomentoDia(plantilla.momentoDia || plantilla.horario),
    hp: maxHp,
    maxHp: maxHp,
    ataque: Math.max(5, Math.round(plantilla.ataqueBase * (1 + ((nv - 1) * 0.06)))),
    agilidad: Math.max(1, Math.round(Number(plantilla.agiBase ?? plantilla.agilidadBase ?? plantilla.agilidad ?? plantilla.agi ?? 10) || 10)),
    agiBase: Math.max(1, Math.round(Number(plantilla.agiBase ?? plantilla.agilidadBase ?? plantilla.agilidad ?? plantilla.agi ?? 10) || 10)),
    xpBase: plantilla.xpBase,
    oroBase: plantilla.oroBase,
    probBase: plantilla.probBase || 0.55,
    dropGarantizadoOProb: plantilla.dropGarantizadoOProb || "",
    drops: Array.isArray(plantilla.drops) ? plantilla.drops : [],
    dropsPosibles: Array.isArray(plantilla.dropsPosibles) ? plantilla.dropsPosibles : [],
    svgArte: plantilla.svgArte || "👾",
    imgCombate: plantilla.imgCombate || plantilla.imgFrameA || plantilla.imagenCombate || "",
    imgHuir: plantilla.imgHuir || plantilla.imgFrameB || plantilla.imagenHuir || "",
    imgVencido: plantilla.imgVencido || plantilla.imgDerrotado || "",
    imgDerrotado: plantilla.imgDerrotado || plantilla.imgVencido || ""
  };
}

export function probabilidadEncuentroCasilla(zId, t) {
  const z = obtenerZonaSegura(zId);
  if (!z && !esZonaSubsuelo(zId)) return 0;
  if (z && z.segura) return 0;
  let base = esZonaSubsuelo(zId) ? 0.24 : 0.20;
  if (t === "tree" || t === "sand") base += 0.05;
  else if (t === "path") base -= 0.06;
  else if (t === "portal") base -= 0.08;
  else if (t === "river") base = 0.08;
  const conc = (state.yo.atributos && state.yo.atributos.concentracion) ? state.yo.atributos.concentracion : 1;
  const modAlerta = Math.min(0.06, (conc - 1) * 0.001);
  return Math.max(0.10, Math.min(0.35, base + modAlerta));
}

export function escribirLogCombate(texto) {
  if (!state.estadoCombate) return;
  state.estadoCombate.log.unshift(texto);
  const logEl = document.getElementById("combatLog");
  if (logEl) {
    logEl.innerHTML = state.estadoCombate.log.map((l) => "<div class='log-entry'>" + l + "</div>").join("");
  }
}

export function toggleSubpanelCombate(nombrePanel) {
  const el = document.getElementById("combatSubpanelItems");
  if (!el) return;
  if (nombrePanel === "items") {
    el.classList.toggle("hidden");
    if (typeof window.pintarItemsCombate === "function") window.pintarItemsCombate();
  } else {
    el.classList.add("hidden");
  }
}

let _combatAnimTimer = null;
let _combatAnimFrameIdx = 0;
let _resolviendoTurnoCombate = false;

function detenerAnimacionCombate() {
  if (_combatAnimTimer) {
    clearInterval(_combatAnimTimer);
    _combatAnimTimer = null;
  }
  _combatAnimFrameIdx = 0;
}

function obtenerFramesCombateCriatura(en) {
  if (!en || typeof en !== "object") return [];
  const f1 = String(en.imgCombate || en.imgFrameA || en.imagenCombate || "").trim();
  const f2 = String(en.imgHuir || en.imgFrameB || en.imagenHuir || "").trim();
  const frames = [];
  if (f1) frames.push({ src: f1, etiqueta: "Frame A" });
  if (f2 && f2 !== f1) frames.push({ src: f2, etiqueta: "Frame B" });
  return frames;
}

function evaluarAmenazaCombate(en) {
  const yo = state.yo || {};
  const nv = Math.max(1, Number(yo.nivel) || 1);
  const maxHp = Math.max(1, calcularVidaMaxima());
  const hpRatio = Math.max(0, Number(yo.hp || 0) / maxHp);
  const bonos = calcularBonosEquipo();
  const fue = Number(yo.atributos?.fuerza || 1);
  const podJugador = nv * 10 + fue * 2 + (bonos.reduccionDano || 0) * 3;
  const podEnemigo = (Number(en?.maxHp || en?.hpBase || 40) * 0.45) + (Number(en?.ataque || en?.ataqueBase || 8) * 3.5);
  const ratio = podEnemigo / Math.max(1, podJugador);

  if (hpRatio <= 0.35 || ratio >= 1.35) {
    return {
      nivel: "huir",
      badge: "Peligro alto · Mejor huir",
      consejo: "Te supera con claridad o tienes poca vida: prioriza Huir o curarte.",
      color: "#f87171",
      bg: "rgba(127, 29, 29, 0.35)",
      border: "#ef4444"
    };
  }
  if (ratio >= 1.05) {
    return {
      nivel: "cautela",
      badge: "Combate reñido · Precaución",
      consejo: "Enemigo parejo o algo duro: vigila tu HP y ten Huir a mano.",
      color: "#fbbf24",
      bg: "rgba(120, 53, 15, 0.35)",
      border: "#f59e0b"
    };
  }
  return {
    nivel: "combatir",
    badge: "Ventaja · Combate viable",
    consejo: "Puedes plantar cara con seguridad.",
    color: "#34d399",
    bg: "rgba(6, 78, 59, 0.35)",
    border: "#10b981"
  };
}

function aplicarFrameCombateEnDom(en) {
  const wrap = document.getElementById("enemyAnimBox");
  const img = document.getElementById("enemyAnimImg");
  const fb = document.getElementById("enemyAnimFallback");
  const lbl = document.getElementById("enemyAnimFrameLabel");
  if (!wrap || !img || !fb) return;

  const frames = obtenerFramesCombateCriatura(en);
  if (!frames.length) {
    img.classList.add("hidden");
    fb.classList.remove("hidden");
    fb.textContent = en?.svgArte || "👾";
    if (lbl) lbl.textContent = "Sin 2 imágenes · Vista clásica";
    return;
  }

  const frame = frames[_combatAnimFrameIdx % frames.length];
  fb.classList.add("hidden");
  img.classList.remove("hidden");
  img.onerror = () => {
    img.classList.add("hidden");
    fb.classList.remove("hidden");
    fb.textContent = en?.svgArte || "👾";
  };
  img.src = frame.src;
  img.alt = (en?.nombre || "Criatura") + " - " + frame.etiqueta;
  if (lbl) {
    lbl.textContent = frames.length > 1
      ? (frame.etiqueta + " (" + ((_combatAnimFrameIdx % frames.length) + 1) + "/2 · 1s)")
      : frame.etiqueta;
  }
}

function dispararPulsoAtaqueCombate() {
  if (!state.estadoCombate) return;
  const en = state.estadoCombate.enemigo;
  const frames = obtenerFramesCombateCriatura(en);
  if (frames.length >= 2) {
    _combatAnimFrameIdx = (_combatAnimFrameIdx + 1) % frames.length;
    aplicarFrameCombateEnDom(en);
    aplicarRetratoJugadorEnDom();
  }
  const img = document.getElementById("enemyAnimImg");
  if (img && !img.classList.contains("hidden")) {
    img.style.transition = "transform 160ms ease";
    img.style.transform = "scale(1.06)";
    setTimeout(() => {
      if (img) img.style.transform = "scale(1)";
    }, 180);
  }
  const pImg = document.getElementById("playerCombatImg");
  if (pImg && !pImg.classList.contains("hidden")) {
    pImg.style.transition = "transform 160ms ease";
    pImg.style.transform = "translateX(6px) scale(1.03)";
    setTimeout(() => {
      if (pImg) pImg.style.transform = "translateX(0) scale(1)";
    }, 180);
  }
}

function iniciarAnimacionCombate(en) {
  detenerAnimacionCombate();
  _combatAnimFrameIdx = 0;
  aplicarFrameCombateEnDom(en);
  const frames = obtenerFramesCombateCriatura(en);
  if (frames.length < 2) return;
  _combatAnimTimer = setInterval(() => {
    if (!state.estadoCombate) {
      detenerAnimacionCombate();
      return;
    }
    _combatAnimFrameIdx = (_combatAnimFrameIdx + 1) % frames.length;
    aplicarFrameCombateEnDom(state.estadoCombate.enemigo);
  }, 1000);
}

function obtenerCandidatosRetratoJugador() {
  const yo = state.yo || {};
  const raw = [
    yo.imgCombate,
    yo.retratoCombate,
    yo.avatarCombate,
    yo.imagen,
    yo.avatar,
    "img/personajes/personaje001.jpg",
    "./img/personajes/personaje001.jpg",
    "img/personajes/personaje001.png",
    "img/personajes/personaje001.webp",
    "img/personajes/Personaje001.jpg"
  ];
  const vistos = new Set();
  const lista = [];
  for (const c of raw) {
    if (typeof c === "string") {
      const limpio = c.trim();
      if (limpio && !vistos.has(limpio)) {
        vistos.add(limpio);
        lista.push(limpio);
      }
    }
  }
  return lista;
}

let _retratoJugadorCargadoSrc = "";

function aplicarRetratoJugadorEnDom() {
  const img = document.getElementById("playerCombatImg");
  const fb = document.getElementById("playerCombatFallback");
  if (!img) return;
  const candidatos = obtenerCandidatosRetratoJugador();
  if (!candidatos.length) return;

  if (_retratoJugadorCargadoSrc && img.complete && img.naturalWidth > 0 && candidatos.includes(_retratoJugadorCargadoSrc)) {
    img.classList.remove("hidden");
    if (fb) fb.classList.add("hidden");
    return;
  }

  let idx = 0;

  const intentar = () => {
    if (idx >= candidatos.length) {
      img.classList.add("hidden");
      if (fb) {
        fb.classList.remove("hidden");
        fb.title = "No cargó: img/personajes/personaje001.jpg";
      }
      return;
    }
    const srcImg = candidatos[idx++];
    img.onerror = intentar;
    img.onload = () => {
      _retratoJugadorCargadoSrc = srcImg;
      img.classList.remove("hidden");
      if (fb) fb.classList.add("hidden");
    };
    img.src = srcImg;
    img.alt = (state.yo && state.yo.nombre) ? ("Retrato de " + state.yo.nombre) : "Retrato del personaje";
  };

  intentar();
}

function enlazarBotonesCombate(modal) {
  if (!modal || modal.dataset.listenersBound === "1") return;
  modal.dataset.listenersBound = "1";
  const acciones = modal.querySelectorAll(".combat-actions button");
  if (acciones[0]) acciones[0].addEventListener("click", () => combateAtacarNormal());
  if (acciones[1]) acciones[1].addEventListener("click", () => combateGolpePesado());
  if (acciones[2]) acciones[2].addEventListener("click", () => combateUsarMagia());
  if (acciones[3]) acciones[3].addEventListener("click", () => toggleSubpanelCombate("items"));
  if (acciones[4]) acciones[4].addEventListener("click", () => combateIntentarHuir());
}

function asegurarEstructuraCombateModal(modal) {
  if (!modal) return;
  if (!modal.querySelector("#combatTitulo") || !modal.querySelector("#combatLog")) {
    modal.dataset.listenersBound = "0";
    modal.innerHTML =
      '<div class="combat-window">' +
        '<div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid #2c3e5e;padding-bottom:8px;">' +
          '<div>' +
            '<h3 id="combatTitulo" class="accent" style="margin:0;">Combate</h3>' +
            '<div id="combatProbInfo" class="muted" style="font-size:12px;"></div>' +
          '</div>' +
          '<button type="button" class="mini-btn" onclick="combateIntentarHuir()">Huir</button>' +
        '</div>' +
        '<div class="combat-arena">' +
          '<div class="combatant-card enemy">' +
            '<div id="enemyAnimBox" style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px;padding:8px;border-radius:10px;border:1px solid #33486b;background:#090d16;">' +
              '<div style="width:100%;height:clamp(260px,36vh,360px);border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#0f172a;">' +
                '<img id="enemyAnimImg" alt="Criatura" class="hidden" style="width:100%;height:100%;object-fit:contain;display:block;" />' +
                '<span id="enemyAnimFallback" style="font-size:72px;line-height:1;">👾</span>' +
              '</div>' +
              '<div style="width:100%;">' +
                '<div class="row" style="justify-content:space-between;gap:6px;">' +
                  '<span id="enemyThreatBadge" class="pill" style="font-size:11px;font-weight:700;">Evaluando...</span>' +
                  '<span id="enemyAnimFrameLabel" class="muted" style="font-size:10px;"></span>' +
                '</div>' +
                '<div id="enemyThreatTip" class="muted" style="font-size:11px;margin-top:4px;"></div>' +
              '</div>' +
            '</div>' +
            '<div class="row" style="justify-content:space-between;">' +
              '<strong id="enemyNombre">Enemigo</strong>' +
              '<span id="enemyElemBadge" class="pill">Elem</span>' +
            '</div>' +
            '<div id="enemyStatsTxt" class="muted" style="font-size:12px;margin-top:4px;"></div>' +
            '<div class="hp-bar-bg"><div id="enemyHpBar" class="hp-bar-fill" style="width:100%;"></div></div>' +
          '</div>' +
          '<div class="combatant-card">' +
            '<div id="playerCombatBox" style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px;padding:8px;border-radius:10px;border:1px solid #33486b;background:#090d16;">' +
              '<div style="width:100%;height:clamp(260px,36vh,360px);border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#0f172a;">' +
                '<img id="playerCombatImg" alt="Personaje" class="hidden" style="width:100%;height:100%;object-fit:contain;display:block;" />' +
                '<span id="playerCombatFallback" style="font-size:72px;line-height:1;">🛡️</span>' +
              '</div>' +
            '</div>' +
            '<div class="row" style="justify-content:space-between;">' +
              '<strong id="playerCombatNombre">Jugador</strong>' +
              '<span id="playerCombatNv" class="pill">Nv. 1</span>' +
            '</div>' +
            '<div id="playerCombatStatsTxt" class="muted" style="font-size:12px;margin-top:4px;"></div>' +
            '<div class="hp-bar-bg"><div id="playerHpBar" class="hp-bar-fill" style="width:100%;"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="combat-actions">' +
          '<button type="button" class="main" onclick="combateAtacarNormal()">Atacar</button>' +
          '<button type="button" onclick="combateGolpePesado()">Golpe pesado</button>' +
          '<button type="button" onclick="combateUsarMagia()">Hechizo (6 PM)</button>' +
          '<button type="button" onclick="toggleSubpanelCombate(\'items\')">Objetos</button>' +
          '<button id="btnCombateHuir" type="button" onclick="combateIntentarHuir()">Huir</button>' +
        '</div>' +
        '<div id="combatSubpanelItems" class="combat-subpanel hidden"><div id="combatItemsList"></div></div>' +
        '<div id="combatLog" class="combat-log"></div>' +
      '</div>';
  }
  enlazarBotonesCombate(modal);
}

function asegurarEstructuraResumenCombate(modal) {
  if (!modal) return;
  if (modal.querySelector("#summaryTitulo") && modal.querySelector("#summaryDropsTxt")) return;
  modal.innerHTML =
    '<div class="summary-window">' +
      '<div style="display:flex;flex-direction:column;gap:10px;border-bottom:1px solid #2c3e5e;padding-bottom:10px;margin-bottom:10px;">' +
        '<div class="summary-enemy-stage" style="width:100%;height:260px;min-height:260px;padding:8px;margin:0;">' +
          '<img id="summaryEnemyImg" alt="Enemigo vencido" class="hidden" style="object-fit:contain;opacity:0.95;" />' +
          '<span id="summaryEnemyFallback" style="font-size:56px;line-height:1;">👾</span>' +
        '</div>' +
        '<div style="min-width:0;">' +
          '<h3 id="summaryTitulo" class="accent" style="margin:0 0 4px;">Victoria</h3>' +
          '<div id="summarySubtitulo" class="muted" style="font-size:12px;"></div>' +
        '</div>' +
      '</div>' +
      '<div class="subbox" style="margin:0 0 10px;">' +
        '<div><strong id="summaryXpTxt"></strong> · <span id="summaryNivelTxt"></span></div>' +
        '<div style="margin-top:4px;"><strong id="summaryOroTxt"></strong> · <span id="summaryOroTotalTxt"></span></div>' +
      '</div>' +
      '<div id="summaryDropsTxt" class="subbox" style="margin:0 0 12px;font-size:13px;"></div>' +
      '<div class="row" style="justify-content:flex-end;">' +
        '<button type="button" class="main" onclick="cerrarResumenCombate()">Continuar</button>' +
      '</div>' +
    '</div>';
}

function obtenerAgilidadEfectivaJugador() {
  const base = Math.max(1, Number(state.yo?.atributos?.agilidad) || 1);
  let bonusEq = 0;
  try {
    const bonos = calcularBonosEquipo();
    bonusEq = Number(bonos?.atributos?.agilidad) || 0;
  } catch (_) {}
  return Math.max(1, base + bonusEq);
}

export function abrirVentanaCombate(zId, t, probPct) {
  normalizarFichaJugador();
  _resolviendoTurnoCombate = false;
  const enemigo = elegirEnemigoParaZona(zId);
  const pmMax = calcularPmMaximos();
  state.estadoCombate = {
    zId,
    casillaTipo: t,
    probPct,
    enemigo,
    pm: pmMax,
    maxPm: pmMax,
    turno: 1,
    log: []
  };
  const modal = document.getElementById("combatModal");
  if (modal) {
    if (modal.parentElement !== document.body) document.body.appendChild(modal);
    asegurarEstructuraCombateModal(modal);
    modal.style.zIndex = "10030";
    modal.classList.remove("hidden");
  }
  const sub = document.getElementById("combatSubpanelItems");
  if (sub) sub.classList.add("hidden");
  const yoAgi = obtenerAgilidadEfectivaJugador();
  const enAgi = Math.max(1, Number(enemigo.agilidad ?? enemigo.agiBase) || 10);
  const enemigoPrimero = enAgi >= yoAgi;
  const zObj = obtenerZonaSegura(zId);

  escribirLogCombate(
    "<strong>¡Apareció un " + enemigo.nombre + "!</strong> (Elem: " + enemigo.elemento +
    ", PV: " + enemigo.maxHp + ", AGI: " + enAgi + " vs tu AGI: " + yoAgi + ")."
  );
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Alerta", "¡Un <strong>" + enemigo.nombre + "</strong> surge en " + (zObj ? zObj.nombre : zId) + " (" + probPct + "% prob.)!");
  }
  pintarVentanaCombate();
  iniciarAnimacionCombate(enemigo);

  if (enemigoPrimero) {
    escribirLogCombate("<strong>¡" + enemigo.nombre + " toma la iniciativa</strong> (AGI " + enAgi + " ≥ " + yoAgi + ") y golpea primero!");
    turnoEnemigoCombate();
  } else {
    escribirLogCombate("<strong>Llevas la iniciativa</strong> (AGI " + yoAgi + " > " + enAgi + "). Elige cómo actuar.");
  }
}

export function cerrarVentanaCombate() {
  detenerAnimacionCombate();
  _resolviendoTurnoCombate = false;
  state.estadoCombate = null;
  const modal = document.getElementById("combatModal");
  if (modal) modal.classList.add("hidden");
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
}

export function pintarVentanaCombate() {
  if (!state.estadoCombate) return;
  const yo = state.yo;
  const en = state.estadoCombate.enemigo;
  const maxHp = calcularVidaMaxima();
  const tit = document.getElementById("combatTitulo");
  const prob = document.getElementById("combatProbInfo");
  const enNom = document.getElementById("enemyNombre");
  const enElem = document.getElementById("enemyElemBadge");
  const enStats = document.getElementById("enemyStatsTxt");
  const enBar = document.getElementById("enemyHpBar");
  const pNom = document.getElementById("playerCombatNombre");
  const pNv = document.getElementById("playerCombatNv");
  const pStats = document.getElementById("playerCombatStatsTxt");
  const pBar = document.getElementById("playerHpBar");

  if (tit) tit.textContent = "Combate · " + en.nombre;
  if (prob) prob.textContent = "Prob. casilla: " + state.estadoCombate.probPct + "% · Turno " + state.estadoCombate.turno;
  if (enNom) enNom.textContent = en.nombre;
  if (enElem) enElem.textContent = "Elem: " + en.elemento;
  if (enStats) enStats.textContent = "PV: " + Math.max(0, en.hp) + "/" + en.maxHp + " · ATK: " + en.ataque + " · AGI: " + (en.agilidad ?? en.agiBase ?? 10);
  if (enBar) enBar.style.width = Math.max(0, Math.min(100, Math.round((en.hp / en.maxHp) * 100))) + "%";

  if (pNom) pNom.textContent = yo.nombre;
  if (pNv) pNv.textContent = "Nv. " + yo.nivel;
  const escudoCombate = obtenerEscudoPosada();
  if (pStats) pStats.textContent = "HP: " + Math.max(0, yo.hp) + "/" + maxHp + (escudoCombate > 0 ? " (+" + escudoCombate + " esc.)" : "") + " · PM: " + state.estadoCombate.pm + "/" + state.estadoCombate.maxPm;
  if (pBar) pBar.style.width = Math.max(0, Math.min(100, Math.round((yo.hp / maxHp) * 100))) + "%";

  const amenaza = evaluarAmenazaCombate(en);
  const badgeEl = document.getElementById("enemyThreatBadge");
  const tipEl = document.getElementById("enemyThreatTip");
  const boxEl = document.getElementById("enemyAnimBox");
  const btnHuir = document.getElementById("btnCombateHuir");
  if (badgeEl) {
    badgeEl.textContent = amenaza.badge;
    badgeEl.style.color = amenaza.color;
    badgeEl.style.borderColor = amenaza.border;
    badgeEl.style.background = amenaza.bg;
  }
  if (tipEl) tipEl.textContent = amenaza.consejo;
  if (boxEl) boxEl.style.borderColor = amenaza.border;
  if (btnHuir) {
    const yoAgiUi = obtenerAgilidadEfectivaJugador();
    const enAgiUi = Math.max(1, Number(en.agilidad ?? en.agiBase) || 10);
    const huidaBloqueadaPorAgi = enAgiUi > yoAgiUi;
    btnHuir.disabled = huidaBloqueadaPorAgi;
    btnHuir.textContent = huidaBloqueadaPorAgi
      ? "Enemigo más ágil, huida no posible"
      : "Huir";
    btnHuir.title = huidaBloqueadaPorAgi
      ? ("No puedes huir: " + en.nombre + " tiene más AGI (" + enAgiUi + " > " + yoAgiUi + ")")
      : "Intentar huir del combate";
    btnHuir.style.opacity = huidaBloqueadaPorAgi ? "0.5" : "";
    btnHuir.style.borderColor = (huidaBloqueadaPorAgi || amenaza.nivel === "huir") ? "#ef4444" : "";
    btnHuir.style.boxShadow = (huidaBloqueadaPorAgi || amenaza.nivel === "huir") ? "0 0 0 1px #ef4444" : "";
  }
  aplicarFrameCombateEnDom(en);
  aplicarRetratoJugadorEnDom();
  if (typeof window.pintarItemsCombate === "function") window.pintarItemsCombate();
}

export function abrirResumenCombate(datos) {
  const modal = document.getElementById("combatSummaryModal");
  if (!modal) return;
  if (modal.parentElement !== document.body) document.body.appendChild(modal);
  asegurarEstructuraResumenCombate(modal);
  const yo = state.yo;

  const imgEl = document.getElementById("summaryEnemyImg");
  const fbEl = document.getElementById("summaryEnemyFallback");
  let srcVencido = String(datos.imgVencido || datos.imgDerrotado || "").trim();
  if (!srcVencido && (datos.enemigoId || datos.enemigoNombre)) {
    const idBuscado = String(datos.enemigoId || "");
    const nomBuscado = String(datos.enemigoNombre || "").toLowerCase();
    const customMatch = Array.isArray(state.CRIATURAS_CUSTOM)
      ? state.CRIATURAS_CUSTOM.find((c) => c && ((idBuscado && String(c.id) === idBuscado) || (nomBuscado && String(c.nombre || "").toLowerCase() === nomBuscado)))
      : null;
    const zonaEntries = Object.values(state.ENEMIGOS_POR_ZONA || {}).flat().filter(Boolean);
    const zonaMatch = zonaEntries.find((e) => (idBuscado && String(e.id) === idBuscado) || (nomBuscado && String(e.nombre || "").toLowerCase() === nomBuscado));
    srcVencido = String(
      customMatch?.imgVencido || customMatch?.imgDerrotado ||
      zonaMatch?.imgVencido || zonaMatch?.imgDerrotado ||
      datos.imgCombate || ""
    ).trim();
  }
  if (imgEl && fbEl) {
    if (srcVencido) {
      fbEl.classList.add("hidden");
      imgEl.classList.remove("hidden");
      imgEl.onerror = () => {
        imgEl.classList.add("hidden");
        fbEl.classList.remove("hidden");
        fbEl.textContent = datos.svgArte || "👾";
      };
      imgEl.src = srcVencido;
      imgEl.alt = (datos.enemigoNombre || "Enemigo") + " vencido";
    } else {
      imgEl.classList.add("hidden");
      fbEl.classList.remove("hidden");
      fbEl.textContent = datos.svgArte || "👾";
    }
  }

  document.getElementById("summaryTitulo").textContent = "¡Victoria frente a " + datos.enemigoNombre + "!";
  document.getElementById("summarySubtitulo").textContent =
    "Zona: " + datos.zonaNombre + " · Elemento enemigo: " + datos.elemento + (datos.critico ? " · ¡Golpe crítico de suerte!" : "");
  document.getElementById("summaryXpTxt").textContent = "+" + datos.xpGanada + " XP";
  const req = xpNecesariaParaNivel(yo.nivel);
  document.getElementById("summaryNivelTxt").textContent = datos.subioNiveles > 0
    ? ("¡Subiste +" + datos.subioNiveles + " nivel(es) -> Nivel " + yo.nivel + " (+" + datos.puntosOtorgados + " pts libres)!")
    : ("Nivel " + yo.nivel + " · Progreso: " + yo.xp + "/" + req + " XP");
  document.getElementById("summaryOroTxt").textContent = "+" + datos.oroGanado + " Oro";
  document.getElementById("summaryOroTotalTxt").textContent = "Oro total actual: " + yo.oro;

  const lineas = [];
  lineas.push(datos.dropsObjetos && datos.dropsObjetos.length > 0
    ? ("<strong>Objetos dropeados:</strong> " + datos.dropsObjetos.join(", "))
    : "<strong>Objetos dropeados:</strong> Ninguno en este encuentro.");
  lineas.push(datos.equipoConseguido && datos.equipoConseguido.length > 0
    ? ("<strong>Equipo conseguido:</strong> " + datos.equipoConseguido.join(", ") + " (añadido a tu mochila para equipar).")
    : "<strong>Equipo conseguido:</strong> Ninguna pieza de equipo cayó esta vez.");
  document.getElementById("summaryDropsTxt").innerHTML = lineas.join("<br/>");
  modal.classList.remove("hidden");
}

export function cerrarResumenCombate() {
  const modal = document.getElementById("combatSummaryModal");
  if (modal) modal.classList.add("hidden");
  if (typeof window.abrirDrawerDerecho === "function") window.abrirDrawerDerecho("mochila");
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
}

export function finalizarVictoriaCombate() {
  if (!state.estadoCombate) return;
  const yo = state.yo;
  const en = state.estadoCombate.enemigo;
  marcarEnemigoDescubierto(en.id);
  try { registrarVictoriaMaestria(en); } catch (_) {}
  const zId = state.estadoCombate.zId;
  try { registrarEventoMision("kill_enemigo", { zona: zId, enemigoId: en.id }); } catch (_) {}
  const bonosEq = calcularBonosEquipo();
  const sue = (yo.atributos && yo.atributos.suerte) ? yo.atributos.suerte : 1;
  const fue = (yo.atributos && yo.atributos.fuerza) ? yo.atributos.fuerza : 1;

  const critico = Math.random() < Math.min(0.5, ((sue - 1) * 0.003));
  const mult = critico ? 1.35 : 1;
  const oroGanado = Math.max(1, Math.floor((en.oroBase + ((sue - 1) * 0.45) + ((fue - 1) * 0.3) + bonosEq.extraOroExplora) * mult));
  const xpGanada = calcularXpEnemigo(zId) + Math.floor((en.xpBase - 30) * 0.5);
  const resLvl = ganarXpYSubirNiveles(xpGanada);
  yo.oro = (yo.oro || 0) + oroGanado;

  const dropsObjetos = [];
  let resultadoDrops = { entregados: [], omitidosPorPeso: [] };
  try {
    resultadoDrops = resolverDropsCriatura(en, { jugador: yo, suerte: sue, aplicarMochila: true }) || resultadoDrops;
  } catch (err) {
    console.warn("[ElSaltoMMO] resolverDropsCriatura falló:", err);
  }
  (resultadoDrops.entregados || []).forEach((d) => {
    const cantTxt = d.cantidad > 1 ? (" x" + d.cantidad) : "";
    dropsObjetos.push("«" + d.item + "»" + cantTxt);
  });
  (resultadoDrops.omitidosPorPeso || []).forEach((om) => {
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Mochila llena", "No cupo el drop «" + om.item + "» x" + om.cantidad + " por peso.");
    }
  });

  const equipoConseguido = [];
  const reliquiaTxt = dropsObjetos.length > 0 ? (" · Drop: " + dropsObjetos.join(", ")) : "";
  const eqTxt = equipoConseguido.length > 0 ? (" · Equipo: " + equipoConseguido.join(", ")) : "";
  const lvlTxt = resLvl.subioNiveles > 0
    ? (" · ¡Subiste " + resLvl.subioNiveles + " nivel(es) hasta Nivel " + yo.nivel + " (+" + resLvl.puntosOtorgados + " pts de atributo)!")
    : "";

  escribirLogCombate("<strong>¡Victoria!</strong> Ganaste +" + oroGanado + " oro y +" + xpGanada + " XP" + reliquiaTxt + eqTxt + lvlTxt + ".");
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Victoria", "Derrotaste a <strong>" + en.nombre + "</strong>: +" + oroGanado + " oro, +" + xpGanada + " XP" + reliquiaTxt + eqTxt + lvlTxt);
  }
  if (resLvl.subioNiveles > 0 && typeof window.mostrarAvisoSuceso === "function") {
    window.mostrarAvisoSuceso("¡Subida de nivel! Ahora eres <strong>Nivel " + yo.nivel + "</strong> y tienes <strong>" + yo.puntosStat + "</strong> puntos de atributo libres.", false);
  }

  const zObj = obtenerZonaSegura(zId);
  const datosResumen = {
    enemigoId: en.id || "",
    enemigoNombre: en.nombre,
    elemento: en.elemento,
    zonaNombre: zObj ? zObj.nombre : zId,
    critico,
    xpGanada,
    oroGanado,
    subioNiveles: resLvl.subioNiveles,
    puntosOtorgados: resLvl.puntosOtorgados,
    dropsObjetos,
    equipoConseguido,
    svgArte: en.svgArte || "👾",
    imgCombate: en.imgCombate || en.img || "",
    imgVencido: en.imgVencido || en.imgDerrotado || "",
    imgDerrotado: en.imgDerrotado || en.imgVencido || ""
  };

  cerrarVentanaCombate();
  abrirResumenCombate(datosResumen);
}

export function turnoEnemigoCombate() {
  if (!state.estadoCombate) return;
  const yo = state.yo;
  const en = state.estadoCombate.enemigo;
  if (en.hp <= 0) {
    finalizarVictoriaCombate();
    return;
  }
  const bonosEq = calcularBonosEquipo();
  const elem = en.elemento || "viento";
  const resTotal = ((yo.resistencias && yo.resistencias[elem]) ? yo.resistencias[elem] : 0) + (bonosEq.resistencias[elem] || 0);
  const agil = (yo.atributos && yo.atributos.agilidad) ? yo.atributos.agilidad : 1;
  const conc = (yo.atributos && yo.atributos.concentracion) ? yo.atributos.concentracion : 1;

  const probEsquiva = Math.min(0.45, ((agil - 1) * 0.004) + ((conc - 1) * 0.002));
  if (Math.random() < probEsquiva) {
    escribirLogCombate("¡Esquivaste el zarpazo de <strong>" + en.nombre + "</strong>!");
  } else {
    const baseDano = yo.estilo === "Explorador" ? Math.max(5, en.ataque - 2) : en.ataque;
    const reduccionAgil = Math.floor((agil - 1) * 0.25);
    const reduccionRes = Math.min(Math.floor(baseDano * 0.65), Math.floor(resTotal * 0.12));
    const dano = Math.max(2, baseDano - reduccionAgil - reduccionRes - bonosEq.reduccionDano);
    let danoRestante = dano;
    const escudoActual = obtenerEscudoPosada();
    if (escudoActual > 0) {
      const absorbido = Math.min(escudoActual, danoRestante);
      yo.escudoPosada = escudoActual - absorbido;
      danoRestante -= absorbido;
      escribirLogCombate("El <strong>escudo de la posada</strong> absorbe <strong>" + absorbido + "</strong> de daño.");
    }
    yo.hp = Math.max(0, (Number(yo.hp) || 0) - danoRestante);
    escribirLogCombate("<strong>" + en.nombre + "</strong> te golpea con " + elem + " por <strong>-" + danoRestante + " HP</strong>.");
  }

  if (yo.hp <= 0) {
    const enNombre = en.nombre;
    const zonaOrigen = state.estadoCombate ? state.estadoCombate.zId : yo.zona;
    escribirLogCombate("<strong>Has caído en combate</strong> frente a " + enNombre + ". El Elfito viene a cobrarse el rescate...");
    cerrarVentanaCombate();
    if (typeof window.abrirDialogoElfitoRespawn === "function") {
      window.abrirDialogoElfitoRespawn({
        zonaOrigen,
        enemigoNombre: enNombre
      });
    } else {
      yo.hp = calcularVidaMaxima();
      yo.zona = "villa";
      yo.x = 10;
      yo.y = 10;
      const avisoRespawn = "Caíste ante <strong>" + enNombre + "</strong>. El Elfito te devolvió a <strong>Villa Robledal (10, 10)</strong> con " + yo.hp + " HP (Nivel actual: " + yo.nivel + ").";
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Elfito", "«¡Te dije que no morías! " + enNombre + " te dejó sin fuerzas, así que vuelves a Villa Robledal, " + yo.nombre + ".»");
      }
      if (typeof window.mostrarAvisoSuceso === "function") {
        window.mostrarAvisoSuceso(avisoRespawn, true);
      }
    }
    return;
  }

  state.estadoCombate.turno += 1;
  pintarVentanaCombate();
}

function ejecutarAccionCombateSegura(fn) {
  if (!state.estadoCombate || _resolviendoTurnoCombate) return;
  _resolviendoTurnoCombate = true;
  try {
    fn();
  } finally {
    _resolviendoTurnoCombate = false;
  }
}

export function combateAtacarNormal() {
  ejecutarAccionCombateSegura(() => {
    const yo = state.yo;
    const fue = (yo.atributos && yo.atributos.fuerza) ? yo.atributos.fuerza : 1;
    const conc = (yo.atributos && yo.atributos.concentracion) ? yo.atributos.concentracion : 1;
    let bonusMaestria = { multiplicador: 1 };
    try { bonusMaestria = obtenerBonusCombateMaestria(yo, state.estadoCombate.enemigo) || bonusMaestria; } catch (_) {}
    const danoBase = Math.max(6, 10 + Math.floor((fue - 1) * 1.4) + Math.floor((conc - 1) * 0.5) + Math.floor(Math.random() * 5));
    const dano = Math.max(1, Math.round(danoBase * bonusMaestria.multiplicador));
    state.estadoCombate.enemigo.hp -= dano;
    dispararPulsoAtaqueCombate();
    escribirLogCombate("Atacas con rapidez a <strong>" + state.estadoCombate.enemigo.nombre + "</strong> e infliges <strong>" + dano + "</strong> de daño.");
    if (state.estadoCombate.enemigo.hp <= 0) finalizarVictoriaCombate();
    else turnoEnemigoCombate();
  });
}

export function combateGolpePesado() {
  ejecutarAccionCombateSegura(() => {
    const yo = state.yo;
    const fue = (yo.atributos && yo.atributos.fuerza) ? yo.atributos.fuerza : 1;
    const conc = (yo.atributos && yo.atributos.concentracion) ? yo.atributos.concentracion : 1;
    const acierta = Math.random() < Math.min(0.95, 0.72 + ((conc - 1) * 0.002));
    if (!acierta) {
      escribirLogCombate("¡Fallaste el <strong>ataque pesado</strong> contra " + state.estadoCombate.enemigo.nombre + "!");
      turnoEnemigoCombate();
      return;
    }
    let bonusMaestria = { multiplicador: 1 };
    try { bonusMaestria = obtenerBonusCombateMaestria(yo, state.estadoCombate.enemigo) || bonusMaestria; } catch (_) {}
    const danoBase = Math.max(12, Math.round((18 + ((fue - 1) * 2.2)) * (1 + Math.random() * 0.25)));
    const dano = Math.max(1, Math.round(danoBase * bonusMaestria.multiplicador));
    state.estadoCombate.enemigo.hp -= dano;
    dispararPulsoAtaqueCombate();
    escribirLogCombate("¡Descargas un <strong>ataque pesado</strong> por <strong>" + dano + "</strong> de daño!");
    if (state.estadoCombate.enemigo.hp <= 0) finalizarVictoriaCombate();
    else turnoEnemigoCombate();
  });
}

export function combateUsarMagia() {
  ejecutarAccionCombateSegura(() => {
    const costePm = 6;
    if (state.estadoCombate.pm < costePm) {
      escribirLogCombate("No tienes suficientes PM (" + state.estadoCombate.pm + "/" + costePm + "). Usa un ataque físico, ítem o huye.");
      return;
    }
    state.estadoCombate.pm -= costePm;
    const sab = (state.yo.atributos && state.yo.atributos.sabiduria) ? state.yo.atributos.sabiduria : 1;
    const conc = (state.yo.atributos && state.yo.atributos.concentracion) ? state.yo.atributos.concentracion : 1;
    let bonusMaestria = { multiplicador: 1 };
    try { bonusMaestria = obtenerBonusCombateMaestria(state.yo, state.estadoCombate.enemigo) || bonusMaestria; } catch (_) {}
    const danoMagicoBase = Math.max(14, 16 + Math.floor((sab - 1) * 2.1) + Math.floor((conc - 1) * 0.7));
    const danoMagico = Math.max(1, Math.round(danoMagicoBase * bonusMaestria.multiplicador));
    state.estadoCombate.enemigo.hp -= danoMagico;
    dispararPulsoAtaqueCombate();
    escribirLogCombate("Lanzas un <strong>hechizo arcano</strong> (-" + costePm + " PM) por <strong>" + danoMagico + "</strong> de daño mágico.");
    if (state.estadoCombate.enemigo.hp <= 0) finalizarVictoriaCombate();
    else turnoEnemigoCombate();
  });
}

export function combateEjecutarItem(idx) {
  ejecutarAccionCombateSegura(() => {
    const yo = state.yo;
    if (!Array.isArray(yo.mochila) || idx < 0 || idx >= yo.mochila.length) return;
    const obj = yo.mochila[idx];
    yo.mochila.splice(idx, 1);
    toggleSubpanelCombate(null);

    const esCurativo = /jarra|hidromiel|alfombra|pantufla|pocion|venda/i.test(obj);
    if (esCurativo) {
      const maxHp = calcularVidaMaxima();
      const sab = (yo.atributos && yo.atributos.sabiduria) ? yo.atributos.sabiduria : 1;
      const cura = 24 + Math.floor((sab - 1) * 1.5);
      yo.hp = Math.min(maxHp, yo.hp + cura);
      state.estadoCombate.pm = Math.min(state.estadoCombate.maxPm, state.estadoCombate.pm + 8);
      escribirLogCombate("Usas <strong>«" + obj + "»</strong> y recuperas <strong>+" + cura + " HP</strong> y +8 PM.");
      turnoEnemigoCombate();
    } else {
      const fue = (yo.atributos && yo.atributos.fuerza) ? yo.atributos.fuerza : 1;
      const sue = (yo.atributos && yo.atributos.suerte) ? yo.atributos.suerte : 1;
      const danoObj = Math.max(12, 15 + Math.floor((fue - 1) * 1.5) + Math.floor((sue - 1) * 1.2));
      state.estadoCombate.enemigo.hp -= danoObj;
      escribirLogCombate("¡Lanzas <strong>«" + obj + "»</strong> a " + state.estadoCombate.enemigo.nombre + " por <strong>" + danoObj + "</strong> de daño!");
      if (state.estadoCombate.enemigo.hp <= 0) finalizarVictoriaCombate();
      else turnoEnemigoCombate();
    }
  });
}

export function combateIntentarHuir() {
  ejecutarAccionCombateSegura(() => {
    const yo = state.yo;
    const casillaCombate = state.estadoCombate.casillaTipo || (yo && tipoCasilla(yo.zona, yo.x, yo.y));
    if (casillaCombate === "river") {
      escribirLogCombate("La corriente del <strong>río</strong> es terreno difícil: <strong>no puedes huir</strong> en este combate.");
      turnoEnemigoCombate();
      return;
    }
    const en = state.estadoCombate.enemigo;
    const yoAgi = obtenerAgilidadEfectivaJugador();
    const enAgi = Math.max(1, Number(en.agilidad ?? en.agiBase) || 10);
    if (enAgi > yoAgi) {
      escribirLogCombate(
        "<strong>" + en.nombre + "</strong> es más rápido que tú (AGI " + enAgi + " vs " + yoAgi + "): <strong>no puedes huir</strong>."
      );
      turnoEnemigoCombate();
      return;
    }
    const agil = yoAgi;
    const sue = (state.yo.atributos && state.yo.atributos.suerte) ? state.yo.atributos.suerte : 1;
    const factorFuerzaEnemigo = Math.max(0, (en.ataque - 12) * 0.015);
    const probHuir = Math.max(0.20, Math.min(0.88, 0.58 + ((agil - 1) * 0.005) + ((sue - 1) * 0.002) - factorFuerzaEnemigo));
    if (Math.random() < probHuir) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Huida", "Escapaste de <strong>" + en.nombre + "</strong> (" + Math.round(probHuir * 100) + "% prob.).");
      }
      cerrarVentanaCombate();
    } else {
      escribirLogCombate("¡No lograste huir de <strong>" + en.nombre + "</strong> (" + Math.round(probHuir * 100) + "% prob.)!");
      turnoEnemigoCombate();
    }
  });
}

export function comprobarEncuentroAlMoverse(zId, x, y, t) {
  const z = obtenerZonaSegura(zId);
  if (!z && !esZonaSubsuelo(zId)) return false;
  if (z && z.segura) return false;
  const prob = probabilidadEncuentroCasilla(zId, t);
  const pct = Math.round(prob * 100);
  if (Math.random() < prob) {
    abrirVentanaCombate(zId, t, pct);
    return true;
  }
  return false;
}

const CONEXIONES_CONTIGUAS = [
  { a: "villa", b: "dunas", bordeA: "norte", bordeB: "sur" },
  { a: "villa", b: "bosque", bordeA: "este", bordeB: "oeste" },
  { a: "villa", b: "robledal_sur", bordeA: "sur", bordeB: "norte" },
  { a: "bosque", b: "claro_del_este", bordeA: "este", bordeB: "oeste" },
  { a: "claro_del_este", b: "bosque_espeso", bordeA: "sur", bordeB: "norte" }
];

function resolverTransicionContigua(zId, nx, ny) {
  const pId = normalizarIdPieza(zId);
  let bordeSalida = null;
  if (ny < 0) bordeSalida = "norte";
  else if (ny > 19) bordeSalida = "sur";
  else if (nx > 19) bordeSalida = "este";
  else if (nx < 0) bordeSalida = "oeste";
  if (!bordeSalida) return null;

  for (const c of CONEXIONES_CONTIGUAS) {
    let destinoZona = null;
    let bordeDestino = null;
    if (c.a === pId && c.bordeA === bordeSalida) {
      destinoZona = c.b;
      bordeDestino = c.bordeB;
    } else if (c.b === pId && c.bordeB === bordeSalida) {
      destinoZona = c.a;
      bordeDestino = c.bordeA;
    }
    if (!destinoZona || !obtenerZonaSegura(destinoZona)) continue;

    let destX = Math.max(0, Math.min(19, nx));
    let destY = Math.max(0, Math.min(19, ny));
    let rumbo = 0;

    if (bordeDestino === "sur") {
      destY = 19;
      rumbo = 0;
    } else if (bordeDestino === "norte") {
      destY = 0;
      rumbo = 2;
    } else if (bordeDestino === "oeste") {
      destX = 0;
      rumbo = 1;
    } else if (bordeDestino === "este") {
      destX = 19;
      rumbo = 3;
    }

    const nombreDest = obtenerZonaSegura(destinoZona)?.nombre || destinoZona;
    return {
      destinoZona: normalizarIdPieza(destinoZona),
      destX,
      destY,
      rumbo,
      etiqueta: `Lindero ${bordeSalida} hacia ${nombreDest}`,
      mensajeLlegada: `Cruzas el lindero ${bordeSalida} y entras en ${nombreDest} (${destX}, ${destY}).`
    };
  }
  return null;
}

function atravesarBordeContiguo(transicion, conTransicionSuave = true) {
  if (!transicion || !obtenerZonaSegura(transicion.destinoZona)) return false;
  const yo = state.yo;

  const ejecutarCruce = () => {
    state.enInteriorCasa = false;
    yo.zona = normalizarIdPieza(transicion.destinoZona);
    yo.x = transicion.destX;
    yo.y = transicion.destY;
    if (typeof window.establecerRumboCamara3D === "function" && typeof transicion.rumbo === "number") {
      window.establecerRumboCamara3D(transicion.rumbo);
    }
    if (typeof window.mostrarNivel === "function") window.mostrarNivel(2);
    const tLlegada = tipoCasilla(yo.zona, yo.x, yo.y);
    const huboCombate = comprobarEncuentroAlMoverse(yo.zona, yo.x, yo.y, tLlegada);
    if (!huboCombate && typeof window.pintarTodo === "function") window.pintarTodo();
    try { registrarExploracionZonaMaestria(yo.zona, 5); } catch (_) {}
    if (typeof window.logMensaje === "function") window.logMensaje("Viaje", transicion.mensajeLlegada);
    guardarPartida();
  };

  if (!conTransicionSuave) {
    ejecutarCruce();
    return true;
  }

  const fadeEl = document.getElementById("vista3dFadeNiebla");
  const gridEl = document.getElementById("grid20");
  state.transicionPortalEnCurso = true;
  if (fadeEl) fadeEl.style.opacity = "1";
  if (gridEl) {
    gridEl.style.transition = "opacity 0.3s ease";
    gridEl.style.opacity = "0.25";
  }

  setTimeout(() => {
    ejecutarCruce();
    requestAnimationFrame(() => {
      if (fadeEl) fadeEl.style.opacity = "0";
      if (gridEl) gridEl.style.opacity = "1";
      setTimeout(() => {
        state.transicionPortalEnCurso = false;
      }, 300);
    });
  }, 300);

  return true;
}

export function moverA(nx, ny) {
  if (state.transicionPortalEnCurso) return;
  const yo = state.yo;
  const estabaEnInterior = Boolean(state.enInteriorCasa);
  const tipoActual = tipoCasilla(yo.zona, yo.x, yo.y);
  const stepDx = nx - yo.x;
  const stepDy = ny - yo.y;

  if (tipoActual === "portal") {
    const sal = direccionSalidaPortal(yo.zona, yo.x, yo.y);
    const intentaSalirPorBorde = (nx < 0 || nx > 19 || ny < 0 || ny > 19);
    const avanzaHaciaArco = sal && ((sal.dx !== 0 && stepDx === sal.dx) || (sal.dy !== 0 && stepDy === sal.dy));
    if (intentaSalirPorBorde || avanzaHaciaArco) {
      state.enInteriorCasa = false;
      atravesarPortalActual(true);
      return;
    }
  }

  const transContigua = resolverTransicionContigua(yo.zona, nx, ny);
  if (transContigua) {
    const checkBorde = puedeMoverDeA(yo.zona, yo.x, yo.y, yo.x, yo.y);
    if (!checkBorde.ok) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Movimiento", checkBorde.motivo);
      }
      return;
    }
    cerrarMercadoModal();
    if (typeof window.cerrarPosadaModal === "function") window.cerrarPosadaModal();
    atravesarBordeContiguo(transContigua, true);
    return;
  }

  const tx = Math.max(0, Math.min(19, nx));
  const ty = Math.max(0, Math.min(19, ny));
  const check = puedeMoverDeA(yo.zona, yo.x, yo.y, tx, ty);
  if (!check.ok) {
    const infoEl = document.getElementById("lblCasillaInfo");
    if (infoEl) infoEl.textContent = check.puertaCerrada ? check.motivo : ("Paso bloqueado: " + check.motivo);
    if (typeof window.logMensaje === "function") {
      window.logMensaje(check.puertaCerrada ? "Puerta" : "Movimiento", check.motivo);
    }
    return;
  }

  if (estabaEnInterior && (yo.x !== tx || yo.y !== ty)) {
    state.enInteriorCasa = false;
    cerrarMercadoModal();
    if (typeof window.cerrarPosadaModal === "function") window.cerrarPosadaModal();
  }

  yo.x = tx;
  yo.y = ty;
  registrarEventoMision("mover_casilla", { zona: yo.zona, x: yo.x, y: yo.y });
  const tLlegada = tipoCasilla(yo.zona, yo.x, yo.y);
  const infoLlegada = resolverCasilla(yo.zona, yo.x, yo.y);

  if (tLlegada === "portal") {
    const destInfo = obtenerDestinoPortalActual(yo.zona, yo.x, yo.y);
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Portalada", "Entras bajo el arco de " + destInfo.etiqueta + " (" + yo.x + ", " + yo.y + "). Da un paso más hacia la bruma para cruzar.");
    }
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    guardarPartida();
    return;
  }

  if (tLlegada === "cantina" && infoLlegada.entrable) {
    state.enInteriorCasa = true;
    if (typeof window.entrarInteriorCasa === "function") {
      window.entrarInteriorCasa();
    }
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    if (typeof window.mostrarNivel === "function") window.mostrarNivel(1);
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Interior", "Entras en " + (infoLlegada.titulo || "el interior") + " (" + yo.x + ", " + yo.y + ").");
    }
    if (esCasillaForja(yo.zona, yo.x, yo.y)) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Forja", "Estás dentro de la forja. Pulsa «Forjar» cuando quieras usar el yunque.");
      }
    } else if (esCasillaCantinaExacta(yo.zona, yo.x, yo.y) && !esCasillaMercado(yo.zona, yo.x, yo.y)) {
      if (typeof window.logMensaje === "function") {
        window.logMensaje("Posada", "Entras en la cantina. Pulsa «Abrir Posada» en el interior para descansar.");
      }
    } else if (esCasillaMercado(yo.zona, yo.x, yo.y) && !esCasillaCantinaExacta(yo.zona, yo.x, yo.y)) {
      abrirMercadoModal();
    }
    guardarPartida();
    return;
  }

  if (esCasillaMercado(yo.zona, yo.x, yo.y)) {
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    guardarPartida();
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Mercado", "Llegas a " + obtenerNombreMercadoActual() + " (" + yo.x + ", " + yo.y + "). Pulsa «Entrar al Mercado» para comerciar.");
    }
    return;
  }
  const huboCombate = comprobarEncuentroAlMoverse(yo.zona, yo.x, yo.y, tLlegada);
  if (!huboCombate && typeof window.pintarTodo === "function") {
    window.pintarTodo();
  }
  guardarPartida();
}

export function irCasilla(tx, ty) {
  if (state.esMasterActivo && state.pintarAlClicActivo && typeof window.aplicarBrochaCasilla === "function") {
    window.aplicarBrochaCasilla(tx, ty);
    return;
  }
  if (tx === state.yo.x && ty === state.yo.y) {
    return;
  }
  const nx = state.yo.x + (tx > state.yo.x ? 1 : tx < state.yo.x ? -1 : 0);
  const ny = state.yo.y + (ty > state.yo.y ? 1 : ty < state.yo.y ? -1 : 0);
  moverA(nx, ny);
}

export function cambiarZona(zId) {
  const pId = normalizarIdPieza(zId);
  if (typeof window !== "undefined" && esZonaSubsuelo(pId) && typeof window.registrarCapasDungeonEnZonas === "function") {
    try { window.registrarCapasDungeonEnZonas(); } catch (_) {}
  }
  const zObj = obtenerZonaSegura(pId);
  if (!zObj && !esZonaSubsuelo(pId)) return;
  state.enInteriorCasa = false;
  state.yo.zona = pId;
  if (zObj && Array.isArray(zObj.spawn)) {
    state.yo.x = zObj.spawn[0];
    state.yo.y = zObj.spawn[1];
  }
  if (typeof window.mostrarNivel === "function") window.mostrarNivel(2);
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  try { registrarExploracionZonaMaestria(pId, 5); } catch (_) {}
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Viaje", "Cruzas hacia " + (zObj ? zObj.nombre : pId) + (zObj?.continente ? " (" + zObj.continente + ")." : "."));
  }
  guardarPartida();
}

export function accionCasilla() {
  normalizarFichaJugador();
  _resolviendoTurnoCombate = false;
  const yo = state.yo;
  const pId = normalizarIdPieza(yo.zona);
  const z = obtenerZonaSegura(pId);
  const info = resolverCasilla(yo.zona, yo.x, yo.y);
  const t = info.tipo;

  if (pId === "subsuelo_1" && yo.x === 10 && yo.y === 1 && typeof window.bajarSiguienteCapaDungeon === "function") {
    window.bajarSiguienteCapaDungeon();
    return;
  }

  if (t === "portal") {
    atravesarPortalActual(true);
    return;
  }
  if (info.esCueva || esCasillaCueva(yo.zona, yo.x, yo.y)) {
    state.enInteriorCasa = true;
    if (typeof window.entrarInteriorCasa === "function") {
      window.entrarInteriorCasa();
    } else if (typeof window.InterioresManager?.entrar === "function") {
      window.InterioresManager.entrar();
    }
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Cueva", "Te asomas a la boca de la cueva: el aire es frío y oscuro. Pulsa <strong>Entrar a la cueva</strong> para bajar.");
    }
    guardarPartida();
    return;
  }
  const maxHp = calcularVidaMaxima();
  if (t === "cantina" || (z && z.segura)) {
    const bonosEq = calcularBonosEquipo();
    const bonusSab = Math.floor(((yo.atributos.sabiduria || 1) - 1) * 1.5);
    const curacion = (yo.estilo === "Parroquiano" ? 100 : 85) + bonusSab + bonosEq.extraHpDescanso;
    yo.hp = Math.min(maxHp, yo.hp + curacion);
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Descanso", yo.nombre + " descansa en " + (z ? z.nombre : pId) + " y recupera vida (" + yo.hp + "/" + maxHp + " HP).");
    }
  } else {
    const enemigoBuscado = elegirEnemigoParaZona(yo.zona);
    const pmMaxBusq = calcularPmMaximos();
    state.estadoCombate = {
      zId: yo.zona,
      casillaTipo: t,
      probPct: 100,
      enemigo: enemigoBuscado,
      pm: pmMaxBusq,
      maxPm: pmMaxBusq,
      turno: 1,
      log: []
    };
    const modalB = document.getElementById("combatModal");
    if (modalB) {
      if (modalB.parentElement !== document.body) document.body.appendChild(modalB);
      asegurarEstructuraCombateModal(modalB);
      modalB.style.zIndex = "10030";
      modalB.classList.remove("hidden");
    }
    const subB = document.getElementById("combatSubpanelItems");
    if (subB) subB.classList.add("hidden");
    escribirLogCombate("<strong>¡Exploraste la zona y encontraste a " + enemigoBuscado.nombre + "!</strong> (Elemento: " + enemigoBuscado.elemento + ", PV: " + enemigoBuscado.maxHp + ").");
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Explorar", yo.nombre + " explora (" + yo.x + "," + yo.y + ") en " + (z ? z.nombre : pId) + " y provoca un encuentro con <strong>" + enemigoBuscado.nombre + "</strong>.");
    }
    pintarVentanaCombate();
    iniciarAnimacionCombate(enemigoBuscado);
    const yoAgiB = obtenerAgilidadEfectivaJugador();
    const enAgiB = Math.max(1, Number(enemigoBuscado.agilidad ?? enemigoBuscado.agiBase) || 10);
    if (enAgiB >= yoAgiB) {
      escribirLogCombate("<strong>¡" + enemigoBuscado.nombre + " toma la iniciativa</strong> (AGI " + enAgiB + " ≥ " + yoAgiB + ") y golpea primero!");
      turnoEnemigoCombate();
    } else {
      escribirLogCombate("<strong>Llevas la iniciativa</strong> (AGI " + yoAgiB + " > " + enAgiB + "). Elige cómo actuar.");
    }
  }
  guardarPartida();
}

if (typeof window !== "undefined") {
  window.accionCasilla = accionCasilla;
}