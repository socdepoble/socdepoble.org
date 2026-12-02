/**
 * atribucioImatgeSistema.js — IDEA-457 (v1.2.29 · Llei d'Unió 1:1 Imatge-Autor-Copyright).
 *
 * Regles canòniques ordenades pel Mestre Javi (29/11/2026):
 *   1. Quan es mostra una fotografia d'un autor humà o extern conegut (Wikimedia Commons,
 *      USDA, GBIF, fotògraf municipal o veïnal), el copyright sota l'H1 / targeta MAI pot
 *      dir «Nano Banana» ni «Fet per la IAIA»: ha de mostrar l'autor i la seua llicència
 *      o l'atribució editorial neutra quan no hi ha fotògraf individual declarat.
 *   2. Quan la imatge mostrada és creada pel Nano Banana / IAIA, es mostra COPYRIGHT_SDP.
 *   3. Quan la imatge és generada pel Node 0, es mostra explícitament «Fet pel Node 0».
 *   4. Neteja el boilerplate anglés cru de Wikimedia Commons («No machine-readable author
 *      provided. X assumed...») en temps lineal O(N) amb cota d'entrada estricta.
 */
import { classificaCamiMitja } from '../data/backendProtocolPublic.js';
import {
  COPYRIGHT_NODE_ZERO,
  COPYRIGHT_SDP,
  COPYRIGHT_SDP_EDITORIAL,
  COPYRIGHT_VIQUIPEDIA,
} from '../sections/text/pageContent.dretsPatrimoni.js';

const MAX_INPUT_CREDIT = 2048;
const HOSTS_WIKIMEDIA_COMMONS = new Set([
  'commons.wikimedia.org',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);
const HOSTS_MINIATURES_COMMONS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);

const RE_HTML_TAGS_BOUNDED = /<[^>]{0,512}>/gu;
const RE_COMMONS_ASSUMED = /^No machine-readable author provided\.\s*([^\n(]{1,160}?)\s+assumed(?:\s*\([^)\n]{0,120}\))?\.?$/iu;
const RE_COMMONS_INLINE_ASSUMED = /No machine-readable author provided\.\s*([^\n(]{1,160}?)\s+assumed(?:\s*\([^)\n]{0,120}\))?\./giu;
const RE_NODE0_SRC = /(?:\/lamines(?:-node0|-botaniques)?\/|[-_/]node[-_]?0[-_./])/iu;
const RE_AUTOR_PLACEHOLDER = /^(?:no\s+rights\s+reserved|unknown(?:\s+author)?|author\s+unknown|n\/a|-)$/iu;
const ENTITATS_AUTORIA = Object.freeze({
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
});

function desentitzaAutoria(text) {
  if (!text.includes('&')) return text;
  return text.replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/giu, (sencera, dec, hex, nom) => {
    if (nom) {
      const clau = nom.toLowerCase();
      return Object.hasOwn(ENTITATS_AUTORIA, clau) ? ENTITATS_AUTORIA[clau] : sencera;
    }
    const codi = dec ? Number.parseInt(dec, 10) : Number.parseInt(hex, 16);
    if (!Number.isFinite(codi) || codi <= 31 || (codi >= 0x7f && codi <= 0x9f) || codi > 0x10ffff) return '';
    try {
      return String.fromCodePoint(codi);
    } catch {
      return '';
    }
  });
}

const RE_FOTO_O_SISTEMA_LOCAL = new RegExp(
  [
    '\\/assets\\/system\\/',
    '\\/assets\\/towns\\/',
    '\\/assets\\/arbres-monumentals\\/',
    '\\/assets\\/uploads\\/poble\\/',
    '\\/assets\\/uploads\\/ajuntament\\/[^/]+\\/avatar\\/',
    '\\/assets\\/img\\/(?:pi-pla-verd|que-es-socdepoble-)',
    '\\/assets\\/events\\/(?!nano_)',
    // T25 (KIT_G21) · també la bessona .webp dels quatre retrats de la IAIA.
    '\\/assets\\/fotos\\/(?!(?:carla-soriano|el-viatjant|iaia-maria|sultan)\\.(?:png|webp)$)',
    '\\/assets\\/uploads\\/patrimoni\\/(?:pou-neu-rentonar-|que-dinem-portada-original-)',
    '\\/assets\\/uploads\\/empresa\\/soc-de-poble\\/mercat\\/samarreta-soc-de-poble\\/(?:02-samarreta|08-javi-llinares|samarreta-socdepoble-verd)',
  ].join('|'),
  'iu'
);

const RE_MITJA_USUARI_O_REMOT = /^(?:sdp-media:\/\/|blob:|data:image\/)|^https?:\/\/socdepoble\.(?:cat|org)\/media\//iu;

function esCamiMitjaProveidor(src) {
  const cami = camiNetDImatge(src);
  if (classificaCamiMitja(cami) !== null) return true;
  if (/^https?:\/\//iu.test(cami)) {
    try {
      return classificaCamiMitja(new URL(cami).pathname) !== null;
    } catch {
      return false;
    }
  }
  return false;
}

function camiNetDImatge(src) {
  if (typeof src !== 'string') return '';
  return src.trim().split(/[?#]/)[0];
}

export function netejaAutoriaExterna(valor) {
  if (typeof valor !== 'string') return '';
  const tallat = valor.length > MAX_INPUT_CREDIT ? valor.slice(0, MAX_INPUT_CREDIT) : valor;
  let net = desentitzaAutoria(tallat.replace(RE_HTML_TAGS_BOUNDED, ' '))
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!net || RE_AUTOR_PLACEHOLDER.test(net)) return '';
  const m = RE_COMMONS_ASSUMED.exec(net);
  if (m && m[1]) {
    net = m[1].trim();
  }
  if (!net || RE_AUTOR_PLACEHOLDER.test(net)) return '';
  return net.length > 220 ? `${net.slice(0, 217).trim()}…` : net;
}

export function netejaCreditVisibleCommons(creditText) {
  if (typeof creditText !== 'string' || !creditText.trim()) return creditText;
  const tallat = creditText.length > MAX_INPUT_CREDIT ? creditText.slice(0, MAX_INPUT_CREDIT) : creditText;
  return tallat
    .replace(RE_COMMONS_INLINE_ASSUMED, (_tot, autor) => `${String(autor).trim()} (atribuït a Commons)`)
    .replace(/\(Public domain\)/giu, '(Domini públic)');
}

export function normalitzaLlicenciaImatge(valor) {
  if (typeof valor !== 'string') return '';
  const tallat = valor.length > 512 ? valor.slice(0, 512) : valor;
  const net = tallat.replace(/\s+/gu, ' ').trim();
  if (!net) return '';
  if (/^(?:public\s+domain|pd|pdm\b.*)$/iu.test(net)) return 'Domini públic';
  if (/^cc0(?:\s+1\.0)?$/iu.test(net)) return 'CC0 1.0';
  return net;
}

export function esFontWikimediaCommons(urlValor) {
  if (typeof urlValor !== 'string' || !urlValor.trim()) return false;
  try {
    const parsed = new URL(urlValor.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    return HOSTS_WIKIMEDIA_COMMONS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function urlMiniaturaBotanicaSegura(valor, { permetOriginalCommons = false } = {}) {
  if (typeof valor !== 'string') return '';
  const net = valor.trim();
  if (!net) return '';
  if (net.startsWith('/') && !net.startsWith('//')) {
    if (/[%\\]/.test(net)) return '';
    const segments = net.split(/[?#]/)[0].split('/');
    if (segments.some((s) => s === '.' || s === '..')) return '';
    return net;
  }
  try {
    const parsed = new URL(net);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    if (!HOSTS_MINIATURES_COMMONS.has(host)) return '';
    if (parsed.pathname.startsWith('/wikipedia/commons/thumb/')) return parsed.href;
    if (
      permetOriginalCommons
      && host === 'upload.wikimedia.org'
      && /^\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/[^\s"'<>\\]+$/iu.test(parsed.pathname)
      && !/\.svgz?$/iu.test(parsed.pathname)
    ) {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function esImatgeNoIaia(src) {
  if (typeof src !== 'string') return false;
  const net = src.trim();
  if (!net) return false;
  const cami = camiNetDImatge(net);
  if (esFontWikimediaCommons(net)) return true;
  if (RE_MITJA_USUARI_O_REMOT.test(net) || esCamiMitjaProveidor(net) || RE_FOTO_O_SISTEMA_LOCAL.test(cami)) return true;
  if (/^https?:\/\//iu.test(net) && !/\/assets\//iu.test(cami)) return true;
  return false;
}

export function esImatgeDelNodeZero(itemOSrc) {
  if (!itemOSrc) return false;
  if (typeof itemOSrc === 'string') return RE_NODE0_SRC.test(itemOSrc);
  if (itemOSrc.origen === 'node0' || itemOSrc.esRecreacio === true || itemOSrc.tipusImatge === 'recreacio-auditada') {
    return true;
  }
  const autor = String(itemOSrc.autoria || itemOSrc.autor || '').trim();
  if (/\bnode\s*0\b/iu.test(autor)) return true;
  const src = String(itemOSrc.src || itemOSrc.image_url || itemOSrc.image || '').trim();
  return RE_NODE0_SRC.test(src);
}

export function formataCreditImatge({
  autor = '',
  llicencia = '',
  urlOrigen = '',
  src = '',
  esNode0 = false,
  dretsText = null,
  inclouDretsText = false,
} = {}) {
  const autorNet = netejaAutoriaExterna(autor);
  const llicNet = normalitzaLlicenciaImatge(llicencia);

  if (esNode0 || esImatgeDelNodeZero(src)) {
    const teAutorFontExterna = Boolean(autorNet && !/^node\s*0$/iu.test(autorNet));
    const teLlicenciaNoCc0 = Boolean(llicNet && llicNet !== 'CC0 1.0');
    if (teAutorFontExterna || teLlicenciaNoCc0) {
      const capNode0 = teAutorFontExterna
        ? `Recreació Node 0 a partir de: ${autorNet}${llicNet ? ` · ${llicNet}` : ''}`
        : `Recreació Node 0 · ${llicNet}`;
      return inclouDretsText && dretsText ? `${capNode0} · Text: ${dretsText}` : capNode0;
    }
    return inclouDretsText && dretsText
      ? `Imatge: ${COPYRIGHT_NODE_ZERO} · Text: ${dretsText}`
      : COPYRIGHT_NODE_ZERO;
  }

  const deCommons = esFontWikimediaCommons(urlOrigen) || esFontWikimediaCommons(src);

  if (autorNet || llicNet) {
    const parts = [];
    if (llicNet) parts.push(llicNet);
    if (deCommons && !/wikimedia|commons/iu.test(`${autorNet} ${llicNet}`)) {
      parts.push('Wikimedia Commons');
    }
    if (inclouDretsText && dretsText) {
      const detall = parts.length ? ` (${parts.join(' · ')})` : '';
      const cap = autorNet ? `Foto: ${autorNet}${detall}` : `Foto: ${parts.join(' · ')}`;
      return `${cap} · Text: ${dretsText}`;
    }
    const cua = parts.length ? ` · ${parts.join(' · ')}` : '';
    return autorNet ? `Foto: ${autorNet}${cua}` : `Foto: ${parts.join(' · ')}`;
  }

  return dretsText || COPYRIGHT_SDP_EDITORIAL;
}

function imatgePrincipalMostrada(item) {
  const propies = Array.isArray(item.images)
    ? item.images.find((u) => typeof u === 'string' && u.trim() && !/\/assets\/system\//iu.test(u))
    : '';
  return String(
    propies
    || item.image_url
    || item.image
    || item.cover_image
    || item.imageSrc
    || (Array.isArray(item.images) && item.images[0])
    || ''
  ).trim();
}

export function resolDretsElementAmbImatge(item, fallback = COPYRIGHT_SDP) {
  if (!item || typeof item !== 'object') return fallback;
  if (typeof item.copyright === 'string' && item.copyright.trim()) {
    return netejaCreditVisibleCommons(item.copyright.trim());
  }
  const src = imatgePrincipalMostrada(item);
  if (!src) return fallback;

  if (esImatgeDelNodeZero(item) || esImatgeDelNodeZero(src)) {
    return COPYRIGHT_NODE_ZERO;
  }
  const cami = camiNetDImatge(src);
  if (esFontWikimediaCommons(src) || /\/assets\/towns\//iu.test(cami)) {
    const autorDeclarat = String(item.autoria || item.autor || '').trim();
    const llicDeclarada = String(item.llicencia || '').trim();
    if (autorDeclarat || llicDeclarada) {
      return formataCreditImatge({
        autor: autorDeclarat,
        llicencia: llicDeclarada,
        urlOrigen: item.fontUrl || src,
        src,
        dretsText: COPYRIGHT_VIQUIPEDIA,
      });
    }
    return COPYRIGHT_VIQUIPEDIA;
  }
  if (/\/assets\/system\//iu.test(cami)) {
    return fallback;
  }
  if (esImatgeNoIaia(src)) {
    return COPYRIGHT_SDP_EDITORIAL;
  }
  return fallback;
}
