/* CX-2 · Contracte pur i neutral del directori consentit. No importa cap
   proveïdor, sessió o magatzem. Els permisos viuen al servidor autoritatiu. */
import { IAIA_ID } from './identitatsSeed.js';

export const CAMPS_PERFIL_DIRECTORI = Object.freeze(['tipus', 'id', 'usuari', 'nom', 'avatar', 'poble', 'lema', 'bio', 'emoticona', 'creat', 'publicat', 'esIA']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const error = () => Object.assign(new TypeError('El directori públic té una entrada o resposta invàlida.'), { code: 'DIRECTORI_INVALID' });
const pla = v => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
function dades(v, claus) {
  if (!pla(v)) throw error();
  const copia = Object.create(null);
  for (const clau of Reflect.ownKeys(v)) {
    if (typeof clau !== 'string' || !claus.includes(clau)) throw error();
    const d = Object.getOwnPropertyDescriptor(v, clau);
    if (!d || !Object.hasOwn(d, 'value')) throw error();
    copia[clau] = d.value;
  }
  return copia;
}
const text = (v, limit) => {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string' || v.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) throw error();
  return v;
};
const plega = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
function identitat(id, username, nom) {
  if (typeof id !== 'string' || !UUID.test(id) || id.toLowerCase() === IAIA_ID.toLowerCase()
    || typeof username !== 'string' || !USERNAME.test(username) || /^veina(?:-[0-9a-f]+)?$/.test(username)
    || username.startsWith('baixa-') || ['usuari', 'user', 'anonymous', 'anonim', 'anonima'].includes(username)
    || !nom.trim() || /^(?:vei\s*\/?\s*na|vei|veina|usuari(?:a|o)?|user|unknown|foraster(?:a)?|anonymous|anonim(?:a)?|persona|sense nom)(?:\s+\d+)?$/.test(plega(nom))) throw error();
}
const ordre = (a,b) => a.username < b.username ? -1 : a.username > b.username ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
export function capturaConsultaPerfilsPublics(opcions = {}) {
  const o = dades(opcions, ['limit', 'cursor', 'cerca', 'signal']);
  const limit = o.limit === undefined ? 24 : o.limit;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw error();
  const cerca = o.cerca === undefined || o.cerca === null ? null : text(o.cerca, 120).trim() || null;
  let despres = null;
  if (o.cursor !== undefined && o.cursor !== null) {
    if (typeof o.cursor !== 'string' || !o.cursor || o.cursor.length > 1024) throw error();
    let parsed;
    try { parsed = JSON.parse(decodeURIComponent(o.cursor)); } catch { throw error(); }
    const c = dades(parsed, ['v', 'username', 'id', 'cerca']);
    if (c.v !== 1 || c.cerca !== cerca || Object.keys(c).length !== 4) throw error();
    identitat(c.id, c.username, 'Cursor de persona pública');
    despres = Object.freeze({ username: c.username, id: c.id.toLowerCase() });
  }
  const signal = o.signal;
  if (signal !== undefined && (!signal || typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function')) throw error();
  if (signal?.aborted) throw new DOMException('Operació cancel·lada.', 'AbortError');
  return Object.freeze({ limit, cerca, despres, signal });
}
export const paginaPerfilsBuida = () => ({ elements: [], complete: true, nextCursor: null });
const COLUMNES_RPC = ['id', 'full_name', 'username', 'avatar_url', 'town_name', 'lema', 'bio', 'icon', 'created_at'];
/* Cap spread de la fila remota. Els camps aliens es descarten sense llegir
   els seus valors/getters: un correu nou mai es convertix en dada pública. */
function filaPublica(fila) {
  if (!pla(fila)) throw error();
  const f = Object.create(null);
  for (const clau of COLUMNES_RPC) {
    const d = Object.getOwnPropertyDescriptor(fila, clau);
    if (d && !Object.hasOwn(d, 'value')) throw error();
    f[clau] = d?.value;
  }
  const nom = text(f.full_name, 500);
  identitat(f.id, f.username, nom);
  for (const clau of ['is_public', 'baixa_demanada_at', 'consentiment_rgpd_at']) {
    const d = Object.getOwnPropertyDescriptor(fila, clau);
    if (d && (!Object.hasOwn(d, 'value') || (clau === 'is_public' ? d.value !== true : clau === 'baixa_demanada_at' ? d.value != null : d.value == null))) throw error();
  }
  const creat = text(f.created_at, 80) || null;
  if (creat !== null && !Number.isFinite(Date.parse(creat))) throw error();
  return { tipus: 'persona', id: f.id.toLowerCase(), usuari: f.username, nom, avatar: text(f.avatar_url, 2000),
    poble: text(f.town_name, 500), lema: text(f.lema, 2000), bio: text(f.bio, 20000), emoticona: text(f.icon, 80), creat,
    publicat: true, esIA: false };
}
export function paginaPerfilsDeFiles(files, consulta) {
  if (!Array.isArray(files) || files.length > consulta.limit + 1) throw error();
  const elements = files.map(filaPublica);
  let anterior = consulta.despres;
  for (const perfil of elements) {
    const actual = { username: perfil.usuari, id: perfil.id };
    if (anterior && ordre(anterior, actual) >= 0) throw error();
    anterior = actual;
  }
  const complete = elements.length <= consulta.limit;
  const visibles = elements.slice(0, consulta.limit);
  const ultim = visibles.at(-1);
  const nextCursor = complete ? null : encodeURIComponent(JSON.stringify({ v: 1, username: ultim.usuari, id: ultim.id, cerca: consulta.cerca }));
  return { elements: visibles, complete, nextCursor };
}
export function fallesPaginaPerfilsPublics(pagina) {
  try {
    const p = dades(pagina, ['elements', 'complete', 'nextCursor']);
    if (!Array.isArray(p.elements) || p.elements.length > 50 || typeof p.complete !== 'boolean'
      || p.complete !== (p.nextCursor === null)) throw error();
    let anterior = null;
    for (const perfil of p.elements) {
      const f = dades(perfil, CAMPS_PERFIL_DIRECTORI);
      if (Object.keys(f).length !== CAMPS_PERFIL_DIRECTORI.length || f.tipus !== 'persona' || f.publicat !== true || f.esIA !== false) throw error();
      identitat(f.id, f.usuari, text(f.nom, 500));
      for (const [k,n] of [['avatar',2000],['poble',500],['lema',2000],['bio',20000],['emoticona',80]]) if (typeof f[k] !== 'string') throw error(); else text(f[k],n);
      if (f.creat !== null && (typeof f.creat !== 'string' || f.creat.length > 80 || !Number.isFinite(Date.parse(f.creat)))) throw error();
      const actual = { username: f.usuari, id: f.id };
      if (anterior && ordre(anterior, actual) >= 0) throw error();
      anterior = actual;
    }
    if (!p.complete) {
      const q = capturaConsultaPerfilsPublics({ cursor: p.nextCursor, cerca: JSON.parse(decodeURIComponent(p.nextCursor)).cerca });
      if (!anterior || ordre(anterior, q.despres) !== 0) throw error();
    }
    return [];
  } catch { return ['cal una pàgina de persones públiques amb cursor coherent i sense camps privats']; }
}
