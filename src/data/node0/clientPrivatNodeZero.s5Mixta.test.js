// @vitest-environment node
/* Gauntlet v1.2.30 S5-NODE0-DTO · Amb la migració 20261201164000 (S5), `llig_mur_membres` torna una llista
   mixta: la fila rica només quan hi ha autorització específica (pròpia o signada per l'entitat) i, per a la
   resta, el DTO tancat `{_s5_public:true,...}` sense `owner_user_id` ni `author_org_id`. El client privat del
   Node 0 l'ha de projectar pel DTO públic com fa el web (murPublic.js), no tombar tota la pàgina del Mur. */
import { expect, test } from 'vitest';
import { creaAdaptadorNodeZeroHttp } from './adaptadorNodeZeroHttp.js';
import { preparaClientPrivatNodeZero } from './clientPrivatNodeZero.js';
import { NODE0_AUTH_TENANT } from '../../../tooling/node0/auth-node0.mjs';

const ENDPOINT = 'https://socdepoble.cat/api/v1/node0';
const PERSONA = Object.freeze({ id: '11111111-1111-4111-8111-111111111111', email: 'persona@example.invalid',
  email_confirmed_at: '2026-11-13T00:00:00Z', user_metadata: {} });
const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
const SECCIONS = ['mur', 'events', 'mercat', 'multimedia'];
const idDe = (seccio, n) => `46030000-0000-4000-8000-${String(SECCIONS.indexOf(seccio) * 10 + n).padStart(12, '0')}`;

// La forma exacta de private.mur_fila_membre (S5) per a la fila d'una altra persona.
const filaS5 = (seccio, extra = {}) => ({ _s5_public: true, id: idDe(seccio, 1), tenant_id: NODE0_AUTH_TENANT, section_id: seccio,
  title: `Publicació oberta ${seccio}`, description: 'Resum públic', public_content: 'Cos públic del veí',
  created_at: '2026-12-01T10:00:00.123456+00:00', updated_at: '2026-12-01T10:00:00.123456+00:00',
  catalog_font: null, catalog_id: null, catalog_destins: null, destinacio_workspace: null, ...extra });
// La fila rica pròpia: to_jsonb(section_submissions) amb el payload filtrat per a membres.
const filaPropia = seccio => ({ id: idDe(seccio, 2), tenant_id: NODE0_AUTH_TENANT, owner_user_id: PERSONA.id, author_org_id: null,
  section_id: seccio, title: `Pròpia ${seccio}`, description: 'Resum propi', payload: { content: '<p>Cos propi</p>', author_name: 'Autoria pròpia' },
  created_at: '2026-12-01T09:00:00+00:00', updated_at: '2026-12-01T09:00:00+00:00' });

async function client(files = seccio => [filaS5(seccio), filaPropia(seccio)]) {
  const status = { node: 'node0', postgresql: { ok: true },
    capabilities: { userSessions: true, actorBinding: true, sectionSubmissions: true, paginacioSeccions: true } };
  const publicAdapter = creaAdaptadorNodeZeroHttp({ endpoint: ENDPOINT, tenantId: NODE0_AUTH_TENANT, fetchImpl: async url => {
    if (url.endsWith('/status')) return json(status);
    if (url.endsWith('/mur')) return json({ feedPosts: [], events: [], marketItems: [] });
    if (url.endsWith('/multimedia')) return json({ mediaItems: [] });
    return json({ towns: [], pages: [], agents: [] });
  } });
  const transport = {
    async demanaAuth(action) { if (action === 'session') return { user: PERSONA }; throw Object.assign(new Error('auth'), { status: 501 }); },
    async demanaPrivat(action, body) {
      if (action !== 'loadSeccioPage') throw Object.assign(new Error('privat'), { status: 501 });
      return { lectura: 'membre', rows: files(body.sectionId), complete: true, nextCursor: null };
    },
    destroy() {}
  };
  const { adapter, privatActiu } = await preparaClientPrivatNodeZero({ publicAdapter, transport, habilitaPrivat: true, emetCanvi: () => {} });
  expect(privatActiu).toBe(true);
  return adapter;
}
const codiDe = promise => promise.then(() => 'resolt', error => error?.codi ?? error?.message);

test('S5-NODE0-DTO · loadSeccioPage projecta la fila S5 pel DTO públic i conserva la fila rica pròpia', async () => {
  const adapter = await client();
  const { elements, complete } = await adapter.loadSeccioPage({ seccio: 'mur' });
  expect(complete).toBe(true);
  const publica = elements.find(e => e.id === idDe('mur', 1)), propia = elements.find(e => e.id === idDe('mur', 2));
  expect(publica).toMatchObject({ _murPublic: true, ownerUserId: null, author_name: 'Autoria no publicada' });
  expect(publica).not.toHaveProperty('_murMembre');
  expect(JSON.stringify(publica)).toContain('Cos públic del veí');
  expect(propia).toMatchObject({ _murMembre: true, ownerUserId: PERSONA.id, author_name: 'Autoria pròpia' });
  expect(propia).not.toHaveProperty('_murPublic');
});

test('S5-NODE0-DTO · loadMur i loadMultimedia no cauen quan cada secció porta files S5', async () => {
  const adapter = await client();
  const mur = await adapter.loadMur(PERSONA.id);
  for (const [clau, seccio] of [['feedPosts', 'mur'], ['events', 'events'], ['marketItems', 'mercat']]) {
    expect(mur[clau].map(e => e.id)).toEqual(expect.arrayContaining([idDe(seccio, 1), idDe(seccio, 2)]));
    expect(mur[clau].find(e => e.id === idDe(seccio, 1))._murPublic).toBe(true);
  }
  const multimedia = await adapter.loadMultimedia(PERSONA.id);
  expect(multimedia.mediaItems.find(e => e.id === idDe('multimedia', 1))?._murPublic).toBe(true);
});

test('S5-NODE0-DTO · el DTO S5 no deixa passar metadades privades afegides', async () => {
  const adapter = await client(seccio => [filaS5(seccio, { owner_user_id: 'S5_PRIVATE_OWNER', author_org_id: 'S5_PRIVATE_ORG',
    payload: { EXIF: { GPS: 'S5_PRIVATE_GPS' }, contact_email: 'S5_PRIVATE_EMAIL' } })]);
  const { elements } = await adapter.loadSeccioPage({ seccio: 'mur' });
  expect(elements).toHaveLength(1);
  expect(elements[0].ownerUserId).toBeNull();
  expect(JSON.stringify(elements)).not.toContain('S5_PRIVATE');
});

test('S5-NODE0-DTO · les guardes de la llista de membres continuen tancades', async () => {
  // Marcador S5 d'una altra secció.
  expect(await codiDe((await client(seccio => [filaS5(seccio === 'mur' ? 'mercat' : seccio)])).loadSeccioPage({ seccio: 'mur' })))
    .toBe('BACKEND_RESPOSTA_INVALIDA');
  // Fila rica sense propietari i sense marcador S5.
  const senseMarcador = Object.fromEntries(Object.entries(filaS5('mur')).filter(([clau]) => clau !== '_s5_public'));
  expect(await codiDe((await client(() => [senseMarcador])).loadSeccioPage({ seccio: 'mur' }))).toBe('BACKEND_RESPOSTA_INVALIDA');
  // El marcador només val com a booleà cert, mai com a text.
  expect(await codiDe((await client(() => [{ ...senseMarcador, _s5_public: 'true' }])).loadSeccioPage({ seccio: 'mur' })))
    .toBe('BACKEND_RESPOSTA_INVALIDA');
  // Identificador o instant invàlids també tomben la pàgina, com abans.
  expect(await codiDe((await client(() => [filaS5('mur', { id: 'no-uuid' })])).loadSeccioPage({ seccio: 'mur' }))).toBe('BACKEND_RESPOSTA_INVALIDA');
  expect(await codiDe((await client(() => [filaS5('mur', { created_at: 'ahir' })])).loadSeccioPage({ seccio: 'mur' }))).toBe('BACKEND_RESPOSTA_INVALIDA');
});
