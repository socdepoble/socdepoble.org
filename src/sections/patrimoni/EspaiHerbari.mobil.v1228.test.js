/* v1.2.28 · Gauntlet C5 · A 320 px la barra de 4 llibres de l'Espai de l'Herbari ocupava una fila per pestanya (uns
   290 px fixos, calculat sobre el CSS, no mesurat) i es menjava l'alçada de l'AppGrid. Fins a 30rem la barra de l'Espai
   és d'una sola fila desplaçable. jsdom no calcula el layout: la prova fixa la regla del full diferit; la mesura a
   320×568 (#app-grid-list) és de la captura CDP de la integració. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/css/diferit-workspace-llibres.css'), 'utf8');

describe('la barra de llibres de l’Espai en un mòbil estret', () => {
  test('fins a 30rem, una sola fila desplaçable en horitzontal, amb pestanyes que no s’encongixen ni parteixen el rètol', () => {
    const media = /@media \(max-width: 30rem\) \{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? '';
    expect(media).toMatch(/\.sdp-workspace-llibres--conte-columnes > \.sdp-workspace-llibres__barra \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/);
    expect(media).toMatch(/\.sdp-workspace-llibres--conte-columnes > \.sdp-workspace-llibres__barra > \.sdp-workspace-llibres__tab \{[^}]*flex: 0 0 auto;[^}]*white-space: nowrap;/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}|rgba?\(/);
  });
});
