import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  google: vi.fn(),
  lang: 'ca',
}));

vi.mock('../../app/contexts/RouterContext', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}));
vi.mock('../../components/universal/UniversalPage', () => ({
  UniversalPage: ({ children }) => <main>{children}</main>,
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: mocks.toast }),
}));
vi.mock('../../app/contexts/SessionContext', () => ({
  useSession: () => ({
    currentUser: null,
    registerWithPassword: vi.fn(),
    loginWithPassword: vi.fn(),
    loginWithGoogle: mocks.google,
  }),
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIState: () => ({
    externalConfig: { tenantId: '00000000-0000-4000-8000-000000000000' },
    language: mocks.lang,
    llenguaDelText: mocks.lang,
  }),
}));

import OnboardingSection from './OnboardingSection.jsx';
import { EntradaNativa } from './EntradaNativa.jsx';
import { textosOnboardingExtra } from './i18nOnboardingExtra.js';
import { textosEscutWebview } from './textosEscutWebview.js';

describe('KIT_G2 · G2-4 fallback 1-clic a correu en error social', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.toast.mockReset();
    mocks.google.mockReset();
    mocks.lang = 'ca';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test('quan falla Google web, mostra fallback 1-clic fora de role="alert" i porta el focus a #reg-email', async () => {
    vi.useFakeTimers();
    mocks.google.mockRejectedValue(new TypeError('Load failed'));
    render(<OnboardingSection />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Entrar amb Google' }));
    });

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toBe(textosOnboardingExtra('ca').googleServidorInabastable);

    const etiquetaFallback = textosEscutWebview('ca').botoCorreu;
    const botoFallback = screen.getByRole('button', { name: etiquetaFallback });
    expect(alerta.contains(botoFallback)).toBe(false);

    const regEmail = document.getElementById('reg-email');
    expect(regEmail).not.toBeNull();
    regEmail.scrollIntoView = vi.fn();

    await act(async () => {
      fireEvent.click(botoFallback);
      vi.runAllTimers();
    });

    expect(regEmail.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    expect(document.activeElement).toBe(regEmail);
  });

  test('EntradaNativa mostra fallback 1-clic només davant d’error real i invoca onObreCorreu', () => {
    const onObreCorreu = vi.fn();
    const { rerender } = render(
      <EntradaNativa
        proveidors={['google']}
        t={(clau) => clau}
        error={{ to: 'avis', text: 'Avís no bloquejant' }}
        onEntra={vi.fn()}
        onObreCorreu={onObreCorreu}
        etiquetaCorreu="Continuar amb correu"
      />
    );

    expect(screen.queryByRole('button', { name: 'Continuar amb correu' })).toBeNull();

    rerender(
      <EntradaNativa
        proveidors={['google']}
        t={(clau) => clau}
        error={{ to: 'error', text: 'No ha funcionat' }}
        onEntra={vi.fn()}
        onObreCorreu={onObreCorreu}
        etiquetaCorreu="Continuar amb correu"
      />
    );

    const boto = screen.getByRole('button', { name: 'Continuar amb correu' });
    fireEvent.click(boto);
    expect(onObreCorreu).toHaveBeenCalledTimes(1);
  });
});
