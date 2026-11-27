import React, { useRef } from 'react';
import { render, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { usePullToRefresh, LLINDAR_PTR, RESISTENCIA_PTR } from './usePullToRefresh.js';
import { buidaEstatsPendents, hiHaEstatPendent, marcaEstatPendent } from '../pwa/estatsPendents.js';
import { desaEsborrany, buidaEsborranys } from '../sections/xat/esborranys.js';

/*
 * CL27-1 (troballa 14, Onada v1.2.27) · Lliscar per recarregar i el registre de l'estat pendent.
 *
 * AppShell munta el hook sense onRecarrega: en passar el llindar i deixar anar, el valor per defecte
 * recarregava la pàgina (vista.location.reload) sense mirar src/pwa/estatsPendents.js. Es perdien
 * l'esborrany d'una altra conversa, les bombolles sense ACK i les eliminacions «per a tothom» armades
 * (el missatge cancel·lat es quedava amb el text per a l'altra persona).
 *
 * Esmena del revisor: és una recàrrega que demana la persona, com el toc de la barra d'actualització
 * (actualitzacioWeb.js, P0123-05). Amb estat pendent PREGUNTA (confirm amb textos.pendent) i només
 * quan no es pot preguntar (cap text) compta com un no. registre.js, que recarrega sol, veta sense
 * preguntar.
 *
 * jsdom no deixa espiar location.reload (és [LegacyUnforgeable]). El que s'observa és l'indicador: la
 * recàrrega de la pàgina el deixa en «recarregant» fins que el document se'n va; si no es recarrega,
 * torna a «repos» i el contingut ja no du cap desplaçament.
 */

const h = React.createElement;
const TEXTOS = { estirant: 'Estira', llest: 'Deixa anar', recarregant: 'Recarregant' };
const PREGUNTA = 'Hi ha text sense enviar. Si actualitzes ara, es perdrà. Vols actualitzar igualment?';
const AMB_PREGUNTA = { ...TEXTOS, pendent: PREGUNTA };
const PASSAT = Math.ceil(LLINDAR_PTR / RESISTENCIA_PTR) + 10;

afterEach(() => {
  cleanup();
  buidaEsborranys();
  buidaEstatsPendents();
  vi.restoreAllMocks();
});

/* Com AppShell (App.jsx): sense onRecarrega, el hook fa servir la recàrrega de la pàgina. */
function Banc({ onRecarrega, textos = TEXTOS }) {
  const superficie = useRef(null);
  const contingut = useRef(null);
  const indicador = useRef(null);
  usePullToRefresh({
    superficieRef: superficie,
    contingutRef: contingut,
    indicadorRef: indicador,
    textos,
    onRecarrega
  });
  return h('main', { ref: superficie },
    h('div', { ref: indicador, role: 'status', 'data-testid': 'indicador' }),
    h('div', { ref: contingut, 'data-testid': 'contingut' },
      h('p', { 'data-testid': 'objectiu' }, 'La llista de converses, a dalt de tot')
    )
  );
}

function toca(el, tipus, punts = []) {
  const ev = new Event(tipus, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'touches', { value: punts.map(([x, y]) => ({ clientX: x, clientY: y })) });
  el.dispatchEvent(ev);
  return ev;
}

/* Estira des de dalt fins a passar el llindar i deixa anar. Torna l'estat de l'indicador abans de deixar anar. */
function estiraIDeixaAnar(el) {
  toca(el, 'touchstart', [[100, 100]]);
  toca(el, 'touchmove', [[100, 140]]);
  toca(el, 'touchmove', [[100, 100 + PASSAT]]);
  const abans = screen.getByTestId('indicador').dataset.estat;
  toca(el, 'touchend', []);
  return abans;
}

const estat = () => screen.getByTestId('indicador').dataset.estat;

/* ── Amb text per a preguntar (App.jsx passa textos.pendent) ─────────────────────────────── */

test('amb un esborrany pendent, el gest PREGUNTA amb textos.pendent; si la persona diu que no, no recarrega', () => {
  desaEsborrany('ambit::fil-2', 'Demà a les huit et porte les tomaques');
  const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(h(Banc, { textos: AMB_PREGUNTA }));

  expect(estiraIDeixaAnar(screen.getByTestId('objectiu'))).toBe('llest');
  expect(pregunta).toHaveBeenCalledTimes(1);
  expect(pregunta).toHaveBeenCalledWith(PREGUNTA);
  expect(estat()).toBe('repos');
  expect(screen.getByTestId('contingut').style.transform).toBe('');
  // L'estat que només vivia en memòria continua viu.
  expect(hiHaEstatPendent()).toBe(true);
});

test('amb estat pendent, si la persona accepta la pregunta, el gest recarrega la pàgina', () => {
  marcaEstatPendent('xat.enviaments');
  const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(h(Banc, { textos: AMB_PREGUNTA }));

  estiraIDeixaAnar(screen.getByTestId('objectiu'));
  expect(pregunta).toHaveBeenCalledWith(PREGUNTA);
  expect(estat()).toBe('recarregant');
});

test('un confirm que llança compta com un no: no recarrega i l’indicador torna a repòs', () => {
  marcaEstatPendent('xat.eliminacions');
  vi.spyOn(window, 'confirm').mockImplementation(() => { throw new Error('sense diàlegs'); });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(h(Banc, { textos: AMB_PREGUNTA }));

  estiraIDeixaAnar(screen.getByTestId('objectiu'));
  expect(estat()).toBe('repos');
});

test('sense estat pendent no es pregunta res: el gest recarrega com sempre', () => {
  const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(h(Banc, { textos: AMB_PREGUNTA }));

  estiraIDeixaAnar(screen.getByTestId('objectiu'));
  expect(pregunta).not.toHaveBeenCalled();
  expect(estat()).toBe('recarregant');
});

/* ── Sense text per a preguntar: el veto és la reserva, com P0123-05 quan no es pot preguntar ─ */

test('sense textos.pendent i amb un esborrany pendent, no es pot preguntar: no recarrega ni obri cap diàleg', () => {
  desaEsborrany('ambit::fil-2', 'Demà a les huit et porte les tomaques');
  const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(h(Banc, {}));

  expect(estiraIDeixaAnar(screen.getByTestId('objectiu'))).toBe('llest');
  expect(pregunta).not.toHaveBeenCalled();
  expect(estat()).toBe('repos');
  expect(screen.getByTestId('contingut').style.transform).toBe('');
  expect(hiHaEstatPendent()).toBe(true);
});

test.each(['xat.enviaments', 'xat.eliminacions', 'xat.enviaments.repos'])(
  'sense text per a preguntar, qualsevol marca viva (%s) veta la recàrrega del gest',
  (clau) => {
    marcaEstatPendent(clau);
    render(h(Banc, {}));
    estiraIDeixaAnar(screen.getByTestId('objectiu'));
    expect(estat()).toBe('repos');
  }
);

test('sense cap estat pendent, el gest continua recarregant la pàgina com sempre', () => {
  expect(hiHaEstatPendent()).toBe(false);
  render(h(Banc, {}));
  estiraIDeixaAnar(screen.getByTestId('objectiu'));
  // La recàrrega de la pàgina deixa «Recarregant…» fins que el document se'n va.
  expect(estat()).toBe('recarregant');
});

test('una acció pròpia (onRecarrega) no és una recàrrega de la pàgina: ni pregunta ni veto', () => {
  marcaEstatPendent('xat.esborranys');
  const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const onRecarrega = vi.fn();
  render(h(Banc, { onRecarrega, textos: AMB_PREGUNTA }));
  estiraIDeixaAnar(screen.getByTestId('objectiu'));
  expect(onRecarrega).toHaveBeenCalledTimes(1);
  expect(pregunta).not.toHaveBeenCalled();
});

test('vetada una vegada, buidat l’estat pendent el gest torna a recarregar', () => {
  marcaEstatPendent('xat.esborranys');
  render(h(Banc, {}));
  const objectiu = screen.getByTestId('objectiu');
  estiraIDeixaAnar(objectiu);
  expect(estat()).toBe('repos');

  buidaEstatsPendents();
  estiraIDeixaAnar(objectiu);
  expect(estat()).toBe('recarregant');
});
