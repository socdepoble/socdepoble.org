import { afterEach, describe, expect, it, vi } from 'vitest';
import { estatPort } from '../data/backendPortEstat.js';
import { COPYRIGHT_SDP, COPYRIGHT_SDP_EDITORIAL } from '../sections/text/pageContent.dretsPatrimoni.js';
import { esImatgeNoIaia, formataCreditImatge, resolDretsElementAmbImatge } from './atribucioImatgeSistema.js';

const implementacioAnterior = estatPort.currentImpl;
afterEach(() => { estatPort.currentImpl = implementacioAnterior; vi.restoreAllMocks(); });

const directoriDelProveidor = '/media-del-meu-node/persona/foto.jpg';

describe('IDEA-457 · E5: atribució neutral al proveïdor de mitjans', () => {
  it.each([
    '/storage/v1/object/public/mitjans/persona/foto.jpg',
    'https://node.invalid/storage/v1/object/public/mitjans/persona/foto.jpg?versio=2#retall',
  ])('conserva el crèdit editorial de la fotografia existent: %s', src => {
    expect(esImatgeNoIaia(src)).toBe(true);
    expect(resolDretsElementAmbImatge({ image_url: src })).toBe(COPYRIGHT_SDP_EDITORIAL);
  });

  it('consulta la capacitat síncrona del backend actual per al seu camí propi', () => {
    const classificaCamiMitja = vi.fn(cami => cami === directoriDelProveidor ? { ref: 'sdp-media://mitjans/persona/foto.jpg' } : null);
    estatPort.currentImpl = { classificaCamiMitja };
    expect(esImatgeNoIaia(directoriDelProveidor)).toBe(true);
    expect(classificaCamiMitja).toHaveBeenCalledWith(directoriDelProveidor);
    expect(resolDretsElementAmbImatge({ image_url: directoriDelProveidor })).toBe(COPYRIGHT_SDP_EDITORIAL);
  });

  it('consulta el pathname d’una URL de l’amfitrió sense incrustar protocols de cap proveïdor', () => {
    const classificaCamiMitja = vi.fn(cami => cami === '/assets/persones/veina.jpg' ? { ref: 'sdp-media://mitjans/persona/veina.jpg' } : null);
    estatPort.currentImpl = { classificaCamiMitja };
    expect(esImatgeNoIaia('https://amfitrio.invalid/assets/persones/veina.jpg?retall=1')).toBe(true);
    expect(classificaCamiMitja).toHaveBeenCalledWith('/assets/persones/veina.jpg');
  });

  it('respecta una negativa explícita del backend, sense tornar al protocol heretat', () => {
    estatPort.currentImpl = { classificaCamiMitja: () => null };
    expect(esImatgeNoIaia('/storage/v1/object/public/mitjans/assets/foto.jpg')).toBe(false);
    expect(esImatgeNoIaia('https://node.invalid/storage/v1/object/public/mitjans/assets/foto.jpg')).toBe(false);
  });

  it('un mitjà privat reconegut continua sense atribuir-se a la IAIA', () => {
    estatPort.currentImpl = { classificaCamiMitja: () => ({ ref: null }) };
    expect(resolDretsElementAmbImatge({ image_url: directoriDelProveidor })).toBe(COPYRIGHT_SDP_EDITORIAL);
  });

  it('no interpreta noms semblants com a mitjans del backend', () => {
    estatPort.currentImpl = { classificaCamiMitja: () => null };
    expect(esImatgeNoIaia('/assets/patrimoni/portada-nano.webp')).toBe(false);
    expect(resolDretsElementAmbImatge({ image_url: '/assets/patrimoni/portada-nano.webp' })).toBe(COPYRIGHT_SDP);
  });

  it('preserva l’autor i la llicència explícits 1:1 i no demana xarxa', () => {
    const xarxa = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('xarxa prohibida'); });
    estatPort.currentImpl = { classificaCamiMitja: () => ({ ref: null }) };
    const copyright = 'Foto: Joan M. Borràs (ebrenc) · CC BY-SA 2.5 · Wikimedia Commons';
    expect(resolDretsElementAmbImatge({ image_url: directoriDelProveidor, copyright })).toBe(copyright);
    expect(formataCreditImatge({ autor: 'Joan M. Borràs (ebrenc)', llicencia: 'CC BY-SA 2.5', urlOrigen: 'https://commons.wikimedia.org/wiki/File:Map.svg' })).toBe(copyright);
    expect(xarxa).not.toHaveBeenCalled();
  });
});
