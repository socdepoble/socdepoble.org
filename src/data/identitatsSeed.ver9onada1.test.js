/* v1.2.28 · VER-9 (Onada 1; informe_ver9_caca_fantasmes_v1228.md §1.2, §1.4 i §4.1) ·
   Les dues rutes que pintaven «Perfil no trobat» (/grup/el-rentonar i
   /empresa/soc-de-poble), els UUID declarats de les entitats fundacionals i els
   emissors ?item= del catàleg d'arbres. Proves pures: cap React ni xarxa. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  ENTITAT_PILOT_SLUG, ENTITAT_RENTONAR_SLUG, ENTITATS_SEED, IDS_REMOTS_FUNDACIONALS, clauFundacional, entitatSeed,
  fundacionalDeLaClau
} from './identitatsSeed.js';
import { RUTES_CANONIQUES } from '../config/navigation.js';
import { rutaPublicaDePerfil } from '../config/metadadesDePerfil.js';
import { ambReservaDelPaquet } from '../sections/profile/perfilsDelPaquet.js';
import {
  ITEMS_CATALEG_ARBRES_RENTONAR_WP, RUTA_PERFIL_RENTONAR
} from './importacio/catalegArbresRentonarWp.js';
import { LLIBRES_ARBRES_MONUMENTALS, modelLlibresArbres } from './patrimoni/llibresArbresMonumentals.js';
import { textosArbresWorkspace } from '../sections/patrimoni/textosArbresWorkspace.js';

const MIGRACIO_COPUBLICACIO = resolve(process.cwd(), 'supabase/migrations/2611111735_copublicacio_registrada.sql');

describe('VER-9 · Onada 1 · /grup/el-rentonar i /empresa/soc-de-poble', () => {
  test.each([
    ['el-rentonar', ENTITAT_RENTONAR_SLUG, '/rentonar'],
    ['soc-de-poble', ENTITAT_PILOT_SLUG, '/socdepoble']
  ])('la clau %s nomena la seua identitat fundacional i la reserva del paquet porta a la ruta neta', (clau, fundacional, ruta) => {
    expect(fundacionalDeLaClau(clau)).toBe(fundacional);
    expect(entitatSeed(clau)?.slug).toBe(fundacional);
    /* En remot el servidor no en coneix cap fila: la fitxa del paquet. */
    const perfil = ambReservaDelPaquet(clau, null);
    expect(perfil).toMatchObject({ slug: fundacional, esIA: false });
    expect(clauFundacional(perfil)).toBe(fundacional);
    expect(rutaPublicaDePerfil(perfil)).toBe(ruta);
    expect(RUTES_CANONIQUES[fundacional]).toBe(ruta);
  });

  test('una persona que prenga eixes claus no és l’entitat', () => {
    expect(clauFundacional({ tipus: 'persona', id: 'el-rentonar' })).toBeNull();
    expect(clauFundacional({ tipus: 'persona', id: 'soc-de-poble' })).toBeNull();
  });

  test('l’entitat pilot conserva el seu primer UUID (publicadorsBarraTaronja.js el busca a l’àlies)', () => {
    const pilot = ENTITATS_SEED.find((e) => e.slug === ENTITAT_PILOT_SLUG);
    expect(pilot.alies.find((a) => /^[0-9a-f]{8}-/i.test(a))).toBe('a240e870-4aef-4d92-b138-e8b4e2f2123a');
  });
});

describe('VER-9 · Onada 1 · IDS_REMOTS_FUNDACIONALS de les dues entitats, amb evidència del repositori', () => {
  test.each([
    [ENTITAT_PILOT_SLUG, 'a240e870-4aef-4d92-b138-e8b4e2f2123a', 'entitat'],
    [ENTITAT_RENTONAR_SLUG, 'b2c87505-53b1-4108-902f-2313e77b9968', 'grup']
  ])('%s declara l’UUID oficial de copub_actor_oficial (2611111735) i el de la seua llavor', (clau, uuid, tipus) => {
    expect(IDS_REMOTS_FUNDACIONALS[clau]).toEqual([uuid]);
    expect(entitatSeed(clau).alies).toContain(uuid);
    const sql = readFileSync(MIGRACIO_COPUBLICACIO, 'utf8');
    expect(sql).toContain(`when '${clau}' then '${uuid}'::uuid`);
    /* La fila del servidor amb eixe UUID (i qualsevol forma de majúscules) és la identitat fundacional. */
    expect(clauFundacional({ tipus, id: uuid })).toBe(clau);
    expect(clauFundacional({ tipus, id: uuid.toUpperCase() })).toBe(clau);
    expect(rutaPublicaDePerfil({ tipus, id: uuid, slug: clau })).toBe(`/${clau}`);
  });

  test('cap altre UUID no és declarat', () => {
    expect(Object.keys(IDS_REMOTS_FUNDACIONALS).sort()).toEqual(['javillinares', 'rentonar', 'socdepoble']);
    expect(Object.values(IDS_REMOTS_FUNDACIONALS).every((llista) => llista.length === 1)).toBe(true);
  });
});

describe('VER-9 · Onada 1 · el catàleg d’arbres del Rentonar emet camins canònics', () => {
  test('la boina del Rentonar porta a /rentonar, la ruta que obri la seua fitxa', () => {
    expect(RUTA_PERFIL_RENTONAR).toBe(RUTES_CANONIQUES[ENTITAT_RENTONAR_SLUG]);
    expect(rutaPublicaDePerfil({ tipus: 'grup', id: ENTITAT_RENTONAR_SLUG, slug: ENTITAT_RENTONAR_SLUG })).toBe(RUTA_PERFIL_RENTONAR);
  });

  test('cada fitxa d’arbre porta /page/arbres-monumentals/<arbreId>, sense ?item=, i el Workspace la resol', () => {
    const fitxes = ITEMS_CATALEG_ARBRES_RENTONAR_WP.filter((item) => item.arbreId);
    expect(fitxes).toHaveLength(19);
    const model = modelLlibresArbres(LLIBRES_ARBRES_MONUMENTALS, textosArbresWorkspace());
    const slugs = new Set(model.items.filter((it) => !it.portadaLlibre).map((it) => it.slugRuta));
    for (const item of fitxes) {
      expect(item.rutaCanonica, item.arbreId).toBe(`/page/arbres-monumentals/${item.arbreId}`);
      expect(item.rutaCanonica, item.arbreId).not.toMatch(/[?#]/);
      expect(slugs.has(item.arbreId), item.arbreId).toBe(true);
    }
    expect(ITEMS_CATALEG_ARBRES_RENTONAR_WP.find((item) => !item.arbreId).rutaCanonica).toBe('/page/arbres-monumentals');
  });
});
