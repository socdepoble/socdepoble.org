import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startTransition } from 'react';
import { flushSync } from 'react-dom';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../../config/assetResolver', async (importOriginal) => ({
  ...(await importOriginal()),
  resolveAsset: (uri) => uri,
}));
vi.mock('../../../app/contexts/RouterContext', () => ({ useNavigate: () => vi.fn(), Link: 'a' }));

import { BarraTaronja } from './BarraTaronja.jsx';
import { UniversalCard } from '../../PedraSeca/organismes/UniversalCard.jsx';

const AUTORIA = {
  authorName: 'Pepa',
  authorLocation: 'Benifallim',
  time: '10:00',
  date: '28/09/26',
  dateTime: '2026-09-28T10:00',
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('KIT_G3 · Pastilla IAIA a BarraTaronja', () => {
  test('en escriptori (> 367 px) pinta la pastilla fosca centrada amb icona Lucide Volume2/Square, text IAIA i aria-label accessible', () => {
    const onPrem = vi.fn();
    const { container, rerender } = render(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem,
        }}
      />
    );

    const bar = container.querySelector('section.bar-orange');
    expect(bar.getAttribute('data-veu')).toBe('centre');
    expect(bar.hasAttribute('data-centre')).toBe(false);
    // Costura v1.2.30 (WCAG 2.5.3) · El nom accessible comença pel text que es veu, «IAIA», i diu l'acció.
    const boto = screen.getByRole('button', { name: 'IAIA · Escolta la IAIA' });
    expect(boto.className).toBe('sdp-boto-veu-barra');
    expect(boto.closest('.sdp-barra-taronja__centre')).not.toBeNull();
    expect(boto.closest('.bar-actions')).toBeNull();
    expect(boto.querySelector('svg.lucide-volume-2')).not.toBeNull();
    expect(boto.querySelector('.sdp-boto-veu-barra__text')?.textContent).toBe('IAIA');
    expect(boto.textContent).not.toContain('🔊');
    expect(boto.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(boto);
    expect(onPrem).toHaveBeenCalledTimes(1);

    rerender(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: true,
          parlant: true,
          onPrem,
        }}
      />
    );
    expect(boto.querySelector('svg.lucide-square')).not.toBeNull();
    expect(boto.getAttribute('aria-pressed')).toBe('true');
  });

  test('en mòbils i tauletes (< 1024 px) col·lapsa el centre (data-centre="buit") i mou la pastilla dins .bar-actions (compacta <= 367 px, IAIA de 368..1023 px)', () => {
    let cbResize = null;
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb) { cbResize = cb; }
      observe() {}
      disconnect() {}
    });

    const { container } = render(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    const bar = container.querySelector('section.bar-orange');
    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 390 }], contentRect: { width: 358 } }]);
    });

    expect(bar.getAttribute('data-centre')).toBe('buit');
    expect(bar.getAttribute('data-veu')).toBe('accions');
    const accions390 = bar.querySelector('.bar-actions');
    const boto390 = accions390.querySelector('.sdp-boto-veu-barra');
    expect(boto390).not.toBeNull();
    expect(boto390.className).toBe('sdp-boto-veu-barra');
    expect(boto390.getAttribute('aria-label')).toBe('IAIA · Escolta la IAIA');
    expect(boto390.nextElementSibling?.classList.contains('btn-date-time')).toBe(true);
    expect(bar.querySelector('.sdp-barra-taronja__centre')).toBeNull();

    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 768 }], contentRect: { width: 736 } }]);
    });
    expect(bar.getAttribute('data-centre')).toBe('buit');
    expect(bar.getAttribute('data-veu')).toBe('accions');
    expect(bar.querySelector('.bar-actions .sdp-boto-veu-barra')?.className).toBe('sdp-boto-veu-barra');

    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 320 }], contentRect: { width: 304 } }]);
    });

    expect(bar.getAttribute('data-centre')).toBe('buit');
    expect(bar.getAttribute('data-veu')).toBe('accions');
    const accions = bar.querySelector('.bar-actions');
    const boto = accions.querySelector('.sdp-boto-veu-barra');
    expect(boto).not.toBeNull();
    expect(boto.className).toBe('sdp-boto-veu-barra sdp-boto-veu-barra--compacta');
    expect(boto.getAttribute('aria-label')).toBe('Escolta la IAIA');
    expect(boto.nextElementSibling?.classList.contains('btn-date-time')).toBe(true);
    expect(bar.querySelector('.sdp-barra-taronja__centre')).toBeNull();

    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 1024 }], contentRect: { width: 992 } }]);
    });
    expect(bar.getAttribute('data-veu')).toBe('centre');
    expect(bar.hasAttribute('data-centre')).toBe(false);
    expect(bar.querySelector('.sdp-barra-taronja__centre .sdp-boto-veu-barra')).not.toBeNull();
  });

  /* Gauntlet v1.2.30 KUI-05 · En creuar 1024 px la pastilla canvia de pare (centre ↔ .bar-actions) i React en munta
     un botó nou: el focus de qui hi era amb el teclat no pot caure al <body> (WCAG 2.4.3), i la tornada mai no el pren
     a un altre control ni queda pendent per a després. Cada guarda de la tornada té ací la seua prova. */
  describe('KUI-05 · el focus de la pastilla en creuar 1024 px', () => {
    const VEU = { etiqueta: 'Escolta la IAIA', oberta: false, parlant: false, onPrem: () => {} };
    const NOM_CENTRAT = 'IAIA · Escolta la IAIA';
    const NOM_COMPACTE = 'Escolta la IAIA';

    /* Un ResizeObserver de prova. `avisa(amples, dins)` dona cada amplada a l'observador dins d'un sol act(), és a
       dir, en un sol lot de React; `dins` corre abans de tancar el lot: el que passa entre l'avís i el commit.
       `notifica(ample)` és l'avís sol, sense act(). */
    function observadorDeProva() {
      let cbResize = null;
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb) { cbResize = cb; }
        observe() {}
        disconnect() {}
      });
      const notifica = (ample) => cbResize?.([{ borderBoxSize: [{ inlineSize: ample }] }]);
      const avisa = (amples, dins) => act(() => {
        [].concat(amples).forEach(notifica);
        dins?.();
      });
      return { avisa, notifica };
    }

    test('en tots dos sentits (escriptori >= 1024 ↔ mòbil <= 367 i tablet 768), el focus de la pastilla passa al botó nou', () => {
      const { avisa } = observadorDeProva();
      render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);

      avisa(1100);
      const centrat = screen.getByRole('button', { name: NOM_CENTRAT });
      centrat.focus();
      avisa(340);
      const compacte = screen.getByRole('button', { name: NOM_COMPACTE });
      expect(compacte.closest('.bar-actions')).not.toBeNull();
      expect(centrat.isConnected).toBe(false);
      expect(document.activeElement).toBe(compacte);

      avisa(1100);
      const deNou = screen.getByRole('button', { name: NOM_CENTRAT });
      expect(deNou.closest('.sdp-barra-taronja__centre')).not.toBeNull();
      expect(compacte.isConnected).toBe(false);
      expect(document.activeElement).toBe(deNou);

      deNou.focus();
      avisa(768);
      const tablet = screen.getByRole('button', { name: NOM_CENTRAT });
      expect(tablet.closest('.bar-actions')).not.toBeNull();
      expect(deNou.isConnected).toBe(false);
      expect(document.activeElement).toBe(tablet);
    });

    test('si el focus és en un altre control, creuar no l’hi pren', () => {
      const { avisa } = observadorDeProva();
      const { container } = render(
        <>
          <input aria-label="Fora de la barra" />
          <BarraTaronja {...AUTORIA} accioVeu={VEU} />
        </>
      );
      avisa(1100);
      const fora = screen.getByRole('textbox', { name: 'Fora de la barra' });
      fora.focus();
      avisa(340);
      expect(container.querySelector('.bar-actions .sdp-boto-veu-barra')).not.toBeNull();
      expect(document.activeElement).toBe(fora);
      avisa(1100);
      expect(document.activeElement).toBe(fora);
    });

    // Guarda de l'apunt: només el botó de la pastilla amb el focus en el moment de l'avís.
    test('si ningú no té el focus, creuar no l’envia a la pastilla', () => {
      const { avisa } = observadorDeProva();
      render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);
      avisa(1100);
      expect(document.activeElement).toBe(document.body);
      avisa(340);
      expect(screen.getByRole('button', { name: NOM_COMPACTE }).closest('.bar-actions')).not.toBeNull();
      expect(document.activeElement).toBe(document.body);
      avisa(1100);
      expect(document.activeElement).toBe(document.body);
    });

    test('si el focus és en un altre control de la barra que també es remunta, la pastilla no l’hi pren', () => {
      const { avisa } = observadorDeProva();
      const desa = (clau) => <button key={clau} type="button">Desa</button>;
      const { rerender } = render(<BarraTaronja {...AUTORIA} accioVeu={VEU} barActions={desa('a')} />);
      avisa(1100);
      const desaVell = screen.getByRole('button', { name: 'Desa' });
      desaVell.focus();
      avisa(340, () => rerender(<BarraTaronja {...AUTORIA} accioVeu={VEU} barActions={desa('b')} />));
      expect(desaVell.isConnected).toBe(false);
      expect(screen.getByRole('button', { name: NOM_COMPACTE }).closest('.bar-actions')).not.toBeNull();
      expect(document.activeElement).toBe(document.body);
    });

    // Guarda del focus perdut: es mira en el commit, no en l'avís.
    test('si el focus se’n va a un altre control entre l’avís i el commit, la pastilla no l’hi pren', () => {
      const { avisa } = observadorDeProva();
      render(
        <>
          <input aria-label="Fora de la barra" />
          <BarraTaronja {...AUTORIA} accioVeu={VEU} />
        </>
      );
      avisa(1100);
      const centrat = screen.getByRole('button', { name: NOM_CENTRAT });
      centrat.focus();
      const fora = screen.getByRole('textbox', { name: 'Fora de la barra' });
      avisa(340, () => fora.focus());
      expect(centrat.isConnected).toBe(false);
      expect(document.activeElement).toBe(fora);
    });

    // Guarda del botó remuntat, i cap apunt ranci: el commit de l'estat de destí el buida.
    test('1100 → 340 → 1100 en un sol lot: el botó no es remunta, conserva el focus i no queda cap tornada pendent', () => {
      const { avisa } = observadorDeProva();
      const { rerender } = render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);
      avisa(1100);
      const centrat = screen.getByRole('button', { name: NOM_CENTRAT });
      centrat.focus();
      avisa([340, 1100]);
      expect(centrat.isConnected).toBe(true);
      expect(document.activeElement).toBe(centrat);

      centrat.blur();
      expect(document.activeElement).toBe(document.body);
      rerender(<BarraTaronja {...AUTORIA} accioVeu={{ ...VEU, parlant: true }} />);
      expect(screen.getByRole('button', { name: NOM_CENTRAT })).toBe(centrat);
      expect(document.activeElement).toBe(document.body);
    });

    test('si la pastilla se’n va en el mateix lot que el creuament (mode edició), en tornar no pren el focus', () => {
      const { avisa } = observadorDeProva();
      const { container, rerender } = render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);
      avisa(1100);
      screen.getByRole('button', { name: NOM_CENTRAT }).focus();
      avisa(340, () => rerender(<BarraTaronja {...AUTORIA} accioVeu={VEU} onObriEmoticona={() => {}} />));
      expect(container.querySelector('.sdp-boto-veu-barra')).toBeNull();
      expect(document.activeElement).toBe(document.body);

      rerender(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);
      expect(screen.getByRole('button', { name: NOM_COMPACTE }).closest('.bar-actions')).not.toBeNull();
      expect(document.activeElement).toBe(document.body);
    });

    /* Guarda de l'estat de destí: un commit que encara no porta el creuament no gasta l'apunt. En un navegador,
       l'avís de l'observador va amb la prioritat per defecte i un clic de la persona pot fer un commit síncron abans;
       jsdom deixa window.event amb l'últim esdeveniment i React en trau la prioritat, així que ací l'avís va amb
       startTransition: sempre per davall del commit síncron, siga quin siga l'ordre de les proves. */
    test('un commit de la barra d’abans del de l’amplada no gasta la tornada del focus', () => {
      const { avisa, notifica } = observadorDeProva();
      const { rerender } = render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />);
      avisa(1100);
      const centrat = screen.getByRole('button', { name: NOM_CENTRAT });
      centrat.focus();
      act(() => {
        startTransition(() => notifica(340));
        flushSync(() => rerender(<BarraTaronja {...AUTORIA} accioVeu={{ ...VEU, oberta: true }} />));
        expect(centrat.getAttribute('aria-pressed')).toBe('true');
        expect(centrat.isConnected).toBe(true);
      });
      expect(centrat.isConnected).toBe(false);
      expect(document.activeElement).toBe(screen.getByRole('button', { name: NOM_COMPACTE }));
    });

    /* Encastat WP: la barra viu en una arrel d'ombra. shadowRoot.activeElement és null tant si el focus s'ha perdut
       com si és en un control de la pàgina amfitriona; només en el primer cas es torna a la pastilla. */
    test('dins d’una arrel d’ombra torna el focus a la pastilla, però mai no el pren a la pàgina amfitriona', () => {
      const { avisa } = observadorDeProva();
      const amfitriona = document.createElement('input');
      amfitriona.setAttribute('aria-label', 'Control de la pàgina amfitriona');
      const host = document.createElement('div');
      document.body.append(amfitriona, host);
      const arrel = host.attachShadow({ mode: 'open' });
      const contenidor = document.createElement('div');
      arrel.append(contenidor);
      const pastilla = () => arrel.querySelector('.sdp-boto-veu-barra');
      try {
        render(<BarraTaronja {...AUTORIA} accioVeu={VEU} />, { container: contenidor });
        avisa(1100);

        // El focus és a la pàgina amfitriona quan la barra creua: no es toca.
        amfitriona.focus();
        avisa(340);
        expect(document.activeElement).toBe(amfitriona);
        avisa(1100);
        expect(document.activeElement).toBe(amfitriona);

        // La pastilla té el focus i es remunta: el reprén el botó nou, dins de l'arrel d'ombra.
        const centrat = pastilla();
        centrat.focus();
        expect(arrel.activeElement).toBe(centrat);
        avisa(340);
        expect(centrat.isConnected).toBe(false);
        expect(pastilla().closest('.bar-actions')).not.toBeNull();
        expect(arrel.activeElement).toBe(pastilla());

        // El focus se'n va a la pàgina amfitriona entre l'avís i el commit: l'arrel diu null, però no s'ha perdut.
        avisa(1100, () => amfitriona.focus());
        expect(pastilla().closest('.sdp-barra-taronja__centre')).not.toBeNull();
        expect(arrel.activeElement).toBeNull();
        expect(document.activeElement).toBe(amfitriona);
      } finally {
        cleanup();
        host.remove();
        amfitriona.remove();
      }
    });
  });

  test('s’amaga completament en mode edició (onObriEmoticona) i conviu net amb EmoticonaBarra en lectura', () => {
    const { container, rerender } = render(
      <BarraTaronja
        {...AUTORIA}
        emoticona="🌿"
        onObriEmoticona={() => {}}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    expect(container.querySelector('.sdp-boto-veu-barra')).toBeNull();
    expect(screen.queryByRole('button', { name: /Escolta la IAIA/ })).toBeNull();

    rerender(
      <BarraTaronja
        {...AUTORIA}
        emoticona="🌿"
        onObriEmoticona={null}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    const centre = container.querySelector('.sdp-barra-taronja__centre[data-mixt="si"]');
    expect(centre).not.toBeNull();
    expect(centre.querySelector('.sdp-emoticona-barra--glif')?.textContent).toBe('🌿');
    expect(centre.querySelector('.sdp-boto-veu-barra')).not.toBeNull();
  });

  test('UniversalCard no pinta mai cap pastilla IAIA de barra', () => {
    const { container } = render(
      <UniversalCard
        title="Targeta del poble"
        subtitle="Subtítol"
        body="Text d'exemple prou llarg per a qualsevol targeta del mur."
        authorName="Pepa"
        authorLocation="Benifallim"
      />
    );
    expect(container.querySelector('.sdp-boto-veu-barra')).toBeNull();
  });

  test('components.css definix els tokens AAA de .btn-date-time i la regla compacta dins @container (max-width: 367px)', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/css/components.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ');
    expect(css).toContain('.sdp-boto-veu-barra {');
    expect(css).toContain('background: var(--sdp-crom-pastilla-data);');
    expect(css).toContain('color: var(--sdp-sobre-color);');
    expect(css).toMatch(/@container \(max-width: 367px\) \{[^}]*(?:\{[^}]*\}[^}]*)*section\.bar-orange \.sdp-boto-veu-barra \{/);
  });
});
