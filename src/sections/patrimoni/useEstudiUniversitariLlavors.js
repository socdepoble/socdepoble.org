import { useEffect, useState } from 'react';
import { resolveAsset } from '../../config/assetResolver.js';

/* INT-3 · L’índex de 128 varietats i els 34 estudis són dades públiques diferides del paquet.
   Cap JSON s’importa al nucli. resolveAsset conserva la base del paquet en WordPress/Sollutia.
   El catàleg literal continua disponible si no arriba l’estudi; no s’inventa cap segell. */
const indexs = new Map();
const fitxes = new Map();
const entrades = new Map();
const CODI = /^L0(?:0[1-9]|[12]\d|3[0-4])$/;
const CAMPS_ESTUDI = [
  'id', 'numero', 'slug', 'nom_valencia', 'noms_populars_valencians', 'nom_castella', 'nom_angles',
  'cartell_original', 'taxonomia_verificada', 'seguretat_i_toxicitat', 'descripcio_botanica_rigorosa',
  'ecologia_i_distribucio', 'etnobotanica_i_usos_contrastats', 'contradiccions_i_dubtes_oberts',
  'bibliografia_universitaria', 'segell_auditoria_ia',
];
const NIVELLS = new Set(['mortal', 'alta', 'moderada', 'moderada_per_organ', 'baixa', 'sense_toxicitat_coneguda']);
const esObjecte = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const esText = (valor) => typeof valor === 'string' && valor.trim().length > 0;
const textos = (valor) => Array.isArray(valor) && valor.every(esText);
const campsText = (valor, claus) => esObjecte(valor) && claus.every((clau) => esText(valor[clau]));

function indexValid(dades) {
  if (!esObjecte(dades) || dades.schema_version !== 'llavors_universitari_r27_v1'
    || dades.total_especies !== 34 || dades.total_entrades !== 128
    || !esObjecte(dades.entrades) || Object.keys(dades.entrades).length !== 128
    || !Array.isArray(dades.especies) || dades.especies.length !== 34) return false;
  const codis = new Set();
  const ids = new Set();
  for (const especie of dades.especies) {
    if (!esObjecte(especie) || !CODI.test(especie.codi) || !esText(especie.id)
      || !textos(especie.entrades_cobertes) || especie.entrades_cobertes.length === 0
      || codis.has(especie.codi)) return false;
    codis.add(especie.codi);
    for (const id of especie.entrades_cobertes) {
      if (ids.has(id) || !Object.hasOwn(dades.entrades, id) || dades.entrades[id] !== especie.codi) return false;
      ids.add(id);
    }
  }
  return ids.size === 128;
}

/* Contracte de les dades que consumixen els blocs React: cap objecte ocupa el lloc d’un text,
   ni s’accepta una fitxa que haja perdut l’alerta o el segell encara que conserve l’id. */
function estudiValid(estudi, codi, id) {
  if (!esObjecte(estudi) || Object.keys(estudi).length !== CAMPS_ESTUDI.length
    || !CAMPS_ESTUDI.every((camp) => Object.hasOwn(estudi, camp))
    || estudi.id !== id || estudi.numero !== Number(codi.slice(1))
    || !campsText(estudi, ['id', 'slug', 'nom_valencia', 'nom_castella', 'nom_angles'])
    || !textos(estudi.noms_populars_valencians) || !textos(estudi.contradiccions_i_dubtes_oberts)) return false;
  const cartell = estudi.cartell_original;
  const tax = estudi.taxonomia_verificada;
  const seguretat = estudi.seguretat_i_toxicitat;
  const etno = estudi.etnobotanica_i_usos_contrastats;
  const segell = estudi.segell_auditoria_ia;
  if (!campsText(cartell, ['nom_cientific_transcrit']) || !textos(cartell.usos_transcrits) || !textos(cartell.errates_detectades)
    || !campsText(tax, ['nom_cientific_acceptat', 'autoritat', 'familia', 'gbif_url', 'powo_url'])
    || !textos(tax.sinonims_relevants) || !Number.isInteger(tax.gbif_usage_key) || tax.gbif_usage_key <= 0
    || tax.gbif_url !== `https://www.gbif.org/species/${tax.gbif_usage_key}`
    || !campsText(seguretat, ['nivell', 'alerta_destacada_val', 'contrindicacions_i_primers_auxilis'])
    || !NIVELLS.has(seguretat.nivell) || seguretat.alerta_destacada_val.length < 20
    || !textos(seguretat.organs_toxics) || !textos(seguretat.principis_actius)
    || (seguretat.risc_confusio != null && typeof seguretat.risc_confusio !== 'string')
    || !campsText(estudi.descripcio_botanica_rigorosa, ['port_i_habit', 'fulles', 'flors_i_floracio', 'fruit_i_llavor', 'identificacio_diferencial'])
    || !campsText(estudi.ecologia_i_distribucio, ['ambit_geografic_sdp', 'habitat', 'altitud_i_sol'])
    || !campsText(etno, ['evidencia_farmacologica_o_alimentaria', 'nota_de_prudencia']) || !textos(etno.usos_tradicionals_documentats)
    || !campsText(segell, ['autor_ia', 'data_iso', 'estat_revisio']) || !textos(segell.revisat_per)
    || !segell.estat_revisio.includes('pendent_verificacio')
    || !Number.isFinite(Date.parse(segell.data_iso))) return false;
  return Array.isArray(estudi.bibliografia_universitaria) && estudi.bibliografia_universitaria.length >= 2
    && estudi.bibliografia_universitaria.every((ref) => campsText(ref, ['cita_apa', 'font', 'url_oficial', 'tipus']) && ref.url_oficial.startsWith('https://'));
}

function fotosValides(fotos) {
  return Array.isArray(fotos) && fotos.every((foto) => campsText(foto, ['file_title', 'url_thumb_640', 'url_origen', 'mime', 'llicencia', 'llicencia_url', 'autoria', 'thumb_sha256', 'aprovada_per'])
    && foto.aprovada === true && foto.revisio_humana_pendent === true
    && ['cribratge_automatic_node0', 'cribratge_node0_i_claude'].includes(foto.aprovada_per)
    && /^[a-f0-9]{64}$/.test(foto.thumb_sha256)
    && /^image\/(jpeg|png|webp|gif)$/.test(foto.mime)
    && /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/\d+px-[^/?]+$/.test(foto.url_thumb_640)
    && foto.url_origen.startsWith('https://commons.wikimedia.org/wiki/File:')
    && foto.llicencia_url.startsWith('https://creativecommons.org/')
    && campsText(foto.verificacio_visio, ['vista']));
}

function fitxaValida(dades, codi, descriptor) {
  return esObjecte(dades) && dades.codi === codi && estudiValid(dades.estudi, codi, descriptor.id)
    && fotosValides(dades.fotos) && campsText(dades.multimedia, ['estat', 'nota_presentacio'])
    && dades.multimedia.fotos_aprovades_count === dades.fotos.length;
}

async function lligJson(url) {
  const resposta = await fetch(url, { credentials: 'omit' });
  if (!resposta.ok) throw new Error('dades-no-disponibles');
  return resposta.json();
}

function carregaIndex(url) {
  if (!indexs.has(url)) {
    indexs.set(url, lligJson(url).then((dades) => {
      if (!indexValid(dades)) throw new Error('index-no-valid');
      return dades;
    }).catch(() => {
      indexs.delete(url);
      return null;
    }));
  }
  return indexs.get(url);
}

/** Una varietat, el seu estudi de l’espècie o null. Errors transitoris es poden reintentar. */
export function carregaEstudiUniversitariLlavors(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(id)) return Promise.resolve(null);
  const indexUrl = resolveAsset('/data/llavorsUniversitari/index.json');
  const clau = `${indexUrl}|${id}`;
  if (!entrades.has(clau)) {
    const promesa = carregaIndex(indexUrl).then(async (index) => {
      if (!index || !Object.hasOwn(index.entrades, id)) return null;
      const codi = index.entrades[id];
      const descriptor = index.especies.find((especie) => especie.codi === codi);
      if (!CODI.test(codi) || !descriptor || !descriptor.entrades_cobertes?.includes(id)) return null;
      // La base queda capturada amb l’índex, encara que l’amfitrió canvie mentre arriba la resposta.
      const url = indexUrl.replace(/index\.json$/, `${codi}.json`);
      if (!fitxes.has(url)) {
        fitxes.set(url, lligJson(url).then((dades) => {
          if (!fitxaValida(dades, codi, descriptor)) throw new Error('estudi-no-valid');
          return dades;
        }).catch(() => {
          fitxes.delete(url);
          return null;
        }));
      }
      return fitxes.get(url);
    }).catch(() => null).then((dades) => {
      if (!dades) entrades.delete(clau);
      return dades;
    });
    entrades.set(clau, promesa);
  }
  return entrades.get(clau);
}

/** Només retorna dades de la selecció actual, també quan una resposta antiga arriba més tard. */
export function useEstudiUniversitariLlavors(id) {
  const indexUrl = resolveAsset('/data/llavorsUniversitari/index.json');
  const clau = `${indexUrl}|${id}`;
  const [estat, posaEstat] = useState({ clau: null, dades: null });
  useEffect(() => {
    let viu = true;
    void carregaEstudiUniversitariLlavors(id).then((dades) => {
      if (viu) posaEstat({ clau, dades });
    });
    return () => { viu = false; };
  }, [id, clau]);
  return estat.clau === clau ? estat.dades : null;
}
