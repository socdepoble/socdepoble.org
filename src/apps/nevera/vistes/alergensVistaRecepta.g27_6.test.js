import { describe, expect, test } from 'vitest';
import { resumAlergensRecepta } from './alergensVistaRecepta.js';

describe('alergensVistaRecepta (G27-12 · zero warning Rollup)', () => {
  test('resumAlergensRecepta resol al·lèrgens obligatoris i opcionals sense fallar quan el nucli no exporta matriuDeRecepta', () => {
    const res = resumAlergensRecepta({
      id: 'r-g27-6',
      ingredients: [
        { id: 'farina', opcional: false },
        { id: 'ou', opcional: true },
        { id: 'llentilla', opcional: false },
      ],
    });
    expect(res).toBeTruthy();
    expect(res.obligatoris).toContain('gluten');
    expect(res.opcionalsOTraces).toContain('ous');
    expect(res.teLlentilla).toBe(true);
    expect(res.teElaborats).toBe(true);
  });

  test('respecta una matriuAlergens injectada a la recepta', () => {
    const res = resumAlergensRecepta({
      id: 'r-g27-6-ext',
      matriuAlergens: { obligatoris: ['peix', 'gluten'], traces: ['sesam'] },
      ingredients: [{ id: 'bacalla', opcional: false }],
    });
    expect(res.obligatoris).toEqual(expect.arrayContaining(['peix', 'gluten']));
    expect(res.opcionalsOTraces).toContain('sesam');
  });
});
