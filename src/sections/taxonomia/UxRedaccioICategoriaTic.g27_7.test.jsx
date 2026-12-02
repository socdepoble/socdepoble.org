/**
 * UxRedaccioICategoriaTic.g27_7.test.jsx — Proves del mini-kit VER-7 (G27-7):
 * IDEA-391 (--sdp-fons-redaccio AAA en 4 temes i llenç continu),
 * IDEA-392 (💻 TIC en 5L + pàgina editorial /categoria/tic + àlies),
 * IDEA-393 (4 nivells visuals AAA + 2 Grans Categories + Dogfooding Identitat/Màquina + zero Patrimoni redundant),
 * IDEA-394 (capa geogràfica al Mur en text principal + línia divisòria + regla Xarxa de Pobles).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { projectaLabelsV27, ETIQUETA_USUARI_SISTEMA_V27, NOM_TIC_5L } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { etiquetesDePaginaPublica } from '../../data/taxonomia/classificacioPaginesPubliques.js';
import { paginaDElement } from '../detail/elementDeSeccio.js';
import { buildMurDetailSectionMeta } from '../detail/detailSectionMeta.jsx';
import { resolPaginaEditorialTaxonomia } from '../../data/taxonomia/taxonomiaPublicacio.js';
import { rutaDePindola } from '../../components/PedraSeca/organismes/rutaDePindola.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { preparaCapitolsWiki } from '../../data/wikiAlMur.js';
import { NOVES_TECNOLOGIES_CULTURA_RURAL_POST } from '../mur/articles/novesTecnologiesCulturaRuralContent.js';
import { COPIES_SEGURETAT_SOC_DE_POBLE_POST } from '../mur/articles/copiesSeguretatSocDePobleContent.js';
import { LA_VEU_DE_SOC_DE_POBLE_POST } from '../mur/articles/laVeuDeSocDePobleContent.js';

const llig = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');

describe('IDEA-391 · Token --sdp-fons-redaccio i llenç continu', () => {
  const tokens = llig('src/css/tokens.css');
  const modules = llig('src/css/modules.css');

  test('declara --sdp-fons-redaccio en els 4 temes (clar via pedra-100, fosc, Bancal clar i Bancal fosc)', () => {
    const patro = new RegExp(`--sdp-${'fons-redaccio'}\\s*:\\s*var\\(--sdp-(pedra-100|pedra-850|blanc-pur|pedra-900)\\);`, 'g');
    const trobats = [...tokens.matchAll(patro)].map((m) => m[1]);
    expect(trobats).toEqual(['pedra-100', 'pedra-850', 'blanc-pur', 'pedra-900']);
  });

  test('aplica --sdp-fons-redaccio exclusivament a .sdp-editor-full-canvas a sang davall .sdp-editor-eines', () => {
    expect(modules).toMatch(/\.sdp-editor-full-canvas\s*\{[^}]*background:\s*var\(--sdp-fons-redaccio\);/);
    expect(modules).toMatch(/\.sdp-editor-eines\s*\+\s*\.sdp-editor-full-canvas\s*\{[^}]*margin-block-start:\s*calc\(var\(--sdp-space-6\)\s*\*\s*-1\);/);
  });
});

describe('IDEA-392 + IDEA-393 · 4 capes visuals, 💻 TIC, Dogfooding Identitat/Màquina i zero Patrimoni redundant', () => {
  test('pàgina editorial /categoria/tic i àlies tecnologia-i-disseny / tecnologia-lliure / ICT / IKT', () => {
    for (const consulta of ['/categoria/tic', '/categoria/tecnologia-i-disseny', '/categoria/tecnologia-lliure', 'ICT', 'IKT']) {
      const pag = resolPaginaEditorialTaxonomia(consulta);
      expect(pag, consulta).not.toBeNull();
      expect(pag.slug).toBe('tic');
      expect(pag.h1).toBe('💻 TIC');
      expect(pag.entradeta).toContain('Tecnologia, Disseny, Codi Obert i Intel·ligència Artificial');
    }
    expect(rutaDePindola({ text: '💻 Tecnologia i Disseny', className: 'sdp-badge-category' })).toBe('/categoria/tic');
    expect(rutaDePindola({ text: '💻 TIC', className: 'sdp-badge-category' })).toBe('/categoria/tic');
  });

  test('pàgines de Sistema projecten les 4 capes amb Identitat o Màquina en 5 llengües', () => {
    const base = [
      { text: 'Sistema', className: 'sdp-badge-system' },
      { text: 'Mur', className: 'sdp-badge-system' },
      { text: '💻 Tecnologia i Disseny', className: 'sdp-badge-category' },
      { text: 'Documentació', className: 'sdp-badge-tag' }
    ];
    for (const [clau, esperada] of [['reconeixements', 'Identitat'], ['cada-cosa-al-seu-lloc', 'Màquina'], ['projecte', 'Identitat'], ['disseny', 'Màquina']]) {
      expect(ETIQUETA_USUARI_SISTEMA_V27[clau]).toBe(esperada);
      const proj = projectaLabelsV27(base, { clauPagina: clau, idioma: 'ca' });
      expect(proj.map((l) => [l.text, l.className])).toEqual([
        ['Sistema', 'sdp-badge-system'],
        ['Mur', 'sdp-badge-system'],
        ['💻 TIC', 'sdp-badge-category'],
        ['Documentació', 'sdp-badge-tag-system'],
        [esperada, 'sdp-badge-tag']
      ]);
    }
    expect(projectaLabelsV27(base, { clauPagina: 'projecte', idioma: 'en' }).map((l) => l.text)).toEqual([
      'Sistema', 'Mur', NOM_TIC_5L.en, 'Documentation', 'Identity'
    ]);
  });

  test('les 5 biblioteques multipoble porten 🌿 Natura i Patrimoni, etiqueta de sistema blava clara i ZERO groguet d\'usuari', () => {
    const baseBib = [
      { text: 'Mur', className: 'sdp-badge-system' },
      { text: 'Catàlegs', className: 'sdp-badge-system' }
    ];
    const receptes = projectaLabelsV27(baseBib, { clauPagina: 'receptes', idioma: 'ca' });
    expect(receptes.map((l) => [l.text, l.className])).toEqual([
      ['Mur', 'sdp-badge-system'],
      ['Catàlegs', 'sdp-badge-system'],
      ['🌿 Natura i Patrimoni', 'sdp-badge-category'],
      ['Gastronomia', 'sdp-badge-tag-system'],
      ['Receptes', 'sdp-badge-tag-system']
    ]);
    for (const [clau, etiqEsperades] of [
      ['herbari', ['Botànica', 'Herbari']],
      ['banc-de-llavors', ['Botànica', 'Llavors']],
      ['arbres-monumentals', ['Botànica', 'Arbres']],
      ['rutes-de-poble', ['Rutes']],
    ]) {
      const proj = projectaLabelsV27(baseBib, { clauPagina: clau, idioma: 'ca' });
      expect(proj.some((l) => l.className === 'sdp-badge-tag'), `${clau} no porta etiqueta d'usuari`).toBe(false);
      expect(proj.filter((l) => l.className === 'sdp-badge-tag-system').map((l) => l.text)).toEqual(etiqEsperades);
    }
    // Gauntlet v1.2.30 UTMR-06 · La publicació oficial per la seua identitat (id i entitat que signa), no pel títol.
    const postMacMini = {
      id: 'node-zero-mac-mini-m4',
      author_entity_id: 'socdepoble',
      title: "Node 0 · Mac mini M4: el servidor de l'habitació",
      isSystem: false,
      labels: [{ text: 'Maquinari', className: 'sdp-badge-category' }],
    };
    const esperatMacMini = [
      ['Mur', 'sdp-badge-system'],
      ['💻 TIC', 'sdp-badge-category'],
      ['Documentació', 'sdp-badge-tag-system'],
      ['Node 0', 'sdp-badge-tag-system'],
    ];
    expect(projectaLabelsV27(postMacMini.labels, { item: postMacMini, idioma: 'ca' }).map((l) => [l.text, l.className])).toEqual(esperatMacMini);
    expect(projectaLabelsV27([], { item: postMacMini, idioma: 'ca' }).map((l) => [l.text, l.className])).toEqual(esperatMacMini);
    const murSection = buildMurDetailSectionMeta({ t: (_k, f) => f });
    const detallMacMini = paginaDElement(murSection, postMacMini, { idioma: 'ca', t: (_k, f) => f });
    expect(detallMacMini.labels.map((l) => [l.text, l.className])).toEqual(esperatMacMini);
    expect(projectaLabelsV27(etiquetesDePaginaPublica('node-zero', [], 'ca'), { clauPagina: 'node-zero', idioma: 'ca' }).map((l) => [l.text, l.className])).toEqual([
      ['Sistema', 'sdp-badge-system'],
      ['💻 TIC', 'sdp-badge-category'],
      ['Documentació', 'sdp-badge-tag-system'],
      ['Node 0', 'sdp-badge-tag-system'],
    ]);
    for (const clauSidebar of ['projecte', 'constitucio', 'anima', 'roadmap']) {
      const basePagina = etiquetesDePaginaPublica(clauSidebar, [], 'ca');
      const cardProj = projectaLabelsV27(basePagina, { clauPagina: clauSidebar, idioma: 'ca' });
      const pagProj = projectaLabelsV27(basePagina, { clauPagina: clauSidebar, idioma: 'ca' });
      expect(cardProj, `paritat Card↔Pàgina ${clauSidebar}`).toEqual(pagProj);
    }
    expect(projectaLabelsV27([{ text: 'Maquinari', className: 'sdp-badge-category' }], { idioma: 'ca' }).map((l) => [l.text, l.href])).toEqual([
      ['💻 TIC', '/categoria/tic'],
    ]);
  });

  test('sistema_nervios, Còpies de seguretat, La veu i Pou de Neu 3D complixen IDEA-392/393 (zero Patrimoni redundant)', () => {
    const nervios = preparaCapitolsWiki([{ id: 'sistema_nervios_skills_i_repositoris', content: '# Sistema', attributes: { visibility: 'public' } }], () => ({ titol: 'Sistema' }))[0];
    expect(nervios.labels.map((l) => [l.text, l.className])).toEqual([
      ['Sistema', 'sdp-badge-system'],
      ['Mur', 'sdp-badge-system'],
      ['💻 TIC', 'sdp-badge-category'],
      ['Documentació', 'sdp-badge-tag-system'],
      ['Màquina', 'sdp-badge-tag']
    ]);
    expect(COPIES_SEGURETAT_SOC_DE_POBLE_POST.labels.map((l) => l.text)).toEqual(['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Màquina']);
    expect(LA_VEU_DE_SOC_DE_POBLE_POST.labels.map((l) => l.text)).toEqual(['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Identitat']);
    expect(NOVES_TECNOLOGIES_CULTURA_RURAL_POST.tags).toEqual(['Pedra Seca']);
    expect(NOVES_TECNOLOGIES_CULTURA_RURAL_POST.paratges).toEqual(['Pou de neu']);
    expect(NOVES_TECNOLOGIES_CULTURA_RURAL_POST.labels.map((l) => l.text)).not.toContain('Patrimoni');
  });
});

describe('IDEA-394 · Capa geogràfica al Mur en tinta principal + regla Xarxa de Pobles', () => {
  const css = llig('src/css/diferit-territori-v26.css');

  test('estilitza .sp-card-territori en tinta principal (--sdp-text-titol) amb línies divisòries', () => {
    expect(css).toContain('color: var(--sdp-text-titol);');
    expect(css).toContain('border-top: 1px solid var(--sdp-vora);');
    expect(css).toContain('border-bottom: 1px solid var(--sdp-vora);');
  });

  test('aplica les 6 geoetiquetes netes del Mestre (sense L’Alacantí als catàlegs/Pou de Neu/Node 0)', () => {
    expect(elementsTerritorialsDe({ id: 'projecte', isSystem: true }).map((e) => e.text)).toEqual(['Xarxa de Pobles']);
    expect(elementsTerritorialsDe({ id: 'receptes', isSystem: true }).map((e) => e.text)).toEqual(['Xarxa de Pobles', 'El Comtat']);
    expect(elementsTerritorialsDe({ id: 'arbres-monumentals', isSystem: true }).map((e) => e.text)).toEqual(['Xarxa de Pobles', 'La Torre de les Maçanes']);
    for (const id of ['herbari', 'banc-de-llavors', 'rutes-de-poble']) {
      expect(elementsTerritorialsDe({ id, isSystem: true }).map((e) => e.text), id).toEqual(['Xarxa de Pobles']);
    }
    expect(elementsTerritorialsDe(NOVES_TECNOLOGIES_CULTURA_RURAL_POST).map((e) => e.text)).toEqual(['La Torre de les Maçanes', 'Pou de neu']);
    expect(elementsTerritorialsDe({ id: 'node-zero', isSystem: true }).map((e) => e.text)).toEqual(['La Torre de les Maçanes']);
    expect(elementsTerritorialsDe({ id: 'node-zero-mac-mini-m4', author_entity_id: 'socdepoble', title: "Node 0 · Mac mini M4: el servidor de l'habitació" }).map((e) => e.text)).toEqual(['La Torre de les Maçanes']);
  });
});

// IDEA-398 · El publicador de la card no és una Categoria de Sistema.
test('Què dinem? conserva Mur/Catàlegs/PDF, Natura i precaució contra Sistema heretat', () => {
  const originals = ['Sistema', 'Mur', 'Catàlegs', 'PDF'].map((text) => ({ text, className: 'sdp-badge-system' }));
  const resultat = projectaLabelsV27(originals, { clauPagina: 'que-dinem', idioma: 'ca' });
  expect(resultat.map((l) => [l.text, l.className])).toEqual([
    ['Mur', 'sdp-badge-system'], ['Catàlegs', 'sdp-badge-system'], ['PDF', 'sdp-badge-system'],
    ['🌿 Natura i Patrimoni', 'sdp-badge-category'], ['Gastronomia', 'sdp-badge-tag-system'], ['Receptes', 'sdp-badge-tag-system']
  ]);
  expect(originals[0].text).toBe('Sistema');
});
