#!/usr/bin/env node
/**
 * KIT_G7 · Normalitzador determinista per a l'Observatori i Motor Matinal del Node 0.
 *
 * Responsabilitats verificables sense IA:
 *  1. Normalització estricta de dates (ISO, RFC-2822, YYYYMMDD) a YYYY-MM-DD / YYYYMMDD
 *     sense truncar mai cadenes crues (adéu "Fri, 20 No" / "Wed, 26 Ju").
 *  2. Filtre determinista anti-soroll / anti-shorts / anti-hype sense evidència tècnica.
 *  3. Selecció deduplicada del Top N accionable (per defecte Top 5) creuada amb
 *     `estat_novetats_implementades.json`.
 *  4. Barrera fail-closed contra models prohibits (`qwen3*`, `iaia-maria*`, `iaia:latest`).
 */

export const MODEL_PROHIBIT_RE = /(?:^|\/)(?:qwen3|iaia(?:-maria)?(?:[:_-]|$))/i;

const MESOS_ANGLES = Object.freeze({
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', sept: '09', oct: '10', nov: '11', dec: '12'
});

const SHORTS_O_CLICKBAIT_RE = /(?:youtube\.com\/shorts\/|youtu\.be\/shorts\/|#shorts\b|\b(?:insane|mind[- ]?blown|rip\s+[a-z0-9]+|game\s*over|nobody\s+talks\s+about|everyone\s+is\s+switching|you\s+won'?t\s+believe|100x|10x\s+(?:engineer|developer)|destroy(?:s|ed)?\s+every)\b)/i;

const SENYAL_TECNIC_RE = /\b(?:react|vite|css|html|dom|bfcache|pagehide|unload|json-ld|schema\.org|nosnippet|wcag|aria|a11y|postgres|supabase|sql|rls|wordpress|php|nginx|caddy|linux|systemd|ollama|llama|cve|xss|csrf|csp|oidc|oauth|capacitor|android|ios|pwa|service\s*worker|manifest|rollup|esbuild|vitest|eslint)\b|https?:\/\/github\.com\/|https?:\/\/web\.dev\/|https?:\/\/developer\.|https?:\/\/ayudawp\.com\//i;

export function assertModelPermesNode0(model) {
  const nom = String(model ?? '').trim();
  if (!nom) {
    throw new Error('MODEL_NODE0_BUIT: cal especificar un model instal·lat i permès');
  }
  if (MODEL_PROHIBIT_RE.test(nom)) {
    throw new Error(`MODEL_PROHIBIT_NODE0: "${nom}" està prohibit (línia roja contra qwen3/iaia-maria/iaia)`);
  }
  return nom;
}

export function filtraModelsPermesosNode0(models) {
  if (!Array.isArray(models)) return [];
  return models
    .map((m) => String(m ?? '').trim())
    .filter((m) => m.length > 0 && !MODEL_PROHIBIT_RE.test(m));
}

function formatUtcYmd(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  const any = date.getUTCFullYear();
  if (any < 2000 || any > 2100) return null;
  const mes = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(date.getUTCDate()).padStart(2, '0');
  return `${any}-${mes}-${dia}`;
}

/**
 * Converteix dates ISO (`2026-12-01T07:30:00Z`), compactes (`20261201`),
 * `DD/MM/YYYY` o RFC-2822 (`Fri, 20 Nov 2026 08:15:00 GMT`) a `YYYY-MM-DD`.
 * Si la cadena és truncada ("Fri, 20 No", "Wed, 26 Ju") o invàlida, retorna `'0000-00-00'`.
 */
export function normalitzaDataISO(valor) {
  const invalid = '0000-00-00';
  if (valor === null || valor === undefined || valor === '') return invalid;
  if (valor instanceof Date) return formatUtcYmd(valor) || invalid;
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    return formatUtcYmd(new Date(valor > 1e12 ? valor : valor * 1000)) || invalid;
  }
  if (typeof valor !== 'string') return invalid;
  const s = valor.trim();
  const data = (y, m, d) => {
    const year = Number(y), month = Number(m), day = Number(d);
    if (year < 2000 || year > 2100) return invalid;
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() + 1 === month && dt.getUTCDate() === day
      ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : invalid;
  };
  const horaValida = (h, m, sec, zh, zm) =>
    (h === undefined || Number(h) <= 23) && (m === undefined || Number(m) <= 59) &&
    (sec === undefined || Number(sec) <= 59) && (zh === undefined || Number(zh) <= 23) &&
    (zm === undefined || Number(zm) <= 59);
  // Whole-string grammars: no Date.parse locale guesses, rollover or discarded suffix.
  const iso = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-](\d{2}):?(\d{2}))?)?$/i.exec(s);
  if (iso) return horaValida(iso[5], iso[6], iso[7], iso[8], iso[9]) ? data(iso[1], iso[3], iso[4]) : invalid;
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (compact) return data(compact[1], compact[2], compact[3]);
  const europea = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (europea) return data(europea[3], europea[2], europea[1]);
  const rfc = /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+)?(\d{1,2})\s+([A-Za-z]{3,4})\s+(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?(?:\s+(?:UT|UTC|GMT|[+-](?:0\d|1\d|2[0-3])[0-5]\d))?)?$/i.exec(s);
  if (rfc && MESOS_ANGLES[rfc[2].toLowerCase()] && horaValida(rfc[4], rfc[5], rfc[6])) {
    return data(rfc[3], MESOS_ANGLES[rfc[2].toLowerCase()], rfc[1]);
  }
  return invalid;
}

export function normalitzaDataCurtaYYYYMMDD(valor) {
  const iso = normalitzaDataISO(valor);
  return iso === '0000-00-00' ? '00000000' : iso.replace(/-/g, '');
}

export function normalitzaDataYYMMDD(valor) {
  const ymd = normalitzaDataCurtaYYYYMMDD(valor);
  return ymd === '00000000' ? 'sensedata' : ymd.slice(2);
}

export function normalitzaUrlCanonica(rawUrl) {
  const txt = String(rawUrl ?? '').trim();
  if (!txt) return '';
  try {
    const u = new URL(txt);
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) {
      if (/^(?:utm_|fbclid|gclid|ref|source)/i.test(k)) u.searchParams.delete(k);
    }
    const qs = u.searchParams.toString();
    return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '')}${qs ? `?${qs}` : ''}`;
  } catch {
    return txt.toLowerCase().replace(/\/+$/, '');
  }
}

export function clauDeduplicacioTitol(titol) {
  return String(titol ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function filtraSorollHype(article) {
  if (!article || typeof article !== 'object') {
    return { acceptat: false, motiu: 'registre_invalid' };
  }
  const url = String(article.url ?? '');
  const titol = String(article.titol ?? '');
  const resum = String(article.resumCurt ?? '');
  const combinat = `${url}\n${titol}\n${resum}`;

  if (/\[ERROR\b/i.test(resum) || !titol.trim()) {
    return { acceptat: false, motiu: 'registre_incomplet_o_error' };
  }
  if (/youtube\.com\/shorts\/|youtu\.be\/shorts\//i.test(url) || /#shorts\b/i.test(titol)) {
    return { acceptat: false, motiu: 'youtube_short_sense_profunditat' };
  }
  if (SHORTS_O_CLICKBAIT_RE.test(combinat) && !SENYAL_TECNIC_RE.test(combinat)) {
    return { acceptat: false, motiu: 'hype_sense_senyal_tecnic' };
  }
  if (resum.trim().length < 25) {
    return { acceptat: false, motiu: 'resum_massa_curt' };
  }
  return { acceptat: true, motiu: null };
}

function esJaImplementatODescartat(article, estatImplementades) {
  if (!estatImplementades || typeof estatImplementades !== 'object') return false;
  const items = estatImplementades.items && typeof estatImplementades.items === 'object'
    ? estatImplementades.items
    : estatImplementades;
  const urlCan = normalitzaUrlCanonica(article.url);
  const titolClau = clauDeduplicacioTitol(article.titol);
  const textGlobal = `${article.titol || ''} ${article.resumCurt || ''}`.toUpperCase();

  for (const reg of Object.values(items)) {
    if (!reg || typeof reg !== 'object') continue;
    const estat = String(reg.estat || '').toUpperCase();
    if (estat !== 'IMPLEMENTAT' && estat !== 'DESCARTAT') continue;
    if (reg.url && urlCan && normalitzaUrlCanonica(reg.url) === urlCan) return true;
    if (reg.titol && titolClau && clauDeduplicacioTitol(reg.titol) === titolClau) return true;
    if (reg.codi && /^P-AUT-\d+$/i.test(reg.codi) && textGlobal.includes(reg.codi.toUpperCase())) return true;
  }
  return false;
}

export function seleccionaTopAccionables(
  articles,
  { limit = 5, minUtilitat = 6, estatImplementades = null } = {}
) {
  const vistUrl = new Set();
  const vistTitol = new Set();
  const candidats = [];
  const estadistiques = {
    totalEntrada: Array.isArray(articles) ? articles.length : 0,
    descartatsVeredicteOUtilitat: 0,
    descartatsSorollHype: 0,
    descartatsJaImplementats: 0,
    descartatsDuplicats: 0
  };

  for (const art of articles || []) {
    if (!art || typeof art !== 'object') continue;
    const utilitatNum = ['number', 'string'].includes(typeof art.utilitat) ? Number(art.utilitat) : NaN;
    if (art.veredicte !== 'APLICAR_JA' || !Number.isFinite(utilitatNum) || utilitatNum < 0 || utilitatNum > 10 || utilitatNum < minUtilitat) {
      estadistiques.descartatsVeredicteOUtilitat += 1;
      continue;
    }
    const filtre = filtraSorollHype(art);
    if (!filtre.acceptat) {
      estadistiques.descartatsSorollHype += 1;
      continue;
    }
    if (esJaImplementatODescartat(art, estatImplementades)) {
      estadistiques.descartatsJaImplementats += 1;
      continue;
    }

    const dataISO = normalitzaDataISO(art.dataPublicacio || art.data || art.dataProcessat);
    candidats.push({
      ...art,
      dataISO,
      utilitatNum
    });
  }

  candidats.sort((a, b) => {
    if (b.dataISO !== a.dataISO) return b.dataISO.localeCompare(a.dataISO);
    if (b.utilitatNum !== a.utilitatNum) return b.utilitatNum - a.utilitatNum;
    return String(a.titol || '').localeCompare(String(b.titol || ''));
  });

  const deduplicats = [];
  for (const item of candidats) {
    const uClau = normalitzaUrlCanonica(item.url);
    const tClau = clauDeduplicacioTitol(item.titol);
    if ((uClau && vistUrl.has(uClau)) || (tClau && vistTitol.has(tClau))) {
      estadistiques.descartatsDuplicats += 1;
      continue;
    }
    if (uClau) vistUrl.add(uClau);
    if (tClau) vistTitol.add(tClau);
    deduplicats.push(item);
  }

  return { items: deduplicats.slice(0, limit), estadistiques };
}
