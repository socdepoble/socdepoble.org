/**
 * v1.2.28 · C4 · IDEA-404 (ordre del Mestre, 261127_2236) · La barra de Pobles: el PillToggle del Mur amb Pobles ·
 * Gent · Grups · Empreses · Entitats i, a Pobles i Demografia, la barra secundària Xarxa de Pobles · Demografia. La
 * Xarxa desplega un cercador (sense majúscules ni accents) i el territori per demarcacions i comarques, que ha
 * d'aguantar els ~80 pobles que arribaran amb l'arxiu històric.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
import SubnavigacioPoblesIGent from './SubnavigacioPoblesIGent.jsx';
import { classeDelDirectori, tipusDelDirectoriDe } from './subnavigacioPoblesIGentModel.js';
import { AGENTS_MAP } from '../../data/agentsSeed.js';

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const PROVINCIES = [['Alacant', 'alacant'], ['València', 'valencia'], ['Castelló', 'castello']];
/* 81 pobles en 9 comarques (tres per demarcació): l’escala que anuncia el Mestre. */
const POBLES_80 = Array.from({ length: 81 }, (_, i) => {
  const [provincia] = PROVINCIES[i % 3];
  const comarca = `Comarca ${String.fromCharCode(65 + (i % 9))}`;
  return { id: `poble-${i}`, title: i === 40 ? 'la Vall d’Alcalà' : `Poble ${String(i).padStart(2, '0')}`, provincia, comarca };
});
const segona = () => screen.getByRole('group', { name: 'Territori i dades del poble' });
const premudes = (grup) => within(grup).queryAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
/* Gauntlet (P2 · semàntica de navegació) · Les píndoles que canvien de pàgina són enllaços amb aria-current. */
const actuals = (grup) => within(grup).queryAllByRole('link').filter((a) => a.hasAttribute('aria-current')).map((a) => [a.textContent, a.getAttribute('aria-current')]);
const principal = () => within(screen.getByRole('navigation', { name: 'Directori de pobles i gent' })).getByRole('group');

test('a /poblacio, Pobles és la secció i Demografia la pàgina actual (enllaços); la Xarxa s’hi desplega igual, sense eixir de la pàgina', () => {
  const { container } = render(<SubnavigacioPoblesIGent actiu="poblacio" pobles={POBLES_80} />);
  expect(actuals(principal())).toEqual([['Pobles', 'true']]);
  expect(within(principal()).getByRole('link', { name: 'Pobles' }).getAttribute('href')).toBe('/pobles');
  expect(actuals(segona())).toEqual([['Demografia', 'page']]);
  expect(within(segona()).getByRole('link', { name: 'Demografia' }).getAttribute('href')).toBe('/poblacio');
  fireEvent.click(within(segona()).getByRole('button', { name: 'Xarxa de Pobles' }));
  expect(container.querySelector('nav.sdp-xarxa-pobles')).not.toBeNull();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

/* v1.2.28 · C4 · Gauntlet (P2 ×2 · aria-pressed="false" amb el panell obert a /poblacio; desplegable sense
   aria-expanded) · «Xarxa de Pobles» és un desplegable: aria-expanded diu si el panell és obert i aria-controls on
   és, a /poblacio i a /pobles; Demografia, la pàgina on s'és, continua sent la premuda de /poblacio. */
test('Xarxa de Pobles anuncia l’estat del panell amb aria-expanded i aria-controls, també a /poblacio', () => {
  for (const actiu of ['poblacio', 'pobles']) {
    const { container, unmount } = render(<SubnavigacioPoblesIGent actiu={actiu} pobles={POBLES_80} />);
    const xarxa = () => within(segona()).getByRole('button', { name: 'Xarxa de Pobles' });
    expect(xarxa().getAttribute('aria-expanded')).toBe('false');
    expect(xarxa().hasAttribute('aria-pressed')).toBe(false);
    fireEvent.click(xarxa());
    const panell = container.querySelector('nav.sdp-xarxa-pobles');
    expect(xarxa().getAttribute('aria-expanded')).toBe('true');
    expect(panell.id).not.toBe('');
    expect(xarxa().getAttribute('aria-controls')).toBe(panell.id);
    expect(premudes(segona())).toEqual([]);
    expect(actuals(segona())).toEqual(actiu === 'poblacio' ? [['Demografia', 'page']] : []);
    fireEvent.click(xarxa());
    expect(container.querySelector('nav.sdp-xarxa-pobles')).toBeNull();
    expect(xarxa().getAttribute('aria-expanded')).toBe('false');
    unmount();
  }
});

/* v1.2.28 · C4 · Gauntlet (nit) · El nom del landmark no es repetix al grup de dins: el lector no anuncia dues
   vegades seguides «Directori de pobles i gent» abans de la primera píndola. */
test('el grup de píndoles de dins del nav no repetix el nom accessible del nav', () => {
  for (const [actiu, idioma] of [['pobles', 'ca'], ['perfil', 'es']]) {
    const { unmount } = render(<SubnavigacioPoblesIGent actiu={actiu} idioma={idioma} pobles={[]} onCanviaFiltre={actiu === 'perfil' ? vi.fn() : null} />);
    const nav = screen.getByRole('navigation');
    const grup = within(nav).getByRole('group');
    expect(nav.getAttribute('aria-label')).toBeTruthy();
    expect(grup.getAttribute('aria-label')).not.toBe(nav.getAttribute('aria-label'));
    expect(grup.hasAttribute('aria-labelledby')).toBe(false);
    unmount();
  }
});

test('~80 pobles: tres demarcacions plegades, cada poble a la seua comarca, i el cercador els troba sense accents', () => {
  const { container } = render(<SubnavigacioPoblesIGent actiu="pobles" pobles={POBLES_80} />);
  fireEvent.click(within(segona()).getByRole('button', { name: 'Xarxa de Pobles' }));
  const xarxa = container.querySelector('nav.sdp-xarxa-pobles');
  const demarcacions = [...xarxa.querySelectorAll('ul.sdp-arbre details')];
  expect(demarcacions).toHaveLength(3);
  expect(demarcacions.every((d) => d.open === false)).toBe(true);
  expect(xarxa.querySelectorAll('a[href^="/pobles/poble-"]')).toHaveLength(81);
  expect(xarxa.querySelectorAll('a[href*="comarca="]')).toHaveLength(9);
  const cerca = within(xarxa).getByRole('searchbox', { name: 'Cerca un poble' });
  fireEvent.change(cerca, { target: { value: 'ALCALA' } });
  expect(within(xarxa).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['la Vall d’Alcalà', '/pobles/poble-40']]);
  fireEvent.change(cerca, { target: { value: 'comarca b' } });
  expect(within(xarxa).getAllByRole('link')).toHaveLength(9);
  fireEvent.change(cerca, { target: { value: '' } });
  expect(xarxa.querySelectorAll('ul.sdp-arbre details')).toHaveLength(3);
});

/* v1.2.28 · C4 · Gauntlet (nit · WCAG 4.1.3) · El cercador de la Xarxa anuncia el recompte en una regió viva que hi
   és des que s'obri el panell (no naix plena), també quan hi ha resultats; el text visible de zero resultats ja no
   és una segona regió viva. */
test('el cercador de la Xarxa anuncia quants pobles troba en una regió viva persistent', () => {
  const { container } = render(<SubnavigacioPoblesIGent actiu="pobles" pobles={POBLES_80} />);
  fireEvent.click(within(segona()).getByRole('button', { name: 'Xarxa de Pobles' }));
  const xarxa = container.querySelector('nav.sdp-xarxa-pobles');
  const viva = within(xarxa).getByRole('status');
  expect(viva.textContent).toBe('');
  expect(viva.classList.contains('sdp-nomes-lector')).toBe(true);
  const cerca = within(xarxa).getByRole('searchbox', { name: 'Cerca un poble' });
  fireEvent.change(cerca, { target: { value: 'ALCALA' } });
  expect(within(xarxa).getByRole('status')).toBe(viva);
  expect(viva.textContent).toBe('1 poble trobat.');
  fireEvent.change(cerca, { target: { value: 'comarca b' } });
  expect(viva.textContent).toBe('9 pobles trobats.');
  fireEvent.change(cerca, { target: { value: 'cap poble amb este nom' } });
  expect(within(xarxa).getAllByRole('status')).toEqual([viva]);
  expect(viva.textContent).toBe('Cap poble trobat.');
  fireEvent.change(cerca, { target: { value: '' } });
  expect(viva.textContent).toBe('');
});

test('fora del directori, Gent, Grups, Empreses i Entitats són enllaços a /perfil amb el seu tipus', () => {
  render(<SubnavigacioPoblesIGent actiu="pobles" pobles={[]} />);
  expect(within(principal()).queryAllByRole('button')).toEqual([]);
  for (const [nom, tipus] of [['Gent', 'persona'], ['Grups', 'grup'], ['Empreses', 'empresa'], ['Entitats', 'entitat']]) {
    expect(within(principal()).getByRole('link', { name: nom }).getAttribute('href')).toBe(`/perfil?tipus=${tipus}`);
  }
  expect(actuals(principal())).toEqual([['Pobles', 'page']]);
});

test('al directori (/perfil, amb onCanviaFiltre), les quatre de persones i organitzacions filtren; Pobles és un enllaç', () => {
  const onCanviaFiltre = vi.fn();
  render(<SubnavigacioPoblesIGent actiu="perfil" filtreActiu="grup" onCanviaFiltre={onCanviaFiltre} />);
  expect(within(principal()).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Gent', 'false'], ['Grups', 'true'], ['Empreses', 'false'], ['Entitats', 'false']]);
  const pobles = within(principal()).getByRole('link', { name: 'Pobles' });
  expect([pobles.getAttribute('href'), pobles.hasAttribute('aria-current')]).toEqual(['/pobles', false]);
  fireEvent.click(within(principal()).getByRole('button', { name: 'Gent' }));
  expect(onCanviaFiltre).toHaveBeenLastCalledWith('persona');
  fireEvent.click(within(principal()).getByRole('button', { name: 'Grups' }));
  expect(onCanviaFiltre).toHaveBeenLastCalledWith('');
  expect(screen.queryByRole('group', { name: 'Territori i dades del poble' })).toBeNull();
});

test('la classe del directori ix de les dades que ja hi ha (kind, tipus o type), amb Sóc de Poble a Entitats', () => {
  expect([
    { type: 'PERSON' }, { tipus: 'persona' }, { type: 'AI' },
    { type: 'COMPANY' }, { type: 'COMPANY', kind: 'company' }, { tipus: 'entitat' },
    { tipus: 'grup' }, { tipus: 'entitat', kind: 'group' },
    { tipus: 'entitat', kind: 'entity' }, { tipus: 'entitat', kind: 'city_hall' },
    { ...AGENTS_MAP.SOCDEPOBLE }, { tipus: 'entitat', kind: 'company', slug: 'socdepoble' },
    null
  ].map(classeDelDirectori)).toEqual([
    'persona', 'persona', 'ia',
    'empresa', 'empresa', 'empresa',
    'grup', 'grup',
    'entitat', 'entitat',
    'entitat', 'entitat',
    null
  ]);
  expect(['persona', 'grup', 'empresa', 'entitat', 'ia', '', null, '__proto__'].map(tipusDelDirectoriDe))
    .toEqual(['persona', 'grup', 'empresa', 'entitat', 'tots', 'tots', 'tots', 'tots']);
});
