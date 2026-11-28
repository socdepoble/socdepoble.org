/* v1.2.28 · VER-9 (Onada 2; informe_ver9_caca_fantasmes_v1228.md §1.4, §1.5 i §4.2) ·
   Una sola regla de l'adreça pública d'una identitat (navigation.js ·
   rutaPublicaDePerfil), a la qual deleguen rutaDAutoria,
   rutaDePerfilPublicDAutor, objecteDePerfil, objecteDeRutaDePerfil i
   resolveItemPath; metadadesDePerfil.js només hi afig la clau pública validada. */
import { afterEach, describe, expect, test } from 'vitest';
import {
  RUTA_FITXA_IAIA, RUTA_PERFIL_PROJECTE, RUTES_CANONIQUES, objecteDePerfil, objecteDeRutaDePerfil, oblidaEntitatDelProjecte,
  registraEntitatDelProjecte, resolveItemPath, rutaDAutoria, rutaDePerfilDAutor, rutaDePerfilPublicDAutor, rutaPublicaDePerfil
} from './navigation.js';
import { rutaPublicaDePerfil as rutaPublicaDeLaFitxa } from './metadadesDePerfil.js';
import { DEFAULT_AUTHOR, esRutaDelProjecte, rutaDAutorSegura } from '../components/universal/UniversalUtils.js';
import { ENTITAT_PILOT_ID, ENTITAT_RENTONAR_SLUG, IAIA_ID, PERSONA_PILOT } from '../data/identitatsSeed.js';

const UUID_SDP = 'a240e870-4aef-4d92-b138-e8b4e2f2123a';
const UUID_RENTONAR = 'b2c87505-53b1-4108-902f-2313e77b9968';
const UUID_JAVI = 'c7cc745b-2c54-4739-b9c1-add751aac3c4';
const UUID_ALTRE = '77777777-7777-4777-8777-777777777777';

afterEach(() => oblidaEntitatDelProjecte());

describe('VER-9 · Onada 2.1 · font única', () => {
  test('RUTA_PERFIL_PROJECTE i DEFAULT_AUTHOR.href són la ruta neta /socdepoble', () => {
    expect(RUTA_PERFIL_PROJECTE).toBe('/socdepoble');
    expect(RUTA_PERFIL_PROJECTE).toBe(RUTES_CANONIQUES.socdepoble);
    expect(DEFAULT_AUTHOR.href).toBe(RUTA_PERFIL_PROJECTE);
  });

  test.each(['/socdepoble', '/empresa/socdepoble', '/entitats/socdepoble', '/projecte'])(
    'esRutaDelProjecte reconeix %s (la neta, els àlies d’abans i /projecte)', (ruta) => {
      expect(esRutaDelProjecte(ruta)).toBe(true);
      expect(rutaDAutorSegura(ruta)).toBe('/socdepoble');
    });

  test.each(['/rentonar', '/empresa/olidelatorre', '/socdepoble/x', '', null, '/grup/socdepoble'])(
    'esRutaDelProjecte no reconeix %s', (ruta) => {
      expect(esRutaDelProjecte(ruta)).toBe(false);
    });
});

describe('VER-9 · Onada 2.1 · rutaPublicaDePerfil i qui hi delega', () => {
  test.each([
    [{ tipus: 'entitat', id: ENTITAT_PILOT_ID }, '/socdepoble'],
    [{ tipus: 'entitat', id: 'soc-de-poble_official' }, '/socdepoble'],
    [{ tipus: 'entitat', id: UUID_SDP }, '/socdepoble'],
    [{ tipus: 'grup', id: ENTITAT_RENTONAR_SLUG }, '/rentonar'],
    [{ tipus: 'grup', id: UUID_RENTONAR }, '/rentonar'],
    [{ tipus: 'entitat', id: UUID_RENTONAR }, '/rentonar'],
    [{ tipus: 'persona', id: PERSONA_PILOT.id }, '/javillinares'],
    [{ tipus: 'persona', id: UUID_JAVI }, '/javillinares'],
    [{ tipus: 'ia', id: IAIA_ID }, RUTA_FITXA_IAIA],
    [{ tipus: 'persona', id: UUID_ALTRE }, `/gent/${UUID_ALTRE}`],
    [{ tipus: 'entitat', id: UUID_ALTRE }, `/empresa/${UUID_ALTRE}`],
    [{ tipus: 'grup', id: UUID_ALTRE }, `/grup/${UUID_ALTRE}`],
    [{ tipus: 'ajuntament', id: UUID_ALTRE }, `/ajuntament/${UUID_ALTRE}`],
    [{ tipus: 'ia', id: 'agent-x' }, '/perfil/agent-x'],
    /* Una persona o un grup amb un id que és àlies d'una altra identitat no la suplanta. */
    [{ tipus: 'persona', id: ENTITAT_PILOT_ID }, `/gent/${ENTITAT_PILOT_ID}`],
    [{ tipus: 'grup', id: ENTITAT_PILOT_ID }, `/grup/${ENTITAT_PILOT_ID}`],
    [{ tipus: 'persona', id: IAIA_ID }, `/gent/${IAIA_ID}`]
  ])('%o → %s, igual per a rutaDAutoria i per a la fitxa', (perfil, ruta) => {
    expect(rutaPublicaDePerfil(perfil)).toBe(ruta);
    expect(rutaDAutoria(perfil)).toBe(ruta);
    expect(rutaPublicaDeLaFitxa(perfil)).toBe(ruta);
  });

  test('sense id, cap ruta', () => {
    expect(rutaPublicaDePerfil(null)).toBeNull();
    expect(rutaPublicaDePerfil({ tipus: 'persona' })).toBeNull();
    expect(rutaDAutoria({ tipus: 'entitat', id: '' })).toBeNull();
  });

  test('l’entitat pilot sense tipus declarat: la boina la reconeix per id', () => {
    expect(rutaDAutoria({ id: ENTITAT_PILOT_ID })).toBe('/socdepoble');
  });

  test('un UUID remot registrat pel slug (sense declarar) porta la boina a /socdepoble, mai l’adreça canònica', () => {
    const remot = { tipus: 'entitat', id: UUID_ALTRE, slug: 'socdepoble' };
    expect(registraEntitatDelProjecte(remot)).toBe(true);
    expect(rutaDAutoria({ tipus: 'entitat', id: UUID_ALTRE })).toBe('/socdepoble');
    /* Revisió adversarial del Gauntlet 261016 (encàrrec C): un slug no dona cap URL canònica creuada. */
    expect(rutaPublicaDePerfil(remot)).toBe(`/empresa/${UUID_ALTRE}`);
    expect(rutaPublicaDeLaFitxa(remot)).toBe(`/empresa/${UUID_ALTRE}`);
  });

  test('la fitxa amb slug que pot ser clau conserva /empresa/<slug>; la clau és la de qui l’ha validada', () => {
    expect(rutaPublicaDeLaFitxa({ tipus: 'entitat', id: UUID_ALTRE, slug: 'forn' })).toBe('/empresa/forn');
    expect(rutaPublicaDePerfil({ tipus: 'entitat', id: UUID_ALTRE, slug: 'forn' })).toBe(`/empresa/${UUID_ALTRE}`);
    expect(rutaPublicaDePerfil({ tipus: 'entitat', id: UUID_ALTRE }, 'forn')).toBe('/empresa/forn');
  });

  test('rutaDePerfilPublicDAutor (Mercat) i rutaDePerfilDAutor (Mur) són la mateixa regla', () => {
    for (const item of [
      { author_org_id: ENTITAT_PILOT_ID }, { authorOrgId: UUID_RENTONAR }, { author_entity_id: 'soc-de-poble_official' },
      { ownerUserId: PERSONA_PILOT.id }, { author_id: 'javillinares' }, { author_user_id: UUID_ALTRE }, {}
    ]) {
      expect(rutaDePerfilPublicDAutor(item), JSON.stringify(item)).toBe(rutaDePerfilDAutor(item));
    }
    expect(rutaDePerfilPublicDAutor({ author_entity_id: 'soc-de-poble_official' })).toBe('/socdepoble');
    expect(rutaDePerfilPublicDAutor({ author_id: 'javillinares' })).toBe('/javillinares');
  });

  test('objecteDePerfil porta la ruta pública, i les ajuntaments la seua família', () => {
    expect(objecteDePerfil({ tipus: 'entitat', id: ENTITAT_PILOT_ID, nom: 'Sóc de Poble' })).toMatchObject({ ruta: '/socdepoble', projecte: true });
    expect(objecteDePerfil({ tipus: 'grup', id: ENTITAT_RENTONAR_SLUG }).ruta).toBe('/rentonar');
    expect(objecteDePerfil({ tipus: 'persona', id: PERSONA_PILOT.id }).ruta).toBe('/javillinares');
    expect(objecteDePerfil({ tipus: 'ia', id: IAIA_ID }).ruta).toBe('/iaia');
    expect(objecteDePerfil({ tipus: 'entitat', kind: 'city_hall', id: UUID_ALTRE }).ruta).toBe(`/ajuntament/${UUID_ALTRE}`);
  });

  test('objecteDeRutaDePerfil entén les rutes netes i l’àlies /entitats/', () => {
    expect(objecteDeRutaDePerfil('/socdepoble')).toMatchObject({ tipus: 'entitat', id: ENTITAT_PILOT_ID, ruta: '/socdepoble' });
    expect(objecteDeRutaDePerfil('/rentonar')).toMatchObject({ tipus: 'grup', id: ENTITAT_RENTONAR_SLUG, ruta: '/rentonar' });
    expect(objecteDeRutaDePerfil('/javillinares')).toMatchObject({ tipus: 'persona', id: PERSONA_PILOT.id, ruta: '/javillinares' });
    expect(objecteDeRutaDePerfil('/iaia')).toMatchObject({ tipus: 'ia', id: IAIA_ID, ruta: '/iaia' });
    expect(objecteDeRutaDePerfil('/empresa/socdepoble')).toMatchObject({ tipus: 'entitat', ruta: '/socdepoble' });
    expect(objecteDeRutaDePerfil(`/entitats/${UUID_ALTRE}`)).toMatchObject({ tipus: 'entitat', id: UUID_ALTRE, ruta: `/empresa/${UUID_ALTRE}` });
    expect(objecteDeRutaDePerfil('/projecte')).toBeNull();
  });

  test('resolveItemPath delega a la regla única per a cada tipus de perfil', () => {
    expect(resolveItemPath({ type: 'organization', id: ENTITAT_PILOT_ID })).toBe('/socdepoble');
    expect(resolveItemPath({ type: 'group', id: UUID_RENTONAR })).toBe('/rentonar');
    expect(resolveItemPath({ type: 'person', id: PERSONA_PILOT.id })).toBe('/javillinares');
    expect(resolveItemPath({ type: 'gent', id: UUID_ALTRE })).toBe(`/gent/${UUID_ALTRE}`);
    expect(resolveItemPath({ type: 'empresa', id: UUID_ALTRE })).toBe(`/empresa/${UUID_ALTRE}`);
    expect(resolveItemPath({ type: 'townhall', id: UUID_ALTRE })).toBe(`/ajuntament/${UUID_ALTRE}`);
    expect(resolveItemPath({ type: 'grup', id: 'a/b' })).toBe('/grup/a%2Fb');
    expect(resolveItemPath({ type: 'constructor', id: 'x' })).toBeNull();
  });

  test('cap tipus ni cap clau no fa emetre l’àlies /entitats/', () => {
    for (const tipus of ['persona', 'entitat', 'empresa', 'grup', 'ia', 'ajuntament', 'city_hall', '', undefined]) {
      for (const id of [ENTITAT_PILOT_ID, UUID_SDP, UUID_RENTONAR, IAIA_ID, UUID_ALTRE, 'x']) {
        expect(String(rutaPublicaDePerfil({ tipus, id }))).not.toMatch(/^\/entitats\//);
      }
    }
  });
});
