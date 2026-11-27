import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fixaBaseRecursos } from '../../config/assetResolver.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from '../../data/patrimoni/bancLlavors.js';
import { FitxaLlavorsUniversitaria } from './BancLlavorsWorkspaceSection.jsx';
import { carregaEstudiUniversitariLlavors, useEstudiUniversitariLlavors } from './useEstudiUniversitariLlavors.js';
import GaleriaBotanicaPedraSeca from './GaleriaBotanicaPedraSeca.jsx';
import BlocAcademicBotanic from './BlocAcademicBotanic.jsx';
import { CODIS_LLENGUA_BOTANICA, textosFitxaBotanica } from './i18nFitxaBotanica.js';

vi.mock('../../app/contexts/UIContext', async (original) => ({
  ...(await original()),
  useUIActions: () => ({ language: 'ca', t: (_key, fallback) => fallback }),
  useUIActionsOpcional: () => ({ language: 'ca', t: (_key, fallback) => fallback }),
  useUIStateOpcional: () => ({ language: 'ca' }),
}));
vi.mock('./useLaminesBotaniquesNode0.js', () => ({ useLaminesBotaniquesNode0: () => null }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

const dir = path.join(process.cwd(), 'public/data/llavorsUniversitari');
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const dades = Object.fromEntries(index.especies.map(({ codi }) => [codi, JSON.parse(fs.readFileSync(path.join(dir, `${codi}.json`), 'utf8'))]));
const entrades = FONTS_BANC_LLAVORS.flatMap((font) => entradesDelCataleg(font.id).map((entrada) => ({ entrada, font })));
const tr = (_key, fallback) => fallback;
const QUARANTENA = [
  '19037e5901c5c608bb5cda803d86ecf971a2b54254996379099b1c71b492d48e',
  '1cafcf83bfdb5289a524ee3309f23cde388cf7c8c0147571f77851f77bc53e9a',
  'b5727ea0f68f6bf84e5c0af1fa7e6b9432e2602226eb8dfe4c204655b63f8c53',
  'e2ea27cf57f27489ad32a211ee5f7328f5ec5765cdd60737797e3ad9e08c58c4',
  '4f88f96a4be20903757db6250d3563c81aad73ad89b80a671c277280258bcb98',
];
let sessio = 0;

function resposta(json) { return { ok: true, json: async () => json }; }
function fetchDelPaquet(url) {
  const nom = String(url).split('/').pop();
  if (nom === 'index.json') return Promise.resolve(resposta(index));
  const codi = nom.replace(/\.json$/, '');
  return Promise.resolve(dades[codi] ? resposta(dades[codi]) : { ok: false });
}

beforeEach(() => {
  sessio += 1;
  fixaBaseRecursos(`/paquet-int3-${sessio}`);
  vi.stubGlobal('fetch', vi.fn(fetchDelPaquet));
});
afterEach(() => { cleanup(); fixaBaseRecursos('/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('INT-3 · cobertura documental i fotografies publicables', () => {
  test('34/34 estudis i 128/128 varietats reals, sense duplicats ni fitxers òrfens', () => {
    expect(index.source_sha256).toBe('3881d180dc1c8d57f05f51a00fd398885ba1d9d0007a7e9f8bf047a08adcf5e1');
    expect(index.especies).toHaveLength(34);
    expect(Object.keys(index.entrades).sort()).toEqual(entrades.map(({ entrada }) => entrada.id).sort());
    expect(Object.keys(index.entrades)).toHaveLength(128);
    expect(fs.readdirSync(dir).filter((f) => /^L\d{3}\.json$/.test(f)).sort()).toEqual(index.especies.map(({ codi }) => `${codi}.json`).sort());
    const cobertes = index.especies.flatMap((e) => e.entrades_cobertes);
    expect(cobertes).toHaveLength(128);
    expect(new Set(cobertes).size).toBe(128);
    for (const descriptor of index.especies) {
      const d = dades[descriptor.codi];
      expect(d.codi).toBe(descriptor.codi);
      expect(d.estudi.id).toBe(descriptor.id);
      expect(Number(descriptor.codi.slice(1))).toBe(d.estudi.numero);
      expect(Object.keys(d.estudi)).toHaveLength(16);
      expect(d.estudi.bibliografia_universitaria.length).toBeGreaterThanOrEqual(2);
      expect(d.estudi.segell_auditoria_ia.estat_revisio).toContain('pendent');
      expect(Object.keys(d).sort()).toEqual(['codi', 'estudi', 'fotos', 'multimedia']);
      expect(JSON.stringify(d)).not.toMatch(/\/root\/|\/home\/|\/Users\/|thumb_local|font_verificacio|fotos_en_quarantena|_cache|node0\//i);
      expect(Object.keys(d.multimedia).every((key) => ['estat', 'model_visio', 'verificat_el', 'quarantena_omesa_count', 'gbif_verificat', 'fotos_aprovades_count', 'nota_presentacio'].includes(key))).toBe(true);
      for (const id of descriptor.entrades_cobertes) expect(index.entrades[id]).toBe(descriptor.codi);
    }
  });

  test('només miniatures Commons amb MIME/llicència/origen, mai els cinc hashes en quarantena', () => {
    let total = 0;
    for (const [codi, { fotos }] of Object.entries(dades)) {
      expect(fotos.length, codi).toBeGreaterThan(0);
      for (const foto of fotos) {
        total += 1;
        expect(QUARANTENA, codi).not.toContain(foto.thumb_sha256);
        expect(foto.aprovada, codi).toBe(true);
        expect(foto.aprovada_per, codi).toMatch(/^cribratge_/);
        expect(foto.revisio_humana_pendent, codi).toBe(true);
        expect(foto.mime, codi).toMatch(/^image\/(jpeg|png|webp|gif)$/);
        expect(foto.llicencia, codi).toMatch(/^CC/);
        expect(foto.llicencia_url, codi).toMatch(/^https:\/\/creativecommons\.org\//);
        expect(foto.autoria, codi).toBeTruthy();
        expect(foto.url_origen, codi).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(foto.url_thumb_640, codi).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/\d+px-[^/?]+$/);
        expect(foto.url_original, codi).toBeUndefined();
        expect(foto.thumb_local, codi).toBeUndefined();
      }
    }
    expect(total).toBe(index.especies.reduce((suma, e) => suma + e.fotos_visibles, 0));
    expect(dades.L006.fotos).toHaveLength(3);
    expect(dades.L032.fotos).toHaveLength(2);
    expect(dades.L006.fotos.find((f) => f.thumb_sha256 === 'c94d89f1ab3d35d5a9199a3f43a5137fd1f9155229a8fa37a1d3b65089afbb36').verificacio_visio.vista).toBe('plantula_llavor');
    expect(dades.L006.multimedia.estat).toContain('pendent');
    expect(dades.L006.multimedia.gbif_verificat).toMatchObject({ matchType: 'EXACT', status: 'ACCEPTED', usageKey: 2874599 });
    expect(dades.L032.multimedia.gbif_verificat).toMatchObject({ matchType: 'EXACT', status: 'ACCEPTED', usageKey: 2856037 });
  });

  test.each(CODIS_LLENGUA_BOTANICA.flatMap((llengua) => ['L010', 'L031'].map((codi) => [llengua, codi])))('%s/%s: candidates i revisió parcial no es presenten com a validació completa', (llengua, codi) => {
    const tx = textosFitxaBotanica(llengua);
    const { container } = render(<>
      <GaleriaBotanicaPedraSeca fotos={dades.L006.fotos} nom="Carabassa de fregall" llengua={llengua} />
      <BlocAcademicBotanic estudi={dades[codi].estudi} llengua={llengua} />
    </>);
    expect(screen.getByRole('region', { name: `${tx.galeriaCandidatesTitol}: Carabassa de fregall` })).toBeTruthy();
    expect(container.textContent).toContain(tx.galeriaCandidatesNota);
    expect(container.textContent).toContain(tx.vistaPlantulaLlavor);
    expect(container.textContent).toContain(tx.academicTitolPendent);
    expect(container.textContent).toContain(tx.bibliografiaTitolPendent);
    expect(container.textContent).toContain(tx.segellPendentFinal);
    expect(container.textContent).not.toContain(tx.segellMultiIa);
    expect(container.textContent).not.toContain(tx.academicTitol);
    expect(container.textContent).not.toContain(tx.vistes.altre);
  });
});

describe('INT-3 · càrrega diferida i selecció de varietat', () => {
  test('el contracte runtime accepta els 34 documents bons, inclosos els sis estudis v3', async () => {
    for (const especie of index.especies) {
      const resultat=await carregaEstudiUniversitariLlavors(especie.entrades_cobertes[0]);
      expect(resultat?.codi, especie.codi).toBe(especie.codi);
      expect(resultat?.estudi.id, especie.codi).toBe(especie.id);
    }
  });

  test('resol l’índex i la fitxa contra la base del paquet, deduplica i rebutja ids malformats', async () => {
    expect(fetch).not.toHaveBeenCalled();
    expect(await carregaEstudiUniversitariLlavors('../L010')).toBeNull();
    expect(await carregaEstudiUniversitariLlavors(null)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    const id = index.especies.find((e) => e.codi === 'L010').entrades_cobertes[0];
    const primera = carregaEstudiUniversitariLlavors(id);
    expect(carregaEstudiUniversitariLlavors(id)).toBe(primera);
    expect(await primera).toEqual(dades.L010);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([`/paquet-int3-${sessio}/data/llavorsUniversitari/index.json`, `/paquet-int3-${sessio}/data/llavorsUniversitari/L010.json`]);
    for (const [, options] of fetch.mock.calls) expect(options.credentials).toBe('omit');
    expect(await carregaEstudiUniversitariLlavors('varietat-inexistent')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('una resposta tardana A no substituïx ni s’anuncia en la selecció B', async () => {
    const idA=index.especies.find((e) => e.codi === 'L010').entrades_cobertes[0];
    const idB=index.especies.find((e) => e.codi === 'L017').entrades_cobertes[0];
    let resolA;
    const pendent = new Promise((resolve) => { resolA = resolve; });
    fetch.mockImplementation((url) => String(url).endsWith('/L010.json') ? pendent : fetchDelPaquet(url));
    function Seleccio({ id }) {
      const resultat = useEstudiUniversitariLlavors(id);
      return <output>{resultat?.codi || 'pendent'}</output>;
    }
    const { rerender } = render(<Seleccio id={idA} />);
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => String(url).endsWith('/L010.json'))).toBe(true));
    rerender(<Seleccio id={idB} />);
    expect(screen.getByRole('status').textContent).toBe('pendent');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('L017'));
    await act(async () => { resolA(resposta(dades.L010)); await pendent; });
    expect(screen.getByRole('status').textContent).toBe('L017');
  });

  test('un canvi d’amfitrió mentre arriba l’índex no mescla bases dels dos paquets', async () => {
    const id=index.especies.find((e) => e.codi === 'L010').entrades_cobertes[0];
    const baseA=`/paquet-int3-${sessio}`;
    let resolIndex;
    const pendent = new Promise((resolve) => { resolIndex = resolve; });
    fetch.mockImplementationOnce(() => pendent);
    const carregaA=carregaEstudiUniversitariLlavors(id);
    fixaBaseRecursos('/amfitrio-nou-int3');
    resolIndex(resposta(index));
    expect(await carregaA).toEqual(dades.L010);
    expect(fetch.mock.calls[1][0]).toBe(`${baseA}/data/llavorsUniversitari/L010.json`);
    expect(await carregaEstudiUniversitariLlavors(id)).toEqual(dades.L010);
    expect(fetch.mock.calls.slice(2).map(([url]) => url)).toEqual(['/amfitrio-nou-int3/data/llavorsUniversitari/index.json', '/amfitrio-nou-int3/data/llavorsUniversitari/L010.json']);
  });

  test('un error transitori no inventa estudi ni impedix un intent posterior', async () => {
    const id=index.especies.find((e) => e.codi === 'L031').entrades_cobertes[0];
    fetch.mockResolvedValueOnce({ ok: false });
    expect(await carregaEstudiUniversitariLlavors(id)).toBeNull();
    expect(await carregaEstudiUniversitariLlavors(id)).toEqual(dades.L031);
  });

  test('índex malformat, propietats heretades i fitxa d’una altra espècie no entren al consumidor', async () => {
    const id=index.especies.find((e) => e.codi === 'L010').entrades_cobertes[0];
    fetch.mockResolvedValueOnce(resposta({ ...index, schema_version: 'desconegut' }));
    expect(await carregaEstudiUniversitariLlavors(id)).toBeNull();
    fetch.mockImplementation((url) => String(url).endsWith('/L010.json') ? Promise.resolve(resposta(dades.L017)) : fetchDelPaquet(url));
    expect(await carregaEstudiUniversitariLlavors(id)).toBeNull();
    expect(await carregaEstudiUniversitariLlavors('constructor')).toBeNull();
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/L010.json'))).toHaveLength(1);
    fetch.mockImplementation(fetchDelPaquet);
    expect(await carregaEstudiUniversitariLlavors(id)).toEqual(dades.L010);
  });

  test.each([
    ['falten catorze camps i el nom científic és un objecte', (d) => ({ ...d, estudi: { id: d.estudi.id, taxonomia_verificada: { nom_cientific_acceptat: { malformat: true } } } })],
    ['nom científic amb forma d’objecte', (d) => { d.estudi.taxonomia_verificada.nom_cientific_acceptat = {}; return d; }],
    ['alerta de toxicitat absent', (d) => { delete d.estudi.seguretat_i_toxicitat.alerta_destacada_val; return d; }],
    ['risc de confusió opcional com a objecte', (d) => { d.estudi.seguretat_i_toxicitat.risc_confusio = {}; return d; }],
    ['descripció com a objecte', (d) => { d.estudi.descripcio_botanica_rigorosa.fulles = {}; return d; }],
    ['ús etnobotànic com a objecte', (d) => { d.estudi.etnobotanica_i_usos_contrastats.usos_tradicionals_documentats = [{}]; return d; }],
    ['cita bibliogràfica com a objecte', (d) => { d.estudi.bibliografia_universitaria[0].cita_apa = {}; return d; }],
    ['segell amb validació humana no acreditada', (d) => { d.estudi.segell_auditoria_ia.estat_revisio = 'revisat_huma'; return d; }],
    ['títol de foto com a objecte', (d) => { d.fotos[0].file_title = {}; return d; }],
  ])('rebutja %s malgrat conservar id/codi i permet reintentar amb el document bo', async (_nom, modifica) => {
    const id=index.especies.find((e) => e.codi === 'L010').entrades_cobertes[0];
    const malformat=modifica(JSON.parse(JSON.stringify(dades.L010)));
    fetch.mockImplementation((url) => String(url).endsWith('/L010.json') ? Promise.resolve(resposta(malformat)) : fetchDelPaquet(url));
    expect(await carregaEstudiUniversitariLlavors(id)).toBeNull();
    fetch.mockImplementation(fetchDelPaquet);
    expect(await carregaEstudiUniversitariLlavors(id)).toEqual(dades.L010);
  });

  test.each([['L010', /fitohemaglutinina|PERILL EN CRU/i], ['L017', /FAVISME|G6PD/i], ['L031', /ODAP|NEUROLATIRISME/i]])('%s: la fitxa real pinta estudi i alerta crítica, sense regió assertiva', async (codi, alerta) => {
    const id=index.especies.find((e) => e.codi === codi).entrades_cobertes[0];
    const { entrada, font }=entrades.find((e) => e.entrada.id === id);
    const { container } = render(<FitxaLlavorsUniversitaria entrada={entrada} font={font} totes={entradesDelCataleg(font.id)} tr={tr} autoFocus={false} onTanca={() => {}} onTriaEntrada={() => {}} llengua="ca" />);
    expect(container.querySelector('.sdp-botanica-academic')).toBeNull();
    await waitFor(() => expect(container.querySelector('.sdp-botanica-academic')).not.toBeNull());
    const avis=container.querySelector('.sdp-botanica-toxicitat');
    expect(avis).not.toBeNull();
    expect(avis.textContent).toMatch(alerta);
    expect(avis.getAttribute('data-nivell-toxicitat')).toBe(codi === 'L010' ? 'moderada_per_organ' : 'alta');
    expect(avis.getAttribute('role')).not.toBe('alert');
    expect(container.querySelectorAll('.sdp-galeria-botanica img').length).toBeGreaterThan(0);
  });
});
