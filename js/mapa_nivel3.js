(function () {
  if (window.__mapaNivel3Installed) return;
  window.__mapaNivel3Installed = true;

  const UMBRAL_ZONAS_MAPA = 5;
  const META_ZONAS_NV2 = 10;
  const ZOOM_NIVELES = [0.65, 0.8, 1, 1.25, 1.55, 1.9];
  const ZOOM_STORAGE_KEY = "elSalto:mapaNivel3Zoom";

  const POSICIONES_MACRO = {
    dunas: { x: 1, y: 0, region: "dunas" },
    villa: { x: 1, y: 1, region: "villa" },
    bosque: { x: 2, y: 1, region: "bosque" },
    bosque_este: { x: 3, y: 1, region: "bosque" },
    claro_del_este: { x: 3, y: 1, region: "bosque" },
    bosque_espeso: { x: 3, y: 2, region: "bosque" }
  };

  let _zoomIndex = 2;
  try {
    const saved = Number(localStorage.getItem(ZOOM_STORAGE_KEY));
    if (Number.isFinite(saved)) {
      const idx = ZOOM_NIVELES.findIndex((z) => Math.abs(z - saved) < 0.01);
      if (idx >= 0) _zoomIndex = idx;
    }
  } catch (_e) {}

  function getZoomActual() { return ZOOM_NIVELES[_zoomIndex] ?? 1; }
  function setZoomIndex(nextIdx) {
    const clamped = Math.max(0, Math.min(ZOOM_NIVELES.length - 1, nextIdx));
    if (clamped === _zoomIndex) return;
    _zoomIndex = clamped;
    try { localStorage.setItem(ZOOM_STORAGE_KEY, String(getZoomActual())); } catch (_e) {}
    actualizarControlesZoom();
    pintarMapaNivel3();
  }
  function zoomMas() { setZoomIndex(_zoomIndex + 1); }
  function zoomMenos() { setZoomIndex(_zoomIndex - 1); }
  function zoomReset() { setZoomIndex(2); }
  function actualizarControlesZoom() {
    const zoom = getZoomActual();
    const label = document.getElementById("mapaNivel3ZoomPct");
    if (label) label.textContent = `${Math.round(zoom * 100)}%`;
    const btnMenos = document.getElementById("btnMapaZoomMenos");
    const btnMas = document.getElementById("btnMapaZoomMas");
    if (btnMenos) btnMenos.disabled = _zoomIndex <= 0;
    if (btnMas) btnMas.disabled = _zoomIndex >= ZOOM_NIVELES.length - 1;
  }
  function escaparHtml(val) {
    return String(val ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function getState() { return window.state || window.__GAME_STATE__ || null; }
  function getYo() { const st = getState(); return st && st.yo ? st.yo : null; }
  function getZonasData() {
    const st = getState();
    return (window.ZONAS && typeof window.ZONAS === "object") ? window.ZONAS : ((st && st.ZONAS && typeof st.ZONAS === "object") ? st.ZONAS : {});
  }
  function inferirRegion(id, zObj) {
    if (zObj && (zObj.region || zObj.padre || zObj.bioma)) return String(zObj.region || zObj.padre || zObj.bioma).trim().toLowerCase();
    if (POSICIONES_MACRO[id] && POSICIONES_MACRO[id].region) return POSICIONES_MACRO[id].region;
    if (id.startsWith("bosque")) return "bosque";
    if (id.startsWith("duna") || id.startsWith("ruina")) return "dunas";
    if (id.startsWith("villa")) return "villa";
    return id || "zona";
  }
  function inferirBiomaMaestria(id, zObj) {
    const raw = String((zObj && (zObj.bioma || zObj.region || zObj.padre)) || (POSICIONES_MACRO[id] && POSICIONES_MACRO[id].region) || id || "").trim().toLowerCase();
    if (raw.includes("bosque")) return "bosques";
    if (raw.includes("desierto") || raw.includes("duna") || raw.includes("ruina")) return "desiertos";
    if (raw.includes("villa") || raw.includes("ciudad") || raw.includes("pueblo")) return "villas";
    return "";
  }
  function construirMacroZonas(exploradasSet) {
    const zonasData = getZonasData();
    const ids = new Set([...Object.keys(zonasData), ...Object.keys(POSICIONES_MACRO), ...Array.from(exploradasSet || [])]);
    let extraIdx = 0;
    return Array.from(ids).filter(Boolean).map((id) => {
      const zObj = zonasData[id] || {};
      const pos = POSICIONES_MACRO[id] || { x: extraIdx % 3, y: 3 + Math.floor(extraIdx / 3) };
      if (!POSICIONES_MACRO[id]) extraIdx += 1;
      const region = inferirRegion(id, zObj);
      const nombreRegion = (zonasData[region] && zonasData[region].nombre) ? zonasData[region].nombre : (region === "bosque" ? "Bosque Susurrante" : (region === "dunas" ? "Dunas" : region));
      const nombresDefecto = { villa: "Villa Robledal", dunas: "Dunas del Espejismo", bosque: "Bosque Susurrante", claro_del_este: "Claro del Este", bosque_espeso: "Bosque Espeso" };
      return { id, nombre: zObj.nombre || nombresDefecto[id] || id, region, nombreRegion, x: pos.x, y: pos.y };
    }).sort((a, b) => (a.y - b.y) || (a.x - b.x) || a.id.localeCompare(b.id));
  }
  function getZonasExploradas(yo) {
    if (!yo) return [];
    if (!Array.isArray(yo.zonasExploradas)) yo.zonasExploradas = [];
    const set = new Set(yo.zonasExploradas.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean));
    set.add("villa");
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
    return !!(m && (m.desbloqueadas?.explorador || (Number(m.contadores?.explorador) || 0) > 0));
  }
  function pintarMapaNivel3() {}
  window.MapaNivel3 = { zoomMas, zoomMenos, zoomReset, getZoom: getZoomActual };
})();
