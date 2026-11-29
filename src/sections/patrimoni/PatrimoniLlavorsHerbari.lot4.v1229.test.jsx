import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from '../../app/contexts/RouterContext.jsx';
import BlocToxicitatBotanica from './BlocToxicitatBotanica.jsx';
import { triaPortadaBotanicaColor } from './portadaBotanicaColor.js';
import CalendariAgricolaPageSection from './CalendariAgricolaPageSection.jsx';

vi.mock('../../app/contexts/UIContext.jsx', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ language: 'ca', t: (_k, fb) => fb }),
  useUIActionsOpcional: () => ({ language: 'ca', t: (_k, fb) => fb }),
  useUIStateOpcional: () => ({ language: 'ca' }),
}));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
vi.mock('../../components/universal/UniversalPage.jsx', () => ({
  UniversalPage: ({ title, subtitle, children }) => (
    <article>
      <header className="page-title">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>
      {children}
    </article>
  ),
}));

afterEach(cleanup);

describe('Lot 4 v1.2.29 · IDEA-456 (Llavors i Herbari serens, portades en color i /page/calendari-agricola)', () => {
  test('BlocToxicitatBotanica renderitza nota serena sense cap emoji ⚠️ ni ☠️', () => {
    const estudi = {
      seguretat_i_toxicitat: {
        nivell: 'moderada_per_organ',
        alerta_destacada_val: 'Fulles i tiges verdes no comestibles.',
        organs_toxics: ['fulles', 'tiges'],
      },
    };
    const { container } = render(<BlocToxicitatBotanica estudi={estudi} llengua="ca" />);
    const bloc = container.querySelector('.sdp-botanica-toxicitat');
    expect(bloc).not.toBeNull();
    expect(bloc.textContent).not.toContain('⚠️');
    expect(bloc.textContent).not.toContain('☠️');
    expect(bloc.querySelector('.sdp-botanica-toxicitat__icona')).toBeNull();
    expect(bloc.querySelector('h4')?.textContent).toContain('Nota botànica');
  });

  test('triaPortadaBotanicaColor prioritza fotografia real en color sobre làmina monocroma', () => {
    const fotos = [
      { vista: 'lamina', file_title: 'Botanical_illustration_plate.jpg', url_thumb_640: '/lamina-bw.jpg' },
      { vista: 'fruit_llavor', file_title: 'Tomaca_valenciana_masclet.jpg', url_thumb_640: '/tomaca-color.jpg' },
    ];
    expect(triaPortadaBotanicaColor({ fotos, fallbackUrl: '/fallback.webp' })).toBe('/tomaca-color.jpg');
  });

  test('/page/calendari-agricola pinta la seua pròpia UniversalPage neta sense el títol del Banc de Llavors', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/page/calendari-agricola">
        <Routes>
          <Route path="/page/calendari-agricola" element={<CalendariAgricolaPageSection />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: /Calendari agrícola/i })).toBeTruthy();
    expect(container.textContent).not.toContain('Tres catàlegs de varietats tradicionals');
    expect(container.querySelector('.sdp-alerta')).toBeNull();
  });
});
