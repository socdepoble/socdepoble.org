// @vitest-environment node
/* Entrada (/registre) · qualitat: ESLint amb la configuració del projecte i
   zero missatges (l'equivalent de --max-warnings=0) sobre els fitxers que ha
   tocat la recuperació de contrasenya (R, Onada 3, 261003). El cens és
   explícit: qui toque un altre fitxer de l'entrada l'afig a la llista, mai el
   silencia. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const ARREL = process.cwd();
const CENS = Object.freeze([
  'src/sections/onboarding/qualitat.test.js',
  'src/sections/onboarding/RecuperacioSteps.jsx',
  'src/sections/onboarding/OnboardingSteps.jsx',
  'src/sections/onboarding/OnboardingSection.jsx',
  'src/sections/onboarding/OnboardingSection.marc.test.jsx',
  'src/sections/onboarding/OnboardingSection.recuperacio.test.jsx',
  'src/sections/onboarding/onboardingModel.js',
  'src/app/contexts/SessionContext.jsx',
  'src/app/contexts/SessionContext.test.jsx',
  /* Gauntlet 261016_1530 (Bloc 3.6.4; F66) · L'entrada pilot local. */
  'src/sections/onboarding/OnboardingSection.pilot.test.jsx',
  'src/app/App.entradaPilot.test.jsx',
  'src/data/sessioPilot.js',
  'src/data/sessioPilot.test.js',
  'src/data/sessionService.pilot.test.js',
  'src/data/identitat.js',
  'src/data/sessionService.js',
  /* Fase D (261020, tasca 1) · L'entrada amb Apple i Google a l'app nativa. */
  'src/sections/onboarding/EntradaNativa.jsx',
  'src/sections/onboarding/LogotipsDeMarca.jsx',
  'src/sections/onboarding/fluxEntradaNativa.js',
  'src/sections/onboarding/fluxEntradaNativa.test.js',
  'src/sections/onboarding/OnboardingSection.nativa.test.jsx',
  /* Fase D (261020, revisió) · El pany de la fase 1 amb el registre de veres. */
  'src/sections/onboarding/OnboardingSection.nativa.registre.test.jsx',
  'src/config/entradaNativa.js',
  'src/config/entradaNativa.test.js',
  'src/data/supabase/auth.testimoni.test.js',
  /* Gauntlet 261025_0545 (TE-01) · /registre en la llengua triada. */
  'src/sections/onboarding/OnboardingSection.idioma.test.jsx',
  /* P1-68 (pla 261028_1526, §3.8.2.3) · L'@usuari i el poble, a /registre i a la fitxa. */
  'src/sections/onboarding/IdentitatAlPoble.jsx',
  'src/sections/onboarding/CampsDIdentitatALAlta.jsx',
  'src/sections/onboarding/IdentitatAlPoble.test.jsx',
  'src/sections/onboarding/OnboardingSection.usuari.test.jsx',
  'src/sections/onboarding/onboardingModel.username.test.js',
  /* P0-114 Escut 1 (Onada R32.13) · Detector lineal O(n) i orientació OAuth WebView en 5 llengües. */
  'src/utils/navegadorIncrustat.js',
  'src/utils/navegadorIncrustat.r32_13.test.jsx',
  'src/sections/onboarding/detectaWebViewInApp.js',
  'src/sections/onboarding/textosEscutWebview.js',
  'src/sections/onboarding/OnboardingSection.webview.r32_5.test.jsx',
  'src/sections/onboarding/textosEscutWebview.r32_7.test.js',
  /* ENT-01 i ENT-08 (v1.2.25) · Els errors de l'entrada amb Google en 5 llengües. */
  'src/sections/onboarding/i18nOnboardingExtra.js',
  /* K19-CL-R6.2-04/05 (v1.2.27) · El focus al primer camp invàlid i la regió viva dels avisos. */
  'src/sections/onboarding/OnboardingSteps.focusIRegioViva.test.jsx'
]);

describe('el cens', () => {
  test('tots els fitxers del cens existixen', () => {
    for (const fitxer of CENS) expect(existsSync(path.join(ARREL, fitxer)), fitxer).toBe(true);
  });
});

describe('ESLint', () => {
  test('zero missatges, avisos inclosos, a tots els fitxers del cens', async () => {
    const eslint = new ESLint({ cwd: ARREL });
    const resultats = await eslint.lintFiles(CENS.map((f) => path.join(ARREL, f)));
    const missatges = resultats.flatMap((r) => r.messages.map((m) => `${path.relative(ARREL, r.filePath)}:${m.line} [${m.ruleId}] ${m.message}`));
    expect(resultats).toHaveLength(CENS.length);
    expect(missatges).toEqual([]);
    // Sonda: la configuració del projecte és activa (un avís és un error amb --max-warnings=0).
    const [sonda] = await eslint.lintText('const sobrant = 1;', { filePath: path.join(ARREL, 'src/sections/onboarding/sonda.js') });
    expect(sonda.messages.map((m) => m.ruleId)).toEqual(['no-unused-vars', 'eol-last']);
  }, 120000);
});
