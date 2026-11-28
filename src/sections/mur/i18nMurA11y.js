/**
 * Onada R32.30b · Lot 02 · Diccionari diferit d'accessibilitat i filtres del Mur
 * en les 5 llengües oficials (ca, es, en, eu, gl).
 * Zero impacte a l'arrencada estàtica de WordPress (0 B a pesDelNucli) i
 * conservació byte a byte del valencià canònic (ca).
 */
const DICCIONARI_MUR_A11Y = Object.freeze({
  ca: Object.freeze({
    titolMapaTerritori: 'Mapa del territori',
    filtresMurAria: 'Filtres del mur',
    filtreMostrarTot: 'Mostrar tot',
    filtreMercat: 'Mercat',
    filtreMapa: 'Mapa',
    revisioWpRegioAria: "Mode Revisió d'Importació de WordPress",
    filtraCasUsEditorialAria: "Filtra per cas d'ús editorial",
  }),
  es: Object.freeze({
    titolMapaTerritori: 'Mapa del territorio',
    filtresMurAria: 'Filtros del muro',
    filtreMostrarTot: 'Mostrar todo',
    filtreMercat: 'Mercado',
    filtreMapa: 'Mapa',
    revisioWpRegioAria: 'Modo de revisión de importación de WordPress',
    filtraCasUsEditorialAria: 'Filtrar por caso de uso editorial',
  }),
  en: Object.freeze({
    titolMapaTerritori: 'Territory map',
    filtresMurAria: 'Wall filters',
    filtreMostrarTot: 'Show all',
    filtreMercat: 'Market',
    filtreMapa: 'Map',
    revisioWpRegioAria: 'WordPress import review mode',
    filtraCasUsEditorialAria: 'Filter by editorial use case',
  }),
  eu: Object.freeze({
    titolMapaTerritori: 'Lurraldearen mapa',
    filtresMurAria: 'Hormako iragazkiak',
    filtreMostrarTot: 'Erakutsi dena',
    /* v1.2.19 · Gauntlet R1 (L5-08) · El rètol de la navegació en basc (eu.js, nav.mercat), no un sinònim. */
    filtreMercat: 'Merkatua',
    filtreMapa: 'Mapa',
    revisioWpRegioAria: 'WordPress inportazioa berrikusteko modua',
    filtraCasUsEditorialAria: 'Iragazi erabilera-kasu editorialaren arabera',
  }),
  gl: Object.freeze({
    titolMapaTerritori: 'Mapa do territorio',
    filtresMurAria: 'Filtros do muro',
    filtreMostrarTot: 'Amosar todo',
    filtreMercat: 'Mercado',
    filtreMapa: 'Mapa',
    revisioWpRegioAria: 'Modo de revisión de importación de WordPress',
    filtraCasUsEditorialAria: 'Filtrar por caso de uso editorial',
  }),
});

export function codiLlenguaMur(language = 'ca') {
  const base = String(language || 'ca').toLowerCase().split('-')[0];
  return Object.hasOwn(DICCIONARI_MUR_A11Y, base) ? base : 'ca';
}

export function textosMurA11y(language = 'ca') {
  return DICCIONARI_MUR_A11Y[codiLlenguaMur(language)];
}

/* v1.2.28 · IDEA-402 (captures comparatives del Mestre, 261127 22:05) · L'H2 de /mur i de /mercat diu el
   nombre real de publicacions de la vista activa («86 publicacions»), en lloc de «Publicacions recents»: un
   desajust entre local i producció es veu a l'instant. Singular per a 1; el número, amb el format de la llengua. */
const PUBLICACIONS = Object.freeze({
  ca: Object.freeze(['ca-ES', 'publicació', 'publicacions']),
  es: Object.freeze(['es-ES', 'publicación', 'publicaciones']),
  en: Object.freeze(['en-GB', 'post', 'posts']),
  /* En basc el nom no porta marca de plural darrere d'un numeral («86 argitalpen»). */
  eu: Object.freeze(['eu-ES', 'argitalpen', 'argitalpen']),
  gl: Object.freeze(['gl-ES', 'publicación', 'publicacións']),
});

/* Gauntlet v1.2.28 · Amb `mes` (queden pàgines per carregar: el tall de 50 per secció), el nombre és el de
   les carregades, no el total, i porta «+» («50+ publicacions»): el client no sap el total. */
export function comptadorDePublicacions(quantes, language = 'ca', mes = false) {
  const codi = codiLlenguaMur(language);
  const [locale, una, moltes] = PUBLICACIONS[codi];
  const n = Number.isFinite(quantes) && quantes > 0 ? Math.floor(quantes) : 0;
  if (mes === true) return { codi, text: `${n.toLocaleString(locale)}+ ${moltes}` };
  return { codi, text: `${n.toLocaleString(locale)} ${n === 1 ? una : moltes}` };
}
