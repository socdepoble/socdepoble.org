/**
 * HerbariUniversitari.revisio.k25.test.jsx — Onada v1.2.27 · K25-ARB-BOT-01.
 * Les 117 fitxes reals de l'Herbari porten un segell amb l'estat de revisió
 * «revisio_creuada_claude_cl27_2_superada_pendent_notebooklm»: la revisió creuada de Claude s'ha superat, però el
 * contrast a NotebookLM, la revisió final de l'equip i la validació humana encara estan pendents. Cap d'estes fitxes
 * no pot presentar-se com a «Estudi botànic universitari verificat» ni amb el segell que diu que l'han contrastada
 * Codex, Gemini, Claude, la IAIA MarIA i el Node 0: han de pintar la variant en revisió, la mateixa que ja pinta el
 * Banc de Llavors (LlavorsUniversitari.cablejat.r27.test.jsx).
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import BlocAcademicBotanic from './BlocAcademicBotanic.jsx';
import { CODIS_LLENGUA_BOTANICA, textosFitxaBotanica } from './i18nFitxaBotanica.js';

const FITXERS = import.meta.glob('../../data/patrimoni/herbariUniversitari/*.json', { import: 'default', eager: true });
const ESTUDIS = Object.values(FITXERS).map((dades) => dades.estudi);

afterEach(() => cleanup());

describe('K25-ARB-BOT-01 · l’Herbari 117 no es presenta com a verificat mentre la revisió està pendent', () => {
  test('les 117 fitxes reals porten un segell amb un estat de revisió pendent', () => {
    expect(ESTUDIS).toHaveLength(117);
    for (const estudi of ESTUDIS) {
      expect(estudi.segell_auditoria_ia?.estat_revisio, estudi.id).toMatch(/pendent/);
    }
  });

  test.each(CODIS_LLENGUA_BOTANICA)('%s: cap fitxa real pinta l’estudi verificat ni el segell multi-IA', (llengua) => {
    const tx = textosFitxaBotanica(llengua);
    for (const estudi of ESTUDIS) {
      const { container, unmount } = render(<BlocAcademicBotanic estudi={estudi} llengua={llengua} />);
      const text = container.textContent;
      expect(container.querySelector('.sdp-botanica-academic')?.getAttribute('aria-label'), estudi.id).toBe(tx.academicTitolPendent);
      expect(text, estudi.id).toContain(tx.academicTitolPendent);
      expect(text, estudi.id).toContain(tx.bibliografiaTitolPendent);
      expect(text, estudi.id).toContain(tx.segellMultiIaPendent);
      expect(text, estudi.id).toContain(tx.segellPendentFinal);
      expect(text, estudi.id).not.toContain(tx.academicTitol);
      expect(text, estudi.id).not.toContain(tx.bibliografiaTitol);
      expect(text, estudi.id).not.toContain(tx.segellMultiIa);
      expect(text, estudi.id).not.toContain(tx.segellEstatRevisio(estudi.segell_auditoria_ia.estat_revisio));
      unmount();
    }
  });
});
