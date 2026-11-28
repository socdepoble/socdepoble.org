/**
 * subnavigacioPoblesIGentModel.js — Constants multilingües i filtres purs del
 * directori de pobles i gent (separats de SubnavigacioPoblesIGent.jsx per
 * garantir puresa Fast Refresh / HMR).
 */
import { tipusDAgent } from '../../data/agentsSeed.js';
import { esAgentFicticiLegacy } from '../../data/catalegAgents.js';
import { ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG, IDS_REMOTS_FUNDACIONALS, esIdRemotDe } from '../../data/identitatsSeed.js';

export const TEXTOS_SUBNAV_POBLES_GENT = Object.freeze({
  ca: Object.freeze({
    ariaNav: 'Directori de pobles i gent',
    pobles: 'Pobles',
    perfil: 'Gent i Entitats',
    subtitolPerfil: 'Directori de persones, entitats i col·lectius d’este poble.',
    poblacio: 'Demografia',
    ariaFiltres: 'Filtra el directori per tipus',
    tots: 'Tots',
    persona: 'Persones',
    entitat: 'Entitats i Grups',
    /* v1.2.28 · C4 · IDEA-404 · Les cinc píndoles i la barra secundària (Xarxa de Pobles · Demografia). */
    gent: 'Gent',
    grups: 'Grups',
    empreses: 'Empreses',
    entitats: 'Entitats',
    xarxa: 'Xarxa de Pobles',
    ariaTerritori: 'Territori i dades del poble',
    cercaPoble: 'Cerca un poble',
    senseResultats: 'Cap poble trobat.',
    /* v1.2.28 · C4 · Gauntlet · El recompte que anuncia la regió viva del cercador de la Xarxa ({n}: el nombre). */
    unPobleTrobat: '1 poble trobat.',
    poblesTrobats: '{n} pobles trobats.',
    /* v1.2.28 · C4 · Gauntlet · L'avís del directori sense cap fitxa (amb «tots» o amb un tipus). */
    buitDirectori: 'Encara no hi ha cap fitxa al directori.',
    buitTipus: 'Encara no hi ha cap fitxa d’este tipus al directori.'
  }),
  es: Object.freeze({
    ariaNav: 'Directorio de pueblos y gente',
    pobles: 'Pueblos',
    perfil: 'Gente y Entidades',
    subtitolPerfil: 'Directorio de personas, entidades y colectivos de este pueblo.',
    poblacio: 'Demografía',
    ariaFiltres: 'Filtrar el directorio por tipo',
    tots: 'Todos',
    persona: 'Personas',
    entitat: 'Entidades y Grupos',
    /* v1.2.28 · C4 · IDEA-404 · Les cinc píndoles i la barra secundària (Xarxa de Pobles · Demografia). */
    gent: 'Gente',
    grups: 'Grupos',
    empreses: 'Empresas',
    entitats: 'Entidades',
    xarxa: 'Red de Pueblos',
    ariaTerritori: 'Territorio y datos del pueblo',
    cercaPoble: 'Busca un pueblo',
    senseResultats: 'Ningún pueblo encontrado.',
    unPobleTrobat: '1 pueblo encontrado.',
    poblesTrobats: '{n} pueblos encontrados.',
    buitDirectori: 'Todavía no hay ninguna ficha en el directorio.',
    buitTipus: 'Todavía no hay ninguna ficha de este tipo en el directorio.'
  }),
  en: Object.freeze({
    ariaNav: 'Towns and people directory',
    pobles: 'Towns',
    perfil: 'People & Entities',
    subtitolPerfil: 'Directory of people, entities and local groups.',
    poblacio: 'Demographics',
    ariaFiltres: 'Filter directory by type',
    tots: 'All',
    persona: 'People',
    entitat: 'Entities & Groups',
    /* v1.2.28 · C4 · IDEA-404 · Les cinc píndoles i la barra secundària (Xarxa de Pobles · Demografia). */
    gent: 'People',
    grups: 'Groups',
    empreses: 'Businesses',
    entitats: 'Entities',
    xarxa: 'Network of Towns',
    ariaTerritori: 'Territory and town data',
    cercaPoble: 'Search for a town',
    senseResultats: 'No towns found.',
    unPobleTrobat: '1 town found.',
    poblesTrobats: '{n} towns found.',
    buitDirectori: 'There are no profiles in the directory yet.',
    buitTipus: 'There are no profiles of this type in the directory yet.'
  }),
  eu: Object.freeze({
    ariaNav: 'Herrien eta jendearen direktorioa',
    pobles: 'Herriak',
    perfil: 'Jendea eta Entitateak',
    subtitolPerfil: 'Herriko pertsona, entitate eta taldeen direktorioa.',
    poblacio: 'Demografia',
    ariaFiltres: 'Iragazi direktorioa motaren arabera',
    tots: 'Denak',
    persona: 'Pertsonak',
    entitat: 'Entitateak eta Taldeak',
    /* v1.2.28 · C4 · IDEA-404 · Les cinc píndoles i la barra secundària (Xarxa de Pobles · Demografia). */
    gent: 'Jendea',
    grups: 'Taldeak',
    empreses: 'Enpresak',
    entitats: 'Entitateak',
    xarxa: 'Herrien Sarea',
    ariaTerritori: 'Lurraldea eta herriko datuak',
    cercaPoble: 'Bilatu herri bat',
    senseResultats: 'Ez da herririk aurkitu.',
    unPobleTrobat: '1 herri aurkitu da.',
    poblesTrobats: '{n} herri aurkitu dira.',
    buitDirectori: 'Oraindik ez dago fitxarik direktorioan.',
    buitTipus: 'Oraindik ez dago mota honetako fitxarik direktorioan.'
  }),
  gl: Object.freeze({
    ariaNav: 'Directorio de vilas e xente',
    pobles: 'Vilas',
    perfil: 'Xente e Entidades',
    subtitolPerfil: 'Directorio de persoas, entidades e colectivos desta vila.',
    poblacio: 'Demografía',
    ariaFiltres: 'Filtrar o directorio por tipo',
    tots: 'Todos',
    persona: 'Persoas',
    entitat: 'Entidades e Grupos',
    /* v1.2.28 · C4 · IDEA-404 · Les cinc píndoles i la barra secundària (Xarxa de Pobles · Demografia). */
    gent: 'Xente',
    grups: 'Grupos',
    empreses: 'Empresas',
    entitats: 'Entidades',
    xarxa: 'Rede de Vilas',
    ariaTerritori: 'Territorio e datos da vila',
    cercaPoble: 'Busca unha vila',
    senseResultats: 'Non se atopou ningunha vila.',
    unPobleTrobat: '1 vila atopada.',
    poblesTrobats: '{n} vilas atopadas.',
    buitDirectori: 'Aínda non hai ningunha ficha no directorio.',
    buitTipus: 'Aínda non hai ningunha ficha deste tipo no directorio.'
  })
});

/** Els textos de la barra i del directori en la llengua demanada (C6-05: qualsevol altra, en valencià). */
export function textosSubnavPoblesGent(idioma = 'ca') {
  const demanada = String(idioma || 'ca').toLowerCase().split('-')[0];
  return TEXTOS_SUBNAV_POBLES_GENT[Object.hasOwn(TEXTOS_SUBNAV_POBLES_GENT, demanada) ? demanada : 'ca'];
}

export function encapcalamentDirectoriGent(idioma = 'ca', titolTraduit = '', subtitolTraduit = '') {
  const textos = textosSubnavPoblesGent(idioma);
  const portaAgents = (s) => typeof s === 'string' && /\b(agents|agentes|agenteak|axentes)\b/i.test(s);
  return {
    titol: !titolTraduit || portaAgents(titolTraduit) ? textos.perfil : titolTraduit,
    subtitol: !subtitolTraduit || portaAgents(subtitolTraduit) ? textos.subtitolPerfil : subtitolTraduit
  };
}

/* v1.2.28 · C4 · IDEA-404 (ordre del Mestre, 261127_2236: «el mateix component PillToggle del Mur» amb «les 5
   opcions exactes […] sense emojis») · La barra principal de Pobles, Gent, Grups, Empreses i Entitats, i el tipus
   del directori (/perfil?tipus=…) de cada píndola de persones o organitzacions. Pobles és /pobles. */
export const OPCIONS_PRINCIPALS = Object.freeze(['pobles', 'gent', 'grups', 'empreses', 'entitats']);
export const TIPUS_DE_LA_PINDOLA = Object.freeze({ gent: 'persona', grups: 'grup', empreses: 'empresa', entitats: 'entitat' });
export const TIPUS_DEL_DIRECTORI = Object.freeze(Object.values(TIPUS_DE_LA_PINDOLA));
/* La barra secundària (IDEA-404, punt 2): Xarxa de Pobles desplega el cercador i el territori; Demografia és /poblacio. */
export const OPCIONS_SECUNDARIES = Object.freeze(['xarxa', 'demografia']);
export const RUTA_DEMOGRAFIA = '/poblacio';
export const RUTA_DIRECTORI = '/perfil';

/** El tipus del directori d'un ?tipus= rebut, o 'tots' (qualsevol altre valor, també els d'abans que no hi són). */
export const tipusDelDirectoriDe = (valor) => (TIPUS_DEL_DIRECTORI.includes(valor) ? valor : 'tots');

/** La píndola principal premuda: Pobles a /pobles i a Demografia; al directori, la del seu tipus (cap amb «tots»). */
export function pindolaPrincipalDe(actiu, filtreActiu) {
  if (actiu === 'pobles' || actiu === 'poblacio') return 'pobles';
  return Object.keys(TIPUS_DE_LA_PINDOLA).find((pindola) => TIPUS_DE_LA_PINDOLA[pindola] === filtreActiu) ?? null;
}

/** /perfil amb el tipus d'una píndola (gent, grups, empreses o entitats). */
export const rutaDelDirectori = (pindola) => `${RUTA_DIRECTORI}?tipus=${TIPUS_DE_LA_PINDOLA[pindola]}`;

/* v1.2.28 · C4 · IDEA-404 · La classe d'una fitxa del directori, amb el que ja porten les dades: el `kind` del padró
   (company, group, entity, city_hall: organizations.js i supabase/perfils.js), el `tipus` del PerfilPublic o el
   `type` del catàleg (tipusDAgent). Sóc de Poble, l'entitat del projecte, és a Entitats (l'exemple del Mestre);
   una organització sense tipus declarat, a Empreses, el `kind` per defecte del padró.
   v1.2.28 · Integració C3 × C4 (decisió 2 de l'integrador) · Esta és l'ÚNICA taula de classes del directori: el model
   de /perfil (profile/directoriGentModel.js) la reutilitza per al filtre i per al kind per defecte. KIND_PER_DEFECTE
   és el de l'alta (src/data/organizations.js: `input.kind ?? 'company'`; la columna és NOT NULL al servidor,
   2609080000). Sóc de Poble també es reconeix per l'UUID remot declarat (IDS_REMOTS_FUNDACIONALS). */
export const CLASSE_DEL_KIND = Object.freeze({ company: 'empresa', group: 'grup', entity: 'entitat', city_hall: 'entitat' });
export const KIND_PER_DEFECTE = 'company';
const esLEntitatDelProjecte = (agent) => String(agent?.id ?? '') === ENTITAT_PILOT_ID || agent?.slug === ENTITAT_PILOT_SLUG
  || esIdRemotDe(ENTITAT_PILOT_SLUG, agent?.id, IDS_REMOTS_FUNDACIONALS);
export function classeDelDirectori(agent) {
  if (!agent || typeof agent !== 'object') return null;
  const kind = typeof agent.kind === 'string' ? agent.kind.toLowerCase() : '';
  const tipus = typeof agent.tipus === 'string' ? agent.tipus.toLowerCase() : '';
  if (tipus === 'persona' || tipus === 'ia') return tipus;
  if (esLEntitatDelProjecte(agent)) return 'entitat';
  if (Object.hasOwn(CLASSE_DEL_KIND, kind)) return CLASSE_DEL_KIND[kind];
  if (tipus === 'grup') return 'grup';
  if (tipus === 'entitat') return CLASSE_DEL_KIND[KIND_PER_DEFECTE];
  const delCataleg = tipusDAgent(agent);
  return delCataleg === 'entitat' ? CLASSE_DEL_KIND[KIND_PER_DEFECTE] : delCataleg;
}

export function esPersonatgeObsoletOIA(agent) {
  if (!agent || typeof agent !== 'object' || Array.isArray(agent)) return true;
  return esAgentFicticiLegacy(agent);
}

/** Cert si el perfil és públic i pertany al directori de persones i entitats `/perfil`. */
export function esAgentPublicDelDirectori(agent) {
  if (!agent || typeof agent !== 'object') return false;
  if (agent.publicat === false || agent.privat === true) return false;
  if (typeof agent.visibility === 'string' && agent.visibility.toLowerCase() === 'private') return false;
  if (esPersonatgeObsoletOIA(agent)) return false;
  return true;
}

/**
 * Filtra la llista del directori públic per visibilitat, excloent IA/bots/personatges
 * ficticis obsolets, i pel tipus seleccionat (`''` | `'tots'` | `'persona'` | `'grup'` | `'empresa'` | `'entitat'`).
 * v1.2.28 · C4 · IDEA-404 · Cada tipus és una classe del directori (classeDelDirectori): `'entitat'` ja no vol dir
 * «Entitats i Grups», sinó les entitats cíviques i institucionals.
 */
export function filtraAgentsDelDirectori(agents = [], filtreTipus = 'tots') {
  const llista = Array.isArray(agents) ? agents.filter(esAgentPublicDelDirectori) : [];
  const filtre = !filtreTipus || filtreTipus === 'tots' ? 'tots' : filtreTipus;
  if (filtre === 'tots') return llista;
  if (!TIPUS_DEL_DIRECTORI.includes(filtre)) return [];
  return llista.filter((agent) => classeDelDirectori(agent) === filtre);
}
