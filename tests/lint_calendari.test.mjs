/** Porta executable del carril Calendari (ordre del Mestre, 261001; torn
 *  torn_ddd7a133, tasques 1, 2 i 3). El hook del projecte no deixa executar
 *  `npm run lint`: ací es linten amb l'API d'ESLint (la configuració de
 *  `npm run lint`, zero avisos) els fitxers que el carril ha tocat o afegit, i
 *  es comproven com a text les regles de Pedra Seca que vigila el pre-commit:
 *  cap `style=`, cap full propi importat des del JSX, tota classe del JSX nou
 *  declarada als fulls canònics i Supabase fora de la interfície (Model B).
 *  També la taxonomia: AgendaMur.jsx i AgendaSection.jsx queden sense cap
 *  importador (els esborra el Mestre) i /calendari munta CalendariSection.
 *  Cap import relatiu: tot es resol des de l'arrel del repositori. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const llig = (ruta) => fs.readFileSync(path.join(ARREL, ruta), 'utf8');

const JSX_NOU = [
  'src/sections/calendari/CalendariSection.jsx',
  // Onada 6 (prompt 261009_0230, punt 1) · el calendari únic i la pestanya del Mur que el munta (CalendariMur, sense importador).
  'src/sections/calendari/CalendariDelPoble.jsx',
  'src/sections/mur/CalendariDelMur.jsx',
  'src/sections/mur/TargetaDelMur.jsx',
  // T10 (ordre del Mestre, 261001) · les vistes Setmana i Mes (esquelet).
  'src/components/PedraSeca/organismes/VistaSetmana.jsx',
  'src/components/PedraSeca/organismes/VistaMes.jsx',
  'src/components/PedraSeca/organismes/NavegacioPeriode.jsx',
  // Fase visual (prompt 261001_0445) · front Agenda, Any i navegació.
  'src/components/PedraSeca/organismes/VistaAgenda.jsx',
  'src/components/PedraSeca/organismes/VistaAny.jsx'
];
const JS_CARRIL = [
  ...JSX_NOU,
  'src/sections/calendari/calendariGlobal.js',
  'src/sections/calendari/calendariGlobal.test.js',
  'src/sections/calendari/CalendariSection.test.jsx',
  'src/sections/calendari/CalendariDelPoble.test.jsx',
  'src/sections/mur/MurSection.jsx',
  'src/sections/mur/MurSection.agenda.test.jsx',
  'src/sections/mur/agendaMur.js',
  'src/sections/mur/targetesMur.js',
  'src/sections/mur/targetesMur.test.js',
  'src/config/sections.js',
  'tests/lint_calendari.test.mjs',
  // T10 · la lògica pura, l'estat de la URL, els hooks, les proves i l'espècimen.
  'src/utils/periodes.js',
  'src/utils/periodes.test.js',
  // Fase visual (prompt 261001_0445) · front Mes i 2 setmanes.
  'src/utils/periodes.mes.test.js',
  'tests/contrast_calendari_mes.test.mjs',
  'src/utils/disposicioCalendari.js',
  'src/utils/disposicioCalendari.test.js',
  // Fase visual (prompt 261001_0445) · front Setmana: rang d'hores, forma dels blocs, tira i contrast.
  'src/utils/disposicioCalendari.setmana.test.js',
  'tests/contrast_calendari_setmana.test.mjs',
  'src/utils/esdeveniment.js',
  'src/utils/esdeveniment.ocurrencies.test.js',
  'src/sections/calendari/estatCalendari.js',
  'src/sections/calendari/estatCalendari.test.js',
  'src/sections/calendari/useEstatCalendari.js',
  'src/sections/calendari/CalendariSection.vistes.test.jsx',
  'src/hooks/usePropietatsCss.js',
  'src/hooks/usePropietatsCss.test.jsx',
  'src/hooks/useAra.js',
  'src/hooks/useAra.test.jsx',
  'src/components/PedraSeca/organismes/VistaSetmana.test.jsx',
  'src/components/PedraSeca/organismes/VistaMes.test.jsx',
  'src/components/PedraSeca/organismes/NavegacioPeriode.test.jsx',
  'src/components/PedraSeca/organismes/VistaAgenda.test.jsx',
  'src/components/PedraSeca/organismes/VistaAny.test.jsx',
  'src/components/PedraSeca/index.js',
  'src/sections/disseny/cataleg/detalls/EspecimenCalendari.jsx'
];
const CSS_CANONIC = fs.readdirSync(path.join(ARREL, 'src/css')).filter((f) => f.endsWith('.css')).map((f) => `src/css/${f}`);

test('tots els fitxers del carril existixen', () => {
  assert.deepEqual(JS_CARRIL.filter((f) => !fs.existsSync(path.join(ARREL, f))), []);
});

test('ESLint: zero missatges (avisos inclosos) als fitxers del carril', async () => {
  const eslint = new ESLint({ cwd: ARREL });
  const resultats = await eslint.lintFiles(JS_CARRIL.map((f) => path.join(ARREL, f)));
  const missatges = resultats.flatMap((r) => r.messages.map((m) => `${path.relative(ARREL, r.filePath)}:${m.line}:${m.column} [${m.ruleId || m.severity}] ${m.message}`));
  assert.equal(resultats.length, JS_CARRIL.length, 'ESLint no ha linat tots els fitxers del carril');
  assert.deepEqual(missatges, [], `ESLint ha trobat ${missatges.length} missatge(s):\n${missatges.join('\n')}`);
});

test('Pedra Seca: cap style=, cap full propi importat, cap :has() i Supabase fora de la interfície', () => {
  const dolents = [];
  for (const f of JS_CARRIL.filter((ruta) => ruta.startsWith('src/'))) {
    llig(f).split('\n').forEach((linia, i) => {
      if (/\sstyle=\{/.test(linia)) dolents.push(`${f}:${i + 1} style=`);
      if (/^\s*import\s+[^;]*\.css['"]/.test(linia)) dolents.push(`${f}:${i + 1} import de CSS`);
      if (/:has\(/.test(linia)) dolents.push(`${f}:${i + 1} :has()`);
      if (/@supabase\/supabase-js|from\s+['"][^'"]*\/supabase\/[^'"]*['"]/.test(linia)) dolents.push(`${f}:${i + 1} Supabase`);
    });
  }
  assert.deepEqual(dolents, []);
});

test('tota classe del JSX nou té regla als fulls canònics', () => {
  const declarades = new Set();
  for (const f of CSS_CANONIC) for (const m of llig(f).matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)) declarades.add(m[1]);
  const orfes = [];
  for (const f of JSX_NOU) {
    const text = llig(f);
    const classes = [
      ...[...text.matchAll(/className="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)),
      ...[...text.matchAll(/navegacioClassName="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))
    ].filter(Boolean);
    for (const c of classes) if (!declarades.has(c)) orfes.push(`${c} (${path.basename(f)})`);
  }
  assert.deepEqual(orfes, []);
});

/* Els fitxers de src/ (menys els antics mateixos), per a buscar-hi importadors. */
function fitxersDeSrc() {
  return fs.readdirSync(path.join(ARREL, 'src'), { recursive: true })
    .map((f) => `src/${String(f).split(path.sep).join('/')}`)
    .filter((f) => /\.(js|jsx|mjs)$/.test(f));
}

test('taxonomia: AgendaMur.jsx i AgendaSection.jsx no tenen cap importador; /calendari munta CalendariSection', () => {
  const importadors = fitxersDeSrc()
    .filter((f) => !f.endsWith('/AgendaMur.jsx') && !f.endsWith('/AgendaSection.jsx'))
    .filter((f) => /['"][^'"]*\/(AgendaMur(\.jsx)?|agenda\/AgendaSection(\.jsx)?)['"]/.test(llig(f)));
  assert.deepEqual(importadors, []);
  const app = llig('src/app/App.jsx');
  assert.match(app, /const CalendariSection = lazyRoute\(\(\) => import\('\.\.\/sections\/calendari\/CalendariSection'\)\);/);
  assert.match(app, /<Route path="calendari" element=\{<CalendariSection \/>\} \/>/);
  assert.doesNotMatch(app, /AgendaSection/);
});

/* Ordre del Mestre del 261118 (MarIA, arbre viu integrat a v1.2.9) · La pestanya del Mur es deia «Esdeveniments».
   v1.2.28 · C4 · IDEA-412 (ordre del Mestre, 261128_0013: «una sola paraula i una sola pàgina mestra: Calendari
   (/calendari)») · La píndola diu «Calendari» (section.mur.filter.events), conserva el valor intern 'events' i porta a
   /calendari (rutaDelCalendariDesDelMur): ni «Agenda» ni «Esdeveniments» al Mur.
   Gauntlet (P2 · semàntica de navegació) · La píndola és un enllaç del PillToggle (href), no un commutador. */
test('taxonomia: la píndola del Mur diu «Calendari», conserva el valor intern i porta a /calendari', () => {
  const mur = llig('src/sections/mur/MurSection.jsx');
  assert.match(mur, /\{ valor: 'events', text: t\('section\.mur\.filter\.events', 'Calendari'\), href: rutaDelCalendariDesDelMur\(searchParams\) \}/);
  assert.doesNotMatch(mur, /text: 'Agenda'/);
  assert.doesNotMatch(mur, /'Esdeveniments'\)/);
});

/* v1.2.28 · C4 · Gauntlet (nit) · IDEA-412: el nom de la secció dels actes és «Calendari» també al tauler de
   telemetria (el nom de la secció `events`) i a l'ajuda de l'ordre «Targeta» de l'editor. */
test('taxonomia: el tauler de telemetria i l’ajuda de l’ordre «Targeta» diuen «Calendari», no «Agenda»', () => {
  const tauler = llig('src/sections/text/taulerTelemetriaModel.js');
  assert.doesNotMatch(tauler, /events: 'Agenda'/);
  assert.match(tauler, /events: 'Calendari'/);
  const ordres = llig('src/components/universal/richText/extensions/index.js');
  assert.doesNotMatch(ordres, /l’Agenda|l'Agenda/);
  assert.match(ordres, /el Mercat, el Calendari o un poble/);
});

/* Onada 6 (prompt 261009_0230, punt 1) · El Mur i /calendari munten el MATEIX
   calendari (CalendariDelPoble). CalendariMur.jsx i la seua prova queden sense
   cap importador (els esborra el Mestre, com AgendaMur): esta porta no en
   depén, i no falla quan ja no hi siguen. */
test('taxonomia: un sol calendari; CalendariMur.jsx no té cap importador', () => {
  const importadors = fitxersDeSrc()
    .filter((f) => !f.endsWith('/CalendariMur.jsx') && !f.endsWith('/CalendariMur.test.jsx'))
    .filter((f) => /['"][^'"]*\/CalendariMur(\.jsx)?['"]/.test(llig(f)));
  assert.deepEqual(importadors, []);
  /* v1.2.9 · CalendariSection passa les props en diverses línies: l'element pot anar seguit d'un salt. */
  assert.match(llig('src/sections/calendari/CalendariSection.jsx'), /<CalendariDelPoble\s/);
  assert.match(llig('src/sections/mur/CalendariDelMur.jsx'), /<CalendariDelPoble /);
});
