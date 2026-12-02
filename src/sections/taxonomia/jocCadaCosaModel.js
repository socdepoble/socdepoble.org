/* Motor determinista Zero-IA, estat unificat dels 4 modes, importador/exportador universal
 * i generador de propostes ciutadanes CC BY-SA 4.0 per a «Cada Cosa al Seu Lloc» (IDEA-348 · R32.86).
 * Totes les categories mare i les 11 etiquetes del sistema beuen directament de fontUnicaTaxonomia.js (SSOT).
 */
import { getVal, setVal, delVal } from '../../config/storage.js';
import {
  categoriesMarePerIdioma,
  etiquetesSistemaNucli,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { nomEtiquetaComuna, slugTaxonomia } from '../../data/taxonomia/taxonomiaPublicacio.js';

export const SCHEMA_JOC_V2 = 'sdp.cada-cosa-al-seu-lloc.v2';
export const CLAU_STORAGE_JOC_BASE = 'joc_cada_cosa_v1';
const MAX_INPUT_CHARS = 1_500_000;
const MAX_IMPORTED_ITEMS = 1500;
/* K4-CL22-02 · Un sol sostre total de peces importades, aplicat en importar: el que entra al
 * taulell es desa sencer i el que no hi cap es declara, mai es retalla en silenci en desar. */
export const MAX_IMPORTATS_TOTALS = MAX_IMPORTED_ITEMS;

const IDIOMES_JOC = ['ca', 'es', 'en', 'eu', 'gl'];

function construeixTroncsDesDeFontUnica() {
  const mapaTroncs = {
    'natura-i-patrimoni': { id: 'natura-i-patrimoni', emoji: '🌿', mareId: 'natura-patrimoni', labels: {} },
    tic: { id: 'tic', emoji: '💻', mareId: 'tic', labels: {} },
  };
  for (const lang of IDIOMES_JOC) {
    const mares = categoriesMarePerIdioma(lang);
    for (const [idJoc, def] of Object.entries(mapaTroncs)) {
      const trobada = mares.find((m) => m.id === def.mareId);
      def.labels[lang] = trobada?.nom || (idJoc === 'tic' ? '💻 TIC' : '🌿 Natura i Patrimoni');
    }
  }
  return Object.freeze([
    Object.freeze({
      id: 'natura-i-patrimoni',
      emoji: mapaTroncs['natura-i-patrimoni'].emoji,
      labels: Object.freeze(mapaTroncs['natura-i-patrimoni'].labels),
    }),
    Object.freeze({
      id: 'tic',
      emoji: mapaTroncs.tic.emoji,
      labels: Object.freeze(mapaTroncs.tic.labels),
    }),
  ]);
}

export const TRONCS_MONS_2 = construeixTroncsDesDeFontUnica();

export function normalitzaTroncId(troncId) {
  return troncId === 'tecnologia' ? 'tic' : (troncId || 'natura-i-patrimoni');
}

/* Presentació visual del joc (emoji, coordenades 2D i vocabulari de puntuació) indexada pel slug canònic de la SSOT. */
const PRESENTACIO_NUCLI_JOC_12 = Object.freeze({
  reivindicant: Object.freeze({
    emoji: '⚖️',
    x: 12,
    y: 18,
    keywords: ['mosaic', 'incendi', 'eolic', 'fotovoltaic', 'biogas', 'radar', 'replantac', 'territori', 'ecolog', 'tala', 'especulac', 'sostenibl', 'abocador', 'defensa', 'macroplant', 'reivindica', 'manifest', 'concentracio', 'aliente', 'stop'],
  }),
  muntanya: Object.freeze({
    emoji: '🥾',
    x: 34,
    y: 18,
    keywords: ['excursi', 'ruta', 'cim', 'serra', 'pou', 'neu', 'pedra', 'castell', 'caset', 'muntanya', 'cami', 'sender', 'barranc', 'mariola', 'aitana', 'plans'],
  }),
  'mon-rural': Object.freeze({
    emoji: '🌾',
    x: 14,
    y: 48,
    keywords: ['oli', 'moli', 'blat', 'vinya', 'bancal', 'agric', 'agrari', 'hort', 'mercat', 'fireta', 'fira', 'pergola', 'bioconstruc', 'tomaca', 'terra', 'rural', 'poble', 'despobl', 'aplec', 'trobada', 'escola', 'vei', 'comunitat', 'ajuntament', 'assemblea', 'maser'],
  }),
  cultura: Object.freeze({
    emoji: '🎭',
    x: 36,
    y: 48,
    keywords: ['cultura', 'musica', 'jazz', 'concert', 'festa', 'llibre', 'poesia', 'memoria', 'documental', 'cinema', 'teatre', 'patrimoni', 'historia', 'museu', 'exposicio', 'art', 'tradicio'],
  }),
  llengua: Object.freeze({
    emoji: '🗣️',
    x: 12,
    y: 78,
    keywords: ['llengua', 'valencia', 'catala', 'parlar', 'paraul', 'diccionari', 'refrany', 'rondall', 'toponim', 'literatura', 'poema', 'cims per la llengua'],
  }),
  gastronomia: Object.freeze({
    emoji: '🍽️',
    x: 28,
    y: 78,
    keywords: ['gastronom', 'recept', 'cuina', 'menjar', 'beure', 'olleta', 'pericana', 'borreta', 'paella', 'vi', 'pa', 'forn', 'dolc', 'ametla', 'mel', 'taula', 'dinar', 'sopar'],
  }),
  botanica: Object.freeze({
    emoji: '🌱',
    x: 42,
    y: 78,
    keywords: ['botanic', 'planta', 'plantes', 'flora', 'herbari', 'herba', 'herbes', 'arbre', 'arbres', 'carrasca', 'pi', 'llavor', 'llavors', 'olivera', 'oliveres', 'garrofer', 'ametler', 'bosc', 'pinada', 'especie', 'flor', 'fulla', 'arrel', 'arbust', 'llentiscle', 'romer', 'timonet', 'espigol', 'pebrella', 'replantac', 'soca'],
  }),
  'eines-digitals': Object.freeze({
    emoji: '🛠️',
    x: 68,
    y: 20,
    keywords: ['eina', 'digital', 'web', 'app', 'aplicacio', 'wordpress', 'blogger', 'programari', 'mapa', 'portal', 'tutorial', 'guia', 'fitxa', 'calendari', 'bloc', 'notes', 'tic'],
  }),
  'xarxes-lliures': Object.freeze({
    emoji: '🌐',
    x: 86,
    y: 20,
    keywords: ['fedivers', 'xarxa', 'mastodon', 'rss', 'protocol', 'federat', 'internet', 'lliure', 'obert', 'connectivitat', 'activitypub', 'canal'],
  }),
  'node-0': Object.freeze({
    emoji: '🧠',
    x: 68,
    y: 48,
    keywords: ['node 0', 'iaia', 'servidor', 'local', 'mac mini', 'model', 'inferencia', 'xat local'],
  }),
  disseny: Object.freeze({
    emoji: '🎨',
    x: 86,
    y: 48,
    keywords: ['disseny', 'pedra seca', 'interficie', 'contrast', 'accessibilitat', 'wcag', 'tipografia', 'targeta', 'barra', 'color', 'ux', 'ui', 'css', 'llegibil'],
  }),
  'autonomia-tecnologica': Object.freeze({
    emoji: '🛡️',
    x: 77,
    y: 76,
    keywords: ['autonomia', 'sobirania', 'privacitat', 'algoritm', 'seguretat', 'dades', 'llicencia', 'codi obert', 'independent', 'descentralitz', 'rls', 'encript'],
  }),
});

const PECES_INICIALS_TAULELL_JOC = Object.freeze([
  Object.freeze({
    id: 'tag-mosaic-mediterrani',
    label: 'Mosaic Mediterrani',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'natura-i-patrimoni',
    parentCategoryId: 'reivindicant',
    x: 8,
    y: 33,
    keywords: ['mosaic', 'bancal', 'previndre', 'maser'],
  }),
  Object.freeze({
    id: 'tag-incendis',
    label: 'Incendis',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'natura-i-patrimoni',
    parentCategoryId: 'reivindicant',
    x: 24,
    y: 33,
    keywords: ['incendi', 'foc', 'cremat', 'replantac'],
  }),
  Object.freeze({
    id: 'tag-rutes',
    label: nomEtiquetaComuna('Rutes', 'ca') || 'Rutes',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'natura-i-patrimoni',
    parentCategoryId: 'muntanya',
    x: 48,
    y: 33,
    keywords: ['ruta', 'excursi', 'sender', 'cami'],
  }),
  Object.freeze({
    id: 'tag-arbres-monumentals',
    label: 'Arbres Monumentals',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'natura-i-patrimoni',
    parentCategoryId: 'botanica',
    x: 48,
    y: 16,
    keywords: ['arbre', 'carrasca', 'pi', 'xiprer', 'monumental', 'olivera'],
  }),
  Object.freeze({
    id: 'tag-llavors-i-oli',
    label: 'Llavors i Oli',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'natura-i-patrimoni',
    parentCategoryId: 'mon-rural',
    x: 8,
    y: 64,
    keywords: ['llavor', 'oli', 'oliver', 'moli', 'varietat'],
  }),
  Object.freeze({
    id: 'tag-fedivers',
    label: 'Fedivers i RSS',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'tic',
    parentCategoryId: 'xarxes-lliures',
    x: 88,
    y: 35,
    keywords: ['fedivers', 'rss', 'mastodon', 'protocol', 'federat'],
  }),
  Object.freeze({
    id: 'tag-pedra-seca',
    label: nomEtiquetaComuna('Pedra Seca', 'ca') || 'Pedra Seca',
    rol: 'etiqueta',
    esEtiquetaSistema: false,
    troncId: 'tic',
    parentCategoryId: 'disseny',
    x: 88,
    y: 64,
    keywords: ['pedra seca', 'marge', 'caset', 'accessibilitat', 'contrast'],
  }),
]);

function construeixConceptesInicialsDesDeFontUnica() {
  const nucli = etiquetesSistemaNucli('ca').map((et, idx) => {
    const meta = PRESENTACIO_NUCLI_JOC_12[et.slug] || { emoji: '🏷️', x: 20 + ((idx * 13) % 60), y: 25 + ((idx * 17) % 55), keywords: [] };
    return Object.freeze({
      id: et.slug,
      nomCanonic: et.clau,
      slugSistema: et.slug,
      emoji: meta.emoji,
      textBase: et.label,
      label: `${meta.emoji} ${et.label}`,
      rol: 'etiqueta',
      esEtiquetaSistema: true,
      troncId: et.troncIdJoc,
      parentCategoryId: null,
      x: meta.x,
      y: meta.y,
      keywords: meta.keywords,
    });
  });
  return Object.freeze([...nucli, ...PECES_INICIALS_TAULELL_JOC]);
}

export const CONCEPTES_INICIALS = construeixConceptesInicialsDesDeFontUnica();

/** Les 11 Etiquetes de Sistema + qualsevol peça promoguda a Categoria actuen com a cistella de classificació. */
export function esCistellaActiva(c) {
  return Boolean(c && (c.rol === 'categoria' || c.esEtiquetaSistema === true));
}

/** Tradueix automàticament una etiqueta de sistema des de la Font Única sense duplicar textos. */
export function etiquetaLocalitzadaConcepte(concepte, idioma = 'ca') {
  if (!concepte) return '';
  if (concepte.nomCanonic) {
    const textViu = nomEtiquetaComuna(concepte.nomCanonic, idioma) || concepte.textBase || concepte.label;
    return concepte.emoji ? `${concepte.emoji} ${textViu}` : textViu;
  }
  return concepte.label || '';
}

const MAPA_FALLBACK_V1_A_V2 = Object.freeze({
  'defensa-territori': 'reivindicant',
  'natura-patrimoni': 'muntanya',
  'terra-recursos': 'mon-rural',
  'comunitat-rural': 'mon-rural',
  'cultura-llengua': 'cultura',
  'tecnologia-xarxes': 'eines-digitals',
  'tecnologia-ia-disseny': 'autonomia-tecnologica',
});

// Llavor instantània perquè el Píxel 0 tinga cartes reals amb foto des del mil·lisegon 0
export const LLAVOR_RAPIDA_JOC = Object.freeze([
  Object.freeze({
    id: 'rt-5440607702336839465',
    title: "Stop Biogàs a l'Estat espanyol",
    date: '2026-09-30',
    image: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiDryiSrDiAvmYl2HDTjsw9oOxhdoLHdxBG4KAdeE-LMTXemndzYlpG3RdVbcuVaNe0AA4h-arKrswHsMnE6a4gJbM7nEsoz_U_X-B8Jps07C-jhy-OoePBjrtL75o5HdNy0j0PoSFlF2uL9B4XI1uM8lqnzzYpUIoxzVJCQSrpAMvgJW7Lrqu_jie-ly09/w640-h360-p-k-no-nu/WhatsApp%20Image%202026-09-22%20at%2022.45.49.jpeg',
    excerpt: "Trobada estatal d'entitats veïnals davant l'allau de macroplantes industrials de biometà en sòl agrari.",
    poble: 'El Comtat',
    sourceUrl: 'https://rentonar.blogspot.com/2026/09/stop-biogas-lestat-espanyol.html',
    isTwin: false,
    sources: [Object.freeze({ label: 'El Rentonar', url: 'https://rentonar.blogspot.com/2026/09/stop-biogas-lestat-espanyol.html' })],
    suggestedTroncId: 'natura-i-patrimoni',
    suggestedCategoryId: 'reivindicant',
    initialTray: 'revisar',
    tags: ['Biogàs', 'Macroplantes Fotovoltaiques'],
  }),
  Object.freeze({
    id: 'dual-17176-2293632175285365968',
    title: 'El mosaic mediterrani: pagar als maseros per conrear els bancals i previndre incendis',
    date: '2024-08-06',
    image: 'https://blogger.googleusercontent.com/img/a/AVvXsEg3w8MbOBIhIx-qHhlKjHK6lwiSLcNVa_jIE7Vodzt01B4YqL4ejWPA9NfG2m-zp_KX_WdSMOaoY8l59eqNpZ09pkfDxXfIek7KNrRb66Fv4l0JixGlhuyZxAb-6-7pNE2h9tvyuC8fu9rh-8aGjfy3edSqZSmDxRu12PXes4I3twY2BViuC83SMKNI4g=w640-h360-p-k-no-nu',
    excerpt: 'Proposta viva de custòdia agrària i gestió forestal mosaicada publicada simultàniament als dos portals.',
    poble: 'La Torre de les Maçanes',
    sourceUrl: 'https://rentonar.blogspot.com/2024/08/el-mosaic-mediterrani-la-proposta-de.html',
    isTwin: true,
    sources: [
      Object.freeze({ label: 'El Rentonar', url: 'https://rentonar.blogspot.com/2024/08/el-mosaic-mediterrani-la-proposta-de.html' }),
      Object.freeze({ label: 'socdepoble.net', url: 'https://socdepoble.net/2024/08/07/el-mosaic-mediterrani/' }),
    ],
    suggestedTroncId: 'natura-i-patrimoni',
    suggestedCategoryId: 'reivindicant',
    initialTray: 'revisar',
    tags: ['Mosaic Mediterrani', 'Incendis'],
  }),
  Object.freeze({
    id: 'rt-4550125026557873875',
    title: 'El Pou de la neu del Rentonar',
    date: '2020-04-17',
    image: '/assets/uploads/brain/ibanez_design_system_1780246898431.webp',
    excerpt: "Arquitectura tradicional del gel i camins de ferradura a les muntanyes d'Alacant.",
    poble: 'La Torre de les Maçanes',
    sourceUrl: 'https://rentonar.blogspot.com/2020/04/el-pou-de-la-neu-del-rentonar.html',
    isTwin: false,
    sources: [Object.freeze({ label: 'El Rentonar', url: 'https://rentonar.blogspot.com/2020/04/el-pou-de-la-neu-del-rentonar.html' })],
    suggestedTroncId: 'natura-i-patrimoni',
    suggestedCategoryId: 'muntanya',
    initialTray: 'revisar',
    tags: ['Patrimoni', 'Rutes', 'Pedra Seca'],
  }),
  Object.freeze({
    id: 'wp-3669',
    title: 'Projecte Sóc de Poble: Portal de Pobles Connectats en Xarxa Lliure',
    date: '2014-05-12',
    image: '/assets/uploads/brain/ibanez_design_system_1780246898431.webp',
    excerpt: 'Eines digitals obertes per compartir coneixement entre comunitats rurals sense monopolis.',
    poble: 'Xarxa de Pobles',
    sourceUrl: 'https://socdepoble.net/projecte-soc-de-poble/',
    isTwin: false,
    sources: [Object.freeze({ label: 'socdepoble.net', url: 'https://socdepoble.net/projecte-soc-de-poble/' })],
    suggestedTroncId: 'tic',
    suggestedCategoryId: 'xarxes-lliures',
    initialTray: 'revisar',
    tags: ['Projecte Sóc de Poble', 'Fedivers i RSS'],
  }),
]);

export function pujaMiniaturaBloggerAS640(url) {
  if (!url || typeof url !== 'string') return '';
  const neta = url.trim();
  if (!/^https?:\/\//i.test(neta)) return '';
  if (/\/s72[^/]*\//.test(neta)) {
    return neta.replace(/\/s72[^/]*\//, '/w640-h360-p-k-no-nu/');
  }
  if (/=s72[^&?#]*$/.test(neta)) {
    return neta.replace(/=s72[^&?#]*$/, '=w640-h360-p-k-no-nu');
  }
  return neta;
}

export function urlSeguraExterna(url) {
  if (!url || typeof url !== 'string') return '';
  const neta = url.trim();
  if (neta.startsWith('/assets/')) return neta;
  try {
    const parsed = new URL(neta);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function plegaText(valor) {
  return String(valor || '')
    .slice(0, 2000)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/l[·•]l/gi, 'll')
    .toLowerCase()
    .trim();
}

function tokenitza(valor) {
  return plegaText(valor)
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3);
}

const POBLES_CONEGUTS = [
  'La Torre de les Maçanes',
  'Alcoi',
  'Benifallim',
  'Xixona',
  'Relleu',
  'Penàguila',
  'Benilloba',
  'Cocentaina',
  'Muro',
  'Ibi',
  'Tibi',
  'Castalla',
  'Banyeres',
  'Agres',
  'Sella',
];

export function detectaPobleDeterminista(text = '') {
  const plegat = plegaText(text);
  for (const p of POBLES_CONEGUTS) {
    if (plegat.includes(plegaText(p))) return p;
  }
  return 'Xarxa de Pobles';
}

/** Classificador local 100% determinista (BM25 lleuger + k-NN de les cartes ja classificades per l'usuari) */
export function classificaTextDeterminista(item, conceptes = CONCEPTES_INICIALS, itemsClassificats = [], opcions = {}) {
  const cistelles = conceptes.filter(esCistellaActiva);
  if (cistelles.length === 0) {
    return { troncId: 'natura-i-patrimoni', categoryId: 'revisar', tags: [], millorPunts: 0 };
  }

  const tagsText = (item.tags || []).join(' ');
  const textComplet = `${item.title || ''} ${tagsText} ${item.excerpt || ''} ${item.pathHint || ''}`;
  const plegat = plegaText(textComplet);
  const tagsPlegats = new Set((item.tags || []).map((tg) => plegaText(tg)));
  const tokens = tokenitza(textComplet);

  // Memòria de vocabulari k-NN de sessió (el que la persona ja ha classificat suma pes!)
  const memoriaTokensPerCat = new Map();
  for (const prev of itemsClassificats.slice(0, 300)) {
    if (!prev.categoryId || prev.categoryId === 'revisar') continue;
    let mapa = memoriaTokensPerCat.get(prev.categoryId);
    if (!mapa) {
      mapa = new Map();
      memoriaTokensPerCat.set(prev.categoryId, mapa);
    }
    for (const tk of tokenitza(prev.title)) {
      mapa.set(tk, (mapa.get(tk) || 0) + 1);
    }
  }

  let millorCat = cistelles[0];
  let millorPunts = -1;

  for (const cat of cistelles) {
    let punts = 0;
    const nomNet = plegaText(cat.textBase || cat.nomCanonic || cat.label);
    if (nomNet && tagsPlegats.has(nomNet)) punts += 8;
    const kwList = [...(cat.keywords || []), ...tokenitza(cat.textBase || cat.label)];
    for (const kw of kwList) {
      const kwPlegat = plegaText(kw);
      if (kwPlegat && plegat.includes(kwPlegat)) punts += 4;
    }
    const mapaVeins = memoriaTokensPerCat.get(cat.id);
    if (mapaVeins) {
      for (const tk of tokens) {
        if (mapaVeins.has(tk)) punts += Math.min(3, mapaVeins.get(tk) * 0.8);
      }
    }
    if (punts > millorPunts) {
      millorPunts = punts;
      millorCat = cat;
    }
  }

  const etiquetesDetectades = [];
  for (const et of conceptes.filter((c) => !c.esEtiquetaSistema && c.rol === 'etiqueta')) {
    const etKws = [...(et.keywords || []), plegaText(et.label)];
    if (etKws.some((k) => k && plegat.includes(plegaText(k)))) {
      etiquetesDetectades.push(et.label);
    }
  }

  const fallbackId = opcions.fallbackCategoryId && cistelles.some((c) => c.id === opcions.fallbackCategoryId)
    ? opcions.fallbackCategoryId
    : cistelles[0].id;

  return {
    troncId: normalitzaTroncId(millorCat.troncId),
    categoryId: millorPunts > 0 ? millorCat.id : fallbackId,
    tags: [...new Set([...(item.tags || []), ...etiquetesDetectades])].slice(0, 5),
    millorPunts: Math.max(0, millorPunts),
  };
}

function suggereixPerItemSSOT(item, conceptes, cistellesIds) {
  if (item?.suggestedCategoryId && cistellesIds.has(item.suggestedCategoryId)) {
    const c = conceptes.find((x) => x.id === item.suggestedCategoryId);
    return {
      troncId: normalitzaTroncId(c?.troncId || item.suggestedTroncId),
      categoryId: item.suggestedCategoryId,
    };
  }
  const fallbackV2 = Object.hasOwn(MAPA_FALLBACK_V1_A_V2, item?.suggestedCategoryId)
    ? MAPA_FALLBACK_V1_A_V2[item.suggestedCategoryId] : null;
  const pred = classificaTextDeterminista(item, conceptes, [], {
    fallbackCategoryId: fallbackV2 || undefined,
  });
  return {
    troncId: normalitzaTroncId(pred.troncId || item?.suggestedTroncId),
    categoryId: pred.categoryId,
  };
}

function clauStoragePerUsuari(userId) {
  const sufix = userId ? `_${String(userId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36)}` : '';
  return `${CLAU_STORAGE_JOC_BASE}${sufix}`;
}

function migraConceptesDesats(desat) {
  const llistaDesada = Array.isArray(desat?.conceptes) ? desat.conceptes : null;
  if (!llistaDesada || llistaDesada.length === 0) {
    return CONCEPTES_INICIALS.map((c) => ({ ...c }));
  }

  const esV2 = desat?.schema === SCHEMA_JOC_V2
    && llistaDesada.some((c) => c?.esEtiquetaSistema === true);

  if (esV2) {
    const existents = new Set(llistaDesada.map((c) => c?.id).filter(Boolean));
    const normalitzats = llistaDesada
      .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && c.id)
      .map((c) => ({ ...c, troncId: normalitzaTroncId(c.troncId) }));
    const absentsSistema = CONCEPTES_INICIALS
      .filter((c) => c.esEtiquetaSistema === true && !existents.has(c.id))
      .map((c) => ({ ...c }));
    return [...normalitzats, ...absentsSistema];
  }

  /* Migració preservadora schemaV1 → schemaV2 (auditoria creuada Codex):
     normalitza les 12 etiquetes del nucli SSOT i conserva 100 % dels conceptes i categories personals de V1. */
  const base = CONCEPTES_INICIALS.map((c) => ({ ...c }));
  const perIdBase = new Map(base.map((c) => [c.id, c]));
  const personalsV1 = [];

  for (const c of llistaDesada) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id) continue;
    if (Object.hasOwn(MAPA_FALLBACK_V1_A_V2, c.id)) continue;
    const desti = perIdBase.get(c.id);
    if (desti) {
      if (!desti.esEtiquetaSistema) {
        if (c.rol === 'categoria') desti.rol = 'categoria';
        if (Number.isFinite(c.x)) desti.x = c.x;
        if (Number.isFinite(c.y)) desti.y = c.y;
      }
      continue;
    }
    const parentMapejat = c.parentCategoryId && Object.hasOwn(MAPA_FALLBACK_V1_A_V2, c.parentCategoryId)
      ? MAPA_FALLBACK_V1_A_V2[c.parentCategoryId]
      : (c.parentCategoryId ?? null);
    personalsV1.push({
      ...c,
      esEtiquetaSistema: false,
      troncId: normalitzaTroncId(c.troncId),
      parentCategoryId: parentMapejat,
    });
  }

  return [...base, ...personalsV1];
}

export function creaEstatInicialJoc(corpus = LLAVOR_RAPIDA_JOC, userId = null) {
  const desat = getVal(clauStoragePerUsuari(userId), null);
  const modePropiBuit = Boolean(desat?.modePropiBuit);
  const conceptes = migraConceptesDesats(desat);

  const cistellesIds = new Set(conceptes.filter(esCistellaActiva).map((c) => c.id));
  const assignacionsDesades = desat?.assignacions && typeof desat.assignacions === 'object' ? desat.assignacions : {};
  const posicionsCartes = desat?.posicionsCartes && typeof desat.posicionsCartes === 'object' ? desat.posicionsCartes : {};
  const tagsDesats = desat?.tagsCartes && typeof desat.tagsCartes === 'object' ? desat.tagsCartes : {};
  const importatsDesats = Array.isArray(desat?.itemsImportats) ? desat.itemsImportats : [];

  const baseItems = modePropiBuit
    ? []
    : corpus.map((it, idx) => {
        const sugg = suggereixPerItemSSOT(it, conceptes, cistellesIds);
        const assignadaBruta = assignacionsDesades[it.id];
        const assignada = assignadaBruta && Object.hasOwn(MAPA_FALLBACK_V1_A_V2, assignadaBruta)
          ? MAPA_FALLBACK_V1_A_V2[assignadaBruta]
          : assignadaBruta;
        const safata = assignada && (assignada === 'revisar' || cistellesIds.has(assignada))
          ? assignada
          : (it.initialTray === 'revisar' ? 'revisar' : sugg.categoryId);
        const pos = posicionsCartes[it.id] || {
          x: 12 + ((idx * 17) % 76),
          y: 18 + ((idx * 23) % 66),
        };
        return {
          ...it,
          suggestedTroncId: sugg.troncId,
          suggestedCategoryId: sugg.categoryId,
          categoryId: safata,
          tags: Array.isArray(tagsDesats[it.id]) ? tagsDesats[it.id] : [...(it.tags || [])],
          x: pos.x,
          y: pos.y,
          isImported: false,
        };
      });

  const idsBase = new Set(baseItems.map((x) => x.id));
  const extraImportats = importatsDesats
    .filter((it) => it && it.id && !idsBase.has(it.id))
    .map((it) => {
      const sugg = suggereixPerItemSSOT(it, conceptes, cistellesIds);
      const catMapped = Object.hasOwn(MAPA_FALLBACK_V1_A_V2, it.categoryId)
        ? MAPA_FALLBACK_V1_A_V2[it.categoryId] : it.categoryId;
      return {
        ...it,
        suggestedTroncId: sugg.troncId,
        suggestedCategoryId: sugg.categoryId,
        categoryId: catMapped === 'revisar' || cistellesIds.has(catMapped) ? catMapped : 'revisar',
        isImported: true,
      };
    });

  return {
    conceptes,
    items: [...extraImportats, ...baseItems],
    undoStack: [],
    modePropiBuit,
    corpusCompletCarregat: corpus.length > LLAVOR_RAPIDA_JOC.length,
    darrerDesatIso: desat?.darrerDesatIso || null,
  };
}

/** Hidrata les 600 obres completes sense perdre cap moviment que l'usuari ja haja fet al Píxel 0 */
export function hidrataCorpusCompletEnEstat(estatActual, corpus600) {
  if (estatActual.modePropiBuit) {
    return { ...estatActual, corpusCompletCarregat: true };
  }
  const cistellesIds = new Set(estatActual.conceptes.filter(esCistellaActiva).map((c) => c.id));
  const actualPerId = new Map(estatActual.items.map((it) => [it.id, it]));
  const importats = estatActual.items.filter((it) => it.isImported);

  const fusionats = corpus600.map((it, idx) => {
    const sugg = suggereixPerItemSSOT(it, estatActual.conceptes, cistellesIds);
    const existent = actualPerId.get(it.id);
    if (existent) {
      return {
        ...it,
        suggestedTroncId: sugg.troncId,
        suggestedCategoryId: sugg.categoryId,
        categoryId: existent.categoryId === 'revisar' || cistellesIds.has(existent.categoryId)
          ? existent.categoryId
          : sugg.categoryId,
        tags: existent.tags || it.tags || [],
        x: existent.x,
        y: existent.y,
        isImported: false,
      };
    }
    const safataInicial = it.initialTray === 'revisar' ? 'revisar' : sugg.categoryId;
    return {
      ...it,
      suggestedTroncId: sugg.troncId,
      suggestedCategoryId: sugg.categoryId,
      categoryId: safataInicial,
      tags: [...(it.tags || [])],
      x: 12 + ((idx * 17) % 76),
      y: 18 + ((idx * 23) % 66),
      isImported: false,
    };
  });

  return {
    ...estatActual,
    items: [...importats, ...fusionats],
    corpusCompletCarregat: true,
  };
}

/** Sincronitza el taulell del joc amb la Font Única reactiva (Bloc de Notes / Connectar) sense perdre partides.
 *  El món d'una Etiqueta de Sistema ve de la Font Única fins que la persona el canvia a mà (troncTriat). */
export function sincronitzaConceptesAmbFontUnica(conceptesActuals, fontUnica, idioma = 'ca') {
  if (!fontUnica || !Array.isArray(conceptesActuals)) return conceptesActuals;
  const perClauSistema = new Map((fontUnica.etiquetesSistema || []).map((e) => [e.clau, e]));
  const posYBase = 22;

  const actualitzats = conceptesActuals
    .filter((c) => !c.esUsuariFontUnica)
    .map((c) => {
      if (c.esEtiquetaSistema && c.nomCanonic) {
        const viva = perClauSistema.get(c.nomCanonic);
        const textNou = viva?.label || nomEtiquetaComuna(c.nomCanonic, idioma) || c.textBase || c.label;
        /* Gauntlet v1.2.30 UTMR-02 · «Canvia de món» és una jugada de la partida: la sincronia no la desfà. */
        const troncNou = viva && c.troncTriat !== true
          ? (viva.mareId === 'tic' ? 'tic' : 'natura-i-patrimoni')
          : normalitzaTroncId(c.troncId);
        return {
          ...c,
          textBase: textNou,
          label: c.emoji ? `${c.emoji} ${textNou}` : textNou,
          troncId: troncNou,
        };
      }
      return { ...c, troncId: normalitzaTroncId(c.troncId) };
    });

  const idsJa = new Set(actualitzats.map((c) => c.id));
  const etiquetesJa = new Set(actualitzats.map((c) => plegaText(c.textBase || c.label)));
  const extras = [];

  (fontUnica.categoriesUsuari || []).forEach((nom, idx) => {
    const slug = slugTaxonomia(nom) || `usr-${idx}`;
    const id = `fu-cat-${slug}`;
    if (idsJa.has(id) || etiquetesJa.has(plegaText(nom))) return;
    idsJa.add(id);
    etiquetesJa.add(plegaText(nom));
    extras.push({
      id,
      label: `🏷️ ${nom}`,
      textBase: nom,
      rol: 'categoria',
      esEtiquetaSistema: false,
      esUsuariFontUnica: true,
      troncId: 'natura-i-patrimoni',
      parentCategoryId: null,
      x: 52 + ((idx * 9) % 36),
      y: posYBase + ((idx * 14) % 58),
      keywords: tokenitza(nom),
    });
  });

  (fontUnica.etiquetesUsuari || []).forEach((nom, idx) => {
    const slug = slugTaxonomia(nom) || `usr-tag-${idx}`;
    const id = `fu-tag-${slug}`;
    if (idsJa.has(id) || etiquetesJa.has(plegaText(nom))) return;
    idsJa.add(id);
    etiquetesJa.add(plegaText(nom));
    extras.push({
      id,
      label: nom,
      textBase: nom,
      rol: 'etiqueta',
      esEtiquetaSistema: false,
      esUsuariFontUnica: true,
      troncId: 'natura-i-patrimoni',
      parentCategoryId: actualitzats[0]?.id || null,
      x: 50 + ((idx * 11) % 38),
      y: 30 + ((idx * 13) % 54),
      keywords: tokenitza(nom),
    });
  });

  return [...actualitzats, ...extras];
}

/** Buida l'exemple d'El Rentonar + Sóc de Poble perquè la persona enxufe només la seua web o els seus títols */
export function buidaExempleSocDePoble(estat) {
  const nextUndo = empilaUndo(estat);
  return {
    ...estat,
    modePropiBuit: true,
    items: estat.items.filter((it) => it.isImported),
    undoStack: nextUndo,
  };
}

/** Restaura l'exemple públic de Sóc de Poble + El Rentonar conservant el que l'usuari haja importat */
export function restauraExempleSocDePoble(estat, corpusComplet = LLAVOR_RAPIDA_JOC) {
  const nextUndo = empilaUndo(estat);
  const rehidratat = hidrataCorpusCompletEnEstat(
    { ...estat, modePropiBuit: false, undoStack: nextUndo },
    corpusComplet
  );
  return { ...rehidratat, modePropiBuit: false };
}

/** Persisteix el delta compacte de la partida utilitzant la capa canònica src/config/storage.js.
 *  Torna la marca ISO si ha quedat escrit i null si el navegador no l'ha pogut desar (quota o capa
 *  bloquejada), perquè la vista ho puga dir (K4-CL22-02). */
export function desaEstatJoc(estat, userId = null) {
  const assignacions = {};
  const posicionsCartes = {};
  const tagsCartes = {};

  for (const it of estat.items) {
    if (!it.isImported) {
      const safataDefecte = it.initialTray === 'revisar' ? 'revisar' : (it.suggestedCategoryId || 'revisar');
      if (it.categoryId !== safataDefecte) {
        assignacions[it.id] = it.categoryId;
      }
      if (it.tags && it.tags.length > 0) {
        tagsCartes[it.id] = it.tags.slice(0, 6);
      }
      if (it.posModificada) {
        posicionsCartes[it.id] = { x: Math.round(it.x), y: Math.round(it.y) };
      }
    }
  }

  const payload = {
    schema: SCHEMA_JOC_V2,
    darrerDesatIso: new Date().toISOString(),
    modePropiBuit: Boolean(estat.modePropiBuit),
    conceptes: estat.conceptes,
    assignacions,
    tagsCartes,
    posicionsCartes,
    // K4-CL22-02 · Totes les importades: el sostre ja s'ha aplicat en importar.
    itemsImportats: estat.items.filter((it) => it.isImported),
  };

  return setVal(clauStoragePerUsuari(userId), payload) ? payload.darrerDesatIso : null;
}

export function reiniciaEstatJoc(corpus, userId = null) {
  delVal(clauStoragePerUsuari(userId));
  return creaEstatInicialJoc(corpus, userId);
}

function empilaUndo(estat) {
  const instantania = {
    conceptes: estat.conceptes.map((c) => ({ ...c })),
    items: estat.items.map((it) => ({ ...it, tags: [...(it.tags || [])] })),
  };
  return [instantania, ...(estat.undoStack || [])].slice(0, 25);
}

export function desfesUltimaAccio(estat) {
  if (!estat.undoStack || estat.undoStack.length === 0) return estat;
  const [anterior, ...resta] = estat.undoStack;
  return {
    ...estat,
    conceptes: anterior.conceptes,
    items: anterior.items,
    undoStack: resta,
  };
}

export function assignarCartaACategoria(estat, itemId, categoryId) {
  const nextUndo = empilaUndo(estat);
  const nextItems = estat.items.map((it) => (it.id === itemId ? { ...it, categoryId } : it));
  return { ...estat, items: nextItems, undoStack: nextUndo };
}

/** Mutació reversible d'1 clic Categoria <-> Etiqueta sota els 2 Grans Mons sense perdre cap carta */
export function mutarRolConcepte(estat, concepteId, troncOverride = null) {
  const concepte = estat.conceptes.find((c) => c.id === concepteId);
  if (!concepte) return estat;

  const troncDesti = normalitzaTroncId(troncOverride || concepte.troncId);
  // Gauntlet v1.2.30 UTMR-02 · Un món demanat explícitament és tria de la persona (vegeu canviaTroncConcepte).
  const marcaTria = troncOverride ? { troncTriat: true } : {};

  if (concepte.rol === 'etiqueta') {
    // Promou Etiqueta -> Categoria!
    const nextUndo = empilaUndo(estat);
    const nomNet = plegaText(concepte.textBase || concepte.label);
    const nextConceptes = estat.conceptes.map((c) =>
      c.id === concepteId
        ? { ...c, rol: 'categoria', troncId: troncDesti, parentCategoryId: null, ...marcaTria }
        : c
    );
    const nextItems = estat.items.map((it) => {
      if (it.categoryId === concepte.id) return it;
      const teEtiqueta = (it.tags || []).some((t) => plegaText(t) === nomNet);
      if (teEtiqueta && (!concepte.esEtiquetaSistema || it.categoryId === 'revisar')) {
        return { ...it, categoryId: concepte.id };
      }
      return it;
    });
    return { ...estat, conceptes: nextConceptes, items: nextItems, undoStack: nextUndo };
  }

  // Degrada Categoria -> Etiqueta
  if (concepte.esEtiquetaSistema) {
    const nextUndo = empilaUndo(estat);
    const nextConceptes = estat.conceptes.map((c) =>
      c.id === concepteId
        ? { ...c, rol: 'etiqueta', troncId: troncDesti, parentCategoryId: null, ...marcaTria }
        : c
    );
    return { ...estat, conceptes: nextConceptes, undoStack: nextUndo };
  }

  const altresCistelles = estat.conceptes.filter((c) => esCistellaActiva(c) && c.id !== concepteId);
  if (altresCistelles.length === 0) return estat;

  const mareDesti =
    altresCistelles.find((c) => normalitzaTroncId(c.troncId) === troncDesti) || altresCistelles[0];

  const nextUndo = empilaUndo(estat);
  const etiquetaNeta = (concepte.textBase || concepte.label).replace(/^[^\p{L}\p{N}]+/u, '').trim() || concepte.label;

  const nextConceptes = estat.conceptes.map((c) => {
    if (c.id === concepteId) {
      return {
        ...c,
        rol: 'etiqueta',
        troncId: normalitzaTroncId(mareDesti.troncId),
        parentCategoryId: mareDesti.id,
      };
    }
    if (c.parentCategoryId === concepteId) {
      return { ...c, parentCategoryId: mareDesti.id };
    }
    return c;
  });

  const nextItems = estat.items.map((it) => {
    if (it.categoryId === concepteId) {
      const nousTags = it.tags?.includes(etiquetaNeta)
        ? it.tags
        : [...(it.tags || []), etiquetaNeta];
      return {
        ...it,
        categoryId: mareDesti.id,
        tags: nousTags,
      };
    }
    return it;
  });

  return { ...estat, conceptes: nextConceptes, items: nextItems, undoStack: nextUndo };
}

export function canviaTroncConcepte(estat, concepteId, nouTroncId) {
  const nextUndo = empilaUndo(estat);
  const netTronc = normalitzaTroncId(nouTroncId);
  /* Gauntlet v1.2.30 UTMR-02 · La marca troncTriat fa que sincronitzaConceptesAmbFontUnica conserve
     este món en recarregar o canviar de llengua; desfer-ho torna al món de la Font Única. */
  const nextConceptes = estat.conceptes.map((c) =>
    c.id === concepteId ? { ...c, troncId: netTronc, troncTriat: true } : c
  );
  return { ...estat, conceptes: nextConceptes, undoStack: nextUndo };
}

export function crearConcepteNou(estat, { label, troncId = 'natura-i-patrimoni', rol = 'categoria', parentCategoryId = null }) {
  const net = String(label || '').trim().slice(0, 64);
  if (!net) return estat;
  const troncNorm = normalitzaTroncId(troncId);
  const slug = plegaText(net).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'concepte';
  const idBase = `usr-${slug}`;
  let id = idBase;
  let n = 2;
  const existents = new Set(estat.conceptes.map((c) => c.id));
  while (existents.has(id)) {
    id = `${idBase}-${n}`;
    n += 1;
  }
  const cistellesMateixTronc = estat.conceptes.filter((c) => esCistellaActiva(c) && normalitzaTroncId(c.troncId) === troncNorm);
  const mare = rol === 'etiqueta'
    ? (parentCategoryId || cistellesMateixTronc[0]?.id || null)
    : null;

  const nextUndo = empilaUndo(estat);
  const nou = {
    id,
    label: net,
    textBase: net,
    rol,
    esEtiquetaSistema: false,
    troncId: troncNorm,
    parentCategoryId: mare,
    x: troncNorm === 'tic' ? 72 + ((estat.conceptes.length * 7) % 20) : 18 + ((estat.conceptes.length * 11) % 34),
    y: 24 + ((estat.conceptes.length * 13) % 58),
    keywords: tokenitza(net),
  };

  return {
    ...estat,
    conceptes: [...estat.conceptes, nou],
    undoStack: nextUndo,
  };
}

export function moureConcepte2D(estat, concepteId, x, y) {
  const nx = Math.max(4, Math.min(94, Math.round(x * 10) / 10));
  const ny = Math.max(8, Math.min(90, Math.round(y * 10) / 10));
  return {
    ...estat,
    conceptes: estat.conceptes.map((c) => (c.id === concepteId ? { ...c, x: nx, y: ny } : c)),
  };
}

export function traureManetaPerJugar(estat, quantitat = 7) {
  const candidats = estat.items.filter((it) => it.categoryId !== 'revisar');
  if (candidats.length === 0) return estat;
  // Prioritza cartes amb foto real perquè siga un gust jugar!
  const ambFoto = candidats.filter((it) => Boolean(it.image));
  const font = ambFoto.length >= quantitat ? ambFoto : candidats;
  const escollits = new Set(font.slice(0, quantitat).map((it) => it.id));
  const nextUndo = empilaUndo(estat);
  return {
    ...estat,
    items: estat.items.map((it) => (escollits.has(it.id) ? { ...it, categoryId: 'revisar' } : it)),
    undoStack: nextUndo,
  };
}

export function aplicarSuggerimentsPendents(estat) {
  const cistellesIds = new Set(estat.conceptes.filter(esCistellaActiva).map((c) => c.id));
  const fallbackCat = estat.conceptes.find(esCistellaActiva)?.id || 'reivindicant';
  const classificats = estat.items.filter((it) => it.categoryId !== 'revisar');
  const nextUndo = empilaUndo(estat);

  const nextItems = estat.items.map((it) => {
    if (it.categoryId !== 'revisar') return it;
    if (it.suggestedCategoryId && cistellesIds.has(it.suggestedCategoryId)) {
      return { ...it, categoryId: it.suggestedCategoryId };
    }
    const sugg = suggereixPerItemSSOT(it, estat.conceptes, cistellesIds);
    const pred = classificaTextDeterminista(it, estat.conceptes, classificats, {
      fallbackCategoryId: sugg.categoryId || fallbackCat,
    });
    return {
      ...it,
      categoryId: cistellesIds.has(pred.categoryId) ? pred.categoryId : fallbackCat,
      tags: pred.tags,
    };
  });

  return { ...estat, items: nextItems, undoStack: nextUndo };
}

function extrauPrimeraImatgeHtml(html = '') {
  if (!html || typeof html !== 'string') return '';
  const match = html.slice(0, 20000).match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? urlSeguraExterna(pujaMiniaturaBloggerAS640(match[1])) : '';
}

function parsejaXmlWpORss(xmlText) {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) return [];

  // Mapa d'attachments per a WordPress WXR (_thumbnail_id -> attachment_url)
  const attachments = new Map();
  const itemsXml = Array.from(doc.querySelectorAll('item, entry')).slice(0, MAX_IMPORTED_ITEMS);

  for (const node of itemsXml) {
    const postType = node.getElementsByTagName('wp:post_type')[0]?.textContent?.trim();
    const postId = node.getElementsByTagName('wp:post_id')[0]?.textContent?.trim();
    const attUrl = node.getElementsByTagName('wp:attachment_url')[0]?.textContent?.trim();
    if (postType === 'attachment' && postId && attUrl) {
      attachments.set(postId, urlSeguraExterna(attUrl));
    }
  }

  const resultat = [];
  for (const node of itemsXml) {
    const postType = node.getElementsByTagName('wp:post_type')[0]?.textContent?.trim();
    if (postType === 'attachment' || postType === 'nav_menu_item') continue;

    const title = node.querySelector('title')?.textContent?.trim() || '';
    if (!title) continue;

    const linkNode = node.querySelector('link');
    const link = urlSeguraExterna(
      linkNode?.getAttribute('href') || linkNode?.textContent?.trim() || ''
    );
    const pubDate =
      node.querySelector('pubDate, published, updated')?.textContent?.trim() || '';

    const cats = Array.from(node.querySelectorAll('category'))
      .map((c) => c.getAttribute('term') || c.textContent || '')
      .map((s) => s.trim())
      .filter(Boolean);

    // 1. WXR Yoast / RankMath SEO image o _thumbnail_id
    let seoImage = '';
    const metas = Array.from(node.getElementsByTagName('wp:postmeta'));
    let thumbId = '';
    for (const meta of metas) {
      const k = meta.getElementsByTagName('wp:meta_key')[0]?.textContent?.trim();
      const v = meta.getElementsByTagName('wp:meta_value')[0]?.textContent?.trim();
      if (k === '_thumbnail_id' && v) thumbId = v;
      if ((k === '_yoast_wpseo_opengraph-image' || k === 'rank_math_facebook_image') && v) {
        seoImage = urlSeguraExterna(v);
      }
    }
    if (!seoImage && thumbId && attachments.has(thumbId)) {
      seoImage = attachments.get(thumbId);
    }

    // 2. RSS media:thumbnail / media:content / enclosure
    if (!seoImage) {
      const mediaThumb =
        node.getElementsByTagName('media:thumbnail')[0]?.getAttribute('url') ||
        node.getElementsByTagName('media:content')[0]?.getAttribute('url') ||
        node.querySelector('enclosure[type^="image"]')?.getAttribute('url') ||
        '';
      seoImage = urlSeguraExterna(pujaMiniaturaBloggerAS640(mediaThumb));
    }

    // 3. Fallback a la primera imatge del contingut
    const contentEncoded =
      node.getElementsByTagName('content:encoded')[0]?.textContent ||
      node.querySelector('content, description, summary')?.textContent ||
      '';
    if (!seoImage && contentEncoded) {
      seoImage = extrauPrimeraImatgeHtml(contentEncoded);
    }

    const plainExcerpt = contentEncoded
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);

    resultat.push({
      title,
      date: pubDate ? pubDate.slice(0, 16) : '',
      image: seoImage,
      excerpt: plainExcerpt,
      sourceUrl: link,
      tags: cats.slice(0, 5),
    });
  }
  return resultat;
}

function parsejaJsonUniversal(parsed) {
  // Cas A: Instantània completa pròpia de Cada Cosa al Seu Lloc
  if (parsed && (parsed.schema === SCHEMA_JOC_V2 || parsed.schema === 'sdp.cada-cosa-al-seu-lloc.v1')) {
    return { tipus: 'instantania_propia', snapshot: parsed };
  }

  // Cas B: Blogger Feed JSON (feed.entry)
  if (parsed?.feed?.entry && Array.isArray(parsed.feed.entry)) {
    const items = parsed.feed.entry.slice(0, MAX_IMPORTED_ITEMS).map((entry) => {
      const title = entry.title?.$t?.trim() || '';
      const altLink = (entry.link || []).find((l) => l.rel === 'alternate')?.href || '';
      const thumb = pujaMiniaturaBloggerAS640(entry.media$thumbnail?.url || '');
      const cats = (entry.category || []).map((c) => c.term).filter(Boolean);
      const summary = (entry.summary?.$t || entry.content?.$t || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      return {
        title,
        date: (entry.published?.$t || '').slice(0, 10),
        image: urlSeguraExterna(thumb),
        excerpt: summary,
        sourceUrl: urlSeguraExterna(altLink),
        tags: cats.slice(0, 5),
      };
    }).filter((x) => x.title);
    return { tipus: 'llista_items', formatDetectat: 'blogger_json', items };
  }

  // Cas C: Array JSON (WordPress REST API wp/v2/posts o exportació genèrica)
  const llista = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.posts)
      ? parsed.posts
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;

  if (llista) {
    const items = llista.slice(0, MAX_IMPORTED_ITEMS).map((raw) => {
      const title =
        (typeof raw.title === 'string' ? raw.title : raw.title?.rendered) ||
        raw.name ||
        '';
      const seoImg =
        raw.yoast_head_json?.og_image?.[0]?.url ||
        raw.jetpack_featured_media_url ||
        raw._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
        raw.heroImage ||
        raw.image ||
        raw.thumbnail ||
        extrauPrimeraImatgeHtml(raw.content?.rendered || '');
      const excerptRaw =
        (typeof raw.excerpt === 'string' ? raw.excerpt : raw.excerpt?.rendered) ||
        raw.summary ||
        '';
      return {
        title: String(title || '').replace(/<[^>]+>/g, '').trim(),
        date: String(raw.date || raw.published || '').slice(0, 10),
        image: urlSeguraExterna(pujaMiniaturaBloggerAS640(seoImg)),
        excerpt: String(excerptRaw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180),
        sourceUrl: urlSeguraExterna(raw.link || raw.url || raw.sourceUrl || ''),
        tags: Array.isArray(raw.tags) ? raw.tags.map(String).slice(0, 5) : [],
      };
    }).filter((x) => x.title);
    return { tipus: 'llista_items', formatDetectat: 'json_estructurat', items };
  }

  return { tipus: 'llista_items', formatDetectat: 'desconegut', items: [] };
}

function parsejaLiniesCarpetaRevisar(text) {
  const linies = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2)
    .slice(0, MAX_IMPORTED_ITEMS);

  return linies.map((linia) => {
    // Suporta Markdown "- [Títol](https://...)" o fitxers de carpeta "Recursos/ document_final.pdf"
    const mdMatch = linia.match(/^[-*•\d.)\s]*\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
    if (mdMatch) {
      return {
        title: mdMatch[1].trim(),
        date: '',
        image: '',
        excerpt: '',
        sourceUrl: urlSeguraExterna(mdMatch[2]),
        tags: [],
      };
    }

    const neta = linia.replace(/^[-*•│├└─\s]+/, '').trim();
    const extMatch = neta.match(/\.(pdf|docx?|xlsx?|pptx?|mp4|mp3|png|jpe?g|webp|md|txt)$/i);
    const formatTag = extMatch ? extMatch[1].toUpperCase() : '';
    const senseExt = extMatch ? neta.slice(0, -extMatch[0].length) : neta;
    const partsCarpeta = senseExt.split(/[\\/]/).filter(Boolean);
    const nomFitxer = (partsCarpeta.at(-1) || senseExt).replace(/[_-]+/g, ' ').trim();
    const carpeta = partsCarpeta.length > 1 ? partsCarpeta.slice(0, -1).join(' / ') : '';

    return {
      title: nomFitxer || neta,
      date: '',
      image: '',
      excerpt: carpeta ? `Carpeta d'origen: ${carpeta}` : '',
      pathHint: carpeta,
      sourceUrl: '',
      tags: formatTag ? [formatTag] : [],
    };
  }).filter((x) => x.title.length >= 2);
}

/** Importa qualsevol entrada de l'usuari (Carpeta "Revisar", WordPress JSON/XML, RSS o instantània) */
export function importaContingutUniversal(estat, rawInput, { autoClassifica = false } = {}) {
  const retallat = String(rawInput || '').slice(0, MAX_INPUT_CHARS).trim();
  if (!retallat) return { estat, importats: 0, formatDetectat: 'buit' };

  if (retallat.startsWith('{') || retallat.startsWith('[')) {
    try {
      const parsed = JSON.parse(retallat);
      const resJson = parsejaJsonUniversal(parsed);
      if (resJson.tipus === 'instantania_propia') {
        const snap = resJson.snapshot;
        const conceptes = Array.isArray(snap.conceptes) && snap.conceptes.length
          ? migraConceptesDesats(snap)
          : estat.conceptes;
        const assignacions = snap.assignacions || {};
        const tagsCartes = snap.tagsCartes || {};
        const baseActualitzats = estat.items
          .filter((it) => !it.isImported)
          .map((it) => {
            const catBruta = assignacions[it.id];
            const catNorm = catBruta && Object.hasOwn(MAPA_FALLBACK_V1_A_V2, catBruta)
              ? MAPA_FALLBACK_V1_A_V2[catBruta]
              : catBruta;
            return {
              ...it,
              categoryId: catNorm || it.categoryId,
              tags: tagsCartes[it.id] || it.tags,
            };
          });
        const importatsSnapTots = Array.isArray(snap.itemsImportats) ? snap.itemsImportats : [];
        // K4-CL22-02 · La instantània substituïx les importades i també respecta el sostre únic.
        // Migració preservadora V1→V2 (auditoria Codex 23/24→24/24): remapeja ids legacy també als itemsImportats.
        const cistellesSnap = new Set(conceptes.filter(esCistellaActiva).map((c) => c.id));
        const importatsSnap = importatsSnapTots.slice(0, MAX_IMPORTATS_TOTALS).map((it) => {
          if (!it || typeof it !== 'object') return it;
          const catNorm = it.categoryId && Object.hasOwn(MAPA_FALLBACK_V1_A_V2, it.categoryId)
            ? MAPA_FALLBACK_V1_A_V2[it.categoryId]
            : it.categoryId;
          return {
            ...it,
            categoryId: catNorm && (catNorm === 'revisar' || cistellesSnap.has(catNorm)) ? catNorm : 'revisar',
          };
        });
        return {
          estat: {
            ...estat,
            conceptes,
            items: [...importatsSnap, ...baseActualitzats],
            undoStack: empilaUndo(estat),
          },
          importats: importatsSnap.length + Object.keys(assignacions).length,
          formatDetectat: 'instantania_propia',
          foraPelSostre: importatsSnapTots.length - importatsSnap.length,
        };
      }
      return incorporaItemsImportats(estat, resJson.items, resJson.formatDetectat, autoClassifica);
    } catch {
      // Si no és JSON vàlid, continua a XML o línies
    }
  }

  if (retallat.startsWith('<') && /<(rss|feed|channel|item|entry|wp:)/i.test(retallat.slice(0, 4000))) {
    const xmlItems = parsejaXmlWpORss(retallat);
    if (xmlItems.length > 0) {
      return incorporaItemsImportats(estat, xmlItems, 'xml_wp_rss', autoClassifica);
    }
  }

  const liniaItems = parsejaLiniesCarpetaRevisar(retallat);
  return incorporaItemsImportats(estat, liniaItems, 'carpeta_revisar', autoClassifica);
}

function incorporaItemsImportats(estat, llistaCrua, formatDetectat, autoClassifica) {
  if (!llistaCrua || llistaCrua.length === 0) {
    return { estat, importats: 0, formatDetectat };
  }

  // K4-CL22-02 · Només entren les places lliures del sostre únic; la resta es declara.
  const jaImportats = estat.items.filter((it) => it.isImported).length;
  const admesos = llistaCrua.slice(0, Math.max(0, MAX_IMPORTATS_TOTALS - jaImportats));
  const foraPelSostre = llistaCrua.length - admesos.length;
  if (admesos.length === 0) {
    return { estat, importats: 0, formatDetectat, foraPelSostre };
  }

  const titolsExistents = new Map();
  for (const ex of estat.items) {
    titolsExistents.set(plegaText(ex.title), ex);
  }

  const classificats = estat.items.filter((it) => it.categoryId !== 'revisar');
  const nousItems = admesos.map((it, idx) => {
    const pred = classificaTextDeterminista(it, estat.conceptes, classificats);
    const bessoExistent = titolsExistents.get(plegaText(it.title));
    const poble = detectaPobleDeterminista(`${it.title} ${it.tags?.join(' ') || ''}`);
    const idSegur = `imp-${idx + 1}-${plegaText(it.title).replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'element'}-${estat.items.length + idx}`;

    return {
      id: idSegur,
      title: it.title,
      date: it.date || 'Carpeta pròpia',
      image: it.image || '',
      excerpt: it.excerpt || '',
      poble,
      sourceUrl: it.sourceUrl || '',
      isTwin: Boolean(bessoExistent),
      sources: it.sourceUrl ? [{ label: 'Font importada', url: it.sourceUrl }] : [],
      suggestedTroncId: pred.troncId,
      suggestedCategoryId: pred.categoryId,
      categoryId: autoClassifica ? pred.categoryId : 'revisar',
      tags: pred.tags,
      x: 14 + ((idx * 19) % 72),
      y: 20 + ((idx * 23) % 62),
      isImported: true,
    };
  });

  return {
    estat: {
      ...estat,
      items: [...nousItems, ...estat.items],
      undoStack: empilaUndo(estat),
    },
    importats: nousItems.length,
    formatDetectat,
    foraPelSostre,
  };
}

/** Construeix rutes candidates per enxufar una web WordPress, Blogger o un feed RSS públic */
export function candidatsFeedDeUrlWeb(rawUrl) {
  const neta = urlSeguraExterna(rawUrl);
  if (!neta) return [];
  const u = new URL(neta);
  if (/\.(json|xml|rss|atom)$/i.test(u.pathname) || u.pathname.includes('/wp-json/') || u.pathname.includes('/feeds/')) {
    return [u.href];
  }
  const base = `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  return [
    `${base}/wp-json/wp/v2/posts?_embed=1&per_page=50`,
    `${base}/feeds/posts/summary?alt=json&max-results=50`,
    `${base}/feed/`,
    u.href,
  ];
}

/** Exporta la partida sencera com a JSON reutilitzable */
export function exportaInstantaniaJson(estat) {
  const assignacions = {};
  const tagsCartes = {};
  for (const it of estat.items) {
    if (!it.isImported) {
      assignacions[it.id] = it.categoryId;
      tagsCartes[it.id] = it.tags || [];
    }
  }
  return JSON.stringify(
    {
      schema: SCHEMA_JOC_V2,
      generatEl: new Date().toISOString(),
      llicencia: 'CC BY-SA 4.0',
      conceptes: estat.conceptes,
      assignacions,
      tagsCartes,
      itemsImportats: estat.items.filter((it) => it.isImported),
    },
    null,
    2
  );
}

/** Exporta OPML 2.0 per a lectors RSS */
export function exportaOpmlRss(estat) {
  const cistelles = estat.conceptes.filter(esCistellaActiva);
  const escapa = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const outlines = TRONCS_MONS_2.map((tronc) => {
    const cats = cistelles.filter((c) => normalitzaTroncId(c.troncId) === tronc.id);
    const fills = cats
      .map(
        (c) =>
          `      <outline text="${escapa(c.label)}" title="${escapa(c.label)}" category="/${escapa(tronc.id)}/${escapa(c.id)}" />`
      )
      .join('\n');
    return `    <outline text="${escapa(tronc.labels.ca)}" title="${escapa(tronc.labels.ca)}">\n${fills}\n    </outline>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>Cada Cosa al Seu Lloc · Sóc de Poble (OPML 2.0)</title>\n  </head>\n  <body>\n${outlines}\n  </body>\n</opml>\n`;
}

/** Genera la Proposta Ciutadana d'Etiquetes de Sistema i Categories sota CC BY-SA 4.0 llesta per al /xat o Markdown */
export function generaPropostaCiutadana(estat, notaUsuari = '', idioma = 'ca') {
  const categories = estat.conceptes.filter((c) => c.rol === 'categoria');
  const etiquetesSistema = estat.conceptes.filter((c) => c.esEtiquetaSistema);
  const etiquetesSecundaries = estat.conceptes.filter((c) => !c.esEtiquetaSistema && c.rol === 'etiqueta');
  const cistelles = estat.conceptes.filter(esCistellaActiva);
  const recomptePerCat = new Map();
  for (const it of estat.items) {
    recomptePerCat.set(it.categoryId, (recomptePerCat.get(it.categoryId) || 0) + 1);
  }

  const classificades = estat.items.filter((it) => it.categoryId !== 'revisar').length;
  const pendents = recomptePerCat.get('revisar') || 0;

  const capcaleraPerIdioma = {
    ca: '🤝 Proposta col·lectiva per a «Cada cosa al seu lloc» (CC BY-SA 4.0)',
    es: '🤝 Propuesta colectiva para «Cada cosa en su sitio» (CC BY-SA 4.0)',
    en: '🤝 Community taxonomy proposal for “Everything in Its Place” (CC BY-SA 4.0)',
    eu: '🤝 «Gauza bakoitza bere lekuan» proposamen kolektiboa (CC BY-SA 4.0)',
    gl: '🤝 Proposta colectiva para «Cada cousa no seu sitio» (CC BY-SA 4.0)',
  };

  const linies = [
    `# ${capcaleraPerIdioma[idioma] || capcaleraPerIdioma.ca}`,
    '',
    `- Publicacions ordenades: **${classificades}** de **${estat.items.length}** (pendents a Revisar: **${pendents}**).`,
    `- Estructura viva: **2 Categories mare** · **${etiquetesSistema.length} Etiquetes de sistema** · **${categories.length} Promogudes a Categoria** · **${etiquetesSecundaries.length} Etiquetes auxiliars**.`,
  ];

  if (notaUsuari && notaUsuari.trim()) {
    linies.push(`- Comentari de qui proposa: ${notaUsuari.trim().slice(0, 400)}`);
  }

  linies.push('');

  for (const tronc of TRONCS_MONS_2) {
    const titolTronc = tronc.labels[idioma] || tronc.labels.ca;
    linies.push(`## ${titolTronc}`);
    const catsTronc = cistelles.filter((c) => normalitzaTroncId(c.troncId) === tronc.id);
    for (const cat of catsTronc) {
      const n = recomptePerCat.get(cat.id) || 0;
      const rolMarca = cat.rol === 'categoria' ? 'Categoria' : 'Etiqueta de sistema';
      const nomCat = etiquetaLocalitzadaConcepte(cat, idioma);
      const tagsFills = etiquetesSecundaries
        .filter((e) => e.parentCategoryId === cat.id)
        .map((e) => `#${e.label}`);
      const sufixTags = tagsFills.length > 0 ? ` — Subetiquetes: ${tagsFills.join(', ')}` : '';
      linies.push(`- **${nomCat}** [${rolMarca}] (${n} publicacions)${sufixTags}`);
    }
    linies.push('');
  }

  linies.push('Ruta del joc viu: https://socdepoble.org/cada-cosa-al-seu-lloc');
  return linies.join('\n');
}
