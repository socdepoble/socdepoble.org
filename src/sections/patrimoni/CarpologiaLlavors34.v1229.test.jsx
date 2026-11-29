import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fixaBaseRecursos } from '../../config/assetResolver.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from '../../data/patrimoni/bancLlavors.js';
import CroniquesFites261104 from '../text/CroniquesFites261104.jsx';
import { Fitxa, resolSeguretatIAlergensLlavor } from './BancLlavorsSection.jsx';
import BlocCarpologicLlavor from './BlocCarpologicLlavor.jsx';
import { CODIS_LLENGUA_BOTANICA, textosFitxaBotanica } from './i18nFitxaBotanica.js';
import { textosBibliotecaAgricola } from './i18nBibliotecaAgricola.js';
import { triaPortadaBotanicaColor } from './portadaBotanicaColor.js';
import {
  _reiniciaCauCarpologiaLlavors34,
  carregaCarpologiaLlavors34,
  documentCarpologia34Valid,
} from './useCarpologiaLlavors34.js';

vi.mock('./useLaminesBotaniquesNode0.js', () => ({ useLaminesBotaniquesNode0: () => null }));

const carpologiaDoc = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public/data/llavorsUniversitari/carpologia34.json'), 'utf8')
);

const tr = (_k, fb) => fb;

beforeEach(() => {
  _reiniciaCauCarpologiaLlavors34();
  fixaBaseRecursos('/paquet-carpologia');
  vi.stubGlobal(
    'fetch',
    vi.fn((url) =>
      String(url).endsWith('/carpologia34.json')
        ? Promise.resolve({ ok: true, json: async () => carpologiaDoc })
        : Promise.resolve({ ok: false })
    )
  );
});

afterEach(() => {
  cleanup();
  fixaBaseRecursos('/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Bloc G-N3 · IDEA-418 Fase 2 (34 espècies carpològiques) + IDEA-456 + 320 px', () => {
  test('carpologia34.json cobreix les 34 espècies i les 128 varietats reals sense rutes locals ni icones d’alarma', () => {
    expect(documentCarpologia34Valid(carpologiaDoc)).toBe(true);
    const totesVarietats = FONTS_BANC_LLAVORS.flatMap((f) => entradesDelCataleg(f.id));
    expect(totesVarietats).toHaveLength(128);
    expect(Object.keys(carpologiaDoc.entrades).sort()).toEqual(totesVarietats.map((v) => v.id).sort());

    const raw = JSON.stringify(carpologiaDoc);
    expect(raw).not.toMatch(/\/Users\/|\/home\/|\/root\/|(?:⚠|☠|🚨)/u);

    const pendents = Object.values(carpologiaDoc.especies)
      .filter((e) => e.fotos_llavor.length === 0)
      .map((e) => e.codi)
      .sort();
    expect(pendents).toEqual(['L006', 'L007', 'L019', 'L025', 'L031']);
    const ambFoto = Object.values(carpologiaDoc.especies).filter((e) => e.fotos_llavor.length > 0);
    expect(ambFoto).toHaveLength(29);
    for (const esp of ambFoto) {
      for (const foto of esp.fotos_llavor) {
        if (/^public\s+domain$/i.test(foto.llicencia)) {
          expect(foto.llicencia_url).toBe('https://creativecommons.org/publicdomain/mark/1.0/');
        }
      }
    }
  });

  test('carregaCarpologiaLlavors34 resol per base d’amfitrió i rebutja identificadors malformats', async () => {
    expect(await carregaCarpologiaLlavors34('../L001')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();

    const esp = await carregaCarpologiaLlavors34('cv-17-tomaca-valenciana-masclet');
    expect(esp).not.toBeNull();
    expect(esp.nom_cientific).toContain('Solanum lycopersicum');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/paquet-carpologia/data/llavorsUniversitari/carpologia34.json');
    expect(fetch.mock.calls[0][1].credentials).toBe('omit');
  });

  test.each(CODIS_LLENGUA_BOTANICA)(
    'BlocCarpologicLlavor i Fitxa en %s pinten biometria, foto verificada o estat pendent honest sense ⚠️ ni .sdp-alerta',
    (llengua) => {
      const tx = textosFitxaBotanica(llengua);
      const txBib = textosBibliotecaAgricola(llengua);

      // Espècie amb foto verificada (L001) i espècie amb foto pendent honesta (L006)
      const { container: cFoto, unmount: u1 } = render(
        <BlocCarpologicLlavor carpologia={carpologiaDoc.especies.L001} nom="Alfàbega" llengua={llengua} txBib={txBib} />
      );
      expect(cFoto.querySelector('.sdp-taula-prosa table')).toBeTruthy();
      expect(cFoto.querySelector('.sdp-carpologia-llavor__cotes')).toBeTruthy();
      expect(cFoto.querySelector('.sdp-carpologia-llavor__us-card')).toBeTruthy();
      expect(cFoto.textContent).toContain(tx.carpologiaCotaMida);
      expect(cFoto.textContent).toContain(tx.carpologiaCotaPes);
      expect(cFoto.textContent).toContain(tx.carpologiaUsGuiaPlanera);
      if (llengua === 'ca') {
        expect(tx.carpologiaUsRiscOrgan).toContain('Fes servir');
        expect(JSON.stringify(tx)).not.toMatch(/\busa\b/i);
      }
      expect(cFoto.querySelector('img.sdp-carpologia-llavor__img')).toBeTruthy();
      expect(cFoto.textContent).toContain(tx.dominiPublic);
      expect(cFoto.querySelector('.sdp-alerta')).toBeNull();
      expect(cFoto.textContent).not.toMatch(/(?:⚠|☠|🚨)/u);
      u1();

      const { container: cPendent, unmount: u2 } = render(
        <BlocCarpologicLlavor carpologia={carpologiaDoc.especies.L006} nom="Carabassa" llengua={llengua} txBib={txBib} />
      );
      expect(cPendent.textContent).toContain(tx.carpologiaFotoPendent);
      expect(cPendent.querySelector('img.sdp-carpologia-llavor__img')).toBeNull();
      expect(cPendent.textContent).not.toMatch(/(?:⚠|☠|🚨)/u);
      u2();
    }
  );

  test('IDEA-456: resolSeguretatIAlergensLlavor usa tons serens (mai error ni avis) i Fitxa integra carpologia + portada en color', () => {
    const txBib = textosBibliotecaAgricola('ca');
    const font = FONTS_BANC_LLAVORS[0];
    const totes = entradesDelCataleg(font.id);
    const segTox = resolSeguretatIAlergensLlavor(totes[0], { aptitud: 'toxica' }, txBib);
    const segDoc = resolSeguretatIAlergensLlavor(totes[0], null, txBib);
    expect(segTox.insigniaTo).toBe('neutre');
    expect(segDoc.insigniaTo).toBe('neutre');

    const espL001 = carpologiaDoc.especies.L001;
    const urlVivaThumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Planta_viva.jpg/640px-Planta_viva.jpg';
    const heroAmbViva = triaPortadaBotanicaColor({
      fotos: [
        { verificacio_visio: { vista: 'flor_fulla' }, file_title: 'Planta_viva.jpg', url_thumb_640: urlVivaThumb },
        ...espL001.fotos_llavor.map((f) => ({
          vista: 'llavor_seca',
          file_title: f.titol_fitxer,
          src: f.url_imatge,
        })),
      ],
    });
    expect(heroAmbViva).toBe(urlVivaThumb);

    const heroReservaLlavor = triaPortadaBotanicaColor({
      fotos: [
        { vista: 'lamina', file_title: 'Botanical_plate.jpg', url_thumb_640: '/lamina-bw.jpg' },
        ...espL001.fotos_llavor.map((f) => ({
          vista: 'llavor_seca',
          file_title: f.titol_fitxer,
          src: f.url_imatge,
        })),
      ],
    });
    expect(heroReservaLlavor).toBe(espL001.fotos_llavor[0].url_imatge);

    const { container } = render(
      <Fitxa
        entrada={totes[0]}
        totes={totes}
        font={font}
        tr={tr}
        onTriaEntrada={() => {}}
        onTanca={() => {}}
        autoFocus={false}
        llengua="ca"
        carpologia={espL001}
      />
    );
    expect(container.querySelector('.sdp-carpologia-llavor')).not.toBeNull();
    expect(container.querySelector('.sdp-insignia--error')).toBeNull();
    expect(container.querySelector('.sdp-insignia--avis')).toBeNull();
  });

  test('CroniquesFites261104 embolcalla acct:socdepoble@socdepoble.org en <code> net (sense backticks literals) per al trencament a 320 px', () => {
    const { container } = render(<CroniquesFites261104 idiomaForcat="ca" />);
    const codes = [...container.querySelectorAll('code')].map((el) => el.textContent);
    expect(codes).toContain('acct:socdepoble@socdepoble.org');
    expect(screen.getByTestId('croniques-fites-261104').textContent).not.toContain('`acct:socdepoble@socdepoble.org`');
  });
});
