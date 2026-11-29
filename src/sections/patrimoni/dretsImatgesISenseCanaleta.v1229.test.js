import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COPYRIGHT_NODE_ZERO,
  COPYRIGHT_SDP,
  COPYRIGHT_SDP_EDITORIAL,
} from '../text/pageContent.dretsPatrimoni.js';
import { resolPortadaBotanicaColor } from './portadaBotanicaColor.js';
import {
  formataCreditImatge,
  netejaAutoriaExterna,
  netejaCreditVisibleCommons,
  resolDretsElementAmbImatge,
} from '../../utils/atribucioImatgeSistema.js';
import { PAGE_COPY } from '../text/pageContent.js';
import { propsDePaginaDeText } from '../text/paginaDeText.js';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';

const ROOT = process.cwd();
const DIR_HERBARI_JSON = path.join(ROOT, 'src/data/patrimoni/herbariUniversitari');
const DIR_LLAVORS_JSON = path.join(ROOT, 'public/data/llavorsUniversitari');

describe('IDEA-457 · Atribució 1:1 d’autor, llicència, Nano Banana i Node 0', () => {
  it('totes les 114 fitxes de l’Herbari amb foto mostren l’autor real i la llicència (mai Nano Banana)', () => {
    let verificades = 0;
    for (const esp of ESPECIES_HERBARI_LA_TORRE_117) {
      const jsonPath = path.join(DIR_HERBARI_JSON, `${esp.id}.json`);
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const portada = resolPortadaBotanicaColor({
        fotos: data.fotos,
        dretsText: 'CC BY-NC-SA 4.0 Sóc de Poble · Herbari de La Torre',
      });
      expect(portada.copyright, esp.id).not.toContain('Nano Banana');
      expect(portada.copyright, esp.id).not.toContain('Fet per la IAIA');
      if (Array.isArray(data.fotos) && data.fotos.length > 0) {
        verificades++;
        expect(portada.src, esp.id).toBeTruthy();
        expect(portada.copyright, esp.id).toMatch(/^Foto:\s+.+/u);
      }
    }
    expect(verificades).toBe(114);
  });

  it('herbari-009-aranyoner acredita explícitament Martin Olsson · CC BY-SA 3.0 · Wikimedia Commons', () => {
    const aranyoner = JSON.parse(
      fs.readFileSync(path.join(DIR_HERBARI_JSON, 'herbari-009-aranyoner.json'), 'utf8')
    );
    const portada = resolPortadaBotanicaColor({
      fotos: aranyoner.fotos,
      dretsText: 'CC BY-NC-SA 4.0 Sóc de Poble · Herbari de La Torre',
    });
    expect(portada.copyright).toBe('Foto: Martin Olsson · CC BY-SA 3.0 · Wikimedia Commons');
  });

  it('totes les fitxes de Llavors i Carpologia 34 amb foto acrediten el fotògraf i la llicència de la foto', () => {
    const carp = JSON.parse(fs.readFileSync(path.join(DIR_LLAVORS_JSON, 'carpologia34.json'), 'utf8'));
    const especiesCarp = Object.values(carp.especies || carp);
    let ambFoto = 0;
    for (const c of especiesCarp) {
      const carpFotos = (c.fotos_llavor || []).map((f) => ({
        vista: 'llavor_seca',
        file_title: f.titol_fitxer,
        src: f.url_imatge,
        autoria: f.autoria,
        llicencia: f.llicencia,
        url_origen: f.url_pagina_commons,
      }));
      if (!carpFotos.length) continue;
      ambFoto++;
      const portada = resolPortadaBotanicaColor({
        fotos: carpFotos,
        dretsText: 'CC BY-NC-SA 4.0 Catàleg agrari',
        inclouDretsText: true,
      });
      expect(portada.copyright).toMatch(/^Foto:\s+.+\(.+\)\s+·\s+Text:/u);
      expect(portada.copyright).not.toContain('Nano Banana');
    }
    expect(ambFoto).toBeGreaterThan(20);
  });

  it('diferencia nítidament imatges del Node 0, imatges del Nano Banana i fotos reals', () => {
    const node0 = resolPortadaBotanicaColor({
      lamina: {
        variants: [{ src: '/assets/patrimoni/lamines-node0/mostra.webp', tipusImatge: 'recreacio-auditada' }],
      },
    });
    expect(node0.copyright).toBe(COPYRIGHT_NODE_ZERO);
    expect(node0.copyright).toContain('Node 0');
    expect(node0.copyright).not.toContain('Nano Banana');

    const nano = resolPortadaBotanicaColor({
      fallbackUrl: '/assets/uploads/patrimoni/herbari-la-torre-ibanez.webp',
    });
    expect(nano.copyright).toBe(COPYRIGHT_SDP);

    expect(propsDePaginaDeText(PAGE_COPY['node-zero'], 'node-zero').copyright).toBe(
      `Foto: Javi Llinares · ${COPYRIGHT_SDP_EDITORIAL} · Node 0`
    );
    expect(propsDePaginaDeText(PAGE_COPY.notes_shared, 'notes_shared').copyright).toBe(COPYRIGHT_SDP_EDITORIAL);
    expect(propsDePaginaDeText(PAGE_COPY.herbari, 'herbari').copyright).toBe(COPYRIGHT_SDP);

    expect(
      resolDretsElementAmbImatge({
        id: 'mac-mini-m4',
        author_name: 'Javi Llinares',
        image_url: '/assets/uploads/brain/mac_mini_m4_1787721966622.jpg',
      })
    ).toBe('Foto: Javi Llinares · CC BY-NC-SA 4.0 Sóc de Poble');
  });

  it('neteja el boilerplate anglés de Wikimedia Commons sense inventar noms', () => {
    expect(
      netejaAutoriaExterna('No machine-readable author provided. SalvadorMartinez assumed (based on copyright claims).')
    ).toBe('SalvadorMartinez');
    expect(
      netejaCreditVisibleCommons(
        'Text: Viquipèdia CC BY-SA 4.0 · Foto: No machine-readable author provided. Joseaperez assumed (based on copyright claims). (Public domain)'
      )
    ).toBe('Text: Viquipèdia CC BY-SA 4.0 · Foto: Joseaperez (atribuït a Commons) (Domini públic)');
    expect(formataCreditImatge({ autor: 'Joan M. Borràs (ebrenc)', llicencia: 'CC BY-SA 3.0', urlOrigen: 'https://commons.wikimedia.org/wiki/File:Map.svg' }))
      .toBe('Foto: Joan M. Borràs (ebrenc) · CC BY-SA 3.0 · Wikimedia Commons');
  });
});

describe('IDEA-458 · Extirpació total de «La Canaleta» dels 117 estudis de l’Herbari', () => {
  it('cap dels 117 fitxers JSON d’herbariUniversitari conté la cadena «Canaleta»', () => {
    const files = fs.readdirSync(DIR_HERBARI_JSON).filter((f) => f.endsWith('.json'));
    expect(files).toHaveLength(117);
    for (const f of files) {
      const txt = fs.readFileSync(path.join(DIR_HERBARI_JSON, f), 'utf8');
      expect(/canaleta/iu.test(txt), f).toBe(false);
    }
  });

  it('herbari-028-cantueso anomena «el cantueso» i mai «el material de La Canaleta»', () => {
    const cantueso = JSON.parse(
      fs.readFileSync(path.join(DIR_HERBARI_JSON, 'herbari-028-cantueso.json'), 'utf8')
    );
    expect(cantueso.estudi.contradiccions_i_dubtes_oberts).toContain(
      'La fitxa no acredita que el cantueso siga un ingredient segur per a licors o infusions; cal determinar tàxon, part i preparació.'
    );
  });
});
