import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { CAPACITATS, CONTRACTE_NUCLI, LIMIT_DADES_OBERTES } from '../contracte.js';
import { CASOS, contextDeConformitat, executaCas, metodesSenseCas } from './kit.js';
import { ambXatsPerDefecte } from '../xatsPerDefecte.js';

/* El kit mateix: pur, lligat al contracte i capaç de vore una falla. Cap
   adaptador real: els dobles d'ací són mínims a posta. */
const cas = (metode, titol) => CASOS.find((c) => c.metode === metode && (!titol || c.titol.includes(titol)));

describe('R32.5 · conformitat neutral de moderacioLssi', () => {
  test.each(['registraDenunciaPublica', 'adminSafataDenuncies', 'adminRevisaDenuncia'])('%s: TypeError amb lssi-invalid és l’únic rebuig conforme; sense capacitat s’omet', async metode => {
    const c = cas(metode);
    const config = Object.freeze({ dataMode: 'remote', backendId: 'node-conformitat' });
    const ctx = contextDeConformitat({ config });
    expect(c).toMatchObject({ capacitat: 'moderacioLssi', espera: 'rebutja', escriu: false });
    const correcta = async (...args) => {
      expect(args).toEqual(c.arguments(ctx));
      expect(args[1]).toBe(config);
      throw Object.assign(new TypeError('Input LSSI invàlid'), { code: 'lssi-invalid' });
    };
    expect(await executaCas(c, { [metode]: correcta }, ctx)).toEqual({ estat: 'ok', falles: [], motiu: null });
    for (const error of [new TypeError('sense code'), Object.assign(new Error('tipus incorrecte'), { code: 'lssi-invalid' }),
      Object.assign(new TypeError('codi incorrecte'), { code: 'no-disponible' })]) {
      expect(await executaCas(c, { [metode]: async () => { throw error; } }, ctx)).toMatchObject({ estat: 'falla' });
    }
    expect(await executaCas(c, { [metode]: async () => ({}) }, ctx)).toMatchObject({ estat: 'falla' });
    expect(await executaCas(c, {}, ctx)).toEqual({ estat: 'omés', falles: [], motiu: 'capacitat moderacioLssi absent' });
    expect(metodesSenseCas()).not.toContain(metode);
  });
});

describe('FEDI-04 · administració multipoble neutral, opcional i sense lectures privilegiades per defecte', () => {
  const tenantId = '11111111-1111-4111-8111-111111111111';
  test('inputs invàlids rebutgen amb abast-invalid; ni una resolució ni un error sense codi passen', async () => {
    const config = { backendUrl: 'https://backend.example', tenantId };
    const ctx = contextDeConformitat({ config });
    for (const metode of CAPACITATS.administracioMultipoble) {
      const c = cas(metode, 'malformat');
      expect(c).toMatchObject({ espera: 'rebutja', escriu: false, capacitat: 'administracioMultipoble' });
      let argumentsRebuts;
      const adaptador = { [metode]: async (...args) => { argumentsRebuts = args; throw Object.assign(new TypeError('Àmbit no vàlid'), { code: 'abast-invalid' }); } };
      expect(await executaCas(c, adaptador, ctx)).toMatchObject({ estat: 'ok', falles: [] });
      expect(argumentsRebuts).toEqual([{ ...config, tenantId: 'conformitat-tenant-invalid' }]);
      expect(config.tenantId).toBe(tenantId);
      expect(await executaCas(c, { [metode]: async () => [] }, ctx)).toMatchObject({ estat: 'falla' });
      expect(await executaCas(c, { [metode]: async () => { throw new TypeError('sense codi'); } }, ctx)).toMatchObject({ estat: 'falla' });
      expect(await executaCas(c, { [metode]: async () => { throw Object.assign(new Error(), { code: 'no-disponible' }); } }, ctx)).toMatchObject({ estat: 'falla' });
      expect(await executaCas(c, {}, ctx)).toMatchObject({ estat: 'omés', motiu: 'capacitat administracioMultipoble absent' });
      expect(metodesSenseCas()).not.toContain(metode);
    }
  });
  test('les lectures privilegiades són omeses sense una habilitació explícita del corredor', async () => {
    for (const metode of CAPACITATS.administracioMultipoble) {
      let crides = 0;
      const c = cas(metode, 'autoritzat');
      const adaptador = { [metode]: async () => { crides++; return []; } };
      expect(await executaCas(c, adaptador, contextDeConformitat())).toMatchObject({ estat: 'omés' });
      expect(crides).toBe(0);
    }
    const c = cas('adminLligPersonalitzacio', 'autoritzat');
    expect(await executaCas(c, { adminLligPersonalitzacio: async () => ({}) }, contextDeConformitat({ adminMultipobleAutoritzat: true }))).toMatchObject({ estat: 'omés', motiu: expect.stringContaining('tenantAdministrat') });
  });
  test('llista mínima ben formada; rebutja resposta trencada, tenant duplicat o camps aliens', async () => {
    const c = cas('adminLlistaPobles', 'autoritzat');
    const ctx = contextDeConformitat({ config: { dataMode: 'remote' }, adminMultipobleAutoritzat: true });
    for (const valor of [[], [{ id: tenantId, slug: 'sella', nom: 'Sella' }]]) {
      expect(await executaCas(c, { adminLlistaPobles: async (...args) => { expect(args).toEqual([ctx.config]); return valor; } }, ctx)).toMatchObject({ estat: 'ok' });
    }
    for (const valor of [null, {}, [null], [{ id: 'inventat', slug: 'sella', nom: 'Sella' }], [{ id: tenantId, slug: 7, nom: 'Sella' }],
      [{ id: tenantId, slug: 'sella', nom: ' ' }], [{ id: tenantId, slug: 'sella', nom: 'Sella', correu: 'privat' }],
      [{ id: tenantId, slug: 'sella', nom: 'Sella' }, { id: tenantId, slug: 'xixona', nom: 'Xixona' }]]) {
      expect(await executaCas(c, { adminLlistaPobles: async () => valor }, ctx), JSON.stringify(valor)).toMatchObject({ estat: 'falla' });
    }
  });
  test('personalització explícita del tenant: versions/JSON vàlids; cap dada global ni camp extra en reserva', async () => {
    const c = cas('adminLligPersonalitzacio', 'autoritzat');
    const ctx = contextDeConformitat({ config: { tenantId: 'global-que-no-es-fa-servir' }, adminMultipobleAutoritzat: true, tenantAdministrat: tenantId });
    const bona = { taxonomia: { payload: { categories: ['Sella'] }, versio: 7 }, estil: null };
    expect(await executaCas(c, { adminLligPersonalitzacio: async (...args) => { expect(args).toEqual([{ tenantId }]); return bona; } }, ctx)).toMatchObject({ estat: 'ok' });
    for (const valor of [undefined, [], {}, { taxonomia: null, estil: 4 }, { ...bona, altre: 'fora' },
      { taxonomia: { payload: [], versio: 7 }, estil: null }, { taxonomia: { payload: {}, versio: '7' }, estil: null }]) {
      expect(await executaCas(c, { adminLligPersonalitzacio: async () => valor }, ctx)).toMatchObject({ estat: 'falla' });
    }
    expect(ctx.config.tenantId).toBe('global-que-no-es-fa-servir');
  });
});

/* Tots els especificadors estàtics d'un font: els que porten from i els nus
   (import 'x';), que acoblarien el kit a un mòdul sense importar-ne cap nom. */
const importsDe = (font) => [
  ...[...font.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]),
  ...[...font.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)].map((m) => m[1])
];

describe('el kit és pur i parla del contracte', () => {
  test('només importa els dos contractes purs', () => {
    const font = readFileSync(resolve(process.cwd(), 'src/data/conformitat/kit.js'), 'utf8');
    expect(importsDe(font)).toEqual(['../perfilsPublics.js', '../contracte.js']);
    expect(font).not.toMatch(/import\s*\(/);
  });

  test('la prova de puresa també veu els imports nus', () => {
    expect(importsDe("import './efecte-de-mentida.js';\nimport { CAPACITATS } from '../contracte.js';\n"))
      .toEqual(['../contracte.js', './efecte-de-mentida.js']);
  });

  test('cada cas és d’un mètode del contracte, al seu lloc, i té un títol únic', () => {
    for (const c of CASOS) {
      const lloc = c.capacitat ? CAPACITATS[c.capacitat] : CONTRACTE_NUCLI;
      expect(lloc, `${c.metode} (${c.capacitat ?? 'nucli'})`).toContain(c.metode);
    }
    expect(new Set(CASOS.map((c) => c.titol)).size).toBe(CASOS.length);
    expect(Object.isFrozen(CASOS)).toBe(true);
  });

  test('el deute del kit és a la vista i no inclou cap mètode provat', () => {
    const sense = metodesSenseCas();
    for (const c of CASOS) expect(sense).not.toContain(c.metode);
    expect(sense).toEqual([]);
  });
});

describe('el kit veu una falla', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' }, escriptures: true });

  test('una forma incorrecta és una falla amb el seu motiu', async () => {
    const r = await executaCas(cas('getRuntimeDataMode'), { getRuntimeDataMode: () => 'prova' }, ctx());
    expect(r).toMatchObject({ estat: 'falla', falles: ['mode desconegut: "prova"'] });
  });

  test('missatges fora d’ordre o d’un altre fil', async () => {
    const c = { ...ctx(), filId: 'f1' };
    const loadMissatges = async () => [
      { id: 'a', filId: 'f1', seq: 2, text: 'x', tipus: 'text' },
      { id: 'b', filId: 'f2', seq: 1, text: null, tipus: 'sistema' }
    ];
    const r = await executaCas(cas('loadMissatges'), { loadMissatges }, c);
    expect(r.estat).toBe('falla');
    expect(r.falles).toEqual(['el missatge b és del fil f2, no del f1', 'seq no ascendent: 2,1']);
  });

  test('una llista de missatges amb un null és una falla, no un rebuig', async () => {
    const c = { ...ctx(), filId: 'f1' };
    const loadMissatges = async () => [{ id: 'a', filId: 'f1', seq: 1, text: 'x', tipus: 'text' }, null];
    expect(await executaCas(cas('loadMissatges'), { loadMissatges }, c))
      .toMatchObject({ estat: 'falla', falles: ['un missatge sense id'] });
  });

  test('una forma que fa petar la comprovació, o un rebuig estrany, és una falla i executaCas no llança', async () => {
    const c = { ...ctx(), ownerUserId: 'u', notaId: 'n1' };
    const loadNotes = async () => ({ notes: 'no és una llista', noteResolution: { status: 'found' } });
    const r = await executaCas(cas('loadNotes', 'nota sencera'), { loadNotes }, c);
    expect(r.estat).toBe('falla');
    expect(r.falles).toEqual([expect.stringMatching(/^la forma tornada no es pot comprovar: /)]);
    const sensePrototip = async () => { throw Object.create(null); };
    expect(await executaCas(cas('getProfile'), { getProfile: sensePrototip }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha rebutjat: una excepció de tipus object'] });
  });

  test('l’id de missatge és un UUID nou a cada passada', () => {
    const { idMissatge } = ctx();
    expect(idMissatge).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(ctx().idMissatge).not.toBe(idMissatge);
  });

  test('una revisió vella que no rebutja és una falla; un 409 és conforme', async () => {
    const c = { ...ctx(), notaId: 'n1' };
    const vella = cas('updateNote', 'revisió vella');
    expect(await executaCas(vella, { updateNote: async () => ({ id: 'n1', revision: 2 }) }, c))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    const conflicte = Object.assign(new Error('Conflicte'), { status: 409 });
    expect(await executaCas(vella, { updateNote: async () => { throw conflicte; } }, c))
      .toMatchObject({ estat: 'ok', falles: [] });
  });

  /* P1-27 · La capacitat 'cicleNotes' (mouNota, esborraNota) ja té casos:
     surt del deute del kit, s'omet sense la capacitat i veu les falles. */
  test('P1-27 · cicleNotes: fora del deute; conforme, s’omet sense la capacitat i veu una falla', async () => {
    expect(metodesSenseCas()).not.toEqual(expect.arrayContaining(['mouNota']));
    expect(metodesSenseCas()).not.toEqual(expect.arrayContaining(['esborraNota']));
    const casos = CASOS.filter((c) => c.capacitat === 'cicleNotes');
    expect(casos.map((c) => [c.metode, c.espera])).toEqual([
      ['mouNota', 'resol'], ['mouNota', 'rebutja'], ['esborraNota', 'resol'], ['esborraNota', 'rebutja']
    ]);
    expect(casos.every((c) => c.escriu && c.requerix.includes('notaId'))).toBe(true);
    const c = { ...ctx(), notaId: 'n1' };
    const [mou, mouVella, esborra, esborraJa] = casos;
    const crides = [];
    const conforme = {
      mouNota: async (...args) => { crides.push(['mouNota', ...args]); return { id: 'n1', estat: 'arxivada', revision: 2 }; },
      esborraNota: async (...args) => { crides.push(['esborraNota', ...args]); return { id: 'n1' }; }
    };
    expect(await executaCas(mou, conforme, c)).toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(esborra, conforme, c)).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([['mouNota', 'n1', 'arxivada', 1, { dataMode: 'seed' }], ['esborraNota', 'n1', 2, { dataMode: 'seed' }]]);
    // Una revisió que no puja, un estat que no és el demanat o un altre id són falles.
    expect(await executaCas(mou, { mouNota: async () => ({ id: 'n1', estat: 'activa', revision: 1 }) }, c)).toMatchObject({
      estat: 'falla', falles: ["estat havia de ser 'arxivada' i és \"activa\"", 'revision havia de ser 2 i és 1']
    });
    expect((await executaCas(esborra, { esborraNota: async () => ({ id: 'n2' }) }, c)).estat).toBe('falla');
    // La revisió vella i la nota ja esborrada han de rebutjar amb el seu status.
    const amb = (status) => async () => { throw Object.assign(new Error('No'), { status }); };
    expect(await executaCas(mouVella, { mouNota: amb(409) }, c)).toMatchObject({ estat: 'ok' });
    expect((await executaCas(mouVella, { mouNota: amb(404) }, c)).estat).toBe('falla');
    expect(await executaCas(esborraJa, { esborraNota: amb(404) }, c)).toMatchObject({ estat: 'ok' });
    expect(await executaCas(esborraJa, { esborraNota: async () => ({ id: 'n1' }) }, c))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    // Sense la capacitat, s'omet; sense nota (createNote no l'ha deixada), també.
    expect(await executaCas(mou, {}, c)).toMatchObject({ estat: 'omés', motiu: 'capacitat cicleNotes absent' });
    expect((await executaCas(mou, conforme, ctx())).estat).toBe('omés');
  });

  test('un mètode del nucli absent falla; una capacitat absent s’omet', async () => {
    expect(await executaCas(cas('loadMur'), {}, { ...ctx(), ownerUserId: 'u' }))
      .toMatchObject({ estat: 'falla', falles: ['falta loadMur del nucli'] });
    expect(await executaCas(cas('comprovaServidor'), {}, ctx()))
      .toMatchObject({ estat: 'omés', motiu: 'capacitat salut absent' });
  });

  /* T8b · P0-23 (BOT-A2; assalt 261101) · La versió mínima de l'app nativa (capacitat 'versioClient'). */
  test('P0-23 · versioMinimaClient: null o { versioMinima, enllac }; un mínim que no és enter, un enllaç que no és https o un camp de més és una falla', async () => {
    const web = cas('versioMinimaClient', "'web'");
    const android = cas('versioMinimaClient', "'android'");
    expect(web).toMatchObject({ capacitat: 'versioClient', espera: 'resol', escriu: false });
    expect(android).toMatchObject({ capacitat: 'versioClient', espera: 'resol', escriu: false });
    const crides = [];
    const amb = (valor) => ({ versioMinimaClient: async (...args) => { crides.push(args); return valor; } });
    expect(await executaCas(web, amb(null), ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect((await executaCas(web, amb({ versioMinima: 2, enllac: null }), ctx())).estat).toBe('falla');
    for (const valor of [null, { versioMinima: 2, enllac: null }, { versioMinima: 3, enllac: 'https://play.google.com/store/apps/details?id=org.socdepoble.app' }]) {
      expect(await executaCas(android, amb(valor), ctx()), JSON.stringify(valor)).toMatchObject({ estat: 'ok', falles: [] });
    }
    expect(crides[0]).toEqual(['web', { dataMode: 'seed' }]);
    expect(crides[2]).toEqual(['android', { dataMode: 'seed' }]);
    expect(await executaCas(android, amb({ versioMinima: '2', enllac: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['versioMinima havia de ser un enter ≥ 1: "2"'] });
    expect(await executaCas(android, amb({ versioMinima: 0, enllac: 'javascript:alert(1)' }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['versioMinima havia de ser un enter ≥ 1: 0', 'enllac havia de ser null o una adreça https: "javascript:alert(1)"'] });
    expect(await executaCas(android, amb({ versioMinima: 2, enllac: null, plataforma: 'android' }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['la versió mínima porta un camp de més: plataforma'] });
    expect(await executaCas(android, amb(2), ctx())).toMatchObject({ estat: 'falla', falles: ['havia de ser null o un objecte i és number'] });
    expect(await executaCas(android, {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat versioClient absent' });
    expect(CAPACITATS.versioClient).toEqual(['versioMinimaClient']);
    expect(CONTRACTE_NUCLI).not.toContain('versioMinimaClient');
    expect(metodesSenseCas()).not.toContain('versioMinimaClient');
  });

  test('sense escriptures demanades, els casos que escriuen no criden res', async () => {
    let cridat = false;
    const r = await executaCas(cas('createNote'), { createNote: async () => { cridat = true; } },
      contextDeConformitat({ config: {} }));
    expect(r).toMatchObject({ estat: 'omés', motiu: 'escriptura no demanada' });
    expect(cridat).toBe(false);
  });

  test('un cas que no és del contracte falla abans de cridar', async () => {
    const inventat = { ...cas('getProfile'), metode: 'getProfileInventat' };
    expect((await executaCas(inventat, { getProfileInventat: async () => null }, ctx())).estat).toBe('falla');
  });

  /* Ordre del Mestre (261007) · Les files d'ajuda per defecte (Conversa.perDefecte)
     tenen la forma d'una Conversa, però no són cap fil: el kit no les llig
     ni hi escriu, i els casos que en dependrien s'ometen sense fallar. */
  test('amb només files per defecte, loadFils és conforme i no deixa cap fil per als casos següents', async () => {
    const c = ctx();
    const sintetiques = ambXatsPerDefecte([]);
    /* Gauntlet 261016 (Bloc 3.6) · Tres: Sóc de Poble, Javi Llinares i la IAIA.
       Gauntlet 261016_1530 (Bloc 3.6.1) · Dues: fora la directa sintètica de Sóc de Poble. */
    expect(sintetiques).toHaveLength(2);
    expect(await executaCas(cas('loadFils'), { loadFils: async () => sintetiques }, c)).toMatchObject({ estat: 'ok', falles: [] });
    expect([c.filId, c.filEscrivible]).toEqual([null, null]);
    let cridat = false;
    const adaptador = {
      loadMissatges: async () => { cridat = true; return []; },
      subscribeToXat: async () => { cridat = true; return { subscription: null, error: null }; },
      unsubscribeFromXat: async () => { cridat = true; },
      enviaMissatge: async () => { cridat = true; },
      marcaLlegit: async () => { cridat = true; }
    };
    for (const [metode, titol] of [['loadMissatges'], ['subscribeToXat'], ['unsubscribeFromXat'], ['enviaMissatge', 'el mateix id no duplica'], ['marcaLlegit']]) {
      expect((await executaCas(cas(metode, titol), adaptador, c)).estat, metode).toBe('omés');
    }
    expect(cridat).toBe(false);
  });

  test('amb una conversa real i les files per defecte, el fil del kit és el real', async () => {
    const c = ctx();
    const real = { id: 'f-real', tipus: 'grup', ultimSeq: 1, llegitFinsSeq: 1, rebutFinsSeq: 1, noLlegits: 0, altres: [] };
    const fils = [...ambXatsPerDefecte([]), real];
    expect((await executaCas(cas('loadFils'), { loadFils: async () => fils }, c)).estat).toBe('ok');
    expect([c.filId, c.filEscrivible]).toEqual(['f-real', 'f-real']);
  });

  /* ── Decisió 4 del Mestre (261007) · «Carregar-ne més» (capacitat
     'paginacioSeccions', ADR-2026-11-PAGINACIO-SECCIONS) ── */
  const murBuit = { feedPosts: [], events: [], marketItems: [] };
  test('Decisió 4 · loadMur sense paginacio, o amb un cursor per secció pendent, és conforme', async () => {
    const c = { ...ctx(), ownerUserId: 'u' };
    for (const valor of [murBuit, { ...murBuit, paginacio: { mur: 'c1', mercat: 'c2' } }, { ...murBuit, paginacio: {} }]) {
      expect(await executaCas(cas('loadMur'), { loadMur: async () => valor }, c), JSON.stringify(valor))
        .toMatchObject({ estat: 'ok', falles: [] });
    }
  });

  test('Decisió 4 · una paginacio mal formada a loadMur és una falla amb el seu motiu', async () => {
    const c = { ...ctx(), ownerUserId: 'u' };
    const amb = (paginacio) => executaCas(cas('loadMur'), { loadMur: async () => ({ ...murBuit, paginacio }) }, c);
    expect(await amb(['c1'])).toMatchObject({ estat: 'falla', falles: ['paginacio havia de ser un objecte i és array'] });
    expect(await amb({ notes: 'c1' })).toMatchObject({ estat: 'falla', falles: ['paginacio porta una secció que no es pagina: notes'] });
    expect(await amb({ mur: '' })).toMatchObject({ estat: 'falla', falles: ['el cursor de mur havia de ser text no buit i és string'] });
    expect(await amb({ events: null })).toMatchObject({ estat: 'falla', falles: ['el cursor de events havia de ser text no buit i és null'] });
  });

  test('Decisió 4 · loadSeccioPage conforme: la crida és la del contracte i complete va amb nextCursor', async () => {
    const crides = [];
    const loadSeccioPage = async (...args) => { crides.push(args); return { elements: [{ id: 'p51' }], complete: false, nextCursor: 'c2' }; };
    expect(await executaCas(cas('loadSeccioPage', "seccio: 'mur'"), { loadSeccioPage }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([[{ seccio: 'mur', cursor: null, limit: 50 }, { dataMode: 'seed' }]]);
    const darrera = async () => ({ elements: [], complete: true, nextCursor: null });
    expect(await executaCas(cas('loadSeccioPage', "seccio: 'mur'"), { loadSeccioPage: darrera }, ctx())).toMatchObject({ estat: 'ok' });
  });

  test('Decisió 4 · una pàgina de secció mal formada és una falla', async () => {
    const amb = (pagina) => executaCas(cas('loadSeccioPage', "seccio: 'mur'"), { loadSeccioPage: async () => pagina }, ctx());
    expect(await amb({ elements: [{ id: 'p1' }], complete: true, nextCursor: 'c2' }))
      .toMatchObject({ estat: 'falla', falles: ['complete i nextCursor null han d’anar junts'] });
    expect(await amb({ elements: [{ titol: 'sense id' }], complete: true, nextCursor: null }))
      .toMatchObject({ estat: 'falla', falles: ['elements té elements sense id'] });
    expect(await amb({ elements: [], complete: false, nextCursor: '' }))
      .toMatchObject({ estat: 'falla', falles: ['nextCursor havia de ser null o text no buit'] });
    expect((await amb({ notes: [], complete: true, nextCursor: null })).estat).toBe('falla');
  });

  test('Decisió 4 · una secció que no es pagina ha de rebutjar; resoldre-la és una falla', async () => {
    const rebutja = cas('loadSeccioPage', 'no es pagina');
    expect(await executaCas(rebutja, { loadSeccioPage: async () => { throw new Error('Esta secció no es pagina.'); } }, ctx()))
      .toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(rebutja, { loadSeccioPage: async () => ({ elements: [], complete: true, nextCursor: null }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
  });

  test('Decisió 4 · sense la capacitat, els casos de paginació s’ometen i l’adaptador continua sent vàlid', async () => {
    for (const c of CASOS.filter((cs) => cs.capacitat === 'paginacioSeccions')) {
      expect(await executaCas(c, {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat paginacioSeccions absent' });
    }
    expect(CASOS.filter((cs) => cs.capacitat === 'paginacioSeccions')).toHaveLength(2);
    expect(CAPACITATS.paginacioSeccions).toEqual(['loadSeccioPage']);
    expect(CONTRACTE_NUCLI).not.toContain('loadSeccioPage');
  });

  /* ── Ordre del Mestre (261008, grup C) · Els membres d'una organització
     (capacitat 'membresOrganitzacio') ── */
  test('grup C · llistaMembresOrganitzacio d’una organització que no existix: rebutjar amb code és conforme', async () => {
    const membres = cas('llistaMembresOrganitzacio');
    expect(membres).toMatchObject({ capacitat: 'membresOrganitzacio', espera: 'rebutja', escriu: false });
    const crides = [];
    const amb = (codi) => async (...args) => { crides.push(args); throw Object.assign(new Error('No l’administres.'), { code: codi }); };
    expect(await executaCas(membres, { llistaMembresOrganitzacio: amb('SDP-ORGMEM-002') }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([['conformitat-sense-organitzacio', { dataMode: 'seed' }]]);
  });

  test('grup C · resoldre-la, o rebutjar sense code, és una falla; sense la capacitat s’omet', async () => {
    const membres = cas('llistaMembresOrganitzacio');
    expect(await executaCas(membres, { llistaMembresOrganitzacio: async () => [] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    const senseCodi = await executaCas(membres, { llistaMembresOrganitzacio: async () => { throw new Error('Sense codi'); } }, ctx());
    expect(senseCodi.estat).toBe('falla');
    expect(senseCodi.falles[0]).toMatch(/^havia de rebutjar amb un Error amb code/);
    expect(await executaCas(membres, {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat membresOrganitzacio absent' });
    expect(CAPACITATS.membresOrganitzacio).toEqual(['llistaMembresOrganitzacio', 'desaMembreOrganitzacio', 'llevaMembreOrganitzacio']);
  });

  /* ── Onada 11 (261010; prompt 261010_1730, tasca 2) · El segon factor del
     superadmin ('segonFactor') i la personalització del poble ('personalitzacio') ── */
  test('Onada 11 · llistaFactors conforme amb una llista de factors ben formada; un factor sense tipus o estat és una falla', async () => {
    const llista = cas('llistaFactors');
    expect(llista).toMatchObject({ capacitat: 'segonFactor', espera: 'resol', escriu: false });
    const bons = [{ id: 'f1', nom: 'Mòbil', tipus: 'totp', estat: 'verificat' }, { id: 'f2', nom: '', tipus: 'totp', estat: 'pendent' }];
    expect(await executaCas(llista, { llistaFactors: async () => bons }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(llista, { llistaFactors: async () => [] }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(llista, { llistaFactors: async () => [{ id: 'f1', nom: 'Mòbil', tipus: 'sms', estat: 'actiu' }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['el factor f1 no és totp', 'el factor f1 té estat "actiu"'] });
    expect((await executaCas(llista, { llistaFactors: async () => null }, ctx())).estat).toBe('falla');
  });

  test('Onada 11 · inscriure, reptar, verificar o retirar han de rebutjar amb code; resoldre o rebutjar sense code és una falla', async () => {
    const crides = [];
    const rebutja = async (...args) => { crides.push(args); throw Object.assign(new Error('No disponible.'), { code: 'no-disponible' }); };
    for (const metode of ['inscriuFactor', 'reptaFactor', 'verificaFactor', 'retiraFactor']) {
      const c = cas(metode);
      expect(c, metode).toMatchObject({ capacitat: 'segonFactor', espera: 'rebutja', escriu: false });
      expect(await executaCas(c, { [metode]: rebutja }, ctx()), metode).toMatchObject({ estat: 'ok', falles: [] });
      expect(await executaCas(c, { [metode]: async () => ({ id: 'f1' }) }, ctx()), metode).toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
      const senseCodi = await executaCas(c, { [metode]: async () => { throw new Error('Sense codi'); } }, ctx());
      expect(senseCodi.falles[0], metode).toMatch(/^havia de rebutjar amb un Error amb code/);
      expect(await executaCas(c, {}, ctx()), metode).toMatchObject({ estat: 'omés', motiu: 'capacitat segonFactor absent' });
    }
    expect(crides).toEqual([
      ['Conformitat', { dataMode: 'seed' }],
      ['conformitat-sense-factor', { dataMode: 'seed' }],
      [{ factorId: 'conformitat-sense-factor', repteId: 'conformitat-sense-repte', codi: '000000' }, { dataMode: 'seed' }],
      ['conformitat-sense-factor', { dataMode: 'seed' }]
    ]);
    expect(CAPACITATS.segonFactor).toEqual(['llistaFactors', 'inscriuFactor', 'reptaFactor', 'verificaFactor', 'retiraFactor']);
  });

  test('Onada 11 · desar o llegir l’historial sense el segon factor és conforme amb cal-segon-factor o sense-sessio; un altre code és una falla', async () => {
    for (const [metode, args] of [['adminDesaPersonalitzacio', [{ clau: 'taxonomia', payload: { categories: [] }, versio: null }, { dataMode: 'seed' }]],
      ['adminHistorialPersonalitzacio', ['taxonomia', { dataMode: 'seed' }]]]) {
      const c = cas(metode);
      expect(c, metode).toMatchObject({ capacitat: 'personalitzacio', espera: 'rebutja', escriu: false });
      const crides = [];
      const amb = (code) => async (...rebuts) => { crides.push(rebuts); throw Object.assign(new Error('Cal confirmar el segon factor per a desar.'), { code }); };
      expect(await executaCas(c, { [metode]: amb('cal-segon-factor') }, ctx()), metode).toMatchObject({ estat: 'ok', falles: [] });
      expect(await executaCas(c, { [metode]: amb('sense-sessio') }, ctx()), metode).toMatchObject({ estat: 'ok', falles: [] });
      expect(crides).toEqual([args, args]);
      expect(await executaCas(c, { [metode]: amb('desconegut') }, ctx()), metode)
        .toMatchObject({ estat: 'falla', falles: ['el code havia de ser cal-segon-factor o sense-sessio i és "desconegut"'] });
      expect(await executaCas(c, { [metode]: async () => ({ clau: 'taxonomia', payload: {}, versio: 1 }) }, ctx()), metode)
        .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
      expect(await executaCas(c, {}, ctx()), metode).toMatchObject({ estat: 'omés', motiu: 'capacitat personalitzacio absent' });
    }
    expect(CAPACITATS.personalitzacio).toEqual(['adminDesaPersonalitzacio', 'adminHistorialPersonalitzacio']);
  });

  test('Onada 11 · loadCoreContent conforme sense personalitzacio o amb null i { payload, versio } per clau; una forma trencada és una falla', async () => {
    const c = { ...ctx(), ownerUserId: 'u' };
    const base = { towns: [], agents: [], pages: [], pageCopy: {} };
    for (const personalitzacio of [undefined, { taxonomia: null, estil: null }, { taxonomia: { payload: { categories: [] }, versio: 2 }, estil: null }]) {
      expect(await executaCas(cas('loadCoreContent'), { loadCoreContent: async () => ({ ...base, personalitzacio }) }, c), JSON.stringify(personalitzacio))
        .toMatchObject({ estat: 'ok', falles: [] });
    }
    const amb = (personalitzacio) => executaCas(cas('loadCoreContent'), { loadCoreContent: async () => ({ ...base, personalitzacio }) }, c);
    expect(await amb([])).toMatchObject({ estat: 'falla', falles: ['personalitzacio havia de ser un objecte i és array'] });
    expect(await amb({ taxonomia: 'x', estil: null })).toMatchObject({ estat: 'falla', falles: ['personalitzacio.taxonomia havia de ser null o { payload, versio } i és string'] });
    expect(await amb({ taxonomia: null, estil: { payload: [], versio: 'v1' } })).toMatchObject({ estat: 'falla',
      falles: ['personalitzacio.estil.payload havia de ser un objecte', 'personalitzacio.estil.versio havia de ser un enter'] });
  });

  test('el temps real sense canal és vàlid i el desat passa al cas següent', async () => {
    const c = { ...ctx(), filId: 'f1' };
    const noop = { subscribeToXat: async () => ({ subscription: null, error: null }), unsubscribeFromXat: async () => {} };
    expect((await executaCas(cas('subscribeToXat'), noop, c)).estat).toBe('ok');
    expect(c.subscrit).toBe(true);
    expect((await executaCas(cas('unsubscribeFromXat'), noop, c)).estat).toBe('ok');
  });

  test('un error del canal avisat pel callback després de subscriure és una falla en tancar-lo', async () => {
    const c = { ...ctx(), filId: 'f1' };
    let avisa = null;
    const canal = {
      subscribeToXat: async (_filId, callback) => { avisa = callback; return { subscription: 'canal', error: null }; },
      unsubscribeFromXat: async () => {}
    };
    expect((await executaCas(cas('subscribeToXat'), canal, c)).estat).toBe('ok');
    avisa(null, { tipus: 'nous', filId: 'f1', seq: 3 });
    avisa(new Error('CHANNEL_ERROR'), null);
    expect(await executaCas(cas('unsubscribeFromXat'), canal, c))
      .toMatchObject({ estat: 'falla', falles: ["el canal ha avisat d'un error: CHANNEL_ERROR"] });
  });
});

/* ── T6b (IDEA-14; decisió del Mestre, 261024) · Els seguiments (capacitat
   'seguiments'): cap cas no escriu, i el kit veu una forma mal feta. ── */
describe('T6b · els casos de seguiments', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' } });

  test('cobrixen els cinc mètodes de la capacitat, sense escriure', () => {
    const casos = CASOS.filter((c) => c.capacitat === 'seguiments');
    expect([...new Set(casos.map((c) => c.metode))].sort()).toEqual([...CAPACITATS.seguiments].sort());
    expect(casos.every((c) => c.escriu === false)).toBe(true);
    for (const metode of CAPACITATS.seguiments) expect(metodesSenseCas()).not.toContain(metode);
  });

  test('estatSeguiment conforme amb { seguint: false, creatAl: null }; un seguiment inventat o una forma trencada és una falla', async () => {
    const estat = cas('estatSeguiment');
    const crides = [];
    expect(await executaCas(estat, { estatSeguiment: async (...args) => { crides.push(args); return { seguint: false, creatAl: null }; } }, ctx()))
      .toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([[{ tipus: 'persona', id: '00000000-0000-4000-8000-00000000c0f0' }, { dataMode: 'seed' }]]);
    expect(await executaCas(estat, { estatSeguiment: async () => ({ seguint: true, creatAl: '2026-10-24T12:00:00Z' }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['seguint havia de ser false i és true', 'creatAl havia de ser null i és "2026-10-24T12:00:00Z"'] });
    expect((await executaCas(estat, { estatSeguiment: async () => null }, ctx())).estat).toBe('falla');
  });

  test('les llistes: conformes buides o ben formades; un tipus, un id o un nom estranys són una falla', async () => {
    const bona = [{ tipus: 'entitat', id: 'e1', nom: 'Forn', creatAl: '2026-10-24T12:00:00Z' }, { tipus: 'persona', id: 'p1', nom: null, creatAl: null }];
    expect(await executaCas(cas('elsMeusSeguiments'), { elsMeusSeguiments: async () => bona }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(cas('elsMeusSeguiments'), { elsMeusSeguiments: async () => [{ tipus: 'ia', id: 'x', nom: 'IAIA', creatAl: null }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un seguiment té tipus "ia"'] });
    const qui = cas('quiEmSegueix', 'quiEmSegueix({}, config)');
    expect(await executaCas(qui, { quiEmSegueix: async () => [] }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(qui, { quiEmSegueix: async () => [{ tipus: 'persona', id: '', nom: 7, creatAl: 3 }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un seguidor sense id de text', 'el seguidor  té un nom que no és text ni null', 'el seguidor  té un creatAl que no és text ni null'] });
  });

  /* C0200-01 (auditoria Codex 261025_0200) · Les dues files de la
     reproducció de Codex, que el kit donava per conformes. */
  test('quiEmSegueix: un seguidor persona o entitat és conforme; sense tipus o amb un tipus estrany és una falla', async () => {
    const qui = cas('quiEmSegueix', 'quiEmSegueix({}, config)');
    expect(qui.titol).toContain("tipus: 'persona' | 'entitat'");
    const bona = [{ tipus: 'entitat', id: 'e1', nom: 'Forn', creatAl: null }, { tipus: 'persona', id: 'p1', nom: 'Pepa', creatAl: '2026-10-24T12:00:00Z' }];
    expect(await executaCas(qui, { quiEmSegueix: async () => bona }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(qui, { quiEmSegueix: async () => [{ id: 'e1', nom: 'Forn', creatAl: null }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un seguidor té tipus undefined'] });
    expect(await executaCas(qui, { quiEmSegueix: async () => [{ id: 'e1', nom: 'Forn', creatAl: null, tipus: 'ia' }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un seguidor té tipus "ia"'] });
    expect(await executaCas(qui, { quiEmSegueix: async () => [{ id: 'e1', nom: 'Forn', creatAl: null, tipus: null }, ...bona] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un seguidor té tipus null'] });
  });

  test('els rebuigs: segueix i deixaDeSeguir amb SDP-SEG-001; una entitat que no existix, amb un code', async () => {
    const amb = (code) => async () => { throw Object.assign(new Error('No.'), { code }); };
    expect(await executaCas(cas('segueix'), { segueix: amb('SDP-SEG-001') }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(cas('segueix'), { segueix: amb('SDP-SEG-002') }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['el code havia de ser SDP-SEG-001 i és "SDP-SEG-002"'] });
    expect(await executaCas(cas('deixaDeSeguir'), { deixaDeSeguir: async () => ({ seguint: false }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    const entitat = cas('quiEmSegueix', 'no existix');
    expect(await executaCas(entitat, { quiEmSegueix: amb('SDP-SEG-005') }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(entitat, { quiEmSegueix: async () => [] }, ctx())).toMatchObject({ estat: 'falla' });
    expect(await executaCas(cas('segueix'), {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat seguiments absent' });
  });

  /* IDEA-22 (pla 261025_0045, T5; Directiva del Mestre 261025) · Connectar com una entitat que no administres. */
  test('segueix amb un com que no administres: SDP-SEG-007, amb el com i el seguit de conformitat; un altre codi o resoldre és una falla', async () => {
    const amb = (code) => async () => { throw Object.assign(new Error('No.'), { code }); };
    const com = cas('segueix', 'SDP-SEG-007');
    expect(com).toBeTruthy();
    expect(com.escriu).toBe(false);
    const crides = [];
    const adaptador = { segueix: async (...args) => { crides.push(args); throw Object.assign(new Error('No.'), { code: 'SDP-SEG-007' }); } };
    expect(await executaCas(com, adaptador, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([[{ tipus: 'persona', id: '00000000-0000-4000-8000-00000000c0f0', com: '00000000-0000-4000-8000-00000000c0f1' }, { dataMode: 'seed' }]]);
    expect(await executaCas(com, { segueix: amb('SDP-SEG-002') }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['el code havia de ser SDP-SEG-007 i és "SDP-SEG-002"'] });
    expect(await executaCas(com, { segueix: async () => ({ seguint: true, creatAl: null, nou: true, primer: true }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    /* El primer cas de segueix continua sent el de SDP-SEG-001. */
    expect(cas('segueix').titol).toContain('SDP-SEG-001');
  });
});

/* ── IDEA-22, punt 2 (Directiva del Mestre; pla 261025_0200) · La titular
   que ha triat mostrar-se (capacitat 'titularPublic') i la seua tria
   ('consentimentTitular'): cap cas no escriu, i el kit veu un correu o un
   rol que no hi havien de ser. ── */
describe('IDEA-22 · els casos de la titular', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' } });
  const amb = (code) => async () => { throw Object.assign(new Error('No.'), { code }); };

  test('cobrixen els mètodes de les dues capacitats, sense escriure', () => {
    for (const capacitat of ['titularPublic', 'consentimentTitular']) {
      const casos = CASOS.filter((c) => c.capacitat === capacitat);
      expect([...new Set(casos.map((c) => c.metode))].sort(), capacitat).toEqual([...CAPACITATS[capacitat]].sort());
      expect(casos.every((c) => c.escriu === false), capacitat).toBe(true);
    }
  });

  test('d’una organització que no existix, null; una persona inventada és una falla', async () => {
    const absent = cas('loadTitularPublic', 'no existix');
    const crides = [];
    expect(await executaCas(absent, { loadTitularPublic: async (...args) => { crides.push(args); return null; } }, ctx()))
      .toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toEqual([['00000000-0000-4000-8000-00000000c0f1', { dataMode: 'seed' }]]);
    expect((await executaCas(absent, { loadTitularPublic: async () => ({ tipus: 'persona', id: 'p', nom: 'Pepa', avatar: '' }) }, ctx())).estat).toBe('falla');
  });

  test('d’una organització pública: null o una persona amb { tipus, id, nom, avatar }, mai cap correu ni cap rol', async () => {
    const publica = cas('loadTitularPublic', 'pública');
    expect(publica.requerix).toEqual(['orgPublica']);
    expect(await executaCas(publica, { loadTitularPublic: async () => null }, ctx()))
      .toMatchObject({ estat: 'omés' });
    const c = { ...ctx(), orgPublica: 'org-1' };
    expect(await executaCas(publica, { loadTitularPublic: async () => null }, c)).toMatchObject({ estat: 'ok' });
    expect(await executaCas(publica, { loadTitularPublic: async () => ({ tipus: 'persona', id: 'p1', nom: 'Pepa', avatar: '' }) }, c))
      .toMatchObject({ estat: 'ok', falles: [] });
    expect(await executaCas(publica, {
      loadTitularPublic: async () => ({ tipus: 'persona', id: 'p1', nom: 'Pepa', avatar: '', email: 'pepa@poble.invalid', role: 'owner' })
    }, c)).toMatchObject({ estat: 'falla', falles: ['la titular porta un correu (email)', 'la titular porta un rol (role)'] });
    expect(await executaCas(publica, { loadTitularPublic: async () => ({ tipus: 'entitat', id: '', nom: '', avatar: null }) }, c))
      .toMatchObject({ estat: 'falla', falles: ['la titular té tipus "entitat"', 'la titular no té id de text', 'la titular no té nom', 'l’avatar de la titular no és text'] });
  });

  /* P1-13 · C11-05 (261028) · Cap camp de correu al llistat del directori, tampoc la columna nova correu_public. */
  test('el directori amb qualsevol camp de correu és una falla, també correu_public', async () => {
    const directori = cas('listPublicOrganizations', 'sense correu');
    for (const camp of ['contact_email', 'public_email', 'correu_public', 'email', 'correu']) {
      const fila = { id: 'org-1', name: 'Forn', [camp]: camp === 'public_email' ? true : 'forn@poble.invalid' };
      expect(await executaCas(directori, { listPublicOrganizations: async () => [fila] }, ctx()), camp)
        .toMatchObject({ estat: 'falla', falles: ['la fila org-1 porta un correu'] });
    }
  });

  /* R22.1 · hero_video_url, opcional: absent, null o un text; res més. */
  test('el directori admet hero_video_url absent, null o text, i res més', async () => {
    const directori = cas('listPublicOrganizations', 'sense correu');
    for (const fila of [{ id: 'org-1', name: 'Forn' }, { id: 'org-1', name: 'Forn', hero_video_url: null },
      { id: 'org-1', name: 'Forn', hero_video_url: 'https://socdepoble.org/media/forn.mp4' }]) {
      expect(await executaCas(directori, { listPublicOrganizations: async () => [fila] }, ctx()), JSON.stringify(fila)).toMatchObject({ estat: 'ok' });
    }
    for (const valor of [42, { url: 'x' }, true]) {
      expect(await executaCas(directori, { listPublicOrganizations: async () => [{ id: 'org-1', name: 'Forn', hero_video_url: valor }] }, ctx()), String(valor))
        .toMatchObject({ estat: 'falla', falles: ['la fila org-1 porta un hero_video_url que no és text ni null'] });
    }
  });

  test('el directori deixa al context una organització pública per a la titular', async () => {
    const c = ctx();
    const directori = cas('listPublicOrganizations', 'sense correu');
    expect(await executaCas(directori, { listPublicOrganizations: async () => [{ id: 'org-1', name: 'Forn' }] }, c)).toMatchObject({ estat: 'ok' });
    expect(c.orgPublica).toBe('org-1');
  });

  test('la tria: estat d’una organització que no existix rebutja amb code; marcar un valor que no és booleà, SDP-TIT-002', async () => {
    const estat = cas('estatTitularPublic');
    expect(await executaCas(estat, { estatTitularPublic: amb('SDP-TIT-001') }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(estat, { estatTitularPublic: async () => ({ titularPublic: false }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    const invalida = cas('marcaTitularPublic', 'SDP-TIT-002');
    const crides = [];
    expect(await executaCas(invalida, { marcaTitularPublic: async (...args) => { crides.push(args); throw Object.assign(new Error('No.'), { code: 'SDP-TIT-002' }); } }, ctx()))
      .toMatchObject({ estat: 'ok' });
    expect(crides).toEqual([['00000000-0000-4000-8000-00000000c0f1', 'sí', { dataMode: 'seed' }]]);
    expect(await executaCas(invalida, { marcaTitularPublic: amb('SDP-TIT-001') }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['el code havia de ser SDP-TIT-002 i és "SDP-TIT-001"'] });
    const absent = cas('marcaTitularPublic', 'no existix');
    expect(await executaCas(absent, { marcaTitularPublic: amb('SDP-TIT-001') }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(absent, { marcaTitularPublic: async () => ({ titularPublic: true }) }, ctx())).toMatchObject({ estat: 'falla' });
  });
});

/* P1-27 (guàrdia nocturna 261030, Fase 3, P1Y) · Cinc mètodes que cap cas no
   provava ja en tenen un: els membres (desa i lleva), el contacte d'una
   organització (llig i desa) i la recuperació de contrasenya. Tots rebutgen
   amb code abans d'escriure res; un adaptador que resol, o que rebutja sense
   code, és una falla. El deute del kit baixa d'eixos cinc. */
describe('P1-27 · els casos nous del kit', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' }, escriptures: true });
  const NOUS = Object.freeze([
    ['desaMembreOrganitzacio', 'membresOrganitzacio'],
    ['llevaMembreOrganitzacio', 'membresOrganitzacio'],
    ['llegeixContacteOrganitzacio', 'contacteOrganitzacio'],
    ['desaContacteOrganitzacio', 'contacteOrganitzacio'],
    ['demanaRecuperacioContrasenya', 'recuperacioContrasenya']
  ]);
  const ambCode = (code) => async () => { throw Object.assign(new Error('No.'), { code }); };

  test('cada mètode té el seu cas, a la seua capacitat, i ja no és al deute', () => {
    const sense = metodesSenseCas();
    for (const [metode, capacitat] of NOUS) {
      const c = cas(metode);
      expect(c, metode).toBeTruthy();
      expect([c.capacitat, c.espera, Boolean(c.escriu)], metode).toEqual([capacitat, 'rebutja', false]);
      expect(sense, metode).not.toContain(metode);
    }
  });

  test.each(NOUS)('%s: un rebuig amb code és conforme; resoldre o rebutjar sense code, una falla', async (metode) => {
    const c = cas(metode);
    expect(await executaCas(c, { [metode]: ambCode('SDP-PROVA') }, ctx())).toMatchObject({ estat: 'ok' });
    expect(await executaCas(c, { [metode]: async () => ({ fet: true }) }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    expect(await executaCas(c, { [metode]: async () => { throw new Error('sense code'); } }, ctx())).toMatchObject({ estat: 'falla' });
    // Sense el mètode, la capacitat és absent: s'omet, no falla.
    expect(await executaCas(c, {}, ctx())).toMatchObject({ estat: 'omés' });
  });

  test('els arguments: res que existisca ni cap correu vàlid', () => {
    const c = ctx();
    expect(cas('desaMembreOrganitzacio').arguments(c)).toEqual(['conformitat-sense-organitzacio', { tipus: 'persona', id: 'conformitat-sense-persona', rol: 'member' }, c.config]);
    expect(cas('llevaMembreOrganitzacio').arguments(c)).toEqual(['conformitat-sense-organitzacio', { tipus: 'persona', id: 'conformitat-sense-persona' }, c.config]);
    expect(cas('desaContacteOrganitzacio').arguments(c)[1]).toEqual({ correu: 'no és cap correu', public: true });
    expect(cas('demanaRecuperacioContrasenya').arguments(c)).toEqual(['', c.config]);
  });
});

/* T2 · D04/D10 (assalt 261101) · Les dades obertes i la seua restauració. */
describe('T2 · els casos de les dades obertes', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' } });
  const llegix = () => cas('llegixDadesObertes');
  const restaura = () => cas('restauraDadesObertes');
  const amb = (valor) => ({ llegixDadesObertes: async () => valor });

  test('cobrixen les dues capacitats (la lectura i el lot invàlid, sense escriure) i ja no són al deute', () => {
    expect(llegix()).toMatchObject({ capacitat: 'dadesObertes', espera: 'resol', escriu: false });
    expect(restaura()).toMatchObject({ capacitat: 'restauracioDadesObertes', espera: 'rebutja', escriu: false });
    expect(CAPACITATS.dadesObertes).toEqual(['llegixDadesObertes']);
    expect(CAPACITATS.restauracioDadesObertes).toEqual(['restauraDadesObertes']);
    expect(metodesSenseCas()).not.toContain('llegixDadesObertes');
    expect(metodesSenseCas()).not.toContain('restauraDadesObertes');
  });

  test('llegixDadesObertes: null (sense font) i [] (buida) són conformes, amb el poble de conformitat', async () => {
    const crides = [];
    const adaptador = { llegixDadesObertes: async (...args) => { crides.push(args); return { noticies: [], agenda: [{ id: 'a' }], memoria: null, memoriaOral: null }; } };
    expect(await executaCas(llegix(), adaptador, ctx())).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides[0]).toEqual([{ poble: { slug: 'poble-de-conformitat-que-no-existix', nom: 'Poble de conformitat que no existix' } }, { dataMode: 'seed' }]);
    expect(await executaCas(llegix(), amb({ noticies: null, agenda: null, memoria: null, memoriaOral: null }), ctx())).toMatchObject({ estat: 'ok' });
  });

  test('llegixDadesObertes: una clau absent, una llista sense id, una persona propietària o un correu són una falla', async () => {
    expect(await executaCas(llegix(), amb({ noticies: [], agenda: [], memoria: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['falta la col·lecció memoriaOral'] });
    expect(await executaCas(llegix(), amb({ noticies: [{ title: 'sense id' }], agenda: [], memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['noticies té elements sense id'] });
    expect(await executaCas(llegix(), amb({ noticies: [{ id: 'v', owner_user_id: null }], agenda: [], memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['noticies: la fila v és d’una persona propietària'] });
    expect(await executaCas(llegix(), amb({ noticies: [], agenda: [{ id: 'f', correu_public: 'x@poble.invalid' }], memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['agenda: la fila f porta un correu'] });
    expect(await executaCas(llegix(), amb({ noticies: 'res', agenda: [], memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: ['noticies havia de ser una llista i és string'] });
    expect(await executaCas(llegix(), amb([]), ctx())).toMatchObject({ estat: 'falla', falles: ['havia de ser un objecte i és array'] });
    expect(await executaCas(llegix(), {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat dadesObertes absent' });
  });

  test('restauraDadesObertes: un TypeError és conforme; resoldre o un altre error, una falla; el lot no porta municipi', async () => {
    const c = ctx();
    const [lot] = restaura().arguments(c);
    expect(Object.hasOwn(lot, 'municipi')).toBe(false);
    expect(await executaCas(restaura(), { restauraDadesObertes: async () => { throw new TypeError('sense municipi'); } }, c)).toMatchObject({ estat: 'ok' });
    expect(await executaCas(restaura(), { restauraDadesObertes: async () => ({ creats: {}, actualitzats: {}, iguals: {} }) }, c))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    expect(await executaCas(restaura(), { restauraDadesObertes: async () => { throw new Error('genèric'); } }, c))
      .toMatchObject({ estat: 'falla', falles: ['havia de rebutjar amb un TypeError: Error'] });
    expect(await executaCas(restaura(), {}, c)).toMatchObject({ estat: 'omés', motiu: 'capacitat restauracioDadesObertes absent' });
  });

  test('Gauntlet D-04 · llegixDadesObertes: una llista per damunt de LIMIT_DADES_OBERTES és una falla; el sostre just, no', async () => {
    const files = (n) => Array.from({ length: n }, (_, i) => ({ id: `n-${i}` }));
    expect(await executaCas(llegix(), amb({ noticies: files(LIMIT_DADES_OBERTES + 1), agenda: [], memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'falla', falles: [`noticies passa de ${LIMIT_DADES_OBERTES} elements`] });
    expect(await executaCas(llegix(), amb({ noticies: [], agenda: files(LIMIT_DADES_OBERTES), memoria: null, memoriaOral: null }), ctx()))
      .toMatchObject({ estat: 'ok', falles: [] });
  });

  test('Gauntlet D-01 · el conflicte: escriu, demana l’entitat del directori i només val el codi conflicte-identificador', async () => {
    const conflicte = cas('restauraDadesObertes', 'conflicte-identificador');
    expect(conflicte).toMatchObject({ capacitat: 'restauracioDadesObertes', espera: 'rebutja', escriu: true, requerix: ['orgPublica'] });
    // Sense escriptures, o sense l'entitat que ha deixat el directori, no corre.
    const rebutja = async () => { throw Object.assign(new Error('ja és d’un altre poble'), { code: 'conflicte-identificador' }); };
    expect(await executaCas(conflicte, { restauraDadesObertes: rebutja }, ctx())).toMatchObject({ estat: 'omés', motiu: 'escriptura no demanada' });
    const c = contextDeConformitat({ config: { dataMode: 'seed' }, escriptures: true });
    expect(await executaCas(conflicte, { restauraDadesObertes: rebutja }, c)).toMatchObject({ estat: 'omés', motiu: "sense orgPublica (un cas anterior no l'ha deixat)" });
    c.orgPublica = 'org-del-directori';
    // El lot és del poble de conformitat i porta l'id de l'entitat del directori.
    const [lot] = conflicte.arguments(c);
    expect(lot).toMatchObject({ municipi: { slug: 'poble-de-conformitat-que-no-existix', nom: 'Poble de conformitat que no existix' },
      entitats: [{ id: 'org-del-directori', town_name: 'Poble de conformitat que no existix', visibility: 'public' }] });
    expect(await executaCas(conflicte, { restauraDadesObertes: rebutja }, c)).toMatchObject({ estat: 'ok', falles: [] });
    // Un adaptador que se la queda (resol), o que rebutja per un altre motiu, falla.
    expect(await executaCas(conflicte, { restauraDadesObertes: async () => ({ creats: {}, actualitzats: {}, iguals: {} }) }, c))
      .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
    const senseCodi = async () => { throw Object.assign(new Error('no administres el node'), { code: 'sense-permis' }); };
    expect(await executaCas(conflicte, { restauraDadesObertes: senseCodi }, c))
      .toMatchObject({ estat: 'falla', falles: ['havia de rebutjar amb el codi conflicte-identificador: sense-permis'] });
    expect(await executaCas(conflicte, { restauraDadesObertes: async () => { throw new TypeError('lot'); } }, c))
      .toMatchObject({ estat: 'falla', falles: ['havia de rebutjar amb el codi conflicte-identificador: TypeError'] });
  });
});

/* IDEA-24 (marató 261101_2143, B4) · Els dos casos de la transferència de la
   propietat: a la seua capacitat, sense escriure; un èxit o un rebuig sense
   code són una falla. Els arguments no tenen res que existisca. */
describe('IDEA-24 · els casos de la transferència de la propietat', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' }, escriptures: true });
  const casos = () => CASOS.filter((c) => c.metode === 'transfereixPropietatOrganitzacio');
  const ambCode = (code) => async () => { throw Object.assign(new Error('No.'), { code }); };

  test('dos casos a la capacitat transferenciaPropietat, que no escriuen; el mètode ja no és al deute', () => {
    expect(casos().map((c) => [c.capacitat, c.espera, Boolean(c.escriu)])).toEqual([
      ['transferenciaPropietat', 'rebutja', false],
      ['transferenciaPropietat', 'rebutja', false]
    ]);
    expect(CAPACITATS.transferenciaPropietat).toEqual(['transfereixPropietatOrganitzacio']);
    expect(metodesSenseCas()).not.toContain('transfereixPropietatOrganitzacio');
  });

  test('els arguments: cap organització ni persona que existisca; la segona destinatària és una organització', () => {
    const c = ctx();
    expect(casos().map((cas) => cas.arguments(c))).toEqual([
      ['conformitat-sense-organitzacio', { tipus: 'persona', id: 'conformitat-sense-persona' }, c.config],
      ['conformitat-sense-organitzacio', { tipus: 'organitzacio', id: 'conformitat-sense-organitzacio-2' }, c.config]
    ]);
  });

  test('un rebuig amb code és conforme; resoldre o rebutjar sense code, una falla; sense el mètode, s’omet', async () => {
    for (const c of casos()) {
      expect(await executaCas(c, { transfereixPropietatOrganitzacio: ambCode('SDP-ORGMEM-002') }, ctx())).toMatchObject({ estat: 'ok' });
      expect(await executaCas(c, { transfereixPropietatOrganitzacio: async () => ({ organizationId: 'o', anticOwnerId: 'a', nouOwnerId: 'b' }) }, ctx()))
        .toMatchObject({ estat: 'falla', falles: ['ha resolt i havia de rebutjar'] });
      expect(await executaCas(c, { transfereixPropietatOrganitzacio: async () => { throw new Error('sense code'); } }, ctx()))
        .toMatchObject({ estat: 'falla' });
      expect(await executaCas(c, {}, ctx())).toMatchObject({ estat: 'omés', motiu: 'capacitat transferenciaPropietat absent' });
    }
  });
});

/* FEDI-17 · Cada cas additiu s'executa de veritat. Els mutants han de caure
   pel domini o DTO; no basta haver afegit el nom al cens. */
describe('FEDI-17 · 120 operacions i refutacions semàntiques', () => {
  // Historic FEDI-17 cohort stays intact; the two additive C6 cases have
  // their own semantic refutations below and execute in the same real runner.
  // IDEA-365 (C26-1 #12) afig un cas propi dins del bloc de publicació; té les seues refutacions més avall.
  const nous = CASOS.filter(c => !c.titol.startsWith('C6:') && !c.titol.startsWith('IDEA-365:')).slice(99, 172);
  const context = () => Object.assign(contextDeConformitat({
    config: Object.freeze({ dataMode: 'remote', tenantId: 'tenant-de-prova' }), escriptures: true,
    escenaris: { compteOperatiu: true, compteModeProva: true, compteSenseSessio: true, publicacioOperativa: true,
      credencialsDeProva: true, contrasenyaLocal: true, transportXifrat: true, destinatariDirecte: 'veina' }
  }), { ownerUserId: 'persona', filId: 'fil', filEscrivible: 'fil', filDirecte: 'directe' });
  const instant = '2026-10-07T10:00:00Z';
  const acte = accio => ({ tipus: 'analitica', accio, versio: accio === 'accepta' ? 'conformitat-v1' : null, al: instant });
  const missatge = (id, seq, text) => ({ id, seq, filId: 'fil', text, tipus: 'text' });
  const baixa = { demanada: false, demanadaAl: null, purgaPrevistaAl: null };
  function valorBo(c, ctx) {
    if (c.espera === 'rebutja') {
      if (c.requerix.includes('compteSenseSessio')) return new Error('Cal iniciar sessió.');
      const code = c.metode === 'updateProfile' ? 'SDP-USER-001' : c.metode === 'reclamaOrganitzacio' ? 'SDP-CLAIM-001'
        : c.capacitat === 'segonFactor' ? 'no-disponible' : ['clausXat', 'xatMultimediaXifrat'].includes(c.capacitat) ? 'sense-capacitat' : 'mode-local';
      if (c.metode === 'updateOrganization') return new Error('Cap camp de l’organització per desar.');
      if (c.metode === 'updateAgent') return Object.assign(new Error('Sense permís'), { status: 403 });
      return Object.assign(new Error('Rebuig de domini'), { code });
    }
    if (c.titol.includes('transport opac')) {
      const valors = {
        publicaIdentitatXat: 'kid-opac',
        laMevaIdentitatXat: [{ usuariId: 'persona', kid: 'kid-opac', sigPub: 'sig-opaca', dhPub: 'dh-opaca', declaracio: {}, autofirma: 'firma-opaca' }],
        desaFraseXat: true, desaLlibretaXat: 1,
        laMevaLlibretaXat: { kid: 'kid-opac', comptador: 1, iv: 'iv-opac', ct: 'ct-opac', firma: 'firma-opaca' },
        estatXifratXat: [{ filId: 'fil', epoca: 1, e2eeDesDeSeq: 3 }],
        epoquesDelFilXat: [{ epoca: 1, autorId: 'persona', declaracio: {}, firma: 'firma-opaca' }],
        sobresMeusXat: [{ epoca: 1, receptor: 'persona', kidReceptor: 'kid-opac', enc: 'enc-opac', ct: 'ct-opac' }],
        enviaXifratXat: { ...missatge(ctx.idXifrat, 50, null), xifrat: { ct: 'ct-opac' } }
      };
      return valors[c.metode];
    }
    if (c.metode === 'estatConsentiment') return { versioVigent: 'conformitat-v1', url: null, textSha256: null, calReconsentir: true,
      consentiments: c.titol.includes('revocar') ? [acte('revoca')] : c.titol.includes('registre') ? [acte('accepta')] : [] };
    const valors = {
      appendChatMessages: [missatge('a', 1, 'Conformitat lot 1'), missatge('b', 2, 'Conformitat lot 2')],
      creaFilDirecte: 'directe', loadFils: [{ id: 'directe', tipus: 'directe', altres: [{ id: 'veina' }] }],
      appendSectionSubmissionNetworkOnly: { id: ctx.idPublicacio, ownerUserId: 'persona', authorOrgId: null, sectionId: 'mur', title: 'Publicació de conformitat', description: 'Text del contracte', payload: { categoriesSistema: ['Mur'] } },
      updateUserPassword: true, adoptaSessioExterna: false, refrescaSessio: false,
      loadActesAgenda: [{ id: 'acte', inici: instant, fi: null }], estatBaixa: baixa,
      registraConsentiment: acte('accepta'), revocaConsentiment: undefined, cancelaBaixa: baixa,
      exportaLesMeuesDades: { format: 'socdepoble.exportacio.v1', perfil: { id: 'persona' }, notes: [], consentiments: [acte('accepta'), acte('revoca')] },
      demanaBaixa: { demanada: true, demanadaAl: instant, purgaPrevistaAl: '2026-11-06T10:00:00Z' }, logout: undefined
    };
    return valors[c.metode];
  }

  /* R32.5 · moderacioLssi hi afig una capacitat i tres mètodes opcionals. */
  /* v1.2.25 · Costures 8 i 9 · xatCerca hi afig la 67a capacitat i tres mètodes opcionals (155 → 158), amb un cas cada un. */
  /* v1.2.28 · CX-2 (C3) · perfilsPublics hi afig la 69a capacitat i un mètode opcional (160 → 161), amb tres casos.
     v1.2.28 · C1 (MOD-UGC-02) · denunciesModeracio hi afig la 70a capacitat i un mètode opcional (161 → 162), amb el seu
     cas (integració v1.2.28: després de perfilsPublics). */
  /* v1.2.29 · IDEA-396 (Codex CX-2) · La capacitat modesMenuControl hi afig quatre mètodes opcionals (ordinals 194–197). */
  test('cens exacte del contracte, 32 obligatòries i 166 opcionals; cap nom sense cas', () => {
    expect(CONTRACTE_NUCLI).toHaveLength(32);
    expect(Object.keys(CAPACITATS)).toHaveLength(71);
    expect(Object.values(CAPACITATS).flat()).toHaveLength(166);
    expect(new Set(CASOS.map(c => c.metode))).toEqual(new Set([...CONTRACTE_NUCLI, ...Object.values(CAPACITATS).flat()]));
    expect(metodesSenseCas()).toEqual([]);
  });

  test('els escenaris no poden canviar destinació, escriptures, permisos administratius ni IDs de la passada', () => {
    const config = { dataMode: 'seed' };
    const ctx = contextDeConformitat({ config, escriptures: false, escenaris: {
      config: { dataMode: 'remote' }, escriptures: true, adminMultipobleAutoritzat: true, tenantAdministrat: 'alié',
      ownerUserId: 'intrús', idMissatge: 'fix', compteOperatiu: 'sí', contrasenyaLocal: true
    } });
    expect(ctx.config).toBe(config);
    expect(ctx.escriptures).toBe(false);
    expect(ctx.adminMultipobleAutoritzat).toBe(false);
    expect(ctx.tenantAdministrat).toBeNull();
    expect(ctx.ownerUserId).toBeNull();
    expect(ctx.idMissatge).not.toBe('fix');
    expect(ctx.compteOperatiu).toBe(false);
    expect(ctx.contrasenyaLocal).toBe(true);
  });

  test.each(nous.map((c, i) => [i + 100, c]))('%i · invocació, arguments i mutants de %s', async (_index, c) => {
    const ctx = context();
    const configAbans = structuredClone(ctx.config);
    const esperats = c.arguments(ctx);
    const bo = valorBo(c, ctx);
    const crides = [];
    const adaptador = { [c.metode]: async (...args) => { crides.push(args); if (c.espera === 'rebutja') throw bo; return structuredClone(bo); } };
    expect(await executaCas(c, adaptador, ctx), c.titol).toMatchObject({ estat: 'ok', falles: [] });
    expect(crides).toHaveLength(1);
    expect(crides[0]).toEqual(esperats);
    expect(ctx.config).toEqual(configAbans);
    if (c.metode === 'logout') expect(crides[0]).toEqual([ctx.config, { scope: 'local', abast: 'pestanya' }]);
    else expect(crides[0].at(-1)).toEqual(c.titol.includes('guarda explícita de mode seed') || ['loginWithMagicLink', 'createOrganization'].includes(c.metode)
      ? { ...ctx.config, dataMode: 'seed' } : ctx.config);
    expect((await executaCas(c, {}, context())).estat).toBe(c.capacitat ? 'omés' : 'falla');
    if (c.escriu) {
      const senseOptIn = context(); senseOptIn.escriptures = false;
      expect(await executaCas(c, adaptador, senseOptIn)).toMatchObject({ estat: 'omés', motiu: 'escriptura no demanada' });
      expect(crides).toHaveLength(1);
    }
    if (c.espera === 'rebutja') {
      for (const resolt of [undefined, null, {}, [], true]) {
        expect(await executaCas(c, { [c.metode]: async () => resolt }, context()), c.titol).toMatchObject({ estat: 'falla' });
      }
      for (const error of [new Error('genèric'), Object.assign(new Error('ruta desconeguda'), { code: 'HTTP_404', status: 404 })]) {
        expect(await executaCas(c, { [c.metode]: async () => { throw error; } }, context()), c.titol).toMatchObject({ estat: 'falla' });
      }
    } else {
      let refutats = 0;
      for (const valor of [undefined, null, {}, [], true, 'valor-incorrecte']) {
        if (c.comprova(valor, context()).length === 0) continue;
        expect(await executaCas(c, { [c.metode]: async () => valor }, context()), c.titol).toMatchObject({ estat: 'falla' });
        refutats++;
      }
      expect(refutats, c.titol).toBeGreaterThan(0);
      expect(await executaCas(c, { [c.metode]: async () => { throw new Error('xarxa'); } }, context())).toMatchObject({ estat: 'falla' });
    }
  });

  test('read-after-write detecta no-op de fil, registre i revocació; cap acte duplicat o versió aliena', async () => {
    const ctx = context();
    const fil = nous.find(c => c.metode === 'loadFils');
    expect(await executaCas(fil, { loadFils: async () => [{ id: 'directe', tipus: 'directe', altres: [{ id: 'altra' }] }] }, ctx)).toMatchObject({ estat: 'falla' });
    for (const text of ['registre', 'revocar']) {
      const lectura = nous.find(c => c.metode === 'estatConsentiment' && c.titol.includes(text));
      for (const actes of [[], [acte('accepta'), acte('revoca')], [{ ...acte(text === 'registre' ? 'accepta' : 'revoca'), versio: 'aliena' }]]) {
        expect(await executaCas(lectura, { estatConsentiment: async () => ({ consentiments: actes }) }, ctx)).toMatchObject({ estat: 'falla' });
      }
    }
    const exportacio = nous.find(c => c.metode === 'exportaLesMeuesDades' && c.requerix.includes('compteOperatiu'));
    const bo = valorBo(exportacio, ctx);
    expect(await executaCas(exportacio, { exportaLesMeuesDades: async () => ({ ...bo, perfil: { id: 'altra-persona' } }) }, ctx)).toMatchObject({ estat: 'falla' });
    expect(await executaCas(exportacio, { exportaLesMeuesDades: async () => ({ ...bo, consentiments: [acte('revoca')] }) }, ctx)).toMatchObject({ estat: 'falla' });
  });
});


test('FEDI23 · sis casos nous rebutgen resolucions, errors sense codi i codis aliens', async () => {
  const nous = CASOS.filter(c=>c.capacitat==='connexionsPubliques');
  expect(nous).toHaveLength(6);
  expect(nous.map(c => c.metode)).toEqual(CAPACITATS.connexionsPubliques);
  for (const c of nous) {
    const ctx = contextDeConformitat();
    const bo = { [c.metode]: async () => { throw Object.assign(new Error('Invàlid'), { code: 'SDP-CONN-001' }); } };
    expect(await executaCas(c, bo, ctx)).toMatchObject({ estat: 'ok' });
    for (const mutant of [async () => [], async () => { throw new Error('Sense codi'); }, async () => { throw Object.assign(new Error('Alié'), { code: 'SDP-CONN-002' }); }]) {
      expect(await executaCas(c, { [c.metode]: mutant }, ctx)).toMatchObject({ estat: 'falla' });
    }
  }
});

test('R6 · els quatre serveis opcionals de correu preserven els178 casos i refuten errors o èxits aliens', async () => {
  const nous=CASOS.filter(c=>['verificacioCorreu','recuperacioCorreu'].includes(c.capacitat));
  expect(nous).toHaveLength(4);
  expect(nous.map(c=>c.metode)).toEqual([...CAPACITATS.verificacioCorreu,...CAPACITATS.recuperacioCorreu]);
  for(const c of nous){
    const ctx=contextDeConformitat({config:{backend:'proof-fixture'}}),args=c.arguments(ctx),calls=[];
    expect(args.at(-1)).toBe(ctx.config);
    const good=async(...received)=>{calls.push(received);throw Object.assign(Error('Invalid email proof'),{code:'SDP-CORREU-001'});};
    expect(await executaCas(c,{[c.metode]:good},ctx)).toMatchObject({estat:'ok'});expect(calls).toEqual([args]);
    for(const mutant of[async()=>true,async()=>{throw Error('network');},async()=>{throw Object.assign(Error('Other domain'),{code:'SDP-USER-001'});}])expect(await executaCas(c,{[c.metode]:mutant},ctx)).toMatchObject({estat:'falla'});
    expect(await executaCas(c,{},ctx)).toMatchObject({estat:'omés',motiu:'capacitat '+c.capacitat+' absent'});
  }
});

test('R12 · les capacitats opcionals de carpetes i edició rebutgen abans d’escriure i refuten un mutant resolt',async()=>{
 for(const [metode,good] of [['creaCarpetaNotes',async()=>{throw new TypeError('Nom invàlid');}],['adminActualitzaPublicacioEditorial',async()=>{throw Object.assign(new TypeError('Canvis invàlids'),{code:'editorial-invalid'});}]]){
  const c=CASOS.find(v=>v.metode===metode),ctx=contextDeConformitat();expect(c.escriu).toBe(false);expect(await executaCas(c,{[metode]:good},ctx)).toMatchObject({estat:'ok'});expect(await executaCas(c,{[metode]:async()=>({id:'f-inventat'})},ctx)).toMatchObject({estat:'falla'});expect(await executaCas(c,{},ctx)).toMatchObject({estat:'omés'});
 }
});

describe('R15 · contracte semàntic de sessions i curadoria',()=>{
 const nous=CASOS.filter(c=>c.titol.startsWith('R15:'));
 const id='10000000-0000-4000-8000-000000000001',instant='2026-11-09T14:00:00Z';
 const aportacio={id,titol:'Cultura de prova',autoria:'Informant',poble:'Poble',contingut:'Text',nota:'',estat:'pendent_revisio',creatA:instant};
 const ctx=()=>Object.assign(contextDeConformitat({escriptures:true,escenaris:{sessionsAdminOperatiu:true,sessionsSensePermis:true,curadoriaOperativa:true,curadoriaSensePermis:true}}),{aportacioCulturalId:id});
 const valorBo=c=>c.metode==='adminResumSessionsDispositius'?{consultat_a:instant,camins:['app_ios','web_ios','app_android','web_android','escriptori','altres'].map(cami=>({cami,persones_24h:0,persones_7d:0,persones_14d:0})),total:{persones_24h:0,persones_7d:0,persones_14d:0}}:
 c.metode==='adminLlistaSessionsDispositius'?{consultatA:instant,total:1,files:[{clau:'a'.repeat(32),nom:'Informant',correuMascarat:'s***@example.invalid',cami:'app_ios',sessions:1,activitat:instant}]}:
 c.metode==='estatCuradoriaCultural'?{autenticat:true,potCurar:true,ingestioDisponible:false}:
 c.metode==='llistaAportacionsCulturals'?[aportacio]:{...aportacio,estat:c.metode==='revisaAportacioCultural'?'aprovat':'pendent_revisio'};
 test('cada DTO positiu refuta dades de domini invàlides; un error qualsevol no acredita un rebuig de permisos',async()=>{
  expect(nous).toHaveLength(12);
  for(const c of nous){
   const context=ctx();
   if(c.espera==='rebutja'){
    const error=c.requerix.length?Object.assign(new Error('refús'),{status:403}):new TypeError('invàlid');
    expect(await executaCas(c,{[c.metode]:async()=>{throw error;}},context),c.titol).toMatchObject({estat:'ok'});
    expect(await executaCas(c,{[c.metode]:async()=>{throw Object.assign(new Error('servei absent'),{code:'no-disponible'});}},context),c.titol).toMatchObject({estat:'falla'});
    expect(await executaCas(c,{[c.metode]:async()=>[]},context),c.titol).toMatchObject({estat:'falla'});
   }else{
    expect(await executaCas(c,{[c.metode]:async()=>structuredClone(valorBo(c))},context),c.titol).toMatchObject({estat:'ok'});
    let dolent=structuredClone(valorBo(c));
    if(c.metode==='adminResumSessionsDispositius')dolent.camins[0].persones_24h=1;
    else if(c.metode==='adminLlistaSessionsDispositius')dolent.files[0].access_token='prohibit';
    else if(c.metode==='estatCuradoriaCultural')dolent.ingestioDisponible=true;
    else if(c.metode==='llistaAportacionsCulturals')dolent[0].estat='aprovat_node0';
    else if(c.metode==='enviaAportacioCultural')dolent.estat='aprovat';
    else dolent.id='20000000-0000-4000-8000-000000000002';
    expect(await executaCas(c,{[c.metode]:async()=>dolent},context),c.titol).toMatchObject({estat:'falla'});
   }
  }
 });
 test('SEG-R15b-01: el directori refuta un correu sencer i qualsevol identificador de sessió o de persona',async()=>{
  const c=nous.find(v=>v.metode==='adminLlistaSessionsDispositius'&&v.requerix.includes('sessionsAdminOperatiu'));
  const fila=valorBo(c).files[0];
  for(const dolenta of [{...fila,correuMascarat:'synthetic@example.invalid'},{...fila,sessioId:id},{...fila,usuariId:id},{...fila,clau:id}]){
   expect(await executaCas(c,{[c.metode]:async()=>({consultatA:instant,total:1,files:[dolenta]})},ctx()),JSON.stringify(dolenta)).toMatchObject({estat:'falla'});
  }
  expect(await executaCas(c,{[c.metode]:async()=>({consultatA:instant,total:1,files:[{...fila,correuMascarat:null}]})},ctx())).toMatchObject({estat:'ok'});
 });
});

/* Gauntlet R22 (sql-01) · Un node real amb bloquejos opacs per UUID de
   publicació (2611122200) torna files { tipus: 'publicacio', id, nom: null }:
   el cas de llistaBloquejos no el pot marcar com a no conforme. El doble que
   torna [] no ho veia; ací la fila hi és. Una fila opaca que portara un nom
   o un id que no és UUID continua sent una falla. */
describe('R22 · llistaBloquejos amb un bloqueig opac per publicació', () => {
  const ctx = () => contextDeConformitat({ config: { dataMode: 'seed' } });
  const UUID = '55000000-0000-4000-8000-00000000000a';
  const llista = () => cas('llistaBloquejos');

  test('una fila { tipus: publicacio, id: UUID, nom: null } és conforme, al costat de persona i entitat', async () => {
    expect(llista().titol).toContain("'publicacio'");
    const files = [{ tipus: 'publicacio', id: UUID, nom: null, creatAl: '2026-11-12T22:00:00Z' },
      { tipus: 'persona', id: 'p1', nom: 'Pepa', creatAl: null }, { tipus: 'entitat', id: 'e1', nom: null, creatAl: null }];
    expect(await executaCas(llista(), { llistaBloquejos: async () => files }, ctx())).toMatchObject({ estat: 'ok', falles: [] });
  });

  test('una fila opaca amb nom o sense UUID, o un tipus inventat, és una falla amb el seu motiu', async () => {
    expect(await executaCas(llista(), { llistaBloquejos: async () => [{ tipus: 'publicacio', id: UUID, nom: 'Pepa', creatAl: null }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: [`el bloqueig opac ${UUID} porta un nom: no pot revelar cap identitat`] });
    expect(await executaCas(llista(), { llistaBloquejos: async () => [{ tipus: 'publicacio', id: 'p1', nom: null, creatAl: null }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['el bloqueig opac p1 no té un UUID de publicació'] });
    expect(await executaCas(llista(), { llistaBloquejos: async () => [{ tipus: 'autor', id: UUID, nom: null, creatAl: null }] }, ctx()))
      .toMatchObject({ estat: 'falla', falles: ['un bloqueig té tipus "autor"'] });
  });
});

/* R24 · CODEX-R24-03 · Els tres casos de 'consensIsoglosses' comproven el rebuig d'una entrada
   que el servidor no hauria de rebre mai (pregunta malformada, autoria del client, aportació
   sense consentiment): un TypeError abans de cap efecte. Una resolució o un error de domini
   aliè és una falla; sense la capacitat, el cas s'omet. */
test('R24 · consensIsoglosses: tres casos de rebuig previ, un per mètode, que refuten resolucions i errors aliens', async () => {
  const nous = CASOS.filter(c => c.titol.startsWith('R24:'));
  expect(nous.map(c => c.metode)).toEqual(CAPACITATS.consensIsoglosses);
  for (const c of nous) {
    const ctx = contextDeConformitat({ config: { dataMode: 'remote' } }), args = c.arguments(ctx), crides = [];
    expect(c.capacitat).toBe('consensIsoglosses');
    expect(c.escriu).toBe(false);
    expect(args.at(-1)).toBe(ctx.config);
    const bo = async (...rebuts) => { crides.push(rebuts); throw new TypeError('Entrada invàlida'); };
    expect(await executaCas(c, { [c.metode]: bo }, ctx)).toMatchObject({ estat: 'ok' });
    expect(crides).toEqual([args]);
    for (const mutant of [async () => [], async () => ({ nou: true }), async () => { throw new Error('xarxa'); },
      async () => { throw Object.assign(new Error('servei absent'), { code: 'no-disponible' }); }]) {
      expect(await executaCas(c, { [c.metode]: mutant }, ctx), c.titol).toMatchObject({ estat: 'falla' });
    }
    expect(await executaCas(c, {}, ctx)).toMatchObject({ estat: 'omés', motiu: 'capacitat consensIsoglosses absent' });
  }
});

describe('R32.13 · ACK remot i denúncia diligent amb entrades malformades', () => {
  const methods = [...CAPACITATS.ackCrdtRural, ...CAPACITATS.denunciesDiligents];
  const errorFor = method => method === 'confirmaCapturaCrdtRural'
    ? Object.assign(new Error('Captura invàlida'), { code: 'RURAL_CRDT_INVALID' })
    : method === 'llistaDenunciesDiligents' ? new TypeError('Filtre invàlid')
      : Object.assign(new TypeError('Denúncia invàlida'), { code: 'LSSI_DILIGENT_INVALID' });
  test.each(methods)('%s: arguments, config final, rebuig específic i absència honestos', async method => {
    const c = cas(method), config = Object.freeze({ dataMode: 'remote' });
    const context = contextDeConformitat({ config });
    expect(c).toMatchObject({ espera: 'rebutja', escriu: false, requerix: [] });
    let calls = 0;
    const correct = async (...args) => { calls++; expect(args).toEqual(c.arguments(context)); expect(args.at(-1)).toBe(config); throw errorFor(method); };
    expect(await executaCas(c, { [method]: correct }, context)).toEqual({ estat: 'ok', falles: [], motiu: null });
    expect(calls).toBe(1);
    for (const value of [null, {}, [], true]) expect(await executaCas(c, { [method]: async () => value }, context)).toMatchObject({ estat: 'falla' });
    for (const error of [new Error('Sense tipus ni codi'), Object.assign(new Error('Un altre domini'), { code: 'NO-DISPONIBLE' })])
      expect(await executaCas(c, { [method]: async () => { throw error; } }, context)).toMatchObject({ estat: 'falla' });
    if (method !== 'llistaDenunciesDiligents') {
      expect(await executaCas(c, { [method]: async () => { throw Object.assign(new TypeError('Codi alié'), { code: 'WRONG_DOMAIN' }); } }, context)).toMatchObject({ estat: 'falla' });
    }
    expect(await executaCas(c, {}, context)).toMatchObject({ estat: 'omés', motiu: `capacitat ${c.capacitat} absent` });
  });
  test('els quatre mètodes tenen un cas comú explícit i cap deute nou', () => {
    expect(CASOS.filter(c => c.titol.startsWith('R32.13:')).map(c => c.metode)).toEqual(methods);
    expect(metodesSenseCas()).toEqual([]);
  });
});

describe('C6 · els dos casos comuns de negoci tenen refutacions semàntiques pròpies',()=>{
  const cases=CASOS.filter(c=>c.titol.startsWith('C6:'));
  const context=()=>Object.assign(contextDeConformitat({escriptures:true,escenaris:{compteOperatiu:true}}),{ownerUserId:'persona'});
  const snapshot=()=>({format:'socdepoble.backup.v2',titularId:'persona',tenantId:'tenant',generatAl:'2026-11-23T12:00:00Z',dades:{perfil:{bio:'Prova'},notes:[{id:'n'}],noteFolders:[{id:'f'}],organitzacions:[],patrimoni:[]}});
  function candidate(){return {adaptador:{perfilCopia:'negoci-local',...Object.fromEntries(['llegixCopiaCompte','restauraCopiaCompte','loadNotes','getProfile','listMyOrganizations','llistaRevisionsPatrimoni','destroy'].map(k=>[k,()=>{}]))},restauracio:{durabilitat:'memoria',destinacio:'copia-local-inactiva',actiuModificat:false,creats:{perfil:1,notes:1,noteFolders:1,organitzacions:0,patrimoni:0}}};}
  test('cens complet, sense opt-in no s’invoca i restauració exigeix escriptures',async()=>{
    expect(cases.map(c=>c.metode)).toEqual(['llegixCopiaCompte','restauraCopiaCompte']);
    expect(metodesSenseCas()).toEqual([]);
    for(const c of cases){let calls=0;const a={[c.metode]:()=>{calls++;}};
      expect(await executaCas(c,a,contextDeConformitat())).toMatchObject({estat:'omés'});expect(calls).toBe(0);
    }
    const ctx=context();ctx.copiaCompte=snapshot();ctx.escriptures=false;
    expect(await executaCas(cases[1],{},ctx)).toMatchObject({estat:'omés',motiu:'escriptura no demanada'});
  });
  test('snapshot incomplet o actor alié falla; només forma bona prepara l’entrada restaurable',async()=>{
    const c=cases[0],ctx=context();
    for(const value of [null,{},[],{...snapshot(),titularId:'altra'}, {...snapshot(),dades:{perfil:{},notes:[]}}, {...snapshot(),dades:{...snapshot().dades,patrimoni:[{}]}}])
      expect(await executaCas(c,{llegixCopiaCompte:async()=>value},context())).toMatchObject({estat:'falla'});
    expect(await executaCas(c,{llegixCopiaCompte:async()=>snapshot()},ctx)).toMatchObject({estat:'ok'});expect(ctx.copiaCompte).toEqual(snapshot());
  });
  test('no passa un backend complet, un recompte truncat ni un destí actiu/durable simulat',async()=>{
    const c=cases[1],ctx=context();ctx.copiaCompte=snapshot();
    const complete=candidate();complete.adaptador.loadFils=()=>[];
    const truncated=candidate();truncated.restauracio.creats.notes=0;
    const active=candidate();active.restauracio.actiuModificat=true;
    const durable=candidate();durable.restauracio.durabilitat='remota';
    for(const value of [null,{},complete,truncated,active,durable])expect(await executaCas(c,{restauraCopiaCompte:async()=>value},ctx)).toMatchObject({estat:'falla'});
    const good=candidate();expect(await executaCas(c,{restauraCopiaCompte:async()=>good},ctx)).toMatchObject({estat:'ok'});expect(ctx.candidatNegoci).toBe(good.adaptador);
  });
});

test('C10 · eliminaPerATothom té cas neutral real i no accepta ACK amb input invàlid', async () => {
 const c=CASOS.find(x=>x.metode==='eliminaPerATothom');
 expect(c).toMatchObject({capacitat:'xatAccionsMissatge',espera:'rebutja',escriu:false});
 const ctx=contextDeConformitat();
 expect(await executaCas(c,{eliminaPerATothom:async()=>{throw Object.assign(new Error('invalid'),{code:'XAT_ACCIO_INVALIDA'});}},ctx)).toMatchObject({estat:'ok'});
 for(const api of [async()=>({esborrat:true}),async()=>{throw new Error('sense codi');},async()=>{throw Object.assign(new Error('denied'),{status:403});}])expect(await executaCas(c,{eliminaPerATothom:api},ctx)).toMatchObject({estat:'falla'});
 expect(await executaCas(c,{},ctx)).toMatchObject({estat:'omés'});
});

/* IDEA-365 (regla 1 de les 21:40) · C26-1 #12 (Gauntlet c13) · Cap publicació sense Categoria de Sistema, als
   tres escriptors. El llegat rep Mur (comprovat al cas històric de publicació) i un buidatge explícit es rebutja
   sense publicar (cas nou, fora de la cohort FEDI-17). */
describe('IDEA-365 · C26-1 #12 · el kit exigix com a mínim 1 Categoria de Sistema en publicar', () => {
  const context = () => Object.assign(contextDeConformitat({ config: Object.freeze({ dataMode: 'remote' }), escriptures: true,
    escenaris: { publicacioOperativa: true } }), { ownerUserId: 'persona' });
  const nous = CASOS.filter(c => c.titol.startsWith('IDEA-365:'));
  const llegat = CASOS.find(c => c.titol === 'appendSectionSubmissionNetworkOnly: conserva id, autora, secció i text publicat');
  const senseDesti = () => Object.assign(new TypeError('Cal almenys una Categoria de Sistema vàlida per publicar.'), { codi: 'SDP-TAXONOMIA-DESTI' });

  test('un sol cas nou, d’escriptura, al bloc de publicació i abans de la baixa i el logout del cicle', () => {
    expect(nous.map(c => [c.metode, c.capacitat, c.espera, c.escriu, c.requerix])).toEqual([['appendSectionSubmissionNetworkOnly', null, 'rebutja', true, ['publicacioOperativa']]]);
    expect(CASOS.indexOf(nous[0])).toBe(CASOS.indexOf(llegat) + 3);
    expect(CASOS.indexOf(nous[0])).toBeLessThan(CASOS.findIndex(c => c.metode === 'demanaBaixa'));
    expect(CASOS.indexOf(nous[0])).toBeLessThan(CASOS.findIndex(c => c.metode === 'logout'));
  });

  test('el rebuig porta [] explícit amb un id propi i només accepta SDP-TAXONOMIA-DESTI', async () => {
    const [c] = nous;
    const ctx = context();
    expect(c.arguments(ctx)).toEqual([{ id: ctx.idPublicacioSenseDesti, sectionId: 'mur', title: 'No es publica', description: 'Sense destí',
      payload: { categoriesSistema: [] }, actor: { tipus: 'persona', id: 'persona' } }, ctx.config]);
    expect(ctx.idPublicacioSenseDesti).toMatch(/^[0-9a-f-]{36}$/);
    expect(ctx.idPublicacioSenseDesti).not.toBe(ctx.idPublicacio);
    for (const error of [senseDesti(), Object.assign(new Error('remot'), { code: 'SDP-TAXONOMIA-DESTI', status: 400 })]) {
      expect(await executaCas(c, { [c.metode]: async () => { throw error; } }, context())).toMatchObject({ estat: 'ok', falles: [] });
    }
    for (const error of [new Error('genèric'), Object.assign(new Error('mode'), { code: 'mode-local' }), Object.assign(new Error('ruta desconeguda'), { code: 'HTTP_404', status: 404 }), new Error('Cal iniciar sessió per publicar.'), { codi: 'SDP-TAXONOMIA-DESTI' }]) {
      expect(await executaCas(c, { [c.metode]: async () => { throw error; } }, context()), JSON.stringify(error?.code ?? error?.message ?? error)).toMatchObject({ estat: 'falla' });
    }
    // Un adaptador que repara el buidatge o el desa tal qual publica: cau.
    for (const payload of [{ categoriesSistema: ['Mur'] }, { categoriesSistema: [] }]) {
      expect(await executaCas(c, { [c.metode]: async (s) => ({ ...s, ownerUserId: 'persona', authorOrgId: null, payload }) }, context())).toMatchObject({ estat: 'falla' });
    }
    const senseOptIn = context(); senseOptIn.escriptures = false;
    let crides = 0;
    expect(await executaCas(c, { [c.metode]: async () => { crides++; throw senseDesti(); } }, senseOptIn)).toMatchObject({ estat: 'omés', motiu: 'escriptura no demanada' });
    const senseSessio = context(); senseSessio.publicacioOperativa = false;
    expect(await executaCas(c, { [c.metode]: async () => { crides++; throw senseDesti(); } }, senseSessio)).toMatchObject({ estat: 'omés' });
    expect(crides).toBe(0);
  });

  test('el llegat sense camp només és conforme si l’escriptor hi posa Mur, i cap altra llista', async () => {
    const ctx = context();
    const bo = { id: ctx.idPublicacio, ownerUserId: 'persona', authorOrgId: null, sectionId: 'mur', title: 'Publicació de conformitat', description: 'Text del contracte' };
    expect(llegat.arguments(ctx)[0]).not.toHaveProperty('payload');
    expect(await executaCas(llegat, { [llegat.metode]: async () => ({ ...bo, payload: { categoriesSistema: ['Mur'] } }) }, ctx)).toMatchObject({ estat: 'ok', falles: [] });
    for (const payload of [{}, { categoriesSistema: [] }, { categoriesSistema: ['Sistema'] }, { categoriesSistema: ['Mur', 'Sistema'] }, { categoriesSistema: 'Mur' }]) {
      const resultat = await executaCas(llegat, { [llegat.metode]: async () => ({ ...bo, payload }) }, ctx);
      expect(resultat, JSON.stringify(payload)).toMatchObject({ estat: 'falla', falles: ['IDEA-365: el llegat sense categoriesSistema havia de rebre la categoria Mur'] });
    }
  });
});
