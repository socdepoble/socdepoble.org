import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { anonimitzaTextBundle, extrauFitxersBundle, verificaBundle } from '../tooling/brain/crear_bundle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sha = content => createHash('sha256').update(content).digest('hex');
const synthetic = {
  token: ['sk', 'proj', 'SYNTHETIC_CREDENTIAL_0123456789abcdef'].join('-'),
  jwt: ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiJzeW50aGV0aWMifQ', 'fixture_SIGNATURE_123456789'].join('.'),
  email: ['persona.privada', 'fixture.invalid'].join('@'),
};

test('redacta credencials conegudes i assignades, JWT, bearer, URL i clau PEM sense retornar valors', () => {
  const values = [synthetic.token, synthetic.jwt, 'Bearer SYNTHETIC_BEARER_123456', 'password="SYNTHETIC_PASSWORD_123"', 'api_key: generic_PRIVATE_123', 'postgresql://fixture:synthetic-password@db.example.invalid/db', '-----BEGIN PRIVATE KEY-----\nfixture-private-material\n-----END PRIVATE KEY-----'];
  const result = anonimitzaTextBundle(values.join('\n'));
  for (const value of values) assert.ok(!result.text.includes(value), value.slice(0, 10));
  assert.ok(result.text.includes('<ANON:'));
  assert.equal(result.text.includes('SYNTHETIC_PASSWORD_123'), false);
  assert.equal(result.text.includes('fixture-private-material'), false);
  assert.equal(result.text.split('\n').length, values.join('\n').split('\n').length);
  assert.equal(anonimitzaTextBundle(result.text).text, result.text, 'redacció idempotent');
  assert.equal(JSON.stringify(result.redaccions).includes('SYNTHETIC'), false);
  for (const key of ['SUPABASE_SERVICE_ROLE_KEY', 'PGPASSWORD', 'DB_PASSWORD', 'SDP_API_KEY', 'AUTH_TOKEN', 'AWS_SECRET_ACCESS_KEY']) {
    assert.equal(anonimitzaTextBundle(`${key}="xy"`).text.includes('"xy"'), false, key);
  }
  const escaped = 'password="prefix\\"private-suffix"';
  assert.equal(anonimitzaTextBundle(escaped).text.includes('private-suffix'), false);
});

test('redacta IP interna v4/v6, mapped IPv6 i correu per defecte; correu públic només amb allowlist explícita', () => {
  const privateIPs = ['10.2.3.4', '172.16.0.1', '172.31.255.1', '192.168.0.20', '127.0.0.1', '169.254.2.1', '0.0.0.0', '::1', 'fc00::1', 'fd12:3456::1', 'fe80::2', '::ffff:192.168.1.1', '::ffff:c0a8:101'];
  for (const ip of privateIPs) assert.notEqual(anonimitzaTextBundle(`node=[${ip}]`).text, `node=[${ip}]`, ip);
  assert.equal(anonimitzaTextBundle(synthetic.email).text, '<ANON:correu>');
  assert.equal(anonimitzaTextBundle(synthetic.email, { correusPublics: [synthetic.email] }).text, synthetic.email);
  assert.equal(anonimitzaTextBundle('http://192.168.0.20:11434/api').text.includes('192.168.0.20'), false);
});

test('conserva SHA-256, UUID públic i adreces públiques sense heurístiques d’entropia', () => {
  const clean = '5d1ed52f4f5406a0e1e5cec35a9399331de4445461daec91f557944c8ec5cfc7\n40a07e63-a776-4369-84eb-c90ac0280f73\n192.0.2.1 172.32.1.1 2001:db8::1\n';
  assert.deepEqual(anonimitzaTextBundle(clean), { text: clean, redaccions: {} });
});

test('secret PEM incomplet no escapa; entrada llarga sense delimitadors no dispara backtracking', () => {
  assert.equal(anonimitzaTextBundle('-----BEGIN PRIVATE KEY-----\nsecret-synthetic').text.includes('secret-synthetic'), false);
  const large = '`'.repeat(300_000) + '@'.repeat(300_000) + 'a'.repeat(300_000);
  const start = performance.now();
  const result = anonimitzaTextBundle(large);
  assert.ok(performance.now() - start < 5000, 'escàner acotat sense creixement catastròfic');
  assert.equal(result.text.length, large.length);
});

function wrapped(content, { newline = true, fence = '`````', close = fence } = {}) {
  const entry = { ruta: 'src/fixture.md', bytes: Buffer.byteLength(content), linies: content.split('\n').length, sha256: sha(content) };
  if (!newline) entry.nl_final = false;
  const manifest = { esquema: 'sdp.bundle.v2', fitxers: [entry] };
  const text = '```json\n' + JSON.stringify(manifest) + '\n```\n\n## Fitxer: src/fixture.md\n\n' + fence + '\n' + content + (newline ? '' : '\n') + close + '\n<<<FI_FITXER>>>\n\n<<<FI_DEL_BUNDLE>>>\n';
  return { text, manifest };
}

test('CommonMark: capçal i marques falses dins del codi, tanques menors i altra família són dades', () => {
  const source = '# Ànima 🫒\r\n## Fitxer: evil.md\n```\n~~~\n<<<FI_FITXER>>>\n<<<FI_DEL_BUNDLE>>>\n';
  const fixture = wrapped(source);
  assert.deepEqual(verificaBundle(fixture.text, fixture.manifest), []);
  assert.equal(extrauFitxersBundle(fixture.text).cos.size, 1);
});

test('CommonMark: tanques amb tilde, indentació 3 espais i tancament més llarg; salt final absent i buit exactes', () => {
  for (const content of ['sense salt', '', 'final CRLF\r\n', '\n\n']) {
    const fixture = wrapped(content, { newline: content.endsWith('\n'), fence: '   ~~~~', close: '   ~~~~~  ' });
    assert.deepEqual(verificaBundle(fixture.text, fixture.manifest), [], JSON.stringify(content));
  }
});

test('refusa tanques obertes, entrada duplicada, bytes/línies alterats i text després del final', () => {
  const fixture = wrapped('fixture\n');
  assert.ok(verificaBundle(fixture.text.replace('`````\n<<<FI_FITXER>>>', '````\n<<<FI_FITXER>>>'), fixture.manifest).length);
  assert.ok(verificaBundle(fixture.text + 'tamper', fixture.manifest).length);
  assert.ok(verificaBundle(fixture.text, { fitxers: [{ ...fixture.manifest.fitxers[0], bytes: 1 }] }).length);
  assert.ok(verificaBundle(fixture.text, { fitxers: [{ ...fixture.manifest.fitxers[0], linies: 999 }] }).length);
  assert.ok(verificaBundle(fixture.text, { fitxers: [...fixture.manifest.fitxers, ...fixture.manifest.fitxers] }).some(error => error.startsWith('V4')));
  const section = fixture.text.slice(fixture.text.indexOf('## Fitxer:'), fixture.text.indexOf('<<<FI_DEL_BUNDLE>>>'));
  assert.ok(verificaBundle(fixture.text.replace('<<<FI_DEL_BUNDLE>>>', section + '<<<FI_DEL_BUNDLE>>>'), fixture.manifest).some(error => error.startsWith('V4')));
});

function cliFixture(t) {
  const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-bundle-privacy-')));
  const repo = path.join(parent, 'repo'), destination = path.join(parent, 'output', 'bundle.md');
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const put = (relative, content) => {
    const target = path.join(repo, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  for (const directory of ['src', '.agents/skills', 'tooling']) fs.mkdirSync(path.join(repo, directory), { recursive: true });
  for (const filename of ['.agents/AGENTS.md', '.agents/ESTAT.md', '.agents/LEDGER.md']) put(filename, '# Fixture\n');
  put('package.json', '{"type":"module"}');
  for (const relative of ['tooling/brain/crear_bundle.mjs', 'tooling/lib/arrel.mjs', 'tooling/wiki/lib/prompt_sgq.mjs']) put(relative, fs.readFileSync(path.join(root, relative)));
  const run = (...args) => spawnSync(process.execPath, [path.join(repo, 'tooling/brain/crear_bundle.mjs'), ...args], { cwd: repo, env: { ...process.env, SDP_ARREL: repo }, encoding: 'utf8' });
  return { parent, repo, destination, put, run };
}

test('CLI real: anonimitza abans de qualsevol write, recalcula hashes, registra només recomptes i conserva fonts', t => {
  const fixture = cliFixture(t);
  const source = `${synthetic.token}\n${synthetic.jwt}\n${synthetic.email}\n192.168.0.20\n## Fitxer: fals.md\n\`\`\`\n`;
  fixture.put('src/input.md', source);
  const result = fixture.run('--abast=src/input.md', '--eixida=' + fixture.destination);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const shared = fs.readFileSync(fixture.destination, 'utf8');
  for (const secret of Object.values(synthetic)) assert.equal(shared.includes(secret), false);
  assert.equal(shared.includes('192.168.0.20'), false);
  const manifest = JSON.parse(extrauFitxersBundle(shared).json[0]);
  assert.equal(manifest.privacitat.fitxers_modificats, 1);
  assert.equal(manifest.privacitat.sha256_sobre, 'bytes_compartits_despres_de_redaccio');
  assert.deepEqual(verificaBundle(shared, manifest), []);
  assert.equal(fs.readFileSync(path.join(fixture.repo, 'src/input.md'), 'utf8'), source);
  const check = fixture.run('--verifica-bundle=' + fixture.destination);
  assert.equal(check.status, 0, check.stderr);
});

test('CLI real: secret en ruta o eixida, .env explícit, symlink i arxiu històric fallen abans de crear eixides', t => {
  const fixture = cliFixture(t);
  fixture.put('src/clean.md', 'clean\n');
  fixture.put('src/' + synthetic.email + '.md', 'private\n');
  fixture.put('.env', 'SYNTHETIC_SECRET_SENTINEL');
  fixture.put('_wiki_de_poble/90_arxiu_historic/private.md', 'SYNTHETIC_ARCHIVE_SENTINEL');
  const outside = path.join(fixture.parent, 'outside.md');
  fs.writeFileSync(outside, 'SYNTHETIC_OUTSIDE_SENTINEL');
  fs.symlinkSync(outside, path.join(fixture.repo, 'src/link.md'));
  fs.symlinkSync(path.join(fixture.repo, '.env'), path.join(fixture.repo, 'src/innocent.md'));
  fs.symlinkSync(path.join(fixture.repo, '.agents'), path.join(fixture.repo, 'src/linked'));
  for (const selection of ['src/' + synthetic.email + '.md', '.env', 'src/link.md', 'src/innocent.md', 'src/linked/ESTAT.md', '_wiki_de_poble/90_arxiu_historic/private.md']) {
    const result = fixture.run('--abast=' + selection, '--eixida=' + fixture.destination);
    assert.notEqual(result.status, 0, selection);
    assert.equal(fs.existsSync(path.dirname(fixture.destination)), false);
    assert.equal((result.stdout + result.stderr).includes(synthetic.email), false);
  }
  const result = fixture.run('--abast=src/clean.md', '--eixida=' + path.join(fixture.parent, synthetic.email, 'bundle.md'));
  assert.notEqual(result.status, 0);
  assert.equal(fs.existsSync(path.join(fixture.parent, synthetic.email)), false);
});

test('CLI real: --sense-verificar no desactiva la porta de privacitat', t => {
  const fixture = cliFixture(t);
  fixture.put('src/input.md', synthetic.email);
  const result = fixture.run('--abast=src/input.md', '--sense-verificar', '--eixida=' + fixture.destination);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(fixture.destination, 'utf8').includes(synthetic.email), false);
});
