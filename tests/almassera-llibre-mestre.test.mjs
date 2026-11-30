import test from 'node:test';
import assert from 'node:assert/strict';
import { scanDocument, analyze, classifyIdea, codePaths, projectDrainage, proposeDrainage, sha256, validateEvidence } from '../tooling/wiki/almassera-llibre-mestre.mjs';
const fixture = Buffer.from('# Llibre\r\n### IDEA-1 · Correcció del xat\r\n- **Estat:** `PENDENT`\r\n| P0-1 | [FET] | `src/a.js` |\r\n```md\r\n# IDEA-999\r\n[DEUTE] P0-999\r\n```\r\n> IDEA-888 P1-888\r\n### IDEA-390 · Correcció tècnica reservada\r\nP2-1 D-R27-6 D-R30-14\r\n');
test('UTF-8/CRLF: tots els rangs i SHA corresponen als bytes exactes', () => {
  const doc = scanDocument(fixture); assert.equal(doc.source.lines, 11);
  for (const m of doc.mentions) assert.equal(sha256(fixture.subarray(m.start, m.end)), m.sha256);
  for (const b of doc.blocks) assert.equal(sha256(fixture.subarray(b.start, b.end)), b.sha256);
  assert.equal(doc.headings.length, 3); assert.equal(doc.mentions.find(m => m.id === 'P0-999').excluded, 'fence');
});
test('cites i fences queden inventariats però no creen idees operatives', () => {
  const result = analyze(fixture); assert.deepEqual(result.ideas.map(i => i.id), ['IDEA-1', 'IDEA-390']);
  assert.equal(result.debts.filter(d => d.status === 'CITA_O_EXEMPLE_NO_OPERATIU').length, 2);
});
test('fence amb tancament més curt o caràcter distint no ix del bloc', () => {
  const doc = scanDocument('````\n```\n~~~\n# IDEA-9\n````\n# IDEA-1');
  assert.deepEqual(doc.headings.map(h => h.title), ['IDEA-1']);
});
test('cita amb backticks no obri un fence', () => {
  const doc = scanDocument('> ```\n# IDEA-1'); assert.equal(doc.headings.length, 1);
});
test('comentaris multilínia no creen instruccions operatives', () => {
  const doc = analyze('<!--\n# IDEA-9 P0-9\n-->\n# IDEA-1'); assert.deepEqual(doc.ideas.map(i => i.id), ['IDEA-1']);
});
test('seccions conserven rangs fins al pròxim nivell igual o superior', () => {
  const doc = scanDocument('# A\n## B\nx\n### C\ny\n## D\nz');
  assert.equal(doc.headings[1].end, doc.headings[3].start); assert.equal(doc.headings[2].end, doc.headings[3].start);
});
test('deduplicació conserva les cites i preferix definició canònica sobre relleu', () => {
  const result = analyze('### IDEA-1 · Correcció xat\nPENDENT\n## Relleu IDEA-1 i IDEA-2 · Un vídeo nou\nIDEA-1\n');
  const idea = result.ideas[0]; assert.equal(idea.occurrences.length, 3); assert.equal(idea.definition.line, 1); assert.equal(idea.definitionKind, 'CANONICAL_HEADING');
});
test('referència lateral en taula no suplanta la definició d’altra IDEA', () => {
  const result = analyze('| IDEA-2 | Editor | PENDENT | IDEA-1 |\n| IDEA-1 | Xat | PENDENT |');
  assert.equal(result.ideas.find(i => i.id === 'IDEA-1').definition.line, 2);
});
test('IDEA390 sempre reservada fins amb evidència de resolució', () => {
  assert.equal(classifyIdea({ id: 'IDEA-390', title: 'Correcció RLS', evidenceStatus: 'RESOLT_PRODUCCIO_ABAST_ACREDITAT' }).phase, 'FASE_2_FUTUR');
});
test('base tècnica i UX actual van abans de dominis futurs citats', () => {
  assert.equal(classifyIdea({ id: 'IDEA-1', title: 'Correcció contrast de l’herbari' }).phase, 'FASE_1_ARA');
  assert.equal(classifyIdea({ id: 'IDEA-2', title: 'Expansió ActivityPub federació' }).phase, 'FASE_2_FUTUR');
});
test('un fitxer existent i una etiqueta FET no són implementació', () => {
  const result = analyze('| IDEA-1 P0-1 | Xat | [FET] | src/a.js |\n', { reader: () => Buffer.from('export const absent = true;'), drainage: true });
  assert.equal(result.debts[0].status, 'DESCONEGUT_NO_TANCAR'); assert.notEqual(result.ideas[0].phase, 'JA_IMPLEMENTADES'); assert.equal(result.drainage.candidates.length, 0);
});
const code = Buffer.from('export const enabled = true;\n');
const reader = () => code;
const rule = (scope = 'production') => ({ id: 'r1', scope, markers: ['P0-1', 'IDEA-1'], resolved: true, version: '1.2.28',
  finding: 'Abast específic', action: 'Conservar prova', probes: [{ file: 'src/a.js', needle: 'enabled = true', sha256: sha256(code) }],
  testReceipt: { command: 'node --test t.mjs', exitCode: 0, stdout: 'ℹ tests 1\nℹ pass 1\nℹ fail 0', stdoutSha256: sha256('ℹ tests 1\nℹ pass 1\nℹ fail 0'), inputs: [{ file: 'src/a.js', sha256: sha256(code) }] } });
const ev = r => ({ schema: 'sdp.almassera-evidence.v1', rules: [r] });
test('candidat verificat no passa a producció ni es drena', () => {
  const r = rule('candidate'); const result = analyze('| IDEA-1 P0-1 | Editor | [FET] | src/a.js |', { reader, evidence: ev(r), drainage: true });
  assert.equal(result.ideas[0].status, 'CANDIDAT_VERIFICAT_NO_PRODUCCIO'); assert.notEqual(result.ideas[0].phase, 'JA_IMPLEMENTADES'); assert.equal(result.drainage.candidates.length, 0);
});
test('resolució exigix hash i sonda; test escrit sense execució no tanca', () => {
  const r = rule(); delete r.testReceipt;
  assert.equal(analyze('P0-1', { reader, evidence: ev(r) }).debts[0].status, 'DESCONEGUT_NO_TANCAR');
  const wrong = rule(); wrong.probes[0].sha256 = '0'.repeat(64);
  assert.equal(analyze('P0-1', { reader, evidence: ev(wrong) }).debts[0].status, 'DESCONEGUT_NO_TANCAR');
});
test('un rebut amb stdout alterat no acredita una prova', () => {
  const r = rule(); r.testReceipt.stdout += 'changed';
  assert.equal(validateEvidence(ev(r), reader, {})[0].testValid, false);
});
test('drenatge producció lligat al SHA de bloc, no a un ID reaprofitat', () => {
  const text = '| P0-1 | [FET] | src/a.js |\n'; const r = rule(); r.blockSha256s = [sha256(text)];
  const result = analyze(text + '| P0-1 | [FET] altre |\n', { reader, evidence: ev(r), drainage: true });
  assert.equal(result.drainage.candidates.length, 1); assert.equal(result.drainage.projected.remainingBytes, Buffer.byteLength('| P0-1 | [FET] altre |\n'));
});
test('producció posterior a v1228 no justifica drenatge', () => {
  const text = '| P0-1 | [FET] |\n'; const r = rule(); r.version = '1.2.29'; r.blockSha256s = [sha256(text)];
  assert.equal(analyze(text, { reader, evidence: ev(r), drainage: true }).drainage.candidates.length, 0);
});
test('un bloc mixt FET/PENDENT es conserva', () => {
  const text = '| P0-1 | [FET] però PENDENT |\n'; const r = rule(); r.blockSha256s = [sha256(text)];
  assert.equal(analyze(text, { reader, evidence: ev(r), drainage: true }).drainage.candidates.length, 0);
});
test('SHA divergent, rangs fora del fitxer i solapats fallen tancats', () => {
  const bytes = Buffer.from('abcdefgh'); const good = { start: 1, end: 5, sha256: sha256(bytes.subarray(1, 5)) };
  assert.throws(() => projectDrainage(bytes, [{ ...good, sha256: '0'.repeat(64) }]));
  assert.throws(() => projectDrainage(bytes, [good, good])); assert.throws(() => projectDrainage(bytes, [{ ...good, end: 90 }]));
});
test('resultat determinista i funció pura: no altera els bytes d’entrada', () => {
  const original = Buffer.from(fixture); const a = analyze(fixture, { drainage: true }); const b = analyze(fixture, { drainage: true });
  assert.deepEqual(a, b); assert.deepEqual(original, fixture); assert.equal(a.drainage.projected.integrity, true);
});

test('cita de continuació lazy i separació per línia buida', () => {
  const result = analyze('> text\nP0-1\n\nP0-2');
  assert.equal(result.debts[0].excluded, 'quote'); assert.equal(result.debts[1].excluded, null);
});
test('rang D-R30-1 a D-R30-13 queda desplegat amb traça de la font', () => {
  const result = analyze('D-R30-1 a D-R30-13');
  assert.equal(result.debtRanges[0].ids.length, 13); assert.equal(result.debts[0].ids.length, 13);
  assert.equal(result.debtRanges[0].sha256, sha256('D-R30-1 a D-R30-13'));
});
test('UTF-8 invàlid es refusa abans de produir offsets enganyosos', () => {
  assert.throws(() => scanDocument(Buffer.from([255, 10, 65])));
});
test('ID reutilitzat: la regla amb bloc fixat no resol una altra ocurrència', () => {
  const first = '| P0-1 | [FET] | src/a.js |\n'; const second = '| P0-1 | PENDENT OAuth remot |\n';
  const r = rule(); r.onlyBlocks = true; r.blockSha256s = [sha256(first)];
  const result = analyze(first + second, { reader, evidence: ev(r) });
  assert.equal(result.debts[0].status, 'RESOLT_PRODUCCIO_ABAST_ACREDITAT');
  assert.equal(result.debts[1].status, 'DESCONEGUT_NO_TANCAR'); assert.notEqual(result.debts[0].key, result.debts[1].key);
});
test('un bloc mixt no queda tot resolt perquè un sol ID té prova', () => {
  const text = 'P0-1 P1-2\n'; const r = rule();
  const result = analyze(text, { reader, evidence: ev(r) });
  assert.equal(result.debts[0].status, 'PARCIAL_ABAST_RESOLT_RESTA_DESCONEGUT');
  assert.equal(result.debts[0].assessments.find(a => a.id === 'P1-2').status, 'DESCONEGUT_NO_TANCAR');
});
test('frontmatter inventariat sense convertir la descripció en tasca', () => {
  const result = analyze('---\ndescription: P0 P1 P2\n---\nP0-1');
  assert.equal(result.debts[0].excluded, 'metadata'); assert.equal(result.debts[0].prioritizable, false);
});

test('matriu de puntuació: el títol ix de la descripció, no de l’ID o del número', () => {
  const result = analyze('| A | IDEA-18 | 7 | 9 | 63 | Correcció de la navegació mòbil |');
  assert.equal(result.ideas[0].title, 'Correcció de la navegació mòbil');
  assert.equal(result.ideas[0].phase, 'FASE_1_ARA');
});
test('definició explícita en bullet preval sobre una menció incidental anterior', () => {
  const result = analyze('Més avant IDEA-274\n- **IDEA-274 · Xat operatiu real**\n');
  assert.equal(result.ideas[0].definition.line, 2);
});

test('la projecció amb referències compta els bytes nous i conserva la traça SHA', () => {
  const text = '| P0-1 | [FET] | src/a.js |\n'; const r = rule(); r.blockSha256s = [sha256(text)];
  const result = analyze(text, { reader, evidence: ev(r), drainage: true });
  assert.ok(result.drainage.candidates[0].replacement.includes(sha256(text)));
  assert.ok(result.drainage.projectedWithReferences.referenceBytesAdded > 0);
  assert.equal(result.drainage.projectedWithReferences.remainingBytes, Buffer.byteLength(result.drainage.candidates[0].replacement));
});

test('rebut: SHA de buit no pot convertir un fitxer absent en input executat', () => {
  const r = rule(); r.testReceipt.inputs = [{ file: 'src/absent.js', sha256: sha256('') }];
  assert.equal(validateEvidence(ev(r), (_scope, file) => file === 'src/absent.js' ? null : code, {})[0].testValid, false);
});
test('rebut: exit0 i stdout arbitrari o zero proves no certifiquen una execució Node', () => {
  for (const stdout of ['success', 'ℹ tests 0\nℹ pass 0\nℹ fail 0', 'ℹ tests 1\nℹ pass 0\nℹ fail 1']) {
    const r = rule(); r.testReceipt.stdout = stdout; r.testReceipt.stdoutSha256 = sha256(stdout);
    assert.equal(validateEvidence(ev(r), reader, {})[0].testValid, false);
  }
});

test('antecedència Git és una proposta històrica separada de la certificació funcional', () => {
  const text = '| P0-10 | [FET · abcdef12] | src/a.js |\n'; const doc = scanDocument(text);
  const ancestry = { abcdef12: { ancestor: true, commit: 'a'.repeat(40), changedFiles: ['src/a.js'] } };
  const result = proposeDrainage(doc, [], ancestry);
  assert.equal(result.candidates.length, 0); assert.equal(result.historicalCandidates.length, 1);
  assert.equal(result.historicalCandidates[0].evidenceClass, 'ANTECEDENCIA_GIT_NO_CERTIFICACIO_FUNCIONAL');
});
test('antecedència exclou candidats, blocs mixts, commits aliens i fitxers no relacionats', () => {
  const ancestry = { abcdef12: { ancestor: true, commit: 'a'.repeat(40), changedFiles: ['src/a.js'] } };
  for (const suffix of [' PENDENT', ' kit CAS', ' candidata 1.2.29']) {
    assert.equal(proposeDrainage(scanDocument(`| P0-10 | [FET · abcdef12] | src/a.js |${suffix}\n`), [], ancestry).historicalCandidates.length, 0);
  }
  assert.equal(proposeDrainage(scanDocument('| P0-10 | [FET · abcdef12] | src/b.js |'), [], ancestry).historicalCandidates.length, 0);
  assert.equal(proposeDrainage(scanDocument('| P0-10 | [FET · abcdef12] | src/a.js |'), [], {}).historicalCandidates.length, 0);
});

test('bloc mixt FET amb un ID no acreditat mai entra al drenatge funcional', () => {
  const text = '| P0-1 P1-2 | [FET] | src/a.js |\n'; const r = rule(); r.blockSha256s = [sha256(text)];
  const result = analyze(text, { reader, evidence: ev(r), drainage: true });
  assert.equal(result.debts[0].status, 'PARCIAL_ABAST_RESOLT_RESTA_DESCONEGUT');
  assert.equal(result.drainage.candidates.length, 0);
});
test('la menció lateral IDEA-2 en definició IDEA-1 no suplanta la seua definició', () => {
  const result = analyze('### IDEA-2 · Expansió ActivityPub futura\n- **IDEA-1 · Correcció xat (vegeu IDEA-2)**\n');
  const idea = result.ideas.find(i => i.id === 'IDEA-2'); assert.equal(idea.definition.line, 1); assert.equal(idea.phase, 'FASE_2_FUTUR');
});
test('comentari HTML inline no crea idees ni deute operatius', () => {
  const result = analyze('Text visible <!-- IDEA-9 [DEUTE] P0-9 -->');
  assert.equal(result.ideas.length, 0); assert.equal(result.debts[0].excluded, 'comment');
  assert.ok(result.debtMentions.every(m => m.excluded === 'comment'));
});
test('un comentari inline pot continuar en línies posteriors sense crear un fence', () => {
  const result = analyze('Text <!-- obert\n```\nIDEA-9 P0-9\n-->\n### IDEA-1 · Xat');
  assert.deepEqual(result.ideas.map(i => i.id), ['IDEA-1']);
});

test('les extensions JSX/JSON i totes les admeses es conserven íntegres', () => {
  const files = ['mjs','cjs','jsx','json','js','sql','css','php','plist','java','swift','gradle','md'].map(ext => `src/a.${ext}`);
  assert.deepEqual(codePaths(files.join(' ')), files.sort());
  assert.deepEqual(codePaths('src/a.js.map public/data/herbari.json'), ['public/data/herbari.json']);
});
test('les definicions conjuntes IDEA457 i IDEA458 mantenen els dos IDs primaris', () => {
  const result = analyze('### IDEA-457 i IDEA-458 · Correcció autoria\n');
  assert.ok(result.ideas.every(i => i.definitionKind === 'CANONICAL_HEADING'));
});

test('un rang D-R30 dins d’HTMLinline conserva traça però no contamina IDs operatius', () => {
  const result = analyze('P0-1 text <!-- D-R30-1 a D-R30-3 -->');
  assert.equal(result.debtRanges[0].excluded, 'comment');
  assert.deepEqual(result.debts[0].ids, ['P0-1']);
  assert.equal(result.debtRanges[0].sha256, sha256('D-R30-1 a D-R30-3'));
});
