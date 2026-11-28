import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { validaBackendImplementation } from '../backendPort.js';
import { CASOS, contextDeConformitat, executaCas } from '../conformitat/kit.js';
import { configuraBackendSessio, desaSessio, esborraSessio } from '../identitat.js';
import { reiniciaLocalXat } from '../localXat.js';
import * as supabase from './index.js';

/* Kit de conformitat del port (261006) passat a l'adaptador Supabase en mode
   'seed', sense xarxa. Viu ací i no a src/data/conformitat/: E1 de
   tractor-enxufe només deixa importar l'adaptador des de src/data/supabase/.
   El Bloc local desa a IndexedDB, que jsdom no té: el mateix adaptador local
   (createLocalNotesAdapter) amb un magatzem en memòria. La resta (localXat,
   localPerfils, la llavor) és la de producció. */
vi.mock('../localNotes.js', async (original) => {
  const real = await original();
  const files = new Map();
  const memoria = {
    async read(clau) { return structuredClone(files.get(clau) || {}); },
    async mutate(clau, transforma) {
      const valor = transforma(structuredClone(files.get(clau)));
      files.set(clau, structuredClone(valor));
      return valor;
    }
  };
  return { ...real, localNotes: real.createLocalNotesAdapter(memoria) };
});

/* v1.2.28 · Integració C3 (decisió D-C3-3 de l'integrador) · L'adaptador només anuncia 'perfilsPublics' (CX-2) amb
   VITE_SDP_DIRECTORI_PERSONES=1, el build de després d'aplicar el kit SQL CX-1. Esta passada certifica eixe build,
   amb totes les garanties del kit de Codex (els tres casos en seed i en remote, i la crida anònima a la RPC de
   columnes blanques). El build sense bandera el certifica directoriPersones.senseBandera.dc33.test.js. */
vi.hoisted(() => { vi.stubEnv('VITE_SDP_DIRECTORI_PERSONES', '1'); });

/* Auditoria 261007 (B) · La passada remota parla amb un doble del servidor:
   supabase-js (el client de les RPC i del canal del Xat) es canvia només
   mentre dura la passada; la resta del mòdul és el de producció. */
const servidor = vi.hoisted(() => ({ actiu: false, client: null, fetch: null }));
vi.mock('./config.js', async (original) => {
  const real = await original();
  return { ...real, getClient: async (config) => (servidor.actiu ? servidor.client : real.getClient(config)) };
});

/* Cap petició de xarxa en mode 'seed', i ho comprovem. En la passada remota,
   cada petició va al doble del servidor. */
const xarxaSeed = vi.fn(() => { throw new Error('XARXA_PROHIBIDA_A_LA_CONFORMITAT'); });
const fetchDeProva = vi.fn((...args) => (servidor.actiu ? servidor.fetch(...args) : xarxaSeed(...args)));
beforeAll(() => {
  vi.stubGlobal('fetch', fetchDeProva);
  reiniciaLocalXat();
});
afterAll(() => {
  vi.unstubAllGlobals();
  reiniciaLocalXat();
});

/* L'spread fa falta: vitest pot exposar els exports del mòdul amb getters, i el
   port rebutja els accessors (index.test.js). */
const adaptador = { ...supabase };
/* En llavor, salut i xatDePagina només en validen la forma: el config va sense URL a posta (cap sonda). */
const ctx = contextDeConformitat({ config: { dataMode: 'seed' }, escriptures: true, escenaris: { compteModeProva: true } });
const resultats = new Map();
const invocatsSeed = new Set();
const omissionsFedi17 = context => CASOS.slice(99).flatMap(c => {
  if (c.capacitat && typeof adaptador[c.metode] !== 'function') return [`${c.metode}: capacitat ${c.capacitat} absent`];
  const buides = c.requerix.filter(k => !context[k]);
  return buides.length ? [`${c.metode}: sense ${buides.join(', ')} (un cas anterior no l'ha deixat)`] : [];
});

describe('conformitat del port · Supabase en mode seed', () => {
  test('el port l’accepta: nucli sencer i cap capacitat a mitges', () => {
    expect(() => validaBackendImplementation(adaptador)).not.toThrow();
  });

  /* En ordre: cada cas pot deixar al context el que necessita el següent. */
  for (const [index, c] of CASOS.entries()) {
    test(`${index + 1}. ${c.titol}`, async () => {
      let crides = 0;
      const instrumentat = { ...adaptador };
      if (typeof adaptador[c.metode] === 'function') instrumentat[c.metode] = (...args) => { crides++; invocatsSeed.add(c.metode); return adaptador[c.metode](...args); };
      const resultat = await executaCas(c, instrumentat, ctx);
      expect(crides).toBe(resultat.estat === 'omés' ? 0 : 1);
      if (c.metode === 'demanaBaixa' && c.requerix.includes('compteOperatiu') && resultat.estat === 'ok') expect(adaptador.getCurrentUser()).toBeNull();
      resultats.set(index, resultat);
      expect(resultat.falles, resultat.falles.join(' · ')).toEqual([]);
      expect(resultat.estat).not.toBe('falla');
    });
  }

  test('només s’ometen la capacitat absent i les lectures administratives sense opt-in', () => {
    const omesos = CASOS.map((c, index) => [c, resultats.get(index)])
      .filter(([, resultat]) => resultat?.estat === 'omés')
      .map(([c, resultat]) => `${c.metode}: ${resultat.motiu}`);
    /* T2 · D04/D10 (D-3) · Supabase llig les dades obertes però no les restaura: els dos casos del kit
       (el lot invàlid i, Gauntlet D-01, el conflicte d'identificador) s'ometen per la capacitat. */
    expect(omesos).toEqual([
      ...Array(2).fill('restauraDadesObertes: capacitat restauracioDadesObertes absent'),
      "adminLlistaPobles: sense adminMultipobleAutoritzat (un cas anterior no l'ha deixat)",
      "adminLligPersonalitzacio: sense adminMultipobleAutoritzat, tenantAdministrat (un cas anterior no l'ha deixat)",
      ...omissionsFedi17(ctx)
    ]);
    expect(resultats.size).toBe(CASOS.length);
  });

  test('cens d’invocacions reals i omissions seed', () => {
    const omesos = [...resultats.values()].filter(r => r.estat === 'omés').length;
    console.info('FEDI17_CENS', JSON.stringify({ passada: 'Supabase seed', casos: CASOS.length, correctes: CASOS.length - omesos, omesos, invocats: [...invocatsSeed].sort() }));
    expect(adaptador.getCurrentUser()).toBeNull();
  });

  test('cap petició de xarxa en tota la passada' , () => {
    expect(xarxaSeed).not.toHaveBeenCalled();
  });
});

/* ═══════════════ Auditoria 261007 (B) · La passada en 'remote' ═══════════════
   La passada en seed certifica els magatzems locals (localXat, localNotes,
   localPerfils): en seed cada mètode torna abans del codi remot, i ni
   mapejaFil, ni nota(), ni cap RPC o filtre PostgREST passaven pel kit. Esta
   segona passada corre el kit sencer contra el codi que va a producció, amb un
   doble del servidor:
   · supabase-js fals per al Xat: xat_fils_meus, xat_historial, xat_envia,
     xat_marca, membres_del_poble i el canal privat;
   · fetch fals per a PostgREST i GoTrue: app_content, section_submissions,
     notes (amb el PATCH buit i la verificació del 409), profiles,
     list_my_organizations, organization_directory, user_platform_roles i
     /auth/v1/health;
   · una sessió real (identitat.js) i un tenantId UUID.
   Com Postgres, el doble rebutja amb 22P02 un paràmetre uuid que no és cap
   UUID: si el kit triara una fila sintètica del Xat (Conversa.perDefecte,
   xatsPerDefecte.js), la passada cauria.
   Límit honest: són captures congelades amb els noms de columna de les
   migracions (2609272200_xat_entitats.sql, 2609282100_xat_de_pagina.sql).
   No detecten un canvi d'esquema al servidor: per a això cal una prova de fum
   contra una branca de Supabase. */

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POBLE = '7a1b2c3d-4e5f-4a60-8b71-c2d3e4f5a6b7';
const PERSONA = '1d2e3f40-5a6b-4c7d-8e9f-a0b1c2d3e4f5';
const VEINA = '2e3f4051-6b7c-4d8e-9fa0-b1c2d3e4f5a6';
const FIL = '3f405162-7c8d-4e9f-a0b1-c2d3e4f5a6b7';
const ORIGEN = 'http://localhost:54321';
const JWT = 'jwt-opac-de-conformitat';
const CONFIG_REMOT = Object.freeze({ dataMode: 'remote', supabaseUrl: ORIGEN, supabaseAnonKey: 'sb_publishable_proves', tenantId: POBLE });

const ARA = '2026-10-07T10:00:00+00:00';
const missatgeDelServidor = (seq, usuari, cos) => ({
  id: `4a5b6c7d-8e9f-4a0b-9c1d-${String(seq).padStart(12, '0')}`, fil_id: FIL, seq, usuari_id: usuari,
  autor_nom: usuari === PERSONA ? 'Persona de conformitat' : 'Veïna', com_org_id: null, cos, tipus: 'text',
  resposta_a: null, editat_al: null, esborrat_al: null, metadades: {}, es_ia: false, creat_al: ARA
});

/** Un estat nou del doble per a cada passada: res no es filtra d'una a l'altra. */
function estatDelServidor() {
  return {
    rutesDesconegudes: [],
    autoritzacions: new Set(),
    anonimes: [],
    notes: new Map(),
    consentiments: [],
    identitatXifrada: null, fraseXifrada: null, llibretaXifrada: null,
    missatges: [missatgeDelServidor(1, VEINA, 'Bon dia!'), missatgeDelServidor(2, PERSONA, 'Hola, veïna')],
    marca: { rebut: 2, llegit: 1 },
    canalsTancats: [],
    /* Decisió 4 · Les publicacions dels veïns per secció (section_submissions);
       null és la del Mur de sempre (SUBMISSIO_DEL_MUR, declarada més avall). */
    publicacions: null
  };
}
let estat = estatDelServidor();

/* Una fila de xat_fils_meus amb totes les columnes de la migració. */
const filDelServidor = () => {
  const ultim = estat.missatges.at(-1);
  return {
    id: FIL, tipus: 'directe', titol: null, imatge_url: null, actualitzat_al: ultim.creat_al,
    altres_noms: ['Veïna'], ultim_text: ultim.cos, ultim_al: ultim.creat_al, ultim_autor_id: ultim.usuari_id,
    ultim_seq: ultim.seq, llegit_fins_seq: estat.marca.llegit, rebut_fins_seq: estat.marca.rebut,
    llegit_pels_altres_fins_seq: 1, no_llegits: Math.max(0, ultim.seq - estat.marca.llegit),
    arxivat_al: null, fixat_al: null, silenciat_fins_al: null, preferit_al: null, no_llegit_manual: false,
    org_id: null, entitat_nom: null, com_entitat: false,
    altres: [{ id: VEINA, nom: 'Veïna', tipus: 'persona', avatarUrl: null }],
    comunitat_id: null, subjecte_tipus: null, subjecte_id: null, subjecte_ruta: null, subjecte_titol: null,
    subjecte_uri: null, rol: 'membre', participants: 2
  };
};

/* Els paràmetres uuid de les RPC del Xat: Postgres rebutja un text que no ho és. */
const PARAMETRES_UUID = ['p_fil_id', 'p_tenant_id', 'p_id', 'p_altre_usuari', 'p_resposta_a'];
const errorUuid = (valor) => ({
  data: null, error: { code: '22P02', message: `invalid input syntax for type uuid: "${valor}"`, details: null, hint: null }
});

const RPC_DEL_XAT = {
  xat_fils_meus: () => [filDelServidor()],
  crea_fil_directe: () => FIL,
  xat_historial: ({ p_abans_de_seq: abans, p_limit: limit }) => estat.missatges
    .filter((m) => abans === null || m.seq < abans).slice(-limit).reverse(),
  xat_nous: ({ p_despres_de_seq: despres }) => estat.missatges.filter((m) => m.seq > despres),
  xat_envia: ({ p_id: id, p_text: text }) => {
    const ja = estat.missatges.find((m) => m.id === id);
    const fila = ja || missatgeDelServidor(estat.missatges.length + 1, PERSONA, text);
    if (!ja) estat.missatges.push({ ...fila, id });
    const desat = estat.missatges.find((m) => m.id === id);
    return [{ id: desat.id, seq: desat.seq, creat_al: desat.creat_al, usuari_id: PERSONA, com_org_id: null, autor_nom: desat.autor_nom }];
  },
  xat_marca: ({ p_rebut_fins: rebut, p_llegit_fins: llegit }) => {
    estat.marca.llegit = Math.max(estat.marca.llegit, llegit ?? 0);
    estat.marca.rebut = Math.max(estat.marca.rebut, rebut ?? 0, estat.marca.llegit);
    return [{ rebut_fins_seq: estat.marca.rebut, llegit_fins_seq: estat.marca.llegit }];
  },
  membres_del_poble: () => [{ usuari_id: VEINA, nom: 'Veïna', fil_id: FIL, tipus: 'persona', avatar_url: null }],
  /* B8C-2 (marató 261101_2143) · xat_silencia(p_fil_id, p_durada) de B8-SERVIDOR §2.9: la data de fi la
     posa el rellotge del servidor ('sempre' → 9999-12-31 00:00:00 UTC, 'cap' → null). */
  xat_silencia: ({ p_durada: durada }) => (durada === 'cap' ? null
    : durada === 'sempre' ? '9999-12-31T00:00:00+00:00'
      : new Date(Date.now() + (durada === '8h' ? 8 : 7 * 24) * 3600000).toISOString())
};

/* El client de supabase-js: rpc() i el canal privat. Les consultes es poden
   esperar i porten abortSignal(), com les de PostgrestBuilder. */
const consulta = (resultat) => Object.assign(Promise.resolve(resultat), { abortSignal() { return this; } });
function clientFals() {
  return {
    rpc(nom, parametres = {}) {
      const dolent = PARAMETRES_UUID.find((clau) => parametres[clau] != null && !RE_UUID.test(String(parametres[clau])));
      if (dolent) return consulta(errorUuid(parametres[dolent]));
      if (nom === 'crea_fil_directe') expect(parametres).toEqual({ p_tenant_id: POBLE, p_altre_usuari: VEINA, p_titol: 'Conformitat directa' });
      const respon = RPC_DEL_XAT[nom];
      if (!respon) {
        estat.rutesDesconegudes.push(`rpc ${nom}`);
        return consulta({ data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nom}` } });
      }
      return consulta({ data: structuredClone(respon(parametres)), error: null });
    },
    channel(nom) {
      const canal = { nom, on() { return canal; }, subscribe(avisa) { avisa?.('SUBSCRIBED'); return canal; } };
      return canal;
    },
    async removeChannel(canal) { estat.canalsTancats.push(canal.nom); return 'ok'; },
    /* Pla 261018_1605 (Tasca 4, D8) · La biblioteca del Perfil: el bucket
       públic, buit. El kit no esborra mai res: un remove() seria una ruta
       desconeguda. */
    storage: {
      from(cubell) {
        return {
          async list() { return cubell === 'mitjans' ? { data: [], error: null } : { data: null, error: { message: `bucket ${cubell}` } }; },
          async remove(rutes) { estat.rutesDesconegudes.push(`remove ${cubell} ${rutes}`); return { data: [], error: null }; }
        };
      }
    }
  };
}

/* ── PostgREST i GoTrue ── */
const resposta = (cos, { status = 200, contentRange = null } = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (nom) => (nom.toLowerCase() === 'content-range' ? contentRange : null) },
  json: async () => structuredClone(cos),
  text: async () => (cos === null ? '' : JSON.stringify(cos))
});

const COLUMNES_NOTA = { subtitle: null, lead: null, copyright: '', categories: [], tags: [], hero_image: null, logo_image: null,
  is_published: false, published_submission_id: null, status: 'activa', trashed_at: null, origen: null };
const eq = (valor) => (typeof valor === 'string' && valor.startsWith('eq.') ? valor.slice(3) : null);

function rutaDeNotes(url, metode, cos) {
  const p = url.searchParams;
  if (metode === 'POST') {
    const fila = { ...COLUMNES_NOTA, ...cos, revision: 0, created_at: ARA, updated_at: ARA };
    estat.notes.set(fila.id, fila);
    return resposta([fila], { status: 201 });
  }
  const id = eq(p.get('id'));
  if (metode === 'PATCH') {
    const fila = estat.notes.get(id);
    /* La revisió vella no toca cap fila: PostgREST torna una llista buida. */
    if (!fila || String(fila.revision) !== eq(p.get('revision'))) return resposta([]);
    Object.assign(fila, cos, { revision: fila.revision + 1, updated_at: ARA });
    return resposta([fila]);
  }
  /* P1-27 · L'esborrat definitiu (cicleNotes), com PostgREST amb
     return=representation: la fila esborrada, o una llista buida si la nota no
     hi és o la revisió és vella. Sense esta branca, el DELETE cauria en el
     camí de lectura i el kit no veuria si s'esborra de veres. */
  if (metode === 'DELETE') {
    const fila = estat.notes.get(id);
    if (!fila || fila.tenant_id !== eq(p.get('tenant_id')) || String(fila.revision) !== eq(p.get('revision'))) return resposta([]);
    estat.notes.delete(id);
    return resposta([fila]);
  }
  const propies = [...estat.notes.values()].filter((n) => n.tenant_id === eq(p.get('tenant_id')));
  if (p.get('select') === 'id') return resposta(propies.filter((n) => n.id === id).map((n) => ({ id: n.id })));
  const actives = propies.filter((n) => n.owner_user_id === eq(p.get('owner_user_id')) && n.status === 'activa');
  if (id) return resposta(actives.filter((n) => n.id === id).slice(0, 1));
  const pagina = actives.sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, Number(p.get('limit')));
  return resposta(pagina, { contentRange: pagina.length ? `0-${pagina.length - 1}/${actives.length}` : '*/0' });
}

const SUBMISSIO_DEL_MUR = {
  id: '5b6c7d8e-9fa0-4b1c-8d2e-3f4a5b6c7d8e', title: 'Fira de tardor', created_at: ARA, updated_at: ARA,
  tenant_id: POBLE, section_id: 'mur', description: 'Entradeta pública', public_content: 'Cos públic'
};

/* R21: el doble exposa únicament la RPC pública escalar; un GET cru a
   section_submissions és un error. El keyset es passa amb paràmetres tipats. */
function rutaDePublicacions(url, opcions) {
  if (opcions.method === 'POST') {
    const files = JSON.parse(opcions.body);
    estat.publicacioDesada = structuredClone(files[0]);
    return resposta(files);
  }
  estat.rutesDesconegudes.push('GET cru section_submissions');
  return resposta({ code: '42501', message: 'permission denied' }, { status: 403 });
}
function rutaDelMurPublic(url, opcions) {
  expect(opcions.method || 'GET').toBe('GET');
  const membre = url.pathname.endsWith('llig_mur_membres');
  expect(opcions.headers.Authorization).toBe(`Bearer ${membre ? JWT : CONFIG_REMOT.supabaseAnonKey}`);
  const p = url.searchParams;
  expect(p.get('p_tenant_id')).toBe(POBLE);
  expect([...p.keys()].every(k => ['p_tenant_id','p_section_id','p_limit','p_before_created_at','p_before_id'].includes(k))).toBe(true);
  const publicacions = estat.publicacions || { mur: [SUBMISSIO_DEL_MUR] };
  let files = [...(publicacions[p.get('p_section_id')] || [])];
  if (p.has('p_before_created_at') || p.has('p_before_id')) {
    const instant = p.get('p_before_created_at');
    const id = p.get('p_before_id');
    expect(instant).toBeTruthy(); expect(id).toMatch(RE_UUID);
    files = files.filter(f => Date.parse(f.created_at) < Date.parse(instant)
      || (Date.parse(f.created_at) === Date.parse(instant) && f.id < id));
  }
  files.sort((a,b) => (Date.parse(b.created_at)-Date.parse(a.created_at)) || (a.id<b.id ? 1 : -1));
  const pagina = files.slice(0,Number(p.get('p_limit')));
  // Una RPC amb LIMIT no promet que Content-Range siga el total original.
  return resposta(membre ? { lectura: 'membre', files: pagina.map(f => ({ ...f, owner_user_id: PERSONA, author_org_id: null,
    payload: { title: f.title, content: f.public_content, author_name: 'Persona de prova', ...f.payload } })) } : pagina);
}

/* Pla 261022_1955 (Cercador Universal, T1; Gauntlet, crític de dades) · La
   vista organization_directory. Una consulta d'una fitxa (slug o id: la de
   loadPerfilPublic) no troba ningú, com abans. Un llistat (listPublicOrganizations)
   rep una fila realista amb NOMÉS les columnes demanades; amb select=* també
   el correu que la taula guarda (contact_email), perquè una regressió a
   select=* no passe per bona. */
const FILA_DEL_DIRECTORI = Object.freeze({
  id: '00000000-0000-4000-8000-0000000000d1', tenant_id: POBLE, slug: 'lafiguera', name: 'La Figuera', kind: 'company',
  parent_organization_id: null, lema: '', description: 'Natural art', logo_url: '', hero_url: '', presentacio_html: '',
  copyright: '', town_name: 'La Torre de les Maçanes', created_at: '2026-10-22T17:29:24Z', updated_at: null,
  contact_email: 'figuera@poble.invalid'
});
function rutaDelDirectori(p) {
  if (p.has('slug') || p.has('id') || p.has('or')) return resposta([]);
  /* P1-11 (pla 261024_2230) · El filtre per poble, com PostgREST: town_name=eq.<nom>. */
  if (p.has('town_name') && p.get('town_name') !== `eq.${FILA_DEL_DIRECTORI.town_name}`) return resposta([]);
  const select = p.get('select') || '*';
  if (select === '*') return resposta([FILA_DEL_DIRECTORI]);
  const columnes = select.split(',').filter((columna) => Object.hasOwn(FILA_DEL_DIRECTORI, columna));
  return resposta([Object.fromEntries(columnes.map((columna) => [columna, FILA_DEL_DIRECTORI[columna]]))]);
}

function fetchDelServidor(entrada, opcions = {}) {
  const url = new URL(String(entrada));
  const metode = opcions.method || 'GET';
  const cos = typeof opcions.body === 'string' ? JSON.parse(opcions.body) : undefined;
  if (url.origin !== ORIGEN) throw new TypeError('Failed to fetch');
  if (url.pathname === '/auth/v1/health') return Promise.resolve(resposta({}));
  /* T2 · D04/D10 · Una petició amb la clau pública (anonim:true) es registra a part, amb la ruta. */
  if (opcions.headers?.Authorization === `Bearer ${CONFIG_REMOT.supabaseAnonKey}`) {
    estat.anonimes.push(`${metode} ${url.pathname}?key=${url.searchParams.get('key')}&tenant_id=${url.searchParams.get('tenant_id')}`);
  } else estat.autoritzacions.add(opcions.headers?.Authorization ?? null);
  const p = url.searchParams;
  const parametresFedi17 = {
    xat_publica_identitat: { p_kid_anterior: null, p_declaracio: { kid: 'kid-opac' }, p_autofirma: 'firma-opaca', p_firma_continuitat: null },
    xat_la_meua_identitat: {}, xat_desa_frase: { p_kid: 'kid-opac', p_frase: 'frase-xifrada-opaca' },
    xat_desa_llibreta: { p_comptador: 0, p_llibreta: { iv: 'iv-opac', ct: 'ct-opac', firma: 'firma-opaca' } },
    xat_la_meua_llibreta: {}, xat_estat_xifrat: { p_fils: [FIL] }, xat_epoques_del_fil: { p_fil_id: FIL, p_des_de: 0 },
    xat_meus_sobres: { p_fil_id: FIL, p_epoques: [1] },
    xat_envia_xifrat: { p_id: ctxRemot.idXifrat, p_fil_id: FIL, p_resposta_a: null, p_xifrat: { ct: 'ct-opac' }, p_epoca_nova: null },
    estat_baixa: {}, cancela_baixa: {}, demana_baixa: { p_motiu: 'conformitat' }, estat_consentiment: {},
    registra_consentiment: { p_tipus: 'analitica', p_versio: 'conformitat-v1' }, revoca_consentiment: { p_tipus: 'analitica' }, exporta_les_meues_dades: {}
  };
  const nomRpc = url.pathname.replace('/rest/v1/rpc/', '');
  if (Object.hasOwn(parametresFedi17, nomRpc)) { expect(metode).toBe('POST'); expect(cos).toEqual(parametresFedi17[nomRpc]); }
  if (url.pathname === '/auth/v1/user' && metode === 'PUT') expect(cos).toEqual({ password: 'Prova-no-real-120!' });
  /* Onada 11 (261010; prompt 261010_1730, tasca 2) · L'API MFA de GoTrue, com
     la documenta Supabase: un factor que no existix és 404 mfa_factor_not_found
     (repte, verify i retirada). */
  const factor = /^\/auth\/v1\/factors\/([^/]+)(?:\/(challenge|verify))?$/.exec(url.pathname);
  if (factor) return Promise.resolve(resposta({ code: 404, error_code: 'mfa_factor_not_found', msg: 'Factor not found' }, { status: 404 }));
  const ruta = {
    /* Onada 11 · El compte de conformitat no té cap factor inscrit; este node
       no té el TOTP habilitat, i una inscripció es rebutja com fa GoTrue. */
    '/auth/v1/user': () => resposta({ id: PERSONA, email: 'conformitat@poble.invalid', factors: [] }),
    '/auth/v1/logout': () => resposta(null, { status: 204 }),
    '/rest/v1/rpc/xat_publica_identitat': () => { estat.identitatXifrada = { usuari_id: PERSONA, kid: cos.p_declaracio.kid, sig_pub: 'sig-opaca', dh_pub: 'dh-opaca', declaracio: cos.p_declaracio, autofirma: cos.p_autofirma }; return resposta([{ kid: estat.identitatXifrada.kid }]); },
    '/rest/v1/rpc/xat_la_meua_identitat': () => resposta([estat.identitatXifrada]),
    '/rest/v1/rpc/xat_desa_frase': () => { estat.fraseXifrada = cos.p_frase; return resposta(true); },
    '/rest/v1/rpc/xat_desa_llibreta': () => { estat.llibretaXifrada = { ...cos.p_llibreta, kid: 'kid-opac', comptador: cos.p_comptador + 1 }; return resposta(estat.llibretaXifrada.comptador); },
    '/rest/v1/rpc/xat_la_meua_llibreta': () => resposta(estat.llibretaXifrada),
    '/rest/v1/rpc/xat_estat_xifrat': () => resposta(cos.p_fils.map(fil_id => ({ fil_id, epoca: '1', e2ee_des_de_seq: '3' }))),
    '/rest/v1/rpc/xat_epoques_del_fil': () => resposta([{ epoca: '1', autor_id: PERSONA, declaracio: { opac: true }, firma: 'firma-opaca' }]),
    '/rest/v1/rpc/xat_meus_sobres': () => resposta(cos.p_epoques.map(epoca => ({ epoca, receptor: PERSONA, kid_receptor: 'kid-opac', enc: 'enc-opac', ct: 'ct-opac' }))),
    '/rest/v1/xat_reembolcalls': () => resposta([]),
    '/rest/v1/rpc/xat_envia_xifrat': () => resposta({ id: cos.p_id, fil_id: cos.p_fil_id, seq: '50', cos: null, usuari_id: PERSONA, xifrat: cos.p_xifrat, creat_al: ARA }),
    '/rest/v1/rpc/estat_baixa': () => resposta({ demanada: false, demanada_al: null, purga_prevista_al: null }),
    '/rest/v1/rpc/cancela_baixa': () => resposta({ cancelada: true }),
    '/rest/v1/rpc/demana_baixa': () => resposta({ demanada_al: ARA, purga_prevista_al: '2026-11-06T10:00:00Z' }),
    '/rest/v1/rpc/estat_consentiment': () => resposta({ versio_vigent: 'conformitat-v1', url: null, text_sha256: null, consentiments: [...new Map(estat.consentiments.map(a => [a.tipus, a])).values()], cal_reconsentir: true }),
    '/rest/v1/rpc/registra_consentiment': () => { estat.consentiments.push({ tipus: cos.p_tipus, versio: cos.p_versio, accio: 'accepta', al: ARA }); return resposta(null, { status: 204 }); },
    '/rest/v1/rpc/revoca_consentiment': () => { estat.consentiments.push({ tipus: cos.p_tipus, versio: null, accio: 'revoca', al: ARA }); return resposta(null, { status: 204 }); },
    '/rest/v1/rpc/exporta_les_meues_dades': () => resposta({ format: 'socdepoble.exportacio.v1', perfil: { id: PERSONA }, generat_al: ARA, notes: [], consentiments: estat.consentiments.map(a => ({ tipus: a.tipus, accio: a.accio, versio_politica: a.versio, al: a.al })), baixa: null }),
    '/auth/v1/factors': () => resposta({ code: 422, error_code: 'mfa_totp_enroll_not_enabled', msg: 'MFA enroll is disabled for TOTP' }, { status: 422 }),
    /* Onada 11 · Les RPC del Tauler darrere de private.es_superadmin() (aal2):
       la sessió de conformitat no té el segon factor i PostgREST torna el 42501. */
    '/rest/v1/rpc/llig_publicadors_registrats': () => resposta({
      recursTipus: cos.p_tipus, recursId: cos.p_recurs_id, versio: 0, publicadorsRegistrats: []
    }),
    '/rest/v1/rpc/admin_desa_contingut': () => resposta({ code: '42501', details: null, hint: null, message: 'SDP-ADMIN-003: cal confirmar el segon factor (aal2).' }, { status: 403 }),
    '/rest/v1/rpc/admin_historial_contingut': () => resposta({ code: '42501', details: null, hint: null, message: 'SDP-ADMIN-003: cal confirmar el segon factor (aal2).' }, { status: 403 }),
    '/rest/v1/app_content': () => {
      const claus = /^in\.\((.*)\)$/.exec(p.get('key') || '')?.[1]?.split(',') || [];
      return resposta(claus.includes('towns')
        ? [{ key: 'towns', payload: [{ id: 'la-torre', name: 'La Torre de les Maçanes' }], version: 1 }, { key: 'agents', payload: [], version: 1 }]
        : []);
    },
    '/rest/v1/section_submissions': () => rutaDePublicacions(url, opcions),
    '/rest/v1/rpc/llig_mur_public': () => rutaDelMurPublic(url,opcions),
    '/rest/v1/rpc/llig_mur_membres': () => rutaDelMurPublic(url,opcions),
    '/rest/v1/notes': () => rutaDeNotes(url, metode, cos),
    '/rest/v1/note_folders': () => {
      expect(metode).toBe('GET');expect(p.get('select')).toBe('id,nom');
      expect(p.get('tenant_id')).toBe(`eq.${POBLE}`);expect(p.get('owner_user_id')).toBe(`eq.${PERSONA}`);
      expect(p.get('order')).toBe('id.asc');expect(p.get('limit')).toBe('500');
      expect(p.get('id')).toBeNull(); // primera pàgina; les següents usen cursor id=gt.<últim>
      return resposta([]);
    },
    '/rest/v1/profiles': () => resposta(eq(p.get('id')) === PERSONA ? [{ id: PERSONA, full_name: 'Persona de conformitat', visibility: 'private' }] : []),
    '/rest/v1/rpc/list_my_organizations': () => resposta([]),
    '/rest/v1/rpc/directori_persones_publiques': () => resposta([]),
    '/rest/v1/rpc/admin_list_users': () => resposta([{ id: PERSONA }]),
    '/rest/v1/rpc/admin_list_organizations': () => resposta([]),
    '/rest/v1/organization_claims': () => resposta([]),
    '/rest/v1/organization_directory': () => rutaDelDirectori(p),
    '/rest/v1/user_platform_roles': () => resposta([]),
    /* Fase D (261020, tasca 2) · La moderació (2610201500): la persona de
       conformitat no ha bloquejat ningú ni ha acceptat encara les normes. */
    '/rest/v1/bloquejos': () => resposta([]),
    '/rest/v1/rpc/estat_normes_convivencia': () => resposta({ versio: cos?.p_versio ?? null, acceptada_al: null }),
    /* T8b · P0-23 (BOT-A2; assalt 261101) · La versió mínima de l'app nativa
       (2611011510): el build 2 a les dues plataformes, i null per a qualsevol altra. */
    '/rest/v1/rpc/versio_minima_client': () => resposta(['ios', 'android'].includes(cos?.p_plataforma)
      ? { versio_minima: 2, enllac: cos.p_plataforma === 'android' ? 'https://play.google.com/store/apps/details?id=org.socdepoble.app' : null }
      : null),
    /* T6b (IDEA-14) · Els seguiments (2610241430): la persona de conformitat
       no seguix ningú i no la seguix ningú. Com Postgres, un p_id que no és
       cap UUID és un 22P02. */
    '/rest/v1/rpc/estat_seguiment': () => (RE_UUID.test(String(cos?.p_id ?? ''))
      ? resposta({ seguint: false, creat_al: null })
      : resposta({ code: '22P02', message: 'invalid input syntax for type uuid' }, { status: 400 })),
    '/rest/v1/rpc/els_meus_seguiments': () => resposta([]),
    '/rest/v1/rpc/qui_em_segueix': () => resposta([]),
    /* IDEA-22 (pla 261025_0045, T5; Directiva del Mestre 261025) · segueix
       (2610250100): la persona de conformitat no administra cap entitat
       (SDP-SEG-007, 42501, el 403 de PostgREST) ni té cap veïna (SDP-SEG-002). */
    '/rest/v1/rpc/segueix': () => (cos?.p_com
      ? resposta({ code: '42501', details: null, hint: null, message: "SDP-SEG-007: no administres l'entitat amb què vols connectar." }, { status: 403 })
      : resposta({ code: '22023', details: null, hint: null, message: 'SDP-SEG-002: no trobem esta persona o esta entitat, o no la pots seguir.' }, { status: 400 })),
    /* IDEA-22, punt 2 (pla 261025_0200) · La titular (2610250300): cap
       organització no ha triat mostrar la seua (cap fila), i la persona de
       conformitat no és propietària de res (SDP-TIT-001, 42501, el 403). */
    '/rest/v1/rpc/titular_public': () => resposta([]),
    '/rest/v1/rpc/estat_titular_public': () => resposta({ code: '42501', details: null, hint: null, message: "SDP-TIT-001: només la propietària de l'organització pot triar si es mostra com a titular." }, { status: 403 }),
    '/rest/v1/rpc/marca_titular_public': () => resposta({ code: '42501', details: null, hint: null, message: "SDP-TIT-001: només la propietària de l'organització pot triar si es mostra com a titular." }, { status: 403 })
  }[url.pathname];
  if (!ruta) {
    estat.rutesDesconegudes.push(`${metode} ${url.pathname}`);
    return Promise.resolve(resposta({ message: 'ruta desconeguda del doble' }, { status: 404 }));
  }
  return Promise.resolve(ruta());
}

const ctxRemot = contextDeConformitat({ config: CONFIG_REMOT, escriptures: true, escenaris: { compteOperatiu: true, publicacioOperativa: true, credencialsDeProva: true, destinatariDirecte: VEINA, transportXifrat: true } });
const resultatsRemots = new Map();
const invocatsRemots = new Set();

describe('conformitat del port · Supabase en mode remote (Auditoria 261007 B)', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_SDP_COPUBLICACIO', '1');
    estat = estatDelServidor();
    Object.assign(servidor, { actiu: true, client: clientFals(), fetch: fetchDelServidor });
    configuraBackendSessio(CONFIG_REMOT);
    expect(desaSessio({ access_token: JWT, user: { id: PERSONA, email: 'conformitat@poble.invalid' } })).toBe(true);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    esborraSessio({ abast: 'tot' });
    Object.assign(servidor, { actiu: false, client: null, fetch: null });
  });

  for (const [index, c] of CASOS.entries()) {
    test(`${index + 1}. ${c.titol}`, async () => {
      let crides = 0;
      const instrumentat = { ...adaptador };
      if (typeof adaptador[c.metode] === 'function') instrumentat[c.metode] = (...args) => { crides++; invocatsRemots.add(c.metode); return adaptador[c.metode](...args); };
      const resultat = await executaCas(c, instrumentat, ctxRemot);
      expect(crides).toBe(resultat.estat === 'omés' ? 0 : 1);
      if (c.metode === 'demanaBaixa' && c.requerix.includes('compteOperatiu') && resultat.estat === 'ok') expect(adaptador.getCurrentUser()).toBeNull();
      resultatsRemots.set(index, resultat);
      expect(resultat.falles, resultat.falles.join(' · ')).toEqual([]);
      expect(resultat.estat).not.toBe('falla');
    });
  }

  test('només s’ometen la capacitat absent i les lectures administratives sense opt-in; el fil és real', () => {
    const omesos = CASOS.map((c, index) => [c, resultatsRemots.get(index)])
      .filter(([, resultat]) => resultat?.estat === 'omés')
      .map(([c, resultat]) => `${c.metode}: ${resultat.motiu}`);
    /* La sessió d'esta passada no té aal2: no activa les lectures privades del kit.
       Els rebutjos d'abast invàlid sí que s'executen, abans del transport. */
    expect(omesos).toEqual([
      ...Array(2).fill('restauraDadesObertes: capacitat restauracioDadesObertes absent'),
      "adminLlistaPobles: sense adminMultipobleAutoritzat (un cas anterior no l'ha deixat)",
      "adminLligPersonalitzacio: sense adminMultipobleAutoritzat, tenantAdministrat (un cas anterior no l'ha deixat)",
      ...omissionsFedi17(ctxRemot),
    ]);
    expect(resultatsRemots.size).toBe(CASOS.length);
    expect(ctxRemot.filId).toBe(FIL);
    expect(ctxRemot.filEscrivible).toBe(FIL);
  });

  test('cens d’invocacions reals i omissions remote', () => {
    const omesos = [...resultatsRemots.values()].filter(r => r.estat === 'omés').length;
    console.info('FEDI17_CENS', JSON.stringify({ passada: 'Supabase remote doble', casos: CASOS.length, correctes: CASOS.length - omesos, omesos, invocats: [...invocatsRemots].sort() }));
    expect(adaptador.getCurrentUser()).toBeNull();
  });

  test('el doble ha vist el que esperava: rutes conegudes, la sessió i el canal tancat', () => {
    expect(estat.rutesDesconegudes).toEqual([]);
    expect([...estat.autoritzacions]).toEqual([`Bearer ${JWT}`]);
    /* Les dades obertes ixen amb la clau pública fins i tot amb sessió. La
       co-publicació admet una consulta pública quan la sessió ja és tancada. */
    expect(estat.anonimes).toEqual([
      `GET /rest/v1/app_content?key=in.(feedPosts,events)&tenant_id=eq.${POBLE}`,
      'POST /rest/v1/rpc/llig_publicadors_registrats?key=null&tenant_id=null',
      'POST /rest/v1/rpc/directori_persones_publiques?key=null&tenant_id=null'
    ]);
    expect(estat.canalsTancats).toEqual([`xat:f:${FIL}`]);
    // L'enviament idempotent: un sol missatge nou, amb l'id de la persona.
    expect(estat.missatges.filter((m) => m.id === ctxRemot.idMissatge)).toHaveLength(1);
    // P1-27 · El cicle de la nota del kit ha acabat de veres: el DELETE l'ha llevada del servidor.
    expect(ctxRemot.notaId).toMatch(RE_UUID);
    expect(estat.notes.has(ctxRemot.notaId)).toBe(false);
    expect(estat.publicacioDesada).toMatchObject({ id: ctxRemot.idPublicacio, tenant_id: POBLE, owner_user_id: PERSONA, section_id: 'mur', author_org_id: null });
    expect(estat.fraseXifrada).toBe('frase-xifrada-opaca');
    expect(estat.llibretaXifrada).toMatchObject({ comptador: 1, iv: 'iv-opac', ct: 'ct-opac', firma: 'firma-opaca' });
    expect(estat.consentiments.map(a => a.accio)).toEqual(['accepta', 'revoca']);
  });

  test('loadFils en remot porta les files d’ajuda a la cua, però el kit no les tria', async () => {
    configuraBackendSessio(CONFIG_REMOT);
    expect(desaSessio({ access_token: JWT, user: { id: PERSONA, email: 'conformitat@poble.invalid' } })).toBe(true);
    const fils = await adaptador.loadFils(CONFIG_REMOT);
    expect(fils[0].id).toBe(FIL);
    expect(fils.slice(1).every((fil) => fil.perDefecte)).toBe(true);
    expect(fils.length).toBeGreaterThan(1);
  });

  test('el doble és estricte: una fila sintètica no és cap fil i el servidor la rebutja', async () => {
    const [sintetica] = (await adaptador.loadFils(CONFIG_REMOT)).filter((fil) => fil.perDefecte);
    await expect(adaptador.loadMissatges(sintetica.id, CONFIG_REMOT)).rejects.toThrow();
    await expect(adaptador.marcaLlegit(sintetica.id, { ...CONFIG_REMOT, llegitFinsSeq: 1 })).rejects.toThrow();
  });

  test('sense cap fil real, el kit omet les lectures del fil en lloc de passar-li una fila sintètica', async () => {
    const respostaOriginal = RPC_DEL_XAT.xat_fils_meus;
    RPC_DEL_XAT.xat_fils_meus = () => [];
    try {
      const buit = contextDeConformitat({ config: CONFIG_REMOT });
      const perMetode = (metode) => CASOS.find((c) => c.metode === metode);
      expect((await executaCas(perMetode('loadFils'), adaptador, buit)).estat).toBe('ok');
      expect(buit.filId).toBeNull();
      expect((await executaCas(perMetode('loadMissatges'), adaptador, buit)).estat).toBe('omés');
    } finally {
      RPC_DEL_XAT.xat_fils_meus = respostaOriginal;
    }
  });

  /* Decisió 4 del Mestre (261007) · «Carregar-ne més» de punta a punta contra
     el doble: la primera pàgina de loadMur porta el cursor del Mur, el kit
     l'accepta, i loadSeccioPage continua des d'ell fins al final sense
     repetir ni perdre cap publicació, també amb empats de created_at al tall. */
  test('Decisió 4 · loadMur porta el cursor del Mur i loadSeccioPage continua fins al final', async () => {
    const fila = (n, creat) => ({ ...SUBMISSIO_DEL_MUR, id: `6c7d8e9f-a0b1-4c2d-8e3f-${String(n).padStart(12, '0')}`,
      title: `Publicació ${n}`, created_at: creat, public_content: `Cos públic ${n}` });
    // 53 files: 30 empatades en ARA (amb el «+» del fus) i 23 més velles, també en grups empatats.
    const files = Array.from({ length: 53 }, (_, n) => fila(n, n < 30 ? ARA : `2026-10-0${1 + (n % 5)}T08:00:00.123+00:00`));
    const urls = [];
    const fetchOriginal = servidor.fetch;
    estat.publicacions = { mur: files };
    servidor.fetch = (entrada, opcions) => { urls.push(String(entrada)); return fetchOriginal(entrada, opcions); };
    try {
      const mur = await adaptador.loadMur(PERSONA, CONFIG_REMOT);
      expect(mur.feedPosts).toHaveLength(50);
      expect(Object.keys(mur.paginacio)).toEqual(['mur']);
      const loadMur = CASOS.find((c) => c.metode === 'loadMur');
      expect(await executaCas(loadMur, adaptador, { ...ctxRemot, ownerUserId: PERSONA })).toMatchObject({ estat: 'ok', falles: [] });

      const pagina = await adaptador.loadSeccioPage({ seccio: 'mur', cursor: mur.paginacio.mur }, CONFIG_REMOT);
      /* Gauntlet R22 (dades-07) · 3 files de les 50 demanades: la RPC limita amb least(p_limit, 51|200),
         per tant és la darrera pàgina i no cal cap petició més que només tornaria []. */
      expect(pagina).toMatchObject({ complete: true, nextCursor: null });
      expect(pagina.elements).toHaveLength(3);
      const vistos = [...mur.feedPosts, ...pagina.elements].map((element) => element.id);
      expect(new Set(vistos).size).toBe(53);
      expect([...vistos].sort()).toEqual(files.map((f) => f.id).sort());
      // El filtre viatja codificat: cap «+» cru que PostgREST llegiria com un espai.
      const ultima = new URL(urls.at(-1));
      expect(ultima.search).not.toContain('+');
      expect(ultima.searchParams.get('p_before_created_at')).toMatch(/^2026-10-0\dT08:00:00\.123\+00:00$/);
      expect(ultima.searchParams.get('p_before_id')).toMatch(RE_UUID);
      expect(estat.rutesDesconegudes).toEqual([]);
    } finally {
      estat.publicacions = null;
      servidor.fetch = fetchOriginal;
    }
  });

  /* Onada R29 · PF-02 · Un reintent de la mateixa llista (p. ex. després d'un TimeoutError en
     què el servidor ja havia desat) no duplica: l'id de qui crida viatja com a p_id i el doble,
     com xat_envia, és idempotent per p_id. Abans, cada crida en generava un d'aleatori. */
  test('PF-02 · appendChatMessages conserva l’id: reenviar la mateixa llista no duplica', async () => {
    configuraBackendSessio(CONFIG_REMOT);
    expect(desaSessio({ access_token: JWT, user: { id: PERSONA, email: 'conformitat@poble.invalid' } })).toBe(true);
    const id = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
    const llista = [{ filId: FIL, id, text: 'Reintent sense duplicar' }];
    const [primer] = await adaptador.appendChatMessages(llista, CONFIG_REMOT);
    const [segon] = await adaptador.appendChatMessages(llista, CONFIG_REMOT);
    expect(primer.id).toBe(id);
    expect(segon).toMatchObject({ id, seq: primer.seq });
    expect(estat.missatges.filter((m) => m.cos === 'Reintent sense duplicar')).toHaveLength(1);
    expect(estat.rutesDesconegudes).toEqual([]);
  });

  test('logout remot amb sessió activa l’esborra; el mutant no-op queda refutat', async () => {
    const c = CASOS.find(cas => cas.metode === 'logout');
    const prova = async candidat => {
      configuraBackendSessio(CONFIG_REMOT);
      expect(desaSessio({ access_token: JWT, user: { id: PERSONA } })).toBe(true);
      expect(adaptador.getCurrentUser()?.id).toBe(PERSONA);
      const resultat = await executaCas(c, candidat, contextDeConformitat({ config: CONFIG_REMOT, escriptures: true }));
      return resultat.estat === 'ok' && adaptador.getCurrentUser() === null;
    };
    expect(await prova({ ...adaptador, logout: async () => {} })).toBe(false);
    expect(await prova(adaptador)).toBe(true);
    expect(estat.rutesDesconegudes).toEqual([]);
  });

});
