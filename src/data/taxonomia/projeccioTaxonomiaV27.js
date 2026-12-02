/**
 * projeccioTaxonomiaV27.js — IDEA-392 + IDEA-393 (v1.2.27 · G27-7).
 *
 * Projecció pura de la taxonomia visible de 4 nivells WCAG AAA:
 *   1. Categories de Sistema (`sdp-badge-system`)
 *   2. 2 Grans Categories (`sdp-badge-category`: 🌿 Natura i Patrimoni, 💻 TIC)
 *   3. Etiquetes de Sistema (`sdp-badge-tag-system`: Documentació, Menjar i Beure, Receptes, Herbari…)
 *   4. Etiquetes d'Usuari (`sdp-badge-tag`: Identitat, Màquina i folcsonomia d'usuari)
 *
 * Viu a la capa de projecció perquè les 30 empremtes congelades de PAGE_COPY
 * a `.agents/contingut_estructural.json` (Frontissa 30/30) romanguen intactes.
 */
import { nomEtiquetaComuna, resolCategoriaSistema, resolEtiquetaComuna, slugTaxonomia } from './taxonomiaPublicacio.js';
import { categoriesMarePerIdioma } from './fontUnicaTaxonomia.js';

const IDIOMES = ['ca', 'es', 'en', 'eu', 'gl'];
const idiomaNet = (idioma) => (IDIOMES.includes(idioma) ? idioma : 'ca');

function mapaCategoriaMare5L(idMare) {
  const acc = {};
  for (const lang of IDIOMES) {
    const trobada = categoriesMarePerIdioma(lang).find((m) => m.id === idMare);
    acc[lang] = trobada ? trobada.nom : '';
  }
  return Object.freeze(acc);
}

export const NOM_TIC_5L = mapaCategoriaMare5L('tic');

export const NOM_NATURA_PATRIMONI_5L = mapaCategoriaMare5L('natura-patrimoni');

export const NOM_USUARI_5L = Object.freeze({
  Identitat: Object.freeze({ ca: 'Identitat', es: 'Identidad', en: 'Identity', eu: 'Nortasuna', gl: 'Identidade' }),
  'Màquina': Object.freeze({ ca: 'Màquina', es: 'Máquina', en: 'Machine', eu: 'Makina', gl: 'Máquina' })
});

export function nomUsuariCanonicV27(text) {
  for (const [canonic, noms] of Object.entries(NOM_USUARI_5L)) {
    if (canonic === text || Object.values(noms).includes(text)) return canonic;
  }
  return null;
}

export function localitzaUsuariV27(nomCanonic, idioma = 'ca') {
  const lang = idiomaNet(idioma);
  return NOM_USUARI_5L[nomCanonic]?.[lang] ?? null;
}

const SLUGS_TIC = new Set([
  'tic', 'ict', 'ikt', 'maquinari', 'hardware', 'tecnologia-lliure', 'tecnologia-i-disseny',
  'tecnologia-y-diseno', 'technology-and-design', 'teknologia-eta-diseinua', 'tecnoloxia-e-deseno',
  'tecnologia-lliure-dades-obertes-i-disseny', 'tecnologia-libre-datos-abiertos-y-diseno',
  'free-technology-open-data-and-design', 'teknologia-librea-datu-irekiak-eta-diseinua',
  'tecnoloxia-libre-datos-abertos-e-deseno'
]);

const SLUGS_NATURA = new Set([
  'natura-i-patrimoni', 'naturaleza-y-patrimonio', 'nature-and-heritage',
  'natura-eta-ondarea', 'natureza-e-patrimonio', 'natura-excursions'
]);

const SLUGS_PATRIMONI_REDUNDANT = new Set(['patrimoni', 'patrimonio', 'heritage', 'ondarea']);

/* IDEA-393 (tancat 16:29 CET) · Dogfooding @Sóc de Poble: 2 úniques etiquetes d'usuari (Identitat | Màquina). */
export const ETIQUETA_USUARI_SISTEMA_V27 = Object.freeze({
  constitucio: 'Identitat',
  projecte: 'Identitat',
  anima: 'Identitat',
  'la-iaia-sabuda': 'Identitat',
  legal: 'Identitat',
  'drets-autor': 'Identitat',
  reconeixements: 'Identitat',
  'la-veu-de-soc-de-poble': 'Identitat',
  'tot-el-que-pots-fer': 'Identitat',
  disseny: 'Màquina',
  notes: 'Màquina',
  notes_shared: 'Màquina',
  'cada-cosa-al-seu-lloc': 'Màquina',
  xat: 'Màquina',
  wikidepoble: 'Màquina',
  cervell: 'Màquina',
  sistema_nervios_skills_i_repositoris: 'Màquina',
  'wiki:sistema_nervios_skills_i_repositoris': 'Màquina',
  consola: 'Màquina',
  'copies-de-seguretat-soc-de-poble': 'Màquina',
  fedivers: 'Màquina',
  fediversity: 'Màquina',
  versions: 'Màquina',
  roadmap: 'Màquina',
  descarregues: 'Màquina',
  dispositius: 'Màquina'
});

/* IDEA-393 + IDEA-394 + correcció Botànica (261201 · 17:39 CET) · Les 5 Biblioteques multipoble (sense etiqueta d'usuari grogueta). */
export const CLASSIFICACIO_BIBLIOTEQUES_V27 = Object.freeze({
  receptes: Object.freeze(['Gastronomia', 'Receptes']),
  'que-dinem': Object.freeze(['Gastronomia', 'Receptes']),
  herbari: Object.freeze(['Botànica', 'Herbari']),
  'banc-de-llavors': Object.freeze(['Botànica', 'Llavors']),
  'rutes-de-poble': Object.freeze(['Rutes']),
  'arbres-monumentals': Object.freeze(['Botànica', 'Arbres'])
});

export function esCategoriaTic(text) {
  return SLUGS_TIC.has(slugTaxonomia(text));
}

export function esPublicacioMacMiniNodeZero(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.id === 'node-zero' || item.slug === 'node-zero' || item.slug === 'node-0-mac-mini-m4') return true;
  const titol = slugTaxonomia(item.title || item.titol || '');
  return titol.includes('node-0') && titol.includes('mac-mini-m4');
}

export function esEtiquetaDeSistemaV27(text) {
  const slug = slugTaxonomia(text);
  if (!slug || SLUGS_PATRIMONI_REDUNDANT.has(slug)) return false;
  return Boolean(resolEtiquetaComuna(text));
}

function etiquetaObj(text, className, href, langEtiqueta) {
  const base = { text, className, ...(href ? { href } : {}) };
  return langEtiqueta ? { ...base, lang: langEtiqueta } : base;
}

function esPindolaNoTaxonomica(label) {
  if (!label || typeof label !== 'object') return false;
  const cls = String(label.className || '');
  const txt = String(label.text || '');
  return cls.includes('sdp-badge-system') && !resolCategoriaSistema(txt);
}

/**
 * Projecta una llista de `labels` a l'escala visual de 4 capes d'IDEA-392 + IDEA-393.
 * Pur i determinista: mai muta l'array ni els objectes d'entrada.
 */
export function projectaLabelsV27(labels, { clauPagina = null, idioma = 'ca', item = null } = {}) {
  if (!Array.isArray(labels) || (labels.length === 0 && !esPublicacioMacMiniNodeZero(item))) return labels;
  const lang = idiomaNet(idioma);
  const langEntrada = labels.find((l) => l && typeof l === 'object' && l.lang)?.lang || null;
  const langEtiqueta = lang !== 'ca' ? lang : langEntrada;
  const clau = typeof clauPagina === 'string' ? clauPagina : null;

  if (clau && Object.hasOwn(ETIQUETA_USUARI_SISTEMA_V27, clau)) {
    const etiquetaUsuari = ETIQUETA_USUARI_SISTEMA_V27[clau];
    const sistema = labels.filter((l) => l && typeof l === 'object' && String(l.className || '').includes('sdp-badge-system'));
    return [
      ...sistema,
      etiquetaObj(NOM_TIC_5L[lang], 'sdp-badge-category', '/categoria/tic', langEtiqueta),
      etiquetaObj(nomEtiquetaComuna('Documentació', lang) || 'Documentació', 'sdp-badge-tag-system', '/etiqueta/documentacio', langEtiqueta),
      etiquetaObj(NOM_USUARI_5L[etiquetaUsuari][lang], 'sdp-badge-tag', `/etiqueta/${slugTaxonomia(etiquetaUsuari)}`, langEtiqueta)
    ];
  }

  /* Ordre del Mestre (261201 · 22:31 CET) · La pàgina /page/node-zero i la publicació del Mac mini M4
     unifiquen categories i etiquetes en 💻 TIC · Documentació · Node 0 (retirant Maquinari i Màquina). */
  if (clau === 'node-zero') {
    const sistema = labels.filter((l) => l && typeof l === 'object' && String(l.className || '').includes('sdp-badge-system'));
    return [
      ...sistema,
      etiquetaObj(NOM_TIC_5L[lang], 'sdp-badge-category', '/categoria/tic', langEtiqueta),
      etiquetaObj(nomEtiquetaComuna('Documentació', lang) || 'Documentació', 'sdp-badge-tag-system', '/etiqueta/documentacio', langEtiqueta),
      etiquetaObj(nomEtiquetaComuna('Node 0', lang) || 'Node 0', 'sdp-badge-tag-system', '/etiqueta/node-0', langEtiqueta)
    ];
  }

  if (!clau && esPublicacioMacMiniNodeZero(item)) {
    const sistemaExistents = labels.filter((l) => l && typeof l === 'object' && String(l.className || '').includes('sdp-badge-system'));
    const sistemaMur = sistemaExistents.some((l) => resolCategoriaSistema(l.text)?.id === 'mur')
      ? sistemaExistents
      : [...sistemaExistents, etiquetaObj(resolCategoriaSistema('Mur')?.labels?.[lang] || 'Mur', 'sdp-badge-system', '/mur', langEtiqueta)];
    return [
      ...sistemaMur,
      etiquetaObj(NOM_TIC_5L[lang], 'sdp-badge-category', '/categoria/tic', langEtiqueta),
      etiquetaObj(nomEtiquetaComuna('Documentació', lang) || 'Documentació', 'sdp-badge-tag-system', '/etiqueta/documentacio', langEtiqueta),
      etiquetaObj(nomEtiquetaComuna('Node 0', lang) || 'Node 0', 'sdp-badge-tag-system', '/etiqueta/node-0', langEtiqueta)
    ];
  }

  if (clau && Object.hasOwn(CLASSIFICACIO_BIBLIOTEQUES_V27, clau)) {
    // IDEA-398 · El publicador real no convertix el llibre en document de Sistema.
    const sistema = labels.filter((l) => l && typeof l === 'object'
      && String(l.className || '').includes('sdp-badge-system')
      && (clau !== 'que-dinem' || resolCategoriaSistema(l.text)?.id !== 'sistema'));
    const tagsSistema = CLASSIFICACIO_BIBLIOTEQUES_V27[clau].map((nom) =>
      etiquetaObj(nomEtiquetaComuna(nom, lang) || nom, 'sdp-badge-tag-system', `/etiqueta/${slugTaxonomia(nom)}`, langEtiqueta)
    );
    return [
      ...sistema,
      etiquetaObj(NOM_NATURA_PATRIMONI_5L[lang], 'sdp-badge-category', '/categoria/natura-i-patrimoni', langEtiqueta),
      ...tagsSistema
    ];
  }

  const teNatura = labels.some((l) => SLUGS_NATURA.has(slugTaxonomia(typeof l === 'string' ? l : l?.text)));
  let canviat = false;
  const resultat = [];
  for (const label of labels) {
    if (!label) continue;
    const text = typeof label === 'string' ? label : label.text;
    const cls = typeof label === 'string' ? 'sdp-badge-tag' : (label.className || 'sdp-badge-tag');
    const slug = slugTaxonomia(text);

    if (teNatura && !cls.includes('sdp-badge-category') && SLUGS_PATRIMONI_REDUNDANT.has(slug)) {
      canviat = true;
      continue;
    }
    if (cls.includes('sdp-badge-category') && SLUGS_TIC.has(slug)) {
      const nouText = NOM_TIC_5L[lang];
      const nouHref = '/categoria/tic';
      if (typeof label === 'string' || label.text !== nouText || label.href !== nouHref) {
        canviat = true;
        resultat.push(typeof label === 'string' ? { text: nouText, className: cls, href: nouHref } : { ...label, text: nouText, href: nouHref });
        continue;
      }
    }
    if (cls === 'sdp-badge-tag' && !esPindolaNoTaxonomica(label) && esEtiquetaDeSistemaV27(text)) {
      canviat = true;
      resultat.push(typeof label === 'string'
        ? { text, className: 'sdp-badge-tag-system' }
        : { ...label, className: 'sdp-badge-tag-system' });
      continue;
    }
    resultat.push(label);
  }
  return canviat ? resultat : labels;
}
