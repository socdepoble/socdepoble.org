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
  esFontWikimediaCommons,
  formataCreditImatge,
  netejaAutoriaExterna,
  netejaCreditVisibleCommons,
  resolDretsElementAmbImatge,
  urlMiniaturaBotanicaSegura,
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

    // mac_mini_m4_1787721966622.jpg conté manifest C2PA de Google Generative AI (SynthID) -> COPYRIGHT_SDP (IA)
    expect(propsDePaginaDeText(PAGE_COPY['node-zero'], 'node-zero').copyright).toBe(COPYRIGHT_SDP);
    expect(propsDePaginaDeText(PAGE_COPY.notes_shared, 'notes_shared').copyright).toBe(COPYRIGHT_SDP_EDITORIAL);
    expect(propsDePaginaDeText(PAGE_COPY.herbari, 'herbari').copyright).toBe(COPYRIGHT_SDP);

    expect(
      resolDretsElementAmbImatge({
        id: 'mac-mini-m4',
        author_name: 'Javi Llinares',
        image_url: '/assets/uploads/brain/mac_mini_m4_1787721966622.jpg',
      })
    ).toBe(COPYRIGHT_SDP);

    // Recreació del Node 0 derivada d'una font CC BY-SA conserva autor i llicència
    const node0Derivat = resolPortadaBotanicaColor({
      lamina: {
        variants: [{
          src: '/assets/patrimoni/lamines-node0/derivada.webp',
          autor: 'Joanbanjo',
          llicencia: 'CC BY-SA 4.0',
          tipusImatge: 'recreacio-auditada',
        }],
      },
    });
    expect(node0Derivat.copyright).toBe('Recreació Node 0 a partir de: Joanbanjo · CC BY-SA 4.0');
  });

  it('neteja el boilerplate anglés, entitats HTML i placeholders de Wikimedia Commons sense inventar noms', () => {
    expect(
      netejaAutoriaExterna('No machine-readable author provided. SalvadorMartinez assumed (based on copyright claims).')
    ).toBe('SalvadorMartinez');
    expect(
      netejaAutoriaExterna('No machine-readable author provided. Victor M. Vicente Selvas assumed (based on copyright claims).')
    ).toBe('Victor M. Vicente Selvas');
    expect(netejaAutoriaExterna('Forest &amp; Kim Starr')).toBe('Forest & Kim Starr');
    expect(netejaAutoriaExterna('no rights reserved')).toBe('');
    expect(
      formataCreditImatge({
        autor: 'no rights reserved',
        llicencia: 'CC0',
        urlOrigen: 'https://commons.wikimedia.org/wiki/File:Myrtus.jpg',
      })
    ).toBe('Foto: CC0 1.0 · Wikimedia Commons');
    expect(
      netejaCreditVisibleCommons(
        'Text: Viquipèdia CC BY-SA 4.0 · Foto: No machine-readable author provided. Joseaperez assumed (based on copyright claims). (Public domain)'
      )
    ).toBe('Text: Viquipèdia CC BY-SA 4.0 · Foto: Joseaperez (atribuït a Commons) (Domini públic)');
    expect(formataCreditImatge({ autor: 'Joan M. Borràs (ebrenc)', llicencia: 'CC BY-SA 2.5', urlOrigen: 'https://commons.wikimedia.org/wiki/File:Map.svg' }))
      .toBe('Foto: Joan M. Borràs (ebrenc) · CC BY-SA 2.5 · Wikimedia Commons');
  });

  it('GaleriaBotanicaPedraSeca i creditDeCommons (Benimassot/Tibi) netegen boilerplate Commons al peu i a Multimèdia', async () => {
    const { normalitzaFotosBotaniques } = await import('./GaleriaBotanicaPedraSeca.jsx');
    const { textosFitxaBotanica } = await import('./i18nFitxaBotanica.js');
    const { MEDIA_ITEMS } = await import('../multimedia/mediaContent.js');
    const nesto = JSON.parse(fs.readFileSync(path.join(DIR_HERBARI_JSON, 'herbari-081-nesto-nyestro.json'), 'utf8'));
    const vareta = JSON.parse(fs.readFileSync(path.join(DIR_HERBARI_JSON, 'herbari-116-vareta-de-sant-josep.json'), 'utf8'));

    for (const fitxa of [nesto, vareta]) {
      const imatges = normalitzaFotosBotaniques({
        fotos: fitxa.fotos,
        nom: fitxa.estudi.nom_valencia,
        binomi: fitxa.estudi.taxonomia_verificada.nom_cientific_acceptat,
        tx: textosFitxaBotanica('ca'),
      });
      expect(imatges.length).toBeGreaterThan(0);
      for (const img of imatges) {
        expect(img.autoria).not.toMatch(/No machine-readable author provided/i);
        expect(img.llicencia).not.toBe('Public domain');
      }
    }

    const benimassotMedia = MEDIA_ITEMS.find((m) => m.id === 'town-benimassot');
    expect(
      formataCreditImatge({
        autor: benimassotMedia?.autor,
        llicencia: benimassotMedia?.copyright,
        urlOrigen: benimassotMedia?.creditCommons?.fontUrl,
      })
    ).toBe('Foto: SalvadorMartinez · Domini públic · Wikimedia Commons');
    for (const m of MEDIA_ITEMS) {
      const creditVisible = formataCreditImatge({
        autor: m.autor || m.source || '',
        llicencia: m.copyright || '',
        urlOrigen: m.creditCommons?.fontUrl || m.src || '',
        src: m.src || '',
      });
      expect(creditVisible, m.id).not.toMatch(/No machine-readable author provided/i);
      expect(creditVisible, m.id).not.toContain('Public domain');
    }
  });

  it('opera en fail-closed contra fals Nano Banana en fotos reals, pujades de veïns, Mac mini .webp/WP i valida URLs D3 i temps O(N)', () => {
    // 1. Mac mini .webp (imatge C2PA d'IA) amb domini amfitrió WP o fragment #sdp-crop= conserva COPYRIGHT_SDP
    expect(
      resolDretsElementAmbImatge({
        id: 'mac-mini-m4',
        author_name: 'Javi Llinares',
        images: ['https://gentdelatorre.net/wp-content/plugins/sdp/assets/uploads/brain/mac_mini_m4_1787721966622.webp#sdp-crop=1'],
      })
    ).toBe(COPYRIGHT_SDP);
    expect(
      propsDePaginaDeText({ title: 'Node 0', image: '/assets/uploads/brain/mac_mini_m4_1787721966622.webp' }, 'node-zero').copyright
    ).toBe(COPYRIGHT_SDP);

    // 2. Fotos reals de veïns, bucket públic, events i fotos del paquet mai cauen en Nano Banana
    for (const srcFoto of [
      'sdp-media://mitjans_privats/u1/hort.jpg',
      'https://abc.supabase.co/storage/v1/object/public/mitjans/fira.webp',
      '/assets/events/cursos_pedra_en_sec_2026_poster.webp',
      '/assets/fotos/javi-llinares-perfil-1200px.jpg',
      '/assets/uploads/poble/benimassot/img-benimassot-main.jpg',
      '/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/08-javi-llinares-perfil-1024px.jpg',
    ]) {
      const cr = resolDretsElementAmbImatge({ id: 'x', image_url: srcFoto });
      expect(cr, srcFoto).toBe(COPYRIGHT_SDP_EDITORIAL);
      expect(cr, srcFoto).not.toContain('Nano Banana');
    }

    // 3. Anti-spoofing d'URL Wikimedia Commons i D3 miniatures segures
    expect(esFontWikimediaCommons('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/640px-X.jpg')).toBe(true);
    expect(esFontWikimediaCommons('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/640px-X.jpg')).toBe(true);
    expect(esFontWikimediaCommons('http://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/640px-X.jpg')).toBe(false);
    expect(esFontWikimediaCommons('https://upload.wikimedia.org.evil.tld/x.jpg')).toBe(false);
    expect(esFontWikimediaCommons('https://evil.tld/?u=commons.wikimedia.org')).toBe(false);

    expect(urlMiniaturaBotanicaSegura('ametler_nu.jpg')).toBe('');
    expect(urlMiniaturaBotanicaSegura('http://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/640px-X.jpg')).toBe('');
    expect(urlMiniaturaBotanicaSegura('https://upload.wikimedia.org/wikipedia/commons/a/ab/Original_pesat.jpg')).toBe('');
    expect(urlMiniaturaBotanicaSegura('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/640px-X.jpg')).toContain('thumb.wikimedia.org');

    // 4. Temps O(N) fita superior anti-ReDoS amb cadenes patològiques repetides
    const patologica = 'No machine-readable author provided. '.repeat(300) + '<'.repeat(1000);
    const t0 = performance.now();
    const res1 = netejaCreditVisibleCommons(patologica);
    const res2 = netejaAutoriaExterna(patologica);
    const dt = performance.now() - t0;
    expect(dt).toBeLessThan(50);
    expect(res1.length).toBeLessThanOrEqual(2048);
    expect(res2.length).toBeLessThanOrEqual(220);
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
