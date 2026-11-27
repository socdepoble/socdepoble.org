// @vitest-environment node
/*
 * CL-R4 (Àrbitre Final v1.2.27) · Atribució i espècie de les fotos botàniques públiques.
 * Les llicències CC BY i CC BY-SA demanen el nom de l'autor quan la font el dona (Commons el dona al wikitext
 * encara que el camp Artist siga buit). «Wikimedia Commons contributor» no és cap autor, i un peu de foto no pot
 * publicar el correu personal de qui la va fer ni un tros de la plantilla de llicència.
 * Font de cada correcció: dictamen claude_rentonar/auditoria_forense_llavors34_i_n27_3.md §4.3 i §4.4.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const DIR_HERBARI = resolve('src/data/patrimoni/herbariUniversitari');
const DIR_LLAVORS = resolve('public/data/llavorsUniversitari');
const FARCIMENT = /wikimedia commons contributor|@|\n|licensed under|appreciate if you/i;
// No són de l'espècie (Commons): una cullera de panís entre cinc grans, i la façana d'una parada de carabasses.
const FORA_DE_L_ESPECIE = new Map([
  ['L003', 'File:Egyptian Grains.jpg'],
  ['L025', 'File:CucurbitaPepo1.jpg'],
]);

function fotosDe(obj) {
  const out = [];
  const mira = (o) => {
    if (Array.isArray(o)) { o.forEach(mira); return; }
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (['fotos', 'fotos_aprovades', 'fotos_verificades'].includes(k) && Array.isArray(v)) out.push(...v);
      else mira(v);
    }
  };
  mira(obj);
  return out;
}

function llig(dir, filtre) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(filtre).sort().map((nom) => ({ nom, dades: JSON.parse(readFileSync(resolve(dir, nom), 'utf8')) }));
}

const herbari = llig(DIR_HERBARI, (n) => n.endsWith('.json'));
const llavors = llig(DIR_LLAVORS, (n) => /^L\d{3}\.json$/.test(n));

describe('CL-R4 · atribució de les fotos botàniques públiques', () => {
  test('l\'Herbari té els 117 estudis i fotos amb autoria', () => {
    expect(herbari).toHaveLength(117);
    expect(herbari.flatMap((e) => fotosDe(e.dades)).length).toBeGreaterThan(0);
  });

  test.each([['Herbari', herbari], ['Banc de Llavors', llavors]])('%s: cap autoria de farciment, amb correu o amb plantilla de llicència', (_cataleg, estudis) => {
    const dolentes = estudis.flatMap(({ nom, dades }) => fotosDe(dades)
      .filter((f) => typeof f.autoria !== 'string' || !f.autoria.trim() || FARCIMENT.test(f.autoria))
      .map((f) => `${nom} · ${f.file_title} · ${JSON.stringify(f.autoria)}`));
    expect(dolentes).toEqual([]);
  });

  test('cap foto pública del Banc de Llavors que no siga de l\'espècie', () => {
    const presents = [...FORA_DE_L_ESPECIE].filter(([codi, titol]) => llavors
      .filter((e) => e.nom === `${codi}.json`)
      .some((e) => fotosDe(e.dades).some((f) => f.file_title === titol)));
    expect(presents).toEqual([]);
  });
});
