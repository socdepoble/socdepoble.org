import React from 'react';
import { render, screen, cleanup, fireEvent, within, act } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import '../../../tests/helpers/diccionaris.js';
const mocks = vi.hoisted(() => {
  const NET = Object.freeze({ estat: 'net', problema: null, quarantena: Object.freeze([]) });
  /* L0 · backendConfig exigix un tenant_id UUID: abasts sintètics, en minúscules. */
  const TENANT_A = '00000000-0000-4000-8000-0000000000a1';
  const TENANT_B = '00000000-0000-4000-8000-0000000000b1';
  return {
    TENANT_A, TENANT_B, t: (_key, fallback) => fallback, showToast: vi.fn(), onToast: undefined, noteFolders: [],
    adapter: null, upload: vi.fn(), config: { tenantId: TENANT_A }, notes: [], setLocal: vi.fn(), session: {},
    mou: vi.fn(), esborra: vi.fn(), potEsborrar: false, publish: vi.fn(), compartir: vi.fn(),
    scopeKey: undefined, NET, desament: vi.fn(() => NET), identitat: { actorId: 'user' },
    /* El mode resolt de config/dataMode.js (null: el de veres). */
    modeResolt: null, normes: null, retira: vi.fn(), potRetirar: false
  };
});
/* Correcció de la revisió (261016) · L'elecció remota desada, sense recarregar:
   amb modeResolt, resolveDataMode torna eixe mode; sense, el de veres. */
vi.mock('../../config/dataMode.js', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, resolveDataMode: (config) => mocks.modeResolt ?? real.resolveDataMode(config) };
});
vi.mock('./NotesContext', () => ({
  useNotes: () => ({
    noteFolders: mocks.noteFolders, t: mocks.t, config: mocks.config, workspaceKey: mocks.config.tenantId,
    notes: mocks.notes, setLocalNoteField: mocks.setLocal, notesComplete: true,
    mouNota: mocks.mou, esborraNota: mocks.esborra, potEsborrar: mocks.potEsborrar,
    publishNote: mocks.publish, compartirNota: mocks.compartir, scopeKey: mocks.scopeKey,
    retiraDelMur: mocks.retira, potRetirarDelMur: mocks.potRetirar
  }),
  etiquetesDeNota: () => []
}));
vi.mock('../../components/PedraSeca/hooks/moderacioDePoble.js', () => ({ useModeracio: () => ({ asseguraNormes: mocks.normes }) }));
/* T47b · L'estat de la cua es controla des de la prova; la traducció és la de veres. */
vi.mock('./useEstatDesamentNota.js', async importOriginal => ({
  ...await importOriginal(),
  useEstatDesamentNota: (scope, id) => mocks.desament(scope, id)
}));
vi.mock('../../components/universal/DocumentEditor', () => ({ DocumentEditor: ({ adapter, onToast }) => { mocks.adapter = adapter; mocks.onToast = onToast; return null; } }));
vi.mock('../../data/backendPort.js', () => ({ uploadToStorage: mocks.upload, teCapacitat: () => true }));
/* Pla 261022_1645 · jsdom no codifica: la guarda WebP de pujarImatgeDeNota (pujadaImatge.js ·
   garantixWebp) rep un compressImage simulat; la resta d'imageUtils és la de veres. */
vi.mock('../../utils/imageUtils.js', async (importOriginal) => ({
  ...(await importOriginal()),
  compressImage: async () => 'data:image/webp;base64,UklGRgAAAABXRUJQVlA4IA==',
}));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => mocks.identitat }));
vi.mock('../../app/contexts/CoreContentContext.jsx', () => ({ useCoreContent: () => ({ agents: [] }) }));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => mocks.session, ESTAT: { DINS: 'dins' } }));
vi.mock('../../app/contexts/RouterContext', () => ({ useNavigate: () => vi.fn(), Link: 'a' }));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mocks.showToast }) }));
import { carregaDiccionari, createTranslator } from '../../config/i18n.js';
import NotesEditor from './NotesEditor.jsx';
import { IconaEstatDesament, TEXTOS_ESTAT_DESAMENT } from '../../components/universal/EstatDesament.jsx';
import { desaLlicenciaPerDefecte } from '../../components/universal/drets/herencia.js';
import {
  ERROR_PUBLICAR, ErrorPublicacio, MOTIU_LOCAL, MOTIU_LOCAL_CONNEXIO, MOTIU_PREPARADA, MOTIU_PREPARADA_CREANT, MOTIU_PREPARADA_FALLIDA
} from './visibilitatNota.js';
import { NotaPreparadaContext } from './notaPreparada.js';
import { RUTA_PERFIL_PROJECTE } from '../../config/navigation.js';
import { ENTITAT_PILOT_SLUG } from '../../data/identitatsSeed.js';
import { dataOriginal, gpsTorre, jpegAmbExif } from '../../../tests/helpers/jpegProva.js';
import { llegixExif } from '../../components/universal/enquadrament/exif.js';
import { proposaCard } from './proposaCard.js';
import { capturaVisibilitatMur, esVisibleAlMur } from '../../data/visibilitatMur.js';

beforeEach(() => {
  mocks.t = (_key, fallback) => fallback;
  mocks.notes = [];
  mocks.noteFolders = [];
  mocks.onToast = undefined;
  mocks.showToast.mockReset();
  mocks.session = {};
  mocks.config = { tenantId: mocks.TENANT_A };
  mocks.modeResolt = null;
  mocks.potEsborrar = false;
  mocks.scopeKey = undefined;
  mocks.identitat = { actorId: 'user' };
  mocks.desament.mockReset().mockReturnValue(mocks.NET);
  mocks.normes = null;
  mocks.potRetirar = false;
  mocks.retira.mockReset().mockResolvedValue(true);
  mocks.publish.mockReset().mockResolvedValue(true);
  mocks.setLocal.mockReset();
  mocks.mou.mockReset().mockResolvedValue(true);
  mocks.esborra.mockReset().mockResolvedValue(true);
});
afterEach(cleanup);

/* La botonera viu dins de l'adaptador (la pinta el DocumentEditor, ací fals):
   es munta a part i els diàlegs els pinta el NotesEditor. */
function botonera() {
  const { container } = render(mocks.adapter.classificacio);
  return within(container).getAllByRole('button');
}
const escrits = () => mocks.setLocal.mock.calls.map(([id, camp, valor]) => [id, camp, valor]);

test('la pujada usa la configuració del workspace A i després la de B', async () => {
  mocks.upload.mockResolvedValue({ url: 'sdp-media://result' });
  const { rerender } = render(<NotesEditor />);
  /* Pla 261022_1645 · Un WebP (el que arriba ja preparat) passa tal qual per la guarda. */
  const file = new Blob(['image'], { type: 'image/webp' });
  await mocks.adapter.uploadMedia(file);
  expect(mocks.upload).toHaveBeenLastCalledWith(file, { carpeta: 'notes', tenantId: mocks.TENANT_A }, mocks.config);
  mocks.config = { tenantId: mocks.TENANT_B };
  rerender(<NotesEditor />);
  await mocks.adapter.uploadMedia(file);
  expect(mocks.upload).toHaveBeenLastCalledWith(file, { carpeta: 'notes', tenantId: mocks.TENANT_B }, mocks.config);
});

/* Pla 261022_1645 (tasca 2) · A Storage, cap JPEG ni PNG nou: un PNG que arriba a
   uploadMedia puja en WebP; un PDF del Bloc, tal qual. */
test('261022_1645 · a Storage, un PNG puja en WebP (garantixWebp) i un PDF passa tal qual', async () => {
  mocks.config = { tenantId: mocks.TENANT_A };
  mocks.upload.mockReset();
  mocks.upload.mockResolvedValue({ url: 'sdp-media://result' });
  render(<NotesEditor />);
  await mocks.adapter.uploadMedia(new File([new Uint8Array([137, 80, 78, 71])], 'mapa.png', { type: 'image/png' }));
  const [pujat, opcions] = mocks.upload.mock.lastCall;
  expect([pujat.name, pujat.type]).toEqual(['mapa.webp', 'image/webp']);
  expect(opcions).toEqual({ carpeta: 'notes', tenantId: mocks.TENANT_A });
  const pdf = new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' });
  await mocks.adapter.uploadMedia(pdf);
  expect(mocks.upload.mock.lastCall[0]).toBe(pdf);
});

/* Gauntlet 261016 (Bloc 1 i 1.2, Llei del Quadrat i mandat de l'EXIF) · El
   que arriba a uploadMedia ja ve preparat (la closca: la foto dins del
   pressupost, amb l'EXIF que la persona ha triat conservar; l'ordre «/»
   Imatge). Abans, en seed i local, pujarImatgeDeNota el tornava a comprimir
   sense opcions: l'EXIF triat es perdia i la foto podia eixir del pressupost.
   Ara es desa tal qual: els mateixos bytes, com a data URL. */
test('Bloc 1.2 · en seed i local, la foto ja preparada es desa tal qual, amb l’EXIF triat: ni es torna a comprimir ni es puja', async () => {
  const bytes = jpegAmbExif({ exif: dataOriginal('2017:05:14 10:22:33'), gps: gpsTorre() });
  const preparada = new File([bytes], 'heroImage.jpg', { type: 'image/jpeg' });
  const esperat = `data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`;
  mocks.upload.mockReset();
  for (const dataMode of ['seed', 'local']) {
    mocks.config = { tenantId: mocks.TENANT_A, dataMode };
    render(<NotesEditor />);
    const desat = await mocks.adapter.uploadMedia(preparada);
    expect(desat, dataMode).toBe(esperat);
    const tornats = Uint8Array.from(atob(desat.slice(desat.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    expect(llegixExif(tornats).gps, dataMode).toMatchObject({ lat: 38.5919, lng: -0.4184 });
    cleanup();
  }
  expect(mocks.upload).not.toHaveBeenCalled();
});

test('Bloc 1.2 · en seed, la validació de sempre: un fitxer que no és imatge no es desa', async () => {
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  render(<NotesEditor />);
  await expect(mocks.adapter.uploadMedia(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })))
    .rejects.toThrow('Tria una imatge PNG, JPEG, WebP, GIF o AVIF de menys de 10 MB.');
});


test('l’editor conserva la data i hora de la nota, també fora de la llavor', () => {
  const note = { id: 'personal', formattedDate: '02/01/26', formattedTime: '09:37', updatedAt: '2026-01-02T08:37:00Z' };
  render(<NotesEditor activeNote={note} />);
  expect(mocks.adapter.document).toBe(note);
  expect(mocks.adapter.document.formattedTime).toBe('09:37');
});

/* T5 · una nota connectada és d'altri: es compartix, no es publica, i l'editor ho diu. */
/* T41 (ordre del Mestre, 260928) · PUBLICAR obri el selector de visibilitat:
   l'adaptador ja no publica directament, porta `visibilitat` i és onTria qui
   publica o compartix, només en confirmar «pública». */
test('una nota connectada compartix en lloc de publicar i avisa de qui és el contingut', async () => {
  const connectada = { id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [], origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Sóc de Poble' } };
  mocks.session = { currentUser: { id: 'U' } };
  mocks.compartir.mockReset().mockResolvedValue(true);
  render(<NotesEditor activeNote={connectada} />);
  expect(mocks.adapter.publishLabel).toBe('Compartir');
  expect(mocks.adapter).not.toHaveProperty('publish');
  expect(mocks.adapter.visibilitat.textos.publica.etiqueta).toBe('Compartit al teu Mur');
  expect(await mocks.adapter.visibilitat.onTria(true, connectada)).toBe(true);
  expect(mocks.compartir).toHaveBeenCalledWith(connectada);
  mocks.compartir.mockClear();
  expect(await mocks.adapter.visibilitat.onTria(false, connectada)).toBe(true);
  expect(mocks.compartir).not.toHaveBeenCalled();
  expect(screen.getByText(/Este contingut el signa Sóc de Poble/)).toBeTruthy();
});

/* Poliment W3C · L'avís d'una connexió diu la veritat del MAS: es canvia de
   carpeta i compartir-la ix al Mur citant l'origen.
   D4 (excepció del Mestre, 260930) · la connexió s'obri a l'editor i és una
   còpia editable: l'avís també ho diu. */
test('l’avís d’una connexió diu que és una còpia editable, no promet etiquetar-la ni diu el que no fa', () => {
  const connectada = { id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [], origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Pepa' } };
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={connectada} />);
  const avis = screen.getByText(/Este contingut el signa Pepa\./).textContent;
  expect(avis).not.toMatch(/etiquet/);
  expect(avis).toContain('el pots editar');
  expect(avis).toContain('el pots canviar de carpeta');
  expect(avis).toContain('citant-ne l’origen');
  expect(avis).toContain('al teu Mur');
  // És editable de veres: l'editor escriu a la nota, no és un lector.
  /* Revisió de D4 (260930) · Abans era `toBe(connectada)`: ara el document
     porta els drets de l'ORIGINAL al copyright que es pinta ('' si no en
     declara) i la resta de la nota idèntica. updateLocal continua sent el de
     la nota, amb el mateix id. */
  expect(mocks.adapter.document).toEqual({ ...connectada, copyright: '' });
  expect(mocks.adapter.document.id).toBe(connectada.id);
  expect(mocks.adapter.updateLocal).toBe(mocks.setLocal);
  expect(mocks.adapter.visibilitat.textos.descripcio).toContain('crear un esborrany propi citant la font');
  // Sense drets reservats a l'origen, cap avís de drets.
  expect(screen.queryByText('Contingut amb drets reservats')).toBeNull();
  expect(mocks.adapter.visibilitat.textos.descripcio).not.toContain('drets reservats');
});

/* D4 · Els drets reservats de l'original (origen.drets amb «©»): avís a
   l'editor i al selector de visibilitat abans de republicar. */
test('D4 · una connexió amb drets reservats avisa a l’editor i al selector; uns drets oberts, no', () => {
  const ambDrets = (drets) => ({
    id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [],
    origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Pepa', drets }
  });
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={ambDrets('© Pepa Soler')} />);
  const avis = screen.getByText('Contingut amb drets reservats', { selector: '.sdp-alerta__titol' }).closest('.sdp-alerta');
  // Gauntlet R22 (notes-06) · Al Mur se'n citen l'origen, l'enllaç i els drets; el nom de qui signa, no.
  expect(avis.textContent).toContain('se’n citaran l’origen, l’enllaç i els drets de l’original');
  expect(avis.textContent).not.toMatch(/autoria/);
  expect(mocks.adapter.visibilitat.textos.descripcio).toContain('Contingut amb drets reservats.');
  expect(mocks.adapter.visibilitat.textos.publica.accio).toBe('Compartir al Mur');
  cleanup();
  render(<NotesEditor activeNote={ambDrets('CC BY-SA 4.0')} />);
  expect(screen.queryByText('Contingut amb drets reservats')).toBeNull();
  expect(mocks.adapter.visibilitat.textos.descripcio).not.toContain('drets reservats');
  cleanup();
  // Un contingut de fora o una nota pròpia no porten drets d'origen: cap avís encara que en diguen.
  render(<NotesEditor activeNote={{ ...EXTERN, origen: { ...EXTERN.origen, drets: '© Fals' } }} />);
  expect(screen.queryByText('Contingut amb drets reservats')).toBeNull();
});

/* Revisió de D4 (260930) · Els drets d'una connexió són els de l'original:
   l'editor els pinta (no el copyright de la nota ni «© Sóc de Poble») i no
   deixa relicenciar l'obra d'altri (la ranura de la llicència és de lectura). */
test('Revisió de D4 · una connexió pinta els drets de l’original i no oferix «Elegir drets d’autor»', () => {
  mocks.session = { currentUser: { id: 'U' } };
  const ambDrets = {
    id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [], copyright: 'CC0 1.0',
    origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Pepa', drets: '© Pepa Soler' }
  };
  render(<NotesEditor activeNote={ambDrets} />);
  expect(mocks.adapter.document.copyright).toBe('© Pepa Soler');
  expect(mocks.adapter.document.content).toBe(ambDrets.content);
  const { container: ranura } = render(mocks.adapter.llicencia);
  expect(ranura.textContent).toBe('Drets de l’original: © Pepa Soler');
  expect(within(ranura).queryByRole('button')).toBeNull();
  expect(ranura.textContent).not.toMatch(/Elegir drets|Sóc de Poble|CC0/);
  cleanup();
  // Sense drets a l'origen, cap copyright propi pintat (ni el de la nota) i la ranura ho diu.
  render(<NotesEditor activeNote={{ ...ambDrets, origen: { ...ambDrets.origen, drets: undefined } }} />);
  expect(mocks.adapter.document.copyright).toBe('');
  const { container: senseDrets } = render(mocks.adapter.llicencia);
  expect(senseDrets.textContent).toBe('L’original no declara drets');
  cleanup();
  // Una nota pròpia continua amb el seu copyright i el botó de sempre (cap ranura).
  const propia = { id: 'p', folderId: 'f-notes', categories: ['Sistema'], tags: [], copyright: 'CC BY 4.0' };
  render(<NotesEditor activeNote={propia} />);
  expect(mocks.adapter.document).toBe(propia);
  expect(mocks.adapter).not.toHaveProperty('llicencia');
});

/* T71b · un contingut de fora (origen 'extern') és una còpia de la persona i
   s'edita, però al Mur es COMPARTIX citant l'origen: mai es publica com a propi. */
const EXTERN = {
  id: 'e', folderId: 'f-connectats', categories: ['Sistema'], tags: [],
  content: '<p>Font: <a href="https://exemple.org/recepta">exemple.org</a></p>',
  origen: { tipus: 'extern', url: 'https://exemple.org/recepta', lloc: 'exemple.org', titol: 'Coca de llanda' }
};

test('T71b · un contingut de fora es compartix («Compartir», compartirNota), no es publica', async () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.compartir.mockReset().mockResolvedValue(true);
  mocks.publish.mockReset().mockResolvedValue(true);
  render(<NotesEditor activeNote={EXTERN} />);
  expect(mocks.adapter.publishLabel).toBe('Compartir');
  expect(mocks.adapter.visibilitat.bloqueig).toBeNull();
  expect(mocks.adapter.visibilitat.textos.publica.etiqueta).toBe('Compartit al teu Mur');
  expect(mocks.adapter.visibilitat.textos.publica.accio).toBe('Compartir al Mur');
  // És seua i l'edita: el selector no diu que siga d'altri ni que només es llig.
  expect(mocks.adapter.visibilitat.textos.descripcio).toMatch(/còpia teua.*el pots editar/);
  expect(mocks.adapter.visibilitat.textos.descripcio).not.toMatch(/d’altri|llegixes/);
  expect(await mocks.adapter.visibilitat.onTria(true, EXTERN)).toBe(true);
  expect(mocks.compartir).toHaveBeenCalledWith(EXTERN);
  expect(mocks.publish).not.toHaveBeenCalled();
  // Continua sent editable: l'editor escriu a la nota, no és un lector.
  expect(mocks.adapter.document).toBe(EXTERN);
  expect(mocks.adapter.updateLocal).toBe(mocks.setLocal);
});

test('T71b · l’avís del contingut de fora diu d’on ve, que és teu i com ix al Mur', () => {
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={EXTERN} />);
  const avis = screen.getByText(/Este contingut de fora és una còpia teua \(web d’origen: exemple\.org\)/).textContent;
  expect(avis).toContain('el pots editar');
  expect(avis).toContain('al teu Mur citant-ne l’origen');
  expect(screen.getByText('Contingut de fora')).toBeTruthy();
  expect(screen.queryByText(/Este contingut el signa/)).toBeNull();
  cleanup();
  // Sense lloc desat, no s'inventa cap domini.
  render(<NotesEditor activeNote={{ ...EXTERN, origen: { tipus: 'extern', url: 'https://exemple.org/recepta' } }} />);
  expect(screen.getByText(/\(web d’origen: desconeguda\)/)).toBeTruthy();
  cleanup();
  // Una nota pròpia no porta l'avís.
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['Sistema'], tags: [] }} />);
  expect(screen.queryByText('Contingut de fora')).toBeNull();
});

test('T71b · en mode local, el motiu del contingut de fora és el de compartir (el mateix que publishNote)', () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'local' };
  render(<NotesEditor activeNote={EXTERN} />);
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_LOCAL_CONNEXIO });
});

test('una nota pròpia publica al confirmar «pública», sense etiqueta especial ni avís', async () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.publish.mockReset().mockResolvedValue(true);
  const nota = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.publishLabel).toBeNull();
  expect(mocks.adapter.visibilitat.bloqueig).toBeNull();
  expect(mocks.adapter.visibilitat.textos.publica.etiqueta).toBe('Publicada al Mur');
  expect(mocks.adapter.visibilitat.textos.reversible).toBeNull();
  await mocks.adapter.visibilitat.onTria(true, nota);
  expect(mocks.publish).toHaveBeenCalledWith(nota);
  expect(screen.queryByText(/Element connectat/)).toBeNull();
  // publishNote no llança (fa un toast, que la finestra modal tapa): el motiu va en línia.
  mocks.publish.mockResolvedValueOnce(false);
  await expect(mocks.adapter.visibilitat.onTria(true, nota)).rejects.toThrow(/No s’ha pogut publicar al Mur/);
});

test('T41 · bloquejos honestos: Foraster, mode local i nota ja publicada', () => {
  // La còpia de prova del Foraster no es publica.
  render(<NotesEditor />);
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: 'Connecta amb el teu compte per a publicar la nota al Mur.' });
  expect(mocks.adapter.visibilitat.comNom).toBeNull();
  cleanup();
  // En mode seed/local no hi ha Mur on publicar.
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'local' };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.visibilitat.bloqueig.opcio).toBe('publica');
  /* F4F (Assaig a la Plaça, canvi 1) · Diu que en el mode de proves no s'envia ni es publica, mai «Connecta un backend». */
  expect(mocks.adapter.visibilitat.bloqueig.motiu).toBe(MOTIU_LOCAL);
  expect(mocks.adapter.visibilitat.bloqueig.motiu).toMatch(/^En el mode de proves, la nota no s’envia a ningú ni es publica\.$/);
  expect(mocks.adapter.visibilitat.bloqueig.motiu).not.toMatch(/backend/i);
  cleanup();
  /* F4F · Revisió adversarial · Carme a /mercat en el mode de proves: el botó apagat diu «Publicar al Mercat»
     i el motiu de davall, al mateix panell, no parla del Mur. */
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: [], tags: [], fitxa: { ambit: 'mercat', estat: 'disponible', dades: {} } }} />);
  expect(mocks.adapter.visibilitat.textosEnLinia.publica.accio).toBe('Publicar al Mercat');
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_LOCAL });
  expect(mocks.adapter.visibilitat.bloqueig.motiu).not.toMatch(/\bMur\b/);
  cleanup();
  // Una nota publicada no es pot retirar del Mur: privada bloquejada, amb el motiu.
  mocks.config = { tenantId: mocks.TENANT_A };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [], isPublished: true }} />);
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'privada', motiu: expect.stringMatching(/encara no té contracte de dades/) });
});

/* T47 (ordre del Mestre, 260928) · Sense servidor (seed/local) no hi ha Mur:
   és el motiu de veres, també per al Foraster; «connecta amb el teu compte»
   no l'arreglaria. En remot, el Foraster continua rebent el seu. */
test('T47 · en seed/local el Foraster rep el motiu de veres: no hi ha servidor', () => {
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_LOCAL });
});

/* T47 · publishNote rebutja amb ErrorPublicacio quan tornar-ho a provar no
   servix (desat previ en conflicte…): el selector diu eixe motiu tal qual.
   ERROR_PUBLICAR queda per a la xarxa i per a qualsevol error tècnic. */
test('T47 · el selector diu el motiu de publishNote; la xarxa continua sent ERROR_PUBLICAR', async () => {
  mocks.session = { currentUser: { id: 'U' } };
  const nota = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  const motiu = 'No es pot publicar fins que es desen els canvis. Hi ha una versió més recent d’esta nota.';
  mocks.publish.mockReset().mockRejectedValueOnce(new ErrorPublicacio(motiu));
  render(<NotesEditor activeNote={nota} />);
  await expect(mocks.adapter.visibilitat.onTria(true, nota)).rejects.toThrow(motiu);
  mocks.publish.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(mocks.adapter.visibilitat.onTria(true, nota)).rejects.toThrow(ERROR_PUBLICAR);
  mocks.publish.mockResolvedValueOnce(false);
  await expect(mocks.adapter.visibilitat.onTria(true, nota)).rejects.toThrow(ERROR_PUBLICAR);
});

test('T41 · el selector diu amb quina identitat es publica (la que signa al Mur)', () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.identitat = { actorId: 'O', actor: { tipus: 'entitat', id: 'O', nom: 'Forn & Cia' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.visibilitat.comNom).toBe('Forn & Cia');
});

/* Poliment T41/T43 · la barra taronja, el selector i el payload del Mur
   (publishNote, autoriaNota) diuen el mateix nom. */
test('amb una entitat activa, la barra taronja diu l’entitat i el seu logo, mai la persona', () => {
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa', avatar_url: 'https://exemple.org/pepa.png', town_name: 'Benifallim' } } };
  mocks.identitat = { actorId: 'O', actor: { tipus: 'entitat', id: 'O', nom: 'Forn & Cia', avatar: 'https://exemple.org/forn.png' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.barAuthorName).toBe('Forn & Cia');
  expect(mocks.adapter.barAuthorAvatar).toBe('https://exemple.org/forn.png');
  expect(mocks.adapter.barAuthorLocation).toBe('');
  expect(mocks.adapter.visibilitat.comNom).toBe(mocks.adapter.barAuthorName);
});

/* P4 (ordre del Mestre, 261003; desfà la targeta viva de l'editor de T50) ·
   El panell dret de vista prèvia ocupava 24rem al costat de l'editor i no
   s'hi podia fer res: l'adaptador del Bloc ja no porta `targetaViva` (ni
   aside ni xip «Vista targeta») ni el seu avís, en cap estat. La targeta viva
   continua a la fitxa activa de la llista (NotaFitxa). El DOM de veres, a
   NotesEditor.p4.test.jsx. */
test('P4 · l’adaptador del Bloc no porta la targeta viva: ni amb nota, ni a l’estat buit, ni a la còpia de prova', () => {
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter).not.toHaveProperty('targetaViva');
  expect(mocks.adapter).not.toHaveProperty('avisTargetaViva');
  cleanup();
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter).not.toHaveProperty('targetaViva');
  cleanup();
  mocks.session = {};
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter).not.toHaveProperty('targetaViva');
  expect(mocks.adapter).not.toHaveProperty('avisTargetaViva');
});

/* Gauntlet 261030 (cicle 3, traduir-perfil-lectura-fitxa-no-publica) ·
   DocumentEditor ja només deixa Traduir actiu a l'estat buit amb la marca
   de l'adaptador (fallada tancada). L'estat buit del Bloc és la nota de
   benvinguda, text del sistema i públic: la porta, com abans. */
test('cicle 3 · la nota de benvinguda de l’estat buit es continua podent traduir', () => {
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter.emptyDocument.traduccio).toBe(true);
});

/* IDEA-59 / P1-72 (ordre del Mestre, 261101, punt 0) · La columna 3 de la
   Card tutorial: amb sessió i sense nota (la Card de lectura del Bloc),
   l'estat buit és la Card «Bloc de notes» de la mà amb la ploma, la mateixa
   nota de la llavor (notaTutorial.js). */
test('IDEA-59 · l’estat buit amb sessió és la Card «Bloc de notes» de la mà amb la ploma', async () => {
  const { NOTA_TUTORIAL } = await import('./notaTutorial.js');
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={null} />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter.emptyDocument).toMatchObject({
    title: 'Bloc de notes',
    subtitle: 'El teu estudi d\'escriptura privat i lliure de distraccions',
    lead: NOTA_TUTORIAL.lead,
    heroImage: '/assets/notes/bloc_notes_vintage.jpg',
    content: NOTA_TUTORIAL.content
  });
  // La Card signa Sóc de Poble, a La Torre de les Maçanes (la capçalera taronja).
  expect([mocks.adapter.barAuthorName, mocks.adapter.barAuthorLocation]).toEqual(['Sóc de Poble', 'La Torre de les Maçanes']);
});

/* IDEA-59 / P1-72 (punt 1) · El cartell guia reversible del cos (llavorNota.js ·
   GUIA_NOTA) va a l'editor de cada nota; les llavors velles es continuen
   reconeixent (seedContent) per a les notes que encara les porten desades. */
test('IDEA-59 · l’adaptador porta la guia reversible del cos (GUIA_NOTA) a més de les llavors velles', async () => {
  const { GUIA_NOTA, LLAVORS_NOTA } = await import('./llavorNota.js');
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [], content: '' }} />);
  expect(mocks.adapter.guiaCos).toBe(GUIA_NOTA);
  expect(mocks.adapter.seedContent).toBe(LLAVORS_NOTA);
  expect(GUIA_NOTA.blocs.map((bloc) => bloc.tipus)).toEqual(['h3', 'p', 'h4', 'p', 'ul', 'ol']);
  /* Gauntlet 261101 · X-C-notes (C-09) · Cada text és el parell [clau,
     reserva]: l'Editor Universal el passa pel traductor. */
  expect(GUIA_NOTA.blocs[0].text).toEqual(['section.notes.cos.guia.titol', 'Títol de secció (H3)']);
  expect(GUIA_NOTA.blocs[2].text).toEqual(['section.notes.cos.guia.subtitol', 'Subtítol de secció (H4)']);
  expect(GUIA_NOTA.etiqueta).toEqual(['section.notes.cos.etiqueta', 'Cos de la nota']);
});

/* ── P4 · La «Nota sense títol» (notaPreparada.js) ────────────────────── */
const PREPARADA = Object.freeze({
  id: '0f0e0d0c-0b0a-4000-8000-000000000001', folderId: 'f-mur', copyright: 'CC BY-NC-SA 4.0',
  isPublished: false, preparada: true
});
const ambPreparada = (escriu, activeNote = PREPARADA, desa = undefined) => render(
  <NotaPreparadaContext.Provider value={{ escriu, desa }}>
    <NotesEditor activeNote={activeNote} />
  </NotaPreparadaContext.Provider>
);

test('P4 · la nota preparada escriu pel canal del Bloc, sense ploma, sense «Borrar» i sense publicar', () => {
  const escriu = vi.fn();
  const desa = vi.fn();
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  mocks.potEsborrar = true;
  ambPreparada(escriu, PREPARADA, desa);
  expect(mocks.adapter.document).toBe(PREPARADA);
  expect(mocks.adapter.updateLocal).toBe(escriu);
  // La imatge de capçalera només arriba per saveRemote: el desat amb pausa del canal.
  expect(mocks.adapter.saveRemote).toBe(desa);
  // Encara no hi ha res a la cua: cap ploma.
  expect(mocks.desament).toHaveBeenCalledWith('ambit-A', null);
  expect(mocks.adapter).not.toHaveProperty('estatDesament');
  expect(mocks.adapter.deleteDocument).toBeUndefined();
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_PREPARADA });
  // Els controls de classificació en línia (AH-24) i el botó «Emojis XL» es conserven i hi escriuen pel mateix canal.
  expect(botonera().map((b) => b.textContent)).toEqual(['Emojis XL (—)']);
  expect(screen.getByLabelText('Carpeta').value).toBe('f-mur');
  fireEvent.change(screen.getByLabelText('Carpeta'), { target: { value: 'f-notes' } });
  expect(escriu).toHaveBeenCalledWith(PREPARADA.id, 'folderId', 'f-notes');
  expect(mocks.setLocal).not.toHaveBeenCalled();
});

test('P4 · una nota de veres dins del Bloc continua escrivint a la cua; sense el context, la marca no canvia res', () => {
  const escriu = vi.fn();
  mocks.session = { currentUser: { id: 'u' } };
  const viva = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  ambPreparada(escriu, viva);
  expect(mocks.adapter.updateLocal).toBe(mocks.setLocal);
  expect(mocks.adapter.visibilitat.bloqueig).toBeNull();
  cleanup();
  // Fora del Bloc (cap proveïdor), una nota marcada no té canal propi: la de sempre.
  render(<NotesEditor activeNote={PREPARADA} />);
  expect(mocks.adapter.updateLocal).toBe(mocks.setLocal);
  expect(escriu).not.toHaveBeenCalled();
});

/* Revisió de P4 · La creació de la preparada a la barra taronja (EstatDesament)
   i el motiu de PUBLICAR segons la creació: en camí, o sense arribar. */
test('revisió de P4 · la preparada en camí: núvol a la barra i el motiu de la creació', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const creacio = { estat: 'enviant', detall: '' };
  render(
    <NotaPreparadaContext.Provider value={{ escriu: vi.fn(), creacio, reintenta: vi.fn() }}>
      <NotesEditor activeNote={PREPARADA} />
    </NotaPreparadaContext.Provider>
  );
  expect(mocks.adapter.estatDesament).toBe(creacio);
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_PREPARADA_CREANT });
  // La cua de Notes continua sense mirar-se: la preparada no hi és.
  expect(mocks.desament).toHaveBeenCalledWith('ambit-A', null);
});

test('revisió de P4 · la preparada que no s’ha pogut crear: avís a la barra, «Torna-ho a provar» i el motiu de la fallada', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const reintenta = vi.fn();
  const creacio = { estat: 'error', detall: 'No s’ha pogut crear la nota (caigut). El que hi has escrit encara només és en esta pestanya.' };
  render(
    <NotaPreparadaContext.Provider value={{ escriu: vi.fn(), creacio, reintenta }}>
      <NotesEditor activeNote={PREPARADA} />
    </NotaPreparadaContext.Provider>
  );
  const { estatDesament } = mocks.adapter;
  expect(estatDesament).toMatchObject(creacio);
  expect(estatDesament.accions.map((accio) => accio.text)).toEqual(['Torna-ho a provar']);
  estatDesament.accions[0].onClick();
  expect(reintenta).toHaveBeenCalledTimes(1);
  expect(mocks.adapter.visibilitat.bloqueig).toEqual({ opcio: 'publica', motiu: MOTIU_PREPARADA_FALLIDA });
  cleanup();
  // Una nota de veres no hereta res de la preparada: ni la ploma ni el motiu.
  render(
    <NotaPreparadaContext.Provider value={{ escriu: vi.fn(), creacio, reintenta }}>
      <NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />
    </NotaPreparadaContext.Provider>
  );
  expect(mocks.adapter.estatDesament).toEqual({ estat: 'net', detall: '' });
  expect(mocks.adapter.visibilitat.bloqueig).toBeNull();
});

test('T50 · D2 · la barra taronja diu el que diu autoriaDeNota (la nota de benvinguda, la sessió, la còpia de prova)', async () => {
  const { autoriaDeNota, AUTORIA_BENVINGUDA } = await import('./autoriaNota.js');
  const n1 = { id: 'n1', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa', town_name: 'Benifallim' } } };
  render(<NotesEditor activeNote={n1} />);
  expect({ nom: mocks.adapter.barAuthorName, avatar: mocks.adapter.barAuthorAvatar, poble: mocks.adapter.barAuthorLocation }).toEqual(AUTORIA_BENVINGUDA);
  cleanup();
  const propia = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  render(<NotesEditor activeNote={propia} />);
  const esperat = autoriaDeNota({ notaId: 'p', actor: undefined, actorId: 'user', agents: [], currentUser: mocks.session.currentUser });
  expect(esperat).toEqual({ nom: 'Pepa', avatar: null, poble: 'Benifallim' });
  expect({ nom: mocks.adapter.barAuthorName, avatar: mocks.adapter.barAuthorAvatar, poble: mocks.adapter.barAuthorLocation }).toEqual(esperat);
  cleanup();
  // T65 (decisió del Mestre, 260928: «Editable, signa Sóc de Poble») · Sense
  // sessió, la còpia de prova de la benvinguda ja no la signa el Foraster.
  mocks.session = {};
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect({ nom: mocks.adapter.barAuthorName, avatar: mocks.adapter.barAuthorAvatar, poble: mocks.adapter.barAuthorLocation }).toEqual(AUTORIA_BENVINGUDA);
});

/* T65 (decisió del Mestre, 260928: «Editable, signa Sóc de Poble») · La nota
   de benvinguda la signa sempre Sóc de Poble, amb el seu avatar oficial, siga
   qui siga qui la llija o l'edite. Continua editable i desada al dispositiu. */
const barra = () => ({ nom: mocks.adapter.barAuthorName, avatar: mocks.adapter.barAuthorAvatar, poble: mocks.adapter.barAuthorLocation });
// Onada 8 (261009) · L'avatar oficial és el PNG de 256x256 (abans, l'SVG).
const SOC_DE_POBLE = { nom: 'Sóc de Poble', avatar: '/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png', poble: 'La Torre de les Maçanes' };

test('T65 · el Foraster edita la benvinguda i la barra continua signant Sóc de Poble', () => {
  const { rerender } = render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(barra()).toEqual(SOC_DE_POBLE);
  // Continua editable: la primera tecla escriu a la còpia, i la signatura no canvia.
  act(() => mocks.adapter.updateLocal('prova-local', 'title', 'Ho he escrit jo'));
  rerender(<NotesEditor />);
  expect(mocks.adapter.document.title).toBe('Ho he escrit jo');
  expect(mocks.adapter.saveRemote).toBeUndefined();
  expect(barra()).toEqual(SOC_DE_POBLE);
});

test('T65 · una persona connectada sense notes veu la benvinguda signada per Sóc de Poble, no pel seu nom', () => {
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa', avatar_url: 'https://exemple.org/pepa.png', town_name: 'Benifallim' } } };
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(barra()).toEqual(SOC_DE_POBLE);
  cleanup();
  // Tampoc amb una entitat activa.
  mocks.identitat = { actorId: 'O', actor: { tipus: 'entitat', id: 'O', nom: 'Forn & Cia', avatar: 'https://exemple.org/forn.png' } };
  render(<NotesEditor />);
  expect(barra()).toEqual(SOC_DE_POBLE);
});

test('T65 · la benvinguda (n1) oberta amb sessió signa Sóc de Poble; una nota normal, la persona', () => {
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa', avatar_url: 'https://exemple.org/pepa.png', town_name: 'Benifallim' } } };
  render(<NotesEditor activeNote={{ id: 'n1', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(barra()).toEqual(SOC_DE_POBLE);
  cleanup();
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(barra()).toEqual({ nom: 'Pepa', avatar: 'https://exemple.org/pepa.png', poble: 'Benifallim' });
});

/* Gauntlet 261016_1530 (Bloc 3.9; ordre del Mestre: «En redactar una nota
   sota sessió, pilot o llavor, la barra taronja mostra Javi Llinares i La
   Torre de les Maçanes amb la seua foto canònica […]. Prohibit etiquetar
   d'ofici com a "Foraster"») · Deroga T22: esta prova fixava el Foraster en
   mode seed i es reescriu a propòsit. Sense sessió en seed o local, la
   persona pilot; en remot sense sessió, mai Javi (cap visitant anònim d'un
   paquet de producció no n'hereta el nom ni la foto). */
test('Bloc 3.9 · una nota normal sense sessió en seed o local signa Javi Llinares, a La Torre, amb la seua foto canònica', async () => {
  const { AUTORIA_PILOT } = await import('./autoriaNota.js');
  const { PERSONA_PILOT } = await import('../../data/identitatsSeed.js');
  for (const dataMode of ['seed', 'local']) {
    mocks.config = { tenantId: mocks.TENANT_A, dataMode };
    render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['General'], tags: [] }} />);
    expect(barra(), dataMode).toEqual({ nom: 'Javi Llinares', avatar: PERSONA_PILOT.avatar, poble: 'La Torre de les Maçanes' });
    expect(barra(), dataMode).toEqual(AUTORIA_PILOT);
    cleanup();
  }
  // En remot, sense sessió: «Veí», sense foto ni poble. Mai el Foraster.
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['General'], tags: [] }} />);
  expect(barra()).toEqual({ nom: 'Veí', avatar: null, poble: '' });
  expect(JSON.stringify(barra())).not.toMatch(/Foraster|forastera/);
});

/* Correcció de la revisió adversarial (261016) · La via pilot decidix amb el
   mode RESOLT, no amb el que demana el paquet: un paquet seed que en este
   navegador ja ha triat l'entrada real (config/dataMode.js · enterRemoteMode)
   treballa en remot, i un visitant sense sessió hi signa «Veí» («mai remot»). */
test('Bloc 3.9 · un paquet seed que ja ha triat l’entrada real: sense sessió, la barra signa «Veí» i no porta enlloc', () => {
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  mocks.modeResolt = 'remote';
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['General'], tags: [] }} />);
  expect(barra()).toEqual({ nom: 'Veí', avatar: null, poble: '' });
  expect(mocks.adapter.barAuthorHref).toBeNull();
});

/* Ordre del Mestre (261007) · «Quan isquen, les barres taronges han de portar
   a la pàgina de l'autor que l'ha creada». L'adaptador porta barAuthorHref,
   la ruta de signaturaDeNota: la benvinguda, a /projecte; el Foraster, cap.
   Onada 8 (261009) · La benvinguda porta al perfil de Sóc de Poble
   (RUTA_PERFIL_PROJECTE), ja no a /projecte. */
test('261007 · la benvinguda porta al perfil de Sóc de Poble: la còpia de prova del Foraster, l’estat buit i n1 oberta', () => {
  mocks.session = {};
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERFIL_PROJECTE);
  cleanup();
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa' } } };
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERFIL_PROJECTE);
  cleanup();
  render(<NotesEditor activeNote={{ id: 'n1', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERFIL_PROJECTE);
});

/* Bloc 3.9 (261016) · Abans: «el Foraster no té pàgina» (seed, cap enllaç).
   Ara la persona pilot porta a la seua fitxa; sense sessió en remot, cap. */
test('261007 · sense sessió, en seed la barra porta a la fitxa de la persona pilot; en remot, enlloc', async () => {
  const { RUTA_PERSONA_PILOT } = await import('./autoriaNota.js');
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['General'], tags: [] }} />);
  expect(barra().nom).toBe('Javi Llinares');
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERSONA_PILOT);
  /* Correcció de la revisió (261016; Bloc 3.5.1) · L'adreça canònica neta
     (RUTES_CANONIQUES), la del xat; abans, l'àlies /gent/javillinares. */
  expect(RUTA_PERSONA_PILOT).toBe('/javillinares');
  cleanup();
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['General'], tags: [] }} />);
  expect(mocks.adapter.barAuthorHref).toBeNull();
});

test('261007 · una nota pròpia porta a la fitxa de la persona; amb una entitat activa, a la de l’entitat', () => {
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa' } } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.barAuthorName).toBe('Pepa');
  expect(mocks.adapter.barAuthorHref).toBe('/gent/U');
  cleanup();
  mocks.identitat = { actorId: 'O', actor: { tipus: 'entitat', id: 'O', nom: 'Forn & Cia' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.barAuthorName).toBe('Forn & Cia');
  expect(mocks.adapter.barAuthorHref).toBe('/empresa/O');
});

/* Prompt 261014_0400 (ordre del Mestre, tasca 4) · Actuant com a Sóc de Poble
   (l'entitat pilot, pel slug declarat de la seua fila, amb un id UUID que
   encara ningú ha registrat), la barra taronja porta l'autoria oficial i
   l'enllaç al seu perfil, amb nota i a l'estat buit, encara que la fila no
   porte logo: mai la silueta. El selector continua dient el nom de l'actor. */
test('prompt 261014_0400 · actuant com a Sóc de Poble, la barra signa amb l’autoria oficial (amb nota i a l’estat buit)', () => {
  const uuid = '5b0c1d2e-3f40-4a51-8b62-7c83d94ea5f6';
  mocks.session = { currentUser: { id: 'U', user_metadata: { name: 'Pepa', avatar_url: 'https://exemple.org/pepa.png', town_name: 'Benifallim' } } };
  mocks.identitat = { actorId: uuid, actor: { tipus: 'entitat', id: uuid, slug: ENTITAT_PILOT_SLUG, nom: 'Sóc de Poble', avatar: null, rol: 'owner' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(barra()).toEqual(SOC_DE_POBLE);
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERFIL_PROJECTE);
  expect(mocks.adapter.visibilitat.comNom).toBe('Sóc de Poble');
  cleanup();
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(barra()).toEqual(SOC_DE_POBLE);
  expect(mocks.adapter.barAuthorHref).toBe(RUTA_PERFIL_PROJECTE);
});

test('el selector no diu mai un correu: sense nom, «Veí» (el mateix que ix al Mur)', () => {
  mocks.session = { currentUser: { id: 'U', email: 'pepa@exemple.org' } };
  mocks.identitat = { actorId: 'U', actor: { tipus: 'persona', id: 'U', nom: 'pepa@exemple.org' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.visibilitat.comNom).toBe('Veí');
});

test('T40 · el Bloc activa el calendari de publicació (també a la còpia de prova)', () => {
  mocks.session = { currentUser: { id: 'U' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.ambDataPublicacio).toBe(true);
  cleanup();
  mocks.session = {};
  const { rerender } = render(<NotesEditor />);
  expect(mocks.adapter.ambDataPublicacio).toBe(true);
  // La còpia de prova guarda la data com qualsevol altre camp (al seu esborrany).
  act(() => mocks.adapter.updateLocal('prova-local', 'publishDate', '2026-09-28T10:00:00.000Z'));
  rerender(<NotesEditor />);
  expect(mocks.adapter.document.publishDate).toBe('2026-09-28T10:00:00.000Z');
});

/* T7 (P8, ordre del Mestre) · El que ja està triat (carpeta, categoria) es
   veu en píndoles; un grup buit (etiquetes) conserva el seu botó de resum. */
test('E8 · la barra grisa no té interfície morta: l’adaptador porta la botonera en línia (AH-24), no metaActions', () => {
  render(<NotesEditor activeNote={{ id: 'personal', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter).not.toHaveProperty('metaActions');
  const botons = botonera();
  expect(screen.getByLabelText('Carpeta').value).toBe('f-mur');
  expect(screen.getByLabelText('Categories')).toBeTruthy();
  expect(screen.getByLabelText('Etiquetes')).toBeTruthy();
  expect(botons.map((b) => b.textContent)).toEqual(['×', 'Emojis XL (—)']);
  expect(botons.map((b) => b.getAttribute('aria-label'))).toEqual(['Llevar «Sistema»', null]);
});

/* T51 (ordre del Mestre, 260928) · L'espai central de la barra taronja: el
   camp CRU de la nota.
   Gauntlet 261016 (Bloc 3.9; ordre del Mestre: «eliminar la ploma blanca
   central» de la barra taronja) · Deroga l'obertura des de l'espai central
   (T51/T66b): l'adaptador ja no porta onObriEmoticona, i el DialegEmoticona
   s'obri des del quart botó de la botonera, «Emojis XL», que viu dins de
   l'«Edició avançada». Les dues proves que fixaven la ploma es reescriuen. */
test('Bloc 3.9 · l’adaptador passa l’emoticona crua sense obridor a la barra, i el botó «Emojis XL» obri el DialegEmoticona', () => {
  mocks.session = { currentUser: { id: 'u' } };
  const nota = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [], icon: '🌿' };
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.emoticona).toBe('🌿');
  expect(mocks.adapter.onObriEmoticona).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  // La botonera porta el botó «Emojis XL», l'últim, amb l'emoticona triada.
  const botons = botonera();
  expect(botons.map((b) => b.textContent)).toEqual(['×', '🌿Emojis XL']);
  fireEvent.click(botons.at(-1));
  expect(screen.getByRole('dialog', { name: 'Emoticona del document' })).toBeTruthy();
});

test('Bloc 3.9 · cap obridor a l’espai central de la barra taronja: ni amb nota, ni a l’estat buit, ni a la còpia de prova', () => {
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.emoticona).toBe('');
  expect(mocks.adapter.onObriEmoticona).toBeNull();
  cleanup();
  // Estat buit (persona connectada sense nota): cap document, cap botó.
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter.onObriEmoticona).toBeNull();
  cleanup();
  // La còpia de prova del Foraster: la primera tecla ja edita, i l'emoticona es tria a la botonera.
  mocks.session = {};
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter.onObriEmoticona).toBeNull();
  expect(botonera().at(-1).textContent).toBe('Emojis XL (—)');
  // Sense data pròpia: la d'ara la posa la closca (UniversalEditorShell.test, T51).
  expect(mocks.adapter.document.formattedTime ?? null).toBeNull();
});

/* Bloc 3.9 (261016) · Les claus noves de l'adaptador del Bloc: el
   placeholder de l'H1 de la targeta, l'«Edició avançada» i les dues llavors. */
test('Bloc 3.9 · l’adaptador porta «Nota sense títol», l’Edició avançada i les llavors d’ara i d’abans', async () => {
  const { LLAVORS_NOTA } = await import('./llavorNota.js');
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.placeholderTitol).toBe('Nota sense títol');
  expect(mocks.adapter.edicioAvancada).toBe(true);
  expect(mocks.adapter.seedContent).toBe(LLAVORS_NOTA);
  expect(LLAVORS_NOTA).toHaveLength(2);
});

test('carpeta: se’n tria una i s’escriu el folderId de la nota', () => {
  const nota = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  botonera();
  fireEvent.change(screen.getByLabelText('Carpeta'), { target: { value: 'f-notes' } });
  expect(escrits()).toEqual([['p', 'folderId', 'f-notes']]);
});

test('E5 · el primer desat de la nota de benvinguda conserva totes les etiquetes antigues', () => {
  const n1 = { id: 'n1', folderId: 'f-mur', labels: ['Sistema', 'Productivitat', 'Tutorial', 'Sóc de Poble'], tags: ['Tutorial'] };
  mocks.notes = [n1];
  render(<NotesEditor activeNote={n1} />);
  const botons = botonera();
  expect(botons.map((b) => b.getAttribute('aria-label') || b.textContent)).toEqual([
    'Llevar «Sistema»', 'Llevar «Productivitat»', 'Llevar «Tutorial»', 'Llevar «Sóc de Poble»', 'Emojis XL (—)'
  ]);
  act(() => { mocks.adapter.classificacio.props.onObri('etiquetes'); });
  for (const nom of n1.labels) expect(screen.getByRole('checkbox', { name: nom }).checked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Desar' }));
  expect(escrits()).toEqual([
    ['n1', 'categories', ['General']],
    ['n1', 'tags', ['Sistema', 'Productivitat', 'Tutorial', 'Sóc de Poble']]
  ]);
});

test('reanomenar una categoria la canvia a totes les notes que la porten', () => {
  mocks.notes = [
    { id: 'a', folderId: 'f-mur', categories: ['Receptes'], tags: [] },
    { id: 'b', folderId: 'f-mur', categories: ['Receptes', 'Hort'], tags: [] },
    { id: 'c', folderId: 'f-mur', categories: ['Agenda'], tags: [] }
  ];
  render(<NotesEditor activeNote={mocks.notes[0]} />);
  act(() => { mocks.adapter.classificacio.props.onObri('categories'); });
  fireEvent.click(screen.getByRole('button', { name: 'Reanomenar «Receptes»' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nou nom per a «Receptes»' }), { target: { value: 'Cuina' } });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  expect(escrits()).toEqual([['a', 'categories', ['Cuina']], ['b', 'categories', ['Cuina', 'Hort']]]);
});

test('esborrar una categoria la lleva de totes les notes; qui es queda sense rep «General»', () => {
  mocks.notes = [
    { id: 'a', folderId: 'f-mur', categories: ['Receptes', 'Hort'], tags: [] },
    { id: 'b', folderId: 'f-mur', categories: ['Receptes'], tags: [] }
  ];
  render(<NotesEditor activeNote={mocks.notes[0]} />);
  act(() => { mocks.adapter.classificacio.props.onObri('categories'); });
  fireEvent.click(screen.getByRole('button', { name: 'Esborrar «Receptes»' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar: esborrar «Receptes»' }));
  expect(escrits()).toEqual([['a', 'categories', ['Hort']], ['b', 'categories', ['General']]]);
});

test('orfandat: la darrera categoria de la nota es substituïx per «General» en línia i no es pot desmarcar al diàleg', () => {
  const nota = { id: 'a', folderId: 'f-mur', categories: ['Receptes'], tags: [] };
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  botonera();
  fireEvent.click(screen.getByRole('button', { name: 'Llevar «Receptes»' }));
  expect(escrits()).toEqual([['a', 'categories', ['General']]]);
  act(() => { mocks.adapter.classificacio.props.onObri('categories'); });
  expect(screen.getByRole('checkbox', { name: 'Receptes' }).disabled).toBe(true);
  expect(screen.getByText(/Cal almenys una categoria/)).toBeTruthy();
});

test('sense EDITAR: el Foraster sense nota escriu directament en una còpia local', () => {
  const { rerender } = render(<NotesEditor />);
  expect(mocks.adapter.identityActions ?? null).toBeNull();
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter.saveRemote).toBeUndefined();
  mocks.adapter.updateLocal('prova-local', 'title', 'Prova meua');
  rerender(<NotesEditor />);
  expect(mocks.adapter.document.title).toBe('Prova meua');
});

/* ── Borrar: diàleg de paperera, arxiu o esborrat definitiu ─────────────── */
const nota = { id: 'p', title: '<p>Llista de la compra</p>', folderId: 'f-notes', categories: ['General'], tags: [], revision: 2 };
function obriBorrar() {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.potEsborrar = true;
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  act(() => mocks.adapter.deleteDocument(nota));
  return screen.getByRole('dialog');
}

test('sense la capacitat cicleNotes, o per al Foraster amb notes remotes, no hi ha «Borrar»', () => {
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.deleteDocument).toBeUndefined();
  cleanup();
  mocks.session = {};
  mocks.potEsborrar = true;
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.deleteDocument).toBeUndefined();
  cleanup();
  // La còpia de prova del Foraster tampoc es borra.
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter.deleteDocument).toBeUndefined();
});

test('en mode seed les notes són del dispositiu: el Foraster les pot borrar', () => {
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'seed' };
  mocks.potEsborrar = true;
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.deleteDocument).toBeTypeOf('function');
});

test('el diàleg ofereix tres eixides, amb la definitiva al final', () => {
  const dialeg = obriBorrar();
  expect(within(dialeg).getByRole('heading').textContent).toBe('Què vols fer amb «Llista de la compra»?');
  const botons = within(dialeg).getAllByRole('button').map((b) => b.textContent);
  expect(botons).toEqual(['', 'Guardar durant 30 dies', 'Arxivar', 'Borrar definitivament']);
  expect(within(dialeg).getByRole('button', { name: 'Borrar definitivament' }).className).toContain('sdp-boto--perill');
  expect(within(dialeg).getByText(/es guarda a la paperera 30 dies; després s’esborra per sempre/)).toBeTruthy();
});

test('«Guardar durant 30 dies» mou a la paperera i «Arxivar», a l’arxiu', async () => {
  let dialeg = obriBorrar();
  await act(async () => { fireEvent.click(within(dialeg).getByRole('button', { name: 'Guardar durant 30 dies' })); });
  expect(mocks.mou).toHaveBeenLastCalledWith(nota, 'paperera');
  expect(screen.queryByRole('dialog')).toBeNull();
  cleanup();
  dialeg = obriBorrar();
  await act(async () => { fireEvent.click(within(dialeg).getByRole('button', { name: 'Arxivar' })); });
  expect(mocks.mou).toHaveBeenLastCalledWith(nota, 'arxivada');
  expect(mocks.esborra).not.toHaveBeenCalled();
});

test('«Borrar definitivament» demana un segon pas dins del mateix diàleg', async () => {
  const dialeg = obriBorrar();
  fireEvent.click(within(dialeg).getByRole('button', { name: 'Borrar definitivament' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(within(dialeg).getByRole('heading').textContent).toBe('Borrar per sempre «Llista de la compra»?');
  expect(within(dialeg).getAllByRole('button').map((b) => b.textContent)).toEqual(['', 'Enrere', 'Borrar per sempre']);
  // Llei de la Por Orgànica: un Intro distret al segon pas torna arrere.
  expect(document.activeElement).toBe(within(dialeg).getByRole('button', { name: 'Enrere' }));
  expect(mocks.esborra).not.toHaveBeenCalled();
  fireEvent.click(within(dialeg).getByRole('button', { name: 'Enrere' }));
  expect(within(dialeg).getByRole('button', { name: 'Arxivar' })).toBeTruthy();
  // «Enrere» desmunta el botó que tenia el focus: torna a «Borrar definitivament», no al body.
  expect(document.activeElement).toBe(within(dialeg).getByRole('button', { name: 'Borrar definitivament' }));
  fireEvent.click(within(dialeg).getByRole('button', { name: 'Borrar definitivament' }));
  await act(async () => { fireEvent.click(within(dialeg).getByRole('button', { name: 'Borrar per sempre' })); });
  expect(mocks.esborra).toHaveBeenCalledWith(nota);
  expect(mocks.mou).not.toHaveBeenCalled();
});

test('Escape i «Tancar» tanquen sense tocar la nota; si falla, el diàleg es queda obert', async () => {
  let dialeg = obriBorrar();
  fireEvent(dialeg, new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  cleanup();
  dialeg = obriBorrar();
  fireEvent.click(within(dialeg).getByRole('button', { name: 'Tancar' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mocks.mou).not.toHaveBeenCalled();
  expect(mocks.esborra).not.toHaveBeenCalled();
  cleanup();
  mocks.mou.mockResolvedValueOnce(false);
  dialeg = obriBorrar();
  await act(async () => { fireEvent.click(within(dialeg).getByRole('button', { name: 'Arxivar' })); });
  expect(screen.getByRole('dialog')).toBeTruthy();
});

/* ── T47b (ordre del Mestre, 260928) · La ploma a la barra taronja ─────── */
test('T47b · una nota de veres porta a la barra taronja l’estat de la cua de Notes', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const viva = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  mocks.desament.mockReturnValue({ estat: 'pendent', problema: null, quarantena: [] });
  const { rerender } = render(<NotesEditor activeNote={viva} />);
  expect(mocks.desament).toHaveBeenCalledWith('ambit-A', 'p');
  expect(mocks.adapter.estatDesament).toEqual({ estat: 'pendent', detall: '' });

  // Esperant la renovació de la sessió: dins de Notes és «pendent», no «torna a entrar».
  mocks.desament.mockReturnValue({ estat: 'sessio', problema: { tipus: 'sessio' }, quarantena: [] });
  rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.estatDesament).toEqual({ estat: 'pendent', detall: '' });

  mocks.desament.mockReturnValue({ estat: 'error', problema: { tipus: 'temporal', missatge: 'xarxa', intents: 1 }, quarantena: [] });
  rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.estatDesament.estat).toBe('error');
  expect(mocks.adapter.estatDesament.detall).toContain('Es tornarà a provar sol');

  mocks.desament.mockReturnValue(mocks.NET);
  rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.estatDesament).toEqual({ estat: 'net', detall: '' });
});

/* Línia I2 de l'Onada 4 (pla 261008_1201) · Un error temporal el gestor el
   torna a provar sol i, quan el servidor ho confirma, passa d'eixe 'error' a
   'net' sense dir 'enviant'. L'adaptador porta `reintentant` i la icona de
   veres, amb el que la closca li passaria (UniversalEditorShell:
   reintentant={Boolean(estatDesament.reintentant)}), pinta el check. Sense
   la clau, eixe pas no deia res. */
test('Línia I2 · error temporal → net: l’adaptador porta reintentant i la icona de la barra pinta el check', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const viva = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  const icona = () => {
    const { estat, detall, accions, reintentant } = mocks.adapter.estatDesament;
    return <IconaEstatDesament estat={estat} detall={detall} accions={accions} reintentant={Boolean(reintentant)} />;
  };
  mocks.desament.mockReturnValue({ estat: 'pendent', problema: null, quarantena: [] });
  const editor = render(<NotesEditor activeNote={viva} />);
  const barra = render(icona());
  mocks.desament.mockReturnValue({ estat: 'error', problema: { tipus: 'temporal', missatge: 'xarxa', intents: 1 }, quarantena: [] });
  editor.rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.estatDesament).toMatchObject({ estat: 'error', reintentant: true });
  barra.rerender(icona());
  expect(barra.container.querySelector('.sdp-estat-desament').dataset.estat).toBe('error');
  expect(barra.container.querySelector('.sdp-estat-desament--desat')).toBeNull();
  mocks.desament.mockReturnValue(mocks.NET);
  editor.rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.estatDesament).toEqual({ estat: 'net', detall: '' });
  barra.rerender(icona());
  const desat = barra.container.querySelector('.sdp-estat-desament--desat');
  expect(desat).not.toBeNull();
  expect(desat.getAttribute('aria-label')).toBe(TEXTOS_ESTAT_DESAMENT.net);
});

/* Correcció de la revisió de la línia I2 (prova 7) · La prova d'abans
   tornava a escriure a mà la línia de la closca. Ací l'adaptador de Notes
   (amb la traducció de veres, estatPerAlEditor) passa a la closca de veres
   (UniversalEditorShell, com fa DocumentEditor amb ...rest), que pinta la
   icona a la barra taronja: de l'error temporal al net, el check. */
test('Línia I2 · de punta a punta amb la closca de veres: error temporal → net pinta el check a section.bar-orange', async () => {
  const { UniversalEditorShell } = await vi.importActual('../../components/universal/UniversalEditorShell.jsx');
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const viva = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  const closca = () => (
    <UniversalEditorShell id="p" titleHtml="Nota" subtitleHtml="" leadHtml="" onSaveField={vi.fn()} onToast={vi.fn()}
      estatDesament={mocks.adapter.estatDesament} />
  );
  mocks.desament.mockReturnValue({ estat: 'pendent', problema: null, quarantena: [] });
  const editor = render(<NotesEditor activeNote={viva} />);
  const pagina = render(closca());
  mocks.desament.mockReturnValue({ estat: 'error', problema: { tipus: 'temporal', missatge: 'xarxa', intents: 1 }, quarantena: [] });
  editor.rerender(<NotesEditor activeNote={viva} />);
  pagina.rerender(closca());
  expect(pagina.container.querySelector('section.bar-orange .sdp-estat-desament').dataset.estat).toBe('error');
  expect(pagina.container.querySelector('section.bar-orange .sdp-estat-desament--desat')).toBeNull();
  mocks.desament.mockReturnValue(mocks.NET);
  editor.rerender(<NotesEditor activeNote={viva} />);
  pagina.rerender(closca());
  const desat = pagina.container.querySelector('section.bar-orange .sdp-estat-desament--desat');
  expect(desat).not.toBeNull();
  expect(desat.getAttribute('aria-label')).toBe(TEXTOS_ESTAT_DESAMENT.net);
});

/* T47 (ordre del Mestre, 260928) · Una nota oberta amb un esborrany D01 no té
   res al gestor encara (no s'envia fins que la persona tria): la ploma no pot
   dir «Tots els canvis estan desats». */
test('T47 · una nota oberta amb un esborrany en conflicte D01 pinta l’avís del conflicte, no «tot desat»', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const enConflicte = {
    id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [],
    draftConflict: { baseRevision: 1, remoteRevision: 3 }
  };
  render(<NotesEditor activeNote={enConflicte} />);
  expect(mocks.adapter.estatDesament).toEqual({
    estat: 'error',
    detall: 'Hi ha una versió més recent d’esta nota. El teu esborrany es guarda en este dispositiu fins que tries quina vols conservar.'
  });
});

test('T40 · amb la data en quarantena (sense la columna publish_date), el calendari ho diu; sense, no', () => {
  mocks.session = { currentUser: { id: 'u' } };
  mocks.scopeKey = 'ambit-A';
  const viva = { id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
  const { rerender } = render(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.avisDataPublicacio).toBeNull();
  mocks.desament.mockReturnValue({ estat: 'error', problema: null, quarantena: ['publishDate'] });
  rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.avisDataPublicacio).toBe('Al servidor encara no hi ha on guardar la data de publicació. Es guarda en este dispositiu i només s’aplica si publiques des d’ací.');
  // La ploma diu el nom de persona del camp, no «publishDate».
  expect(mocks.adapter.estatDesament.detall).toBe('El servidor encara no pot guardar la data de publicació: es guarda en este dispositiu.');
  // Una altra columna en quarantena no toca el calendari.
  mocks.desament.mockReturnValue({ estat: 'error', problema: null, quarantena: ['icon'] });
  rerender(<NotesEditor activeNote={viva} />);
  expect(mocks.adapter.avisDataPublicacio).toBeNull();
});

test('T47b · la còpia de prova del Foraster no porta ploma: no ix del dispositiu', () => {
  mocks.scopeKey = 'ambit-A';
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBe('prova-local');
  expect(mocks.adapter).not.toHaveProperty('estatDesament');
  expect(mocks.desament).toHaveBeenCalledWith('ambit-A', null);
});

test('una persona connectada sense nota veu l’estat buit, sense cap botó', () => {
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor />);
  expect(mocks.adapter.document).toBeNull();
  expect(mocks.adapter.identityActions ?? null).toBeNull();
});

/* T39 (ordre del Mestre, 260928) · la vista de drets d'autor diu d'on ve la
   llicència de sèrie de l'actor; la còpia del Foraster i una nota connectada
   (obra d'altri) no hereten res. */
test('T39 · dretsAutor: «publicacio» amb la llicència de sèrie de l’actor; «neutre» per al Foraster i per a una connexió', () => {
  render(<NotesEditor />);
  expect(mocks.adapter.dretsAutor).toEqual({ ambit: 'neutre' });
  cleanup();
  mocks.session = { currentUser: { id: 'user' } };
  desaLlicenciaPerDefecte('user', 'CC BY-SA 4.0');
  try {
    const meua = { id: 'meua', folderId: 'f-mur', categories: ['Sistema'], tags: [] };
    render(<NotesEditor activeNote={meua} />);
    expect(mocks.adapter.dretsAutor).toEqual({ ambit: 'publicacio', perDefecte: 'CC BY-SA 4.0' });
    cleanup();
    // Una entitat: el copyright de la seua pertinença (del servidor) guanya.
    mocks.identitat = { actorId: 'org-1', actor: { tipus: 'entitat', id: 'org-1', nom: 'Forn' }, memberships: [{ id: 'org-1', copyright: 'CC BY 4.0' }] };
    render(<NotesEditor activeNote={meua} />);
    expect(mocks.adapter.dretsAutor).toEqual({ ambit: 'publicacio', perDefecte: 'CC BY 4.0' });
    cleanup();
    const connectada = { id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [], origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Sóc de Poble' } };
    render(<NotesEditor activeNote={connectada} />);
    expect(mocks.adapter.dretsAutor).toEqual({ ambit: 'neutre' });
  } finally {
    desaLlicenciaPerDefecte('user', '');
  }
});

/* T7 · Defecte: cap muntatge (NotesDetail, el catàleg) passava onToast i els
   avisos de l'editor (una capçalera que no puja) només anaven a la consola. */
test('T7 · sense onToast, els avisos de l’editor van al missatge ràpid de l’app (useToast)', () => {
  mocks.session = { currentUser: { id: 'u' } };
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.onToast).toBe(mocks.showToast);
  mocks.onToast('No s’ha pogut pujar la imatge.', 'error');
  expect(mocks.showToast).toHaveBeenCalledWith('No s’ha pogut pujar la imatge.', 'error');
  cleanup();
  // Un onToast explícit continua manant.
  const propi = vi.fn();
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-mur', categories: ['Sistema'], tags: [] }} onToast={propi} />);
  expect(mocks.onToast).toBe(propi);
});

/* T7 (P8) · Fora els controls desactivats sense funció dels diàlegs: a la
   persona superadministradora li queda l'avís, sense els dos botons morts. */
test('T7 · el diàleg de categories de la superadministració porta l’avís i cap botó desactivat', () => {
  mocks.session = { currentUser: { id: 'u' }, esSuperadmin: true };
  const nota = { id: 'a', folderId: 'f-mur', categories: ['Receptes', 'Hort'], tags: [] };
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  act(() => { mocks.adapter.classificacio.props.onObri('categories'); });
  const dialeg = screen.getByRole('dialog', { name: 'Categories de la nota' });
  expect(within(dialeg).getByText(/Les categories de sistema i de projecte encara no tenen model de dades/)).toBeTruthy();
  expect(within(dialeg).queryByRole('button', { name: 'Categories de sistema' })).toBeNull();
  expect(within(dialeg).queryByRole('button', { name: 'Categories de projecte' })).toBeNull();
  // «Sistema» és de sèrie: ni llapis ni paperera.
  expect(within(dialeg).queryByRole('button', { name: 'Reanomenar «Sistema»' })).toBeNull();
});

/* T7 (P5) · El contracte { id, nom, parentId } arriba al selector en línia i al diàleg de carpeta:
   amb carpetes niades, l'arbre amb el camí al nom accessible. */
test('T7 · el selector en línia i el diàleg de carpeta reben el parentId de les carpetes del Bloc', () => {
  mocks.noteFolders = [
    { id: 'f-tot', name: 'Tot', parentId: null },
    { id: 'tic', name: 'TIC', parentId: null },
    { id: 'foto', name: 'Foto', parentId: 'tic' }
  ];
  const nota = { id: 'p', folderId: 'foto', categories: ['Sistema'], tags: [] };
  mocks.notes = [nota];
  render(<NotesEditor activeNote={nota} />);
  botonera();
  const selectCarpeta = screen.getByLabelText('Carpeta');
  expect(selectCarpeta.value).toBe('foto');
  expect([...selectCarpeta.options].map((o) => o.textContent)).toContain('TIC › Foto');
  act(() => { mocks.adapter.classificacio.props.onObri('carpeta'); });
  expect(screen.getByRole('radio', { name: 'TIC › Foto' }).checked).toBe(true);
  expect(screen.queryByRole('radio', { name: 'Tot' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'TIC' }));
  fireEvent.click(screen.getByRole('button', { name: 'Desar' }));
  expect(escrits()).toEqual([['p', 'folderId', 'tic']]);
});

/* Revisió del Gauntlet 261017 (ID4; relleu 3: mai «Foraster» mentre la sessió
   és vàlida) · Mentre una sessió recordada es restaura (estat 'comprovant',
   encara sense usuari) l'editor no obri la còpia de prova del Foraster
   signada amb el logotip verd: diu «Carregant…», el mateix estat de
   l'espai de treball (UniversalWorkspace · DEFAULT_LABELS.loading), i no
   munta cap editor on escriure. Resolta sense sessió, la còpia de prova de
   sempre. Una nota ja oberta es continua pintant. */
test('ID4 · mentre es restaura la sessió: «Carregant…», cap còpia de prova; resolta sense sessió, la còpia de prova', () => {
  mocks.adapter = null;
  mocks.session = { currentUser: null, estat: 'comprovant' };
  const { rerender } = render(<NotesEditor />);
  expect(screen.getByRole('status').textContent).toBe('Carregant…');
  expect(mocks.adapter).toBeNull();
  mocks.session = { currentUser: null, estat: 'fora' };
  rerender(<NotesEditor />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(mocks.adapter.document.id).toBe('prova-local');
});

test('ID4 · amb una nota oberta, la restauració no l’amaga ni la canvia per la còpia de prova', () => {
  mocks.adapter = null;
  mocks.session = { currentUser: null, estat: 'comprovant' };
  render(<NotesEditor activeNote={{ id: 'p', title: 'Hort', content: '<p>Reg</p>' }} />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(mocks.adapter.document.id).toBe('p');
  // Encara sense sessió: no es pot publicar.
  expect(mocks.adapter.visibilitat.bloqueig).not.toBeNull();
});

/* IDEA-41 (Llibre Mestre; Mestre 261028, Bloc H) · El Bloc passa a l'editor el
   motor de «🎴 Proposa Card» (proposaCard.js): constant, el mateix a cada
   pintada (l'adaptador no es refà per ell). */
test('IDEA-41 · l’adaptador del Bloc porta el motor de «Proposa Card», el mateix a cada pintada', () => {
  const { rerender } = render(<NotesEditor />);
  expect(mocks.adapter.proposaCard).toBe(proposaCard);
  rerender(<NotesEditor />);
  expect(mocks.adapter.proposaCard).toBe(proposaCard);
});

/* Revisió adversarial 261028 · Una connexió i un contingut de fora comencen el
   cos amb el text del sistema (la presentació, «Connectat per a llegir-lo més
   tard.», «Font: …»): no porten «Proposa Card», que el pujaria als camps i
   l'entradilla eixiria al Mur sense el filtre dels paràgrafs privats. */
test('IDEA-41 · una connexió i un contingut de fora no porten el motor de «Proposa Card»; una nota pròpia, sí', () => {
  mocks.session = { currentUser: { id: 'U' } };
  const connectada = { id: 'c', folderId: 'f-connectats', categories: ['Sistema'], tags: [], origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Pepa' } };
  render(<NotesEditor activeNote={connectada} />);
  expect(mocks.adapter.document.id).toBe('c');
  expect(mocks.adapter.proposaCard).toBeNull();
  cleanup();
  render(<NotesEditor activeNote={EXTERN} />);
  expect(mocks.adapter.document.id).toBe('e');
  expect(mocks.adapter.proposaCard).toBeNull();
  cleanup();
  render(<NotesEditor activeNote={{ id: 'p', folderId: 'f-notes', categories: ['Sistema'], tags: [] }} />);
  expect(mocks.adapter.document.id).toBe('p');
  expect(mocks.adapter.proposaCard).toBe(proposaCard);
});

/* T5 · Un canvi d’idioma refà els textos de l’adaptador, sense reescriure la nota. */
test.each(['ca', 'es', 'en', 'eu', 'gl'])('%s: la portada i la classificació de l’editor reben textos traduïts', async (idioma) => {
  await carregaDiccionari(idioma);
  mocks.t = createTranslator(idioma);
  const document = { id: 'n-traduccio', title: 'Títol de la persona', content: '<p>Text privat</p>', categories: ['General'], folderId: 'f-notes' };
  render(<NotesEditor activeNote={document} />);
  expect(mocks.adapter.emptyDocument.heroAlt).toBe(mocks.t('section.notes.editor.portadaAlt'));
  expect(mocks.adapter.emptyDocument.copyright).toBe('CC BY-NC-SA 4.0 Sóc de Poble / Fet per la IAIA i Nano Banana');
  expect(mocks.adapter.classificacio.props.etiquetaEmoticona).toBe(mocks.t('section.notes.editor.emojis'));
  expect(document.title).toBe('Títol de la persona');
  expect(document.content).toBe('<p>Text privat</p>');
});

/* DOL-54 · La preferència de l'aparador no és un acte de publicació. */
test('DOL-54 · Mostrar al Mur només desa la preferència: ni publica ni retira', async () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  mocks.potRetirar = true;
  const privada = { id: 'n-honesta', title: 'Privat', revision: 1, isPublished: false };
  const vista = render(<NotesEditor activeNote={privada} />);
  act(() => mocks.adapter.onCanviaMostrarAlMur(true));
  expect(mocks.setLocal).toHaveBeenCalledWith(privada.id, 'mostrarAlMur', true);
  expect(mocks.publish).not.toHaveBeenCalled();
  expect(mocks.retira).not.toHaveBeenCalled();
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('pròxima publicació');
  expect(mocks.adapter.textEstatDesament).toBe('Esborrany privat desat al servidor. No està publicat.');

  const publicada = { ...privada, isPublished: true, publishedSubmissionId: 'p-honesta' };
  vista.rerender(<NotesEditor activeNote={publicada} />);
  act(() => mocks.adapter.onCanviaMostrarAlMur(false));
  expect(mocks.retira).not.toHaveBeenCalled();
  expect(mocks.publish).not.toHaveBeenCalled();
  await mocks.adapter.visibilitat.onTria(false, publicada);
  expect(mocks.retira).toHaveBeenCalledWith(publicada);
});

test('DOL-54 · l’estat visible distingix local, privat confirmat i canvis pendents', () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.scopeKey = 'ambit-honest';
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  const nota = { id: 'n-estat', title: 'Text', revision: 2, isPublished: false };
  const vista = render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.textEstatDesament).toBe('Esborrany privat desat al servidor. No està publicat.');
  mocks.desament.mockReturnValue({ estat: 'pendent', problema: null, quarantena: [], pestanya: true });
  vista.rerender(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.textEstatDesament).toContain('només en esta pestanya');
  expect(mocks.adapter.textEstatDesament).not.toContain('privat desat al servidor');
  vista.rerender(<NotesEditor activeNote={{ ...nota, isPublished: true }} />);
  expect(mocks.adapter.textEstatDesament).toContain('Hi ha una versió publicada');
  expect(mocks.adapter.textEstatDesament).toContain('només en esta pestanya');
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'local' };
  vista.rerender(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.textEstatDesament).toContain('Còpia local');
});

const decisioDiferida = () => {
  let resol;
  const promesa = new Promise((resolve) => { resol = resolve; });
  return { promesa, resol };
};

test('DOL-54 · canviar identitat i tornar a l’anterior cancel·la una confirmació vella', async () => {
  const porta = decisioDiferida();
  mocks.normes = () => porta.promesa;
  mocks.session = { currentUser: { id: 'U' } };
  mocks.scopeKey = 'A';
  const nota = { id: 'n-pendent', title: 'Privat', isPublished: false };
  const vista = render(<NotesEditor activeNote={nota} />);
  const decisio = mocks.adapter.visibilitat.onTria(true, nota);
  mocks.scopeKey = 'B';
  vista.rerender(<NotesEditor activeNote={nota} />);
  mocks.scopeKey = 'A';
  vista.rerender(<NotesEditor activeNote={nota} />);
  porta.resol(true);
  await expect(decisio).rejects.toThrow('La identitat ha canviat');
  expect(mocks.publish).not.toHaveBeenCalled();
});

test('DOL-54 · tancar l’editor cancel·la una confirmació abans de publicar', async () => {
  const porta = decisioDiferida();
  mocks.normes = () => porta.promesa;
  mocks.session = { currentUser: { id: 'U' } };
  const nota = { id: 'n-tancada', title: 'Privat', isPublished: false };
  const vista = render(<NotesEditor activeNote={nota} />);
  const decisio = mocks.adapter.visibilitat.onTria(true, nota);
  vista.unmount();
  porta.resol(true);
  await expect(decisio).rejects.toThrow('La identitat ha canviat');
  expect(mocks.publish).not.toHaveBeenCalled();
});

test('DOL-54 · logout i reentrada canònica del mateix UUID invaliden la confirmació sense cap render nou', async () => {
  const { desaSessio, esborraSessio } = await import('../../data/identitat.js');
  const id = '00000000-0000-4000-8000-000000000054';
  const sessio = { access_token: 'notes-test-session', user: { id } };
  desaSessio(sessio);
  const porta = decisioDiferida();
  mocks.normes = () => porta.promesa;
  mocks.session = { currentUser: { id } };
  const nota = { id: 'n-epoch', title: 'Privat', isPublished: false };
  const vista = render(<NotesEditor activeNote={nota} />);
  const decisio = mocks.adapter.visibilitat.onTria(true, nota);
  esborraSessio({ abast: 'pestanya' });
  desaSessio(sessio);
  porta.resol(true);
  try {
    await expect(decisio).rejects.toMatchObject({ name: 'AbortError' });
    expect(mocks.publish).not.toHaveBeenCalled();
  } finally { vista.unmount(); esborraSessio({ abast: 'pestanya' }); }
});

test('DOL-54 · un callback vell no adopta una nova sessió i renovar JWT conserva la decisió vàlida', async () => {
  const { desaSessio, esborraSessio } = await import('../../data/identitat.js');
  const id = '00000000-0000-4000-8000-000000000054';
  const sessio = { access_token: 'notes-test-session', user: { id } };
  desaSessio(sessio);
  mocks.session = { currentUser: { id } };
  const nota = { id: 'n-callback', title: 'Privat', isPublished: false };
  const vista = render(<NotesEditor activeNote={nota} />);
  const antiga = mocks.adapter.visibilitat.onTria;
  esborraSessio({ abast: 'pestanya' });
  desaSessio(sessio);
  try {
    await expect(antiga(true, nota)).rejects.toMatchObject({ name: 'AbortError' });
    expect(mocks.publish).not.toHaveBeenCalled();
    vista.rerender(<NotesEditor activeNote={nota} />);
    desaSessio({ ...sessio, access_token: 'notes-test-renewed' }, { renovacio: true });
    await expect(mocks.adapter.visibilitat.onTria(true, nota)).resolves.toBe(true);
    expect(mocks.publish).toHaveBeenCalledExactlyOnceWith(nota);
  } finally { vista.unmount(); esborraSessio({ abast: 'pestanya' }); }
});

test.each([
  ['seed', 'remote', 'Esborrany privat desat al servidor. No està publicat.'],
  ['remote', 'seed', 'Còpia local: no s’envia al servidor. Si el navegador no permet desar-la, només queda en esta pestanya.'],
])('DOL-54 · el lloc del desat reflectix el mode efectiu %s -> %s', (demanat, resolt, esperat) => {
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: demanat };
  mocks.modeResolt = resolt;
  mocks.session = { currentUser: { id: 'U' } };
  mocks.scopeKey = 'scope-mode';
  render(<NotesEditor activeNote={{ id: 'n-mode', title: 'Privat', revision: 2, isPublished: false }} />);
  expect(mocks.adapter.textEstatDesament).toBe(esperat);
});

/* v1.2.20 · Gauntlet R1 (L2-02) · Sense cap decisió desada, l'interruptor pinta el que farà «Publicar»: el
   mateix aparador que publishNote captura del document (NotesContext · capturaVisibilitatMur). */
test.each([
  [{}, true],
  [{ mostrarAlMur: false }, false],
  [{ ocultarDelMur: true }, false],
  [{ mostrarAlMur: true, ocultarDelMur: false }, true],
  [{ isPublished: true, publishedSubmissionId: 'p-aparador', ocultarDelMur: true }, false],
])('L2-02 · l’interruptor de la nota %j coincidix amb l’aparador que publica', async (decisio, visible) => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  const nota = { id: 'n-aparador', title: 'Privat', revision: 1, isPublished: false, ...decisio };
  render(<NotesEditor activeNote={nota} />);
  expect(mocks.adapter.mostrarAlMur).toBe(visible);
  await expect(mocks.adapter.visibilitat.onTria(true, nota)).resolves.toBe(true);
  const enviat = mocks.publish.mock.calls.at(-1)[0];
  expect(esVisibleAlMur(capturaVisibilitatMur(enviat))).toBe(mocks.adapter.mostrarAlMur);
});

/* v1.2.20 · Gauntlet R1 (L2-05) · L'ajuda de l'aparador només remet als botons que el panell pinta de veres. */
test('L2-05 · l’ajuda nomena el botó del panell i només parla de retirar quan es pot retirar', () => {
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'remote' };
  const publicada = { id: 'n-ajuda', title: 'Publicat', revision: 1, isPublished: true, publishedSubmissionId: 'p-ajuda' };
  const vista = render(<NotesEditor activeNote={publicada} />);
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('confirma «Actualitzar al Mur»');
  expect(mocks.adapter.ajudaMostrarAlMur).not.toContain('Retirar');
  mocks.potRetirar = true;
  vista.rerender(<NotesEditor activeNote={{ ...publicada }} />);
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('usa «Retirar del Mur»');
  vista.rerender(<NotesEditor activeNote={{ id: 'n-ajuda-2', title: 'Privat', revision: 1, isPublished: false }} />);
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('confirma «Publicar al Mur»');
  expect(mocks.adapter.ajudaMostrarAlMur).not.toContain('Retirar');
  vista.rerender(<NotesEditor activeNote={{ id: 'c-ajuda', folderId: 'f-connectats', categories: ['Sistema'], tags: [], origen: { tipus: 'connexio', itemId: 'x', autorNom: 'Pepa' } }} />);
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('confirma «Compartir al Mur»');
});

test('L2-05 · amb la publicació bloquejada (Foraster, mode local) l’ajuda no demana confirmar cap botó', () => {
  render(<NotesEditor />);
  expect(mocks.adapter.document.id).toBeTruthy();
  expect(mocks.adapter.visibilitat.bloqueig?.opcio).toBe('publica');
  expect(mocks.adapter.ajudaMostrarAlMur).not.toContain('confirma');
  expect(mocks.adapter.ajudaMostrarAlMur).toContain('Ara no es pot publicar des d’ací');
  cleanup();
  mocks.session = { currentUser: { id: 'U' } };
  mocks.config = { tenantId: mocks.TENANT_A, dataMode: 'local' };
  render(<NotesEditor activeNote={{ id: 'n-local', title: 'Local', revision: 1, isPublished: false }} />);
  expect(mocks.adapter.visibilitat.bloqueig?.opcio).toBe('publica');
  expect(mocks.adapter.ajudaMostrarAlMur).not.toContain('confirma');
  expect(mocks.adapter.ajudaMostrarAlMur).not.toContain('Retirar');
});
