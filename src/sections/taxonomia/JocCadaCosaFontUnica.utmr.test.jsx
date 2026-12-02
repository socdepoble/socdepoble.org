/* Gauntlet v1.2.30 UTMR-02 · «Cada cosa al seu lloc» i la Font Única.
 * La sincronia amb la Font Única tornava cada Etiqueta de Sistema al món de la SSOT en muntar la
 * pàgina o canviar de llengua, i el desat següent esborrava el «⇄ Canvia de món».
 * UTMR-04 (el joc llig l'àmbit 'notes' i no el del Bloc de Notes) queda retingut: activar-lo desaria
 * les categories de la persona a la partida, en una clau comuna del dispositiu que no es purga en
 * eixir. És decisió de privacitat del Mestre o de MarIA.
 */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from '../../app/contexts/RouterContext';
import { UIActionsContext, UIContext } from '../../app/contexts/objectesDeContext.js';
import { delVal, getVal } from '../../config/storage.js';
import {
  _reiniciaFontUnicaTaxonomia,
  etiquetesVivesDelSistema,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import JocCadaCosaAlSeuLlocPage from './JocCadaCosaAlSeuLlocPage.jsx';
import {
  CLAU_STORAGE_JOC_BASE,
  LLAVOR_RAPIDA_JOC,
  canviaTroncConcepte,
  creaEstatInicialJoc,
  desaEstatJoc,
  desfesUltimaAccio,
  mutarRolConcepte,
  sincronitzaConceptesAmbFontUnica,
} from './jocCadaCosaModel.js';

const UI_ACTIONS_FIXTURE = { resolveAsset: (x) => x };

const fontViva = (idioma) => ({
  etiquetesSistema: etiquetesVivesDelSistema(idioma),
  categoriesUsuari: [],
  etiquetesUsuari: [],
});
const troncDe = (conceptes, id) => conceptes.find((c) => c.id === id)?.troncId;

function arbre(language) {
  return (
    <MemoryRouter initialEntries={['/cada-cosa-al-seu-lloc']}>
      <UIActionsContext.Provider value={UI_ACTIONS_FIXTURE}>
        <UIContext.Provider value={{ language, themeMode: 'light', externalConfig: {} }}>
          <JocCadaCosaAlSeuLlocPage />
        </UIContext.Provider>
      </UIActionsContext.Provider>
    </MemoryRouter>
  );
}

/* Les cistelles de la Carta a la Mà, agrupades per món (TRONCS_MONS_2: Natura primer, TIC després). */
function caixaDelMon(container, index) {
  return container.querySelectorAll('.sdp-joc-lloc__mon-caixa')[index];
}

beforeEach(() => {
  delVal(CLAU_STORAGE_JOC_BASE);
  _reiniciaFontUnicaTaxonomia();
});

afterEach(() => {
  cleanup();
  delVal(CLAU_STORAGE_JOC_BASE);
  _reiniciaFontUnicaTaxonomia();
});

describe('Gauntlet v1.2.30 UTMR-02 · la sincronia amb la Font Única no desfà «Canvia de món»', () => {
  test('el món triat a mà resistix la sincronia en totes dues llengües, i el text sí que es tradueix', () => {
    const inicial = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC);
    expect(troncDe(sincronitzaConceptesAmbFontUnica(inicial.conceptes, fontViva('ca'), 'ca'), 'disseny')).toBe('tic');

    const mogut = canviaTroncConcepte(inicial, 'disseny', 'natura-i-patrimoni');
    const ca = sincronitzaConceptesAmbFontUnica(mogut.conceptes, fontViva('ca'), 'ca');
    const es = sincronitzaConceptesAmbFontUnica(ca, fontViva('es'), 'es');
    expect(troncDe(ca, 'disseny')).toBe('natura-i-patrimoni');
    expect(troncDe(es, 'disseny')).toBe('natura-i-patrimoni');
    expect(es.find((c) => c.id === 'disseny').textBase).toBe(
      etiquetesVivesDelSistema('es').find((e) => e.clau === 'Disseny').label
    );
  });

  test('desat i recarregat: la tria torna i el desat següent no la sobreescriu', () => {
    const mogut = canviaTroncConcepte(creaEstatInicialJoc(LLAVOR_RAPIDA_JOC), 'disseny', 'natura-i-patrimoni');
    expect(desaEstatJoc(mogut)).toBeTruthy();

    const recarregat = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC);
    const sincronitzat = { ...recarregat, conceptes: sincronitzaConceptesAmbFontUnica(recarregat.conceptes, fontViva('ca'), 'ca') };
    expect(troncDe(sincronitzat.conceptes, 'disseny')).toBe('natura-i-patrimoni');

    desaEstatJoc(sincronitzat);
    expect(troncDe(getVal(CLAU_STORAGE_JOC_BASE, null).conceptes, 'disseny')).toBe('natura-i-patrimoni');
  });

  test('sense tria de la persona, el món continua venint de la Font Única; desfer la jugada hi torna', () => {
    const inicial = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC);
    const desfasat = inicial.conceptes.map((c) => (c.id === 'disseny' ? { ...c, troncId: 'natura-i-patrimoni' } : c));
    expect(troncDe(sincronitzaConceptesAmbFontUnica(desfasat, fontViva('ca'), 'ca'), 'disseny')).toBe('tic');

    const desfet = desfesUltimaAccio(canviaTroncConcepte(inicial, 'disseny', 'natura-i-patrimoni'));
    expect(troncDe(sincronitzaConceptesAmbFontUnica(desfet.conceptes, fontViva('ca'), 'ca'), 'disseny')).toBe('tic');
  });

  test('mutarRolConcepte amb un món explícit també és tria; sense món, la Font Única mana', () => {
    const inicial = creaEstatInicialJoc(LLAVOR_RAPIDA_JOC);
    const promoguda = mutarRolConcepte(inicial, 'disseny', 'natura-i-patrimoni');
    expect(promoguda.conceptes.find((c) => c.id === 'disseny')).toMatchObject({ rol: 'categoria', troncId: 'natura-i-patrimoni' });
    expect(troncDe(sincronitzaConceptesAmbFontUnica(promoguda.conceptes, fontViva('es'), 'es'), 'disseny')).toBe('natura-i-patrimoni');

    const degradada = mutarRolConcepte(promoguda, 'disseny', 'tic');
    const tornada = mutarRolConcepte(degradada, 'disseny', 'natura-i-patrimoni');
    expect(troncDe(sincronitzaConceptesAmbFontUnica(tornada.conceptes, fontViva('ca'), 'ca'), 'disseny')).toBe('natura-i-patrimoni');

    const senseMon = mutarRolConcepte(inicial, 'eines-digitals');
    expect(senseMon.conceptes.find((c) => c.id === 'eines-digitals').troncTriat).toBeUndefined();
  });

  test('la pàgina: «⇄ Canvia de món» a la Pissarra 2D resistix el canvi de llengua, el desat següent i la recàrrega', () => {
    const { container, rerender, unmount } = render(arbre('ca'));
    expect(within(caixaDelMon(container, 1)).getByRole('button', { name: /🎨 Disseny/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\.\s*📌/ }));
    const node = screen.getByTestId('pissarra-suro-2d').querySelector('[data-concepte-id="disseny"]');
    fireEvent.click(within(node).getByRole('button', { name: /Canvia de món/ }));

    rerender(arbre('es'));
    fireEvent.click(screen.getByRole('tab', { name: /1\.\s*🃏/ }));
    const disseny = within(caixaDelMon(container, 0)).getByRole('button', { name: /🎨/ });
    expect(within(caixaDelMon(container, 1)).queryByRole('button', { name: /🎨/ })).toBeNull();

    // Una jugada qualsevol desa la partida sencera: el món triat ha d'anar dins.
    fireEvent.click(disseny);
    expect(troncDe(getVal(CLAU_STORAGE_JOC_BASE, null).conceptes, 'disseny')).toBe('natura-i-patrimoni');

    unmount();
    const recarrega = render(arbre('ca'));
    expect(within(caixaDelMon(recarrega.container, 0)).getByRole('button', { name: /🎨 Disseny/ })).toBeTruthy();
  });
});
