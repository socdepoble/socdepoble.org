import { cleanup, act, render, screen } from '@testing-library/react';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import ConsolaIncrustadaDiferida from '../sections/text/ConsolaIncrustadaDiferida.jsx';
import { caminsAssetsDe, politicaMitjansWeb } from '../../tooling/vite/politica-mitjans-web.mjs';

const ARREL = process.cwd();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('KIT_G21 · Política web de bessones WebP i càrrega diferida 2G', () => {
  test('politicaMitjansWeb cataloga bessones .webp reals sense externs ni ocults', () => {
    const assetsDir = path.join(ARREL, 'public', 'assets');
    expect(fs.existsSync(assetsDir)).toBe(true);

    const camins = caminsAssetsDe(ARREL);
    expect(camins.some((c) => c.split('/').some((seg) => seg.startsWith('.')))).toBe(false);

    const politica = politicaMitjansWeb(ARREL);
    expect(politica).not.toBeNull();
    expect(Object.keys(politica)).toEqual(['bessones']);
    expect(politica.bessones.length).toBeGreaterThan(20);
    expect(politica.bessones).toContain('assets/uploads/brain/mac_mini_m4_1787721966622.jpg');
    expect(politica.bessones).toContain('assets/system/ui/logo-socdepoble-rect-blanc-985x256.png');
    expect(politica.bessones).toContain('assets/system/ui/logo-socdepoble-rect-negre-985x256.png');
    expect(politica.bessones).toContain('assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png');
    /* T25 (Gauntlet de la composició, M1) · Cap imatge social es bessona: l'og:image no pot passar a .webp
       (WhatsApp no el pinta i el tipus declarat continua sent el de l'original). */
    expect(politica.bessones).not.toContain('assets/system/ui/og-socdepoble-1200x630.png');
    expect(politica.bessones.filter((cami) => /(?:^|\/)og-[^/]*$|-social-\d+x\d+\./.test(cami))).toEqual([]);
  });

  test('vite.config.js segella SDP_POLITICA_DE_MITJANS només en build i l’omet en serve', () => {
    const codi = `const { default: config } = await import('./vite.config.js');
const buildCfg = await config({ command: 'build', mode: 'production', isPreview: false });
const serveCfg = await config({ command: 'serve', mode: 'development', isPreview: false });
const polRaw = buildCfg?.define?.['import.meta.env.SDP_POLITICA_DE_MITJANS'];
const pol = polRaw ? JSON.parse(polRaw) : null;
console.log(JSON.stringify({
  hasInBuild: Boolean(polRaw),
  hasInServe: Boolean(serveCfg?.define?.['import.meta.env.SDP_POLITICA_DE_MITJANS']),
  hasExternsInBuild: Boolean(pol?.externs),
  bessonesCount: Array.isArray(pol?.bessones) ? pol.bessones.length : 0,
  includesMacMini: Boolean(pol?.bessones?.includes('assets/uploads/brain/mac_mini_m4_1787721966622.jpg')),
}));`;
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', codi], {
      cwd: ARREL,
      encoding: 'utf8',
      env: {
        ...process.env,
        VITEST: '',
        VITE_SUPABASE_URL: 'https://fixture.invalid',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_fixturesintetica',
      },
      timeout: 60000,
    });
    expect(status, stderr).toBe(0);
    const info = JSON.parse(stdout.trim().split('\n').at(-1));
    expect(info.hasInBuild).toBe(true);
    expect(info.hasInServe).toBe(false);
    expect(info.hasExternsInBuild).toBe(false);
    expect(info.bessonesCount).toBeGreaterThan(20);
    expect(info.includesMacMini).toBe(true);
  }, 60000);

  test('ConsolaIncrustadaDiferida no munta fills abans d’entrar prop del viewport i desconnecta en intersectar', () => {
    let observadorCallback = null;
    const observeMock = vi.fn();
    const disconnectMock = vi.fn();

    class IntersectionObserverFals {
      constructor(cb) {
        observadorCallback = cb;
      }
      observe(el) { observeMock(el); }
      disconnect() { disconnectMock(); }
      unobserve() {}
    }
    vi.stubGlobal('IntersectionObserver', IntersectionObserverFals);

    render(
      <ConsolaIncrustadaDiferida>
        <p>Tauler carregat</p>
      </ConsolaIncrustadaDiferida>
    );

    expect(screen.getByTestId('node-zero-consola-incrustada-section')).toBeTruthy();
    expect(screen.queryByText('Tauler carregat')).toBeNull();
    expect(observeMock).toHaveBeenCalledTimes(1);

    act(() => {
      observadorCallback([{ isIntersecting: false, intersectionRatio: 0 }]);
    });
    expect(screen.queryByText('Tauler carregat')).toBeNull();

    act(() => {
      observadorCallback([{ isIntersecting: true, intersectionRatio: 0.1 }]);
    });
    expect(screen.getByText('Tauler carregat')).toBeTruthy();
    expect(disconnectMock).toHaveBeenCalled();
  });

  test('ConsolaIncrustadaDiferida munta immediatament si falta IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(
      <ConsolaIncrustadaDiferida>
        <p>Fallback immediat</p>
      </ConsolaIncrustadaDiferida>
    );
    expect(screen.getByText('Fallback immediat')).toBeTruthy();
  });
});
