/**
 * atribucioImatgeSistema.js — IDEA-457 (v1.2.29 · Llei d'Unió 1:1 Imatge-Autor-Copyright).
 *
 * Regles canòniques ordenades pel Mestre Javi (29/11/2026):
 *   1. Quan es mostra una fotografia d'un autor humà o extern conegut (Wikimedia Commons,
 *      USDA, GBIF, fotògraf municipal o veïnal), el copyright sota l'H1 / targeta MAI pot
 *      dir «Nano Banana» ni «Fet per la IAIA»: ha de mostrar l'autor i la seua llicència.
 *   2. Quan la imatge és creada pel Nano Banana / IAIA, es mostra COPYRIGHT_SDP.
 *   3. Quan la imatge és generada pel Node 0, es mostra explícitament «Fet pel Node 0».
 *   4. Neteja el boilerplate anglés cru de Wikimedia Commons («No machine-readable author
 *      provided. X assumed...») sense inventar cap autoria.
 */
import {
  COPYRIGHT_NODE_ZERO,
  COPYRIGHT_SDP,
  COPYRIGHT_SDP_EDITORIAL,
} from '../sections/text/pageContent.dretsPatrimoni.js';

const RE_HTML_TAGS = /<[^>]*>/gu;
const RE_COMMONS_ASSUMED = /^No machine-readable author provided\.\s*([^.(]+?)\s+assumed(?:\s*\([^)]*\))?\.?$/iu;
const RE_COMMONS_INLINE_ASSUMED = /No machine-readable author provided\.\s*([^.(]+?)\s+assumed(?:\s*\([^)]*\))?\./giu;
const RE_NODE0_SRC = /(?:\/lamines(?:-node0|-botaniques)?\/|[-_/]node[-_]?0[-_./])/iu;

export function netejaAutoriaExterna(valor) {
  if (typeof valor !== 'string') return '';
  let net = valor
    .replace(RE_HTML_TAGS, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!net) return '';
  const m = RE_COMMONS_ASSUMED.exec(net);
  if (m && m[1]) {
    net = m[1].trim();
  }
  return net.length > 220 ? `${net.slice(0, 217).trim()}…` : net;
}

export function netejaCreditVisibleCommons(creditText) {
  if (typeof creditText !== 'string' || !creditText.trim()) return creditText;
  return creditText
    .replace(RE_COMMONS_INLINE_ASSUMED, (_tot, autor) => `${String(autor).trim()} (atribuït a Commons)`)
    .replace(/\(Public domain\)/giu, '(Domini públic)');
}

export function normalitzaLlicenciaImatge(valor) {
  if (typeof valor !== 'string') return '';
  const net = valor.replace(/\s+/gu, ' ').trim();
  if (!net) return '';
  if (/^(?:public\s+domain|pd|pdm\b.*)$/iu.test(net)) return 'Domini públic';
  if (/^cc0(?:\s+1\.0)?$/iu.test(net)) return 'CC0 1.0';
  return net;
}

export function esFontWikimediaCommons(urlValor) {
  if (typeof urlValor !== 'string' || !urlValor.trim()) return false;
  return /(?:commons\.wikimedia\.org|upload\.wikimedia\.org)/iu.test(urlValor);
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
  if (esNode0 || esImatgeDelNodeZero(src)) {
    return inclouDretsText && dretsText
      ? `Imatge: ${COPYRIGHT_NODE_ZERO} · Text: ${dretsText}`
      : COPYRIGHT_NODE_ZERO;
  }

  const autorNet = netejaAutoriaExterna(autor);
  const llicNet = normalitzaLlicenciaImatge(llicencia);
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

export function resolDretsElementAmbImatge(item, fallback = COPYRIGHT_SDP) {
  if (!item || typeof item !== 'object') return fallback;
  if (typeof item.copyright === 'string' && item.copyright.trim()) {
    return item.copyright;
  }
  const src = String(
    item.image_url || item.image || item.cover_image || item.imageSrc
    || (Array.isArray(item.images) && item.images[0]) || ''
  ).trim();

  if (esImatgeDelNodeZero(item) || esImatgeDelNodeZero(src)) {
    return COPYRIGHT_NODE_ZERO;
  }
  if (src === '/assets/uploads/brain/mac_mini_m4_1787721966622.jpg') {
    const signant = String(item.author_name || item.seller || 'Javi Llinares').trim();
    return `Foto: ${signant} · ${COPYRIGHT_SDP_EDITORIAL}`;
  }
  return fallback;
}
