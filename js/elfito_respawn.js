import { state, equipoPorDefecto, normalizarFichaJugador } from "./state.js";
import { guardarPartida } from "./db.js";
import { ZONAS } from "./data.js";

const MODAL_ID = "elfitoRespawnModal";

function ensureModalDom() {
  let modal = document.getElementById(MODAL_ID);
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = MODAL_ID;
  modal.className = "mercado-backdrop hidden";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.style.zIndex = "15000";

  modal.innerHTML = `
    <div class="modal-card elfito-respawn-card" style="max-width:560px; width:94vw;">
      <div class="modal-header-bar">
        <div>
          <h3 class="accent" style="margin:0;">El trato del Elfito</h3>
          <div class="muted" style="font-size:12px;">Rescate antes del respawn</div>
        </div>
        <span id="elfitoOroPill" class="pill">Oro: 0</span>
      </div>

      <div class="elfito-respawn-top">
        <div id="elfitoRetratoBox" class="elfito-portrait-box" aria-label="Retrato del Elfito">
          <img id="elfitoRetratoImg" src="img/elfito_respawn.jpg" alt="Elfito" class="hidden" style="width:112px;height:148px;object-fit:cover;object-position:center 20%;" onload="this.classList.remove('hidden'); document.getElementById('elfitoRetratoPlaceholder')?.classList.add('hidden');" onerror="this.classList.add('hidden');" />
          <div id="elfitoRetratoPlaceholder" class="elfito-portrait-placeholder">
            <strong>RETRATO ELFITO</strong>
            <span>img/elfito_respawn.jpg</span>
          </div>
        </div>
        <div style="flex:1; min-width:0;">
          <div class="quote" style="margin:0 0 8px 0;">
            «Te avisé que no morirías, pero no te saldrá gratis. Elige tu tarifa y te devuelvo sano y salvo.»
          </div>
          <div id="elfitoResumenEstado" class="muted" style="font-size:12px;"></div>
        </div>
      </div>

      <div class="elfito-opciones-lista">
        <button id="btnElfitoOp1" type="button" class="shop-item elfito-op-btn" onclick="resolverTratoElfito('barato')">
          <div style="text-align:left;">
            <strong>Pago mínimo · 1 moneda</strong>
            <div class="muted" style="font-size:12px;">Pierdes 2 niveles de experiencia y todo el equipo que llevabas equipado.</div>
          </div>
          <span class="price-tag">1 oro</span>
        </button>

        <button id="btnElfitoOp2" type="button" class="shop-item elfito-op-btn" onclick="resolverTratoElfito('medio')">
          <div style="text-align:left;">
            <strong>Tarifa media · 5 monedas</strong>
            <div class="muted" style="font-size:12px;">Mantienes todo el equipo equipado, pero pierdes 1 nivel de experiencia.</div>
          </div>
          <span class="price-tag">5 oro</span>
        </button>

        <button id="btnElfitoOp3" type="button" class="shop-item elfito-op-btn" onclick="resolverTratoElfito('caro')">
          <div style="text-align:left;">
            <strong>Seguro completo · 15 monedas</strong>
            <div class="muted" style="font-size:12px;">Mantienes todo (equipo y nivel), como hasta ahora.</div>
          </div>
          <span class="price-tag">15 oro</span>
        </button>
      </div>

      <div id="elfitoMsgError" class="muted" style="margin-top:10px; color:#fca5a5; min-height:18px;"></div>
    </div>
  `;

  document.body.appendChild(modal);
  return modal;
}

function aplicarConsecuenciasTrato(opcion, yo) {
  const nivelActual = Math.max(1, Number(yo.nivel || 1));

  if (opcion === "barato") {
    if ((yo.oro || 0) < 1) return { ok: false, motivo: "No tienes ni 1 moneda de oro." };
    yo.oro -= 1;
    yo.nivel = Math.max(1, nivelActual - 2);
    yo.xp = 0;

    const eq = yo.equipo && typeof yo.equipo === "object" ? yo.equipo : {};
    const perdidos = [];
    Object.keys(eq).forEach((slot) => {
      if (eq[slot]) {
        perdidos.push(eq[slot]);
        eq[slot] = null;
      }
    });
    yo.equipo = Object.assign(equipoPorDefecto(), eq);
    return {
      ok: true,
      resumen: "Pagaste 1 oro. Perdiste 2 niveles" + (perdidos.length ? " y el equipo equipado (" + perdidos.join(", ") + ")" : " (sin equipo equipado)") + "."
    };
  }

  if (opcion === "medio") {
    if ((yo.oro || 0) < 5) return { ok: false, motivo: "Necesitas 5 monedas de oro para esta opción." };
    yo.oro -= 5;
    yo.nivel = Math.max(1, nivelActual - 1);
    yo.xp = 0;
    return {
      ok: true,
      resumen: "Pagaste 5 oro. Conservaste tu equipo, pero perdiste 1 nivel."
    };
  }

  if (opcion === "caro") {
    if ((yo.oro || 0) < 15) return { ok: false, motivo: "Necesitas 15 monedas de oro para mantenerlo todo." };
    yo.oro -= 15;
    return {
      ok: true,
      resumen: "Pagaste 15 oro. Mantuviste todo tu nivel y equipo."
    };
  }

  return { ok: false, motivo: "Opción no válida." };
}

export function abrirDialogoElfitoRespawn(contexto = {}) {
  const yo = state.yo;
  if (!yo) return;

  state._pendienteRespawnElfito = {
    zonaOrigen: contexto.zonaOrigen || yo.zona || "villa",
    enemigoNombre: contexto.enemigoNombre || "el peligro",
    onCompletado: typeof contexto.onCompletado === "function" ? contexto.onCompletado : null
  };

  const modal = ensureModalDom();
  const oro = Math.max(0, Number(yo.oro || 0));
  const pill = document.getElementById("elfitoOroPill");
  const resumen = document.getElementById("elfitoResumenEstado");
  const errEl = document.getElementById("elfitoMsgError");

  if (pill) pill.textContent = "Oro: " + oro;
  if (resumen) {
    resumen.textContent =
      "Caíste ante " + state._pendienteRespawnElfito.enemigoNombre +
      " · Nivel actual: " + (yo.nivel || 1) + " · Oro disponible: " + oro;
  }
  if (errEl) errEl.textContent = oro < 1 ? "No tienes ni 1 oro: el Elfito te cobrará el mínimo disponible y aplicará la penalización severa." : "";

  const b1 = document.getElementById("btnElfitoOp1");
  const b2 = document.getElementById("btnElfitoOp2");
  const b3 = document.getElementById("btnElfitoOp3");
  if (b2) b2.disabled = oro < 5;
  if (b3) b3.disabled = oro < 15;
  if (b1) b1.disabled = false;

  modal.classList.remove("hidden");
}

export function resolverTratoElfito(opcion) {
  const yo = state.yo;
  if (!yo) return;
  const errEl = document.getElementById("elfitoMsgError");
  const oro = Math.max(0, Number(yo.oro || 0));

  let resultado;
  if (opcion === "barato" && oro < 1) {
    yo.nivel = Math.max(1, Number(yo.nivel || 1) - 2);
    yo.xp = 0;
    const eq = yo.equipo && typeof yo.equipo === "object" ? yo.equipo : {};
    Object.keys(eq).forEach((slot) => { eq[slot] = null; });
    yo.equipo = Object.assign(equipoPorDefecto(), eq);
    resultado = { ok: true, resumen: "No tenías oro: el Elfito te cobró deuda y perdiste 2 niveles + equipo equipado." };
  } else {
    resultado = aplicarConsecuenciasTrato(opcion, yo);
  }

  if (!resultado.ok) {
    if (errEl) errEl.textContent = resultado.motivo;
    return;
  }

  const pending = state._pendienteRespawnElfito || {};
  state._pendienteRespawnElfito = null;

  const villa = ZONAS.villa || { spawn: [10, 10], nombre: "Villa Robledal" };
  yo.zona = "villa";
  yo.x = Array.isArray(villa.spawn) ? villa.spawn[0] : 10;
  yo.y = Array.isArray(villa.spawn) ? villa.spawn[1] : 10;
  yo.escudoPosada = 0;
  normalizarFichaJugador();
  yo.hp = yo.hpMax || 100;

  const modal = document.getElementById(MODAL_ID);
  if (modal) modal.classList.add("hidden");

  if (typeof window.logMensaje === "function") {
    window.logMensaje("Elfito", "«" + resultado.resumen + " Vuelves a " + villa.nombre + ".»");
  }
  if (typeof window.mostrarAvisoSuceso === "function") {
    window.mostrarAvisoSuceso("Elfito: " + resultado.resumen, true);
  }

  guardarPartida(true);
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  if (pending.onCompletado) pending.onCompletado(opcion, resultado);
}

window.abrirDialogoElfitoRespawn = abrirDialogoElfitoRespawn;
window.resolverTratoElfito = resolverTratoElfito;
