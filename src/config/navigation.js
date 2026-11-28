/* Auditoria 261007 (B) · Ja no s'importa el contingut de llavor
   (data/sectionContent.js): només l'usaven SECTION_ITEMS,
   SECTION_ITEM_LOOKUPS, getSectionItems i findSectionItem, i cap pantalla,
   eina ni prova no els cridava. La llavor arriba a l'app per appSeed.js. */
import {
  CLAUS_FUNDACIONALS, ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG, ENTITATS_SEED, IAIA_ID, PERSONA_PILOT, clauFundacional, esIAIA
} from '../data/identitatsSeed.js';
import {
  esRutaInterna, objecteDePagina, rutaConnectarObjecte, rutaXatDePagina, TIPUS_OBJECTE, tipusDeSeccio
} from './objecteConnectable.js';

/* P0-SEO-UNIVERSAL (13-11-2026) · Exportat (només la paraula): el manifest social
   i la porta de cobertura del Router en lligen les claus, sense copiar-les. */
export const PAGE_ROUTE_MAP = {
  // R32.9: PageDetailSection executa Navigate amb replace abans de carregar cap còpia.
  'sistema-nervios': '/wikidepoble?item=sistema_nervios_skills_i_repositoris',
  'el-projecte': '/projecte',
  projecte: '/projecte',
  skills: '/skills',
  disseny: '/disseny',
  dispositius: '/dispositius',
  constitucio: '/constitucio',
  ruta: '/roadmap',
  roadmap: '/roadmap',
  /* Gauntlet 261016_1530 (Bloc 3.6.3; relleu F64) · El manifest «L'Ànima de
     la IAIA» viu a /anima: és un assaig escrit per la IAIA, no la seua fitxa.
     /iaia queda per a la fitxa (RUTA_FITXA_IAIA, davall). 'ia' és l'àlies
     històric del mateix manifest. */
  anima: '/anima',
  ia: '/anima',
  legal: '/legal',
  privadesa: '/legal',
  privacitat: '/legal',
  versions: '/versions',
  /* T8 (261001) · la cerca i /page/fedivers van a la ruta canònica. */
  fedivers: '/fedivers',
  /* Àlies defensiu cap a la candidatura NLnet Fediversity (/page/fediversity). */
  'projecte-fediversity': '/page/fediversity',
  /* R16-W2 · Àlies defensius de La IAIA Sabuda: /page/iaia-sabuda i l'adreça de R15,
     /page/nodrir-la-iaia, van a /page/la-iaia-sabuda (R16b, C4-12). */
  'iaia-sabuda': '/page/la-iaia-sabuda',
  'nodrir-la-iaia': '/page/la-iaia-sabuda',
  /* R32.16 · IDEA-287 · Àlies curt /page/guia cap a la guia didàctica pas a pas. */
  guia: '/page/tot-el-que-pots-fer',
  /* Ordre del Mestre (R53, 261108) · Una sola publicació completa del pou:
     l'adreça antiga entra a l'article del Mur amb el replace de PageDetailSection. */
  'anatomia-rural': '/mur/noves-tecnologies-aplicades-a-la-cultura-rural',
  /* Onada R23 · Àlies directe cap a l'article multimèdia i interactiu «La Veu de Sóc de Poble». */
  'la-veu-de-soc-de-poble': '/mur/la-veu-de-soc-de-poble',
  /* Onada R25 · Àlies directe cap a la guia didàctica «El Farcellet Digital de Sóc de Poble». */
  'copies-de-seguretat-soc-de-poble': '/mur/copies-de-seguretat-soc-de-poble',
  /* R32.86 · IDEA-348 · Joc públic al Píxel 0 «Cada cosa al seu lloc» i àlies curt. */
  'cada-cosa-al-seu-lloc': '/cada-cosa-al-seu-lloc',
  'joc-taxonomia': '/cada-cosa-al-seu-lloc'
};
const KNOWN_PAGE_SLUGS = new Set(Object.keys(PAGE_ROUTE_MAP));

/** Ruta canònica d'una pàgina de text coneguda, o null (W01). */
export const resolvePageSlugPath = (slug) =>
  (KNOWN_PAGE_SLUGS.has(String(slug)) ? PAGE_ROUTE_MAP[String(slug)] : null);

const getBasePath = () => '';

export const getSectionItemPath = (sectionId, itemId) => {
  const base = getBasePath();
  if (sectionId === 'xat') {
    return `${base}/xat/${encodeURIComponent(String(itemId))}`;
  }
  return `${base}/${sectionId}/${encodeURIComponent(String(itemId))}`;
};

export const getSectionListPath = (sectionId) => {
  const base = getBasePath();
  return sectionId === 'xat' ? `${base}/xat` : `${base}/${sectionId}`;
};

/* ── Lògica d'Usuari (T4, T5) ─────────────────────────────────────────────
   Una sola font per a les rutes de perfil públic i de Connectar. */

/** Ruta del perfil públic d'una identitat: persona, entitat, grup o agent IA. */
export const rutaDePerfil = (tipus, id) => {
  if (id == null || String(id) === '') return null;
  const clau = encodeURIComponent(String(id));
  if (tipus === 'ajuntament' || tipus === 'city_hall') return `/ajuntament/${clau}`;
  if (tipus === 'entitat' || tipus === 'empresa') return `/empresa/${clau}`;
  if (tipus === 'grup') return `/grup/${clau}`;
  if (tipus === 'ia') return `/perfil/${clau}`;
  return `/gent/${clau}`;
};

/* Gauntlet 261016 (Bloc 3.5.1; ordre del Mestre) · Les rutes canòniques netes
   de les tres identitats que controla el Mestre: /javillinares (la persona),
   /socdepoble (l'organització i portal central) i /rentonar (el grup de
   treball de l'associació ecologista), cadascuna amb el slug declarat de la
   seua identitat (CLAUS_FUNDACIONALS, identitatsSeed.js). Són rutes de primer
   nivell (App.jsx · ActorRoutes) que obrin el perfil públic de sempre
   (PerfilPublicSection): cap component nou. Cap no és una pàgina coneguda
   (PAGE_ROUTE_MAP) ni el primer tram d'una altra ruta: ho vigila
   navigation.canoniques.test.js. Les rutes d'abans (/gent/:id, /empresa/:id,
   /grup/:id i qualsevol àlies) obrin la mateixa fitxa: la canònica és
   l'adreça neta, la que declara el SEO. */
export const RUTES_CANONIQUES = Object.freeze(Object.fromEntries(CLAUS_FUNDACIONALS.map((clau) => [clau, `/${clau}`])));

/* Gauntlet 261016_1530 (Bloc 3.6.3; relleu F65; ordre del Mestre: «La ruta
   /iaia queda reservada per a la pròpia IAIA MarIA […], que és on s'ha
   d'accedir des del xat i des del cercador») · La fitxa pública de la IAIA
   MarIA, la de sempre (PerfilPublicSection amb el seu id, App.jsx), a una
   adreça neta de primer nivell. Com les tres de RUTES_CANONIQUES, és una
   adreça més: /perfil/<id> i /perfil/iaia-maria obrin la mateixa fitxa i
   rutaDePerfil no canvia. La clau '/iaia' del xat públic de la IAIA
   (PAGINES_AMB_XAT, data/contracte.js; el servidor, 2610042330) és la
   mateixa ruta: ara coincidix amb la seua fitxa. El manifest que hi vivia
   és ara a /anima (PAGE_ROUTE_MAP, damunt). */
export const RUTA_FITXA_IAIA = '/iaia';

/* Encàrrec 261018_1220 (Tasca 1, ordre del Mestre: «enllaçar bé i recuperar
   fidelment el Workspace de l'usuari i els de les organitzacions») · El
   workspace privat de cada identitat ja existix i és un de sol, el Perfil
   (/el-meu-perfil, PerfilShell): la persona hi obri la seua fitxa i una
   organització la seua amb ?organitzacio=ID (T43, «Edita la fitxa de {Org}»).
   Una sola font per a la barra (calaix i avatar) i per al Perfil: abans la
   ruta de l'organització vivia a sections/profile/perfilModel.js, que ara la
   reexporta, i components/ no importa de sections/. */
export const RUTA_PERFIL_PROPI = '/el-meu-perfil';
export const PARAM_FITXA_ORGANITZACIO = 'organitzacio';
export const rutaFitxaOrganitzacio = (id) => `${RUTA_PERFIL_PROPI}?${PARAM_FITXA_ORGANITZACIO}=${encodeURIComponent(String(id))}`;
/** El workspace d'una identitat del calaix: la persona, el seu Perfil; una organització, la seua fitxa dins del Perfil. */
export const rutaEspaiDIdentitat = (tipus, id) => (tipus === 'entitat' && id != null && String(id) !== ''
  ? rutaFitxaOrganitzacio(id) : RUTA_PERFIL_PROPI);

/* La IAIA MarIA, per identificador i amb el tipus que toca: mai pel nom ni
   pel slug que torne un servidor (el seu id és el del paquet, IAIA_ID). */
const esLaFitxaDeLaIAIA = (perfil) => perfil?.tipus === 'ia' && esIAIA(perfil.id);

/**
 * La ruta canònica neta d'un perfil públic ({ tipus, id, slug }): la d'una de
 * les tres identitats del Mestre (RUTES_CANONIQUES) o, per a la IAIA MarIA,
 * RUTA_FITXA_IAIA (Bloc 3.6.3); null per a la resta.
 */
export const rutaCanonicaDePerfil = (perfil) => RUTES_CANONIQUES[clauFundacional(perfil)]
  || (esLaFitxaDeLaIAIA(perfil) ? RUTA_FITXA_IAIA : null);

/** Qui signa una publicació del Mur o del Mercat: { tipus, id } o null. */
export function autorDe(item) {
  if (!item) return null;
  const entitat = item.author_org_id ?? item.authorOrgId ?? item.author_entity_id ?? null;
  if (entitat) return { tipus: 'entitat', id: String(entitat) };
  const persona = item.ownerUserId ?? item.owner_user_id ?? item.author_user_id ?? item.author_id ?? null;
  if (persona) return { tipus: 'persona', id: String(persona) };
  return null;
}

/* Autoria editorial del Mur: l'entitat pilot porta al seu perfil públic; la
   resta, també al seu. El Mercat usa rutaDePerfilPublicDAutor i porta sempre
   al perfil de qui ven, també per al pilot (marató2230, pla2045).
   Es resol per identificador (id, slug o àlies), mai pel nom visible.
   Onada 8 (261009) · Derogat el /projecte de la boina: un clic a QUALSEVOL
   boina taronja porta al perfil públic de qui signa, mai a /projecte ni al
   xat. */

/** La pàgina editorial del projecte (/projecte). Ja no és cap boina (Onada 8). */
export const RUTA_PROJECTE = PAGE_ROUTE_MAP.projecte;

/** Onada 8 (261009) · El perfil públic de l'entitat pilot, pel seu slug
 *  declarat: on porta la boina de Sóc de Poble. DEFAULT_AUTHOR.href
 *  (UniversalUtils.js) l'escriu en literal; una prova en fixa la igualtat.
 *  v1.2.28 · VER-9 (Onada 2) · La seua ruta neta, /socdepoble
 *  (RUTES_CANONIQUES): /empresa/socdepoble n'és un àlies. */
export const RUTA_PERFIL_PROJECTE = RUTES_CANONIQUES[ENTITAT_PILOT_SLUG];

/* Tots els identificadors amb què signa l'entitat pilot (identitatsSeed.js). */
const IDS_DEL_PROJECTE = new Set([
  ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG,
  ...ENTITATS_SEED.filter((entitat) => entitat.id === ENTITAT_PILOT_ID).flatMap((entitat) => entitat.alies)
].map(String));

/* Una persona, un grup o un agent IA amb un id que coincidix amb un àlies de
   l'entitat no és l'entitat: només una entitat (o qui no diu el tipus) hi va. */
const TIPUS_D_ENTITAT = new Set(['entitat', 'empresa', '', undefined, null]);

/* T6 en remot (revisió del front «nucli», 261004) · Al servidor, l'id de
   l'entitat pilot no és el de la llavor (xatCorporatiu.js): és el que li
   dona el proveïdor, un UUID a Supabase (section_submissions.author_org_id).
   La llavor no el pot saber. La font única és el slug declarat
   (ENTITAT_PILOT_SLUG, identitatsSeed.js; ordre del Mestre del 261007:
   'socdepoble', el mateix text que l'id de la llavor): quan el backend
   torna una entitat amb eixe slug, el seu id passa a ser un identificador
   del projecte. Mai pel nom. Qui pinta boines i vol tornar a pintar quan
   l'id arriba, escolta
   (subscriuEntitatDelProjecte: hooks/useEntitatDelProjecte.js). */
const IDS_REMOTS_DEL_PROJECTE = new Set();
const ESCOLTES_DEL_PROJECTE = new Set();
let versioDelProjecte = 0;

/* Només una entitat declarada pel backend pot ser el projecte. */
const TIPUS_DECLARATS_D_ENTITAT = new Set(['entitat', 'empresa']);
const MODES_LOCALS = new Set(['seed', 'local']);

/* Una resolució per abast de backend (backendScope): la promesa, en curs o resolta. */
const RESOLUCIONS_DEL_PROJECTE = new Map();
/* Higiene d'amfitrió (ordre del Mestre, 261004, front «amfitrio-admin») ·
   L'hora de l'última fallada per abast. Només l'èxit es guarda per a sempre:
   una fallada (false, null o error) esborra la resolució i es torna a provar
   passat ESPERA_DESPRES_DE_FALLADA_MS. La mateixa espera la fa servir el xat
   privat amb Sóc de Poble (control/xatCorporatiu.js), que resol la mateixa
   entitat pel mateix port. */
const FALLADES_DEL_PROJECTE = new Map();
export const ESPERA_DESPRES_DE_FALLADA_MS = 60_000;

const esIdDelProjecte = (id) => IDS_DEL_PROJECTE.has(id) || IDS_REMOTS_DEL_PROJECTE.has(id);

function avisaDelProjecte() {
  versioDelProjecte += 1;
  ESCOLTES_DEL_PROJECTE.forEach((escolta) => escolta());
}

/**
 * Reconeix l'entitat pilot en una entitat que torna el backend, amb la forma
 * de loadPerfilPublic ({ tipus, id, slug }): si és una entitat i el seu slug
 * és el declarat, el seu id porta a RUTA_PERFIL_PROJECTE. Torna cert si ho és.
 */
export function registraEntitatDelProjecte(entitat) {
  const id = entitat?.id == null ? '' : String(entitat.id);
  if (!id || !TIPUS_DECLARATS_D_ENTITAT.has(entitat.tipus)) return false;
  if (String(entitat.slug ?? '') !== ENTITAT_PILOT_SLUG) return false;
  if (!esIdDelProjecte(id)) {
    IDS_REMOTS_DEL_PROJECTE.add(id);
    avisaDelProjecte();
  }
  return true;
}

/** Escolta els identificadors nous del projecte (per a useSyncExternalStore). */
export function subscriuEntitatDelProjecte(escolta) {
  ESCOLTES_DEL_PROJECTE.add(escolta);
  return () => { ESCOLTES_DEL_PROJECTE.delete(escolta); };
}

/** Un número que creix cada vegada que el projecte guanya un identificador. */
export const versioEntitatDelProjecte = () => versioDelProjecte;

/* El port pot no tindre la capacitat, o no estar encara a punt: cap error ací. */
function teElDirectori(port) {
  try {
    return port.teCapacitat('directori') === true;
  } catch {
    return false;
  }
}

/**
 * Resol pel port l'id remot de l'entitat pilot, com resolXatCorporatiu:
 * loadPerfilPublic amb el slug declarat i la capacitat 'directori'. Una sola
 * crida per abast de backend mentre és en curs; l'èxit val fins que l'abast
 * canvia. En llavor no cal: els ids de la llavor ja hi són. Sense abast o
 * sense la capacitat (el backend encara no és a punt), no fa res i torna null,
 * i la crida següent ho torna a provar. Pur respecte de React: el port
 * s'injecta (les proves no toquen la xarxa).
 * Higiene d'amfitrió (ordre del Mestre, 261004) · Derogat per l'ordre del
 * Mestre del 261004: «la fallada val fins que l'abast canvia». Una fallada
 * (el perfil no és el pilot, és null o el port llança) esborra la resolució
 * i apunta l'hora: durant ESPERA_DESPRES_DE_FALLADA_MS torna null sense
 * cridar res, i després ho torna a provar. Abans, un tall de xarxa en
 * arrencar deixava la boina del projecte sense ruta fins a recarregar.
 */
export function resolEntitatDelProjecte({ abast, dataMode, port, config = {} } = {}) {
  if (!abast || MODES_LOCALS.has(dataMode)) return null;
  if (RESOLUCIONS_DEL_PROJECTE.has(abast)) return RESOLUCIONS_DEL_PROJECTE.get(abast);
  const fallada = FALLADES_DEL_PROJECTE.get(abast);
  if (fallada !== undefined && Date.now() - fallada < ESPERA_DESPRES_DE_FALLADA_MS) return null;
  if (!port || !teElDirectori(port)) return null;
  const resolucio = Promise.resolve()
    .then(() => port.loadPerfilPublic(ENTITAT_PILOT_SLUG, config))
    .then((perfil) => registraEntitatDelProjecte(perfil))
    .catch(() => false)
    .then((exit) => {
      /* Només si encara és la resolució vigent (oblidaEntitatDelProjecte pot haver-la llevat). */
      if (exit !== true && RESOLUCIONS_DEL_PROJECTE.get(abast) === resolucio) {
        RESOLUCIONS_DEL_PROJECTE.delete(abast);
        FALLADES_DEL_PROJECTE.set(abast, Date.now());
      }
      return exit;
    });
  RESOLUCIONS_DEL_PROJECTE.set(abast, resolucio);
  FALLADES_DEL_PROJECTE.delete(abast);
  return resolucio;
}

/** Per a les proves: oblida els ids remots, les resolucions i les fallades. */
export function oblidaEntitatDelProjecte() {
  RESOLUCIONS_DEL_PROJECTE.clear();
  FALLADES_DEL_PROJECTE.clear();
  if (IDS_REMOTS_DEL_PROJECTE.size === 0) return;
  IDS_REMOTS_DEL_PROJECTE.clear();
  avisaDelProjecte();
}

/* Onada 8 (261009) · L'entitat pilot, per identificador (mai pel nom): una
   entitat, o qui no diu el tipus, amb un id de la llavor o un de remot ja
   registrat. La lligen la boina (rutaDAutoria) i «En privat» (objecteDe). */
function esAutorDelProjecte(autor) {
  const id = autor?.id == null ? '' : String(autor.id);
  return Boolean(id) && TIPUS_D_ENTITAT.has(autor.tipus) && esIdDelProjecte(id);
}

/**
 * Gauntlet 261016_1530 (Bloc 3.6; relleu F57, F58 i F61) · Cert si
 * `identitat` ({ tipus, id }: el subjecte d'un fil o l'altra part d'un
 * directe) és l'entitat pilot, amb el tipus declarat i per identificador:
 * els de la llavor o el remot que ja ha registrat el backend. Mai pel nom.
 * El Xat hi reconeix la comunitat de Sóc de Poble i la seua capçalera.
 */
export const esEntitatDelProjecte = (identitat) => TIPUS_DECLARATS_D_ENTITAT.has(identitat?.tipus)
  && esAutorDelProjecte(identitat);

/** Cert si el backend remot ja ha donat l'id de l'entitat pilot (registraEntitatDelProjecte). */
export const coneixIdRemotDelProjecte = () => IDS_REMOTS_DEL_PROJECTE.size > 0;

/**
 * v1.2.28 · VER-9 (Onada 2; ordre del Mestre) · La regla ÚNICA de l'adreça
 * pública d'una identitat ({ tipus, id }): la ruta neta d'una identitat del
 * Mestre o de la IAIA (rutaCanonicaDePerfil: pels ids de la llavor o pels
 * remots declarats, IDS_REMOTS_FUNDACIONALS) o, per a la resta, la de la seua
 * família (rutaDePerfil) amb `clau`. `clau` és l'id si qui crida no n'ha
 * validat cap altra: config/metadadesDePerfil.js hi passa el slug quan pot ser
 * clau pública (clauPublicaDePerfil). Mai emet el prefix /entitats/. Pura.
 * L'adreça canònica no es dona mai per un slug (revisió adversarial del
 * Gauntlet 261016, encàrrec C): un UUID remot registrat pel slug, sense
 * declarar, només el reconeix la boina (rutaDAutoria, davall).
 */
export const rutaPublicaDePerfil = (perfil, clau = perfil?.id) => rutaCanonicaDePerfil(perfil)
  || rutaDePerfil(perfil?.tipus, clau);

/**
 * Ruta de la pàgina de qui signa ({ tipus, id }): RUTA_PERFIL_PROJECTE per a
 * l'entitat pilot (pels ids de la llavor o pel remot que ha tornat el
 * backend), rutaPublicaDePerfil per a la resta, o null si no se sap qui és.
 * Onada 8 (261009) · El pilot va al seu perfil pel slug declarat, el mateix
 * en llavor i en remot: abans anava a /projecte.
 * v1.2.28 · VER-9 (Onada 2) · La resta, per la regla única: Javi a
 * /javillinares, Rentonar a /rentonar i la IAIA a /iaia, no als àlies.
 */
export function rutaDAutoria(autor) {
  const id = autor?.id == null ? '' : String(autor.id);
  if (!id) return null;
  return esAutorDelProjecte(autor) ? RUTA_PERFIL_PROJECTE : rutaPublicaDePerfil(autor);
}

/** Ruta de la pàgina de qui signa una publicació, o null si no se sap qui és. */
export const rutaDePerfilDAutor = (item) => rutaDAutoria(autorDe(item));

/* Marató 2230 · Al Mercat, la boina obri el perfil públic de qui ven,
   també quan és l'entitat pilot. Mai se substituïx per una pàgina editorial.
   v1.2.28 · VER-9 (Onada 2) · Des de l'Onada 8 el perfil del pilot és la seua
   boina: és la mateixa regla que rutaDePerfilDAutor (rutaPublicaDePerfil). */
export const rutaDePerfilPublicDAutor = rutaDePerfilDAutor;

/* ── T43 (ordre del Mestre, 260928) · L'objecte connectable ──────────────
   Un sol model per a tots els «Connectar»: un descriptor pur
     { tipus, id, titol, seccio?, ruta, autor? }
   amb `tipus` de la llista tancada de origenNota.js. Funcions pures, sense
   React ni xarxa. La part que no necessita dades viu a objecteConnectable.js
   (la barra blava no ha d'arrossegar la llavor) i es reexporta ací. Les
   carpetes, categories i etiquetes del workspace són tipus vàlids però encara
   no tenen cap ruta de destí (el Bloc només entén ?nota=): no se n'inventa.
   T63.2 · El mateix descriptor diu on porta «Comentar» (rutaXatDePagina):
   la porta de les seccions també és esta. */
export { esRutaInterna, objecteDePagina, rutaConnectarObjecte, rutaXatDePagina, TIPUS_OBJECTE, tipusDeSeccio };

const TIPUS_DE_PERFIL = new Set(['persona', 'entitat', 'grup', 'ia']);

const text = (valor) => (valor == null ? '' : String(valor));

/* Onada 8 (261009) · «En privat» obri el xat amb l'autor (useAccions), i el
   de Sóc de Poble és el canal del projecte (useXatSocDePoble): `projecte`
   diu que l'autor, o el perfil, és l'entitat pilot, per id, àlies o UUID
   registrat. Només hi és quan és cert: la resta de descriptors no canvien.
   Pedra Seca ho llig sense importar la llavor. */
const marcaDelProjecte = (identitat) => (esAutorDelProjecte(identitat) ? { projecte: true } : null);
const MARQUES_DE_PERSONA = ['ownerUserId', 'owner_user_id', 'author_user_id'];
const marcaDeVisibilitat = (item) => {
  if (!item || typeof item !== 'object') return null;
  if (Object.hasOwn(item, 'visibility') && item.visibility !== 'public') {
    return { visibility: String(item.visibility || 'members') };
  }
  if (MARQUES_DE_PERSONA.some((clau) => Object.hasOwn(item, clau))) {
    return { visibility: 'members' };
  }
  return null;
};

/** Descriptor d'un element d'una secció. Una secció desconeguda és una 'pagina'. */
export function objecteDe(item, seccio) {
  if (!item) return null;
  const id = text(item.id);
  const ruta = seccio && id ? getSectionItemPath(seccio, id) : '';
  const autor = autorDe(item);
  const nom = text(item.author_name || item.seller || item.author);
  return {
    tipus: tipusDeSeccio(seccio) || 'pagina',
    id,
    titol: text(item.title || item.name),
    seccio: seccio ? String(seccio) : '',
    ruta: esRutaInterna(ruta) ? ruta : '',
    autor: autor || nom ? { tipus: autor?.tipus || '', id: autor?.id || '', nom, ...marcaDelProjecte(autor) } : null,
    ...marcaDeVisibilitat(item),
    ...(item._murPublic === true ? { murPublic: true } : {})
  };
}

/** Descriptor d'un perfil públic: persona, entitat, grup o IA. Sense id, null. */
export function objecteDePerfil(perfil) {
  const id = text(perfil?.id);
  if (!id) return null;
  const tipus = TIPUS_DE_PERFIL.has(perfil.tipus) ? perfil.tipus
    : (['empresa', 'ajuntament', 'city_hall'].includes(perfil.tipus) ? 'entitat' : 'persona');
  /* v1.2.28 · VER-9 (Onada 2) · La ruta, la pública (rutaPublicaDePerfil). */
  return {
    tipus, id, titol: text(perfil.nom || perfil.name), seccio: 'perfil', ruta: rutaPublicaDePerfil({ tipus: perfil.kind === 'city_hall' || perfil.tipus === 'ajuntament' || perfil.tipus === 'city_hall' ? 'ajuntament' : tipus, id }), autor: null,
    ...marcaDelProjecte({ tipus, id })
  };
}

/* La inversa exacta de rutaDePerfil: el prefix que ella escriu per a cada tipus.
   v1.2.28 · VER-9 (Onada 2) · Més /entitats/, l'àlies de /empresa/ (App.jsx). */
const TIPUS_DE_PREFIX = Object.freeze({ gent: 'persona', empresa: 'entitat', entitats: 'entitat', ajuntament: 'entitat', grup: 'grup', perfil: 'ia' });

/**
 * T63.2 · El descriptor d'un perfil a partir de la ruta que en fa rutaDePerfil
 * (/gent/:id, /empresa/:id, /grup/:id, /perfil/:id), o null si no n'és cap.
 * Només val per a rutes fetes amb rutaDePerfil (el directori): a la fitxa
 * pública el prefix és orientatiu i l'id pot ser un slug.
 * v1.2.28 · VER-9 (Onada 2) · I per a les rutes netes (/javillinares,
 * /socdepoble, /rentonar, /iaia): el descriptor de la seua identitat. La
 * `ruta` del descriptor és sempre la pública (objecteDePerfil).
 */
export function objecteDeRutaDePerfil(ruta, nom = '') {
  const neta = Object.keys(RUTES_CANONIQUES).find((clau) => RUTES_CANONIQUES[clau] === ruta);
  if (neta || ruta === RUTA_FITXA_IAIA) {
    const entitat = ENTITATS_SEED.find((e) => e.slug === neta);
    return objecteDePerfil(entitat ? { tipus: entitat.kind === 'group' ? 'grup' : 'entitat', id: entitat.id, nom }
      : { tipus: neta ? 'persona' : 'ia', id: neta ? PERSONA_PILOT.id : IAIA_ID, nom });
  }
  const trossos = /^\/(gent|empresa|entitats|grup|ajuntament|perfil)\/([^/?#]+)$/.exec(typeof ruta === 'string' ? ruta : '');
  if (!trossos) return null;
  let id;
  try { id = decodeURIComponent(trossos[2]); } catch { return null; }
  return objecteDePerfil({ tipus: TIPUS_DE_PREFIX[trossos[1]], ...(trossos[1] === 'ajuntament' ? { kind: 'city_hall' } : {}), id, nom });
}

/**
 * T43 (ordre del Mestre, 260928) · Connectar una fitxa de perfil (la pública
 * o la del directori): el seu descriptor i, per a una entitat o un grup,
 * `organitzacio=ID`, el paràmetre del lent d'administrar organitzacions.
 * Un sol camí per a la mateixa entitat, vinga d'on vinga. Sense id, null.
 */
export function rutaConnectarPerfil(perfil) {
  const objecte = objecteDePerfil(perfil);
  if (!objecte) return null;
  const organitzacio = objecte.tipus === 'entitat' || objecte.tipus === 'grup' ? objecte.id : null;
  return rutaConnectarObjecte(objecte, { organitzacio });
}

/** Ruta de Connectar amb tot el que la connexió necessita recordar (origen de la nota). */
export function rutaConnectar(item, sectionId) {
  return rutaConnectarObjecte(objecteDe(item, sectionId));
}

export const resolveItemPath = (item) => {
  if (!item) return null;

  if (item.type === 'page' && item.slug) {
    if (KNOWN_PAGE_SLUGS.has(item.slug)) {
      return PAGE_ROUTE_MAP[item.slug] || '/projecte';
    }
    return `/page/${encodeURIComponent(String(item.slug))}`;
  }

  /* v1.2.28 · VER-9 (Onada 2) · Un perfil, per la regla única
     (rutaPublicaDePerfil): /socdepoble, /javillinares o /rentonar abans que
     el prefix de la seua família. Els mateixos tipus que abans. */
  const type = String(item.type || '').toLowerCase();
  const tipus = ['agent', 'person', 'user', 'profile', 'gent'].includes(type) ? 'persona'
    : ['empresa', 'official', 'entitat', 'entity', 'organization'].includes(type) ? 'entitat'
      : ['ajuntament', 'cityhall', 'townhall'].includes(type) ? 'ajuntament'
        : ['grup', 'group'].includes(type) ? 'grup' : null;
  if (tipus) return rutaPublicaDePerfil({ tipus, id: String(item.id) });

  const sectionId = item?.sectionId;
  if (!sectionId || item?.id == null) return null;
  /* Onada 0.3 (Gauntlet 261016, M07; pla 261016_1530: «Qualsevol referència o
     enllaç a un poble ha de redirigir a la seua pàgina canònica
     /pobles/[slug]») · La foto d'un poble porta a l'article del poble, mai a
     /multimedia/town-<slug>: pel seu `article` (mediaContent.js ·
     fotosDelsPobles) o, en una fila vella sense article, pel prefix de l'id. */
  if (sectionId === 'multimedia') {
    const article = item.article;
    if (article?.sectionId === 'pobles' && article.id != null && String(article.id) !== '') return getSectionItemPath('pobles', article.id);
    const id = String(item.id);
    if (id.startsWith('town-') && id.length > 'town-'.length) return getSectionItemPath('pobles', id.slice('town-'.length));
  }
  return getSectionItemPath(sectionId, item.id);
};
