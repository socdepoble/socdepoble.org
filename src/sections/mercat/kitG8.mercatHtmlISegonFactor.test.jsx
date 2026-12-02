import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import '../../../tests/helpers/diccionaris.js';

const MOSTRA_IDIOMA = {
  ca: 'Tanca la sessió',
  es: 'Cerrar sesión',
  en: 'Log out',
  eu: 'Itxi saioa',
  gl: 'Pechar sesión',
};

const mocks = vi.hoisted(() => ({
  idioma: 'ca',
  t: (clau, reserva) => reserva ?? clau,
  llista: vi.fn(),
  inscriu: vi.fn(),
  repta: vi.fn(),
  verifica: vi.fn(),
  retira: vi.fn(),
  sessio: { nivell: 'aal1', esSuperadmin: true, calSegonFactor: true, currentUser: { id: 'usr-g8' }, generacio: 1 },
}));

vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children),
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: mocks.t, language: mocks.idioma }),
  useUIActionsOpcional: () => ({ t: mocks.t, language: mocks.idioma }),
  useUIState: () => ({ externalConfig: {} }),
  useUIStateOpcional: () => ({ externalConfig: {} }),
}));
vi.mock('../../app/contexts/CoreContentContext', () => ({
  useCoreContent: () => ({ status: 'ready', towns: [] }),
}));
vi.mock('../../hooks/useEntitatDelProjecte.js', () => ({
  useEntitatDelProjecte: () => null,
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  useSession: () => mocks.sessio,
}));
vi.mock('../../data/backendPort.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    teCapacitat: (cap) => cap === 'segonFactor',
    llistaFactors: (...args) => mocks.llista(...args),
    inscriuFactor: (...args) => mocks.inscriu(...args),
    reptaFactor: (...args) => mocks.repta(...args),
    verificaFactor: (...args) => mocks.verifica(...args),
    retiraFactor: (...args) => mocks.retira(...args),
  };
});

import { createTranslator } from '../../config/i18n.js';
import { senseHtmlReal } from './etiquetesMercat.js';
import { propsDeTargetaDeProducte } from './targetaDeProducte.js';
import { TargetaDelMercat } from './TargetaDelMercat.jsx';
import { buildMercatDetailSectionMeta } from '../detail/detailSectionMeta.jsx';
import { paginaDElement } from '../detail/elementDeSeccio.js';
import { TargetaDelMur } from '../mur/TargetaDelMur.jsx';
import { SegonFactor } from '../admin/SegonFactor.jsx';
import { APPS_SEGON_FACTOR, textosSegonFactor } from '../admin/i18nSegonFactor.js';

beforeEach(() => {
  mocks.idioma = 'ca';
  mocks.t = (clau, reserva) => (clau === 'section.xat.ajustos.tancaSessio' ? MOSTRA_IDIOMA.ca : (reserva ?? clau));
  mocks.llista.mockReset().mockResolvedValue([]);
  mocks.inscriu.mockReset().mockResolvedValue({
    id: 'f-g8',
    qr: 'data:image/svg+xml;utf-8,<svg></svg>',
    secret: 'SECRETG82FA123456',
    uri: 'otpauth://totp/socdepoble-g8',
  });
  mocks.repta.mockReset().mockResolvedValue({ repteId: 'r-g8', caduca: null });
  mocks.verifica.mockReset().mockResolvedValue({ nivell: 'aal2' });
  mocks.retira.mockReset().mockResolvedValue({});
});

afterEach(() => {
  cleanup();
});

describe('KIT_G8 · P0-MERCAT-HTML-CRU-I-SLUG-TAG tancament complet', () => {
  test('senseHtmlReal neteja etiquetes HTML reals i conserva expressions legítimes en temps lineal O(n)', () => {
    expect(senseHtmlReal('<h3>Informació</h3><p>Oli <strong>verge</strong></p><table><tr><td>900 kcal</td></tr></table>'))
      .toBe('Informació Oli verge 900 kcal');
    expect(senseHtmlReal('Feta al <poble>')).toBe('Feta al <poble>');
    expect(senseHtmlReal('Cotó & tinta')).toBe('Cotó & tinta');
    expect(senseHtmlReal('Preu < 5 € i > 2 €')).toBe('Preu < 5 € i > 2 €');

    const t0 = performance.now();
    const resultat = senseHtmlReal('<'.repeat(400_000));
    expect(resultat.length).toBe(400_000);
    expect(performance.now() - t0).toBeLessThan(250);
  });

  test('Mercat (Card, TargetaDelMur i Detall) mai pinta HTML cru, item.id tècnic ni slugs crus', () => {
    const producteCru = {
      id: 'oli-de-la-torre-verge-extra-250-ml-botella-de-vidre',
      type: 'product',
      title: 'Oli de La Torre',
      subtitle: '<p>Collita <strong>tardor</strong></p>',
      lead: '<h3>Oli d’oliva</h3><p>Primera premsada &amp; freda</p>',
      description: '<table><tr><td>Energia</td><td>3700 kJ</td></tr></table>',
      summary: '<p>Resum de mostra</p>',
      category_slug: 'alimentacio',
      tag: 'oli-verge-extra',
      price: '12.50€',
      created_at: '2026-11-12T10:00:00Z',
    };

    const propsCard = propsDeTargetaDeProducte(producteCru, mocks.t, { idioma: 'ca' });
    expect(propsCard.body).toBe('Oli d’oliva Primera premsada & freda');
    expect(propsCard.subtitle).toBe('Collita tardor');
    expect(propsCard.body).not.toMatch(/<\/?[a-z]/i);
    expect(propsCard.subtitle).not.toMatch(/<\/?[a-z]/i);

    const { container: cardMercat } = render(<TargetaDelMercat item={producteCru} />);
    expect(cardMercat.textContent).not.toContain(producteCru.id);
    expect(cardMercat.textContent).not.toMatch(/<h3>|<strong>|<table>/i);
    expect(cardMercat.textContent).toContain('Alimentació');
    expect(cardMercat.textContent).toContain('Oli Verge Extra');
    cleanup();

    const meta = buildMercatDetailSectionMeta({ marketItems: [producteCru], t: mocks.t });
    expect(meta.getSubtitle({ ...producteCru, subtitle: '' })).toBe('Energia 3700 kJ');
    expect(meta.getSubtitle({ ...producteCru, subtitle: '', description: '' })).toBe('Resum de mostra');

    const pagina = paginaDElement(meta, producteCru, { idioma: 'ca', t: mocks.t });
    expect(pagina.subtitle).toBe('Collita tardor');
    expect(pagina.lead).toBe('Oli d’oliva Primera premsada & freda');
    expect(pagina.labels.map((l) => l.text)).not.toContain(producteCru.id);
    expect(pagina.labels.map((l) => l.text)).toContain('Alimentació');
    expect(pagina.labels.map((l) => l.text)).toContain('Oli Verge Extra');

    const fitxaAmbAmbit = {
      id: 'f-mercat-1',
      type: 'product',
      ambit: 'mercat',
      estat: 'disponible',
      title: 'Oli de La Torre',
      dades: { preu: '12 €', categoria: 'Oli' },
      category_slug: 'alimentacio',
      tag: 'oli-verge-extra',
      created_at: '2026-11-12T10:00:00Z',
    };
    const { container: cardMur } = render(<TargetaDelMur item={fitxaAmbAmbit} />);
    const textosEtiquetes = [...cardMur.querySelectorAll('li.sp-card-label')].map((li) => li.textContent);
    expect(textosEtiquetes).toEqual(['Mercat', 'Disponible', 'Alimentació', 'Oli Verge Extra']);
  });
});

describe('KIT_G8 · SegonFactor usabilitat mòbil (320–430 px) i claredat humana en 5 llengües', () => {
  test.each(['ca', 'es', 'en', 'eu', 'gl'])('%s · zero tecnicisme TOTP, consell mòbil, recuperació i aria-label complet', async (idioma) => {
    mocks.idioma = idioma;
    const tr = createTranslator(idioma);
    mocks.t = (clau, reserva) => (clau === 'section.xat.ajustos.tancaSessio' ? MOSTRA_IDIOMA[idioma] : tr(clau, reserva));
    const tx = textosSegonFactor({ language: idioma });

    const { container } = render(<SegonFactor />);
    await screen.findByText(tx.titolSenseFactor);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: tx.botoActiva }));
    });

    expect(container.querySelector('[style]')).toBeNull();
    expect(container.textContent).not.toMatch(/\bTOTP\b/);
    expect(container.textContent).toContain(tx.ajudaMobilPas2);
    expect(container.textContent).toContain(tx.etiquetaClauManual);
    expect(container.textContent).toContain(tx.recuperacioTitol);
    expect(container.textContent).toContain(tx.textRecuperacio);

    const enllacos = within(container.querySelector('ul.sdp-segon-factor__apps')).getAllByRole('link');
    expect(enllacos).toHaveLength(APPS_SEGON_FACTOR.length);
    for (const enllac of enllacos) {
      expect(enllac.getAttribute('aria-label')).toContain(tx.obreFinestraNova);
    }

    const camp = screen.getByLabelText(tx.etiquetaCodi);
    expect(camp.getAttribute('placeholder')).toBe('000000');
  });

  test('diferit-segon-factor.css garantix contenció mòbil, dianes >= 44px i zero hex/rgba', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/css/diferit-segon-factor.css'), 'utf8');
    expect(css).toContain('@layer components');
    expect(css).toContain('min-inline-size: 0;');
    expect(css).toContain('@media (max-width: 480px)');
    expect(css).toContain('min-block-size: max(var(--sdp-touch), 44px);');
    expect(css).toContain('touch-action: manipulation;');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}|rgba?\(/);
  });
});
