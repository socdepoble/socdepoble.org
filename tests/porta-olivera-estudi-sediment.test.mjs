/** Tanda2 KIT_C: fixtures efímeres; cap lectura ni trasllat de la taula viva. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fixture } from './helpers/documental.mjs';
import { arxivables, arxiva, ranci, sediment, checkConvocatoria, LLINDAR_SEDIMENT } from '../tooling/gates/porta-olivera.mjs';
import { planificaArxiu, reescriuEnllacos, hashBytes } from '../tooling/documental/arxiu-enllacos.mjs';
import { ambTornsArxiu, openTurn } from '../tooling/documental/turns.mjs';

const DESK = '_wiki_de_poble/04_escriptori';
const INDEX = `${DESK}/00_index_escriptori.md`;
const ARCHIVE = '_wiki_de_poble/90_arxiu_historic';
const NAME = '261128_1610_estudi_node0_autors_favorits_novetats_implementables.md';
const BASE = NAME.slice(0, -3);
const PORTA = fileURLToPath(new URL('../tooling/gates/porta-olivera.mjs', import.meta.url));
const put = (root, rel, text = '# Prova\n') => { const abs = path.join(root, rel); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const cli = (root, args) => spawnSync(process.execPath, [PORTA, ...args], { cwd: root, env: { ...process.env, SDP_ARREL: root }, encoding: 'utf8', timeout: 20000 });
function mas(t, motiu = '') {
  const root = fixture(t);
  put(root, `${DESK}/${NAME}`);
  put(root, INDEX, `# Índex\n\n## Activitat en curs\n\n- [[${BASE}]]${motiu ? ` · ${motiu}` : ''}\n`);
  return root;
}
const options = { noms: [NAME], dia: '261129' };
const envelope = pla => ({ pla, ambTorns: ambTornsArxiu, reescriu: reescriuEnllacos, hash: hashBytes });
async function plan(root) { return planificaArxiu(root, { bruts: arxivables(root, options), carpeta: ARCHIVE }); }
function fakeTurn(root, { expired = false, content = false } = {}) {
  const id = 'torn_01234567-1234-1234-1234-123456789abc';
  const receipt = 'abcdefab-1234-1234-1234-abcdefabcdef';
  put(root, `.agents/runtime/turns/${id}.json`, JSON.stringify({ schema: 'sdp.turn.v1', turn_id: id, state: 'open', expiresAt: new Date(Date.now() + (expired ? -60000 : 3600000)).toISOString(), receipts: {} }));
  if (content) put(root, `${DESK}/${NAME}`, `---\nreflex: sdp:${id}:${receipt}\n---\n# Estudi\n`);
  return id;
}

// Primer roig: el CLI vigent refusava esta categoria amb exit2.
test('estudi només per --nom: sec pur i moviment amb enllaços/àncora sense tocar altres categories', t => {
  const root = mas(t);
  put(root, '_wiki_de_poble/02_saber/lectura.md', `# Lectura\n\nVegeu [[${BASE}#Resultats|estudi]].\n`);
  openTurn(root, { actor: 'KIT_C', scope: 'documents' });
  const before = read(root, INDEX);
  const dry = cli(root, ['--arxiva', '--nom', NAME, '--sec']);
  assert.equal(dry.status, 0, dry.stderr + dry.stdout);
  assert.equal(read(root, INDEX), before);
  assert.equal(fs.existsSync(path.join(root, ARCHIVE)), false);
  assert.deepEqual(ranci(root, '261129'), [], 'estudi no entra en envelliment automàtic');
  put(root, `${DESK}/261129_1900_pla_implementacio_nou.md`);
  assert.deepEqual(arxivables(root, { onadesAnteriors: true, dia: '261129' }), [], 'ni en onades anteriors');
  const real = cli(root, ['--arxiva', '--nom', NAME, '--reapunta']);
  assert.equal(real.status, 0, real.stderr);
  assert.equal(fs.existsSync(path.join(root, DESK, NAME)), false);
  assert.equal(read(root, `${ARCHIVE}/${NAME}`), '# Prova\n');
  assert.match(read(root, '_wiki_de_poble/02_saber/lectura.md'), /90_arxiu_historic.*#Resultats\|estudi/);
  assert.match(read(root, INDEX), /Arxivat amb la Porta Olivera/);
});

test('estudi reté Mestre, consumidor amb vida, torn explícit i rebut implícit vigents', async t => {
  for (const kind of ['mestre', 'consumidor', 'torn', 'reflex']) await t.test(kind, s => {
    const root = mas(s);
    let reason;
    if (kind === 'mestre') reason = 'Mestre 261128: lectura pendent';
    if (kind === 'consumidor') {
      put(root, `${DESK}/261129_1900_informe_consumidor.md`);
      reason = 'per a [[261129_1900_informe_consumidor]]';
      put(root, INDEX, `# Índex\n\n## Activitat en curs\n\n- [[${BASE}]] · ${reason}\n- [[261129_1900_informe_consumidor]] · Mestre 261128: en curs\n`);
    } else {
      if (kind === 'torn' || kind === 'reflex') reason = fakeTurn(root, { content: kind === 'reflex' });
      put(root, INDEX, `# Índex\n\n## Activitat en curs\n\n- [[${BASE}]]${kind === 'reflex' ? '' : ` · ${reason}`}\n`);
    }
    const before = read(root, INDEX);
    assert.throws(() => arxivables(root, options), /retenció activa/);
    const denied = cli(root, ['--arxiva', '--nom', NAME, '--sec']);
    assert.equal(denied.status, 2, denied.stdout);
    assert.match(denied.stderr, /retenció activa/);
    assert.equal(read(root, INDEX), before);
    assert.equal(fs.existsSync(path.join(root, DESK, NAME)), true);
  });
});

test('torn/reflex caducat i consumidor sense vida no fabriquen retenció; estudi no declarat amb reflex viu sí', t => {
  const root = mas(t);
  fakeTurn(root, { expired: true, content: true });
  assert.equal(arxivables(root, options)[0].nom, NAME);
  const id = fakeTurn(root, { content: true });
  put(root, INDEX, '# Índex\n');
  assert.throws(() => arxivables(root, options), /retenció activa/);
  put(root, `${DESK}/${NAME}`);
  put(root, `${DESK}/261129_1900_informe_consumidor.md`);
  put(root, INDEX, `# Índex\n## Activitat en curs\n- [[${BASE}]] · per a [[261129_1900_informe_consumidor]]\n- [[261129_1900_informe_consumidor]] · torn_inexistent\n`);
  assert.equal(arxivables(root, options)[0].nom, NAME);
  assert.ok(id);
});

test('symlinks d’estudi, índex i arxiu i nom de zona humana continuen refusats', async t => {
  for (const kind of ['estudi', 'index', 'arxiu', 'huma']) await t.test(kind, s => {
    const root = mas(s);
    const original = read(root, `${DESK}/${NAME}`);
    if (kind === 'estudi' || kind === 'index') {
      const rel = kind === 'index' ? INDEX : `${DESK}/${NAME}`;
      put(root, 'outside.md', read(root, rel));
      fs.unlinkSync(path.join(root, rel));
      fs.symlinkSync(path.join(root, 'outside.md'), path.join(root, rel));
    } else if (kind === 'arxiu') fs.symlinkSync(path.join(root, DESK), path.join(root, ARCHIVE));
    const result = cli(root, ['--arxiva', '--nom', kind === 'huma' ? `01_produccio/${NAME}` : NAME]);
    assert.equal(result.status, 2, result.stdout);
    assert.equal(read(root, `${DESK}/${NAME}`), original);
  });
});

test('un document humà que enllaça estudi atura tot el lot sense reescriure’l', t => {
  const root = mas(t);
  const human = `${DESK}/01_produccio/huma.md`;
  put(root, human, `# Original\n\n[[${BASE}]]\n`);
  const before = read(root, human), index = read(root, INDEX);
  const r = cli(root, ['--arxiva', '--nom', NAME]);
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stderr, /zona humana/);
  assert.equal(read(root, human), before);
  assert.equal(read(root, INDEX), index);
  assert.equal(fs.existsSync(path.join(root, DESK, NAME)), true);
});

test('CAS de l’estudi canviat després del pla desfà índex i enllaços abans de moure', async t => {
  const root = mas(t);
  const pla = await plan(root);
  assert.deepEqual(pla.aturades, []);
  const before = read(root, INDEX);
  put(root, `${DESK}/${NAME}`, '# Canvi concurrent\n');
  assert.throws(() => arxiva(root, { ...options, enllacos: envelope(pla) }), /ha canviat des del pla/);
  assert.equal(read(root, INDEX), before);
  assert.equal(read(root, `${DESK}/${NAME}`), '# Canvi concurrent\n');
  assert.equal(fs.existsSync(path.join(root, ARCHIVE, NAME)), false);
});

test('retenció afegida entre pla i lock impedeix moviment i conserva la nova declaració', async t => {
  const root = mas(t), pla = await plan(root);
  const retained = read(root, INDEX).replace(`[[${BASE}]]`, `[[${BASE}]] · Mestre 261128: encara pendent`);
  const original = fs.openSync;
  let injected = false;
  fs.openSync = function(file, ...args) {
    const result = original.call(this, file, ...args);
    if (String(file).endsWith('document-create.lock') && !injected) { injected = true; put(root, INDEX, retained); }
    return result;
  };
  try { assert.throws(() => arxiva(root, { ...options, enllacos: envelope(pla) }), /retenció activa/); }
  finally { fs.openSync = original; }
  assert.equal(injected, true);
  assert.equal(read(root, INDEX), retained);
  assert.equal(fs.existsSync(path.join(root, DESK, NAME)), true);
});

test('CAS d’índex revalida una retenció afegida durant el temporal, sense perdre bytes concurrents', async t => {
  const root = mas(t), pla = await plan(root);
  const retained = read(root, INDEX).replace(`[[${BASE}]]`, `[[${BASE}]] · Mestre 261128: retorn humà`);
  const original = fs.openSync;
  let injected = false;
  fs.openSync = function(file, ...args) {
    const result = original.call(this, file, ...args);
    if (path.basename(String(file)).startsWith('.00_index_escriptori.md.') && !injected) { injected = true; put(root, INDEX, retained); }
    return result;
  };
  try { assert.throws(() => arxiva(root, { ...options, enllacos: envelope(pla) }), /retenció activa/); }
  finally { fs.openSync = original; }
  assert.equal(injected, true);
  assert.equal(read(root, INDEX), retained);
  assert.equal(fs.existsSync(path.join(root, DESK, NAME)), true);
});

function inventory(root, count, dir, { markdown = false } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const rel = `${dir}/prova_${i}.md`;
    put(root, rel);
    const ref = path.posix.relative(DESK, rel);
    return markdown ? `- [original ${i}](${ref})` : `- [[${ref.slice(0, -3)}]]`;
  });
}

test('CONV07 separa només inventari pur real humà, laboratori i arxivat, amb llindar300 intacte', t => {
  const root = fixture(t);
  const lines = ['# Índex', ...inventory(root, 120, `${DESK}/01_produccio`, { markdown: true }), ...inventory(root, 110, `${DESK}/02_investigacio_ia`), ...inventory(root, 100, ARCHIVE)];
  put(root, INDEX, `${lines.join('\n')}\n`);
  const result = sediment(root);
  assert.equal(LLINDAR_SEDIMENT, 300);
  assert.equal(result.linies, 331);
  assert.equal(result.liniesActives, 1);
  assert.deepEqual(result.inventari, { produccio: 120, investigacio: 110, arxivats: 100 });
  assert.deepEqual(result.avisos, []);
  assert.equal(checkConvocatoria(root).avisos.some(a => a.startsWith('[CONV-07]')), false);
});

test('CONV07 conserva 301 línies actives, CRLF/sense newline, mostra físic/actiu/exclòs i no avisa a300', t => {
  const root = fixture(t);
  for (const ending of ['\n', '\r\n']) for (const trailing of [true, false]) {
    const human = inventory(root, 5, `${DESK}/01_produccio`);
    put(root, INDEX, [...Array(301).fill('Treball pendent'), ...human].join(ending) + (trailing ? ending : ''));
    const r = sediment(root);
    assert.equal(r.linies, 306);
    assert.equal(r.liniesActives, 301);
    assert.match(r.avisos[0], /301 línies actives.*306 físiques.*5.*llindar 300/);
    put(root, INDEX, Array(300).fill('Treball pendent').join(ending) + (trailing ? ending : ''));
    assert.deepEqual(sediment(root).avisos, []);
  }
});

test('capçalera arxivats/sagrada no amaga prosa, cites, fences, mixtes, absents, 10_actes ni duplicates', t => {
  const root = fixture(t);
  const [holy] = inventory(root, 1, `${DESK}/01_produccio`);
  put(root, '_wiki_de_poble/10_actes/acta.md');
  const lines = [holy, holy, `${holy} · treball pendent`, `> ${holy}`, `${holy} [[document_viu]]`, '- [[01_produccio/absent.png]]', '- [[../10_actes/acta]]', '## Arxivat amb la Porta Olivera', ...Array(301).fill('Treball actiu'), '```md', holy, '```'];
  put(root, INDEX, `${lines.join('\n')}\n`);
  const r = sediment(root);
  assert.equal(r.linies - r.liniesActives, 1, 'només el primer inventari pur és exempt');
  assert.equal(r.inventari.produccio, 1);
  assert.ok(r.liniesActives > 300);
  assert.match(r.avisos[0], /línies actives/);
});

test('inventaris amb symlink de full/pare o traversal fora de la zona no amaguen sediment', t => {
  const root = fixture(t);
  put(root, `${DESK}/01_produccio/real.png`, 'original');
  put(root, `${DESK}/outside.png`, 'original');
  fs.symlinkSync(path.join(root, DESK, 'outside.png'), path.join(root, DESK, '01_produccio/link.png'));
  fs.symlinkSync(path.join(root, DESK, '01_produccio'), path.join(root, DESK, '01_produccio/pare'));
  put(root, INDEX, '- [full](01_produccio/link.png)\n- [pare](01_produccio/pare/real.png)\n- [fora](01_produccio/../outside.png)\n');
  const r = sediment(root);
  assert.equal(r.liniesActives, 3);
  assert.deepEqual(r.inventari, { produccio: 0, investigacio: 0, arxivats: 0 });
});
