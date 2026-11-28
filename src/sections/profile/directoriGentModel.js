/**
 * directoriGentModel.js — v1.2.28 · C3 (IDEA-403, VER-9 §2.3 i §4.3.3) · El model pur del directori viu de /perfil
 * («Gent i Entitats»): les files reals del port (listPublicOrganizations i listPublicProfiles) com a entrades de
 * targeta, amb la ruta canònica única, el tipus real de l'entitat (kind) i sense la IAIA. Sense React ni xarxa
 * (separat de ProfileSection.jsx per la puresa de Fast Refresh, com subnavigacioPoblesIGentModel.js).
 *
 * Filtres per tipus (?tipus=): '' o 'tots'; i les quatre classes DISJUNTES de les píndoles de C4 (IDEA-404): 'persona'
 * (Gent, àlies 'gent'), 'grup' (kind group), 'empresa' (kind company) i 'entitat' (kind entity o city_hall, i Sóc de
 * Poble encara que el padró diga company). 'ajuntament' (kind city_hall) es manté com a filtre fi, dins d'Entitats.
 * v1.2.28 · Integració C3 × C4 (decisió 2 de l'integrador) · La classificació té UNA sola font: classeDelDirectori i
 * CLASSE_DEL_KIND de pobles/subnavigacioPoblesIGentModel.js. Una organització sense kind declarat (o amb un de
 * desconegut) pren KIND_PER_DEFECTE, el de l'alta del padró ('company', src/data/organizations.js): és a Empreses.
 */
import { normalitzaUnicodeAmbLimit } from '../../utils/normalitzaUnicodeSegura.js';
import { rutaCanonicaDePerfil, rutaDePerfil } from '../../config/navigation.js';
import { clauPublicaDePerfil } from '../../config/metadadesDePerfil.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';
import { CLASSE_DEL_KIND, KIND_PER_DEFECTE, classeDelDirectori } from '../pobles/subnavigacioPoblesIGentModel.js';

export const TEXTOS_DIRECTORI_GENT = Object.freeze({
  ca: Object.freeze({
    cercaEtiqueta: 'Cerca al directori', cercaPlaceholder: 'Cerca per nom, poble o lema',
    error: 'No s’ha pogut carregar el directori', buit: 'Encara no hi ha ningú al directori públic.',
    senseResultats: 'Cap persona ni entitat del directori coincidix amb la cerca.',
    sensePersones: 'El directori de persones encara no està disponible en este servidor.',
    errorPersones: 'Ara mateix no es poden mostrar les persones del directori.',
    tipus: Object.freeze({ company: 'Empresa', entity: 'Entitat', group: 'Grup', city_hall: 'Ajuntament' })
  }),
  es: Object.freeze({
    cercaEtiqueta: 'Buscar en el directorio', cercaPlaceholder: 'Busca por nombre, pueblo o lema',
    error: 'No se ha podido cargar el directorio', buit: 'Todavía no hay nadie en el directorio público.',
    senseResultats: 'Ninguna persona ni entidad del directorio coincide con la búsqueda.',
    sensePersones: 'El directorio de personas todavía no está disponible en este servidor.',
    errorPersones: 'Ahora mismo no se pueden mostrar las personas del directorio.',
    tipus: Object.freeze({ company: 'Empresa', entity: 'Entidad', group: 'Grupo', city_hall: 'Ayuntamiento' })
  }),
  en: Object.freeze({
    cercaEtiqueta: 'Search the directory', cercaPlaceholder: 'Search by name, town or motto',
    error: 'The directory could not be loaded', buit: 'There is no one in the public directory yet.',
    senseResultats: 'No person or entity in the directory matches the search.',
    sensePersones: 'The people directory is not available on this server yet.',
    errorPersones: 'The people in the directory cannot be shown right now.',
    tipus: Object.freeze({ company: 'Company', entity: 'Entity', group: 'Group', city_hall: 'Town council' })
  }),
  eu: Object.freeze({
    cercaEtiqueta: 'Bilatu direktorioan', cercaPlaceholder: 'Bilatu izenaren, herriaren edo leloaren arabera',
    error: 'Ezin izan da direktorioa kargatu', buit: 'Oraindik ez dago inor direktorio publikoan.',
    senseResultats: 'Direktorioko pertsona edo entitaterik ez dator bat bilaketarekin.',
    sensePersones: 'Pertsonen direktorioa ez dago oraindik erabilgarri zerbitzari honetan.',
    errorPersones: 'Une honetan ezin dira direktorioko pertsonak erakutsi.',
    tipus: Object.freeze({ company: 'Enpresa', entity: 'Entitatea', group: 'Taldea', city_hall: 'Udala' })
  }),
  gl: Object.freeze({
    cercaEtiqueta: 'Buscar no directorio', cercaPlaceholder: 'Busca por nome, vila ou lema',
    error: 'Non se puido cargar o directorio', buit: 'Aínda non hai ninguén no directorio público.',
    senseResultats: 'Ningunha persoa nin entidade do directorio coincide coa busca.',
    sensePersones: 'O directorio de persoas aínda non está dispoñible neste servidor.',
    errorPersones: 'Agora mesmo non se poden amosar as persoas do directorio.',
    tipus: Object.freeze({ company: 'Empresa', entity: 'Entidade', group: 'Grupo', city_hall: 'Concello' })
  })
});

/** Els textos en la llengua de la interfície; qualsevol altra, en valencià (com la subnavegació). */
export function textosDelDirectoriGent(idioma = 'ca') {
  const codi = String(idioma || 'ca').toLowerCase().split('-')[0];
  return TEXTOS_DIRECTORI_GENT[Object.hasOwn(TEXTOS_DIRECTORI_GENT, codi) ? codi : 'ca'];
}

const FILTRES = Object.freeze({
  persona: 'persona', gent: 'persona', persones: 'persona',
  entitat: 'entitat', entitats: 'entitat',
  grup: 'grup', grups: 'grup', empresa: 'empresa', empreses: 'empresa', ajuntament: 'ajuntament', ajuntaments: 'ajuntament'
});
export const FILTRES_DEL_DIRECTORI = Object.freeze(['tots', 'persona', 'entitat', 'grup', 'empresa', 'ajuntament']);

/** El filtre canònic d'un valor de ?tipus= ('tots' si no n'és cap). */
export function filtreDelDirectori(valor) {
  const clau = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  return Object.hasOwn(FILTRES, clau) ? FILTRES[clau] : 'tots';
}

/** Si el filtre pot mostrar persones (i, per tant, si cal demanar-les). */
export const filtreAmbPersones = (filtre) => filtre === 'tots' || filtre === 'persona';

const textNet = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const plega = (valor) => normalitzaUnicodeAmbLimit(String(valor ?? ''), 'NFKD').replace(/\p{M}/gu, '')
  .replace(/[·‧∙]/g, '').toLowerCase();
const KINDS = Object.freeze(Object.keys(CLASSE_DEL_KIND));

/** La ruta canònica ÚNICA d'una fitxa: la neta d'una identitat del Mestre o la de la seua família. */
export function rutaDeLEntrada({ tipus, id, slug = null, kind = null }) {
  const perfil = { tipus, id, slug };
  return rutaCanonicaDePerfil(perfil) || rutaDePerfil(kind === 'city_hall' ? 'ajuntament' : tipus, clauPublicaDePerfil(perfil));
}

/** Una fila d'organization_directory com a entrada del directori, o null (sense id o sense nom). */
export function entradaDOrganitzacio(fila) {
  const id = fila?.id == null ? '' : String(fila.id).trim();
  const nom = textNet(fila?.name);
  if (!id || !nom) return null;
  const kind = KINDS.includes(fila.kind) ? fila.kind : KIND_PER_DEFECTE;
  const tipus = kind === 'group' ? 'grup' : 'entitat';
  const slug = textNet(fila.slug) || null;
  return {
    clau: `org:${id}`, tipus, kind, id, slug, nom, ruta: rutaDeLEntrada({ tipus, id, slug, kind }),
    avatar: textNet(fila.logo_url), hero: textNet(fila.hero_url), heroVideo: textNet(fila.hero_video_url),
    poble: textNet(fila.town_name), lema: textNet(fila.lema), bio: textNet(fila.description),
    fila: { created_at: fila.created_at ?? null, updated_at: fila.updated_at ?? null, town_name: fila.town_name ?? null }
  };
}

/** Una fila de listPublicProfiles com a entrada del directori, o null. Mai la IAIA (IDEA-403). */
export function entradaDePersona(fila) {
  const id = fila?.id == null ? '' : String(fila.id).trim();
  const nom = textNet(fila?.nom);
  if (!id || !nom || id === IAIA_ID) return null;
  /* Gauntlet v1.2.28 · `usuari`: el nom d'usuari públic (el @usuari de la fitxa), perquè el filtre del client case com
     el servidor (CX-1 també hi busca). No es pinta a la targeta. */
  return {
    clau: `persona:${id}`, tipus: 'persona', kind: null, id, slug: null, nom, usuari: textNet(fila.usuari), ruta: rutaDeLEntrada({ tipus: 'persona', id }),
    avatar: textNet(fila.avatar), hero: '', heroVideo: '', poble: textNet(fila.poble), lema: textNet(fila.lema),
    bio: textNet(fila.bio), fila: { created_at: fila.creat ?? null, town_name: fila.poble ?? null }
  };
}

/**
 * Les entrades del directori: primer les organitzacions (l'ordre del servidor, per nom) i després les persones
 * (per username i id), sense duplicats per ruta canònica (la persona pilot del paquet i el seu compte remot
 * són la mateixa fitxa: /javillinares) ni per clau. Un ordre estable: «Mostra més» només afig al final.
 */
export function entradesDelDirectori(organitzacions = [], persones = []) {
  const vistes = new Set();
  const entrades = [];
  const afig = (entrada) => {
    if (!entrada) return;
    const marca = entrada.ruta || entrada.clau;
    if (vistes.has(marca) || vistes.has(entrada.clau)) return;
    vistes.add(marca);
    vistes.add(entrada.clau);
    entrades.push(entrada);
  };
  for (const fila of Array.isArray(organitzacions) ? organitzacions : []) afig(entradaDOrganitzacio(fila));
  for (const fila of Array.isArray(persones) ? persones : []) afig(entradaDePersona(fila));
  return entrades;
}

/* Decisió 2 de l'integrador · Les classes de les píndoles són disjuntes i les dona classeDelDirectori (una sola font);
   'ajuntament' és el filtre fi del kind city_hall. */
const casaAmbElFiltre = (entrada, filtre) => {
  if (filtre === 'tots') return true;
  if (filtre === 'ajuntament') return entrada.kind === 'city_hall';
  return classeDelDirectori(entrada) === filtre;
};

/** Les entrades del filtre de tipus i de la consulta (cada paraula, plegada, al nom, al nom d'usuari d'una persona, al
 * poble, al lema o a la bio). */
export function filtraDirectori(entrades, { filtre = 'tots', consulta = '' } = {}) {
  const paraules = plega(consulta).split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
  return (Array.isArray(entrades) ? entrades : []).filter((entrada) => casaAmbElFiltre(entrada, filtre)
    && paraules.every((paraula) => [entrada.nom, entrada.usuari, entrada.poble, entrada.lema, entrada.bio].some((camp) => plega(camp).includes(paraula))));
}
