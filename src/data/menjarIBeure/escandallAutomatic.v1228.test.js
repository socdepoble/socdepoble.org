/* v1.2.28 · C6 (IDEA-410/411, paquet VER-10) · Escandall automàtic a 4 racions de les 149 receptes de «Què dinem?»:
   cap camp obligatori, preus de referència, preu propi al dispositiu i precedència usuari → poble → Node 0 → base. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test } from 'vitest';
import { RECEPTES_QUE_DINEM } from '../patrimoni/queDinem.js';
import { delVal, getVal, setVal } from '../../config/storage.js';
import { unitatsCompatibles } from './escandall.js';
import { AIGUA_AIXETA, escandallAutomatic, preuDeProducte, quantitatEscalada } from './escandallAutomatic.js';
import { CLAU_PREUS_PROPIS, LIMIT_BYTES_PREUS_PROPIS, bytesDelRegistrePreusPropis, desaPreuPropi, llegeixPreusPropis, motiuSiNoEsPotDesarPreuPropi, oblidaPreuPropi } from './preusPropisRebost.js';
import { METADADES_REBOST_REFERENCIA, PRODUCTES_REBOST_REFERENCIA, RESOLUCIO_QUE_DINEM } from './rebostReferencia.generated.js';
import { carregaReferenciaRebost, resolucioDeRecepta } from './rebostReferencia.js';

const productes = new Map(PRODUCTES_REBOST_REFERENCIA.map((p) => [p.id, p]));
const linies = (r) => r.ingredients.flatMap((b) => b.linies);
const perSlug = (slug) => RECEPTES_QUE_DINEM.find((r) => r.slug === slug);
const calcula = (slug, opcions = {}) => escandallAutomatic({ resolucio: RESOLUCIO_QUE_DINEM[slug], productes, ...opcions });
const components = (slug, literal) => RESOLUCIO_QUE_DINEM[slug][linies(perSlug(slug)).indexOf(literal)].map(([id]) => id);
afterEach(() => { delVal(CLAU_PREUS_PROPIS); });

describe('la resolució generada casa amb el llibre', () => {
  test('176 productes (110 nous), 149 receptes, 926 línies i 948 components amb unitats compatibles', () => {
    expect(METADADES_REBOST_REFERENCIA).toMatchObject({ productes: 176, productesNous: 110, receptes: 149, linies: 926, components: 948, racionsBase: 4 });
    expect(PRODUCTES_REBOST_REFERENCIA.filter((p) => p.nou)).toHaveLength(110);
    expect(Object.keys(RESOLUCIO_QUE_DINEM)).toEqual(RECEPTES_QUE_DINEM.map((r) => r.slug));
    for (const r of RECEPTES_QUE_DINEM) {
      expect(RESOLUCIO_QUE_DINEM[r.slug].length, r.slug).toBe(linies(r).length);
      for (const [id, quantitat, unitat, origen] of RESOLUCIO_QUE_DINEM[r.slug].flat()) {
        const p = productes.get(id);
        expect(p, `${r.slug}: ${id}`).toBeTruthy();
        expect(unitatsCompatibles(unitat, p.unitatPreuUnitari), `${r.slug}: ${id} ${unitat}`).toBe(true);
        expect(quantitat).toBeGreaterThanOrEqual(0);
        expect(METADADES_REBOST_REFERENCIA.origensQuantitat).toContain(origen);
      }
    }
  });

  test('les correccions del trellat de consens hi són (cap sosa càustica en un arrebossat, cap llet per costelletes)', () => {
    expect(components('calamars-arrebossats', 'Llimonada (gasosa)')).toEqual(['reb-gasosa']);
    expect(components('calamars-xicotets-arrebossats', 'Llimonada (gasosa)')).toEqual(['reb-gasosa']);
    expect(components('arros-al-forn', 'Costelletes de porc')).toEqual(['reb-costella-porc']);
    expect(components('arros-al-forn', '2 botifarres de ceba')).toEqual(['reb-botifarra-ceba']);
    expect(components('arros-negre', '4 gots grans de caldo de peix (el doble que d’arròs)')).toEqual(['reb-caldo-peix']);
    expect(components('mones-de-pasqua', '200 gr. de mantega (n’hi ha qui fa servir oli)')).toEqual(['reb-mantega']);
    expect(METADADES_REBOST_REFERENCIA.correccions).toHaveLength(20);
    const ambSosa = RECEPTES_QUE_DINEM.filter((r) => RESOLUCIO_QUE_DINEM[r.slug].flat().some(([id]) => id === 'reb-sosa-alimentaria')).map((r) => r.slug);
    expect(ambSosa).toEqual(['olives-mancanelles-en-sosa']);
  });

  test('Gauntlet v1.2.28 · la vedella, la beixamel i el coco del llibre tenen el seu producte (no ossos, oli ni ametla)', () => {
    expect(components('mullador-de-vedella', 'Trossos de vedella')).toEqual(['reb-vedella-guisar']);
    expect(components('olla-de-carn', '1 tros de vedella, que es diu “peixet”')).toEqual(['reb-vedella-guisar']);
    expect(components('olla-de-carn', '1 os de pota de vedella')).toEqual(['reb-ossos-vedella']);
    expect(components('canelons-d-espinacs', 'Beixamel (farina, oli, llet, nous moscades)')).toEqual(['reb-beixamel']);
    expect(components('carinyitos', '1/4 (250 grams) de coco molt (o d’ametla, d’avellanes, de nous, etc.)')).toEqual(['reb-coco-ratllat']);
    const usats = new Set(Object.values(RESOLUCIO_QUE_DINEM).flat(2).map(([id]) => id));
    expect(['reb-beixamel', 'reb-vedella-guisar'].filter((id) => !usats.has(id))).toEqual([]);
  });

  test('Gauntlet v1.2.28 · «un poc de sucre» no són 150 g ni el sagí d’untar un motle 100 g', () => {
    const grossos = [];
    for (const r of RECEPTES_QUE_DINEM) {
      linies(r).forEach((literal, i) => {
        for (const [id, quantitat] of RESOLUCIO_QUE_DINEM[r.slug][i]) {
          if (id === 'reb-sucre' && /\bpoc|\bpoquet/i.test(literal) && quantitat > 30) grossos.push(`${r.slug}: ${literal} (${quantitat} g)`);
          if (id === 'reb-sagi-porc' && /motle/i.test(literal) && quantitat > 15) grossos.push(`${r.slug}: ${literal} (${quantitat} g)`);
        }
      });
    }
    expect(grossos).toEqual([]);
  });

  test('Gauntlet v1.2.28 · els noms visibles dels productes són valencians normatius (sense «pastelera» ni «ensaladilla»)', () => {
    expect(PRODUCTES_REBOST_REFERENCIA.filter((p) => /pastelera|ensaladilla/i.test(p.nom)).map((p) => p.nom)).toEqual([]);
    expect(productes.get('reb-crema-pastelera').nom).toBe('Crema pastissera per a farcir');
    expect(productes.get('reb-verdures-variades').nom).toBe('Verdura variada d’olla o per a amanida russa');
  });

  test('el carregador diferit porta el literal de la Nevera i torna la resolució només si les línies casen', async () => {
    const font = readFileSync('src/data/menjarIBeure/rebostReferencia.js', 'utf8');
    expect(font).toContain("const importaReferencia = import.meta.env.VITE_SDP_APP_NEVERA !== '0'\n  ? () => import('./rebostReferencia.generated.js')\n  : null;");
    const referencia = await carregaReferenciaRebost();
    const pa = { slug: 'pa-rustic', ingredients: linies(perSlug('pa-rustic')) };
    expect(resolucioDeRecepta(referencia, pa)).toBe(RESOLUCIO_QUE_DINEM['pa-rustic']);
    expect(resolucioDeRecepta(referencia, { ...pa, ingredients: pa.ingredients.slice(1) })).toBeNull();
    expect(resolucioDeRecepta(referencia, { ...pa, slug: 'constructor' })).toBeNull();
    // Gauntlet v1.2.28 · Una lletra canviada amb el mateix recompte i la mateixa llargària: la resolució ja no casa.
    const tocades = pa.ingredients.map((l) => (l === '20 grams de sal' ? '20 grams de sol' : l));
    expect(tocades.filter((l, i) => l !== pa.ingredients[i])).toEqual(['20 grams de sol']);
    expect(resolucioDeRecepta(referencia, { ...pa, ingredients: tocades })).toBeNull();
    // Dues línies fusionades en una (mateix text unit per espai) tampoc no casen.
    expect(resolucioDeRecepta(referencia, { ...pa, ingredients: [pa.ingredients.slice(0, 2).join(' '), ...pa.ingredients.slice(2), 'x'] })).toBeNull();
  });
});

describe('escandall automàtic sense camps obligatoris', () => {
  test('les 149 receptes queden calculades senceres a 4 racions des del primer moment', () => {
    for (const r of RECEPTES_QUE_DINEM) {
      const e = calcula(r.slug);
      expect([r.slug, e.estat, e.racions, e.racionsBase]).toEqual([r.slug, 'complet', 4, 4]);
      expect(e.costTotalCents, r.slug).toBeGreaterThan(0);
      expect(Math.abs(e.costRacioCents * 4 - e.costTotalCents), r.slug).toBeLessThanOrEqual(2);
    }
  });

  test('Pa rústic: 1,61 € a 4 racions, aigua d’aixeta a 0 cèntims i 0,40 € per ració', () => {
    const e = calcula('pa-rustic');
    expect([e.costTotalCents, e.costRacioCents]).toEqual([161, 40]);
    const aigua = e.linies[1].components[0];
    expect([aigua.producteId, aigua.costCents, aigua.aigua, e.linies[1].gratuita]).toEqual([AIGUA_AIXETA, 0, true, true]);
    expect(e.recomptes).toMatchObject({ linies: 4, calculades: 4, gratuites: 1, estimades: 0, ambAigua: true });
  });

  test('racions: escalat exacte (BigInt) i quantitat escalada només per a pintar', () => {
    const a2 = calcula('pa-rustic', { racions: 2 }), a8 = calcula('pa-rustic', { racions: 8 });
    expect(a2.linies[0].costCents).toBe(68); // 135 × 2/4 = 67,5 → 68 (arrodonit en eixir)
    expect(a8.linies[0].costCents).toBe(270);
    expect(quantitatEscalada(700, 2)).toBe(350);
    expect(quantitatEscalada(1, 3)).toBe(0.75);
    expect(() => calcula('pa-rustic', { racions: 0 })).toThrow(RangeError);
    // La base del llibre també es pot corregir: 4 → 6 racions originals, preparant-ne 6, torna el cost de 4.
    expect(calcula('pa-rustic', { racions: 6, racionsBase: 6 }).costTotalCents).toBe(161);
  });

  test('Gauntlet v1.2.28 · les quantitats estimades ja són per a 4 racions: la base del llibre no les reescala', () => {
    // Caragols amb tomaca: les 7 línies són estimades per a 4. Dir que el llibre és per a 6 no canvia el cost de 4 racions.
    expect(calcula('caragols-amb-tomaca', { racions: 4, racionsBase: 6 }).costTotalCents).toBe(calcula('caragols-amb-tomaca').costTotalCents);
    expect(calcula('caragols-amb-tomaca', { racions: 8, racionsBase: 6 }).costTotalCents).toBe(calcula('caragols-amb-tomaca', { racions: 8 }).costTotalCents);
    // Olla de carn (mixta): «3 naps» (mesura casolana del llibre) es reescala amb la base; «Cigrons» (estimada), no.
    const base = calcula('olla-de-carn'), a8 = calcula('olla-de-carn', { racions: 4, racionsBase: 8 });
    const linia = (e, literal) => e.linies[linies(perSlug('olla-de-carn')).indexOf(literal)];
    expect(linia(a8, '3 naps').costCents).toBe(Math.round(linia(base, '3 naps').costCents / 2));
    expect(linia(a8, 'Cigrons').costCents).toBe(linia(base, 'Cigrons').costCents);
    expect([linia(a8, '3 naps').components[0].racionsBase, linia(a8, 'Cigrons').components[0].racionsBase]).toEqual([8, 4]);
  });

  test('aigua embotellada a 0,35 €/l en un toc (i torna a 0 €)', () => {
    const e = calcula('pa-rustic', { aiguaEmbotellada: true });
    const aigua = e.linies[1].components[0];
    expect([aigua.producteId, aigua.costCents, aigua.aigua]).toEqual(['reb-aigua-mineral', 25, false]);
    expect(e.costTotalCents).toBe(185); // total exacte (no la suma de línies ja arrodonides: 24,5 c d’aigua)
    expect(calcula('pa-rustic').costTotalCents).toBe(161);
  });

  test('els estris del llibre no sumen i es marquen com a estri', () => {
    const e = calcula('conserva-de-tomaca');
    const estris = e.linies.filter((l) => l.components.every((p) => p.estri));
    expect(estris).toHaveLength(2);
    expect(estris.every((l) => l.costCents === 0 && l.gratuita)).toBe(true);
  });
});

describe('cascada de preus: usuari → poble (k ≥ 5) → Node 0 → base', () => {
  const farina = () => productes.get('reb-farina-forca');
  test('precedència i llindar de 5 mostres', () => {
    const base = preuDeProducte(farina());
    expect(base).toMatchObject({ origen: 'cataleg_base', preuCents: 135 });
    const node0 = new Map([['reb-farina-forca', { preuUnitariCentims: 140, unitat: 'kg' }]]);
    expect(preuDeProducte(farina(), { preusNode0: node0 })).toMatchObject({ origen: 'ia_node0', preuCents: 140 });
    const poc = new Map([['reb-farina-forca', { preuUnitariCentims: 150, unitat: 'kg', mostres: 4 }]]);
    expect(preuDeProducte(farina(), { preusComunitat: poc, preusNode0: node0 }).origen).toBe('ia_node0');
    const prou = new Map([['reb-farina-forca', { preuUnitariCentims: 150, unitat: 'kg', mostres: 5 }]]);
    expect(preuDeProducte(farina(), { preusComunitat: prou, preusNode0: node0 })).toMatchObject({ origen: 'comunitat', preuCents: 150 });
    const unitatEstranya = new Map([['reb-farina-forca', { preuUnitariCentims: 150, unitat: 'l', mostres: 9 }]]);
    expect(preuDeProducte(farina(), { preusComunitat: unitatEstranya }).origen).toBe('cataleg_base');
    const propis = { 'reb-farina-forca': { importCentims: 320, quantitat: 500, unitat: 'g' } };
    expect(preuDeProducte(farina(), { preusPropis: propis, preusComunitat: prou })).toMatchObject({ origen: 'usuari', preuCents: 320, quantitatCompra: 500, unitatCompra: 'g' });
    expect(preuDeProducte(farina(), { preusPropis: { 'reb-farina-forca': { importCentims: 320, quantitat: 1, unitat: 'l' } } }).origen).toBe('cataleg_base');
  });

  test('el preu propi es desa al dispositiu (storage.js), s’aplica a l’instant a totes les receptes i es pot restablir', () => {
    expect(llegeixPreusPropis()).toEqual({});
    const preus = desaPreuPropi('reb-farina-forca', { importCentims: 320, quantitat: 500, unitat: 'g' }, new Date('2026-11-28T02:00:00Z'));
    expect(preus['reb-farina-forca']).toEqual({ importCentims: 320, quantitat: 500, unitat: 'g', data: '2026-11-28' });
    expect(getVal(CLAU_PREUS_PROPIS)).toEqual({ v: 1, preus: { 'reb-farina-forca': { importCentims: 320, quantitat: 500, unitat: 'g', data: '2026-11-28' } } });
    const pa = calcula('pa-rustic', { preusPropis: llegeixPreusPropis() });
    expect(pa.linies[0].costCents).toBe(640); // 3,20 € per 500 g → 1 kg = 6,40 €, exacte
    expect(pa.linies[0].components[0].preu.origen).toBe('usuari');
    expect(pa.recomptes.ambPreuPropi).toBe(1);
    const altres = RECEPTES_QUE_DINEM.filter((r) => RESOLUCIO_QUE_DINEM[r.slug].flat().some(([id]) => id === 'reb-farina-forca'));
    expect(altres.length).toBeGreaterThan(1);
    for (const r of altres) expect(calcula(r.slug, { preusPropis: llegeixPreusPropis() }).recomptes.ambPreuPropi).toBeGreaterThan(0);
    expect(oblidaPreuPropi('reb-farina-forca')).toEqual({});
    expect(getVal(CLAU_PREUS_PROPIS)).toBeNull();
    expect(calcula('pa-rustic', { preusPropis: llegeixPreusPropis() }).costTotalCents).toBe(161);
  });

  test('Codex CX-3 (P2) · el registre síncron mai passa de 10 KB (BOOTSTRAP): quan no hi cap, no es desa i diu «capacitat»', () => {
    const preu = { importCentims: 145, quantitat: 1, unitat: 'kg' };
    const llarg = (i) => `mer-${'producte-de-nom-molt-llarg-'.repeat(3)}${i}`;
    let desats = 0;
    for (let i = 0; i < 300; i += 1) {
      if (!desaPreuPropi(llarg(i), preu)) break;
      desats += 1;
    }
    expect(desats).toBeGreaterThan(40);
    expect(desats).toBeLessThan(300);
    const registre = getVal(CLAU_PREUS_PROPIS);
    expect(bytesDelRegistrePreusPropis(registre.preus)).toBeLessThanOrEqual(LIMIT_BYTES_PREUS_PROPIS);
    expect(new TextEncoder().encode(JSON.stringify(registre)).length).toBeLessThanOrEqual(10240);
    expect(motiuSiNoEsPotDesarPreuPropi(llarg(999), preu)).toBe('capacitat');
    expect(desaPreuPropi(llarg(999), preu)).toBeNull();
    /* Canviar un preu que ja hi és continua funcionant amb el registre ple. */
    expect(desaPreuPropi(llarg(0), { importCentims: 150, quantitat: 1, unitat: 'kg' })[llarg(0)].importCentims).toBe(150);
    expect(motiuSiNoEsPotDesarPreuPropi('reb-farina-forca', { importCentims: -1, quantitat: 1, unitat: 'kg' })).toBe('invalid');
  });

  test('el disc no admet preus estranys ni claus fora del Rebost', () => {
    expect(desaPreuPropi('reb-farina-forca', { importCentims: -1, quantitat: 1, unitat: 'kg' })).toBeNull();
    expect(desaPreuPropi('reb-farina-forca', { importCentims: 100, quantitat: 0, unitat: 'kg' })).toBeNull();
    expect(desaPreuPropi('__proto__', { importCentims: 100, quantitat: 1, unitat: 'kg' })).toBeNull();
    setVal(CLAU_PREUS_PROPIS, { v: 1, preus: { 'reb-sal-fina': { importCentims: 30, quantitat: 1, unitat: 'kg' }, 'reb-x': { importCentims: 'a' }, malicia: { importCentims: 1, quantitat: 1, unitat: 'kg' } } });
    expect(Object.keys(llegeixPreusPropis())).toEqual(['reb-sal-fina']);
    setVal(CLAU_PREUS_PROPIS, 'brossa');
    expect(llegeixPreusPropis()).toEqual({});
  });
});
