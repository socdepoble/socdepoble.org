/**
 * Gauntlet v1.2.30 UTMR-05 · Des de T9 (sincronia 1:1 Card↔Pàgina), cada targeta de Sistema del Mur llig
 * l'overlay de taxonomia de la seua pàgina (llig_taxonomia_pagina). Quasi cap pàgina en té, i una resposta
 * buida no quedava enlloc: cada remuntatge del Mur (pestanya, filtre) tornava a llançar una RPC per targeta.
 * Ara la targeta recorda l'absència; la Pàgina la torna a llegir com sempre (Kit M1 F1, «Sense cau negativa»),
 * i el que la Pàgina hi troba és el que pinta la targeta en tornar al Mur. Les mutacions la invaliden.
 */
import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const estat = vi.hoisted(() => ({
  navigate: () => {},
  accions: { t: (_, alternativa) => alternativa, language: 'ca' },
  ui: { externalConfig: null },
  llig: null
}));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => estat.navigate,
  useSearchParams: () => [new URLSearchParams(), () => {}],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: () => {} }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => estat.accions,
  useUIState: () => estat.ui
}));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (capacitat) => capacitat === 'taxonomiaPagines',
  loadPerfilPublic: async () => null,
  lligTaxonomiaPagina: (...args) => estat.llig(...args)
}));

import { TargetaDelMur } from './TargetaDelMur.jsx';
import { oblidaEntitatDelProjecte } from '../../config/navigation.js';
import { FASE, estatArrencada } from '../../hostEstatIntern.js';
import { oblidaTaxonomiaUsuari } from '../../data/taxonomia/oblitTaxonomiaUsuari.js';
import {
  registraOverlayTaxonomiaLocal,
  resetOverlaysTaxonomiaPerTests,
  useTaxonomiaPaginaOverlay
} from '../taxonomia/useTaxonomiaPaginaOverlay.js';

const sistema = (id) => ({ id, isSystem: true, type: 'sistema', title: `Pàgina ${id}`, mainHref: `/${id}`, labels: [{ text: 'Sistema', className: 'sdp-badge-system' }] });
const MUR = Object.freeze(['projecte', 'constitucio', 'roadmap'].map(sistema));
const ambOverlay = (idPagina, etiqueta) => ({
  overlay: { idPagina, categoriesSistema: ['Sistema'], categoriesTematiques: [], etiquetes: [etiqueta], geografia: {}, mencions: [], versio: 1 }
});

const pintaMur = () => render(<>{MUR.map((item) => <TargetaDelMur key={item.id} item={item} />)}</>);
const pintaTargeta = (id) => render(<TargetaDelMur item={MUR.find((item) => item.id === id)} />);
function PaginaSonda({ idPagina }) {
  const ov = useTaxonomiaPaginaOverlay(idPagina, null);
  return <output>{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
}
const reposa = () => act(async () => { await Promise.resolve(); });

beforeEach(() => {
  resetOverlaysTaxonomiaPerTests();
  estatArrencada.fase = FASE.SEGELLAT;
  estat.llig = vi.fn(async () => null);
});
afterEach(() => {
  cleanup();
  resetOverlaysTaxonomiaPerTests();
  oblidaEntitatDelProjecte();
});

describe('UTMR-05 · les targetes de Sistema del Mur no repetixen la lectura d’un overlay absent', () => {
  test('remuntar el Mur no torna a llançar cap llig_taxonomia_pagina per a pàgines sense overlay', async () => {
    const primer = pintaMur();
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(MUR.length));
    await reposa();
    expect(estat.llig.mock.calls.map(([id]) => id).sort()).toEqual(['page/constitucio', 'page/projecte', 'page/roadmap']);
    primer.unmount();

    for (let i = 0; i < 3; i += 1) {
      const altra = pintaMur();
      await reposa();
      altra.unmount();
    }
    expect(estat.llig).toHaveBeenCalledTimes(MUR.length);
  });

  test('la Pàgina torna a llegir (sense cau negativa) i la targeta pinta, sense cap RPC més, el que la Pàgina hi troba', async () => {
    const mur = pintaMur();
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(MUR.length));
    await reposa();
    mur.unmount();

    estat.llig.mockImplementation(async (id) => (id === 'page/projecte' ? ambOverlay(id, 'EtiquetaPublicadaUtmr05') : null));
    const pagina = render(<PaginaSonda idPagina="page/projecte" />);
    await waitFor(() => expect(pagina.container.textContent).toBe('EtiquetaPublicadaUtmr05'));
    expect(estat.llig).toHaveBeenCalledTimes(MUR.length + 1);
    pagina.unmount();

    const targeta = pintaTargeta('projecte');
    await reposa();
    expect(targeta.container.textContent).toContain('EtiquetaPublicadaUtmr05');
    expect(estat.llig).toHaveBeenCalledTimes(MUR.length + 1);
  });

  test('un desat de taxonomia i l’oblit en tancar sessió invaliden l’absència recordada', async () => {
    const primer = pintaTargeta('projecte');
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(1));
    await reposa();

    // La targeta muntada escolta la mutació i torna a llegir.
    estat.llig.mockImplementation(async (id) => ambOverlay(id, 'DesadaAraUtmr05'));
    act(() => { registraOverlayTaxonomiaLocal('page/projecte', null); });
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(primer.container.textContent).toContain('DesadaAraUtmr05'));
    primer.unmount();

    // Una absència nova, i l'oblit de sessió la buida: el muntatge següent pregunta.
    estat.llig.mockImplementation(async () => null);
    act(() => { registraOverlayTaxonomiaLocal('page/projecte', null); });
    const segon = pintaTargeta('projecte');
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(3));
    await reposa();
    segon.unmount();
    act(() => { oblidaTaxonomiaUsuari('qualsevol'); });
    pintaTargeta('projecte');
    await waitFor(() => expect(estat.llig).toHaveBeenCalledTimes(4));
  });
});
