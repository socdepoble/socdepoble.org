import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const porta = fileURLToPath(new URL('../tooling/gates/tractor-tokens.mjs', import.meta.url));
function executa(t, codi, llei = 'T1', tokens = ':root {\n  --sdp-conegut: red;\n  --sdp-pedra-500: red;\n}\n', canon = ':root {--sdp-canon-taronja: orange;}') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-r29-tokens-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src/css'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/css/tokens.css'), tokens);
  fs.writeFileSync(path.join(root, 'src/css/design-tokens.css'), canon);
  fs.writeFileSync(path.join(root, 'src/css/component.css'), codi);
  const run = spawnSync(process.execPath, [porta, '--root', root, ...(llei ? ['--nomes', llei] : [])], { encoding: 'utf8' });
  assert.equal(run.signal, null);
  return { ...run, sortida: run.stdout + run.stderr };
}

for (const [nom, codi] of [
  ['compacte', '.a {color:var(--sdp-inexistent)}'],
  ['salt després de var(', '.a {\ncolor:var(\n--sdp-inexistent)}'],
  ['espai abans del tancament', '.a {color:var(--sdp-inexistent )}'],
  ['salt abans de coma', '.a {color:var(--sdp-inexistent\n, red)}'],
]) test(`T1 · token inexistent ${nom} rebutjat`, t => {
  const run = executa(t, codi);
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /--sdp-inexistent/);
});

test('T1 · conserva línia original i troba més d’un ús després de comentaris', t => {
  const run = executa(t, '/*\n var(--sdp-comentari)\n*/\n.a{color:var(\n --sdp-inexistent-a\n)}\n.b{color:var(--sdp-inexistent-b)}');
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /component\.css:4\s+↳[^\n]*--sdp-inexistent-a/);
  assert.match(run.sortida, /component\.css:7\s+↳[^\n]*--sdp-inexistent-b/);
  assert.doesNotMatch(run.sortida, /--sdp-comentari/);
});

for (const [nom, codi] of [
  ['multilínia', '.a{color:var(\n --sdp-conegut\n , red\n)}'],
  ['buit', '.a{color:var(--sdp-conegut,)}'],
]) test(`T2 · fallback ${nom} rebutjat encara que el token existix`, t => {
  const run = executa(t, codi, 'T2');
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /Fallback prohibit/);
});

test('T1/T2 · token definit multilínia sense fallback passa', t => {
  const codi = '.a{color:var(\n --sdp-conegut\n)} /* var(--sdp-comentari, red) */';
  for (const llei of ['T1', 'T2']) {
    const run = executa(t, codi, llei);
    assert.equal(run.status, 0, run.sortida);
  }
});

for (const [llei, nom, diagnostic] of [
  ['T4', '--sdp-pedra-500', 'és una primitiva'],
  ['T5', '--sdp-canon-taronja', 'és capa 0'],
]) test(`${llei} · token declarat d’una capa prohibida es rebutja també multilínia`, t => {
  const run = executa(t, `.a{color:var(\n${nom}\n)}`, llei);
  assert.equal(run.status, 1, run.sortida);
  assert.ok(run.sortida.includes(diagnostic), run.sortida);
});

test('mode complet · les dues capes prohibides no passen per haver-se partit en línies', t => {
  const run = executa(t, '.a{color:var(\n--sdp-pedra-500\n);border-color:var(\n--sdp-canon-taronja\n)}', null);
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /INFRACCIONS \(2\)/);
});

test('T3 · una declaració privada amb colon en la línia següent es rebutja', t => {
  const run = executa(t, '.a{\n--sdp-privat\n:red;\n}', 'T3');
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /component\.css:2\s+↳[^\n]*--sdp-privat/);
});

test('T1/T3 · una declaració canònica partida és una definició legítima', t => {
  const tokens = ':root {\n--sdp-conegut\n:red;\n}\n';
  for (const llei of ['T1', 'T3']) {
    const run = executa(t, '.a{color:var(--sdp-conegut)}', llei, tokens);
    assert.equal(run.status, 0, run.sortida);
  }
});

test('T1 · una declaració comentada del tema no definix cap token', t => {
  const run = executa(t, '.a{color:var(--sdp-comentat)}', 'T1', ':root { /* --sdp-comentat\n : red; */ }');
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /--sdp-comentat/);
});

test('T1 · una declaració comentada del cànon tampoc definix cap token', t => {
  const run = executa(t, '.a{color:var(--sdp-canon-comentat)}', 'T1', ':root {--sdp-conegut:red;}', ':root {/* --sdp-canon-comentat:orange; */}');
  assert.equal(run.status, 1, run.sortida);
  assert.match(run.sortida, /--sdp-canon-comentat/);
});

/* ── v1.2.29 · KIT_M7-B · Llei T7 (prohibició de tokens de color en propietats tipogràfiques o dimensionals) ── */
const TOKENS_T7 = `:root {
  --sdp-pedra-700: #3d3b35;
  --sdp-text-cos: var(--sdp-pedra-700);
  --sdp-text-suau: rgb(90, 88, 82);
  --sdp-tinta-hsl: hsl(30 10% 25%);
  --sdp-tinta-oklch: oklch(0.35 0.02 70);
  --sdp-tinta-mix: color-mix(in srgb, var(--sdp-text-cos) 50%, #ffffff);
  --sdp-text-base: 1.125rem;
  --sdp-leading-cos: 1.6;
  --sdp-tracking-h1: -0.01em;
  --sdp-space-4: 16px;
  --sdp-radi-m: 12px;
  --sdp-ombra-2: 0 3px 10px rgba(14, 13, 12, 0.07);
}
`;

for (const [etiqueta, fragmentCss, tokenEsperat] of [
  ['font-size amb àlies de color (--sdp-text-cos)', '.x { font-size: var(--sdp-text-cos); }', '--sdp-text-cos'],
  ['line-height amb rgb() (--sdp-text-suau)', '.x { line-height: var(--sdp-text-suau); }', '--sdp-text-suau'],
  ['letter-spacing amb hsl()', '.x { letter-spacing: var(--sdp-tinta-hsl); }', '--sdp-tinta-hsl'],
  ['width amb oklch()', '.x { width: var(--sdp-tinta-oklch); }', '--sdp-tinta-oklch'],
  ['padding-inline dins calc() amb color-mix()', '.x { padding-inline: calc(var(--sdp-tinta-mix) * 2); }', '--sdp-tinta-mix'],
  ['gap amb primitiva de paleta (--sdp-pedra-700)', '.x { gap: var(--sdp-pedra-700); }', '--sdp-pedra-700'],
  ['border-radius multilínia amb token de color', '.x {\n  border-radius:\n    var(\n      --sdp-text-cos\n    );\n}', '--sdp-text-cos'],
  /* v1.2.29 · r31 (deute 261130_1333) · la forma abreujada `font:` tampoc admet tokens de color. */
  ['font abreujat amb àlies de color a la mida (r31)', '.x { font: 600 var(--sdp-text-cos)/1.4 serif; }', '--sdp-text-cos'],
  ['font abreujat amb color a l\'interlineat (r31)', '.x { font: 600 var(--sdp-text-base)/var(--sdp-text-suau) serif; }', '--sdp-text-suau'],
]) test(`T7 · rebutja ${etiqueta}`, t => {
  const run = executa(t, fragmentCss, 'T7', TOKENS_T7);
  assert.equal(run.status, 1, run.sortida);
  assert.ok(run.sortida.includes(tokenEsperat), run.sortida);
  assert.match(run.sortida, /T7 · Tipus de token incompatible/);
});

test('T7 · rebutja estils JSX inline i plantilles CSS amb tokens de color en mides, però admet prosa pintada', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t7-jsx-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src/css'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/css/tokens.css'), TOKENS_T7);
  fs.writeFileSync(
    path.join(root, 'src/Prosa.jsx'),
    'export const P = () => <p>Exemple documental: font-size: var(--sdp-text-cos) era invàlid.</p>;\n',
  );
  const net = spawnSync(process.execPath, [porta, '--root', root, '--nomes', 'T7'], { encoding: 'utf8' });
  assert.equal(net.status, 0, net.stdout + net.stderr);

  fs.writeFileSync(
    path.join(root, 'src/MutantInline.jsx'),
    "export const M = () => <div style={{ fontSize: 'var(--sdp-text-cos)' }} />;\n",
  );
  const roig = spawnSync(process.execPath, [porta, '--root', root, '--nomes', 'T7'], { encoding: 'utf8' });
  assert.equal(roig.status, 1, roig.stdout + roig.stderr);
  assert.match(roig.stdout + roig.stderr, /fontSize: 'var\(--sdp-text-cos\)'/);
});

test('T7 · r31 · admet `font:` abreujat amb tokens tipogràfics i rebutja l\'objecte d\'estil `font` amb color', t => {
  const valid = executa(t, '.x { font: 600 var(--sdp-text-base)/var(--sdp-leading-cos) serif; color: var(--sdp-text-cos); }', 'T7', TOKENS_T7);
  assert.equal(valid.status, 0, valid.sortida);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t7-font-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src/css'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/css/tokens.css'), TOKENS_T7);
  fs.writeFileSync(path.join(root, 'src/MutantFont.jsx'), "export const M = () => <div style={{ font: '600 var(--sdp-text-cos) serif' }} />;\n");
  const roig = spawnSync(process.execPath, [porta, '--root', root, '--nomes', 'T7'], { encoding: 'utf8' });
  assert.equal(roig.status, 1, roig.stdout + roig.stderr);
  assert.match(roig.stdout + roig.stderr, /--sdp-text-cos/);
});

test('T7 · admet tokens tipogràfics/dimensionals en mides i tokens de color en color, background, border i box-shadow', t => {
  const cssValid = `
    .card {
      font-size: var(--sdp-text-base);
      line-height: var(--sdp-leading-cos);
      letter-spacing: var(--sdp-tracking-h1);
      padding: var(--sdp-space-4);
      border-radius: var(--sdp-radi-m);
      color: var(--sdp-text-cos);
      background-color: var(--sdp-tinta-mix);
      border: 1px solid var(--sdp-text-suau);
      box-shadow: var(--sdp-ombra-2);
    }
  `;
  const run = executa(t, cssValid, null, TOKENS_T7);
  assert.equal(run.status, 0, run.sortida);
});

test('T7 · el repositori real passa sense cap token de color en propietats tipogràfiques o dimensionals', () => {
  const arrelRepo = fileURLToPath(new URL('..', import.meta.url));
  const run = spawnSync(process.execPath, [porta, '--root', arrelRepo, '--nomes', 'T7'], { encoding: 'utf8' });
  assert.equal(run.signal, null);
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
