import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext.jsx';
import { getVal } from '../../config/storage.js';
import {
  CLAU_STORAGE_FONT_TAXONOMIA,
  _reiniciaFontUnicaTaxonomia,
  afigCategoriaUsuari,
  afigEtiquetaUsuari,
  alternaCategoriesSistema,
  alternaEtiquetesSistema,
  categoriesMarePerIdioma,
  clauCanonicaEtiquetaSistema,
  etiquetesVivesDelSistema,
  mareCanonicaDeCategoria,
  mareVivaDeLEtiqueta,
  oblidaTaxonomiaUsuari,
  useFontUnicaTaxonomia,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { resolComarcaPerSlug } from '../../data/taxonomia/taxonomiaGeografica.js';
import { buildDetailSectionMeta } from '../detail/detailSectionMeta.jsx';
import { trobaElement } from '../detail/elementDeSeccio.js';
import { fusionaAmbFitxaEditorial } from '../pobles/fitxaEditorialDelPoble.js';
import { MOCK_TOWNS } from '../pobles/townsSeed.js';
import { anotacionsPropiesDeConnexio, contingutDeLaConnexio } from './connexions.js';
import ConnexioDetall from './ConnexioDetall.jsx';
import { BlocAnotacionsPropiesConnexio } from './PanellLectorConnexioRss.jsx';

const mockUIState = vi.hoisted(() => ({ throwOutsideProvider: false }));

const mockOriginal = vi.hoisted(() => ({
  value: {
    section: null,
    item: null,
    page: null,
    pageKey: null,
    estat: 'absent',
    targeta: null,
  },
}));

vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => {
    if (mockUIState.throwOutsideProvider) {
      throw new Error('useUIActions ha d’usar-se dins de UIProvider');
    }
    return { t: (_k, fb) => fb, language: 'ca' };
  },
  useUIActionsOpcional: () => (
    mockUIState.throwOutsideProvider ? null : { t: (_k, fb) => fb, language: 'ca' }
  ),
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => ({ currentUser: { id: 'u-anna' } }) }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => ({ status: 'ready', towns: [] }) }));
vi.mock('./NotesContext.jsx', () => ({
  useNotes: () => ({
    noteFolders: [],
    notes: [],
    scopeKey: 'supabase:sdp:u-anna:persona:u-anna',
    setLocalNoteField: vi.fn(),
    mouNota: vi.fn(),
    esborraNota: vi.fn(),
    compartirNota: vi.fn(),
    potEsborrar: true,
    config: {},
  }),
}));
vi.mock('../detail/elementDeSeccio.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    useOriginalDeConnexio: () => mockOriginal.value,
  };
});

beforeEach(() => {
  mockUIState.throwOutsideProvider = false;
  _reiniciaFontUnicaTaxonomia();
  mockOriginal.value = {
    section: null,
    item: null,
    page: null,
    pageKey: null,
    estat: 'absent',
    targeta: null,
  };
});

afterEach(() => {
  cleanup();
  mockUIState.throwOutsideProvider = false;
  _reiniciaFontUnicaTaxonomia();
  vi.restoreAllMocks();
});

describe('Sprint 6 v1.2.29 · Tancament adversarial de costura', () => {
  test('Troballa #6: oblidaTaxonomiaUsuari purga els àmbits reals (>180 caràcters, persona i entitat) de l’usuari que ix i preserva altres comptes', () => {
    const tenantUuid = '00000000-0000-4000-8000-0000000000a1';
    const uuidAnna = '11111111-2222-4333-8444-555555555555';
    const uuidPere = '99999999-8888-4777-8666-444444444444';
    const baseBackend = `backend:["supabase","https://socdepoble-prod-ejemplo.supabase.co","${tenantUuid}","remote"]`;
    const scopeAnnaPersona = `${baseBackend}_persona::${uuidAnna}_${tenantUuid}`;
    const scopeAnnaEntitat = `${baseBackend}_${uuidAnna}_entitat::rentonar_${tenantUuid}`;
    const scopePerePersona = `${baseBackend}_persona::${uuidPere}_${tenantUuid}`;

    expect(scopeAnnaPersona.length).toBeGreaterThan(170);

    afigCategoriaUsuari(scopeAnnaPersona, 'Teràpia privada');
    afigEtiquetaUsuari(scopeAnnaEntitat, 'Esborrany intern entitat');
    afigCategoriaUsuari(scopePerePersona, 'Horta de Pere');

    expect(Object.keys(getVal(CLAU_STORAGE_FONT_TAXONOMIA)?.ambits || {})).toHaveLength(3);

    oblidaTaxonomiaUsuari(uuidAnna);

    const despresAnna = getVal(CLAU_STORAGE_FONT_TAXONOMIA);
    expect(despresAnna?.ambits?.[scopeAnnaPersona]).toBeUndefined();
    expect(despresAnna?.ambits?.[scopeAnnaEntitat]).toBeUndefined();
    expect(despresAnna?.ambits?.[scopePerePersona]?.categoriesUsuari).toEqual(['Horta de Pere']);

    oblidaTaxonomiaUsuari(uuidPere);
    expect(getVal(CLAU_STORAGE_FONT_TAXONOMIA, null)).toBeNull();
  });

  test('Troballa #3 + EGM: categoriesSerieFixa i etiquetesSerieFixa es mantenen protegides quan es desactiven els toggles de sistema', () => {
    const scope = 'scope-toggle-proteccio';
    const { result } = renderHook(() =>
      useFontUnicaTaxonomia(scope, {
        idioma: 'ca',
        categoriesPoble: ['Festa Major'],
        etiquetesPoble: ['campanar'],
        notes: [{ categories: ['Receptes casolanes'], tags: ['forn'] }],
      })
    );

    expect(result.current.categoriesSerieFixa).toContain('🌿 Natura i Patrimoni');
    expect(result.current.categoriesSerieFixa).toContain('Festa Major');
    expect(result.current.etiquetesSerieFixa).toContain('Arbres');
    expect(result.current.etiquetesSerieFixa).toContain('campanar');

    act(() => {
      alternaCategoriesSistema(scope, false);
      alternaEtiquetesSistema(scope, false);
    });

    expect(result.current.categoriesSistema).toEqual([]);
    expect(result.current.etiquetesSerie).toEqual([]);
    expect(result.current.categoriesSerieFixa).toContain('🌿 Natura i Patrimoni');
    expect(result.current.categoriesSerieFixa).toContain('Festa Major');
    expect(result.current.categoriesSerieFixa).not.toContain('Receptes casolanes');
    expect(result.current.etiquetesSerieFixa).toContain('Arbres');
    expect(result.current.etiquetesSerieFixa).toContain('campanar');
    expect(result.current.etiquetesSerieFixa).not.toContain('forn');
  });

  test('Troballa #19: arbre jeràrquic [27, 11] estable en les 5 llengües (ca, es, en, eu, gl)', () => {
    for (const lang of ['ca', 'es', 'en', 'eu', 'gl']) {
      const mares = categoriesMarePerIdioma(lang);
      const etiquetes = etiquetesVivesDelSistema(lang);
      expect(mares).toHaveLength(2);
      const recomptePerMare = mares.map(
        (m) => etiquetes.filter((f) => f.mareId === m.id).length
      );
      expect(recomptePerMare, `idioma=${lang}`).toEqual([27, 11]);
    }

    expect(clauCanonicaEtiquetaSistema('Trees')).toBe('Arbres');
    expect(clauCanonicaEtiquetaSistema('Zuhaitzak')).toBe('Arbres');
    expect(mareVivaDeLEtiqueta('Trees')).toBe('🌿 Natura i Patrimoni');
    expect(mareVivaDeLEtiqueta('Design')).toBe('💻 TIC');
    expect(mareCanonicaDeCategoria('🌿 Nature & Heritage')).toBe('🌿 Natura i Patrimoni');
    expect(mareCanonicaDeCategoria('💻 IKT')).toBe('💻 TIC');
  });

  test('Troballa #4: ConnexioDetall mostra «Les teues anotacions», degrada H1..H6 privats i funciona sense UIProvider', () => {
    const origen = {
      tipus: 'connexio',
      sectionId: 'mur',
      itemId: 'post-1',
      objecte: 'publicacio',
      titol: 'Crònica de la font',
      autorNom: 'El Rentonar',
      ruta: '/mur/post-1',
    };
    const cosNet = contingutDeLaConnexio(origen);
    expect(anotacionsPropiesDeConnexio(cosNet)).toBe('');

    const hNivell1 = `h${1}`;
    const cosAmbAnotacio = `${cosNet}<${hNivell1}>Títol intern</${hNivell1}><h3 class="sub">Dubtes mèdics privats</h3><p>Recordar portar cabàs i càmera dissabte.</p>`;
    expect(anotacionsPropiesDeConnexio(cosAmbAnotacio)).toBe(
      '<p><strong>Títol intern</strong></p><p><strong>Dubtes mèdics privats</strong></p><p>Recordar portar cabàs i càmera dissabte.</p>'
    );

    const item = {
      id: 'post-1',
      title: 'Crònica de la font',
      author: 'El Rentonar',
      content: '<p>Cos original intacte de l’autor.</p>',
    };
    const metes = buildDetailSectionMeta({
      events: [],
      feedPosts: [item],
      marketItems: [],
      mediaItems: [],
      notes: [],
      towns: [],
      t: (_k, fb) => fb,
    });
    mockOriginal.value = {
      section: metes.mur,
      item,
      page: null,
      pageKey: null,
      estat: 'llest',
      targeta: { titol: 'Crònica de la font' },
    };

    const { container, rerender } = render(
      <MemoryRouter rutaInicial="/notes">
        <ConnexioDetall
          nota={{
            id: 'n-conn-1',
            title: 'Crònica de la font',
            content: cosNet,
            origen,
          }}
        />
      </MemoryRouter>
    );

    expect(container.querySelector('.sdp-lector-rss__anotacions')).toBeNull();

    rerender(
      <MemoryRouter rutaInicial="/notes">
        <ConnexioDetall
          nota={{
            id: 'n-conn-1',
            title: 'Apunts de dissabte a la font',
            content: cosAmbAnotacio,
            origen,
          }}
        />
      </MemoryRouter>
    );

    const blocAnotacions = screen.getByRole('region', { name: 'Les teues anotacions' });
    expect(blocAnotacions.getAttribute('data-sdp-privat')).toBe('true');
    expect(blocAnotacions.getAttribute('translate')).toBe('no');
    expect(blocAnotacions.getAttribute('data-sdp-no-locutar')).toBe('true');
    expect(blocAnotacions.querySelectorAll('h1, h2, h3, h4, h5, h6')).toHaveLength(0);
    expect(blocAnotacions.querySelector('strong')?.textContent).toBe('Apunts de dissabte a la font');
    expect(blocAnotacions.textContent).toContain('Dubtes mèdics privats');
    expect(blocAnotacions.textContent).toContain('Recordar portar cabàs i càmera dissabte.');

    cleanup();
    mockUIState.throwOutsideProvider = true;
    render(
      <BlocAnotacionsPropiesConnexio titolPersonalitzat="Nota autònoma">
        <p>Text fora de UIProvider</p>
      </BlocAnotacionsPropiesConnexio>
    );
    expect(screen.getByRole('region', { name: 'Les teues anotacions' }).textContent).toContain('Nota autònoma');
  });

  test('Muro d’Alcoi: aliesRuta resol /pobles/muro i fusionaAmbFitxaEditorial propaga Gent de Muro sense alies en text minúscul', () => {
    const muroSeed = MOCK_TOWNS.find((t) => t.id === 'muro-d-alcoi');
    expect(muroSeed.author).toBe('Gent de Muro');
    expect(muroSeed.alies).toBeUndefined();
    expect(muroSeed.aliesRuta).toEqual(['muro', 'muro-del-comtat']);

    expect(trobaElement({ items: MOCK_TOWNS, listPath: '/pobles' }, 'muro')?.id).toBe('muro-d-alcoi');
    expect(trobaElement({ items: MOCK_TOWNS, listPath: '/pobles' }, 'muro-del-comtat')?.id).toBe('muro-d-alcoi');
    expect(resolComarcaPerSlug('el-comtat', MOCK_TOWNS)?.pobles.some((p) => p.id === 'muro-d-alcoi')).toBe(true);

    const filaRemota = fusionaAmbFitxaEditorial({
      id: 'muro-d-alcoi',
      type: 'town',
      title: "Muro d'Alcoi",
      author: "Gent de Muro d'Alcoi",
      provincia: 'Alacant',
      comarca: 'El Comtat',
    });
    expect(filaRemota.author).toBe('Gent de Muro');
    expect(filaRemota.aliesRuta).toEqual(['muro', 'muro-del-comtat']);
  });
});
