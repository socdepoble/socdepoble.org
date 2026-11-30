/**
 * ScrollISeccioKitM1.v1229.test.jsx — Marató Nocturna IDEA-468 (Kit M1 v4).
 *
 * Proves de regressió de:
 *   · F8b (`useScrollDeNavegacio.js`): sostre LRU de `200` entrades (`MAX_POSICIONS_SCROLL`)
 *     que evicciona la més antiga no visitada i promou les consultades per `POP`.
 *   · Scroll A11y (`useEdicioEnLlocDeLaPagina.js`): `restauraDesplacament` amb guarda `alie()`
 *     atura immediatament el polling de restauració quan un lector de pantalla desplaça el visor
 *     sense cap esdeveniment de gest (`wheel`/`touchstart`/`pointerdown`/`keydown`).
 */
import React, { useRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, useLocation, useNavigate, useRouter } from '../app/contexts/RouterContext.jsx';
import { restauraDesplacament } from './useEdicioEnLlocDeLaPagina.js';
import { MAX_POSICIONS_SCROLL, useScrollDeNavegacio } from './useScrollDeNavegacio.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Kit M1 · F8b · useScrollDeNavegacio limita posicions a un LRU de 200 entrades', () => {
  test('evicciona les entrades que superen MAX_POSICIONS_SCROLL (200) i preserva les consultades', () => {
    expect(MAX_POSICIONS_SCROLL).toBe(200);
    let control = null;

    function mesura(node) {
      if (!node || node.dataset.mesurat) return;
      node.dataset.mesurat = 'si';
      let top = 0;
      Object.defineProperties(node, {
        clientHeight: { configurable: true, get: () => 500 },
        scrollHeight: { configurable: true, get: () => 50000 },
        scrollTop: {
          configurable: true,
          get: () => top,
          set: (v) => { top = Math.max(0, Math.min(49500, v)); }
        }
      });
    }

    function Sonda() {
      const contentRef = useRef(null);
      const location = useLocation();
      const router = useRouter();
      const navigate = useNavigate();
      control = { navigate };
      useScrollDeNavegacio({
        contentRef,
        ...location,
        navegacio: router.navegacio,
        subscriuAbansDeNavegar: router.subscriuAbansDeNavegar
      });
      return (
        <div className="app-main__content" data-testid="lru-content" ref={(n) => { contentRef.current = n; mesura(n); }}>
          <div className="sdp-universal-page-container sdp-universal-page-container--page">
            <h2>{location.pathname}</h2>
          </div>
        </div>
      );
    }

    render(<MemoryRouter rutaInicial="/r-0"><Sonda /></MemoryRouter>);
    const node = screen.getByTestId('lru-content');

    // Desem posicions per a /r-0 .. /r-204 (205 entrades: 5 més que el sostre LRU de 200).
    for (let i = 0; i < MAX_POSICIONS_SCROLL + 5; i += 1) {
      node.scrollTop = (i + 1) * 10;
      fireEvent.scroll(node);
      act(() => { control.navigate(`/r-${i + 1}`); });
    }

    // Tornar enrere a l'entrada recent (/r-204) restaura la seua posició exacta (2050).
    act(() => { control.navigate(-1); });
    expect(node.scrollTop).toBe(2050);

    // Tornar fins a la primera entrada (/r-0, desplaçada fora del LRU de 200) cau netament a 0.
    for (let i = MAX_POSICIONS_SCROLL + 4; i > 0; i -= 1) {
      act(() => { control.navigate(-1); });
    }
    expect(node.scrollTop).toBe(0);
  });
});

describe('Kit M1 · Scroll A11y · restauraDesplacament respecta el lector de pantalla (alie)', () => {
  test('un desplaçament sense gest amb la mateixa geometria atura el polling i no torna a arrossegar el visor', () => {
    vi.useFakeTimers();
    const content = document.createElement('div');
    content.className = 'app-main__content';
    document.body.appendChild(content);

    let alt = 800;
    const vista = 600;
    let top = 0;
    Object.defineProperties(content, {
      clientHeight: { configurable: true, get: () => vista },
      scrollHeight: { configurable: true, get: () => alt },
      scrollTop: {
        configurable: true,
        get: () => top,
        set: (v) => { top = Math.max(0, Math.min(alt - vista, v)); }
      }
    });

    try {
      // Objectiu 1200 px mentre el cos encara mesura 800 px (scrollTop es queda en 200 px i reintenta cada 16 ms).
      const atura = restauraDesplacament(content, 1200);
      expect(content.scrollTop).toBe(200);

      // El lector de pantalla (VoiceOver/NVDA) mou el focus i desplaça scrollTop a 40 px sense cap gest físic.
      content.scrollTop = 40;
      content.dispatchEvent(new Event('scroll'));

      // Ara carrega la imatge de dalt i el cos creix a 3000 px: el polling JA s'ha d'haver aturat!
      alt = 3000;
      vi.advanceTimersByTime(200);
      expect(content.scrollTop).toBe(40);
      atura?.();
    } finally {
      content.remove();
    }
  });

  test('quan la geometria creix sense moviment aliè, restauraDesplacament arriba a la posició objectiu', () => {
    vi.useFakeTimers();
    const content = document.createElement('div');
    content.className = 'app-main__content';
    document.body.appendChild(content);

    let alt = 800;
    const vista = 600;
    let top = 0;
    Object.defineProperties(content, {
      clientHeight: { configurable: true, get: () => vista },
      scrollHeight: { configurable: true, get: () => alt },
      scrollTop: {
        configurable: true,
        get: () => top,
        set: (v) => { top = Math.max(0, Math.min(alt - vista, v)); }
      }
    });

    try {
      const atura = restauraDesplacament(content, 1200);
      expect(content.scrollTop).toBe(200);

      // L'alçada creix perquè arriba un bloc diferit: al següent tick restaura 1200 px i s'atura.
      alt = 3000;
      vi.advanceTimersByTime(32);
      expect(content.scrollTop).toBe(1200);
      atura?.();
    } finally {
      content.remove();
    }
  });
});
