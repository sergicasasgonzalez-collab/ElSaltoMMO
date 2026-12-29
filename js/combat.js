import {
  CATALOGO_OBJETOS,
  EQUIPO_DROPS_POOL,
  RELIQUIAS,
  ZONAS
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

export function tipoCasilla(zId, x, y) {
  const ed = state.EDICIONES_MAPA && state.EDICIONES_MAPA[zId + ":" + x + "," + y];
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
  const z = ZONAS[zId];
  if (!z) return "grass";
  if (z.cantina && z.cantina[0] === x && z.cantina[1] === y) return "cantina";
  if (z.mercado && z.mercado[0] === x && z.mercado[1] === y) return "cantina";
  if (z.portal && z.portal[0] === x && z.portal[1] === y) return "portal";
  if (z.portalNorte && z.portalNorte[0] === x && z.portalNorte[1] === y) return "portal";
  if (z.portalEste && z.portalEste[0] === x && z.portalEste[1] === y) return "portal";
  if (z.portalSur && z.portalSur[0] === x && z.portalSur[1] === y) return "portal";
  if (zId === "villa" && x === 11 && y >= 1 && y <= 10) return "path";
  if (zId === "dunas" && x === 11 && y >= 10 && y <= 18) return "path";
  if (y === 10 && x >= 1 && x <= 18) return "path";
  if (zId === "bosque" && ((x * 5 + y * 3) % 8 === 0)) return "tree";
  if (zId === "dunas") return "sand";
  return "grass";
}

export function puertaDeCasa(zId, x, y) {
  const ed = state.EDICIONES_MAPA && state.EDICIONES_MAPA[zId + ":" + x + "," + y];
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
  const coordKey = zId + ":" + Number(x) + "," + Number(y);
  const ed = state.EDICIONES_MAPA && state.EDICIONES_MAPA[coordKey];
  const punt = state.IMAGENES_PUNTUALES && state.IMAGENES_PUNTUALES[coordKey];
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
  if (tipoDestino === "river") {
    const puedeCruzarRio = Boolean(
      state.esMasterActivo ||
      (state.yo && (state.yo.puedeCruzarRio || state.yo.caminarSobreAgua))
    );
    if (!puedeCruzarRio) {
      return {
        ok: false,
        motivo: "El río es profundo y caudaloso: necesitas un puente o un vado para cruzar."
      };
    }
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
  const z = ZONAS[zId];
  if (y === 0 || (z && z.portalNorte && z.portalNorte[0] === x && z.portalNorte[1] === y && y <= 1)) return { dx: 0, dy: -1, borde: "norte" };
  if (y === 19 || (z && z.portalSur && z.portalSur[0] === x && z.portalSur[1] === y)) return { dx: 0, dy: 1, borde: "sur" };
  if (x === 19 || (z && z.portal && z.portal[0] === x && z.portal[1] === y && x >= 18)) return { dx: 1, dy: 0, borde: "este" };
  if (x === 0 || (z && z.portal && z.portal[0] === x && z.portal[1] === y && x <= 1)) return { dx: -1, dy: 0, borde: "oeste" };
  return null;
}

export function rumboEntradaDesdePortal(zId, x, y, destinoZona) {
  if (zId === "bosque_espeso" && y <= 1) return 2;
  if (y === 0) return 2;
  if (x === 19) return 3;
  if (y === 19) return 0;
  if (x === 0) return 1;
  return 0;
}

export function obtenerDestinoPortalActual(zId, x, y) {
  const z = ZONAS[zId] || ZONAS.villa;
  if (zId === "villa") {
    if (z.portalNorte && x === z.portalNorte[0] && y === z.portalNorte[1]) {
      const pDunas = ZONAS.dunas.portal;
      return {
        destinoZona: "dunas",
        destX: pDunas[0],
        destY: pDunas[1],
        etiqueta: "Portal Norte hacia Dunas del Espejismo",
        mensajeLlegada: "Atraviesas el portal y apareces en el portal Sur de Dunas del Espejismo (" + pDunas[0] + ", " + pDunas[1] + ")."
      };
    }
    const pBosque = ZONAS.bosque.portal;
    return {
      destinoZona: "bosque",
      destX: pBosque[0],
      destY: pBosque[1],
      etiqueta: "Portal Este hacia el Bosque Susurrante",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Oeste del Bosque Susurrante (" + pBosque[0] + ", " + pBosque[1] + ")."
    };
  }
  if (zId === "bosque") {
    if (z.portalEste && x === z.portalEste[0] && y === z.portalEste[1]) {
      const destEste = ZONAS.bosque_este || {};
      const pEste = Array.isArray(destEste.spawn) ? destEste.spawn : [0, 10];
      return {
        destinoZona: "bosque_este",
        destX: pEste[0],
        destY: pEste[1],
        etiqueta: "Sendero Este hacia Claro del Este",
        mensajeLlegada: "Cruzas el lindero oriental del bosque y entras en Claro del Este (" + pEste[0] + ", " + pEste[1] + ")."
      };
    }
    const pVillaEste = ZONAS.villa.portal;
    return {
      destinoZona: "villa",
      destX: pVillaEste[0],
      destY: pVillaEste[1],
      etiqueta: "Portal de regreso hacia Villa Robledal",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Este de Villa Robledal (" + pVillaEste[0] + ", " + pVillaEste[1] + ")."
    };
  }
  if (zId === "bosque_este") {
    if (z.portalSur && x === z.portalSur[0] && y === z.portalSur[1] && ZONAS.bosque_espeso) {
      const destEspeso = ZONAS.bosque_espeso;
      const pEspeso = Array.isArray(destEspeso.spawn) ? destEspeso.spawn : [10, 1];
      return {
        destinoZona: "bosque_espeso",
        destX: pEspeso[0],
        destY: pEspeso[1],
        etiqueta: "Senda Sur hacia Bosque espeso",
        mensajeLlegada: "Bajas por la senda sur y entras en el Bosque espeso (" + pEspeso[0] + ", " + pEspeso[1] + ")."
      };
    }
    const pBosque = (ZONAS.bosque && ZONAS.bosque.portalEste) || [19, 10];
    return {
      destinoZona: "bosque",
      destX: pBosque[0],
      destY: pBosque[1],
      etiqueta: "Sendero Oeste hacia Bosque Susurrante",
      mensajeLlegada: "Cruzas de vuelta hacia el Bosque Susurrante (" + pBosque[0] + ", " + pBosque[1] + ")."
    };
  }
  if (zId === "bosque_espeso") {
    const pEsteSur = (ZONAS.bosque_este && ZONAS.bosque_este.portalSur) || [10, 19];
    const destX = pEsteSur[0];
    const destY = Math.max(0, pEsteSur[1] - 1);
    return {
      destinoZona: "bosque_este",
      destX,
      destY,
      etiqueta: "Senda Norte hacia Claro del Este",
      mensajeLlegada: "Subes de vuelta hacia Claro del Este (" + destX + ", " + destY + ")."
    };
  }
  if (zId === "dunas") {
    const pVillaNorte = ZONAS.villa.portalNorte;
    return {
      destinoZona: "villa",
      destX: pVillaNorte[0],
      destY: pVillaNorte[1],
      etiqueta: "Portal Sur de regreso hacia Villa Robledal",
      mensajeLlegada: "Atraviesas el portal y apareces en el portal Norte de Villa Robledal (" + pVillaNorte[0] + ", " + pVillaNorte[1] + ")."
    };
  }
  return {
    destinoZona: "villa",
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
  if (!ZONAS[dest.destinoZona]) return false;

  const ejecutarCruce = () => {
    yo.zona = dest.destinoZona;
    yo.x = dest.destX;
    yo.y = dest.destY;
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

export function cambiarZona(zId) {
  if (!ZONAS[zId]) return;
  state.enInteriorCasa = false;
  state.yo.zona = zId;
  state.yo.x = ZONAS[zId].spawn[0];
  state.yo.y = ZONAS[zId].spawn[1];
  if (typeof window.mostrarNivel === "function") window.mostrarNivel(2);
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  try { registrarExploracionZonaMaestria(zId, 5); } catch (_) {}
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Viaje", "Cruzas hacia " + ZONAS[zId].nombre + " (" + ZONAS[zId].continente + ").");
  }
  guardarPartida();
}
