/* v1.2.28 · C1 (auditoria WhatsApp) · La cerca dins de la conversa:
   1. el cursor va per id: un missatge nou, un ✓✓ o una reacció (una llista nova amb els mateixos resultats) ja no
      torna a saltar al resultat ni mou la llista mentre llegeixes;
   2. si arriba una coincidència nova, el comptador s'hi ajusta («3 de 3») sense canviar de missatge;
   3. Enter des del camp salta sense llevar-li el focus (el segon Enter i l'Escape continuen funcionant);
   4. busca per paraules, totes alhora, com la cerca de la llista, i mai en els avisos de sistema. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import BarraCercaConversa, { cercaMissatgesConversa } from './BarraCercaConversa.jsx';

const msgs = [
  { id: '1', seq: 1, text: 'Cal portar aigua al bancal' },
  { id: '2', seq: 2, text: 'D’acord, porte pa' },
  { id: '3', seq: 3, text: 'Jo també porte AIGUA fresca' }
];
const pinta = (missatges, onVesAlMissatge) => render(<BarraCercaConversa id="cerca" missatges={missatges} onVesAlMissatge={onVesAlMissatge} />);
const camp = () => screen.getByRole('searchbox');
afterEach(cleanup);

describe('v1.2.28 · cerca dins de la conversa estable', () => {
  test('una llista nova amb els mateixos resultats no torna a saltar', () => {
    const ves = vi.fn();
    const vista = pinta(msgs, ves);
    fireEvent.change(camp(), { target: { value: 'aigua' } });
    expect(ves).toHaveBeenCalledTimes(1);
    expect(ves.mock.calls[0][0]).toBe('3');
    // Arriba un missatge que no coincidix, i després el ✓✓ d'un propi (objectes nous, mateix contingut).
    vista.rerender(<BarraCercaConversa id="cerca" missatges={[...msgs, { id: '4', seq: 4, text: 'Bon dia' }]} onVesAlMissatge={ves} />);
    vista.rerender(<BarraCercaConversa id="cerca" missatges={msgs.map((m) => ({ ...m }))} onVesAlMissatge={ves} />);
    expect(ves).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 de 2')).toBeTruthy();
  });

  test('una coincidència nova no canvia el missatge triat: el comptador s’hi ajusta', () => {
    const ves = vi.fn();
    const vista = pinta(msgs, ves);
    fireEvent.change(camp(), { target: { value: 'aigua' } });
    fireEvent.click(screen.getByRole('button', { name: 'Coincidència anterior (més antiga)' }));
    expect(screen.getByText('2 de 2')).toBeTruthy();
    expect(ves.mock.calls.at(-1)[0]).toBe('1');
    const crides = ves.mock.calls.length;
    vista.rerender(<BarraCercaConversa id="cerca" missatges={[...msgs, { id: '5', seq: 5, text: 'Més aigua, per favor' }]} onVesAlMissatge={ves} />);
    expect(screen.getByText('3 de 3')).toBeTruthy();
    expect(ves.mock.calls.length).toBe(crides);
  });

  /* Gauntlet v1.2.28 · Cada tecla tornava el cursor a null; si la tecla nova deixava el mateix primer resultat,
     l'efecte no el tornava a fixar i la primera coincidència nova feia saltar la conversa. */
  test('després de diverses tecles, una coincidència nova tampoc no fa saltar la conversa', () => {
    const ves = vi.fn();
    const vista = pinta(msgs, ves);
    fireEvent.change(camp(), { target: { value: 'aigu' } });
    fireEvent.change(camp(), { target: { value: 'aigua' } });
    expect(ves).toHaveBeenCalledTimes(1);
    expect(ves.mock.calls[0][0]).toBe('3');
    vista.rerender(<BarraCercaConversa id="cerca" missatges={[...msgs, { id: '5', seq: 5, text: 'Més aigua, per favor' }]} onVesAlMissatge={ves} />);
    expect(ves).toHaveBeenCalledTimes(1);
    expect(screen.getByText('2 de 3')).toBeTruthy();
  });

  test('Enter des del camp salta sense enfocar la bombolla; els botons sí que l’enfoquen', () => {
    const ves = vi.fn();
    pinta(msgs, ves);
    fireEvent.change(camp(), { target: { value: 'aigua' } });
    fireEvent.keyDown(camp(), { key: 'Enter' });
    expect(ves.mock.calls.at(-1)).toEqual(['1', { enfoca: false }]);
    fireEvent.keyDown(camp(), { key: 'Enter', shiftKey: true });
    expect(ves.mock.calls.at(-1)).toEqual(['3', { enfoca: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Coincidència anterior (més antiga)' }));
    expect(ves.mock.calls.at(-1)).toEqual(['1', { enfoca: true }]);
  });

  test('per paraules, totes alhora, i mai en els avisos de sistema', () => {
    const llista = [
      { id: 'a', text: 'Cal portar aigua i pa' },
      { id: 's', tipus: 'sistema', text: 'Aigua i pa: Pep ha entrat al grup' },
      { id: 'b', text: 'Hola, com estàs?' }
    ];
    expect(cercaMissatgesConversa(llista, 'aigua pa')).toEqual(['a']);
    expect(cercaMissatgesConversa(llista, 'hola!')).toEqual(['b']);
    expect(cercaMissatgesConversa(llista, 'AIGUA')).toEqual(['a']);
  });

  /* Gauntlet v1.2.28 · Les fitxes de la llista ([a-z0-9]) deixaven buida una consulta feta d'emojis o d'un alfabet no
     llatí, i la cerca dins de la conversa (abans, una subcadena plegada) ja no trobava res. */
  test('troba emojis, alfabets no llatins i signes sols, com abans', () => {
    const llista = [
      { id: 'e', text: 'Tomaques 🍅 de l’hort' },
      { id: 'c', text: 'Привіт, сусіде!' },
      { id: 'r', text: 'مرحبا يا جار' },
      { id: 'b', text: 'Bandera 🇪🇸 al balcó?' },
      { id: 'l', text: 'Cal portar tomaca' }
    ];
    expect(cercaMissatgesConversa(llista, '🍅')).toEqual(['e']);
    expect(cercaMissatgesConversa(llista, 'привіт')).toEqual(['c']);
    expect(cercaMissatgesConversa(llista, 'ПРИВІТ сусіде')).toEqual(['c']);
    expect(cercaMissatgesConversa(llista, 'مرحبا')).toEqual(['r']);
    expect(cercaMissatgesConversa(llista, '🇪🇸')).toEqual(['b']);
    expect(cercaMissatgesConversa(llista, '?')).toEqual(['b']);
    /* Una consulta mixta no ignora l'emoji: «🍅 tomaques» no casa amb «tomaca» sense tomata. */
    expect(cercaMissatgesConversa(llista, '🍅 tomaques')).toEqual(['e']);
  });
});
