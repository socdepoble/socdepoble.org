/* v1.2.29 · IDEA-396 · Costura final (REV3-CI-01) · La fulla estàtica del menú de CONTROL (menuControlActiu.js), sola:
     · amb el magatzem buit torna la reserva TAL QUAL (les mateixes llistes: el DOM de la v1.2.28);
     · mapeja els identificadors publicats a seccions en el seu ordre i no pinta els que no són navegables;
     · les dues barres (dues sondes) llegixen el mateix magatzem i canvien juntes;
     · si el tros diferit no es pot carregar (xarxa, desplegament a mitges), la fulla calla i queda la reserva;
     · poliment v1.2.29 · l'oblit en eixir (oblidaMenuControlEnEixir) passa pel mateix tros i, ell sí, rebutja si no
       arriba (l'eixida ho avisa i continua);
     · poliment v1.2.29 (REV3B-NUCLI-ORDRE-IMPORT) · el tros no porta CSS, ni ell ni els mòduls que importa directament:
       la fulla compta que les promeses d'import() es resolen en l'ordre en què s'han demanat (prova de font). */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({ intents: 0 }));
/* El tros no arriba: la importació falla com fallaria un tros 404 després d'un desplegament. */
vi.mock('./menuDelMode.js', () => {
  m.intents += 1;
  throw new Error('Tros absent');
});
import {
  menuControlActiu, oblidaMenuControlEnEixir, publicaMenuControlActiu, sincronitzaMenuControl, subscriuMenuControlActiu,
  useSeccionsDelMenuActiu
} from './menuControlActiu.js';

const S = (id) => Object.freeze({ id });
const PRINCIPALS = Object.freeze([S('xat'), S('mur'), S('mercat'), S('pobles')]);
const SISTEMA = Object.freeze([S('notes'), S('calendari'), S('ia')]);
const RESERVA = Object.freeze([PRINCIPALS, SISTEMA]);

function sondes(quantes = 2) {
  const vistes = Array.from({ length: quantes }, () => ({ valor: null }));
  function Sonda({ vista }) {
    vista.valor = useSeccionsDelMenuActiu(RESERVA);
    return null;
  }
  render(<>{vistes.map((vista, i) => <Sonda key={i} vista={vista} />)}</>);
  return vistes;
}
const ids = (llista) => llista.map((s) => s.id);

afterEach(() => {
  cleanup();
  publicaMenuControlActiu(null);
});

describe('IDEA-396 · fulla estàtica del menú de CONTROL', () => {
  test('buida: la reserva tal qual, sense còpies', () => {
    const [vista] = sondes(1);
    expect(menuControlActiu()).toBeNull();
    expect(vista.valor).toBe(RESERVA);
  });

  test('mapeja els identificadors en ordre, sense els que no són navegables, i les dues barres canvien juntes', () => {
    const [lateral, mobil] = sondes(2);
    act(() => { publicaMenuControlActiu({ principals: ['notes', 'legal', 'xat', 'inventada', 'mur'], sistema: ['ia', 'versions', 'pobles'] }); });
    for (const vista of [lateral, mobil]) {
      expect(ids(vista.valor[0])).toEqual(['notes', 'xat', 'mur']);
      expect(ids(vista.valor[1])).toEqual(['ia', 'pobles']);
      /* Les seccions són les de la reserva (mateixos objectes), no còpies. */
      expect(vista.valor[0][0]).toBe(SISTEMA[0]);
    }
    act(() => { publicaMenuControlActiu(null); });
    expect(lateral.valor).toBe(RESERVA);
    expect(mobil.valor).toBe(RESERVA);
  });

  test('subscriu i dessubscriu', () => {
    const oient = vi.fn();
    const deixa = subscriuMenuControlActiu(oient);
    publicaMenuControlActiu({ principals: [], sistema: [] });
    deixa();
    publicaMenuControlActiu(null);
    expect(oient).toHaveBeenCalledTimes(1);
  });

  test('si el tros no es pot carregar, la fulla calla i queda la reserva', async () => {
    const [vista] = sondes(1);
    const errors = vi.spyOn(console, 'error');
    await act(async () => {
      sincronitzaMenuControl('U', { tenantId: 't' });
      for (let i = 0; i < 4; i += 1) await new Promise((r) => { setTimeout(r, 0); });
    });
    expect(m.intents).toBeGreaterThan(0);
    expect(menuControlActiu()).toBeNull();
    expect(vista.valor).toBe(RESERVA);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  test('l’oblit en eixir passa pel mateix tros i, si no arriba, rebutja (l’eixida ho avisa i continua)', async () => {
    /* Vitest només executa la fàbrica que falla una vegada per fitxer (després torna el seu error propi): el que compta
       és que la promesa rebutja, perquè l'eixida (segur / oblitLocalSegur) ho puga avisar. */
    await expect(oblidaMenuControlEnEixir('U')).rejects.toThrow();
    expect(m.intents).toBeGreaterThan(0);
    expect(menuControlActiu()).toBeNull();
  });

  test('REV3B-NUCLI-ORDRE-IMPORT · el tros diferit no porta CSS, ni ell ni els mòduls que importa directament', () => {
    const APP = resolve(process.cwd(), 'src/app');
    const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    /* Els especificadors estàtics (import … from, export … from, import 'x'): els import() no compten, són trossos a banda. */
    const estatics = (fitxer) => [...senseComentaris(readFileSync(fitxer, 'utf8'))
      .matchAll(/\b(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"]([^'"]+)['"]/g)].map((trobat) => trobat[1]);
    const font = (fitxer) => readFileSync(fitxer, 'utf8');
    /* El tros que carrega la fulla és menuDelMode.js, amb un import() nu. */
    expect(senseComentaris(font(resolve(APP, 'menuControlActiu.js'))).match(/import\(\s*['"]([^'"]+)['"]\s*\)/g))
      .toEqual(["import('./menuDelMode.js')"]);
    const tros = resolve(APP, 'menuDelMode.js');
    const directes = estatics(tros);
    expect(directes).toEqual(expect.arrayContaining(['../data/modesMenuControlLectura.js', './menuControlActiu.js']));
    const relatius = directes.filter((especificador) => especificador.startsWith('.'));
    expect(relatius.length).toBeGreaterThanOrEqual(5);
    for (const [fitxer, especificadors] of [[tros, directes], ...relatius.map((rel) => {
      const cami = resolve(dirname(tros), rel);
      return [cami, estatics(cami)];
    })]) {
      expect({ fitxer, css: especificadors.filter((especificador) => /\.(?:css|scss|sass|less)(?:\?|$)/.test(especificador)) })
        .toEqual({ fitxer, css: [] });
    }
  });
});
