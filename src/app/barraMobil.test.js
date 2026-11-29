/* v1.2.29 · IDEA-397 · La barra mòbil són les quatre primeres seccions de la barra lateral, en el seu ordre. */
import { describe, expect, test } from 'vitest';
import { particioBarraMobil } from './barraMobil.js';

const s = (id) => ({ id, path: `/${id}` });

describe('IDEA-397 · particioBarraMobil', () => {
  test('el menú de sèrie dona Xat i Mur davant del Panell, i Mercat i Pobles darrere', () => {
    const { davant, darrere } = particioBarraMobil(['xat', 'mur', 'mercat', 'pobles'].map(s));
    expect(davant.map((x) => x.id)).toEqual(['xat', 'mur']);
    expect(darrere.map((x) => x.id)).toEqual(['mercat', 'pobles']);
  });

  test('si el menú es reordena (IDEA-396), la barra mòbil el seguix sola', () => {
    const { davant, darrere } = particioBarraMobil(['mercat', 'xat', 'pobles', 'mur', 'notes'].map(s));
    expect(davant.map((x) => x.id)).toEqual(['mercat', 'xat']);
    expect(darrere.map((x) => x.id)).toEqual(['pobles', 'mur']);
  });

  test('amb menys de quatre seccions no inventa caselles, i sense llista no peta', () => {
    expect(particioBarraMobil([s('xat'), null, s('mur'), s('mercat')]).darrere.map((x) => x.id)).toEqual(['mercat']);
    expect(particioBarraMobil(undefined)).toEqual({ davant: [], darrere: [] });
  });

  test('el resultat és congelat: cap consumidor no pot moure una casella', () => {
    const p = particioBarraMobil(['xat', 'mur', 'mercat', 'pobles'].map(s));
    expect(Object.isFrozen(p)).toBe(true);
    expect(Object.isFrozen(p.davant)).toBe(true);
    expect(Object.isFrozen(p.darrere)).toBe(true);
  });
});
