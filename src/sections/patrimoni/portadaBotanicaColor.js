/**
 * portadaBotanicaColor.js — IDEA-456 + IDEA-457 (v1.2.29 · Portada en color amb atribució 1:1 d'autor i llicència).
 *
 * Selecciona com a `heroImage` d'`UniversalPage` la fotografia verificada més viva i
 * acolorida disponible (prioritzant fotos reals en color del fruit, flor o planta viva
 * sobre làmines il·lustrades o monocromes), i en resol simultàniament el crèdit d'autor i
 * llicència real (Wikimedia Commons, USDA, Node 0 o Nano Banana) perquè el `copyright`
 * davall l'H1 estiga sempre unit 1:1 a la imatge mostrada.
 */
import { COPYRIGHT_SDP, COPYRIGHT_SDP_EDITORIAL } from '../text/pageContent.dretsPatrimoni.js';
import { PATRONS_IA } from '../multimedia/origenImatges.js';
import { esImatgeDelNodeZero, formataCreditImatge } from '../../utils/atribucioImatgeSistema.js';

const RE_MONOCROMA_O_LAMINA = /(?:plate|illustration|drawing|lamina|l[aà]mina|herbarium|specimen|gravat|sketch|monochrom|b[_-]?w\b|\.svg(?:$|\?))/iu;

function puntuacioFotoColor(foto) {
  if (!foto || typeof foto !== 'object') return -1;
  if (foto.aprovada === false) return -1;
  const url = String(foto.url_thumb_640 || foto.thumb_local || foto.src || '').trim();
  if (!url) return -1;
  const titol = String(foto.file_title || foto.titol || '').trim();
  const vista = String(foto.vista || foto.verificacio_visio?.vista || '').trim().toLowerCase();
  if (vista === 'lamina' || RE_MONOCROMA_O_LAMINA.test(titol) || RE_MONOCROMA_O_LAMINA.test(url)) {
    return 1;
  }
  if (vista === 'fruit_llavor') return 40;
  if (vista === 'flor_fulla') return 35;
  if (vista === 'habit') return 30;
  if (vista === 'llavor_seca') return 20;
  return 25;
}

function esIlustracioNano(src) {
  if (typeof src !== 'string' || !src.startsWith('/assets/')) return false;
  return PATRONS_IA.some((p) => p.test(src));
}

export function resolPortadaBotanicaColor({
  fotos = null,
  imatgesDoctorals = null,
  lamina = null,
  fallbackUrl = null,
  dretsText = null,
  inclouDretsText = false,
} = {}) {
  const llistaFotos = Array.isArray(fotos) ? fotos : [];
  let millorFoto = null;
  let millorUrl = '';
  let millorPunts = -1;

  for (const foto of llistaFotos) {
    const punts = puntuacioFotoColor(foto);
    if (punts > millorPunts) {
      const candUrl = String(foto.url_thumb_640 || foto.thumb_local || foto.src || '').trim();
      if (candUrl) {
        millorPunts = punts;
        millorUrl = candUrl;
        millorFoto = foto;
      }
    }
  }

  const triaFotoGuanyadora = (foto, src) => {
    const autor = String(foto?.autoria || foto?.autor || '').trim();
    const llicencia = String(foto?.llicencia || '').trim();
    const fontUrl = String(foto?.url_origen || foto?.urlOrigen || foto?.url_original || '').trim();
    const esNode0 = esImatgeDelNodeZero(foto) || esImatgeDelNodeZero(src);
    return {
      src,
      autor: autor || (esNode0 ? 'Node 0' : null),
      llicencia: llicencia || null,
      fontUrl: fontUrl || null,
      origen: esNode0 ? 'node0' : 'foto',
      copyright: formataCreditImatge({
        autor,
        llicencia,
        urlOrigen: fontUrl,
        src,
        esNode0,
        dretsText,
        inclouDretsText,
      }),
    };
  };

  if (millorUrl && millorPunts >= 10) {
    return triaFotoGuanyadora(millorFoto, millorUrl);
  }

  const docObj = Array.isArray(imatgesDoctorals) && imatgesDoctorals[0]?.src ? imatgesDoctorals[0] : null;
  if (docObj) {
    const docSrc = String(docObj.src).trim();
    if (docSrc) return triaFotoGuanyadora(docObj, docSrc);
  }

  const variantNode0 = Array.isArray(lamina?.variants)
    ? lamina.variants.find((v) => v && typeof v.src === 'string' && v.src.trim())
    : null;
  if (variantNode0) {
    const varSrc = variantNode0.src.trim();
    return triaFotoGuanyadora(
      {
        autoria: variantNode0.autor,
        llicencia: variantNode0.llicencia,
        url_origen: variantNode0.urlOrigen,
        tipusImatge: variantNode0.tipusImatge || 'recreacio-auditada',
      },
      varSrc
    );
  }

  if (millorUrl) {
    return triaFotoGuanyadora(millorFoto, millorUrl);
  }

  const reserva = typeof fallbackUrl === 'string' && fallbackUrl.trim() ? fallbackUrl.trim() : undefined;
  if (reserva) {
    if (esImatgeDelNodeZero(reserva) || Boolean(lamina?.imatgePrincipal && lamina.imatgePrincipal === reserva)) {
      return {
        src: reserva,
        autor: 'Node 0',
        llicencia: 'CC0 1.0',
        fontUrl: null,
        origen: 'node0',
        copyright: formataCreditImatge({ src: reserva, esNode0: true, dretsText, inclouDretsText }),
      };
    }
    if (esIlustracioNano(reserva)) {
      return {
        src: reserva,
        autor: 'IAIA i Nano Banana',
        llicencia: 'CC BY-NC-SA 4.0',
        fontUrl: null,
        origen: 'ia',
        copyright: COPYRIGHT_SDP,
      };
    }
    return {
      src: reserva,
      autor: null,
      llicencia: null,
      fontUrl: null,
      origen: 'foto',
      copyright: dretsText || COPYRIGHT_SDP_EDITORIAL,
    };
  }

  return {
    src: undefined,
    autor: null,
    llicencia: null,
    fontUrl: null,
    origen: null,
    copyright: dretsText || COPYRIGHT_SDP_EDITORIAL,
  };
}

export function triaPortadaBotanicaColor(opcions = {}) {
  return resolPortadaBotanicaColor(opcions).src;
}
