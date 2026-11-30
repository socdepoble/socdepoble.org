import { beforeEach, expect, test, vi } from 'vitest';
/* P0-72 / IDEA-203 (ordre del Mestre, 09-11-2026: «només la IAIA MarIA com a
   IA») · El catàleg de veres ja no porta cap IA fora de la IAIA ni cap
   personatge ANIMAL. Per a continuar provant la fitxa pública d'IA que el
   magatzem dona a un agent del catàleg que no és la IAIA (publicDelCataleg,
   localPerfils.js), s'hi afigen dues fitxes sintètiques de prova, una AI i una
   ANIMAL. La resta del catàleg és el de veres. */
const { IA_DE_PROVA, ANIMAL_DE_PROVA } = vi.hoisted(() => {
  const ia = Object.freeze({
    id: 'assistent-de-prova', personaKey: 'PROVA_IA', name: 'Assistent de prova', role: 'Rol de prova', type: 'AI', tag: 'GENT',
    town_name: 'Benilloba', avatar_url: '/assets/prova/assistent.webp', lema: 'Lema de prova', short_bio: '<p>Fitxa de prova.</p>'
  });
  return {
    IA_DE_PROVA: ia,
    ANIMAL_DE_PROVA: Object.freeze({ ...ia, id: 'animal-de-prova', personaKey: 'PROVA_ANIMAL', name: 'Animal de prova', type: 'ANIMAL', avatar_url: '/assets/prova/animal.webp' })
  };
});
vi.mock('./agentsSeed.js', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, AGENTS_MAP: { ...real.AGENTS_MAP, PROVA_IA: IA_DE_PROVA, PROVA_ANIMAL: ANIMAL_DE_PROVA } };
});
import { createLocalPerfilsAdapter, PERSONES_SEED } from './localPerfils.js';
import {
  AGENTS_IA_SEED, ENTITAT_PILOT_ID, ENTITAT_PILOT_SLUG, ENTITAT_RENTONAR_SLUG, ENTITATS_SEED, IAIA_ID, PERSONA_PILOT, entitatSeed, rolALEntitat
} from './identitatsSeed.js';
import { XAT_SEED_MEMBRES } from './xatSeed.js';
import { AGENTS_MAP } from './agentsSeed.js';

/* Lògica d'Usuari · el padró pilot del mode seed: qui ha entrat és la persona
   pilot i mana a «Sóc de Poble»; la IAIA és l'agent que eixa entitat administra. */
const USUARI = { id: '11111111-2222-4333-8444-555555555555', user_metadata: { full_name: 'Javi Pilot', avatar_url: 'https://x.test/j.png' } };
/* Una persona qualsevol amb sessió, que no és de cap llavor. */
const VEI = 'vei-de-proves';
/* T63.1 · Identificadors de les persones inventades que ha retirat la llavor del xat. */
const RETIRADES = [
  '4b0f9c3e-1a2d-4f5e-8b6c-0d1e2f3a4b01', '4b0f9c3e-1a2d-4f5e-8b6c-0d1e2f3a4b02',
  '4b0f9c3e-1a2d-4f5e-8b6c-0d1e2f3a4b03', '4b0f9c3e-1a2d-4f5e-8b6c-0d1e2f3a4b04'
];
let adapter;
beforeEach(() => { adapter = createLocalPerfilsAdapter(); });

test('qui ha entrat és propietari de l’entitat pilot i administra la IAIA; sense sessió, res', () => {
  expect(adapter.listMyOrganizations(USUARI)).toMatchObject([{ id: ENTITAT_PILOT_ID, role: 'owner', kind: 'company', name: 'Sóc de Poble' }]);
  expect(adapter.listMyAgents(USUARI).map((a) => a.id)).toEqual([IAIA_ID]);
  expect(adapter.listMyOrganizations(null)).toEqual([]);
  expect(adapter.listMyAgents(null)).toEqual([]);
  /* T63.1 · La llavor no declara cap membre inventat: hi mana qui té sessió. */
  expect(ENTITATS_SEED[0].membres).toEqual([]);
  expect(adapter.listMyOrganizations({ id: RETIRADES[2] })[0].role).toBe('owner');
});

/* Expectativa actualitzada a propòsit: Pla 261018_1605, Tasca 1 (D1) · La fitxa
   naix pública (is_public: true) i 'private' de visibility, l'única que admet el
   CHECK de profiles (2609080000); abans naixia amb is_public: false. */
test('la fitxa naix de la sessió (pública per defecte) i els canvis es queden en memòria, només els camps del contracte', () => {
  expect(adapter.getProfile(USUARI)).toMatchObject({ id: USUARI.id, full_name: 'Javi Pilot', avatar_url: 'https://x.test/j.png', is_public: true, visibility: 'private' });
  expect(adapter.getProfile(null)).toBeNull();
  adapter.updateProfile(USUARI, { lema: 'Del Comtat', is_public: false, rol: 'superadmin' });
  const perfil = adapter.getProfile(USUARI);
  expect(perfil).toMatchObject({ lema: 'Del Comtat', is_public: false });
  expect(perfil).not.toHaveProperty('rol');
  expect(() => adapter.updateProfile(null, { lema: 'x' })).toThrow('Cal iniciar sessió');
  adapter.updateOrganization(ENTITAT_PILOT_ID, { lema: 'Fem xarxa', visibility: 'members' });
  expect(adapter.listMyOrganizations(USUARI)[0]).toMatchObject({ lema: 'Fem xarxa', visibility: 'public' });
  expect(() => adapter.updateOrganization('cap', { lema: 'x' })).toThrow();
});

/* Pla 261018_1605 (Tasca 0, D7) · La fitxa local de la persona pilot porta els
   camps canònics de PERSONA_PILOT, la font única, i cap persona porta mai una
   visibility que no siga 'private'. */
test('Pla 261018_1605 · la fitxa local de la pilot porta el poble, la bio, el lema i la capçalera de PERSONA_PILOT', () => {
  const perfil = adapter.getProfile(USUARI);
  expect(perfil).toMatchObject({
    town_name: PERSONA_PILOT.poble, bio: PERSONA_PILOT.bio, lema: PERSONA_PILOT.lema, hero_url: PERSONA_PILOT.hero_url
  });
  expect(PERSONA_PILOT.poble).toBe('La Torre de les Maçanes');
  /* Sense foto a la sessió, la canònica. */
  expect(adapter.getProfile({ id: VEI })).toMatchObject({ avatar_url: PERSONA_PILOT.avatar, full_name: PERSONA_PILOT.nom, visibility: 'private', is_public: true });
});

/* T66 · L'emoticona de la fitxa (profiles.icon): la mateixa llista blanca que auth.js. */
test('T66 · la fitxa naix sense emoticona (null, com la columna nova) i la conserva en desar-la', () => {
  expect(adapter.getProfile(USUARI)).toHaveProperty('icon', null);
  expect(adapter.updateProfile(USUARI, { icon: '🌾' })).toMatchObject({ icon: '🌾' });
  expect(adapter.getProfile(USUARI).icon).toBe('🌾');
  // Llevar-la torna a null; organitzacions i agents no la guarden.
  expect(adapter.updateProfile(USUARI, { icon: null }).icon).toBeNull();
  adapter.updateOrganization(ENTITAT_PILOT_ID, { icon: '🍞' });
  expect(adapter.listMyOrganizations(USUARI)[0]).not.toHaveProperty('icon');
  adapter.updateAgent(IAIA_ID, { icon: '🤖' });
  expect(adapter.listMyAgents(USUARI)[0]).not.toHaveProperty('icon');
});

test('T66 · desar l’emoticona és una modificació: renova updated_at', () => {
  const ambRellotge = createLocalPerfilsAdapter({ ara: rellotge() });
  ambRellotge.getProfile(USUARI);
  expect(ambRellotge.updateProfile(USUARI, { icon: '🌾' })).toMatchObject({ icon: '🌾', created_at: minut(1), updated_at: minut(2) });
});

test('T66 · el perfil públic de la persona porta l’emoticona triada (neta); la resta de fitxes, buida', () => {
  expect(adapter.loadPerfilPublic(USUARI.id, USUARI)).toMatchObject({ tipus: 'persona', emoticona: '' });
  adapter.updateProfile(USUARI, { icon: '🌾' });
  expect(adapter.loadPerfilPublic(USUARI.id, USUARI).emoticona).toBe('🌾');
  // Un valor que no és un sol emoji no es pinta mai.
  adapter.updateProfile(USUARI, { icon: '🌾 i text' });
  expect(adapter.loadPerfilPublic(USUARI.id, USUARI).emoticona).toBe('');
  for (const clau of [ENTITAT_PILOT_SLUG, IAIA_ID, '0001']) {
    expect(adapter.loadPerfilPublic(clau, USUARI)).toHaveProperty('emoticona', '');
  }
});

test('perfil públic: la IAIA es diu, l’entitat per slug, la persona pilot, el catàleg i ningú', () => {
  expect(adapter.loadPerfilPublic('iaia-maria', USUARI)).toMatchObject({ tipus: 'ia', esIA: true, nom: 'IAIA MarIA', propietari: true, publicat: true });
  expect(adapter.loadPerfilPublic(IAIA_ID, null)).toMatchObject({ tipus: 'ia', esIA: true, propietari: false });
  /* Ordre del Mestre (261007) · El slug declarat ('socdepoble') és ara el
     mateix text que l'id: per slug i per id es resol la mateixa fitxa. */
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_SLUG, USUARI)).toMatchObject({ tipus: 'entitat', id: ENTITAT_PILOT_ID, nom: 'Sóc de Poble', propietari: true, esIA: false });
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_ID, null)).toMatchObject({ tipus: 'entitat', propietari: false });
  expect(adapter.loadPerfilPublic(USUARI.id, USUARI)).toMatchObject({ tipus: 'persona', nom: 'Javi Pilot', propietari: true });
  expect(adapter.loadPerfilPublic('javillinares', USUARI)).toMatchObject({ tipus: 'persona', propietari: true });
  expect(adapter.loadPerfilPublic('0001', null)).toMatchObject({ tipus: 'persona', nom: 'Javi Llinares', propietari: false });
  expect(adapter.loadPerfilPublic('ningu', USUARI)).toBeNull();
  expect(adapter.loadPerfilPublic('', USUARI)).toBeNull();
});

test('T63.1 · les persones inventades del xat ja no tenen fitxa; Javi es resol una sola vegada', () => {
  for (const id of RETIRADES) {
    expect(adapter.loadPerfilPublic(id, USUARI)).toBeNull();
    expect(adapter.loadPerfilPublic(id, null)).toBeNull();
  }
  /* El «Javi» del padró del xat ('0001'): amb sessió és la persona pilot; sense, el catàleg. */
  expect(adapter.loadPerfilPublic('0001', USUARI)).toMatchObject({ tipus: 'persona', id: USUARI.id, propietari: true });
  expect(adapter.loadPerfilPublic('0001', null)).toMatchObject({ tipus: 'persona', id: '0001', propietari: false });
});

test('la fitxa de la IAIA s’edita des del Workspace i el perfil públic ho reflectix', () => {
  adapter.updateAgent(IAIA_ID, { lema: 'Trellat digital', presentacio_html: '<p>Hola</p>', owner_org_id: 'ignorat' });
  const iaia = adapter.loadPerfilPublic(IAIA_ID, USUARI);
  expect(iaia).toMatchObject({ lema: 'Trellat digital', presentacioHtml: '<p>Hola</p>', propietari: true });
  expect(adapter.listMyAgents(USUARI)[0].owner_org_id).toBe(ENTITAT_PILOT_ID);
  expect(() => adapter.updateAgent('cap', { lema: 'x' })).toThrow();
  adapter.reinicia();
  expect(adapter.loadPerfilPublic(IAIA_ID, USUARI).lema).not.toBe('Trellat digital');
});

/* ── T51 (regla del Mestre, 260928) · cap fitxa sense data ─────────────── */

/* Un rellotge que avança un minut a cada lectura: cada acció té el seu moment. */
function rellotge(inici = Date.UTC(2026, 8, 28, 8, 0)) {
  let t = inici - 60000;
  return () => { t += 60000; return new Date(t); };
}
const minut = (n) => new Date(Date.UTC(2026, 8, 28, 8, n)).toISOString();

test('T51 · el padró naix amb el magatzem i la fitxa de la persona quan entra, com el default now() del servidor', () => {
  const ambRellotge = createLocalPerfilsAdapter({ ara: rellotge() });
  expect(ambRellotge.listMyOrganizations(USUARI)[0]).toMatchObject({ created_at: minut(0), updated_at: minut(0) });
  /* Expectativa actualitzada a propòsit (ordre del Mestre, 261021, pla
     261021_0015 §8.1): la IAIA declara les seues dates a la llavor
     (AGENTS_IA_SEED), i una fitxa que ja porta dates les conserva. */
  expect(ambRellotge.listMyAgents(USUARI)[0]).toMatchObject({ created_at: AGENTS_IA_SEED[0].created_at, updated_at: AGENTS_IA_SEED[0].updated_at });
  expect(ambRellotge.getProfile(USUARI)).toMatchObject({ created_at: minut(1), updated_at: minut(1) });
  // Tornar a llegir no la crea de nou: la data de creació no es mou.
  expect(ambRellotge.getProfile(USUARI).created_at).toBe(minut(1));
});

test('T51 · cada actualització amb camps del contracte renova updated_at; sense cap camp vàlid, no és cap modificació', () => {
  const ambRellotge = createLocalPerfilsAdapter({ ara: rellotge() });
  ambRellotge.getProfile(USUARI);
  expect(ambRellotge.updateProfile(USUARI, { lema: 'Del Comtat' })).toMatchObject({ created_at: minut(1), updated_at: minut(2) });
  expect(ambRellotge.updateProfile(USUARI, { rol: 'superadmin' })).toMatchObject({ updated_at: minut(2) });
  expect(ambRellotge.updateOrganization(ENTITAT_PILOT_ID, { lema: 'Fem xarxa' })).toMatchObject({ created_at: minut(0), updated_at: minut(4) });
  expect(ambRellotge.updateAgent(IAIA_ID, { lema: 'Trellat digital' })).toMatchObject({ created_at: AGENTS_IA_SEED[0].created_at, updated_at: minut(5) });
});

test('T51 · el perfil públic porta creat i modificat de la fitxa; les de només lectura, el naixement del magatzem', () => {
  const ambRellotge = createLocalPerfilsAdapter({ ara: rellotge() });
  ambRellotge.updateOrganization(ENTITAT_PILOT_ID, { lema: 'Fem xarxa' });
  expect(ambRellotge.loadPerfilPublic(ENTITAT_PILOT_SLUG, USUARI)).toMatchObject({ creat: minut(0), modificat: minut(1) });
  expect(ambRellotge.loadPerfilPublic(IAIA_ID, USUARI)).toMatchObject({ creat: AGENTS_IA_SEED[0].created_at, modificat: AGENTS_IA_SEED[0].updated_at });
  expect(ambRellotge.loadPerfilPublic(USUARI.id, USUARI)).toMatchObject({ creat: minut(2), modificat: minut(2) });
  expect(ambRellotge.loadPerfilPublic('0001', null)).toMatchObject({ creat: minut(0), modificat: minut(0) });
});

/* ── T43 (ordre del Mestre, 260928) · administrar organitzacions i correu ── */

/* Una organització que no és de la llavor: ningú no hi té rol implícit. */
const FORN = Object.freeze({ id: 'forn-proves', slug: 'forn', kind: 'company', name: 'Forn de proves', visibility: 'public' });
const VEI_USUARI = { id: VEI, email: 'vei@poble.test' };
/* El `code` de l'error que llança `fn`, o null si no en llança cap. */
const codiDe = (fn) => { try { fn(); } catch (error) { return error.code ?? 'SENSE-CODI'; } return null; };

test('T43 · connectar-se a una organització sense rol hi fa entrar a l’instant com a admin; tornar-hi és idempotent', () => {
  const ambForn = createLocalPerfilsAdapter({ entitats: [...ENTITATS_SEED, FORN] });
  expect(ambForn.listMyOrganizations(VEI_USUARI).map((o) => o.id)).toEqual([ENTITAT_PILOT_ID]);
  expect(ambForn.reclamaOrganitzacio('forn', VEI_USUARI)).toMatchObject({ organitzacioId: 'forn-proves', estat: 'aprovada', role: 'admin', jaHiEra: false });
  expect(ambForn.listMyOrganizations(VEI_USUARI).find((o) => o.id === 'forn-proves')).toMatchObject({ role: 'admin' });
  expect(ambForn.loadPerfilPublic('forn-proves', VEI_USUARI)).toMatchObject({ propietari: true });
  expect(ambForn.reclamaOrganitzacio('forn-proves', VEI_USUARI)).toMatchObject({ role: 'admin', jaHiEra: true });
  /* La regla de la llavor no canvia (D1): la pilot ja és seua. */
  expect(ambForn.reclamaOrganitzacio(ENTITAT_PILOT_ID, VEI_USUARI)).toMatchObject({ role: 'owner', jaHiEra: true });
  expect(ambForn.lesMevesReclamacions()).toEqual([]);
  expect(codiDe(() => ambForn.reclamaOrganitzacio('forn', null))).toBe('SDP-CLAIM-000');
  expect(codiDe(() => ambForn.reclamaOrganitzacio('cap', VEI_USUARI))).toBe('SDP-CLAIM-001');
  ambForn.reinicia();
  expect(ambForn.listMyOrganizations(VEI_USUARI).map((o) => o.id)).toEqual([ENTITAT_PILOT_ID]);
});

test('T43 · el correu de l’organització és privat per a qui l’administra; la fitxa només rep el públic', () => {
  const buit = adapter.llegeixContacteOrganitzacio(ENTITAT_PILOT_ID, { ...USUARI, email: 'javi@poble.test' });
  expect(buit).toEqual({ correu: '', public: false, perDefecte: { origen: 'propietaria', correu: 'javi@poble.test' } });
  /* Qui administra sense ser-ne la titular no rep cap correu per defecte: mai
     el d'una altra persona. La llavor ja no té cap admin declarat (T63.1), i
     per això es prova amb una organització a la qual s'ha connectat. */
  const ambForn = createLocalPerfilsAdapter({ entitats: [...ENTITATS_SEED, FORN] });
  ambForn.reclamaOrganitzacio('forn', VEI_USUARI);
  expect(ambForn.llegeixContacteOrganitzacio('forn-proves', VEI_USUARI).perDefecte)
    .toEqual({ origen: 'propietaria', correu: null });

  adapter.desaContacteOrganitzacio(ENTITAT_PILOT_ID, { correu: ' Hola@SocDePoble.cat ', public: false }, USUARI);
  expect(adapter.llegeixContacteOrganitzacio(ENTITAT_PILOT_ID, USUARI)).toMatchObject({ correu: 'hola@socdepoble.cat', public: false });
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_ID, null).correu).toBe('');
  expect(JSON.stringify(adapter.listMyOrganizations(USUARI))).not.toContain('hola@socdepoble.cat');

  adapter.desaContacteOrganitzacio(ENTITAT_PILOT_ID, { correu: 'hola@socdepoble.cat', public: true }, USUARI);
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_SLUG, null).correu).toBe('hola@socdepoble.cat');
  /* Sense correu no hi ha res a publicar. */
  expect(adapter.desaContacteOrganitzacio(ENTITAT_PILOT_ID, { correu: '', public: true }, USUARI)).toMatchObject({ correu: '', public: false });
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_ID, null).correu).toBe('');
  expect(codiDe(() => adapter.desaContacteOrganitzacio(ENTITAT_PILOT_ID, { correu: 'no és un correu' }, USUARI))).toBe('CORREU-INVALID');
});

test('T43 · qui no administra (o no té sessió) no llig ni escriu el correu', () => {
  const ambForn = createLocalPerfilsAdapter({ entitats: [...ENTITATS_SEED, FORN] });
  expect(codiDe(() => ambForn.llegeixContacteOrganitzacio('forn-proves', VEI_USUARI))).toBe('SDP-ORGMAIL-001');
  expect(codiDe(() => ambForn.desaContacteOrganitzacio('forn-proves', { correu: 'a@b.cat' }, VEI_USUARI))).toBe('SDP-ORGMAIL-001');
  expect(codiDe(() => ambForn.llegeixContacteOrganitzacio(ENTITAT_PILOT_ID, null))).toBe('SDP-ORGMAIL-000');
  expect(codiDe(() => ambForn.llegeixContacteOrganitzacio('cap', USUARI))).toBe('SDP-ORGMAIL-002');
});

/* ── Ordre del Mestre (261008, grup C) · el poble i els membres d'una organització ── */

test('grup C · el poble de l’organització (town_name) es desa i arriba a la fitxa pública', () => {
  adapter.updateOrganization(ENTITAT_PILOT_ID, { town_name: 'Relleu' });
  expect(adapter.listMyOrganizations(USUARI)[0]).toMatchObject({ town_name: 'Relleu' });
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_SLUG, null)).toMatchObject({ tipus: 'entitat', poble: 'Relleu' });
  adapter.updateOrganization(ENTITAT_PILOT_ID, { town_name: null });
  expect(adapter.loadPerfilPublic(ENTITAT_PILOT_ID, null).poble).toBe('');
});

test('grup C · el padró local de persones és el de les persones del padró del xat, amb el mateix id i nom', () => {
  const delXat = XAT_SEED_MEMBRES.filter((membre) => membre.tipus === 'persona');
  expect(PERSONES_SEED.map((p) => [p.id, p.nom])).toEqual(delXat.map((membre) => [membre.usuariId, membre.nom]));
});

const PEPA = Object.freeze({ id: 'pepa', nom: 'Pepa Soler', avatar: '/assets/fotos/pepa.jpg' });
const TONI = Object.freeze({ id: 'toni', nom: 'Toni Ferri', avatar: '' });
const GRUP = Object.freeze({ id: 'colla-proves', slug: 'colla', kind: 'group', name: 'Colla de proves', visibility: 'public', logo_url: '/assets/colla.png' });
const ambMembres = (opcions = {}) => createLocalPerfilsAdapter({ entitats: [...ENTITATS_SEED, FORN, GRUP], persones: [PEPA, TONI], ...opcions });
const ALTRA = { id: 'altra-de-proves', email: 'altra@poble.test' };

test('grup C · la llista només la veu qui administra; sense sessió, 000; una organització inexistent, 002', () => {
  const local = ambMembres();
  expect(local.llistaMembresOrganitzacio(ENTITAT_PILOT_SLUG, USUARI)).toEqual([
    { tipus: 'persona', id: USUARI.id, nom: 'Javi Pilot', avatar: 'https://x.test/j.png', rol: 'owner', desDe: expect.any(String) }
  ]);
  expect(codiDe(() => local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, null))).toBe('SDP-ORGMEM-000');
  expect(codiDe(() => local.llistaMembresOrganitzacio('forn-proves', VEI_USUARI))).toBe('SDP-ORGMEM-002');
  expect(codiDe(() => local.llistaMembresOrganitzacio('cap', USUARI))).toBe('SDP-ORGMEM-002');
});

test('grup C · alta directa d’una persona del padró, canvi de rol per la propietària i baixa idempotent', () => {
  const local = ambMembres({ ara: rellotge() });
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, USUARI))
    .toEqual({ tipus: 'persona', id: 'pepa', nom: 'Pepa Soler', avatar: '/assets/fotos/pepa.jpg', rol: 'member', desDe: minut(1) });
  // El mateix rol no és cap canvi: conserva la data d'alta.
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'member' }, USUARI).desDe).toBe(minut(1));
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'admin' }, USUARI))
    .toMatchObject({ rol: 'admin', desDe: minut(1) });
  expect(local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI).map((m) => [m.id, m.rol])).toEqual([[USUARI.id, 'owner'], ['pepa', 'admin']]);
  expect(local.llevaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, USUARI)).toEqual({ llevat: true });
  expect(local.llevaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, USUARI)).toEqual({ llevat: false });
  expect(local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI)).toHaveLength(1);
});

test('grup C · v1.2.29 Q2-A · l’alta nova d’una persona que qui mira ha bloquejat es refusa amb 009; la que ja hi és, no', () => {
  const local = ambMembres();
  const bloquejos = [{ tipus: 'persona', id: 'pepa' }];
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, USUARI, { bloquejos }))).toBe('SDP-ORGMEM-009');
  expect(local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI)).toHaveLength(1);
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'toni' }, USUARI, { bloquejos })).toMatchObject({ id: 'toni', rol: 'member' });
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, USUARI)).toMatchObject({ id: 'pepa', rol: 'member' });
  expect(local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'admin' }, USUARI, { bloquejos })).toMatchObject({ id: 'pepa', rol: 'admin' });
  expect(codiDe(() => ambMembres().inclouPersonaEnEntitat({ orgId: ENTITAT_PILOT_ID, personaId: 'toni', rol: 'treballador' }, { usuari: USUARI, bloquejos: [{ tipus: 'persona', id: 'toni' }] }))).toBe('SDP-ORGMEM-009');
});

test('grup C · fora del padró (003), un mateix (004), rol de propietària o tipus inventat (001)', () => {
  const local = ambMembres();
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'ningu' }, USUARI))).toBe('SDP-ORGMEM-003');
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: USUARI.id, rol: 'admin' }, USUARI))).toBe('SDP-ORGMEM-004');
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'owner' }, USUARI))).toBe('SDP-ORGMEM-001');
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'ia', id: IAIA_ID }, USUARI))).toBe('SDP-ORGMEM-001');
  expect(codiDe(() => local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa' }, null))).toBe('SDP-ORGMEM-000');
  expect(local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI)).toHaveLength(1);
});

test('grup C · una admin que no és la propietària afig membres, però no nomena, ni degrada, ni lleva cap admin (006)', () => {
  const local = ambMembres();
  local.reclamaOrganitzacio('forn', VEI_USUARI); // VEI és admin del Forn, que no té propietària.
  expect(local.desaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: 'pepa' }, VEI_USUARI)).toMatchObject({ rol: 'member' });
  expect(codiDe(() => local.desaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: 'pepa', rol: 'admin' }, VEI_USUARI))).toBe('SDP-ORGMEM-006');
  expect(local.llevaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: 'pepa' }, VEI_USUARI)).toEqual({ llevat: true });
  /* Una admin que ja hi era (la connexió d'una altra persona) no la toca qui no és propietària. */
  local.reclamaOrganitzacio('forn', { id: 'toni' });
  expect(codiDe(() => local.desaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: 'toni', rol: 'member' }, VEI_USUARI))).toBe('SDP-ORGMEM-006');
  expect(codiDe(() => local.llevaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: 'toni' }, VEI_USUARI))).toBe('SDP-ORGMEM-006');
  // Per nom: VEI no porta nom de sessió i pren el de la persona pilot («Javi Llinares»).
  expect(local.llistaMembresOrganitzacio('forn-proves', VEI_USUARI).map((m) => [m.id, m.nom, m.rol]))
    .toEqual([[VEI, 'Javi Llinares', 'admin'], ['toni', 'Toni Ferri', 'admin']]);
});

test('grup C · «Eixir»: qualsevol que no siga la propietària se’n va; la propietària no (005); idempotent', () => {
  const local = ambMembres();
  local.reclamaOrganitzacio('forn', VEI_USUARI);
  expect(local.llevaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: VEI }, VEI_USUARI)).toEqual({ llevat: true });
  expect(local.listMyOrganizations(VEI_USUARI).map((o) => o.id)).not.toContain('forn-proves');
  expect(local.llevaMembreOrganitzacio('forn-proves', { tipus: 'persona', id: VEI }, VEI_USUARI)).toEqual({ llevat: false });
  expect(local.llevaMembreOrganitzacio('cap', { tipus: 'persona', id: VEI }, VEI_USUARI)).toEqual({ llevat: false });
  expect(codiDe(() => local.llevaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: USUARI.id }, USUARI))).toBe('SDP-ORGMEM-005');
});

test('grup C · una organització membre: l’afig qui administra totes dues, mai ella mateixa, i no hereta cap permís', () => {
  const local = ambMembres({ ara: rellotge() });
  // ALTRA administra el Forn, però no la Colla: no la pot afegir enlloc on no mana (002) ni afegir-la sense manar-hi (008).
  local.reclamaOrganitzacio('forn', ALTRA);
  expect(codiDe(() => local.desaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'forn-proves' }, ALTRA))).toBe('SDP-ORGMEM-002');
  local.reclamaOrganitzacio('colla', VEI_USUARI);
  expect(codiDe(() => local.desaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'forn-proves' }, VEI_USUARI))).toBe('SDP-ORGMEM-008');
  local.reclamaOrganitzacio('forn', VEI_USUARI);
  expect(local.desaMembreOrganitzacio('colla', { tipus: 'organitzacio', id: 'forn' }, VEI_USUARI)).toEqual(
    { tipus: 'organitzacio', id: 'forn-proves', nom: 'Forn de proves', avatar: '', rol: 'member', desDe: expect.any(String) });
  expect(codiDe(() => local.desaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'colla-proves' }, VEI_USUARI))).toBe('SDP-ORGMEM-007');
  expect(codiDe(() => local.desaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'cap' }, VEI_USUARI))).toBe('SDP-ORGMEM-007');
  expect(codiDe(() => local.desaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'forn-proves', rol: 'admin' }, VEI_USUARI))).toBe('SDP-ORGMEM-001');
  // Les persones primer, les organitzacions després.
  expect(local.llistaMembresOrganitzacio('colla-proves', VEI_USUARI).map((m) => [m.tipus, m.id]))
    .toEqual([['persona', VEI], ['organitzacio', 'forn-proves']]);
  // No hereta: qui administra el Forn no veu ni gestiona la Colla, ni la té entre les seues.
  expect(codiDe(() => local.llistaMembresOrganitzacio('colla-proves', ALTRA))).toBe('SDP-ORGMEM-002');
  expect(local.listMyOrganizations(ALTRA).map((o) => o.id)).not.toContain('colla-proves');
  expect(local.loadPerfilPublic('colla-proves', ALTRA).propietari).toBe(false);
  expect(local.llevaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'forn' }, VEI_USUARI)).toEqual({ llevat: true });
  expect(local.llevaMembreOrganitzacio('colla-proves', { tipus: 'organitzacio', id: 'forn' }, VEI_USUARI)).toEqual({ llevat: false });
  local.reinicia();
  expect(codiDe(() => local.llistaMembresOrganitzacio('colla-proves', VEI_USUARI))).toBe('SDP-ORGMEM-002');
});

/* ── Ordre del Mestre (261013; pla 261013_1930, Front 3) · les entitats fundacionals ── */

const BIO_RENTONAR = 'Grup de treball de l’Associació ecologista El Rentonar.';

test('Front 3 · la pilot continua sent la primera del padró i Rentonar, un grup fill seu, la segona', () => {
  expect(ENTITATS_SEED.slice(0, 2).map((entitat) => entitat.id)).toEqual([ENTITAT_PILOT_ID, ENTITAT_RENTONAR_SLUG]);
  expect(entitatSeed('olidelatorre')).toMatchObject({ id: '3073b933-69fc-4c3e-80dc-b0df9c6b8391', name: 'Oli de La Torre' });
  expect(entitatSeed(ENTITAT_RENTONAR_SLUG)).toMatchObject({
    id: 'rentonar', slug: 'rentonar', kind: 'group', name: 'Rentonar', lema: 'Natura i Patrimoni',
    description: BIO_RENTONAR, parent_organization_id: ENTITAT_PILOT_ID, visibility: 'public',
    membres: [{ usuariId: AGENTS_MAP.JAVI.id, role: 'admin' }]
  });
});

/* Encàrrec 261018_1220 (Tasca 0, ordre del Mestre) · La persona pilot, Javi
   Llinares, entra amb les seues dues organitzacions: és propietària de la
   pilot (regla de la llavor) i administra Rentonar (membre declarat). Una
   altra persona amb sessió continua sense Rentonar (prova de baix). */
test('261018 · la persona pilot administra Sóc de Poble i Rentonar sense connectar-s’hi', () => {
  const PILOT = { id: AGENTS_MAP.JAVI.id, user_metadata: { full_name: 'Javi Llinares' } };
  expect(rolALEntitat(ENTITAT_RENTONAR_SLUG, PILOT.id, { teSessio: true })).toBe('admin');
  expect(adapter.listMyOrganizations(PILOT).map((org) => [org.id, org.role])).toEqual([
    [ENTITAT_PILOT_ID, 'owner'], [ENTITAT_RENTONAR_SLUG, 'admin'],
  ]);
  /* Revisió adversarial (261018) · i la llista de membres de Rentonar el porta. */
  expect(adapter.llistaMembresOrganitzacio(ENTITAT_RENTONAR_SLUG, PILOT).map((membre) => [membre.tipus, membre.id, membre.rol]))
    .toEqual([['persona', AGENTS_MAP.JAVI.id, 'admin']]);
});

/* Gauntlet 261016 (Bloc 3.5.2; ordre del Mestre: «El Rentonar no pot aparèixer
   mai sense poble») · La fitxa de Rentonar porta el seu poble, La Torre de les
   Maçanes. Abans la prova fixava `poble: ''`: s'ha actualitzat a propòsit. */
test('Front 3 · Rentonar té fitxa pública de grup, per slug, amb sessió i sense', () => {
  const esperat = {
    tipus: 'grup', id: 'rentonar', slug: 'rentonar', nom: 'Rentonar', lema: 'Natura i Patrimoni', bio: BIO_RENTONAR,
    avatar: '', poble: 'La Torre de les Maçanes', correu: '', esIA: false, publicat: true, propietari: false
  };
  expect(adapter.loadPerfilPublic(ENTITAT_RENTONAR_SLUG, null)).toMatchObject(esperat);
  expect(adapter.loadPerfilPublic(ENTITAT_RENTONAR_SLUG, USUARI)).toMatchObject(esperat);
});

test('Front 3 · la regla de la llavor no s’estén a Rentonar: qui té sessió només és propietari de la pilot', () => {
  expect(rolALEntitat(ENTITAT_PILOT_ID, USUARI.id, { teSessio: true })).toBe('owner');
  expect(rolALEntitat(ENTITAT_RENTONAR_SLUG, USUARI.id, { teSessio: true })).toBeNull();
  expect(adapter.listMyOrganizations(USUARI).map((org) => org.id)).toEqual([ENTITAT_PILOT_ID]);
  expect(codiDe(() => adapter.llistaMembresOrganitzacio(ENTITAT_RENTONAR_SLUG, USUARI))).toBe('SDP-ORGMEM-002');
  /* Qui s'hi connecta l'administra, com qualsevol organització sense propietària. */
  expect(adapter.reclamaOrganitzacio(ENTITAT_RENTONAR_SLUG, USUARI)).toMatchObject({ organitzacioId: 'rentonar', role: 'admin', jaHiEra: false });
  expect(adapter.listMyOrganizations(USUARI).find((org) => org.id === ENTITAT_RENTONAR_SLUG))
    .toMatchObject({ kind: 'group', parent_organization_id: ENTITAT_PILOT_ID, role: 'admin' });
  expect(adapter.loadPerfilPublic(ENTITAT_RENTONAR_SLUG, USUARI).propietari).toBe(true);
});

/* ── Gauntlet 261016 (Bloc 3) · la identitat ── */

/* Ordre del Mestre · Els personatges ANIMAL del catàleg són IA (la font única,
   agentsSeed.js · tipusDAgent): la seua fitxa pública és d'IA, amb `esIA`, i
   la resta de la fitxa del catàleg no canvia. Una IA del catàleg continua
   sent-ho; una persona, també.
   Expectativa actualitzada a propòsit (P0-72 / IDEA-203) · Abans ho provaven
   El Gall, El Pregoner, L'Acompanyant de Paraula i Andreu Soler, que ja no són
   al catàleg: la IA i l'ANIMAL són les fitxes sintètiques de dalt, i la
   persona, la pilot (AGENTS_MAP.JAVI), que és del catàleg de veres. */
test('Gauntlet 261016 · un personatge ANIMAL del catàleg té fitxa pública d’IA; PERSON i AI no canvien', () => {
  for (const agent of [ANIMAL_DE_PROVA, IA_DE_PROVA]) {
    for (const usuari of [null, USUARI]) {
      expect([agent.name, adapter.loadPerfilPublic(agent.id, usuari)]).toEqual([agent.name, expect.objectContaining({
        tipus: 'ia', esIA: true, id: agent.id, nom: agent.name, avatar: agent.avatar_url, poble: agent.town_name,
        presentacioHtml: agent.short_bio, propietari: false
      })]);
    }
  }
  expect(ANIMAL_DE_PROVA.type).toBe('ANIMAL');
  expect(adapter.loadPerfilPublic(AGENTS_MAP.JAVI.id, null)).toMatchObject({
    tipus: 'persona', esIA: false, id: AGENTS_MAP.JAVI.id, nom: AGENTS_MAP.JAVI.name, poble: AGENTS_MAP.JAVI.town_name, propietari: false
  });
});

/* Pla aprovat, Onada 1.5 · 'javi-llinares' és un àlies de la persona pilot:
   sense sessió, la seua fitxa del catàleg; amb sessió, la seua fitxa. */
test('Gauntlet 261016 · Onada 1.5: l’àlies javi-llinares resol la persona pilot, amb sessió i sense', () => {
  expect(PERSONA_PILOT.alies).toContain('javi-llinares');
  expect(adapter.loadPerfilPublic('javi-llinares', null)).toMatchObject({ tipus: 'persona', id: AGENTS_MAP.JAVI.id, nom: AGENTS_MAP.JAVI.name, avatar: PERSONA_PILOT.avatar, propietari: false });
  expect(adapter.loadPerfilPublic('javi-llinares', USUARI)).toMatchObject({ tipus: 'persona', id: USUARI.id, nom: 'Javi Pilot', propietari: true });
  /* La fitxa local de la persona porta l'àlies, com els altres. */
  expect(adapter.getProfile(USUARI).alies).toContain('javi-llinares');
});

test('P1-59 (c) · commutar un grup privat a company o entity força visibility public', () => {
  adapter.updateOrganization(ENTITAT_PILOT_ID, { kind: 'group', visibility: 'private' });
  expect(adapter.updateOrganization(ENTITAT_PILOT_ID, { kind: 'company' }).visibility).toBe('public');
  adapter.updateOrganization(ENTITAT_PILOT_ID, { kind: 'group', visibility: 'private' });
  expect(adapter.updateOrganization(ENTITAT_PILOT_ID, { kind: 'entity' }).visibility).toBe('public');
});

test('IDEA-24 · transfereixPropietatOrganitzacio passa la propietat a una persona membre i deixa l’antiga com a admin', () => {
  const local = ambMembres();
  local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'member' }, USUARI);
  local.marcaTitularPublic(ENTITAT_PILOT_ID, true, USUARI);
  const res = local.transfereixPropietatOrganitzacio(ENTITAT_PILOT_ID, 'pepa', USUARI);
  expect(res).toEqual({
    organizationId: ENTITAT_PILOT_ID,
    anticOwnerId: USUARI.id,
    nouOwnerId: 'pepa'
  });
  const membres = local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI);
  expect(membres.find((m) => m.id === 'pepa')?.rol).toBe('owner');
  expect(membres.find((m) => m.id === USUARI.id)?.rol).toBe('admin');
  expect(local.loadTitularPublic(ENTITAT_PILOT_ID, USUARI)).toBeNull();
});

test('Revisió R3 (SQL-01) · la titularitat d’una entitat o d’un ajuntament no es transferix: només per reclamació', () => {
  for (const kind of ['entity', 'city_hall']) {
    const local = ambMembres();
    local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'member' }, USUARI);
    local.updateOrganization(ENTITAT_PILOT_ID, { kind });
    expect(codiDe(() => local.transfereixPropietatOrganitzacio(ENTITAT_PILOT_ID, 'pepa', USUARI)), kind).toBe('SDP-ORGMEM-001');
    const membres = local.llistaMembresOrganitzacio(ENTITAT_PILOT_ID, USUARI);
    expect(membres.find((m) => m.id === USUARI.id)?.rol, kind).toBe('owner');
    expect(membres.find((m) => m.id === 'pepa')?.rol, kind).toBe('member');
  }
  for (const kind of ['group', 'company']) {
    const local = ambMembres();
    local.desaMembreOrganitzacio(ENTITAT_PILOT_ID, { tipus: 'persona', id: 'pepa', rol: 'member' }, USUARI);
    local.updateOrganization(ENTITAT_PILOT_ID, { kind });
    expect(local.transfereixPropietatOrganitzacio(ENTITAT_PILOT_ID, 'pepa', USUARI).nouOwnerId, kind).toBe('pepa');
  }
});

test('Lot5 · company/entity/city_hall són públiques malgrat visibility explícita i sense mare',()=>{
 for(const kind of ['company','entity','city_hall'])expect(adapter.updateOrganization(ENTITAT_PILOT_ID,{kind,visibility:'private',parent_organization_id:'aliena'})).toMatchObject({kind,visibility:'public',parent_organization_id:null});
});
test('Lot5 · commutació i transferència conserven la tria privada del perfil personal',()=>{
 const local=ambMembres();local.updateProfile(USUARI,{is_public:false});local.desaMembreOrganitzacio(ENTITAT_PILOT_ID,{tipus:'persona',id:'pepa',rol:'member'},USUARI);local.updateOrganization(ENTITAT_PILOT_ID,{kind:'company'});local.transfereixPropietatOrganitzacio(ENTITAT_PILOT_ID,'pepa',USUARI);expect(local.getProfile(USUARI).is_public).toBe(false);
 expect(local.llegeixContacteOrganitzacio(ENTITAT_PILOT_ID,USUARI).perDefecte.correu).toBeNull();
});

/* Decisió del Mestre (xat 261031, RGPD) · Com el disparador de 2610311500: la
   força només actua quan l'actualització toca kind, visibility o
   parent_organization_id, i només per a company, entity i city_hall. */
test('Decisió 261031 · editar la descripció d’una entitat desada com a «members» no la publica', () => {
  const local = createLocalPerfilsAdapter({
    entitats: ENTITATS_SEED.map((e) => (e.id === ENTITAT_PILOT_ID ? { ...e, kind: 'entity', visibility: 'members' } : e))
  });
  expect(local.updateOrganization(ENTITAT_PILOT_ID, { description: 'Nova descripció' })).toMatchObject({ kind: 'entity', visibility: 'members' });
  expect(local.updateOrganization(ENTITAT_PILOT_ID, { visibility: 'members' })).toMatchObject({ kind: 'entity', visibility: 'public' });
});

test('Decisió 261031 · un grup conserva la visibilitat que tria', () => {
  expect(adapter.updateOrganization(ENTITAT_PILOT_ID, { kind: 'group', visibility: 'members' })).toMatchObject({ kind: 'group', visibility: 'members' });
  expect(adapter.updateOrganization(ENTITAT_PILOT_ID, { lema: 'Colla' })).toMatchObject({ kind: 'group', visibility: 'members' });
  expect(adapter.updateOrganization(ENTITAT_PILOT_ID, { visibility: 'public' })).toMatchObject({ kind: 'group', visibility: 'public' });
});
