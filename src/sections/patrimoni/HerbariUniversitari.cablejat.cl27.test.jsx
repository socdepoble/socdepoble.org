/**
 * HerbariUniversitari.cablejat.cl27.test.jsx — Onada v1.2.27 · CL27-3 · Cablejat de l'Herbari 117 universitari.
 * Les dades (src/data/patrimoni/herbariUniversitari/<id>.json) són el consolidat de la revisió creuada CL27-2
 * (Codex 001–060, Gemini 061–117, Claude). Les fotos històriques i la selecció assistida N27-4 de Gemini
 * conserven l’estat real de revisió de cada registre. Es comprova: cobertura 117/117 sense dades òrfenes, cap foto que no siga una miniatura de Commons,
 * les tòxiques crítiques amb nivell i alerta, cap barbarisme del Pla de Sanejament, i la fitxa real pintant
 * l'estudi quan n'hi ha (i res quan l'id no en té).
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';
import FitxaHerbari from './FitxaHerbari.jsx';
import { TEXTOS_HERBARI } from './textosHerbari.js';
import { carregaEstudiUniversitariHerbari, useEstudiUniversitariHerbari } from './useEstudiUniversitariHerbari.js';

const ui = vi.hoisted(() => ({ language: 'ca', t: (_clau, reserva) => reserva }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ui,
  useUIActionsOpcional: () => ui,
  useUIStateOpcional: () => ({ language: ui.language }),
}));

const FITXERS = import.meta.glob('../../data/patrimoni/herbariUniversitari/*.json', { import: 'default', eager: true });
const DADES = Object.fromEntries(Object.entries(FITXERS).map(([cami, dades]) => [cami.split('/').pop().replace(/\.json$/, ''), dades]));

// Commons publishes preview links on both owned CDN hosts (INT5b primary HTML + 22 exact SHA proofs).
// Keep a closed authority: HTTPS, no credentials/port/query/fragment, and the original /thumb/ path shape.
function esMiniaturaCommonsEstricta(valor) {
  if (typeof valor !== 'string') return false;
  try {
    const url = new URL(valor);
    return ['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname)
      && url.protocol === 'https:' && url.username === '' && url.password === '' && url.port === ''
      && valor.startsWith(`https://${url.hostname}/`)
      && /^\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/\d+px-[^/]+$/.test(url.pathname)
      && url.search === '' && url.hash === '' && !valor.includes('?') && !valor.includes('#');
  } catch {
    return false;
  }
}

afterEach(() => cleanup());

describe('CL27-3 · dades de l’Herbari universitari', () => {
  test('117/117: cada espècie del catàleg té el seu estudi, amb el mateix id i número, i no hi ha cap fitxer òrfen', () => {
    const ids = ESPECIES_HERBARI_LA_TORRE_117.map((e) => e.id).sort();
    expect(ids).toHaveLength(117);
    expect(Object.keys(DADES).sort()).toEqual(ids);
    for (const especie of ESPECIES_HERBARI_LA_TORRE_117) {
      const { estudi } = DADES[especie.id];
      expect(estudi.id, especie.id).toBe(especie.id);
      expect(Number(estudi.numero), especie.id).toBe(Number(especie.id.slice(8, 11)));
      expect(estudi.segell_auditoria_ia.revisat_per, especie.id).toContain('Claude');
    }
  });

  test('fotos: només miniatures /thumb/ dels dos CDN oficials de Commons (mai l’original), amb autoria, llicència i pàgina d’origen; màxim 3', () => {
    let total = 0;
    for (const [id, { fotos }] of Object.entries(DADES)) {
      expect(Array.isArray(fotos), id).toBe(true);
      expect(fotos.length, id).toBeLessThanOrEqual(3);
      for (const foto of fotos) {
        total += 1;
        const url = new URL(foto.url_thumb_640);
        expect(esMiniaturaCommonsEstricta(foto.url_thumb_640), id).toBe(true);
        expect(['upload.wikimedia.org', 'thumb.wikimedia.org'], id).toContain(url.hostname);
        expect(url.protocol, id).toBe('https:');
        expect(url.username, id).toBe('');
        expect(url.password, id).toBe('');
        expect(url.port, id).toBe('');
        expect(url.hash, id).toBe('');
        expect(url.pathname, id).toMatch(/^\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/\d+px-[^/]+$/);
        expect(url.search, id).toBe('');
        expect(foto.url_original, id).toBeUndefined();
        expect(foto.aprovada, id).toBe(true);
        expect(foto.llicencia, id).toBeTruthy();
        expect(foto.url_origen, id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(String(foto.mime), id).not.toMatch(/svg/i);
      }
    }
    expect(total).toBeGreaterThanOrEqual(250);
  });

  test('el contracte dels CDN rebutja hosts falsos, evasions, originals i tracking', () => {
    const ruta = '/wikipedia/commons/thumb/2/2b/Almond_in_blossom.jpg/960px-Almond_in_blossom.jpg';
    for (const host of ['upload.wikimedia.org', 'thumb.wikimedia.org']) {
      expect(esMiniaturaCommonsEstricta(`https://${host}${ruta}`), host).toBe(true);
    }
    const rebutjades = [
      `https://thumb.wikimedia.org.evil.example${ruta}`,
      `https://evil.example/thumb.wikimedia.org${ruta}`,
      `https://upload.wikimedia.org@evil.example${ruta}`,
      `https://intrus@thumb.wikimedia.org${ruta}`,
      `https://intrus:secret@upload.wikimedia.org${ruta}`,
      `https://thumb.wikimedia.org:444${ruta}`,
      `https://thumb.wikimedia.org:443${ruta}`,
      `http://thumb.wikimedia.org${ruta}`,
      `//thumb.wikimedia.org${ruta}`,
      `https://thumb.wikimedia.org${ruta}?utm_source=commons.wikimedia.org`,
      `https://thumb.wikimedia.org${ruta}#fragment`,
      `https://thumb.wikimedia.org${ruta}?`,
      `https://thumb.wikimedia.org${ruta}#`,
      'https://upload.wikimedia.org/wikipedia/commons/2/2b/Almond_in_blossom.jpg',
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Almond_in_blossom.jpg',
      'not-a-url', null,
    ];
    for (const url of rebutjades) expect(esMiniaturaCommonsEstricta(url), String(url)).toBe(false);
  });

  test('les tòxiques crítiques porten un nivell coherent i una alerta destacada', () => {
    const critiques = {
      'herbari-021-baladre': ['mortal'],
      'herbari-111-teix': ['mortal'],
      'herbari-117-vincapervinca': ['mortal', 'alta'],
      'herbari-106-ruda': ['alta', 'mortal'],
      'herbari-055-grevol': ['alta', 'moderada_per_organ'],
      'herbari-058-hedrera': ['alta', 'moderada_per_organ'],
      'herbari-001-acacia-robinia': ['alta', 'moderada_per_organ'],
      'herbari-032-castanyer-bord': ['alta', 'moderada_per_organ'],
      'herbari-009-aranyoner': ['alta', 'moderada_per_organ'],
    };
    for (const [id, nivells] of Object.entries(critiques)) {
      const seg = DADES[id].estudi.seguretat_i_toxicitat;
      expect(nivells, id).toContain(seg.nivell);
      expect(String(seg.alerta_destacada_val || '').length, id).toBeGreaterThan(20);
    }
  });

  test('cap barbarisme ni al·lucinació del Pla de Sanejament (§5) als textos', () => {
    const prohibits = /\b(?:caducifòries|piñones|pratejat|escaginoses|umbels)\b|construcció de tòpics|taronjar parets|agulles blanques/iu;
    for (const [id, { estudi }] of Object.entries(DADES)) {
      expect(JSON.stringify({ ...estudi, cartell_original: undefined }), id).not.toMatch(prohibits);
    }
  });
});

describe('CL27-3 · càrrega diferida i fitxa real', () => {
  test('carregaEstudiUniversitariHerbari torna les dades d’un id vàlid, la mateixa promesa després, i null per a un id desconegut o mal format', async () => {
    const a = carregaEstudiUniversitariHerbari('herbari-021-baladre');
    expect(carregaEstudiUniversitariHerbari('herbari-021-baladre')).toBe(a);
    const dades = await a;
    expect(dades.estudi.taxonomia_verificada.nom_cientific_acceptat).toBe('Nerium oleander');
    expect(await carregaEstudiUniversitariHerbari('herbari-999-inexistent')).toBeNull();
    expect(await carregaEstudiUniversitariHerbari('../../../package')).toBeNull();
    expect(await carregaEstudiUniversitariHerbari(null)).toBeNull();
  });

  function FitxaCablejada({ id }) {
    const especie = ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.id === id);
    const dades = useEstudiUniversitariHerbari(id);
    return <FitxaHerbari especie={especie} textos={TEXTOS_HERBARI.ca} llengua="ca" estudi={dades?.estudi || null} fotos={dades?.fotos || null} />;
  }

  test('la fitxa del baladre pinta l’estudi, l’alerta mortal i la galeria de miniatures de Commons', async () => {
    const { container } = render(<FitxaCablejada id="herbari-021-baladre" />);
    await waitFor(() => expect(container.querySelector('.sdp-botanica-academic')).not.toBeNull());
    expect(container.textContent).toMatch(/POTENCIALMENT MORTAL/);
    const imatges = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src') || '');
    const deCommons = imatges.filter((src) => src.startsWith('https://upload.wikimedia.org/'));
    expect(deCommons.length).toBeGreaterThan(0);
    for (const src of deCommons) expect(src).toContain('/thumb/');
    expect(screen.getAllByText(/Nerium oleander/).length).toBeGreaterThan(0);
  });
});
