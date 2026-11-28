/**
 * R21.5 + Gauntlet 261016 → v1.2.28 · C3 (IDEA-403, VER-9 §2.3 i §4.3.3) · El directori viu de /perfil
 * («Gent i Entitats»): reixeta `sdp-card-grid` amb `UniversalCard` directa i barra taronja completa (avatar, nom
 * enllaçat a la ruta canònica, poble real i píndola de data), ara amb les dades REALS del port neutral
 * (listPublicOrganizations + listPublicProfiles), mai el catàleg congelat de CoreContentContext.agents ni cap
 * preloadedItem. Sense la IAIA (IDEA-403: ordre del Mestre, 261128; abans la targeta de la IAIA portava la marca
 * d'IA dins del directori). El tipus real de l'entitat (kind), mai el «role: 'Empresa'» del catàleg.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  navigate: vi.fn(), language: 'ca', params: null,
  caps: new Set(['directoriEntitats', 'perfilsPublics']),
  orgs: vi.fn(), persones: vi.fn()
}));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => m.navigate,
  useSearchParams: () => React.useState(() => new URLSearchParams(m.params || '')),
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
/* P0-SEO-UNIVERSAL (13-11-2026) · El directori registra el seu head (useSEO); ací se simula. */
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: (_clau, reserva) => reserva, language: m.language }),
  useUIState: () => ({ language: m.language })
}));
vi.mock('../../data/backendPort.js', async (original) => ({
  ...(await original()),
  teCapacitat: (cap) => m.caps.has(cap),
  listPublicOrganizations: (...args) => m.orgs(...args),
  listPublicProfiles: (...args) => m.persones(...args)
}));
vi.mock('../../app/contexts/CoreContentContext', () => ({
  useCoreContent: () => { throw new Error('El directori no llig mai el catàleg congelat de CoreContentContext'); }
}));

import ProfileSection, { PAS_TARGETES_DIRECTORI } from './ProfileSection.jsx';
import { AGENTS } from '../../data/agentsSeed.js';
import { IAIA_ID, POBLE_FUNDACIONAL } from '../../data/identitatsSeed.js';
import { fixaBaseRecursos } from '../../config/assetResolver.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import { capturaConsultaPerfilsPublics, paginaPerfilsDeFiles } from '../../data/perfilsPublics.js';

const ORGS = Object.freeze([
  { id: '3073b933-69fc-4c3e-80dc-b0df9c6b8391', slug: 'olidelatorre', name: 'Oli de La Torre', kind: 'company', town_name: POBLE_FUNDACIONAL,
    logo_url: '/assets/uploads/brain/oli_de_la_torre_logo.webp', description: 'Almàssera', created_at: '2026-10-12T09:30:00Z', updated_at: '2026-10-12T09:30:00Z' },
  { id: 'rentonar', slug: 'rentonar', name: 'Rentonar', kind: 'group', town_name: POBLE_FUNDACIONAL, lema: 'Natura i Patrimoni',
    created_at: '2026-09-08T00:00:00Z', updated_at: '2026-09-08T00:00:00Z' },
  { id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', kind: 'company', town_name: POBLE_FUNDACIONAL,
    logo_url: '/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png', created_at: '2026-09-08T00:00:00Z', updated_at: '2026-11-20T18:45:00+01:00' },
  { id: '9b2f0c2e-0000-4aaa-8bbb-000000000001', slug: 'ajuntament-benilloba', name: 'Ajuntament de Benilloba', kind: 'city_hall',
    town_name: 'Benilloba', created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z' }
]);
/* Les files de la RPC (kit SQL CX-1), en l'ordre del servidor (username, id). El port les torna com a pàgina del
   contracte CX-2 ({ elements, complete, nextCursor }) amb el DTO neutral (pagina, amb les funcions de perfilsPublics.js). */
const PERSONES = Object.freeze([
  { id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4', full_name: 'Javi Llinares', username: 'javillinares', avatar_url: '/assets/fotos/javi-llinares-perfil-1200px.jpg',
    town_name: POBLE_FUNDACIONAL, lema: 'Coordine el Projecte Sóc de Poble.', bio: null, icon: null, created_at: '2026-09-08T00:00:00Z' },
  { id: '5d0f1c2e-1111-4a4a-8b8b-000000000002', full_name: 'Pepa Ferrer', username: 'pepaferrer', avatar_url: '/assets/pepa.webp',
    town_name: 'Benilloba', lema: 'Fornera de llenya', bio: null, icon: null, created_at: '2026-11-15T10:00:00Z' }
]);
const pagina = (files, opcions = {}) => paginaPerfilsDeFiles(files, capturaConsultaPerfilsPublics({ limit: 24, ...opcions }));

const targetes = (arrel) => [...arrel.querySelectorAll('.sdp-card-grid > article.sp-card')];
const targeta = (arrel, nom) => targetes(arrel).find((a) => a.querySelector('.sp-card-title')?.textContent === nom);
const titols = (arrel) => targetes(arrel).map((a) => a.querySelector('.sp-card-title').textContent);
const etiquetesDe = (fitxa) => [...fitxa.querySelectorAll('.sp-card-labels > li')].map((li) => li.textContent);
const munta = async (props = {}) => {
  const vista = render(<ProfileSection {...props} />);
  await waitFor(() => expect(vista.container.querySelector('.sdp-carregant')).toBeNull());
  return vista;
};

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  m.language = 'ca';
  m.params = null;
  m.caps = new Set(['directoriEntitats', 'perfilsPublics']);
  m.orgs.mockImplementation(async () => ORGS);
  m.persones.mockImplementation(async () => pagina(PERSONES));
});

test('v1.2.28 · carrega en paral·lel les entitats i les persones del port, amb la mateixa consulta i el sostre de cada capacitat', async () => {
  await munta();
  expect(m.orgs).toHaveBeenCalledTimes(1);
  expect(m.persones).toHaveBeenCalledTimes(1);
  expect(m.orgs.mock.calls[0][0]).toMatchObject({ consulta: '', limit: 500 });
  expect(m.persones.mock.calls[0][0]).toMatchObject({ cerca: null, limit: 24 });
  expect(m.persones.mock.calls[0][0]).not.toHaveProperty('consulta');
  expect(m.orgs.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
});

test('R21.5 · reixeta sdp-card-grid amb UniversalCard directa, encapçalament Gent i Entitats i barra taronja completa', async () => {
  const { container } = await munta();
  expect(screen.getByRole('heading', { level: 1, name: 'Gent i Entitats' })).toBeTruthy();
  expect(screen.getByText('Directori de persones, entitats i col·lectius d’este poble')).toBeTruthy();
  expect(container.textContent).not.toMatch(/\bagents\b/i);
  expect(container.querySelector('.feed-grid')).toBeNull();
  /* Primer les organitzacions (per nom, l'ordre del servidor) i després les persones (de més nova a més vella). */
  expect(titols(container)).toEqual(['Oli de La Torre', 'Rentonar', 'Sóc de Poble', 'Ajuntament de Benilloba', 'Javi Llinares', 'Pepa Ferrer']);
  const pepa = targeta(container, 'Pepa Ferrer');
  const boina = pepa.querySelector('header.sp-card-header .sp-card-author');
  expect(boina.querySelector('.sp-card-author-name').textContent).toBe('Pepa Ferrer');
  expect(boina.querySelector('.sp-card-author-location').textContent).toBe('Benilloba');
  expect(boina.querySelector('img.sp-card-avatar').getAttribute('src')).toBe('/assets/pepa.webp');
  expect(pepa.querySelector('header.sp-card-header .btn-date-time').textContent).toContain('15/11/26');
});

test('cada targeta porta a la ruta canònica ÚNICA de la fitxa, sense cap preloadedItem', async () => {
  const { container } = await munta();
  const hrefDe = (nom) => targeta(container, nom).querySelector('header.sp-card-header a.sp-card-author-link').getAttribute('href');
  expect(hrefDe('Sóc de Poble')).toBe('/socdepoble');
  expect(hrefDe('Rentonar')).toBe('/rentonar');
  expect(hrefDe('Oli de La Torre')).toBe('/empresa/olidelatorre');
  expect(hrefDe('Ajuntament de Benilloba')).toBe('/ajuntament/ajuntament-benilloba');
  expect(hrefDe('Javi Llinares')).toBe('/javillinares');
  expect(hrefDe('Pepa Ferrer')).toBe('/gent/5d0f1c2e-1111-4a4a-8b8b-000000000002');
  fireEvent.click(targeta(container, 'Sóc de Poble').querySelector('.sp-card-link-overlay'));
  expect(m.navigate).toHaveBeenLastCalledWith('/socdepoble');
  fireEvent.click(targeta(container, 'Pepa Ferrer').querySelector('.sp-card-link-overlay'));
  expect(m.navigate).toHaveBeenLastCalledWith('/gent/5d0f1c2e-1111-4a4a-8b8b-000000000002');
  for (const crida of m.navigate.mock.calls) expect(crida[1]?.state?.preloadedItem).toBeUndefined();
});

test('el tipus real de l’entitat (kind) és el subtítol; una persona no porta cap categoria ni drets (Dignitat Humana)', async () => {
  const { container } = await munta();
  const subtitol = (nom) => targeta(container, nom).querySelector('.sp-card-subtitle')?.textContent ?? null;
  expect(subtitol('Sóc de Poble')).toBe('Empresa');
  expect(subtitol('Rentonar')).toBe('Grup');
  expect(subtitol('Ajuntament de Benilloba')).toBe('Ajuntament');
  expect(subtitol('Pepa Ferrer')).toBeNull();
  const pepa = targeta(container, 'Pepa Ferrer');
  expect(etiquetesDe(pepa)).toEqual([]);
  expect(pepa.querySelector('.sp-card-copyright')).toBeNull();
  expect(container.textContent).not.toContain('ENTITAT');
});

test('IDEA-403 · la IAIA no ix mai al directori, encara que una font la porte', async () => {
  /* Una pàgina que porta la IAIA és invàlida per al contracte CX-2 (DIRECTORI_INVALID): ni ella ni cap altra persona
     d'eixa pàgina es pinta; les entitats es veuen i la part de persones diu que ara no es pot mostrar. */
  const iaia = { elements: [...pagina(PERSONES).elements, { tipus: 'persona', id: IAIA_ID, usuari: 'iaia-maria', nom: 'IAIA MarIA', avatar: '',
    poble: '', lema: '', bio: '', emoticona: '', creat: '2026-11-27T10:00:00Z', publicat: true, esIA: false }], complete: true, nextCursor: null };
  m.persones.mockImplementation(async () => iaia);
  const { container } = await munta({ agents: AGENTS });
  expect(titols(container)).not.toContain('IAIA MarIA');
  expect(titols(container)).toContain('Sóc de Poble');
  expect(screen.getByText('Ara mateix no es poden mostrar les persones del directori.')).toBeTruthy();
  expect(container.textContent).not.toMatch(/IAIA MarIA|Intel·ligència artificial|MASTER/);
});

test('sense la capacitat perfilsPublics, només les entitats i cap error ni cap crida de persones', async () => {
  m.caps = new Set(['directoriEntitats']);
  const { container } = await munta();
  expect(m.persones).not.toHaveBeenCalled();
  expect(titols(container)).toEqual(['Oli de La Torre', 'Rentonar', 'Sóc de Poble', 'Ajuntament de Benilloba']);
  expect(screen.queryByRole('alert')).toBeNull();
  /* Decisió D-C3-3 de l'integrador · El build sense VITE_SDP_DIRECTORI_PERSONES (adaptador Supabase sense
     perfilsPublics) no mostra cap avís de persones a cada visita. */
  expect(screen.queryByText('Ara mateix no es poden mostrar les persones del directori.')).toBeNull();
});

test('el filtre Persones, sense directori de persones, ho diu honestament; sense cap capacitat, el buit', async () => {
  m.caps = new Set(['directoriEntitats']);
  m.params = 'tipus=persona';
  await munta();
  expect(screen.getByRole('status').textContent).toBe('El directori de persones encara no està disponible en este servidor.');
  cleanup();
  m.caps = new Set();
  m.params = null;
  m.orgs.mockClear();
  await munta();
  expect(screen.getByRole('status').textContent).toBe('Encara no hi ha ningú al directori públic.');
  expect(m.orgs).toHaveBeenCalledTimes(0);
});

test('C4 Gauntlet · un filtre sense cap fitxa amb el directori ple diu «cap fitxa d’este tipus», no «ningú al directori»', async () => {
  m.caps = new Set(['directoriEntitats']);
  m.params = 'tipus=grup';
  m.orgs.mockImplementation(async () => ORGS.filter((fila) => fila.kind !== 'group'));
  const { container } = await munta();
  expect(screen.getByRole('status').textContent).toBe('Encara no hi ha cap fitxa d’este tipus al directori.');
  expect(titols(container)).toEqual([]);
});

test('una fallada de les organitzacions ensenya l’error amb «Torna-ho a provar» i el reintent torna a demanar', async () => {
  m.caps = new Set(['directoriEntitats']);
  m.orgs.mockImplementationOnce(async () => { throw Object.assign(new Error('500'), { status: 500 }); });
  const { container } = await munta();
  expect(container.textContent).toContain('No s’ha pogut carregar el directori');
  fireEvent.click(screen.getByRole('button', { name: /Torna-ho a provar/i }));
  await waitFor(() => expect(titols(container)).toContain('Sóc de Poble'));
  expect(m.orgs).toHaveBeenCalledTimes(2);
});

test('IDEA-395 · la barra taronja porta la data real de l’última alta o canvi del directori, mai una inventada', async () => {
  const { container } = await munta();
  const esperada = dataUltimaPublicacio([{ updated_at: '2026-11-20T18:45:00+01:00' }]);
  const pindola = container.querySelector('section.bar-orange .btn-date-time');
  expect(esperada.date).toBe('20/11/26');
  expect(pindola.textContent).toContain(esperada.date);
  cleanup();
  const senseDates = (fila) => Object.fromEntries(Object.entries(fila).filter(([clau]) => clau !== 'created_at' && clau !== 'updated_at'));
  m.orgs.mockImplementation(async () => ORGS.map(senseDates));
  m.persones.mockImplementation(async () => pagina(PERSONES.map((fila) => ({ ...fila, created_at: null }))));
  const buit = await munta();
  expect(dataUltimaPublicacio([])).toEqual({ time: '', date: '', dateTime: '' });
  expect(buit.container.querySelector('section.bar-orange')).not.toBeNull();
  expect(buit.container.querySelector('section.bar-orange .btn-date-time')).toBeNull();
});

test('la cerca filtra al client (plegant accents) i viatja al servidor quan la persona para d’escriure', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const { container } = await munta();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca al directori' }), { target: { value: 'almassera' } });
    expect(titols(container)).toEqual(['Oli de La Torre']);
    await act(async () => { vi.advanceTimersByTime(350); });
    await waitFor(() => expect(m.orgs).toHaveBeenLastCalledWith(expect.objectContaining({ consulta: 'almassera' }), expect.anything()));
    expect(m.persones).toHaveBeenLastCalledWith(expect.objectContaining({ cerca: 'almassera' }), expect.anything());
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca al directori' }), { target: { value: 'ningú-així' } });
    expect(screen.getByRole('status').textContent).toBe('Cap persona ni entitat del directori coincidix amb la cerca.');
  } finally {
    vi.useRealTimers();
  }
});

/* Gauntlet v1.2.28 · Cada canvi de la clau (la cerca amb rebot, «Torna-ho a provar») buidava l'estat i /perfil canviava
   la graella per «Carregant contingut…» fins que tornaven les dos lectures. Ara les dades bones del mateix abast es
   continuen veient mentre es torna a llegir. */
test('mentre la cerca nova viatja al servidor, la graella d’abans es continua veient: cap «Carregant»', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const { container } = await munta();
    m.orgs.mockImplementation(() => new Promise(() => {}));
    m.persones.mockImplementation(() => new Promise(() => {}));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca al directori' }), { target: { value: 'oli' } });
    await act(async () => { vi.advanceTimersByTime(350); });
    await waitFor(() => expect(m.orgs).toHaveBeenLastCalledWith(expect.objectContaining({ consulta: 'oli' }), expect.anything()));
    expect(titols(container)).toEqual(['Oli de La Torre']);
    expect(container.querySelector('.sdp-carregant')).toBeNull();
    expect(container.querySelector('section.bar-orange .btn-date-time')).not.toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test('«Torna-ho a provar» de les persones no se’n du les entitats mentre es torna a llegir', async () => {
  m.persones.mockImplementationOnce(async () => { throw Object.assign(new Error('RPC absent'), { status: 404 }); });
  const { container } = await munta();
  const avis = screen.getByText('Ara mateix no es poden mostrar les persones del directori.').closest('.sdp-alerta');
  m.orgs.mockImplementation(() => new Promise(() => {}));
  m.persones.mockImplementation(() => new Promise(() => {}));
  fireEvent.click(within(avis).getByRole('button', { name: 'Torna-ho a provar' }));
  await waitFor(() => expect(m.persones).toHaveBeenCalledTimes(2));
  expect(titols(container)).toEqual(['Oli de La Torre', 'Rentonar', 'Sóc de Poble', 'Ajuntament de Benilloba']);
  expect(container.querySelector('.sdp-carregant')).toBeNull();
});

test('una persona que el servidor troba pel nom d’usuari es pinta, encara que el nom no el continga', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const { container } = await munta();
    m.orgs.mockImplementation(async () => []);
    m.persones.mockImplementation(async () => pagina([PERSONES[0]], { cerca: 'javillinares' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca al directori' }), { target: { value: 'javillinares' } });
    await act(async () => { vi.advanceTimersByTime(350); });
    await waitFor(() => expect(m.persones).toHaveBeenLastCalledWith(expect.objectContaining({ cerca: 'javillinares' }), expect.anything()));
    await waitFor(() => expect(titols(container)).toEqual(['Javi Llinares']));
  } finally {
    vi.useRealTimers();
  }
});

/* Gauntlet v1.2.28 (nit) · El contracte CX-2 accepta una cerca de 120 caràcters com a molt (DIRECTORI_INVALID): una
   cerca enganxada més llarga pintava «ara mateix no es poden mostrar les persones» amb un reintent que fallava sempre. */
test('una cerca de més de 120 caràcters viaja retallada: cap avís fals de persones', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    m.persones.mockImplementation(async (opcions) => pagina(PERSONES, { cerca: opcions.cerca }));
    await munta();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca al directori' }), { target: { value: `${'a'.repeat(119)}😀${'a'.repeat(10)}` } });
    await act(async () => { vi.advanceTimersByTime(350); });
    await waitFor(() => expect(m.persones).toHaveBeenCalledTimes(2));
    const cerca = m.persones.mock.calls[1][0].cerca;
    expect(cerca.length).toBeLessThanOrEqual(120);
    expect(cerca).toBe('a'.repeat(119));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Cap persona ni entitat del directori coincidix amb la cerca.'));
    expect(screen.queryByText('Ara mateix no es poden mostrar les persones del directori.')).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test('«Mostra més» descobrix la tanda següent i demana la pàgina següent de persones amb el nextCursor opac del port', async () => {
  const lletres = 'abcdefghijklmnopqrstuvwxyz';
  const files = Array.from({ length: 49 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, full_name: `Veïna ${lletres[Math.floor(i / 26)]}${lletres[i % 26]}`,
    username: `veinat-${String(i + 1).padStart(3, '0')}`, avatar_url: null, town_name: 'Benilloba', lema: null, bio: null, icon: null,
    created_at: '2026-11-27T10:00:00Z'
  }));
  const primera = pagina(files.slice(0, 25));
  expect(primera.complete).toBe(false);
  const segona = pagina(files.slice(24, 25), { cursor: primera.nextCursor });
  m.persones.mockImplementationOnce(async () => primera).mockImplementationOnce(async () => segona);
  m.orgs.mockImplementation(async () => []);
  const { container } = await munta();
  expect(targetes(container)).toHaveLength(PAS_TARGETES_DIRECTORI);
  fireEvent.click(screen.getByRole('button', { name: 'Mostra més' }));
  await waitFor(() => expect(m.persones).toHaveBeenCalledTimes(2));
  expect(m.persones.mock.calls[1][0]).toMatchObject({ cursor: primera.nextCursor, limit: 24, cerca: null });
  await waitFor(() => expect(targetes(container)).toHaveLength(25));
  expect(screen.queryByRole('button', { name: 'Mostra més' })).toBeNull();
});

test('arbitratge CX-2 · un error del directori de persones no tomba /perfil: entitats visibles, avís sobri i reintent', async () => {
  m.persones.mockImplementationOnce(async () => { throw Object.assign(new Error('RPC absent'), { status: 404 }); });
  const errors = vi.spyOn(console, 'error');
  try {
    const { container } = await munta();
    expect(titols(container)).toEqual(['Oli de La Torre', 'Rentonar', 'Sóc de Poble', 'Ajuntament de Benilloba']);
    const avis = screen.getByText('Ara mateix no es poden mostrar les persones del directori.').closest('.sdp-alerta');
    expect(avis.classList.contains('sdp-alerta--avis')).toBe(true);
    expect(container.querySelector('.sdp-alerta--error')).toBeNull();
    fireEvent.click(within(avis).getByRole('button', { name: 'Torna-ho a provar' }));
    await waitFor(() => expect(titols(container)).toContain('Pepa Ferrer'));
    expect(screen.queryByText('Ara mateix no es poden mostrar les persones del directori.')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
  }
});

/* v1.2.28 · C4 · IDEA-404 (ordre del Mestre, 261127_2236) sobre les dades del port (C3) · Deroga R16-X1 i R21.5 (tres
   enllaços amb emojis i la fila Tots · Persones · Entitats i Grups): el <PillToggle> del Mur amb Pobles · Gent · Grups ·
   Empreses · Entitats, sense emojis. Les quatre de persones i organitzacions filtren /perfil (?tipus=); tornar a prémer la
   premuda torna a «tots»; Pobles porta a /pobles. Al directori no hi ha barra secundària (Xarxa de Pobles · Demografia és
   de Pobles) ni cap píndola d'IA. */
/* Gauntlet C4 (P2 · semàntica de navegació) · Pobles canvia de pàgina: és un enllaç (aria-pressed null); les altres
   quatre, commutadors del filtre. */
const pindolesDe = (grup) => [...grup.querySelectorAll('.sdp-pindola__opcio')].map((b) => [b.textContent, b.getAttribute('aria-pressed')]);
const TOTS_ELS_TITOLS = Object.freeze(['Oli de La Torre', 'Rentonar', 'Sóc de Poble', 'Ajuntament de Benilloba', 'Javi Llinares', 'Pepa Ferrer']);

test('IDEA-404 · el directori porta el PillToggle de Pobles, Gent, Grups, Empreses i Entitats (sense emojis ni IA) i filtra per classe', async () => {
  const { container } = await munta();
  const subnav = screen.getByRole('navigation', { name: 'Directori de pobles i gent' });
  const grup = within(subnav).getByRole('group');
  expect(grup.classList.contains('sdp-pindola')).toBe(true);
  expect(within(subnav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([['Pobles', '/pobles', null]]);
  expect(subnav.querySelector('[aria-hidden="true"]')).toBeNull();
  expect(pindolesDe(grup)).toEqual([['Pobles', null], ['Gent', 'false'], ['Grups', 'false'], ['Empreses', 'false'], ['Entitats', 'false']]);
  expect(within(grup).queryByRole('button', { name: /\bIA\b/i })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Territori i dades del poble' })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Filtra el directori per tipus' })).toBeNull();
  expect(titols(container)).toEqual(TOTS_ELS_TITOLS);
  const prem = (nom) => fireEvent.click(within(grup).getByRole('button', { name: nom }));

  prem('Gent');
  expect(within(grup).getByRole('button', { name: 'Gent' }).getAttribute('aria-pressed')).toBe('true');
  expect(titols(container)).toEqual(['Javi Llinares', 'Pepa Ferrer']);
  prem('Grups');
  expect(titols(container)).toEqual(['Rentonar']);
  /* Decisió 2 de l'integrador · Classes disjuntes: Sóc de Poble, l'entitat del projecte, és a Entitats (l'exemple del
     Mestre), amb els ajuntaments, encara que el padró diga company; Empreses no la repetix. */
  prem('Empreses');
  expect(titols(container)).toEqual(['Oli de La Torre']);
  prem('Entitats');
  expect(titols(container)).toEqual(['Sóc de Poble', 'Ajuntament de Benilloba']);
  /* Tornar a prémer la premuda torna a «tots». */
  prem('Entitats');
  expect(pindolesDe(grup).every(([nom, premut]) => premut === (nom === 'Pobles' ? null : 'false'))).toBe(true);
  expect(titols(container)).toEqual(TOTS_ELS_TITOLS);
  /* Pobles no filtra: és l'enllaç a /pobles. */
  expect(within(grup).queryByRole('button', { name: 'Pobles' })).toBeNull();
});

test('IDEA-404 · el ?tipus= de la URL (també els fins i els àlies) filtra el directori i prem la píndola del seu tipus, o cap', async () => {
  for (const [tipus, esperats, premuda] of [
    ['grup', ['Rentonar'], 'Grups'],
    ['empresa', ['Oli de La Torre'], 'Empreses'],
    ['entitat', ['Sóc de Poble', 'Ajuntament de Benilloba'], 'Entitats'],
    ['ajuntament', ['Ajuntament de Benilloba'], null],
    ['gent', ['Javi Llinares', 'Pepa Ferrer'], 'Gent'],
    ['invalid', TOTS_ELS_TITOLS, null]
  ]) {
    m.params = `tipus=${tipus}`;
    const vista = await munta();
    expect([tipus, titols(vista.container)]).toEqual([tipus, esperats]);
    const premudes = pindolesDe(within(screen.getByRole('navigation', { name: 'Directori de pobles i gent' })).getByRole('group')).filter(([, premut]) => premut === 'true');
    expect([tipus, premudes.map(([text]) => text)]).toEqual([tipus, premuda ? [premuda] : []]);
    cleanup();
  }
});

test('l’entitat porta «Anar al xat» secundari i la persona no; el Connectar porta a /connectar', async () => {
  const { container } = await munta();
  const forn = targeta(container, 'Oli de La Torre');
  const boto = within(forn).getByRole('link', { name: 'Anar al xat Oli de La Torre' });
  expect(boto.classList.contains('sdp-boto--secundari')).toBe(true);
  expect(boto.getAttribute('href')).toMatch(/^\/xat\?sobre=entitat:3073b933/);
  expect(within(targeta(container, 'Pepa Ferrer')).queryByRole('link', { name: /^Anar al xat/ })).toBeNull();
});

test('T5 · amb base de recursos, el logotip d’una entitat del paquet penja del paquet', async () => {
  const PAQUET = 'https://wp.example/wp-content/plugins/socdepoble-enxufe/dist';
  fixaBaseRecursos(PAQUET);
  try {
    m.persones.mockImplementation(async () => pagina([]));
    m.orgs.mockImplementation(async () => [ORGS[2]]);
    const { container } = await munta();
    const fitxa = targeta(container, 'Sóc de Poble');
    expect(fitxa.querySelector('img.sp-card-media').getAttribute('src')).toBe(`${PAQUET}${ORGS[2].logo_url}`);
    expect(container.querySelectorAll('img[src^="/assets/"]')).toHaveLength(0);
  } finally {
    fixaBaseRecursos('/');
  }
});

test('C6-05 + IDEA-404 · en castellà, les cinc píndoles, la cerca i el tipus d’entitat ixen en castellà; una llengua que no es servix, en valencià', async () => {
  m.language = 'es';
  const { container } = await munta();
  expect(screen.getByRole('navigation', { name: 'Directorio de pueblos y gente' })).toBeTruthy();
  expect(pindolesDe(within(screen.getByRole('navigation', { name: 'Directorio de pueblos y gente' })).getByRole('group')).map(([text]) => text))
    .toEqual(['Pueblos', 'Gente', 'Grupos', 'Empresas', 'Entidades']);
  expect(screen.getByRole('searchbox', { name: 'Buscar en el directorio' })).toBeTruthy();
  expect(targeta(container, 'Ajuntament de Benilloba').querySelector('.sp-card-subtitle').textContent).toBe('Ayuntamiento');
  cleanup();
  m.language = 'fr';
  await munta();
  expect(screen.getByRole('navigation', { name: 'Directori de pobles i gent' })).toBeTruthy();
  expect(pindolesDe(within(screen.getByRole('navigation', { name: 'Directori de pobles i gent' })).getByRole('group')).map(([text]) => text))
    .toEqual(['Pobles', 'Gent', 'Grups', 'Empreses', 'Entitats']);
  expect(screen.getByRole('searchbox', { name: 'Cerca al directori' })).toBeTruthy();
});
