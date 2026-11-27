/* K19-CL-R6.2-04/05 (v1.2.27) · Entrar i Crear compte, per a qui no veu la
   pantalla.
   04 · Quan la validació falla, el focus va al primer camp invàlid (el que
   porta aria-invalid="true"): allí el lector llig l'error, que el camp enllaça
   amb aria-describedby. Abans el focus es quedava al botó d'enviar i l'error no
   s'anunciava enlloc.
   05 · Els avisos de to «avis» (massa intents, servidor inabastable, correu
   pendent) apareixen dins d'una regió viva que ja hi era abans de l'avís: una
   regió que naix amb el text no s'anuncia. Els errors de to «error» continuen
   sent role="alert", fora d'eixa regió (cap doble lectura).
   Els correus són inventats. */
import { cleanup, fireEvent, render as pintaSol, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext.jsx';
import { RegistrationStep } from './OnboardingSteps.jsx';
import { CODI_ENTRADA } from '../../data/errorsBackend.js';

afterEach(cleanup);
// UniversalCard (la pastilla de la data) vol un router.
const ambRouter = (node) => <MemoryRouter>{node}</MemoryRouter>;

function pinta({ modeInicial, error = '', codiError = null } = {}) {
  const onLogin = vi.fn(async () => {});
  const onRegister = vi.fn(async () => {});
  const props = { modeInicial, onLogin, onRegister, onClearError: vi.fn() };
  const vista = pintaSol(ambRouter(<RegistrationStep {...props} error={error} codiError={codiError} />));
  const repinta = (extra) => vista.rerender(ambRouter(<RegistrationStep {...props} {...extra} />));
  return { ...vista, onLogin, onRegister, repinta };
}
const escriu = (etiqueta, name, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { name, value } });
/* El focus al botó d'enviar, com quan es toca: el clic envia el formulari. */
const envia = (nomBoto) => {
  const boto = screen.getByRole('button', { name: nomBoto });
  boto.focus();
  fireEvent.click(boto);
};

test('04 · Entrar amb un correu sense arroba: no entra i el focus va al camp del correu', () => {
  const { onLogin } = pinta({ modeInicial: 'entrar' });
  escriu('Correu electrònic', 'email', 'maria-sense-arroba');
  escriu('Contrasenya', 'password', 'contrasenya-de-prova');
  envia('Entrar al compte');
  expect(onLogin).not.toHaveBeenCalled();
  const correu = screen.getByLabelText('Correu electrònic');
  expect(correu.getAttribute('aria-invalid')).toBe('true');
  expect(correu.getAttribute('aria-describedby')).toBe('onboarding-email-error');
  expect(document.activeElement).toBe(correu);
});

test('04 · Entrar sense contrasenya: el focus va a la contrasenya (ControlContrasenya)', () => {
  const { onLogin } = pinta({ modeInicial: 'entrar' });
  escriu('Correu electrònic', 'email', 'maria.prova@example.org');
  envia('Entrar al compte');
  expect(onLogin).not.toHaveBeenCalled();
  const contrasenya = screen.getByLabelText('Contrasenya');
  expect(contrasenya.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(contrasenya);
});

test('04 · Crear compte buit: el focus va al primer camp invàlid, el nom', () => {
  const { onRegister } = pinta({ modeInicial: 'crear' });
  envia('Crear el compte');
  expect(onRegister).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByLabelText('Nom i cognoms'));
});

test('04 · Crear compte sense acceptar la política: el focus va a la casella', () => {
  const { onRegister } = pinta({ modeInicial: 'crear' });
  escriu('Nom i cognoms', 'name', 'Maria Prova');
  escriu('Correu electrònic', 'email', 'maria.prova@example.org');
  escriu('Contrasenya', 'password', 'una-contrasenya-llarga');
  escriu('Confirmar contrasenya', 'confirmPassword', 'una-contrasenya-llarga');
  envia('Crear el compte');
  expect(onRegister).not.toHaveBeenCalled();
  const casella = screen.getByRole('checkbox');
  expect(casella.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(casella);
});

test('04 · Crear compte amb les contrasenyes diferents: el focus va a la confirmació', () => {
  const { onRegister } = pinta({ modeInicial: 'crear' });
  escriu('Nom i cognoms', 'name', 'Maria Prova');
  escriu('Correu electrònic', 'email', 'maria.prova@example.org');
  escriu('Contrasenya', 'password', 'una-contrasenya-llarga');
  escriu('Confirmar contrasenya', 'confirmPassword', 'una-altra-contrasenya');
  fireEvent.click(screen.getByRole('checkbox'));
  envia('Crear el compte');
  expect(onRegister).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByLabelText('Confirmar contrasenya'));
});

const REGIO_VIVA = '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]';
const regionsVivesDAvantpassats = (node) => {
  const regions = [];
  for (let el = node; el; el = el.parentElement) if (el.matches(REGIO_VIVA)) regions.push(el);
  return regions;
};

test.each([
  ['MASSA_INTENTS', CODI_ENTRADA.MASSA_INTENTS, 'Massa intents. Espera uns minuts.'],
  ['SERVIDOR_INABASTABLE', CODI_ENTRADA.SERVIDOR_INABASTABLE, 'El servidor de Sóc de Poble no respon ara mateix.'],
  ['CORREU_PENDENT', CODI_ENTRADA.CORREU_PENDENT, 'Confirma el correu abans d’entrar.']
])('05 · l’avís %s apareix dins d’una regió viva que ja existia abans de l’avís', (_nom, codiError, text) => {
  const { container, repinta } = pinta({ modeInicial: 'entrar' });
  const abans = new Set(container.querySelectorAll(REGIO_VIVA));
  repinta({ error: text, codiError });
  const avis = screen.getByText(text);
  expect(avis.closest('.sdp-alerta').classList.contains('sdp-alerta--avis')).toBe(true);
  const preexistents = regionsVivesDAvantpassats(avis).filter((el) => abans.has(el));
  expect(preexistents.length).toBeGreaterThan(0);
  /* I quan l'avís se'n va, la regió es queda, buida, per al següent. */
  const [regio] = preexistents;
  repinta({ error: '', codiError: null });
  expect(regio.isConnected).toBe(true);
  expect(regio.textContent).toBe('');
});

test('05 · un error de to «error» (credencials) continua sent role="alert", fora de la regió educada', () => {
  const { container, repinta } = pinta({ modeInicial: 'entrar' });
  const abans = new Set(container.querySelectorAll(REGIO_VIVA));
  repinta({ error: 'El correu o la contrasenya no són correctes.', codiError: CODI_ENTRADA.CREDENCIALS });
  const alerta = screen.getByRole('alert');
  expect(alerta.textContent).toContain('El correu o la contrasenya no són correctes.');
  expect(regionsVivesDAvantpassats(alerta).filter((el) => el !== alerta && abans.has(el))).toEqual([]);
});
