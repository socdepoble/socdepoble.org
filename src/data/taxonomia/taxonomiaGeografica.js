/**
 * taxonomiaGeografica.js — IDEA-360 (v1.2.26 · Taxonomia Geogràfica en text pla
 * clicable centrat de 4 nivells + pàgines de comarca i paratges).
 *
 * Nivells:
 *   1. Xarxa de Pobles → /pobles
 *   2. Demarcació (Comarques d'Alacant / València / Castelló) → /pobles?provincia=<id>
 *   3. Comarca (ex. L'Alacantí, El Comtat, L'Alcoià) → /comarca/<slug>
 *   4. Poble (ex. La Torre de les Maçanes, Xixona) → /pobles/<slug>
 *   5. Paratge / muntanya / lloc singular → pàgina pròpia si en té, o /mapa?paratge=<slug>
 */
import { DEMARCACIONS, comarcaDelPoble, provinciaDelPoble, rutaTerritorial } from '../../sections/pobles/territoriDelPoble.js';
import { slugDelPoble } from '../../sections/pobles/nomsDelPoble.js';
import { ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG, ENTITATS_SEED } from '../identitatsSeed.js';
import { ID_PAGINA_NODE_ZERO, esPublicacioMacMiniNodeZero } from './identitatNodeZero.js';

export const RUTA_XARXA_DE_POBLES = '/pobles';

const ALIES_SLUG_POBLE = Object.freeze({
  muro: 'muro-d-alcoi',
  'muro-del-comtat': 'muro-d-alcoi',
});

function canonitzaSlugPoble(slugBrut) {
  const s = slugDelPoble(slugBrut);
  if (!s) return null;
  return Object.hasOwn(ALIES_SLUG_POBLE, s) ? ALIES_SLUG_POBLE[s] : s;
}

const IDS_ENTITAT_PROJECTE = new Set([
  ENTITAT_PILOT_ID,
  ENTITAT_PILOT_SLUG,
  ...ENTITATS_SEED.filter((e) => e.id === ENTITAT_PILOT_ID).flatMap((e) => e.alies || []),
].map(String));

const COMARCA_DE_POBLE_CONEGUT = Object.freeze({
  'la-torre-de-les-macanes': "L'Alacantí",
  'xixona': "L'Alacantí",
  'muro-d-alcoi': 'El Comtat',
  'muro': 'El Comtat',
  'alcoleja': 'El Comtat',
  'balones': 'El Comtat',
  'benillup': 'El Comtat',
  'benimassot': 'El Comtat',
  'fageca': 'El Comtat',
  'famorca': 'El Comtat',
  'gorga': 'El Comtat',
  'millena': 'El Comtat',
  'planes': 'El Comtat',
  'quatretondeta': 'El Comtat',
  'tollos': 'El Comtat',
  'penaguila': "L'Alcoià",
  'benifallim': "L'Alcoià",
  'tibi': "L'Alcoià",
  'sella': 'La Marina Baixa',
  'orxeta': 'La Marina Baixa',
  'relleu': 'La Marina Baixa',
  'callosa-d-en-sarria': 'La Marina Baixa',
  'castell-de-castells': 'La Marina Alta',
  'la-vall-d-alcala': 'La Marina Alta',
  'la-vall-de-gallinera': 'La Marina Alta',
  'la-vall-d-ebo': 'La Marina Alta',
  'l-atzubia': 'La Marina Alta',
  'pego': 'La Marina Alta',
  'tormos': 'La Marina Alta',
});

function esProducteMercat(item) {
  return Boolean(item && (item.type === 'product' || item.type === 'market' || item.section === 'mercat'));
}

function esProducteDelProjecte(item) {
  if (!item || typeof item !== 'object') return false;
  const entitatId = item.author_org_id ?? item.authorOrgId ?? item.author_entity_id ?? null;
  if (entitatId != null && IDS_ENTITAT_PROJECTE.has(String(entitatId))) return true;
  if (String(item.id || '') === 'samarreta-socdepoble') return true;
  if (!entitatId && !item.ownerUserId && !item.owner_user_id && !item.author_user_id && !item.author_id) {
    const autor = String(item.author_name || item.seller || '').trim();
    if (autor === 'Sóc de Poble' || autor === '@Sóc de Poble') return true;
  }
  return false;
}

/* IDEA-394 (v1.2.27 · G27-7) + correccions del Mestre (261201 · 17:45 CET) · Regla «Xarxa de Pobles» per a pàgines de
   Sistema i Biblioteques multipoble (sense comarques on les ha llevat el Mestre). */
export const GEOGRAFIA_DEFECTE_PAGINES_SISTEMA = Object.freeze({
  receptes: Object.freeze({ xarxa: Object.freeze(['Xarxa de Pobles']), comarques: Object.freeze(['El Comtat']) }),
  herbari: Object.freeze({ xarxa: Object.freeze(['Xarxa de Pobles']) }),
  'arbres-monumentals': Object.freeze({ xarxa: Object.freeze(['Xarxa de Pobles']), pobles: Object.freeze(['La Torre de les Maçanes']) }),
  'banc-de-llavors': Object.freeze({ xarxa: Object.freeze(['Xarxa de Pobles']) }),
  'rutes-de-poble': Object.freeze({ xarxa: Object.freeze(['Xarxa de Pobles']) }),
  'node-zero': Object.freeze({ pobles: Object.freeze(['La Torre de les Maçanes']) }),
  'anatomia-rural': Object.freeze({ pobles: Object.freeze(['La Torre de les Maçanes']), paratges: Object.freeze(['Pou de neu']) })
});

export function rutaDeComarca(nomOSlug) {
  const slug = slugDelPoble(nomOSlug);
  return slug ? `/comarca/${encodeURIComponent(slug)}` : null;
}

export function rutaDeParatge(paratge) {
  if (!paratge) return null;
  if (typeof paratge === 'object') {
    if (typeof paratge.href === 'string' && paratge.href.startsWith('/')) return paratge.href;
    const nom = typeof paratge.nom === 'string' ? paratge.nom.trim() : '';
    const slug = slugDelPoble(paratge.slug || nom);
    return slug ? `/mapa?paratge=${encodeURIComponent(slug)}${nom ? `&lloc=${encodeURIComponent(nom)}` : ''}` : null;
  }
  const nom = String(paratge).trim();
  const slug = slugDelPoble(nom);
  return slug ? `/mapa?paratge=${encodeURIComponent(slug)}&lloc=${encodeURIComponent(nom)}` : null;
}

function trobaDemarcacio(valor) {
  const clau = slugDelPoble(valor);
  if (!clau) return null;
  return DEMARCACIONS.find((d) =>
    d.id === clau
    || slugDelPoble(d.nom) === clau
    || slugDelPoble(d.etiqueta) === clau
  ) || null;
}

function trobaPoble(valor, towns = []) {
  const clau = slugDelPoble(valor);
  if (!clau || !Array.isArray(towns)) return null;
  return towns.find((t) =>
    t && (
      slugDelPoble(t.id) === clau
      || slugDelPoble(t.slug) === clau
      || slugDelPoble(t.title) === clau
      || slugDelPoble(t.name) === clau
      || (Array.isArray(t.alies) && t.alies.some((a) => slugDelPoble(a) === clau))
      || (Array.isArray(t.aliesRuta) && t.aliesRuta.some((a) => slugDelPoble(a) === clau))
    )
  ) || null;
}

/**
 * Resol una comarca per slug sobre la llista de pobles del sistema (`towns`).
 * Torna `{ slug, nom, demarcacio, pobles }` o `null` si no existix cap coincidència.
 */
export function resolComarcaPerSlug(slugCru, towns = []) {
  const slug = slugDelPoble(slugCru);
  if (!slug || !Array.isArray(towns)) return null;
  const pobles = towns
    .filter((p) => p && comarcaDelPoble(p) === slug)
    .sort((a, b) => String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''), 'ca'));
  if (!pobles.length) return null;
  const nom = pobles[0].comarca;
  const provId = provinciaDelPoble(pobles[0]);
  const demarcacio = DEMARCACIONS.find((d) => d.id === provId) || null;
  return { slug, nom, demarcacio, pobles };
}

function clauGeografiaDefecte(item) {
  if (!item || typeof item !== 'object') return null;
  if (typeof item.id === 'string' && Object.hasOwn(GEOGRAFIA_DEFECTE_PAGINES_SISTEMA, item.id)) {
    return item.id;
  }
  /* Gauntlet v1.2.30 UTMR-06 · La publicació oficial del Node 0, per identitat (la mateixa porta que la
     projecció), mai per subcadena del títol: un veí que en parla no rep La Torre de les Maçanes. */
  return esPublicacioMacMiniNodeZero(item) ? ID_PAGINA_NODE_ZERO : null;
}

/**
 * Llista tots els elements territorials clicables d'un element (publicació, acte,
 * producte, pàgina o overlay `C26-3`), sense duplicats i en ordre jeràrquic:
 * Xarxa → Demarcació → Comarques → Pobles → Paratges.
 */
export function elementsTerritorialsDe(item, towns = [], overlayGeografia = null) {
  const clauSistema = clauGeografiaDefecte(item);
  const geoDefecte = clauSistema ? GEOGRAFIA_DEFECTE_PAGINES_SISTEMA[clauSistema] : null;
  const geo = overlayGeografia && typeof overlayGeografia === 'object'
    ? overlayGeografia
    : (item?.geografia || geoDefecte || null);
  const entrades = [];
  const vistos = new Set();
  const afig = (clau, text, href, nivell) => {
    const nom = typeof text === 'string' ? text.trim() : '';
    if (!nom || !href) return;
    const id = `${nivell}:${slugDelPoble(clau || nom)}`;
    if (vistos.has(id)) return;
    vistos.add(id);
    entrades.push({ id, text: nom, href, nivell });
  };

  if (geo) {
    for (const x of geo.xarxa || []) afig(x, x, RUTA_XARXA_DE_POBLES, 'xarxa');
    for (const d of geo.demarcacions || []) {
      const dem = trobaDemarcacio(d);
      afig(dem?.id || d, dem?.etiqueta || d, dem ? rutaTerritorial(dem.id) : RUTA_XARXA_DE_POBLES, 'demarcacio');
    }
    for (const c of geo.comarques || []) {
      const href = rutaDeComarca(c);
      if (href) afig(c, c, href, 'comarca');
    }
    for (const p of geo.pobles || []) {
      const fitxa = trobaPoble(p, towns);
      const slug = fitxa?.id || fitxa?.slug || slugDelPoble(p);
      const nom = fitxa?.title || fitxa?.name || p;
      if (slug) afig(slug, nom, `/pobles/${encodeURIComponent(slug)}`, 'poble');
    }
    for (const par of geo.paratges || []) {
      const nom = typeof par === 'object' ? par.nom : par;
      const href = rutaDeParatge(par);
      if (href) afig(nom, nom, href, 'paratge');
    }
    if (entrades.length > 0) return entrades;
  }

  if (!item || typeof item !== 'object') return [];

  /* IDEA-448 (v1.2.29) · Geoetiquetes unificades de /mercat:
     · Producte institucional (@Sóc de Poble, ex. Samarreta): Xarxa de Pobles · La Torre de les Maçanes
     · Producte local (ex. Oli de La Torre): Comarca · Poble (L'Alacantí · La Torre de les Maçanes) */
  if (esProducteMercat(item)) {
    const candidats = [item.poble_id, item.town_name, item.population, item.author_location]
      .filter((v) => typeof v === 'string' && v.trim());
    const candidatPrincipal = candidats[0] || (esProducteDelProjecte(item) ? 'la-torre-de-les-macanes' : '');
    const fitxa = candidatPrincipal ? trobaPoble(candidatPrincipal, towns) : null;
    const slugPoble = fitxa?.id || fitxa?.slug || canonitzaSlugPoble(candidatPrincipal);
    const nomPoble = fitxa?.title || fitxa?.name || (
      slugPoble === 'la-torre-de-les-macanes' ? 'La Torre de les Maçanes'
        : slugPoble === 'muro-d-alcoi' ? "Muro d'Alcoi"
          : candidatPrincipal
    );
    if (esProducteDelProjecte(item)) {
      afig('xarxa-de-pobles', 'Xarxa de Pobles', RUTA_XARXA_DE_POBLES, 'xarxa');
      if (slugPoble && nomPoble) {
        afig(slugPoble, nomPoble, `/pobles/${encodeURIComponent(slugPoble)}`, 'poble');
      }
      return entrades;
    }
    if (!slugPoble || !nomPoble) return [];
    const comarca = fitxa?.comarca
      || (typeof item.comarca === 'string' && item.comarca.trim() ? item.comarca.trim() : null)
      || (Object.hasOwn(COMARCA_DE_POBLE_CONEGUT, slugPoble) ? COMARCA_DE_POBLE_CONEGUT[slugPoble] : null);
    if (comarca) {
      const hrefComarca = rutaDeComarca(comarca);
      if (hrefComarca) afig(comarca, comarca, hrefComarca, 'comarca');
    }
    afig(slugPoble, nomPoble, `/pobles/${encodeURIComponent(slugPoble)}`, 'poble');
    return entrades;
  }

  const nomsPobles = [];
  if (Array.isArray(item.pobles_esmentats)) nomsPobles.push(...item.pobles_esmentats);
  if (Array.isArray(item.pobles)) nomsPobles.push(...item.pobles);
  for (const camp of [item.poble_id, item.town_name, item.population]) {
    if (typeof camp === 'string' && camp.trim()) nomsPobles.push(camp.trim());
  }

  const nomsComarques = [];
  if (Array.isArray(item.comarques)) nomsComarques.push(...item.comarques);
  if (typeof item.comarca === 'string' && item.comarca.trim()) nomsComarques.push(item.comarca.trim());

  const dem = trobaDemarcacio(item.provincia || item.demarcacio);
  const poblesResolts = [];
  for (const candidat of nomsPobles) {
    const fitxa = trobaPoble(candidat, towns);
    if (fitxa) {
      poblesResolts.push(fitxa);
      if (fitxa.comarca && nomsComarques.length === 0) nomsComarques.push(fitxa.comarca);
    } else if (typeof candidat === 'string' && candidat.trim() && !/^[0-9a-f-]{32,}$/i.test(candidat.trim())) {
      poblesResolts.push({ id: slugDelPoble(candidat), title: candidat.trim(), comarca: null, provincia: null });
    }
  }

  const teTerritori = Boolean(dem || nomsComarques.length > 0 || poblesResolts.length > 0 || (Array.isArray(item.paratges) && item.paratges.length > 0));
  if (!teTerritori) {
    if (item.isSystem === true || item._wikiMur === true) {
      afig('xarxa-de-pobles', 'Xarxa de Pobles', RUTA_XARXA_DE_POBLES, 'xarxa');
      return entrades;
    }
    return [];
  }

  const demResolta = dem || (poblesResolts[0]?.provincia ? trobaDemarcacio(poblesResolts[0].provincia) : null);
  if (demResolta) afig(demResolta.id, demResolta.etiqueta, rutaTerritorial(demResolta.id), 'demarcacio');
  for (const c of nomsComarques) {
    const href = rutaDeComarca(c);
    if (href) afig(c, c, href, 'comarca');
  }
  for (const fitxa of poblesResolts) {
    const slug = fitxa.id || fitxa.slug || slugDelPoble(fitxa.title || fitxa.name);
    const nom = fitxa.title || fitxa.name;
    if (slug && nom) afig(slug, nom, `/pobles/${encodeURIComponent(slug)}`, 'poble');
  }
  for (const par of Array.isArray(item.paratges) ? item.paratges : []) {
    const nom = typeof par === 'object' ? par.nom : par;
    const href = rutaDeParatge(par);
    if (href) afig(nom, nom, href, 'paratge');
  }
  return entrades;
}
