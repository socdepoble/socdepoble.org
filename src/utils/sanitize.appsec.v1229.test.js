import { afterEach, describe, expect, it, vi } from 'vitest';
import DOMPurify from 'dompurify';
import {
  _reiniciaOrigensPropisPerAProves,
  esAvatarDeProveidorOAuth,
  esFontImatgePropia,
  esFontImatgeSegura,
  esFontVideoPropia,
  esVideoDeCapcaleraDesable,
  fontImatgePropia,
  fontVideoPropia,
  permetOrigenMitjans,
  sanitizeHtml,
} from './sanitize.js';

function creaAtacantToctou(primeraLectura, segonaLectura = 'javascript:alert(1)') {
  return {
    lectures: 0,
    toString() {
      this.lectures += 1;
      return this.lectures === 1 ? primeraLectura : segonaLectura;
    },
    valueOf() {
      this.lectures += 1;
      return this.lectures === 1 ? primeraLectura : segonaLectura;
    },
  };
}

afterEach(() => {
  _reiniciaOrigensPropisPerAProves();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('M5-A · AppSec sanitize.js (v1.2.29): anti-TOCTOU, origen opac "null", trim simètric, filtre d’orígens i reset de flags', () => {
  it('rebutja objectes amb toString() mutable (TOCTOU) i valors no-string sense invocar toString()', () => {
    const vectors = [
      () => creaAtacantToctou('https://lh3.googleusercontent.com/a/avatar.png'),
      () => creaAtacantToctou('/assets/ok.png'),
      () => creaAtacantToctou('sdp-media://mitjans/u/foto.webp'),
      () => creaAtacantToctou('https://socdepoble.org/media/spot.mp4'),
    ];

    for (const fabrica of vectors) {
      const a1 = fabrica();
      expect(esFontImatgeSegura(a1)).toBe(false);
      expect(a1.lectures).toBe(0);

      const a2 = fabrica();
      expect(esFontImatgePropia(a2)).toBe(false);
      expect(a2.lectures).toBe(0);

      const a3 = fabrica();
      expect(fontImatgePropia(a3)).toBeNull();
      expect(a3.lectures).toBe(0);

      const a4 = fabrica();
      expect(esAvatarDeProveidorOAuth(a4)).toBe(false);
      expect(a4.lectures).toBe(0);

      const a5 = fabrica();
      expect(esFontVideoPropia(a5)).toBe(false);
      expect(a5.lectures).toBe(0);

      const a6 = fabrica();
      expect(fontVideoPropia(a6)).toBeNull();
      expect(a6.lectures).toBe(0);

      const a7 = fabrica();
      expect(esVideoDeCapcaleraDesable(a7)).toBe(false);
      expect(a7.lectures).toBe(0);
    }

    const resolMalicios = () => creaAtacantToctou('https://socdepoble.org/media/spot.mp4');
    expect(esVideoDeCapcaleraDesable('/media/spot.mp4', resolMalicios)).toBe(false);

    for (const noText of [null, undefined, 0, 42, true, Symbol('sdp'), ['https://lh3.googleusercontent.com/a.png'], new URL('https://socdepoble.org/media/v.mp4')]) {
      expect(esFontImatgeSegura(noText)).toBe(false);
      expect(esFontImatgePropia(noText)).toBe(false);
      expect(fontImatgePropia(noText)).toBeNull();
      expect(esAvatarDeProveidorOAuth(noText)).toBe(false);
      expect(esFontVideoPropia(noText)).toBe(false);
      expect(fontVideoPropia(noText)).toBeNull();
      expect(esVideoDeCapcaleraDesable(noText)).toBe(false);
    }
  });

  it('normalitza .trim() en fontImatgePropia; un Storage HTTP local registrat val per a imatge, però el vídeo continua exigint HTTPS', () => {
    expect(fontImatgePropia('  /assets/ok.png  ')).toBe('/assets/ok.png');
    expect(fontVideoPropia('  /assets/ok.mp4  ')).toBe('/assets/ok.mp4');

    const storageHttps = 'https://trim-m5a.supabase.co';
    permetOrigenMitjans(`  ${storageHttps}/storage/v1  `);
    expect(fontImatgePropia(`  ${storageHttps}/storage/v1/object/public/mitjans/foto.webp  `))
      .toBe(`${storageHttps}/storage/v1/object/public/mitjans/foto.webp`);

    // Storage local HTTP registrat amb permetOrigenMitjans val per a imatge pròpia. El vídeo de
    // fora de l'origen propi continua exigint HTTPS (Ordre del Mestre 03-11-2026, vídeo sobirà;
    // revisió hostil de KIT_M5, P2): ni un origen HTTP registrat ni el Node 0 per HTTP.
    expect(esFontVideoPropia('http://127.0.0.1:54321/storage/v1/object/public/mitjans/spot.mp4')).toBe(false);
    permetOrigenMitjans('http://127.0.0.1:54321/storage/v1');
    expect(esFontImatgePropia('http://127.0.0.1:54321/storage/v1/object/public/mitjans/foto.webp')).toBe(true);
    expect(esFontVideoPropia('http://127.0.0.1:54321/storage/v1/object/public/mitjans/spot.mp4')).toBe(false);
    expect(fontVideoPropia('  http://127.0.0.1:54321/storage/v1/object/public/mitjans/spot.mp4  ')).toBeNull();
    expect(esFontVideoPropia('http://socdepoble.org/media/spot.mp4')).toBe(false);
  });

  it('amb window.location.origin === "null" (iframe sandbox / data:) admet origensPropis i vídeo Node 0 i rebutja relatives i altres orígens sense TypeError', () => {
    const locOriginal = window.location;
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...locOriginal,
      origin: 'null',
    });

    permetOrigenMitjans('https://mitjans-opac.supabase.co/storage/v1');

    // Imatges d'origensPropis i OAuth (en mode general) i vídeo HTTPS del Node 0 continuen funcionant
    expect(esFontImatgePropia('https://mitjans-opac.supabase.co/storage/v1/object/public/mitjans/foto.webp')).toBe(true);
    expect(esFontImatgeSegura('https://mitjans-opac.supabase.co/storage/v1/object/public/mitjans/foto.webp')).toBe(true);
    expect(esFontImatgeSegura('https://lh3.googleusercontent.com/a/avatar.png')).toBe(true);
    expect(esFontVideoPropia('https://socdepoble.org/media/spot.mp4')).toBe(true);
    expect(esFontVideoPropia('https://mitjans-opac.supabase.co/storage/v1/object/public/mitjans/clip.mp4')).toBe(true);

    // URL relativa sense esquema (que es resoldria contra la reserva http://localhost) i altres orígens es rebutgen
    expect(esFontImatgeSegura('relativa/foto.png')).toBe(false);
    expect(esFontImatgePropia('relativa/foto.png')).toBe(false);
    expect(esFontVideoPropia('relativa/spot.mp4')).toBe(false);
    expect(esFontImatgeSegura('http://localhost/foto.png')).toBe(false);
    expect(esFontImatgeSegura('https://altre-origen.example/foto.png')).toBe(false);
    expect(esFontVideoPropia('https://altre-origen.example/spot.mp4')).toBe(false);

    const sanejat = sanitizeHtml(
      '<p><img src="https://mitjans-opac.supabase.co/storage/v1/a.webp" alt="bona">'
      + '<img src="relativa/b.webp" alt="relativa">'
      + '<img src="https://altre-origen.example/c.webp" alt="externa"></p>',
      { imatgesPropies: true }
    );
    const doc = new DOMParser().parseFromString(sanejat, 'text/html');
    const imatges = doc.querySelectorAll('img');
    expect(imatges[0]?.getAttribute('src')).toBe('https://mitjans-opac.supabase.co/storage/v1/a.webp');
    expect(imatges[1]?.hasAttribute('src')).toBe(false);
    expect(imatges[1]?.getAttribute('data-sdp-bloquejada')).toBe('1');
    expect(imatges[2]?.hasAttribute('src')).toBe(false);
    expect(imatges[2]?.getAttribute('data-sdp-bloquejada')).toBe('1');
  });

  it('permetOrigenMitjans rebutja blob:, file:, data:, javascript:, ftp: i no-strings, deduplica abans del sostre i limita a 64 orígens', () => {
    const toctouOrigen = creaAtacantToctou('https://toctou-m5a.supabase.co');
    permetOrigenMitjans(toctouOrigen);
    expect(toctouOrigen.lectures).toBe(0);
    expect(esFontImatgePropia('https://toctou-m5a.supabase.co/foto.png')).toBe(false);

    for (const brossa of [
      'blob:https://blob-m5a.example/1234-5678',
      'blob:null/1234-5678',
      'file:///etc/passwd',
      'data:image/png;base64,iVBORw0KGgo=',
      'javascript:alert(1)',
      'ftp://ftp-m5a.example/fitxer.png',
      'ws://ws-m5a.example/socket',
      'wss://wss-m5a.example/socket',
      null,
      undefined,
      12345,
      {},
      new URL('https://urlobj-m5a.supabase.co'),
    ]) {
      permetOrigenMitjans(brossa);
    }

    expect(esFontImatgePropia('https://blob-m5a.example/foto.png')).toBe(false);
    expect(esFontImatgePropia('ftp://ftp-m5a.example/foto.png')).toBe(false);
    expect(esFontImatgePropia('https://urlobj-m5a.supabase.co/foto.png')).toBe(false);

    // Els orígens OAuth no consumeixen cap ranura d'origensPropis
    permetOrigenMitjans('https://lh3.googleusercontent.com/a/avatar.png');
    expect(esFontImatgePropia('https://lh3.googleusercontent.com/a/avatar.png')).toBe(false);

    // Omplim exactament les 64 ranures amb duplicats intercalats
    for (let i = 0; i < 64; i += 1) {
      permetOrigenMitjans(`https://cap-${i}.supabase.co/storage/v1`);
      permetOrigenMitjans(`https://cap-${i}.supabase.co/altre-cami`);
    }
    // Deduplicació al límit de 64: tornar a registrar un d'existent surt net abans del sostre
    permetOrigenMitjans('https://cap-0.supabase.co');
    // El 65é origen nou queda fora pel sostre de 64
    permetOrigenMitjans('https://cap-64.supabase.co');

    expect(esFontImatgePropia('https://cap-0.supabase.co/a.webp')).toBe(true);
    expect(esFontImatgePropia('https://cap-63.supabase.co/a.webp')).toBe(true);
    expect(esFontImatgePropia('https://cap-64.supabase.co/a.webp')).toBe(false);
  });

  it('no contamina origensPropis entre tests gràcies a afterEach(_reiniciaOrigensPropisPerAProves)', () => {
    expect(esFontImatgePropia('https://cap-0.supabase.co/a.webp')).toBe(false);
    expect(esFontImatgePropia('https://mitjans-opac.supabase.co/storage/v1/a.webp')).toBe(false);
  });

  it('no-regressió: reseteja els 4 flags de mòdul encara que DOMPurify.sanitize llance una excepció', () => {
    const mostra = '<p><img src="https://lh3.googleusercontent.com/a/pepa.png" alt="avatar"></p>'
      + '<ol start="7"><li>primer</li></ol>'
      + '<a href="https://extern.example/article">Enllaç</a>';

    const espia = vi.spyOn(DOMPurify, 'sanitize').mockImplementationOnce(() => {
      throw new Error('fallada simulada de DOMPurify');
    });

    expect(() => sanitizeHtml(mostra, {
      imatgesPropies: true,
      llistesNumerades: true,
      enllacosEditorials: true,
      sponsored: true,
    })).toThrow('fallada simulada de DOMPurify');

    espia.mockRestore();

    const posterior = sanitizeHtml(mostra);
    const doc = new DOMParser().parseFromString(posterior, 'text/html');
    const img = doc.querySelector('img');
    const ol = doc.querySelector('ol');
    const enllac = doc.querySelector('a');

    expect(img?.getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/pepa.png');
    expect(ol?.hasAttribute('start')).toBe(false);
    expect(enllac?.getAttribute('rel')).toBe('ugc nofollow noopener noreferrer');
  });
});
