/**
 * Gauntlet v1.2.30 XAT-ACK-ACTOR · Qui signa un missatge ho decidix el servidor
 * per fil: `xat_envia` (20261114000100) llig `v_org` de
 * `xat_participants.com_org_id` i no rep cap actor del client. La barra negra
 * (`token.actor`) no hi participa (XatContext, capçalera; Compositor · quiSigna).
 *
 * El transport d'esta prova és un model fidel d'eixe contracte: la taula de
 * participants decidix `com_org_id`, l'enviament és idempotent per `p_id` i un
 * `p_id` d'un altre fil és SDP-XAT-008. Cap actor no viatja en la petició.
 * Abans de la correcció, un ACK ja desat es refusava (ACK_SERVIDOR_INVALID,
 * retriable:false) quan la barra i el fil no coincidien, i «Torna a provar»
 * tornava a fallar sempre.
 *
 * Viu a src/data perquè la suite ràpida del pre-commit (vitest.precommit.config.js,
 * src/data/**) la córrega; precedent: supabase/xatMultimedia.ruralIndependent.s5.test.js.
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { creaCablejatXatRural } from '../../../sections/xat/cablejatXatRural.js';

const sessio = vi.hoisted(() => ({ generacio: 1 }));
vi.mock('../../identitat.js', async (original) => ({ ...await original(), entradaSessio: () => sessio.generacio }));

const JO = '11111111-1111-4111-8111-111111111111';
const FORN = '22222222-2222-4222-8222-222222222222';
const ALTRA = '33333333-3333-4333-8333-333333333333';
const FIL_PERSONAL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const FIL_FORN = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ID1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const ID2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const config = { dataMode: 'remote', backendUrl: 'http://127.0.0.1:7777', tenantId: null };

let actius;
beforeEach(() => { sessio.generacio = 1; actius = []; });
afterEach(() => { for (const a of actius.splice(0)) a.tanca(); });

/** Model de `xat_envia`: el signant ix de xat_participants, mai de la crida. */
function servidorXatEnvia() {
  const participants = new Map([
    [`${FIL_PERSONAL}:${JO}`, null],
    [`${FIL_FORN}:${JO}`, FORN],
  ]);
  const files = new Map();
  const peticions = [];
  const transport = vi.fn(async (filId, entrada, opcions) => {
    peticions.push({ filId, entrada: { ...entrada }, opcions: { ...opcions } });
    const clau = `${filId}:${JO}`;
    if (!participants.has(clau)) throw Object.assign(new Error('SDP-XAT-006'), { code: '42501' });
    let fila = files.get(entrada.id);
    if (fila && fila.fil_id !== filId) throw Object.assign(new Error('SDP-XAT-008'), { code: '42501' });
    if (!fila) {
      fila = { id: entrada.id, fil_id: filId, seq: files.size + 1, usuari_id: JO,
        com_org_id: participants.get(clau), text: entrada.text, creat_al: '2026-12-02T00:00:00.000Z' };
      files.set(entrada.id, fila);
    }
    // Com l'adaptador supabase/xat.js: porta sempre comOrgId.
    return { id: fila.id, filId, seq: fila.seq, usuariId: JO, comOrgId: fila.com_org_id ?? null,
      text: fila.text, creatAl: fila.creat_al };
  });
  return { transport, files, peticions };
}

function cablejat(actor, transport) {
  const token = { ambit: `persona:${actor ?? 'persona'}`, jo: JO, actor, config };
  const operacio = { token, llinatge: {}, controller: new AbortController() };
  const api = creaCablejatXatRural({ obteToken: () => token, obteOperacio: () => operacio, enviaMissatge: transport });
  actius.push(api);
  return {
    api,
    envia: (filId, id, text) => api.envia(operacio, filId, { id, text }, config),
    estat: (filId, id, text) => api.projecta(
      [{ id, threadId: filId, sender: 'me', text, estatEnviament: 'pendent' }], { id: filId },
    )[0],
  };
}

test('barra en una entitat i fil personal: el servidor signa com a persona i l\'enviament acaba enviat', async () => {
  const servidor = servidorXatEnvia();
  const e = cablejat(FORN, servidor.transport);
  const resultat = await e.envia(FIL_PERSONAL, ID1, 'Bon dia, sóc jo');
  expect(resultat.desat).toMatchObject({ id: ID1, filId: FIL_PERSONAL, seq: 1, comOrgId: null });
  expect(e.estat(FIL_PERSONAL, ID1, 'Bon dia, sóc jo').estatSincronitzacio).toBe('enviat_servidor');
  expect(servidor.files.size).toBe(1);
  // Cap actor no viatja al transport: el servidor no en rep cap.
  expect(servidor.peticions[0].opcions).not.toHaveProperty('comOrgId');
  expect(servidor.peticions[0].opcions).not.toHaveProperty('actorOrgId');
});

test('barra en persona i canal de l\'entitat («Escrius com a» · Entitat): el servidor signa com a entitat i s\'accepta', async () => {
  const servidor = servidorXatEnvia();
  const e = cablejat(null, servidor.transport);
  const resultat = await e.envia(FIL_FORN, ID2, 'Pa calent a les set');
  expect(resultat.desat).toMatchObject({ id: ID2, filId: FIL_FORN, seq: 1, comOrgId: FORN });
  expect(e.estat(FIL_FORN, ID2, 'Pa calent a les set').estatSincronitzacio).toBe('enviat_servidor');
  expect(servidor.files.size).toBe(1);
});

test('«Torna a provar» amb el mateix id després d\'una resposta perduda reconcilia un sol missatge', async () => {
  const servidor = servidorXatEnvia();
  const perdudes = { n: 1 };
  const transport = vi.fn(async (...args) => {
    const fila = await servidor.transport(...args);
    if (perdudes.n-- > 0) throw new TypeError('Failed to fetch');
    return fila;
  });
  const e = cablejat(FORN, transport);
  await expect(e.envia(FIL_PERSONAL, ID1, 'Hola')).rejects.toBeInstanceOf(TypeError);
  expect(e.estat(FIL_PERSONAL, ID1, 'Hola').estatSincronitzacio).toBe('error_reintentable');
  const resultat = await e.envia(FIL_PERSONAL, ID1, 'Hola');
  expect(resultat.desat).toMatchObject({ id: ID1, seq: 1, comOrgId: null });
  // La bombolla del segon intent acaba confirmada pel servidor, no només desada.
  expect(e.estat(FIL_PERSONAL, ID1, 'Hola').estatSincronitzacio).toBe('enviat_servidor');
  expect(servidor.files.size).toBe(1);
  expect(transport).toHaveBeenCalledTimes(2);
});

test('una confirmació d\'una altra persona continua refusada (la identitat sí que es comprova)', async () => {
  const servidor = servidorXatEnvia();
  const transport = vi.fn(async (...args) => ({ ...await servidor.transport(...args), usuariId: ALTRA }));
  const e = cablejat(null, transport);
  await expect(e.envia(FIL_PERSONAL, ID1, 'Hola')).rejects.toMatchObject({ codi: 'ACK_SERVIDOR_INVALID', retriable: false });
  expect(e.estat(FIL_PERSONAL, ID1, 'Hola').estatSincronitzacio).not.toBe('enviat_servidor');
});
