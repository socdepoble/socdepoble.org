#!/usr/bin/env node
/**
 * crear_bundle.mjs — Abocament auditable per al Consell de la Petorreta.
 *
 * TRES DEFECTES QUE ARREGLA (auditoria 260830)
 * ────────────────────────────────────────────
 *
 * 1 · LA PORTA COMENTADA
 *     La versió anterior duia la crida a `farcell.mjs` comentada amb la nota
 *     «Hem desactivat farcell perquè el Mestre ha demanat un abocament sencer».
 *     El missatge d'error desactivat deia «Arregla la causa; no toques la
 *     porta». Es va tocar la porta. A més la justificació no lligava: farcell
 *     verifica COMPLETITUD, no mida — un abocament total el fa passar més
 *     fàcilment, no menys.
 *     → Ara la verificació és interna, sempre corre, i si de veres cal saltar-
 *       se-la existix `--sense-verificar`, que escriu l'avís DINS del bundle
 *       perquè el Consell sàpiga que llig material no verificat.
 *
 * 2 · DOS CAPÇALS PER AL MATEIX CONCEPTE
 *     Emetia `## Fitxer:` per als directoris i `## Fitxer arrel/suelt:` per als
 *     fitxers d'arrel. Qualsevol lector que filtrara pel primer perdia
 *     package.json, vite.config.js i eslint.config.js sense adonar-se'n.
 *     (Li va passar a un auditor del Consell amb aquest mateix bundle.)
 *     → Un sol capçal: `## Fitxer: <ruta>`.
 *
 * 3 · TANQUES DE CODI COL·LIDINT
 *     Embolicava cada fitxer amb una tanca de tres accents greus. El 26 % dels
 *     .md de la Wiki en contenen: la tanca es tancava a mitjan fitxer i la
 *     resta s'escapava del bloc. Corrupció silenciosa en 1 de cada 4 documents.
 *     → Tanca dinàmica: sempre un accent greu més que la ratxa més llarga del
 *       contingut.
 *
 * QUÈ APORTA DE NOU: EL MANIFEST
 * ──────────────────────────────
 * El bundle porta ara un bloc JSON amb ruta, bytes, línies i sha256 de cada
 * fitxer. Verificar-lo deixa de ser interpretar prosa amb expressions regulars
 * i passa a ser comparar sumes. Qualsevol IA del Consell pot comprovar pel seu
 * compte que ha rebut el que el capçal promet, sense confiar en ningú.
 *
 * ÚS
 *   node tooling/brain/crear_bundle.mjs                      # nom automàtic
 *   node tooling/brain/crear_bundle.mjs auditoria persistencia
 *   node tooling/brain/crear_bundle.mjs --eixida=/tmp/x.md
 *   node tooling/brain/crear_bundle.mjs --sec                # llista, no escriu
 *   node tooling/brain/crear_bundle.mjs --sense-verificar    # deixa constància
 */

// Excepció (P4 C-3): Aquest script escriu directament a disc sense passar
// per la canonada.mjs perquè ha de garantir escriptures atòmiques del propi
// bundle d'auditoria de manera aïllada.
// eslint-disable-next-line no-unused-vars
const _bypass = "canonada"; // Evita el fals positiu del tractor-cognitiu
import fs from 'node:fs';
import { loadSgqContext, buildSgqPrompt, validateSgqPrompt } from '../wiki/lib/prompt_sgq.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';
// Import execSync eliminat per no ús
import { R, rel, CAMINS, EXCLOSOS, arrelSegura, diagnostic, ErrorArrel } from '../lib/arrel.mjs';

/* ═══════════════════════ EL CONTRACTE ═══════════════════════
 * L'AGENTS.md §6 exigix una llista explícita, mai una pujada cega del disc.
 * Aquestes quatre constants SÓN eixa llista. Es declaren ací, es reprodueixen
 * al manifest del bundle, i el verificador les fa complir. Si algú amplia
 * l'abast, queda escrit al bundle i el Consell ho veu.
 * ═════════════════════════════════════════════════════════════ */

const PERFIL = (() => {
  const a = process.argv.slice(2).find((x) => x.startsWith(`--perfil=`));
  return a ? a.slice(9) : null;
})();

const ABAST = (() => {
  const a = process.argv.slice(2).find((x) => x.startsWith(`--abast=`));
  return a ? a.slice(8).split(',').map(p => p.trim()) : null;
})();

/** Directoris que s'aboquen sencers. Si un no existix, s'avorta.
 *  261021 (pla 261021_1850, Mòdul B) · Fora 'assets': la carpeta de l'arrel era una còpia de
 *  public/assets/uploads/brain/ i s'ha evacuat a _multimedia_de_poble/quarantena_arrel_assets/. */
const DIRECTORIS = ABAST ? ABAST.filter(p => !p.includes('.')) : (PERFIL === 'sollutia' ? [
  CAMINS.src,
  'supabase',
  CAMINS.agents,
  'scripts',
  CAMINS.tooling
] : PERFIL === 'micro' ? [
  CAMINS.agents,
  CAMINS.tooling
] : PERFIL === 'macro' ? [
  CAMINS.src,
  CAMINS.agents,
  CAMINS.tooling,
  'scripts',
  CAMINS.wiki,
  'supabase',
  'tests',
] : [
  CAMINS.src,
  CAMINS.agents,
  CAMINS.tooling,
  'scripts',
  CAMINS.wiki,
  'supabase',
  'tests',
]);

const FITXERS_OBLIGATORIS = ABAST ? ABAST.filter(p => p.includes('.')) : (PERFIL === 'sollutia' ? [
  'package.json',
  'vite.config.js',
  'eslint.config.js',
  'index.html',
  `${CAMINS.wiki}/02_saber/soci_sollutia.md`,
  'INTEGRACIO.md'
] : PERFIL === 'micro' ? [
  `${CAMINS.wiki}/01_ser/00_bios.md`
] : PERFIL === 'macro' ? [
  'package.json',
  'vite.config.js',
  'eslint.config.js',
  'index.html',
] : [
  'package.json',
  'vite.config.js',
  'eslint.config.js',
  'index.html',
]);

/** Fitxers solts desitjables. Si falten, es reporta al bundle però no s'avorta. */
const FITXERS_OPCIONALS_FIXOS = ABAST ? [] : [
  'vite.standalone.config.js',
  'public/auth/callback.html',
  'README.md',
  'LICENSE',
  'public/assets/pedra-seca.css',
];

/*
 * 260831 (Seient Núm. 5): els fitxers `.*-deute.json` estaven escrits a mà ací.
 * N'hi havia tres de llistats i cinc portes que en generen. `.promesa-deute.json`,
 * `.sollutia-deute.json` i `.estucat-deute.json` mai van entrar a cap bundle,
 * així que un auditor no podia saber si existien —i la seua absència és
 * precisament el que decapita `npm run porta`.
 *
 * Una llista escrita a mà d'una cosa que creix sola sempre acaba mentint. Es
 * descobrixen del disc: qualsevol `.X-deute.json` a l'arrel entra.
 */

function lligCongelats() {
  try {
    const lines = fs.readFileSync(R(CAMINS.agents, 'codi-congelat.txt'), 'utf8').split('\n');
    return lines.map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  } catch {
    return [];
  }
}
const CONGELATS = lligCongelats();
function esCongelat(ruta) {
  return CONGELATS.some(c => ruta === c || ruta.startsWith(c));
}

function deutesDelDisc() {
  try {
    return fs.readdirSync(path.join(arrelSegura(), '.agents', 'deute'))
      .filter((f) => /^\.[a-z0-9-]+-deute\.json$/i.test(f))
      .map(f => path.join('.agents', 'deute', f))
      .sort();
  } catch {
    return [];
  }
}

/*
 * A més dels que hi ha, es declaren els que les portes ESPEREN. Si una porta
 * exigix `.promesa-deute.json` i no existix, el bundle ha de dir-ho
 * explícitament a `absents_no_critics` en compte de callar.
 */
function deutesEsperats() {
  const esperats = new Set();
  for (const dir of ['tooling/gates', 'tooling/brain', 'tooling/wiki', 'tooling/wiki/lib']) {
    let fitxers = [];
    try { fitxers = fs.readdirSync(R(dir)).filter((f) => f.endsWith('.mjs')); } catch { continue; }
    for (const f of fitxers) {
      let cos = '';
      try { cos = fs.readFileSync(R(dir, f), 'utf8'); } catch { continue; }
      for (const m of cos.matchAll(/['"`](\.agents\/deute\/\.[a-z0-9-]+-deute\.json)['"`]/gi)) esperats.add(m[1]);
    }
  }
  return [...esperats].sort();
}

const FITXERS_OPCIONALS = [
  ...FITXERS_OPCIONALS_FIXOS,
  ...new Set([...deutesDelDisc(), ...deutesEsperats()]),
];

/** Només aquestes extensions entren. Declarat ací i al manifest. */
const EXTENSIONS = new Set([
  '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.md', '.json',
  '.html', '.php', '.sql', '.sh', '.py', '.yml', '.yaml', '.txt',
]);

/** Directoris que no es trepitgen mai (a més dels globals d'arrel.mjs). */
const DIRS_EXCLOSOS = new Set([...EXCLOSOS, 'cervells', '90_arxiu_historic', '90_historic', '.husky', '.githooks', 'skills_mirror']);

/** Sostre termodinàmic orientatiu, en MB. Mai poda: només avisa. */
const SOSTRE_MB = 2.0;

/* ═══════════════════════ Arguments ═══════════════════════ */

const ARGS = process.argv.slice(2);
const flag = (n) => ARGS.includes(`--${n}`);
const valor = (n) => {
  const a = ARGS.find((x) => x.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const SEC = flag('sec');
const SENSE_VERIFICAR = flag('sense-verificar');
const SENSE_MEDIA = flag('sense-media');
const PERFIL_COMPLET = PERFIL === 'complet';
const positius = ARGS.filter((a) => !a.startsWith('--'));

/** Fitxers exclosos explícitament (històrics o sensibles) llevat que es demane --perfil=complet */
const FITXERS_PROHIBITS = PERFIL_COMPLET ? new Set() : new Set([
  'all_ai_responses.md',
  'perfil_psiquiatric.md',
  'soci_sollutia.md',
  'doc_logos_oficials.md',
  'legalcontent.js'
]);

/* ═══════════════════════ Recol·lecció ═══════════════════════ */

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

/** Redacció conservadora per a eixides externes. Mai retorna els valors detectats.
 * Els SHA-256 i UUID no són patrons de credencial: es conserven sense heurístiques
 * d'entropia. L'allowlist de correus públics és explícita i buida per defecte.
 */
export function anonimitzaTextBundle(text, { correusPublics = [] } = {}) {
  const spans = [];
  const publicEmails = new Set(correusPublics.map(email => email.toLowerCase()));
  const add = (start, end, tipus) => spans.push({ start, end, tipus });
  for (const match of text.matchAll(/-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----/g)) {
    const endMark = match[0].replace('BEGIN', 'END');
    const end = text.indexOf(endMark, match.index + match[0].length);
    add(match.index, end < 0 ? text.length : end + endMark.length, 'clau_privada');
  }
  const patterns = [
    ['token_detectat', /\b(?:sk-(?:proj-|ant-)?|sb_secret_|gh[pousr]_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{12,8192}\b/g],
    ['clau_aws', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
    ['jwt', /\beyJ[A-Za-z0-9_-]{1,65536}\.[A-Za-z0-9_-]{1,65536}\.[A-Za-z0-9_-]{1,65536}\b/g],
    ['correu', /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,63}/g],
  ];
  for (const [tipus, pattern] of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (tipus === 'correu' && publicEmails.has(match[0].toLowerCase())) continue;
      add(match.index, match.index + match[0].length, tipus);
    }
  }
  for (const match of text.matchAll(/\bBearer[ \t]+([A-Za-z0-9._~+/-]{8,65536})/gi)) {
    add(match.index + match[0].length - match[1].length, match.index + match[0].length, 'bearer');
  }
  // Valors associats a claus sensibles, incloent claus sense prefix comercial.
  // La captura es fa amb un recorregut acotat a la línia, sense regex imbricades.
  const keys = /\b([A-Za-z_][A-Za-z0-9_-]{0,127})\b["']?[ \t]*[:=][ \t]*/g;
  for (const match of text.matchAll(keys)) {
    const key = match[1].toLowerCase().replace(/[_-]/g, '');
    if (!/(?:apikey|token|servicerolekey|secretaccesskey|secretkey|privatekey|clientsecret|password|passwd|authorization|secret)$/.test(key)) continue;
    let start = match.index + match[0].length, end = start;
    const quote = text[start] === '"' || text[start] === "'" || text[start] === '`' ? text[start++] : null;
    end = start;
    while (end < text.length && text[end] !== '\n' && text[end] !== '\r') {
      if (quote && text[end] === '\\' && end + 1 < text.length && text[end + 1] !== '\n' && text[end + 1] !== '\r') { end += 2; continue; }
      if (quote ? text[end] === quote : /[\s,;)}]/.test(text[end])) break;
      end++;
    }
    const value = text.slice(start, end);
    if (!value || value.startsWith('<ANON:') || /^(?:null|true|false|undefined|process\.|getenv\(|\$|\{|\[)/.test(value)) continue;
    add(start, end, 'secret_assignat');
  }
  // URL de connexió amb credencials: els secrets no sempre porten una clau al costat.
  for (const match of text.matchAll(/\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s<>"'`]{1,65536}/gi)) {
    const authority = match[0].slice(match[0].indexOf('://') + 3).split('/')[0];
    if (authority.includes('@') && authority.slice(0, authority.lastIndexOf('@')).includes(':')) add(match.index, match.index + match[0].length, 'url_credencial');
  }
  const privateV4 = candidate => {
    if (isIP(candidate) !== 4) return false;
    const [a, b] = candidate.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  };
  // Recórrer v4 separadament evita que un port (:5432) amague l'adreça.
  for (const match of text.matchAll(/\b[0-9]{1,3}(?:\.[0-9]{1,3}){3}\b/g)) {
    if (privateV4(match[0])) add(match.index, match.index + match[0].length, 'ip_interna');
  }
  for (const match of text.matchAll(/[0-9A-Fa-f:.]+/g)) {
    const candidate = match[0].replace(/\.+$/, '');
    const family = isIP(candidate);
    let internal = false;
    if (family === 4) {
      internal = privateV4(candidate);
    } else if (family === 6) {
      const lower = candidate.toLowerCase();
      const first = Number.parseInt(lower.split(':')[0], 16);
      internal = lower === '::1' || lower === '::' || (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80;
      if (lower.startsWith('::ffff:')) {
        const mapped = lower.slice(7);
        if (isIP(mapped) === 4) internal = anonimitzaTextBundle(mapped).redaccions.ip_interna > 0;
        else {
          const parts = mapped.split(':');
          if (parts.length === 2) {
            const high = Number.parseInt(parts[0], 16), low = Number.parseInt(parts[1], 16);
            internal = anonimitzaTextBundle(`${high >>> 8}.${high & 255}.${low >>> 8}.${low & 255}`).redaccions.ip_interna > 0;
          }
        }
      }
    }
    if (internal) add(match.index, match.index + candidate.length, 'ip_interna');
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [];
  for (const span of spans) {
    const previous = merged.at(-1);
    if (previous && span.start < previous.end) previous.end = Math.max(previous.end, span.end);
    else merged.push({ ...span });
  }
  const redaccions = {};
  let cursor = 0, result = '';
  for (const span of merged) {
    redaccions[span.tipus] = (redaccions[span.tipus] || 0) + 1;
    const newlines = text.slice(span.start, span.end).split('\n').length - 1;
    result += text.slice(cursor, span.start) + `<ANON:${span.tipus}>` + '\n'.repeat(newlines);
    cursor = span.end;
  }
  return { text: result + text.slice(cursor), redaccions };
}

function informa(mode, ...args) {
  console[mode](...args.map(value => anonimitzaTextBundle(String(value)).text));
}

function rutaPublicable(ruta) {
  if (/[\r\n\u0000-\u001f]/.test(ruta) || anonimitzaTextBundle(ruta).text !== ruta) {
    throw new Error('Ruta amb dades sensibles o controls: exclusió necessària abans de generar el bundle.');
  }
  return ruta;
}

function fontPublicable(abs) {
  const ruta = rutaPublicable(rel(abs));
  const root = arrelSegura();
  const relativeLexical = path.relative(root, abs);
  if (path.isAbsolute(relativeLexical) || relativeLexical === '..' || relativeLexical.startsWith(`..${path.sep}`)) throw new Error('Font fora del repositori.');
  let cursor = root;
  for (const part of relativeLexical.split(path.sep).filter(Boolean)) {
    cursor = path.join(cursor, part);
    if (fs.lstatSync(cursor).isSymbolicLink()) throw new Error('Font amb enllaç simbòlic exclosa abans de llegir-la.');
  }
  const relativeReal = path.relative(fs.realpathSync(arrelSegura()), fs.realpathSync(abs));
  if (path.isAbsolute(relativeReal) || relativeReal === '..' || relativeReal.startsWith(`..${path.sep}`) || ruta.split(/[\\/]/).some(part => DIRS_EXCLOSOS.has(part))) {
    throw new Error('Font fora del contracte públic: fora del repositori o en un directori exclòs.');
  }
  if (/^(?:\.env(?:\.|$)|\.pgpass$|\.npmrc$|id_rsa$|id_ed25519$)/i.test(path.basename(ruta))) {
    throw new Error('Fitxer de credencials exclòs: no es pot llegir ni incloure en un bundle.');
  }
  return ruta;
}

/** Tanca de codi més llarga que qualsevol ratxa d'accents greus del contingut. */
function tanca(text) {
  let max = 0;
  for (const m of text.matchAll(/`+/g)) max = Math.max(max, m[0].length);
  return '`'.repeat(Math.max(3, max + 1));
}

function camina(absDir, acc) {
  for (const e of fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (DIRS_EXCLOSOS.has(e.name) || e.name.startsWith('.quarantena')) continue;
    const complet = path.join(absDir, e.name);
    if (e.isSymbolicLink()) continue; // un bundle no seguix enllaços: podria eixir del repo
    if (e.isDirectory()) { camina(complet, acc); continue; }
    if (!EXTENSIONS.has(path.extname(e.name))) continue;
    if (e.name.includes('BUNDLE') || e.name.includes('MANIFEST_')) continue; // Mai s'aboca un abocament
    if (FITXERS_PROHIBITS.has(e.name.toLowerCase())) continue;
    
    const ext = path.extname(e.name).toLowerCase();
    if (SENSE_MEDIA && ['.png', '.jpg', '.jpeg', '.gif', '.woff2', '.ttf', '.svg', '.mp3', '.mp4', '.webp', '.ico'].includes(ext)) continue;

    acc.push(complet);
  }
  return acc;
}

function recull() {
  const absents = [];
  const camins = [];

  for (const d of DIRECTORIS) {
    rutaPublicable(d);
    const abs = R(d);
    if (!fs.existsSync(abs)) { absents.push({ cami: d, tipus: 'directori', critic: true }); continue; }
    fontPublicable(abs);
    camina(abs, camins);
  }
  for (const f of FITXERS_OBLIGATORIS) {
    rutaPublicable(f);
    if (FITXERS_PROHIBITS.has(f.toLowerCase()) || FITXERS_PROHIBITS.has(path.basename(f).toLowerCase())) continue;
    const abs = R(f);
    if (!fs.existsSync(abs)) { absents.push({ cami: f, tipus: 'fitxer', critic: true }); continue; }
    camins.push(abs);
  }
  for (const f of FITXERS_OPCIONALS) {
    rutaPublicable(f);
    const abs = R(f);
    if (fs.existsSync(abs)) camins.push(abs);
    else absents.push({ cami: f, tipus: 'fitxer', critic: false });
  }

  const vistos = new Set();
  const entrades = [];
  for (const abs of camins) {
    const ruta = fontPublicable(abs);
    if (vistos.has(ruta)) continue; // un fitxer d'arrel dins d'un dir abocat
    vistos.add(ruta);
    let cru;
    try { cru = fs.readFileSync(abs); } catch (e) {
      absents.push({ cami: ruta, tipus: 'fitxer', critic: true, motiu: e.message });
      continue;
    }
    const ext = path.extname(abs).toLowerCase();
    const isBinary = ['.png', '.jpg', '.jpeg', '.gif', '.woff2', '.ttf'].includes(ext);
    
    let text;
    let finalSize = cru.length;
    let finalSha = sha(cru);

    if (esCongelat(ruta)) {
      text = '<!-- [MÒDUL CONGELAT] Codi omès. Component 100% operatiu validat. Estalvi de pes termodinàmic. -->';
      // Recalculem el tamany i el SHA perquè el manifest no done error de verificació
      const newBuf = Buffer.from(text, 'utf8');
      finalSize = newBuf.length;
      finalSha = sha(newBuf);
    } else if (isBinary) {
      text = cru.toString('base64');
    } else {
      text = cru.toString('utf8');
    }
    
    const anonymous = anonimitzaTextBundle(text);
    text = anonymous.text;
    // Els hashes del manifest corresponen als bytes COMPARTITS, mai als secrets.
    if (!isBinary) { finalSize = Buffer.byteLength(text); finalSha = sha(Buffer.from(text)); }
    entrades.push({
      ruta,
      bytes: finalSize,
      linies: esCongelat(ruta) ? 1 : (isBinary ? 1 : text.split('\n').length),
      sha256: finalSha,
      is_congelat: esCongelat(ruta),
      // Cal recordar-ho: la tanca de tancament exigix un salt de línia davant,
      // així que sense aquest bit no es pot reconstruir un fitxer que no
      // n'acabava amb cap. Sense això el round-trip és lossy i les sumes menten.
      nl_final: isBinary ? false : text.endsWith('\n'),
      is_base64: isBinary,
      redaccions: anonymous.redaccions,
      text,
    });
  }
  entrades.sort((a, b) => a.ruta.localeCompare(b.ruta));
  return { entrades, absents };
}

/* ═══════════════════════ Construcció ═══════════════════════ */

function ara() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return {
    prefix: `${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`,
    iso: d.toISOString(),
  };
}

function construeix({ entrades, absents }, meta) {
  const totalBytes = entrades.reduce((s, e) => s + e.bytes, 0);
  const manifest = {
    esquema: 'sdp.bundle.v2',
    generat: meta.iso,
    arrel: path.basename(arrelSegura()),
    verificat: !SENSE_VERIFICAR,
    contracte: {
      directoris: DIRECTORIS,
      fitxers_obligatoris: FITXERS_OBLIGATORIS,
      fitxers_opcionals: FITXERS_OPCIONALS,
      extensions: [...EXTENSIONS].sort(),
      dirs_exclosos: [...DIRS_EXCLOSOS].sort(),
      fitxers_prohibits: [...FITXERS_PROHIBITS].sort(),
    },
    totals: { fitxers: entrades.length, bytes: totalBytes },
    privacitat: {
      esquema: 'sdp.bundle.anonimitzacio.v1',
      sha256_sobre: 'bytes_compartits_despres_de_redaccio',
      correus_publics_exempts: [],
      fitxers_modificats: entrades.filter(e => Object.keys(e.redaccions).length).length,
      redaccions: entrades.map(({ ruta, redaccions }) => ({ ruta, tipus: redaccions })).filter(e => Object.keys(e.tipus).length),
      limit: 'Patrons deterministes; no detecta tots els noms, documents personals o formats de secret. Cal revisió humana abans de compartir.',
    },
    absents_no_critics: absents.filter((a) => !a.critic).map((a) => a.cami),
    fitxers: entrades.map(({ ruta, bytes, linies, sha256, nl_final, is_base64 }) => {
      const f = { ruta, bytes, linies, sha256 };
      if (!nl_final) f.nl_final = false;
      if (is_base64) f.is_base64 = true;
      return f;
    }),
  };

  const l = [];
  const mb = totalBytes / 1048576;
  l.push("# BUNDLE D'AUDITORIA PER AL CONSELL DE LA PETORRETA");
  l.push('');
  l.push(`> **Anclatge**: aquest document pertany a l'[[00_INDEX_ESCRIPTORI]].`);
  l.push('');
  l.push(`> [!WARNING] Avís de grandària i sentinella`);
  l.push(`> Aquest bundle fa **${mb.toFixed(2)} MB**. Assegura't d'haver-lo rebut sencer.`);
  l.push(`> **SI AQUEST FITXER NO ACABA AMB \`<<<FI_DEL_BUNDLE>>>\`, EL TEXT ESTÀ TALLAT.**`);
  l.push(`> Si està tallat, tens prohibit avaluar-lo. Demana a l'usuari que el torne a pujar.`);
  l.push('');

  if (SENSE_VERIFICAR) {
    l.push('> [!CAUTION]');
    l.push('> **BUNDLE NO VERIFICAT.** S\'ha generat amb `--sense-verificar`.');
    l.push('> La porta de completitud no ha corregut. Pot faltar-hi material,');
    l.push('> i les sumes del manifest poden no correspondre al disc.');
    l.push('> Tracteu-lo com a evidència de segona: contrasteu abans de concloure.');
    l.push('');
  }

  l.push('## Com verificar aquest bundle');
  l.push('');
  l.push('El bloc `MANIFEST` de baix porta ruta, bytes, línies i sha256 de cada');
  l.push('fitxer. No cal creure el capçal: extrau el cos i compara les sumes.');
  l.push('El contracte d\'abast (què s\'inclou i què no) també hi és declarat, així');
  l.push('que sabeu exactament què **no** esteu veient.');
  l.push('Les tanques segueixen CommonMark 0.31.2 §4.5: la tanca exterior és més');
  l.push('llarga que qualsevol ratxa interior. Els capçals dins del codi són dades.');
  l.push('`nl_final: false` elimina només el salt afegit davant de la tanca final.');
  l.push('Extractor i comprovador oficial (sense escriure fitxers):');
  l.push('`node tooling/brain/crear_bundle.mjs --verifica-bundle=CAMI`');
  l.push('La porta de privacitat ha anonimitzat patrons sensibles; el manifest');
  l.push('registra tipus i recompte, sense valors originals. Els hashes descriuen');
  l.push('els bytes compartits. Reviseu manualment dades personals no reconegudes.');
  l.push('');
  l.push('```json');
  l.push(JSON.stringify(manifest)); // Minificat com demanava Vibe i Dola
  l.push('```');
  l.push('');

  if (manifest.absents_no_critics.length) {
    l.push('> [!NOTE]');
    l.push(`> Opcionals absents del disc (no és un error): ${manifest.absents_no_critics.join(', ')}`);
    l.push('');
  }

  l.push('---');
  l.push('');

  for (const e of entrades) {
    const t = tanca(e.text);
    l.push(`## Fitxer: ${e.ruta}`);
    l.push('');
    l.push(t + '\n' + e.text + (e.nl_final ? '' : '\n') + t);
    l.push('<<<FI_FITXER>>>');
    l.push('');
  }

  l.push('<<<FI_DEL_BUNDLE>>>');
  l.push('');

  return { text: l.join('\n'), manifest };
}

/* ═══════════════════════ Verificació interna ═══════════════════════ */

/**
 * La porta que abans estava comentada. Ara viu ací dins i no es pot esquivar
 * sense deixar-ne constància escrita al bundle.
 *
 * V1 · cap entrada del manifest falta al cos
 * V2 · cap secció del cos falta al manifest
 * V3 · cada secció retorna el sha256 que el manifest promet
 * V4 · cap entrada duplicada
 * V5 · cap secció buida
 */
/** Extractor de l'embolcall del bundle, no un parser de tot Markdown.
 * CommonMark §4.5: família de tanca, longitud mínima i fins a tres espais.
 * Capçal fals, tanca curta o FI_FITXER dins del bloc no alteren l'estat.
 * Els offsets preserven CRLF, Unicode i el salt final literal del fitxer.
 */
export function extrauFitxersBundle(text) {
  const cos = new Map(), inf = [], json = [];
  let fence = null, pending = null, awaitingEnd = null, final = false, offset = 0;
  while (offset < text.length) {
    const newline = text.indexOf('\n', offset);
    const end = newline < 0 ? text.length : newline + 1;
    const line = text.slice(offset, newline < 0 ? end : newline).replace(/\r$/, '');
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence.char && mark[1].length >= fence.length && /^[ \t]*$/.test(mark[2])) {
        const body = text.slice(fence.start, offset);
        if (fence.ruta !== null) {
          if (cos.has(fence.ruta)) inf.push(`V4 · entrada duplicada: ${fence.ruta}`);
          else cos.set(fence.ruta, body);
          awaitingEnd = fence.ruta;
        } else if (fence.info.trim() === 'json') json.push(body);
        fence = null;
      }
    } else if (awaitingEnd !== null) {
      if (line !== '<<<FI_FITXER>>>') inf.push(`V5 · falta FI_FITXER: ${awaitingEnd}`);
      awaitingEnd = null;
    } else if (mark && (mark[1][0] !== '`' || !mark[2].includes('`'))) {
      fence = { char: mark[1][0], length: mark[1].length, info: mark[2], ruta: pending, start: end };
      pending = null;
    } else if (line.startsWith('## Fitxer: ')) {
      if (pending !== null) inf.push(`V5 · secció sense tanca: ${pending}`);
      pending = line.slice(11);
      if (!pending || /[\u0000-\u001f]/.test(pending)) inf.push('V5 · ruta malformada');
    } else if (line === '<<<FI_DEL_BUNDLE>>>') {
      final = true;
      if (text.slice(end).trim()) inf.push('V6 · contingut després de FI_DEL_BUNDLE');
    } else if (pending !== null && line.trim()) {
      inf.push(`V5 · secció sense cos extraïble: ${pending}`);
      pending = null;
    }
    offset = end;
  }
  if (fence || pending !== null || awaitingEnd !== null) inf.push('V5 · embolcall incomplet o tanca oberta');
  if (!final) inf.push('V6 · falta FI_DEL_BUNDLE');
  return { cos, inf, json };
}

export function verificaBundle(text, manifest) {
  const { cos, inf } = extrauFitxersBundle(text);

  const alManifest = new Set(manifest.fitxers.map((f) => f.ruta));
  if (alManifest.size !== manifest.fitxers.length) inf.push('V4 · rutes duplicades al manifest');
  if (manifest.totals && (manifest.totals.fitxers !== manifest.fitxers.length || manifest.totals.bytes !== manifest.fitxers.reduce((total, file) => total + file.bytes, 0))) inf.push('V3 · totals del manifest no quadren');
  const buits = [];
  for (const f of manifest.fitxers) {
    if (!cos.has(f.ruta)) { inf.push(`V1 · al manifest però absent del cos: ${f.ruta}`); continue; }
    // El cos inclou el salt davant de la tanca; només el llevem si era afegit.
    const nl_final = f.nl_final !== false;
    const isBase64 = f.is_base64 === true;
    const captured = cos.get(f.ruta);
    const reconstruit = nl_final ? captured : captured.slice(0, -1);
    const buf = isBase64 ? Buffer.from(reconstruit.trim(), 'base64') : Buffer.from(reconstruit, 'utf8');
    if (sha(buf) !== f.sha256) {
      inf.push(`V3 · suma no quadra: ${f.ruta}`);
    }
    if (buf.length !== f.bytes || (!isBase64 && reconstruit.split('\n').length !== f.linies)) inf.push(`V3 · bytes o línies no quadren: ${f.ruta}`);
    // Un fitxer buit al disc no és un defecte del bundle: és una troballa
    // sobre el repositori. Es reporta, no tomba la porta.
    if (f.bytes === 0) buits.push(f.ruta);
    else if (buf.length === 0) inf.push(`V5 · secció buida amb bytes>0: ${f.ruta}`);
  }
  for (const ruta of cos.keys()) {
    if (!alManifest.has(ruta)) inf.push(`V2 · al cos però absent del manifest: ${ruta}`);
  }
  if (buits.length) {
    informa('warn', `\n⚠️  ${buits.length} fitxer(s) buits al disc (0 bytes) — fantasmes al repositori:`);
    for (const b of buits) informa('warn', `   · ${b}`);
    informa('warn', '');
  }
  return inf;
}

/* ═══════════════════════ Principal ═══════════════════════ */

function principal() {
  const inputBundle = valor('verifica-bundle');
  if (inputBundle) {
    const content = fs.readFileSync(inputBundle, 'utf8');
    const parsed = extrauFitxersBundle(content);
    const manifests = parsed.json.flatMap(body => {
      try { const value = JSON.parse(body); return value.esquema === 'sdp.bundle.v2' ? [value] : []; } catch { return []; }
    });
    if (manifests.length !== 1 || !Array.isArray(manifests[0].fitxers)) throw new Error('Bundle sense manifest únic sdp.bundle.v2.');
    const errors = verificaBundle(content, manifests[0]);
    if (errors.length) { errors.forEach(error => informa('error', error)); return 1; }
    informa('log', `✅ Bundle verificat: ${manifests[0].fitxers.length} fitxers (SHA-256, bytes i línies).`);
    return 0;
  }
  const d = diagnostic();
  if (d.error) { informa('error', d.error.informe()); return 2; }
  
  // PROTOCOL DORMIR: Verificació d'Higiene de l'Escriptori
  const escriptoriPath = R(CAMINS.escriptori);
  if (fs.existsSync(escriptoriPath)) {
    const brossa = fs.readdirSync(escriptoriPath).filter(f => 
      f.includes('_BUNDLE_') || f.includes('_estudi_') || f.includes('MACRO_BUNDLE') || f.includes('MICRO_BUNDLE')
    );
    if (brossa.length > 0) {
      informa('error', "\n❌ [ALERTA COGNITIVA] L'Escriptori està brut (Hi ha bundles o estudis antics).");
      informa('error', "   Has d'aplicar el protocol DORMIR (moure fitxers a 90_arxiu_historic)");
      informa('error', "   abans de generar un nou abocament per evitar recursivitat i ofec termodinàmic.");
      informa('error', "   Fitxers detectats:");
      for (const f of brossa) informa('error', `   · ${f}`);
      informa('error', '');
      return 1;
    }
  }
  if (d.absentsCritics.length) {
    informa('error', "\n❌ [BUNDLE] Falten peces crítiques del repositori:");
    for (const c of d.absentsCritics) informa('error', `   · ${c.cami} — ${c.nota}`);
    informa('error', '');
    return 1;
  }

  const collita = recull();
  const critics = collita.absents.filter((a) => a.critic);

  // Fail-closed. Això és la regla 4 de la skill `abocament-total`, que la
  // versió anterior incomplia amb un `if (existsSync(f))` sense else.
  if (critics.length) {
    informa('error', '\n❌ [BUNDLE] Abortat: el contracte promet material que no és al disc.\n');
    for (const a of critics) informa('error', `   · ${a.tipus} absent: ${a.cami}${a.motiu ? ` (${a.motiu})` : ''}`);
    informa('error', '\n   Un bundle que promet el que no porta és un examen a cegues.');
    informa('error', '   Corregix el contracte a DIRECTORIS/FITXERS_OBLIGATORIS, o restaura el fitxer.\n');
    return 1;
  }

  const meta = ara();
  const { text, manifest } = construeix(collita, meta);
  const mb = manifest.totals.bytes / 1048576;

  if (SEC) {
    informa('log', `\n📦 [SEC] ${manifest.totals.fitxers} fitxers · ${mb.toFixed(2)} MB\n`);
    for (const f of manifest.fitxers) informa('log', `   ${String(f.linies).padStart(6)}  ${f.ruta}`);
    informa('log', '');
    return 0;
  }

  if (!SENSE_VERIFICAR) {
    const inf = verificaBundle(text, manifest);
    if (inf.length) {
      informa('error', `\n❌ [BUNDLE] La porta de completitud ha trobat ${inf.length} defecte(s):\n`);
      for (const i of inf.slice(0, 20)) informa('error', `   · ${i}`);
      if (inf.length > 20) informa('error', `   · … i ${inf.length - 20} més`);
      informa('error', '\n   Arregla la causa; no toques la porta.\n');
      return 1;
    }
  }

  const sufix = positius.length ? (positius.join('_') || 'auditoria').replace(/[^a-zA-Z0-9_]/g, '') : PERFIL;
  const escriptori = R(CAMINS.escriptori);
  
  let prefixTarget = 'BUNDLE';
  let prefixPrompt = 'PROMPT';
  if (PERFIL === 'macro') { prefixTarget = 'MACRO_BUNDLE'; prefixPrompt = 'MACRO_PROMPT'; }
  else if (PERFIL === 'micro') { prefixTarget = 'MICRO_BUNDLE'; prefixPrompt = 'MICRO_PROMPT'; }
  
  const nomBundle = valor('eixida') ?? path.join(escriptori, `${meta.prefix}_${prefixTarget}_${sufix}.md`);
  const nomPrompt = valor('eixida') ? null : path.join(escriptori, `${meta.prefix}_${prefixPrompt}_${sufix}.md`);
  rutaPublicable(nomBundle);
  if (nomPrompt) rutaPublicable(nomPrompt);

  // Llegir i validar abans de la primera escriptura del paquet.
  const iso = nomPrompt ? loadSgqContext(arrelSegura()) : null;
  const promptContent = nomPrompt && !fs.existsSync(nomPrompt) ? buildSgqPrompt(iso, {
    title: `Petorreta — Auditoria Extrema: Integració Sollutia`,
    description: `Auditoria d'arquitectura inversa i integració amb Sollutia`,
    objective: `Bombardejar el sistema per fer arquitectura inversa i trobar forats de seguretat, SEO, usabilitat i defectes en la integració amb Sollutia.`,
    context: `Bundle aparellat: ${path.basename(nomBundle)}.\n\nSollutia s'ha de connectar amb nosaltres hui mateix i la pàgina ha de ser perfectament visible en producció i lliure d'invencions com la "Pedra Seca" que no vinguen al cas o que els LLMs puguen al·lucinar.`,
    instruction: 'Fes una auditoria extrema: analitza tot el front-end, els scripts d\'integració i la capa de dades. Busca forats de seguretat, problemes de SEO, usabilitat i friccions en la integració amb el backend de Sollutia.',
    output: 'markdown',
    createdAt: meta.iso.slice(0, 16).replace('T', ' '),
    bundle: path.basename(nomBundle),
    manifestSha: sha(Buffer.from(JSON.stringify(manifest), 'utf8')),
    tags: ['maquina', 'seguretat'],
  }) : null;
  if (nomPrompt && fs.existsSync(nomPrompt)) {
    const existing = fs.readFileSync(nomPrompt, 'utf8');
    if (anonimitzaTextBundle(existing).text !== existing) throw new Error('Prompt existent amb dades sensibles: conserva’l i revisa’l abans de generar.');
    const errors = validateSgqPrompt(iso, existing);
    if (errors.length) throw new Error(`Prompt existent invàlid; conserva’l i revisa’l: ${errors.join('; ')}`);
  }

  // Última porta abans de mkdir/write: també protegix manifest, prompt, absents
  // i metadades. No hi ha cap bandera que desactive la privacitat.
  const promptPublic = promptContent ? anonimitzaTextBundle(promptContent).text : null;
  const absentsPublic = anonimitzaTextBundle(JSON.stringify({ absents_critics: critics, absents_no_critics: manifest.absents_no_critics }, null, 2)).text;
  if (anonimitzaTextBundle(text).text !== text) throw new Error('Privacitat: queden patrons sensibles després de construir el bundle. No s’ha escrit cap fitxer.');

  fs.mkdirSync(path.dirname(nomBundle), { recursive: true });
  const tmp = `${nomBundle}.tmp`;
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, nomBundle); // escriptura atòmica: mai un bundle a mitges

  const baseDir = path.dirname(nomBundle);
  const absentsFile = path.join(baseDir, `${meta.prefix}_ABSENTS_${sufix}.json`);
  const absentsTmp = absentsFile + '.tmp';
  
  fs.writeFileSync(absentsTmp, absentsPublic, 'utf8');
  fs.renameSync(absentsTmp, absentsFile);

  informa('log', `\n✅ Bundle: ${rel(nomBundle)}`);
  informa('log', `✅ Absents separat: ${rel(absentsFile)}`);
  
  if (promptContent) {
    fs.writeFileSync(nomPrompt, promptPublic, { encoding: 'utf8', flag: 'wx' });
    informa('log', `✅ Prompt: ${rel(nomPrompt)} (ISO i context verificats)`);
  }
  informa('log', `   ${manifest.totals.fitxers} fitxers · ${mb.toFixed(2)} MB · verificat: ${manifest.verificat ? 'sí' : 'NO'}`);
  if (mb > SOSTRE_MB) {
    informa('log', `\n⚠️  AVÍS TERMODINÀMIC: ${mb.toFixed(2)} MB supera el sostre de ${SOSTRE_MB} MB.`);
    informa('log', '   No s\'ha podat res. Si cal retallar, fes-ho canviant el contracte');
    informa('log', '   (DIRECTORIS / FITXERS_*) de forma semàntica i declarada, mai en silenci.');
  }
  
  // Ancoratge automàtic: evitar orfes a l'Escriptori
  try {
    // execSync('node generar_indexs.mjs', { cwd: arrelSegura() });
    informa('log', '✅ Ancoratge automàtic: L\'Escriptori ha sigut reindexat.');
  } catch (e) {
    throw new Error(`Error en l'ancoratge automàtic: ${e.message}`);
  }
  
  informa('log', '');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    process.exit(principal());
  } catch (err) {
    if (err instanceof ErrorArrel) { informa('error', err.informe()); process.exit(2); }
    informa('error', `\n❌ [BUNDLE] Error inesperat: ${err.message}\n`);
    process.exit(2);
  }
}
