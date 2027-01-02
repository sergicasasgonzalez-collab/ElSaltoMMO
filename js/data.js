export const DB_CONFIG_KEY = "elsaltommo_db_url_v6";
export const DB_URL_POR_DEFECTO = "https://elsaltommo-default-rtdb.europe-west1.firebasedatabase.app";
export const EDICIONES_MAPA_KEY = "elsaltommo_mapa_ediciones_v1";
export const PRESENCIA_TTL_MS = 25000;

export const NIVEL_MAX = 100;
export const PUNTOS_POR_NIVEL = 10;
export const MIN_STAT = 1;
export const MAX_STAT = 9999;

export const CLAVES_ATRIBUTOS = ["fuerza", "agilidad", "sabiduria", "concentracion", "suerte"];
export const CLAVES_RESISTENCIAS = ["fuego", "frio", "viento", "agua", "luz", "electrico"];

export const HISTORIA = [
  {
    t: "1. Regateo en el zoco del Lejano Oriente",
    d: "Estás en un mercado con aire de cuento de Aladín regateando con un tendero que jura que cada pieza es un tesoro único.",
    f: "«¡Por menos de cien monedas me arruinas, viajero! ...Bueno, va, baja un poco.»"
  },
  {
    t: "2. El lote de tres euros para el hotel",
    d: "Después de tanto regateo, te llevas una tetera de latón, una alfombra enrollada y unas pantuflas de hotel por tres euros.",
    f: "«Tres euros por tetera, alfombra y pantuflas. En el hotel esto parece un bazar.»"
  },
  {
    t: "3. El selfie de broma frotando la tetera",
    d: "Ya en el hotel, con las pantuflas puestas, te grabas un selfie haciendo el tonto y frotando la tetera para mandárselo a tus colegas.",
    f: "«A ver si sale un genio y me hace millonario... ¡PUM!»"
  },
  {
    t: "4. Un elfito que no es genio",
    d: "Aparece un elfito diminuto que te corta el rollo al instante: de genio nada, pero si el deseo no es muy complejo, cumple lo que puede.",
    f: "«A ver, que yo no soy genio. Pide algo sencillo o te arreglo lo que dé de sí.»"
  },
  {
    t: "5. El deseo a medias y el salto",
    d: "Sueltas «Quiero no morir nunca». El elfito sonríe: «Deseo a medias: no morirás nunca porque siempre reaparecerás en...» —y caes en ElSaltoMMO.",
    f: "«¡Bienvenido a ElSaltoMMO! Si caes en el bosque, ya sabes dónde vuelves.»"
  }
];

export const ZONAS_BASE = {
  villa: {
    nombre: "Villa Robledal",
    continente: "Solaria",
    region: "villa",
    segura: true,
    terrenoBase: "grass",
    accionTxt: "Beber y descansar en la Villa"
  },
  bosque: {
    nombre: "Bosque Susurrante",
    continente: "Solaria",
    region: "bosque",
    segura: false,
    terrenoBase: "grass",
    accionTxt: "Explorar el Bosque (-HP / +Oro)"
  },
  dunas: {
    nombre: "Dunas del Espejismo",
    continente: "Levante",
    region: "dunas",
    segura: false,
    terrenoBase: "sand",
    accionTxt: "Buscar ruinas en las Dunas (-HP / +Oro)"
  },
  subsuelo: {
    nombre: "Subsuelo · Mazmorras",
    continente: "Abisal",
    region: "subsuelo",
    segura: false,
    terrenoBase: "stone",
    accionTxt: "Explorar galerías subterráneas (-HP / +Botín)"
  }
};

export const PIEZAS_20X20 = {
  villa: {
    zona: "villa",
    nombre: "Villa Robledal",
    macro: { x: 1, y: 1 },
    spawn: [10, 10],
    cantina: [12, 8],
    mercado: [11, 8],
    portal: [19, 10],
    portalEste: [19, 10],
    portalNorte: [11, 0],
    portalSur: [10, 19]
  },
  robledal_sur: {
    zona: "villa",
    nombre: "Robledal Sur",
    macro: { x: 1, y: 2 },
    spawn: [10, 1],
    portalNorte: [10, 0]
  },
  bosque: {
    zona: "bosque",
    nombre: "Bosque Susurrante",
    macro: { x: 2, y: 1 },
    spawn: [1, 10],
    portal: [0, 10],
    portalOeste: [0, 10],
    portalEste: [19, 10]
  },
  claro_del_este: {
    zona: "bosque",
    nombre: "Claro del Este",
    macro: { x: 3, y: 1 },
    spawn: [0, 10],
    portal: [0, 10],
    portalOeste: [0, 10],
    portalSur: [10, 19]
  },
  bosque_espeso: {
    zona: "bosque",
    nombre: "Bosque espeso",
    macro: { x: 3, y: 2 },
    spawn: [10, 1],
    portal: [10, 0],
    portalNorte: [10, 0],
    entradaDungeon: [10, 10]
  },
  dunas: {
    zona: "dunas",
    nombre: "Dunas del Espejismo",
    macro: { x: 1, y: 0 },
    spawn: [11, 18],
    portal: [11, 19]
  },
  subsuelo_1: {
    zona: "subsuelo",
    nombre: "Subsuelo Nv. 1 · Galerías Húmedas",
    macro: { x: 2, y: 0 },
    spawn: [10, 18],
    portal: [10, 19],
    salida: [10, 19],
    escaleraBajada: [10, 1],
    heredaEnemigosDe: "subsuelo"
  },
  subsuelo_2: {
    zona: "subsuelo",
    nombre: "Subsuelo Nv. 2 · Fosa Profunda",
    macro: { x: 3, y: 0 },
    spawn: [10, 18],
    portal: [10, 1],
    salida: [10, 1],
    heredaEnemigosDe: "subsuelo"
  }
};

export function normalizarIdPieza(piezaId) {
  return String(piezaId || "").trim().toLowerCase() || "villa";
}

export function resolverPieza(piezaId) {
  const id = normalizarIdPieza(piezaId);
  const pieza = PIEZAS_20X20[id] || PIEZAS_20X20.villa;
  const zonaKey = pieza.zona || "villa";
  const base = ZONAS_BASE[zonaKey] || ZONAS_BASE.villa;
  return {
    id,
    ...base,
    ...pieza,
    zonaBase: zonaKey,
    heredaEnemigosDe: pieza.heredaEnemigosDe || (zonaKey !== id ? zonaKey : undefined)
  };
}

export const ZONAS = Object.fromEntries(
  Object.keys(PIEZAS_20X20).map((id) => [id, resolverPieza(id)])
);

export const RELIQUIAS = [
  "Tetera de 3 EUR",
  "Alfombra de 3 EUR",
  "Pantuflas de hotel",
  "Selfie borroso con el elfito",
  "Ticket de regateo ganador",
  "Jarra de hidromiel de cantina",
  "Brijula de espejo del desierto"
];

export const SLOTS_EQUIPO = [
  { id: "casco", nombre: "Casco" },
  { id: "collar", nombre: "Collar" },
  { id: "hombreras", nombre: "Hombreras" },
  { id: "pecho", nombre: "Pecho" },
  { id: "mano_derecha", nombre: "Mano derecha" },
  { id: "mano_izquierda", nombre: "Mano izquierda" },
  { id: "cinturon", nombre: "Cinturón" },
  { id: "pantalones", nombre: "Pantalones" },
  { id: "rodilleras", nombre: "Rodilleras" },
  { id: "botas", nombre: "Botas" }
];

export const CATALOGO_OBJETOS = {
  "Tetera de 3 EUR": { slot: "mano_derecha", desc: "Latón del zoco · +1 oro en tratos", precioVenta: 4 },
  "Alfombra de 3 EUR": { slot: "pantalones", desc: "Enrollada y mullida · +2 HP en descanso", precioVenta: 4 },
  "Pantuflas de hotel": { slot: "botas", desc: "Suaves de hotel · -2 daño en zonas hostiles", precioVenta: 4 },
  "Selfie borroso con el elfito": { slot: "casco", desc: "Visera de recuerdo · +1 oro al explorar", precioVenta: 6 },
  "Ticket de regateo ganador": { slot: "mano_izquierda", desc: "Cupón de mercadillo · +2 oro en comercio", precioVenta: 8 },
  "Jarra de hidromiel de cantina": { slot: "mano_izquierda", desc: "Ración de taberna · +5 HP al descansar", precioVenta: 7 },
  "Brijula de espejo del desierto": { slot: "pecho", desc: "Colgante de dunas · +2 oro al explorar", precioVenta: 12 },
  "Concha de escarabajo de fuego": { slot: "pecho", desc: "Drop ígneo · Absorber/comer da +2 Res. Fuego", resistencias: { fuego: 2 }, precioVenta: 6 },
  "Aguijón de ámbar cargado": { slot: "mano_izquierda", desc: "Drop eléctrico · Absorber/infundir da +2 Res. Eléctrica", resistencias: { electrico: 2 }, precioVenta: 10 },
  "Cinturón de cuero curtido": { slot: "pantalones", desc: "Equipo dropeado · +1 oro al explorar", precioVenta: 9 },
  "Daga mellada de guardia": { slot: "mano_derecha", desc: "Equipo dropeado · +1 oro en tratos", precioVenta: 9 },
  "Caperuza de lino": { slot: "casco", desc: "Equipo dropeado · +2 HP en descanso", precioVenta: 8 },
  "Sable curvo del bazar": { slot: "mano_derecha", desc: "Acero templado · +2 oro en tratos y +1 oro al explorar", precioVenta: 22 },
  "Cota de mallas ligera": { slot: "pecho", desc: "Protección de viajero · -2 daño en zonas hostiles y +2 Res. Viento", resistencias: { viento: 2 }, precioVenta: 30 },
  "Yelmo de bronce bruñido": { slot: "casco", desc: "Casco firme · -2 daño en zonas hostiles y +2 Res. Fuego", resistencias: { fuego: 2 }, precioVenta: 25 },
  "Grebas de nómada": { slot: "pantalones", desc: "Refuerzo de dunas · +2 oro al explorar y +2 Res. Eléctrico", resistencias: { electrico: 2 }, precioVenta: 28 },
  "Botas de paso firme": { slot: "botas", desc: "Suela gruesa · -2 daño en zonas hostiles y +5 HP al descansar", precioVenta: 24 },
  "Escudo redondo de latón": { slot: "mano_izquierda", desc: "Defensa de guardia · -2 daño en zonas hostiles y +2 Res. Agua", resistencias: { agua: 2 }, precioVenta: 26 },
  "Poción de hierbas de cantina": { slot: "mano_izquierda", desc: "Consumible curativo en combate (+24 HP / +8 PM)", precioVenta: 6 },
  "Poción Mayor": { slot: "mano_izquierda", desc: "Consumible de subsuelo (+60 HP / +20 PM)", precioVenta: 18 },
  "Lingote de Hierro": { slot: "mano_derecha", desc: "Material de forja y subsuelo", precioVenta: 15 },
  "Reliquia Subterránea": { slot: "collar", desc: "Tesoros del abismo · +2 oro al explorar y +2 Res. Oscura", precioVenta: 45 }
};

export const TIENDA_STOCK = [
  { nombre: "Poción de hierbas de cantina", precio: 12 },
  { nombre: "Sable curvo del bazar", precio: 45 },
  { nombre: "Botas de paso firme", precio: 50 },
  { nombre: "Yelmo de bronce bruñido", precio: 55 },
  { nombre: "Escudo redondo de latón", precio: 60 },
  { nombre: "Grebas de nómada", precio: 65 },
  { nombre: "Cota de mallas ligera", precio: 75 }
];

export const EQUIPO_DROPS_POOL = [
  { nombre: "Cinturón de cuero curtido", slot: "pantalones", desc: "Equipo dropeado · +1 oro al explorar" },
  { nombre: "Daga mellada de guardia", slot: "mano_derecha", desc: "Equipo dropeado · +1 oro en tratos" },
  { nombre: "Caperuza de lino", slot: "casco", desc: "Equipo dropeado · +2 HP en descanso" }
];

export const ENEMIGOS_POR_ZONA_BASE = {
  robledal_sur: [],
  claro_del_este: [],
  bosque_espeso: [],
  bosque: [
    {
      id: "escarabajo_fuego_bajo",
      nombre: "Escarabajo de Fuego",
      elemento: "fuego",
      rangoNivel: "Nivel bajísimo (Nv. 1+)",
      hpBase: 16,
      ataqueBase: 6,
      xpBase: 14,
      oroBase: 5,
      probBase: 0.55,
      dropGarantizadoOProb: "Concha de escarabajo de fuego",
      dropsPosibles: ["Concha de escarabajo de fuego", "Caperuza de lino"],
      svgArte: '<svg viewBox="0 0 48 48" width="40" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="6" fill="#271410"/><ellipse cx="24" cy="27" rx="12" ry="9" fill="#dc2626" stroke="#fbbf24" stroke-width="2"/><line x1="24" y1="18" x2="24" y2="36" stroke="#7f1d1d" stroke-width="2"/><circle cx="19" cy="17" r="2.5" fill="#fde047"/><circle cx="29" cy="17" r="2.5" fill="#fde047"/><path d="M14 22l-5-4M34 22l5-4M13 29l-6 2M35 29l6 2" stroke="#fb923c" stroke-width="2" stroke-linecap="round"/></svg>'
    }
  ],
  dunas: [
    {
      id: "escorpion_voltio",
      nombre: "Escorpión de Voltio",
      elemento: "electrico",
      rangoNivel: "Medio (Nv. 2+)",
      hpBase: 36,
      ataqueBase: 14,
      xpBase: 42,
      oroBase: 14,
      probBase: 0.56,
      dropGarantizadoOProb: "Aguijón de ámbar cargado",
      dropsPosibles: ["Aguijón de ámbar cargado", "Daga mellada de guardia"],
      svgArte: '<svg viewBox="0 0 48 48" width="40" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="6" fill="#172033"/><ellipse cx="24" cy="28" rx="11" ry="8" fill="#eab308" stroke="#38bdf8" stroke-width="2"/><path d="M24 20 C24 11, 34 11, 31 18" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="18" r="2.5" fill="#7dd3fc"/><path d="M14 25l-5-3M34 25l5-3M14 31l-5 3M34 31l5 3" stroke="#fde047" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: "escarabajo_chispa",
      nombre: "Escarabajo de Chispa",
      elemento: "electrico",
      rangoNivel: "Medio (Nv. 3+)",
      hpBase: 44,
      ataqueBase: 17,
      xpBase: 52,
      oroBase: 16,
      probBase: 0.58,
      dropGarantizadoOProb: "Aguijón de ámbar cargado",
      dropsPosibles: ["Aguijón de ámbar cargado", "Cinturón de cuero curtido", "Brijula de espejo del desierto"],
      svgArte: '<svg viewBox="0 0 48 48" width="40" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="6" fill="#131c2e"/><ellipse cx="24" cy="27" rx="13" ry="10" fill="#0284c7" stroke="#fde047" stroke-width="2"/><polygon points="25,18 20,27 25,27 22,35 30,25 25,25" fill="#fef08a"/><path d="M15 18l-4-5M33 18l4-5M12 28l-5 1M36 28l5 1" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/></svg>'
    }
  ],
  subsuelo: [
    {
      id: "murcielago_peludo",
      nombre: "Murciélago Peludo",
      elemento: "viento",
      rangoNivel: "Subsuelo (Nv. 3+)",
      hpBase: 55,
      ataqueBase: 19,
      xpBase: 65,
      oroBase: 22,
      probBase: 0.62,
      dropGarantizadoOProb: "Lingote de Hierro",
      dropsPosibles: ["Lingote de Hierro", "Poción Mayor"]
    },
    {
      id: "guardian_galerias",
      nombre: "Guardián de las Galerías",
      elemento: "fuego",
      rangoNivel: "Boss Nv. 1",
      esBoss: true,
      hpBase: 260,
      ataqueBase: 28,
      xpBase: 140,
      oroBase: 65,
      probBase: 1.0,
      dropGarantizadoOProb: "Lingote de Hierro",
      dropsPosibles: ["Poción Mayor", "Lingote de Hierro"]
    },
    {
      id: "senor_del_eco",
      nombre: "Señor del Eco",
      elemento: "electrico",
      rangoNivel: "Boss Nv. 2",
      esBoss: true,
      hpBase: 420,
      ataqueBase: 38,
      xpBase: 220,
      oroBase: 110,
      probBase: 1.0,
      dropGarantizadoOProb: "Reliquia Subterránea",
      dropsPosibles: ["Reliquia Subterránea", "Poción Mayor"]
    }
  ]
};

export const DROPS_ABSORBIBLES_BASE = {
  "Concha de escarabajo de fuego": {
    elemento: "fuego",
    resistenciaBonus: 2,
    accionTxt: "Comer / Infundir concha",
    desc: "Drop de Escarabajo de Fuego · Al absorber/comer/infundir: +2 Resistencia al Fuego"
  },
  "Aguijón de ámbar cargado": {
    elemento: "electrico",
    resistenciaBonus: 2,
    accionTxt: "Absorber / Infundir aguijón",
    desc: "Drop de Dunas del Espejismo · Al absorber/comer/infundir: +2 Resistencia Eléctrica"
  }
};

export const IMAGENES_GENERICAS = {
  camino: "",
  casa: "",
  muro: "",
  portal: "",
  entrada_cueva: "",
  bosque: "",
  piedra: "",
  duna: "",
  hierba: "",
  rio: ""
};

export const BROCHAS_TERRENO_20X20 = {
  entrada_cueva: {
    id: "entrada_cueva",
    label: "Entrada a cueva",
    terreno: "stone",
    bloqueaPaso: false,
    destinoDungeon: "subsuelo_1",
    fallbackVisual: "portal",
    imagenDefecto: "img/entrada_cueva.jpg"
  }
};

export const IMAGENES_PUNTUALES_BASE = {
  "villa:10,10": { titulo: "Plaza del pueblo", src: "" },
  "villa:11,8":  { titulo: "Mercado de Villarobledal", src: "img/mercado001.jpg" },
  "villa:12,8":  { titulo: "Cantina del elfito (casa001)", src: "img/casa001.jpg" },
  "casa001":     { titulo: "Casa001 · Cantina con acera", src: "img/casa001.jpg" },
  "villa:19,10": { titulo: "Portal Este hacia el Bosque", src: "" },
  "villa:11,0":  { titulo: "Portal Norte hacia Dunas del Espejismo", src: "" },
  "villa:10,19": { titulo: "Lindero Sur hacia Robledal Sur", src: "" },
  "robledal_sur:10,0": { titulo: "Lindero Norte hacia Villa Robledal", src: "" },
  "bosque:0,10": { titulo: "Portal de regreso a Villa Robledal", src: "" },
  "bosque:19,10": { titulo: "Sendero Este hacia Claro del Este", src: "" },
  "claro_del_este:0,10": { titulo: "Sendero Oeste hacia Bosque Susurrante", src: "" },
  "claro_del_este:10,19": { titulo: "Senda Sur hacia Bosque espeso", src: "" },
  "bosque_espeso:10,0": { titulo: "Senda Norte hacia Claro del Este", src: "" },
  "dunas:11,19": { titulo: "Portal Sur hacia Villa Robledal", src: "" },
  "bosque_espeso:10,10": { titulo: "Entrada a la Cueva · Subsuelo", src: "" },
  "subsuelo_1:10,19": { titulo: "Salida a Bosque espeso", src: "" },
  "subsuelo_1:10,1": { titulo: "Escalera hacia Subsuelo Nv. 2", src: "" },
  "subsuelo_2:10,1": { titulo: "Escalera de regreso a Subsuelo Nv. 1", src: "" }
};
