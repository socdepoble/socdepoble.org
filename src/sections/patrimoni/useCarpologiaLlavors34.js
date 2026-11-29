import { useEffect, useState } from 'react';
import { resolveAsset } from '../../config/assetResolver.js';

/**
 * useCarpologiaLlavors34.js — IDEA-418 Fase 2 + IDEA-456 (v1.2.29).
 *
 * Carrega a demanda (+0 B al nucli WP) el catàleg carpològic verificat de les
 * 34 espècies i 128 varietats del Banc de Llavors (`/data/llavorsUniversitari/carpologia34.json`),
 * amb `credentials: 'omit'`, immutabilitat profunda (`congelaProfund`), generació de cau
 * contra condicions de carrera i validació estricta del contracte.
 */
const cauDocument = new Map();
let generacioCau = 0;

const CODI_RE = /^L0(?:0[1-9]|[12]\d|3[0-4])$/;
const RE_COMMONS_PAGE = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s"'<>\\]+$/;
const RE_COMMONS_IMG = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^\s"'<>\\]+\/\d+px-[^\s"'<>\\]+|[0-9a-f]\/[0-9a-f]{2}\/[^\s"'<>\\]+)$/;
const RE_CC_URL = /^https:\/\/creativecommons\.org\/[^\s"'<>\\]+$/;
const RE_MIME_IMG = /^image\/(?:jpeg|png|webp|gif)$/;

const esObjecte = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const esText = (v) => typeof v === 'string' && v.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(v);

function congelaProfund(valor) {
  if (!valor || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) {
    for (const elem of valor) congelaProfund(elem);
    return Object.freeze(valor);
  }
  const copiaNeta = Object.create(null);
  for (const [k, v] of Object.entries(valor)) {
    copiaNeta[k] = congelaProfund(v);
  }
  return Object.freeze(copiaNeta);
}

function fotoCarpologicaValida(foto) {
  return esObjecte(foto)
    && esText(foto.titol_fitxer)
    && RE_COMMONS_PAGE.test(String(foto.url_pagina_commons || ''))
    && RE_COMMONS_IMG.test(String(foto.url_imatge || ''))
    && RE_MIME_IMG.test(String(foto.mime || ''))
    && esText(foto.llicencia)
    && RE_CC_URL.test(String(foto.llicencia_url || ''))
    && esText(foto.autoria)
    && /^[a-f0-9]{64}$/.test(String(foto.thumb_sha256 || ''));
}

function especieCarpologicaValida(esp, codi) {
  if (!esObjecte(esp) || esp.codi !== codi || !esText(esp.id_llavor) || !esText(esp.nom_cientific)) {
    return false;
  }
  const nat = esp.naturalesa_propagul;
  const morf = esp.morfologia_carpologica;
  const cons = esp.conservacio_i_reproduccio;
  const seg = esp.seguretat_alimentaria;
  if (
    !esObjecte(nat) || !esText(nat.etiqueta_llegible)
    || !esObjecte(morf) || !esText(morf.tipus_propagul) || !esText(morf.llarg_mostrar)
    || !esObjecte(cons) || !esText(cons.comportament_llegible) || !esText(cons.protocol_extraccio_i_assecat)
    || !esObjecte(seg) || !esText(seg.nota_us_culinari)
  ) {
    return false;
  }
  if (!Array.isArray(esp.fotos_llavor) || !esp.fotos_llavor.every(fotoCarpologicaValida)) {
    return false;
  }
  return true;
}

export function documentCarpologia34Valid(doc) {
  if (
    !esObjecte(doc)
    || doc.schema_version !== 'carpologia_llavors_34_v1229'
    || doc.total_especies !== 34
    || doc.total_entrades !== 128
    || !esObjecte(doc.entrades)
    || Object.keys(doc.entrades).length !== 128
    || !esObjecte(doc.especies)
    || Object.keys(doc.especies).length !== 34
  ) {
    return false;
  }
  for (const [codi, esp] of Object.entries(doc.especies)) {
    if (!CODI_RE.test(codi) || !especieCarpologicaValida(esp, codi)) return false;
  }
  for (const [, codi] of Object.entries(doc.entrades)) {
    if (!CODI_RE.test(codi) || !Object.hasOwn(doc.especies, codi)) return false;
  }
  return true;
}

function carregaDocumentCarpologia(url) {
  if (typeof globalThis.fetch !== 'function') return Promise.resolve(null);
  const genCaptura = generacioCau;
  if (!cauDocument.has(url)) {
    const promesa = globalThis.fetch(url, { credentials: 'omit' })
      .then((res) => (res && res.ok ? res.json() : Promise.reject(new Error('carpologia-no-disponible'))))
      .then((doc) => {
        if (!documentCarpologia34Valid(doc)) throw new Error('carpologia-invalida');
        const congelat = congelaProfund(doc);
        if (generacioCau === genCaptura) {
          cauDocument.set(url, Promise.resolve(congelat));
        }
        return congelat;
      })
      .catch(() => {
        if (generacioCau === genCaptura) cauDocument.delete(url);
        return null;
      });
    cauDocument.set(url, promesa);
  }
  return cauDocument.get(url);
}

export function carregaCarpologiaLlavors34(idVarietat) {
  if (typeof idVarietat !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(idVarietat)) {
    return Promise.resolve(null);
  }
  const url = resolveAsset('/data/llavorsUniversitari/carpologia34.json');
  return carregaDocumentCarpologia(url).then((doc) => {
    if (!doc || !Object.hasOwn(doc.entrades, idVarietat)) return null;
    const codi = doc.entrades[idVarietat];
    return Object.hasOwn(doc.especies, codi) ? doc.especies[codi] : null;
  });
}

export function _reiniciaCauCarpologiaLlavors34() {
  generacioCau += 1;
  cauDocument.clear();
}

export function useCarpologiaLlavors34(idVarietat) {
  const url = resolveAsset('/data/llavorsUniversitari/carpologia34.json');
  const clau = `${url}|${idVarietat || ''}`;
  const [estat, posaEstat] = useState({ clau: null, dades: null });

  useEffect(() => {
    if (!idVarietat) return undefined;
    let viu = true;
    void carregaCarpologiaLlavors34(idVarietat).then((dades) => {
      if (viu) posaEstat({ clau, dades });
    });
    return () => { viu = false; };
  }, [idVarietat, clau]);

  return estat.clau === clau ? estat.dades : null;
}
