/* K4-CL22-02 (P1) · «Cada cosa al seu lloc»: abans només es desaven les 300 primeres cartes
 * importades (slice(0, 300) a desaEstatJoc) i la resta es perdia en silenci en recarregar, i el
 * retorn de setVal (false si la quota s'esgota) s'ignorava. Ara hi ha un sol sostre total
 * (MAX_IMPORTATS_TOTALS) aplicat en importar, el missatge diu quantes peces s'han quedat fora
 * i, si el navegador no pot desar, la vista ho diu amb l'avís que ja hi havia. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from '../../app/contexts/RouterContext';
import { UIActionsContext, UIContext } from '../../app/contexts/objectesDeContext.js';
import { descartaCompartit } from '../../config/compartirNatiu.js';
import { delVal } from '../../config/storage.js';
import JocCadaCosaAlSeuLlocPage from './JocCadaCosaAlSeuLlocPage.jsx';
import {
  CLAU_STORAGE_JOC_BASE,
  LLAVOR_RAPIDA_JOC,
  creaEstatInicialJoc,
  desaEstatJoc,
  importaContingutUniversal,
} from './jocCadaCosaModel.js';
import { obtinTextosJoc } from './i18nJocCadaCosa.js';

const USUARI = 'prova-k4-cl22-02';
const CLAU_USUARI = `${CLAU_STORAGE_JOC_BASE}_${USUARI}`;

const linies = (quantes, prefix = 'document') =>
  Array.from({ length: quantes }, (_, i) => `Recursos/${prefix}_${i + 1}.pdf`).join('\n');

const importades = (estat) => estat.items.filter((it) => it.isImported);

function renderitzaJoc(language = 'ca') {
  return render(
    <MemoryRouter initialEntries={['/cada-cosa-al-seu-lloc']}>
      <UIActionsContext.Provider value={{ resolveAsset: (x) => x }}>
        <UIContext.Provider value={{ language, themeMode: 'light', externalConfig: {} }}>
          <JocCadaCosaAlSeuLlocPage />
        </UIContext.Provider>
      </UIActionsContext.Provider>
    </MemoryRouter>
  );
}

function importaPerLaVista(text) {
  fireEvent.change(screen.getByPlaceholderText(/O enganxa ací els títols/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /📥 Incorpora al taulell/i }));
}

describe('K4-CL22-02 · cap carta importada es perd en silenci en desar', () => {
  beforeEach(() => {
    delVal(CLAU_STORAGE_JOC_BASE);
    delVal(CLAU_USUARI);
    descartaCompartit();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delVal(CLAU_STORAGE_JOC_BASE);
    delVal(CLAU_USUARI);
    descartaCompartit();
  });

  test('1.200 línies importades, desades i recarregades amb el mateix usuari: tornen les 1.200', () => {
    const base = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC, USUARI);
    const res = importaContingutUniversal(base, linies(1200));
    expect(res.importats).toBe(1200);

    expect(desaEstatJoc(res.estat, USUARI)).toBeTruthy();
    const recarregat = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC, USUARI);
    expect(importades(recarregat)).toHaveLength(1200);
  });

  test('1.600 en dues importacions: entren 1.500 (sostre únic) i el resultat declara les 100 que queden fora', () => {
    const base = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC, USUARI);
    const primera = importaContingutUniversal(base, linies(1000, 'primera'));
    expect(primera.importats).toBe(1000);
    expect(primera.foraPelSostre || 0).toBe(0);

    const segona = importaContingutUniversal(primera.estat, linies(600, 'segona'));
    expect(segona.importats).toBe(500);
    expect(segona.foraPelSostre).toBe(100);
    expect(importades(segona.estat)).toHaveLength(1500);

    expect(desaEstatJoc(segona.estat, USUARI)).toBeTruthy();
    expect(importades(creaEstatInicialJoc(LLAVOR_RAPIDA_JOC, USUARI))).toHaveLength(1500);

    // Amb el taulell ple, una importació més no entra cap peça i ho diu.
    const tercera = importaContingutUniversal(segona.estat, linies(3, 'tercera'));
    expect(tercera.importats).toBe(0);
    expect(tercera.foraPelSostre).toBe(3);
  });

  test.each(['ca', 'es', 'en', 'eu', 'gl'])('el missatge del sostre declara les entrades i les que queden fora (%s)', (lang) => {
    const tx = obtinTextosJoc(lang);
    const text = tx.missatgeImportatSostre(500, 100, 1500);
    expect(text).toContain('500');
    expect(text).toContain('100');
    expect(text).toContain('1500');
    expect(typeof tx.missatgeDesatFallit).toBe('string');
    expect(tx.missatgeDesatFallit.length).toBeGreaterThan(20);
  });

  test('si el navegador no pot desar (quota), desaEstatJoc ho fa saber al cridador', () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (clau, valor) {
      if (String(clau).includes(CLAU_STORAGE_JOC_BASE)) {
        throw new DOMException('ple', 'QuotaExceededError');
      }
      return original.call(this, clau, valor);
    });
    const base = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC, USUARI);
    expect(desaEstatJoc(base, USUARI)).toBeFalsy();
  });

  test('la vista: dues importacions de 1.000 i 600 anuncien les 100 que queden fora pel sostre', () => {
    renderitzaJoc('ca');
    fireEvent.click(screen.getByRole('button', { name: /📥 Enxufa la meua web/i }));

    importaPerLaVista(linies(1000, 'primera'));
    expect(screen.getByRole('status').textContent).toMatch(/S’han incorporat 1000 peces noves/);

    importaPerLaVista(linies(600, 'segona'));
    const avis = screen.getByRole('status').textContent;
    expect(avis).toContain('500');
    expect(avis).toContain('100');
    expect(avis).toContain('1500');
  });

  test('la vista: si la importació no es pot desar, l’avís existent ho diu amb honestedat', () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (clau, valor) {
      if (String(clau).includes(CLAU_STORAGE_JOC_BASE)) {
        throw new DOMException('ple', 'QuotaExceededError');
      }
      return original.call(this, clau, valor);
    });
    renderitzaJoc('ca');
    fireEvent.click(screen.getByRole('button', { name: /📥 Enxufa la meua web/i }));
    importaPerLaVista(linies(5));
    const avis = screen.getByRole('status');
    expect(avis.className).toBe('sdp-joc-lloc__avis-ok');
    expect(avis.textContent).toContain(obtinTextosJoc('ca').missatgeDesatFallit);
  });
});
