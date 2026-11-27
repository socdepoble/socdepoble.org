/* Onada v1.2.27 · Gauntlet nucli cl27_1, troballa 17 (P3) · Una bombolla
   pròpia fallida (o pendent) d'ahir a les 23:58 va al final de la llista
   (combinaMissatges), darrere dels missatges de hui: la seqüència de dies és
   ahir → hui → ahir i construeixFiles feia dos separadors amb la mateixa clau
   `dia-AAAA-MM-DD`. React avisava de la clau repetida i, en carregar antics per
   dalt, deixava un separador orfe al DOM.
   Correcció: el separador que torna a un dia ja pintat porta la clau del
   missatge que el seguix (única); el primer de cada dia conserva `dia-…`, i el
   separador honest «Ahir» davant de la bombolla es manté (Llei del Píxel). */
import { render, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { construeixFiles } from './conversa.js';
import { combinaMissatges, fusionaPerSeq } from './missatges.js';
import { clauDia } from './temps.js';

/* Hores locals (independents del TZ de la màquina). */
const local = (dia, h, m) => new Date(2026, 10, dia, h, m).toISOString();
const servidor = (id, seq, creatAl) => ({ id, seq, sender: 'other', text: id, creatAl, estatEnviament: 'enviat' });
const ahir = clauDia(local(25, 12, 0));
const hui = clauDia(local(26, 12, 0));

const a = servidor('a', 1, local(25, 20, 0));
const b = servidor('b', 2, local(26, 8, 30));
const z = servidor('z', 0.5, local(24, 18, 0));
const p = { id: 'p', seq: null, sender: 'me', text: 'Bona nit', creatAl: local(25, 23, 58), estatEnviament: 'error' };
const files = (srv) => construeixFiles(combinaMissatges(fusionaPerSeq([], srv), [p], 0));
const repetides = (claus) => claus.filter((c, i) => claus.indexOf(c) !== i);

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('troballa 17 · separadors de dia amb clau única', () => {
  it('una bombolla fallida d’ahir darrere dels missatges de hui: cap clau repetida', () => {
    const claus = files([a, b]).map((f) => f.clau);
    expect(repetides(claus)).toEqual([]);
    /* Es manté el separador davant de la bombolla; el primer de cada dia, amb la clau de sempre. */
    expect(files([a, b]).map((f) => f.tipus)).toEqual(['dia', 'missatge', 'dia', 'missatge', 'dia', 'missatge']);
    expect(claus.slice(0, 4)).toEqual([`dia-${ahir}`, 'a', `dia-${hui}`, 'b']);
  });

  it('a React: cap avís de clau repetida ni separador orfe en carregar antics per dalt', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Llista = ({ srv }) => (
      <ol>{files(srv).map((f) => <li key={f.clau} data-tipus={f.tipus}>{f.clau}</li>)}</ol>
    );
    const vista = render(<Llista srv={[a, b]} />);
    vista.rerender(<Llista srv={[z, a, b]} />);
    const dom = [...vista.container.querySelectorAll('li')].map((li) => li.textContent);
    expect(dom).toEqual(files([z, a, b]).map((f) => f.clau));
    expect(errors.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
  });
});
