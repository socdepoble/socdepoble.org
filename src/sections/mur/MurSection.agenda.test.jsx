/**
 * T6 (ordre del Mestre, 260930) · El Calendari del Mur porta el seu mes damunt
 * de les targetes. S'obri al mes de l'acte més pròxim, diu quan el mes no té
 * actes i clicar un dia és el filtre ?date= de sempre. Les altres pestanyes
 * no pinten cap calendari.
 *
 * Ordre del Mestre, 261001 · La pestanya es deia «Agenda» i ara es diu
 * «Calendari».
 *
 * Onada 6 (prompt 261009_0230, punt 1: «El Mur i el Calendari gastaven
 * components diferents; s'han d'unificar absolutament sota l'estètica i
 * funcionalitat de Google Calendar») · La pestanya munta el MATEIX calendari
 * que /calendari (CalendariDelMur → CalendariDelPoble): «Hui ‹ ›» amb el títol
 * a la mateixa fila, les cinc vistes, l'estat a la URL (useEstatCalendari,
 * amb replace), l'enllaç de cada acte a la seua pàgina i, davall, les
 * targetes del dia triat o del període que es veu, amb la regla de
 * /calendari. Estes proves canvien amb ell: abans, la taula vella
 * (.sdp-calendari--gran, caption, píndoles) i un mes propi en un useState.
 * Les de T5 (les dades del Mur, a «Mostrar tot») no canvien.
 *
 * v1.2.28 · C4 · IDEA-412 (ordre del Mestre, 261128_0013: «una sola paraula i una sola pàgina mestra: Calendari
 * (/calendari)», sense mini-agendes escampades) · La pestanya del calendari del Mur se'n va: la píndola es diu
 * «Calendari» i porta a /calendari (amb el període i el dia de la URL), i les adreces d'abans
 * (/mur?filtre=esdeveniments, events o calendari) hi porten amb replace sense pintar el Mur. Les proves del
 * calendari dins del Mur (Onada 6, B10a, M2-06, calendari-1 i calendari-4) es retiren amb ell: el calendari és el
 * de /calendari (CalendariDelPoble) i les seues proves viuen a sections/calendari/.
 */
import React from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), setSearchParams: vi.fn(), params: new URLSearchParams(),
  t: (_, alternativa) => alternativa, core: {}, mur: {}
}));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [mocks.params, mocks.setSearchParams],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActions: () => ({ t: mocks.t }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => mocks.core }));
vi.mock('./MurContext', () => ({ useMur: () => mocks.mur }));
/* P1-64 · La pestanya «Mapa» munta el Mapa Fotogràfic en diferit (Leaflet):
   ací només compta que no hi ha calendari. El mapa té les seues proves
   (MapaFotografic.test.jsx i MurSection.mapa.test.jsx). */
vi.mock('./MapaFotografic.jsx', () => ({ default: () => null }));
import MurSection from './MurSection.jsx';

const acte = (id, date, title, time) => ({
  id, type: 'event', title, date, time, entradilla: `Entradilla de ${title}`, author_name: 'Sóc de Poble', author_location: 'La Torre de les Maçanes'
});
const ACTES = [
  acte('aplec-2023', '2023-01-29', '2n Aplec pel Territori', '10:00'),
  acte('fira', '2026-11-14', 'Fira de tardor'),
  acte('concert', '2027-03-01', 'Concert de primavera', '19:00')
];
/* T5 · Un acte sense dia real: només porta la data de publicació. */
const SENSE_DIA = { id: 'sense-dia', type: 'event', title: 'Ball sense dia', created_at: '2026-09-20T08:15:00+00:00' };
/* La vista Mes del calendari únic (VistaMes): al Mur ja no s'hi pinta mai. */
const calendari = () => document.querySelector('.sdp-cal-mes');
const titolsDeTargetes = () => [...document.querySelectorAll('.sdp-card-grid .sp-card-title')].map((t) => t.textContent);
/* Gauntlet (P2 · semàntica de navegació) · La píndola «Calendari» és un enllaç del PillToggle: on porta, el seu href. */
const calendariDelMur = () => within(screen.getByRole('group', { name: 'Filtres del mur' })).getByRole('link', { name: 'Calendari' });
/* La targeta d'un títol: la pastilla (hora i dia) i la insígnia (dia, mes, any). */
const targeta = (titol) => [...document.querySelectorAll('.sdp-card-grid .sp-card-title')]
  .find((t) => t.textContent === titol).closest('article');
const pastilla = (titol) => [...targeta(titol).querySelectorAll('.btn-date-time span')].map((s) => s.textContent);
const insignia = (titol) => {
  const badge = targeta(titol).querySelector('.sp-card-calendar-badge');
  return badge && ['dia', 'mes', 'any'].map((peca) => badge.querySelector(`.sp-card-calendar-badge__${peca}`)?.textContent ?? null);
};

let avis;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  avis.mockRestore();
});
beforeEach(() => {
  vi.clearAllMocks();
  // Sense PAGE_COPY, el Mur avisa en desenvolupament de cada pàgina de sistema: no és d'esta prova.
  avis = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 8, 30, 12, 0));
  mocks.params = new URLSearchParams();
  mocks.core = { status: 'ready', error: null, pageCopy: {} };
  mocks.mur = {
    status: 'ready', error: null, sortedEvents: ACTES, sortedMarketItems: [],
    sortedFeedPosts: [{ id: 'p', type: 'feed', title: 'Crònica', created_at: '2026-09-01T10:00:00.000Z' }]
  };
});

test('Mostrar tot, Mercat i Mapa no pinten cap calendari', () => {
  render(<MurSection />);
  expect(calendari()).toBeNull();
  expect(document.querySelector('.sdp-cal-navegacio')).toBeNull();
  expect(titolsDeTargetes()).toContain('Crònica');
  act(() => screen.getByRole('button', { name: 'Mercat' }).click());
  expect(calendari()).toBeNull();
  act(() => screen.getByRole('button', { name: 'Mapa' }).click());
  expect(calendari()).toBeNull();
});

test('IDEA-412 · la píndola «Calendari» del Mur porta a /calendari i no pinta cap calendari dins del Mur', () => {
  render(<MurSection />);
  expect(calendariDelMur().getAttribute('href')).toBe('/calendari');
  act(() => calendariDelMur().click());
  expect(calendari()).toBeNull();
  expect(mocks.setSearchParams).not.toHaveBeenCalled();
  expect(titolsDeTargetes()).toContain('Crònica');
});

test('IDEA-412 · la píndola porta a /calendari el període i el dia que ja duia la URL (cap altre paràmetre)', () => {
  mocks.params = new URLSearchParams('vista=setmana&setmana=2026-W46&date=2026-11-14&category=Festes');
  render(<MurSection />);
  expect(calendariDelMur().getAttribute('href')).toBe('/calendari?vista=setmana&setmana=2026-W46&date=2026-11-14');
});

test.each([
  ['filtre=esdeveniments', '/calendari'],
  ['filtre=events&vista=mes&mes=2026-01', '/calendari?vista=mes&mes=2026-01'],
  ['filtre=calendari&date=2026-11-14', '/calendari?date=2026-11-14']
])('IDEA-412 · /mur?%s porta a %s amb replace, sense pintar el Mur', (consulta, desti) => {
  mocks.params = new URLSearchParams(consulta);
  const { container } = render(<MurSection />);
  expect(mocks.navigate).toHaveBeenCalledWith(desti, { replace: true });
  expect(container.innerHTML).toBe('');
});

/* ── T5 (ordre del Mestre, 260930) · Les dades del Mur ───────────────────── */

test('T5 · Llei del Píxel: l’Aplec es pinta com sempre i la Fira, sense cap hora inventada', () => {
  render(<MurSection />);
  expect(pastilla('2n Aplec pel Territori')).toEqual(['10:00', '29/01/23']);
  expect(insignia('2n Aplec pel Territori')).toEqual(['29', 'GENER', '2023']);
  // Abans, «01:00» (la mitjanit UTC de new Date('2026-11-14') en hora d'hivern).
  expect(pastilla('Fira de tardor')).toEqual(['14/11/26']);
  expect(insignia('Fira de tardor')).toEqual(['14', 'NOVEMBRE', '2026']);
});

/* Onada 6 · Un sol calendari, una sola regla: la de /calendari
   (calendariGlobal.js), on un acte sense dia real va el dia de la seua
   pastilla, com el filtre ?date= del Mur (abans, el calendari del Mur no el
   pintava). */
test('T5 · un acte sense dia real no porta insígnia; el filtre el troba el dia de la seua pastilla', () => {
  mocks.mur.sortedEvents = [...ACTES, SENSE_DIA];
  render(<MurSection />);
  expect(insignia('Ball sense dia')).toBeNull();
  expect(pastilla('Ball sense dia')).toEqual(['10:15', '20/09/26']);
  cleanup();

  mocks.params = new URLSearchParams('date=2026-09-20');
  render(<MurSection />);
  expect(titolsDeTargetes()).toEqual(['Ball sense dia']);
});

test('T5 · el filtre ?date= troba un acte de diversos dies cada dia que el pinta el Calendari', () => {
  mocks.mur.sortedEvents = [...ACTES, { ...acte('festes', '2026-10-01', 'Festes'), fi: { data: '2026-10-04' } }];
  mocks.params = new URLSearchParams('date=2026-10-02');
  render(<MurSection />);
  expect(titolsDeTargetes()).toEqual(['Festes']);
});

test('T5 · amb un inici al payload, el filtre el troba el dia de l’inici (el que pinta el Calendari), no el de date', () => {
  mocks.mur.sortedEvents = [{ ...acte('aplec-tardor', '2026-10-01', 'Aplec de tardor'), inici: '2026-10-03T18:00' }];
  mocks.params = new URLSearchParams('date=2026-10-03');
  render(<MurSection />);
  expect(titolsDeTargetes()).toEqual(['Aplec de tardor']);
  cleanup();

  mocks.params = new URLSearchParams('date=2026-10-01');
  render(<MurSection />);
  expect(titolsDeTargetes()).toEqual([]);
});

test('T5 · clicar la pastilla d’un acte no el fa desaparéixer, encara que la seua repetició no genere el dia d’inici', () => {
  // L'1-10-2026 és dijous; el mercat es repetix els dissabtes.
  mocks.mur.sortedEvents = [...ACTES, { ...acte('mercat', '2026-10-01', 'Mercat'), recurrencia: ['RRULE:FREQ=WEEKLY;BYDAY=SA'] }];
  render(<MurSection />);
  expect(pastilla('Mercat')).toEqual(['01/10/26']);
  act(() => targeta('Mercat').querySelector('.btn-date-time').click());
  /* Ordre del Mestre, 261001 (tasca 4 i carril A) · la pastilla obri el
     Calendari en el seu mes, amb totes les targetes d'eixe mes (abans
     '/mur?date=…' i després '/calendari?date=…'); el filtre ?date= del Mur
     continua viu.
     P0-77 / IDEA-208 (R16-P; ordre del Mestre, 261109) · La d'un ACTE porta
     al seu dia, a la vista Mes del Calendari. */
  expect(mocks.navigate).toHaveBeenLastCalledWith('/calendari?vista=mes&date=2026-10-01');
  cleanup();

  for (const dia of ['2026-10-01', '2026-10-03']) {
    mocks.params = new URLSearchParams(`date=${dia}`);
    render(<MurSection />);
    expect(titolsDeTargetes()).toEqual(['Mercat']);
    cleanup();
  }
});

/* T51 i T5 · El Mur s'ordena pel MATEIX dia que pinta la pastilla: el de
   l'inici del model per a un acte (encara que el payload porte un altre
   `date`, o cap), sense que una edició posterior el pose al capdamunt. */
test('T5 · el Mur s’ordena pel dia que pinta la pastilla de cada acte', () => {
  mocks.mur.sortedEvents = [
    { ...acte('aplec-tardor', '2026-10-01', 'Aplec de tardor'), inici: '2026-10-03T18:00' },
    { ...acte('concert', undefined, 'Concert'), inici: '2026-10-05T19:00', created_at: '2026-09-01T10:00:00Z' },
    { ...acte('festa', '2026-09-10', 'Festa'), created_at: '2026-09-01T10:00:00Z', updated_at: '2026-10-06T10:00:00Z' }
  ];
  mocks.mur.sortedFeedPosts = [{ id: 'p', type: 'feed', title: 'Crònica', created_at: '2026-10-02T10:00:00.000Z' }];
  render(<MurSection />);
  expect(pastilla('Aplec de tardor')).toEqual(['18:00', '03/10/26']);
  expect(pastilla('Concert')).toEqual(['19:00', '05/10/26']);
  expect(pastilla('Festa')).toEqual(['10/09/26']);
  expect(titolsDeTargetes()).toEqual(['Concert', 'Aplec de tardor', 'Crònica', 'Festa']);
});

test('T5 · D5: una clau que no existix no troba cap acte (el 30 de febrer no desborda al 2 de març)', () => {
  mocks.mur.sortedEvents = [...ACTES, acte('marc', '2026-03-02', 'Mercat de març')];
  mocks.params = new URLSearchParams('date=2026-02-30');
  render(<MurSection />);
  expect(titolsDeTargetes()).toEqual([]);
});
