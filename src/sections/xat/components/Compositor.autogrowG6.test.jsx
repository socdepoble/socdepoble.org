import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const MODULES_CSS = path.resolve(process.cwd(), 'src/css/modules.css');

describe('P-AUT-08 (KIT_G6) · Sostre d’alçada, scroll intern del compositor i separació territori/copyright', () => {
  test('modules.css limita el textarea del compositor amb dvh + overscroll-behavior: contain + max-height: 600px', () => {
    const css = fs.readFileSync(MODULES_CSS, 'utf8');
    // Gauntlet final v1.2.30 UTMR-03: cada sostre en dvh porta just davant la seua parella en vh (base Chrome/Firefox 100).
    expect(css).toContain('max-height: min(calc(1.5em * 6 + var(--sdp-space-2) * 2), 32vh);\n    max-height: min(calc(1.5em * 6 + var(--sdp-space-2) * 2), 32dvh);');
    expect(css).toContain('max-height: min(calc(1.5em * 4 + var(--sdp-space-2) * 2), 26vh);\n      max-height: min(calc(1.5em * 4 + var(--sdp-space-2) * 2), 26dvh);');
    expect(css).toContain('overscroll-behavior: contain;');
    expect(css).toMatch(/@media\s*\(max-height:\s*600px\)\s*\{[^}]*\.sdp-xat-compositor__textarea[^}]*26dvh/s);
  });

  test('modules.css separa .sp-card-territori + .sp-card-copyright amb var(--sdp-space-4) per evitar solapament tàctil', () => {
    const css = fs.readFileSync(MODULES_CSS, 'utf8');
    expect(css).toMatch(/\.sp-card-territori\s*\+\s*\.sp-card-copyright\s*\{[^}]*margin-block-start:\s*var\(--sdp-space-4\)/s);
  });
});
