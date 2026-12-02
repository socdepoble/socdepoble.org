/**
 * identitatNodeZero.js — Gauntlet v1.2.30 UTMR-06.
 *
 * L'ordre del Mestre (261201 · 22:31 CET) unifica la taxonomia de DUES peces concretes:
 * la pàgina de Sistema /page/node-zero i la publicació oficial /mur/node-zero-mac-mini-m4,
 * que signa l'entitat del projecte des d'app_content.feedPosts (la mateixa identitat que
 * tria tooling/seo/snapshot-opendata-public.mjs: id i author_entity_id). Les reconeix per
 * identitat tancada, mai pel títol ni pel slug: una publicació d'un veí que parla del
 * «Node 0 amb un Mac mini M4» conserva les seues etiquetes i el seu territori.
 *
 * Font única per a la projecció (projeccioTaxonomiaV27.js) i per al territori per defecte
 * (taxonomiaGeografica.js · clauGeografiaDefecte). Només importa el padró pilot, que el
 * territori ja importava.
 */
import { ENTITAT_PILOT_ID, entitatSeed } from '../identitatsSeed.js';

export const ID_PAGINA_NODE_ZERO = 'node-zero';
export const ID_PUBLICACIO_NODE_ZERO = 'node-zero-mac-mini-m4';

/* Qui signa, en l'ordre d'autorDe (config/navigation.js): l'entitat pilot per qualsevol dels seus àlies. */
function signaLEntitatDelProjecte(item) {
  const entitat = item.author_org_id ?? item.authorOrgId ?? item.author_entity_id ?? null;
  return entitat != null && String(entitat) !== '' && entitatSeed(entitat)?.id === ENTITAT_PILOT_ID;
}

export function esPublicacioMacMiniNodeZero(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.id === ID_PAGINA_NODE_ZERO) return item.isSystem === true;
  return item.id === ID_PUBLICACIO_NODE_ZERO && signaLEntitatDelProjecte(item);
}
