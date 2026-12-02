/**
 * Gauntlet v1.2.30 UTMR-06 · La taxonomia oficial del Node 0 (ordre del Mestre, 261201 · 22:31 CET:
 * «💻 TIC · Documentació · Node 0») és de la pàgina de Sistema /page/node-zero i de la publicació
 * oficial node-zero-mac-mini-m4 que signa l'entitat del projecte. Abans, la porta casava per subcadena
 * del títol: un veí que publicava «Muntem el nostre Node 0 amb un Mac mini M4» perdia les seues
 * etiquetes, rebia píndoles d'Etiqueta de Sistema i La Torre de les Maçanes, i eixia a /etiqueta/node-0.
 */
import { describe, expect, test } from 'vitest';
import { esPublicacioMacMiniNodeZero, projectaLabelsV27 } from './projeccioTaxonomiaV27.js';
import { elementsTerritorialsDe } from './taxonomiaGeografica.js';

const ETIQUETES_DEL_VEI = Object.freeze([
  Object.freeze({ text: 'Reunions', className: 'sdp-badge-tag' }),
  Object.freeze({ text: 'Projectes', className: 'sdp-badge-tag' })
]);

const delVei = (canvis = {}) => ({
  id: '5b0c7e1e-2f4a-4c1d-9a51-0d6c3e8f7a21',
  type: 'post',
  title: 'Muntem el nostre Node 0 amb un Mac mini M4',
  owner_user_id: '7a3d9c40-1b2e-4f6a-8c5d-2e1f0a9b8c7d',
  author_name: 'Una veïna',
  labels: ETIQUETES_DEL_VEI,
  ...canvis
});

const oficial = (canvis = {}) => ({
  id: 'node-zero-mac-mini-m4',
  type: 'post',
  title: 'Node 0 · Mac mini M4: el servidor de l’habitació',
  author_entity_id: 'socdepoble',
  labels: [],
  ...canvis
});

const textos = (labels) => labels.map((l) => (typeof l === 'string' ? l : l.text));
const territori = (item) => elementsTerritorialsDe(item, []).map((e) => e.text);

describe('UTMR-06 · una publicació d’un veí no hereta la taxonomia oficial del Node 0', () => {
  test('pel títol: conserva les seues etiquetes, sense píndoles de Sistema ni La Torre de les Maçanes', () => {
    const item = delVei();
    expect(esPublicacioMacMiniNodeZero(item)).toBe(false);
    const projectades = projectaLabelsV27(item.labels, { clauPagina: null, idioma: 'ca', item });
    expect(textos(projectades)).toEqual(['Reunions', 'Projectes']);
    expect(projectades.some((l) => l.href === '/etiqueta/node-0' || l.href === '/categoria/tic' || l.href === '/mur')).toBe(false);
    expect(territori(item)).not.toContain('La Torre de les Maçanes');
  });

  test.each([
    ['un slug que imita la pàgina', { slug: 'node-zero' }],
    ['un slug que imita la publicació', { slug: 'node-0-mac-mini-m4' }],
    ['l’id de la pàgina sense ser de Sistema', { id: 'node-zero' }],
    ['l’id de la publicació signat per una persona', { id: 'node-zero-mac-mini-m4' }],
    ['l’id de la publicació signat per una altra entitat', { id: 'node-zero-mac-mini-m4', author_entity_id: 'rentonar' }]
  ])('%s no obri la porta', (_nom, canvis) => {
    const item = delVei(canvis);
    expect(esPublicacioMacMiniNodeZero(item)).toBe(false);
    expect(textos(projectaLabelsV27(item.labels, { clauPagina: null, idioma: 'ca', item }))).toEqual(['Reunions', 'Projectes']);
  });
});

describe('UTMR-06 · la doctrina del kit es conserva per a les dues peces oficials', () => {
  const NODE_0 = [
    ['Mur', 'sdp-badge-system', '/mur'],
    ['💻 TIC', 'sdp-badge-category', '/categoria/tic'],
    ['Documentació', 'sdp-badge-tag-system', '/etiqueta/documentacio'],
    ['Node 0', 'sdp-badge-tag-system', '/etiqueta/node-0']
  ];
  const forma = (labels) => labels.map((l) => [l.text, l.className, l.href]);

  test.each([
    ['amb el slug de l’entitat', oficial()],
    ['amb l’id de servidor declarat de l’entitat', oficial({ author_entity_id: undefined, author_org_id: 'a240e870-4aef-4d92-b138-e8b4e2f2123a' })],
    ['amb un títol en una altra llengua', oficial({ title: 'Nodo 0 · Mac mini M4: el servidor de la habitación' })]
  ])('la publicació oficial %s: «Mur · 💻 TIC · Documentació · Node 0» i La Torre de les Maçanes', (_nom, item) => {
    expect(esPublicacioMacMiniNodeZero(item)).toBe(true);
    expect(forma(projectaLabelsV27(item.labels, { clauPagina: null, idioma: 'ca', item }))).toEqual(NODE_0);
    expect(territori(item)).toEqual(['La Torre de les Maçanes']);
  });

  test('la pàgina de Sistema /page/node-zero continua sent la peça oficial', () => {
    expect(esPublicacioMacMiniNodeZero({ id: 'node-zero', isSystem: true })).toBe(true);
    expect(territori({ id: 'node-zero', isSystem: true })).toEqual(['La Torre de les Maçanes']);
  });
});
