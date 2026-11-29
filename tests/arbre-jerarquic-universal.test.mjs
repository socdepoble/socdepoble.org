import test from 'node:test';
import assert from 'node:assert/strict';
import {
  creaArbreJerarquicUniversal, creaArbreTerritorial, resolAliasTerritorial, titolGentDe
} from '../src/data/taxonomia/arbreJerarquicUniversal.js';

test('4+1 nivells: agregat hereta i directe només etiqueta explícita', () => {
  const arbre = creaArbreTerritorial([
    { id: 'muro-d-alcoi', title: 'Muro', provincia: 'Alacant', comarca: 'El Comtat',
      paratges: [{ id: 'font-del-baladre', nom: 'Font del Baladre' }] },
    { id: 'agres', title: 'Agres', provincia: 'Alacant', comarca: 'El Comtat' }
  ], [
    { id: 'manifest', nodes: ['xarxa-de-pobles'] },
    { id: 'samarreta', nodes: ['xarxa-de-pobles', 'muro'] },
    { id: 'receptari', nodes: ['muro-d-alcoi', 'el-comtat'] },
    { id: 'font', nodes: ['font-del-baladre'] },
    { id: 'agres-carta', nodes: ['agres'] }
  ]);
  assert.equal(arbre.compta('xarxa-de-pobles'), 5);
  assert.equal(arbre.compta('xarxa-de-pobles', 'directe'), 2);
  assert.equal(arbre.compta('alacant'), 4);
  assert.equal(arbre.compta('el-comtat'), 4);
  assert.equal(arbre.compta('el-comtat', 'directe'), 1);
  assert.equal(arbre.compta('muro'), 3);
  assert.equal(arbre.node('font-del-baladre').nivell, 5);
  assert.deepEqual(arbre.filtra('muro', 'directe'), ['samarreta', 'receptari']);
  assert.deepEqual(new Set(arbre.filtra('el-comtat')), new Set(['samarreta', 'receptari', 'font', 'agres-carta']));
});

test('carpetes temàtiques i múltiples arrels: sense cartes repetides entre germans', () => {
  const arbre = creaArbreJerarquicUniversal([
    { id: 'natura', nom: '🌿 Natura i Patrimoni' },
    { id: 'llavors', pareId: 'natura' }, { id: 'herbari', pareId: 'natura' },
    { id: 'tic', nom: '💻 TIC' }, { id: 'ia', pareId: 'tic' }
  ], [
    { id: 'planta', nodes: ['natura', 'llavors', 'herbari', 'herbari', 'ia'] },
    { id: 'nota', nodes: ['ia'] }, { id: 'encara-sense-carpetes', nodes: [] }
  ]);
  assert.deepEqual(arbre.arrels, ['natura', 'tic']);
  assert.equal(arbre.compta('natura'), 1);
  assert.equal(arbre.compta('natura', 'directe'), 1);
  assert.equal(arbre.compta('tic'), 2);
  assert.deepEqual(arbre.filtra('natura'), ['planta']);
});

test('cap mutació del contracte d’entrada ni fuga dels Map interns', () => {
  const nodes = [{ id: 'a', nom: 'A' }, { id: 'b', pareId: 'a' }];
  const cartes = [{ id: 'c', nodes: ['b'] }];
  const abans = JSON.stringify({ nodes, cartes });
  const arbre = creaArbreJerarquicUniversal(nodes, cartes);
  assert.equal(JSON.stringify({ nodes, cartes }), abans);
  nodes[0].nom = 'Mutació';
  cartes[0].nodes.push('a');
  assert.equal(arbre.node('a').nom, 'A');
  assert.equal(arbre.node('a').directe, 0);
  assert.throws(() => { arbre.node('b').agregat = 200; }, TypeError);
  assert.throws(() => arbre.node('a').fills.push('intrus'), TypeError);
  assert.throws(() => arbre.filtra('a').push('intrus'), TypeError);
  assert.equal(arbre.compta('a'), 1);
});

test('Map protegeix __proto__, constructor i toString com a ids normals', () => {
  const arbre = creaArbreJerarquicUniversal([
    { id: '__proto__' }, { id: 'constructor', pareId: '__proto__' },
    { id: 'toString', pareId: 'constructor' }
  ], [{ id: '__proto__', nodes: ['toString'] }]);
  assert.equal(arbre.compta('__proto__'), 1);
  assert.equal(arbre.node('toString').pareId, 'constructor');
  assert.equal({}.contaminat, undefined);
});

test('NFC/NFD: resol igual i refusa duplicats ambigus de nodes i cartes', () => {
  const arbre = creaArbreJerarquicUniversal([{ id: 'café' }], [{ id: 'carta', nodes: ['cafe\u0301'] }]);
  assert.equal(arbre.compta('cafe\u0301'), 1);
  assert.throws(() => creaArbreJerarquicUniversal([{ id: 'café' }, { id: 'cafe\u0301' }]), /duplicat/);
  assert.throws(() => creaArbreJerarquicUniversal([{ id: 'muro' }, { id: 'muro-d-alcoi' }]), /duplicat/);
  assert.throws(() => creaArbreJerarquicUniversal([], [{ id: 'café', nodes: [] }, { id: 'cafe\u0301', nodes: [] }]), /duplicada/);
});

test('fail-closed davant cicles, pares i etiquetes absents i esquemes invàlids', () => {
  for (const nodes of [
    [{ id: 'a', pareId: 'a' }],
    [{ id: 'a', pareId: 'b' }, { id: 'b', pareId: 'a' }],
    [{ id: 'arrel' }, { id: 'a', pareId: 'b' }, { id: 'b', pareId: 'a' }]
  ]) assert.throws(() => creaArbreJerarquicUniversal(nodes), /Cicle/);
  assert.throws(() => creaArbreJerarquicUniversal([{ id: 'a', pareId: 'absent' }]), /Pare absent/);
  assert.throws(() => creaArbreJerarquicUniversal([{ id: 'a' }], [{ id: 'c', nodes: ['absent'] }]), /Etiqueta absent/);
  for (const entrada of [null, {}, [null], [{ id: '' }], [{ id: 7 }]]) {
    assert.throws(() => creaArbreJerarquicUniversal(entrada), TypeError);
  }
  assert.throws(() => creaArbreJerarquicUniversal([], [{ id: 'c' }]), /carta.nodes/);
});

test('buit, desconegut i modes invàlids tenen contracte explícit', () => {
  const arbre = creaArbreJerarquicUniversal();
  assert.deepEqual(arbre.nodes, []);
  assert.deepEqual(arbre.arrels, []);
  assert.equal(arbre.node('absent'), null);
  assert.equal(arbre.node(null), null);
  assert.equal(arbre.compta('absent'), 0);
  assert.deepEqual(arbre.filtra('absent'), []);
  assert.throws(() => arbre.compta('a', 'inventat'), /Mode/);
  assert.throws(() => arbre.filtra('a', 'inventat'), /Mode/);
});

test('àlies i gramàtica valenciana dels set exemples canònics', () => {
  for (const nom of ['muro', 'Muro', 'muro-d-alcoi', "Muro d'Alcoi", 'Muro d’Alcoi']) {
    assert.equal(resolAliasTerritorial(nom), 'muro-d-alcoi');
  }
  assert.equal(resolAliasTerritorial('__proto__'), 'proto');
  assert.equal(resolAliasTerritorial(null), null);
  for (const [nom, article, esperat] of [
    ['Muro', '', 'Gent de Muro'], ['Comtat', 'el', 'Gent del Comtat'],
    ['Torre', 'la', 'Gent de la Torre'], ['Agres', '', "Gent d'Agres"],
    ['Alacantí', "l'", "Gent de l'Alacantí"], ['Ports', 'els', 'Gent dels Ports'],
    ['Useres', 'les', 'Gent de les Useres'], ['El Comtat', 'el', 'Gent del Comtat'],
    ['L’Alcoià', '', "Gent de l'Alcoià"], ['Iecla', '', 'Gent de Iecla'],
    ['Huelva', '', 'Gent de Huelva'], ['Uixó', '', "Gent d'Uixó"]
  ]) assert.equal(titolGentDe(nom, article), esperat);
  assert.equal(titolGentDe(null), '');
  assert.throws(() => titolGentDe('Muro', 'inventat'), /Article/);
});

test('nomenclàtor no inventa territoris ni mescla comarques entre demarcacions', () => {
  assert.throws(() => creaArbreTerritorial([{ id: 'p', title: 'P', provincia: 'Desconeguda', comarca: 'C' }]), /canònic/);
  assert.throws(() => creaArbreTerritorial([
    { id: 'a', title: 'A', provincia: 'Alacant', comarca: 'C' },
    { id: 'b', title: 'B', provincia: 'València', comarca: 'C' }
  ]), /dues demarcacions/);
});

test('Alacant ciutat/demarcació i paratges homònims no col·lisionen', () => {
  const pobles = [
    { id: 'alacant', title: 'Alacant', provincia: 'Alacant', comarca: "L'Alacantí", paratges: [{ id: 'font', nom: 'Font' }] },
    { id: 'xixona', title: 'Xixona', provincia: 'Alacant', comarca: "L'Alacantí", paratges: [{ id: 'font', nom: 'Font' }] }
  ];
  const arbre = creaArbreTerritorial(pobles, [
    { id: 'c', nodes: ['poble:alacant', 'paratge:xixona:font'] }
  ]);
  assert.equal(arbre.compta('demarcacio:alacant'), 1);
  assert.equal(arbre.compta('poble:alacant'), 1);
  assert.equal(arbre.node('paratge:alacant:font').nivell, 5);
  assert.equal(arbre.node('paratge:xixona:font').nivell, 5);
  assert.throws(() => arbre.compta('alacant'), /ambigu/);
  assert.throws(() => arbre.node('font'), /ambigu/);
  assert.throws(() => creaArbreTerritorial(pobles, [{ id: 'c', nodes: ['alacant'] }]), /ambigu/);
});

test('àrbres profunds de 30.000 nodes sense recursió ni sets per avantpassat', () => {
  const n = 30_000;
  const nodes = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, pareId: i ? `n${i - 1}` : null }));
  const cartes = [{ id: 'c', nodes: Array.from({ length: n }, (_, i) => `n${i}`) }];
  const arbre = creaArbreJerarquicUniversal(nodes, cartes);
  assert.equal(arbre.nodes.length, n);
  assert.equal(arbre.node(`n${n - 1}`).nivell, n);
  assert.equal(arbre.compta('n0'), 1);
  assert.equal(arbre.compta(`n${n - 1}`), 1);
  assert.deepEqual(arbre.filtra('n0'), ['c']);
});

test('contrasta recomptes i filtres contra oracle exhaustiu en 40 arbres aleatoris', () => {
  let estat = 19;
  const aleatori = (max) => { estat = (Math.imul(estat, 1664525) + 1013904223) >>> 0; return estat % max; };
  for (let ronda = 0; ronda < 40; ronda++) {
    const n = 10 + aleatori(130);
    const nodes = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, pareId: i && aleatori(5) ? `n${aleatori(i)}` : null }));
    const cartes = Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, nodes: Array.from({ length: 1 + aleatori(8) }, () => `n${aleatori(n)}`) }));
    const arbre = creaArbreJerarquicUniversal(nodes, cartes);
    for (let i = 0; i < n; i++) {
      const esFill = (id) => {
        let j = Number(id.slice(1));
        while (j !== i && nodes[j].pareId !== null) j = Number(nodes[j].pareId.slice(1));
        return j === i;
      };
      const esperat = cartes.filter((c) => c.nodes.some(esFill)).map((c) => c.id);
      const directe = cartes.filter((c) => c.nodes.includes(`n${i}`)).map((c) => c.id);
      assert.equal(arbre.compta(`n${i}`), esperat.length, `ronda ${ronda} node ${i}`);
      assert.equal(arbre.compta(`n${i}`, 'directe'), directe.length);
      assert.deepEqual(new Set(arbre.filtra(`n${i}`)), new Set(esperat));
      assert.deepEqual(new Set(arbre.filtra(`n${i}`, 'directe')), new Set(directe));
    }
  }
});
