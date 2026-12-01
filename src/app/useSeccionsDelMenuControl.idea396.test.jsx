/* v1.2.29 · IDEA-396 + IDEA-397 + Fortificació F3 (Kit M1):
     · de sèrie, i sense la capacitat `modesMenuControl`, el Mode Sóc de Poble (Xat · Mur · Mercat · Pobles; la resta de
       SECTION_ORDER dins de «Sistema»), sense cap crida al port;
     · amb la capacitat, les seccions del mode actiu (el personal triat o, si no, el canònic viu), en el seu ordre;
     · una entrada desconeguda, oculta o repetida no es pinta; Versions i Legal (el peu fix) no hi entren mai;
     · F3a: arrencada en fred (`FASE.ARRENCANT`) espera `host.quanLlest()` perquè la primera visita anònima carregue el mode;
     · F3b: `seccionsDelMode` conserva també les seccions dels grups `'personal'` i `'eines'` sense duplicats;
     · F3c: `lecturaCompartida` i els snapshots separen per `backendScope(externalConfig)`, usen `useSyncExternalStore`
       i s'invaliden en tancar sessió (`oblidaModesMenuEnEixir`).
   Costura final (REV3-CI-01) · La lectura del mode és ara un tros diferit (menuDelMode.js, `sincronitza`; fins al poliment REV3B-CI-MARGE es deia
   useSeccionsDelMenuControl.js, d'ací el nom d'este fitxer)
   que publica identificadors a la fulla estàtica (menuControlActiu.js); la closca els llig amb
   `useSeccionsDelMenuActiu`. La sonda fa el mateix que AppShell + SidebarContent/MobileNav: un efecte que passa
   `(usuariId, externalConfig)` al tros (arguments posicionals, poliment REV3B-CI-MARGE) i la lectura de la fulla. El salt d'import() de la fulla es prova al final
   d'este fitxer i, sobre la closca real, a App.menuControl.idea396.test.jsx.
   Poliment v1.2.29 · NUC-REV-01: la relectura que dispara l'avís (l'eixida) no deixa res a la cau ni a la lectura
   compartida amb la clau de qui ix. NUC-REV-03: una fallada síncrona dins del tros no fa soroll ni deixa cap rebuig sense
   gestionar (el try/catch de `sincronitza`; el segon argument de then, a la fulla, només cobrix l'import()). */
import { useEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  capacitat: false,
  dto: null,
  dtoPerTenant: null,
  falla: false,
  crides: 0,
  quanLlest: vi.fn(async () => {})
}));
vi.mock('../host.js', () => ({
  quanLlest: (...args) => m.quanLlest(...args)
}));
vi.mock('../data/backendPort.js', () => ({
  teCapacitat: (cap) => cap === 'modesMenuControl' && m.capacitat,
  lligModesMenuControl: async (cfg) => {
    m.crides += 1;
    if (m.falla) throw new Error('Sense xarxa');
    if (m.dtoPerTenant) return m.dtoPerTenant(cfg);
    return m.dto;
  }
}));
import { FASE, estatArrencada } from '../hostEstatIntern.js';
import { oblidaModesMenuEnEixir } from '../data/modesMenuControlAdaptador.js';
import {
  avisaCanviModesMenuControl, idsDelMode, reiniciaMenuControlPerAProves, seccionsDelMode, sincronitza
} from './menuDelMode.js';
import { menuControlActiu, sincronitzaMenuControl, useSeccionsDelMenuActiu } from './menuControlActiu.js';
import { MODE_SOC_DE_POBLE } from '../data/modesMenuControlLectura.js';
import { SECTION_ORDER } from '../config/sections';
import { particioBarraMobil } from './barraMobil.js';

const NAVEGABLES = Object.freeze(SECTION_ORDER.filter((id) => !['versions', 'legal'].includes(id)).map((id) => Object.freeze({ id })));
/* La reserva com la calcula App.jsx des de la v1.2.28 (NAV_SECTIONS i SYSTEM_SECTIONS): Xat · Mur · Mercat · Pobles dalt
   i la resta de navegables, en l'ordre de SECTION_ORDER, a «Sistema». */
const VISIBLES = ['xat', 'mur', 'mercat', 'pobles'];
const RESERVA = Object.freeze([
  NAVEGABLES.filter((s) => VISIBLES.includes(s.id)), NAVEGABLES.filter((s) => !VISIBLES.includes(s.id))
]);
const ids = (llista) => llista.map((s) => s.id);
const esperaTrossos = async () => {
  for (let i = 0; i < 4; i += 1) await act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
};
function munta(usuariId = 'U', externalConfig = undefined) {
  const vist = { valor: null };
  function Sonda({ usuari, cfg }) {
    useEffect(() => { sincronitza(usuari, cfg); }, [usuari, cfg]);
    const [principals, sistema] = useSeccionsDelMenuActiu(RESERVA);
    vist.valor = { principals, sistema };
    return null;
  }
  const r = render(<Sonda usuari={usuariId} cfg={externalConfig} />);
  return { vist, rerender: (u, cfg = externalConfig) => r.rerender(<Sonda usuari={u} cfg={cfg} />) };
}
const modePersonal = Object.freeze({
  id: 'p-empresa', nom: 'Empresa',
  principals: ['notes', 'xat', 'mercat', 'mur'],
  grups: [{ id: 'sistema', entrades: ['pobles', 'calendari', 'multimedia', 'dispositius', 'disseny', 'wikidepoble', 'projecte', 'constitucio', 'ia', 'roadmap'] }],
  ocultes: []
});
const dto = (actiuId) => ({
  canonic: { versio: 1, mode: MODE_SOC_DE_POBLE },
  personal: { versio: 1, estat: { modes: [modePersonal], actiuId } }
});

beforeEach(() => {
  estatArrencada.fase = FASE.SEGELLAT;
  m.capacitat = false;
  m.dto = null;
  m.dtoPerTenant = null;
  m.falla = false;
  m.crides = 0;
  m.quanLlest.mockReset().mockResolvedValue(undefined);
  reiniciaMenuControlPerAProves();
});
afterEach(() => {
  cleanup();
  estatArrencada.fase = FASE.SEGELLAT;
});

describe('IDEA-396 · seccions de CONTROL des del mode actiu', () => {
  test('de sèrie i sense capacitat: el Mode Sóc de Poble, el mateix que v1.2.28, sense cap crida', async () => {
    const { vist } = munta();
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(ids(vist.valor.sistema)).toEqual(SECTION_ORDER.slice(4).filter((id) => !['versions', 'legal'].includes(id)));
    expect(m.crides).toBe(0);
    const { davant, darrere } = particioBarraMobil(vist.valor.principals);
    expect([...ids(davant), '|', ...ids(darrere)]).toEqual(['xat', 'mur', '|', 'mercat', 'pobles']);
    /* Costura final · De sèrie el tros no publica res: la fulla continua buida i la closca pinta la reserva TAL QUAL
       (les mateixes llistes, no una còpia), que és el que garantix el DOM de la v1.2.28. */
    expect(menuControlActiu()).toBeNull();
    expect(vist.valor.principals).toBe(RESERVA[0]);
    expect(vist.valor.sistema).toBe(RESERVA[1]);
  });

  test('amb capacitat: el mode personal actiu mana CONTROL i la barra mòbil; sense actiu, el canònic viu', async () => {
    m.capacitat = true;
    m.dto = dto('p-empresa');
    const { vist } = munta();
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
    expect(ids(vist.valor.sistema)[0]).toBe('pobles');
    const { davant, darrere } = particioBarraMobil(vist.valor.principals);
    expect([...ids(davant), '|', ...ids(darrere)]).toEqual(['notes', 'xat', '|', 'mercat', 'mur']);
    m.dto = dto(null);
    act(() => { avisaCanviModesMenuControl(); });
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
  });

  test('una lectura fallida torna al Mode Sóc de Poble', async () => {
    m.capacitat = true;
    m.falla = true;
    const { vist } = munta();
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(m.crides).toBe(1);
  });

  test('dues barres (lateral i mòbil) per persona: una sola lectura compartida; canviar de persona torna a llegir', async () => {
    m.capacitat = true;
    m.dto = dto('p-empresa');
    munta('U');
    const b = munta('U');
    await esperaTrossos();
    expect(m.crides).toBe(1);
    b.rerender(null);
    await esperaTrossos();
    expect(m.crides).toBe(2);
  });

  test('seccionsDelMode: entrades desconegudes, ocultes, repetides i les del peu no es pinten; conserva grups personal i eines', () => {
    const mode = {
      principals: ['xat', 'xat', 'inventada', 'legal', 'mur'],
      grups: [
        { id: 'personal', entrades: ['calendari', 'notes'] },
        { id: 'sistema', entrades: ['notes', 'versions', 'mur', 'pobles'] },
        { id: 'eines', entrades: ['disseny', 'calendari', 'ia'] }
      ],
      ocultes: ['notes']
    };
    const r = seccionsDelMode(mode, NAVEGABLES);
    expect(ids(r.principals)).toEqual(['xat', 'mur']);
    expect(ids(r.sistema)).toEqual(['calendari', 'pobles', 'disseny', 'ia']);
  });

  test('F3a · arrencada en fred per a visitant anònim (usuariId = null): espera host.quanLlest() i carrega el mode del poble', async () => {
    estatArrencada.fase = FASE.ARRENCANT;
    let resolHost;
    m.quanLlest.mockImplementation(() => new Promise((resolve) => {
      resolHost = () => {
        estatArrencada.fase = FASE.SEGELLAT;
        m.capacitat = true;
        resolve();
      };
    }));
    const modePoble = Object.freeze({
      id: 'soc-de-poble', nom: 'Mode Sóc de Poble',
      principals: ['mur', 'xat', 'calendari', 'pobles'],
      grups: [{ id: 'sistema', entrades: ['mercat', 'notes', 'multimedia', 'dispositius', 'disseny', 'wikidepoble', 'projecte', 'constitucio', 'ia', 'roadmap'] }],
      ocultes: []
    });
    m.dto = { canonic: { versio: 2, mode: modePoble }, personal: null };

    const { vist } = munta(null);
    await esperaTrossos();
    expect(m.quanLlest).toHaveBeenCalledTimes(1);
    expect(m.crides).toBe(0);

    await act(async () => { resolHost(); });
    await esperaTrossos();
    expect(m.crides).toBe(1);
    expect(ids(vist.valor.principals)).toEqual(['mur', 'xat', 'calendari', 'pobles']);
  });

  test('F3c · separa cau per backendScope(externalConfig) i invalida a l’instant en oblidaModesMenuEnEixir', async () => {
    m.capacitat = true;
    const cfgA = { backendUrl: 'https://a.socdepoble.test', tenantId: '11111111-1111-4111-8111-111111111111', dataMode: 'remote' };
    const cfgB = { backendUrl: 'https://b.socdepoble.test', tenantId: '22222222-2222-4222-8222-222222222222', dataMode: 'remote' };
    m.dtoPerTenant = (cfg) => (cfg?.tenantId === cfgA.tenantId ? dto('p-empresa') : dto(null));

    const { vist, rerender } = munta('U', cfgA);
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);

    rerender('U', cfgB);
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(m.crides).toBe(2);

    // Tornem a cfgA i tanquem sessió amb oblidaModesMenuEnEixir('U'): invalida el store sense tocar SessionContext.
    rerender('U', cfgA);
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
    expect(m.crides).toBe(2);
    m.dtoPerTenant = () => dto(null);
    act(() => { oblidaModesMenuEnEixir('U'); });
    /* Costura final · A l'instant (abans de cap lectura nova): la fulla torna a la reserva de sèrie. */
    expect(menuControlActiu()).toBeNull();
    expect(vist.valor.principals).toBe(RESERVA[0]);
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
  });
});

/* Costura final v1.2.29 (REV3-CI-01) · La frontera diferida: el tros publica identificadors i la fulla els mapeja. */
describe('IDEA-396 · frontera diferida (fulla estàtica ↔ tros)', () => {
  test('la fulla carrega el tros amb import() i li passa (usuariId, externalConfig): el mode arriba a la fulla', async () => {
    m.capacitat = true;
    const cfg = { backendUrl: 'https://a.socdepoble.test', tenantId: '11111111-1111-4111-8111-111111111111', dataMode: 'remote' };
    const vistos = [];
    m.dtoPerTenant = (rebut) => { vistos.push(rebut); return dto(rebut?.tenantId === cfg.tenantId && rebut?.backendUrl === cfg.backendUrl ? 'p-empresa' : null); };
    const { vist } = munta(null);
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    m.crides = 0;
    await act(async () => { sincronitzaMenuControl('U', cfg); });
    await esperaTrossos();
    expect(m.crides).toBe(1);
    expect(vistos.at(-1)).not.toBe(cfg);
    expect(vistos.at(-1)).toMatchObject(cfg);
    expect(Object.isFrozen(vistos.at(-1))).toBe(true);
    expect(menuControlActiu()).toEqual({
      principals: ['notes', 'xat', 'mercat', 'mur'],
      sistema: ['pobles', 'calendari', 'multimedia', 'dispositius', 'disseny', 'wikidepoble', 'projecte', 'constitucio', 'ia', 'roadmap']
    });
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
  });

  test('idsDelMode publica només identificadors, aplanats, nets i congelats', () => {
    const r = idsDelMode({
      principals: ['xat', 'xat', 'inventada', 'legal', 'mur'],
      grups: [{ id: 'personal', entrades: ['calendari'] }, { id: 'eines', entrades: ['versions', 'ia', 'mur'] }],
      ocultes: []
    });
    expect(r).toEqual({ principals: ['xat', 'mur'], sistema: ['calendari', 'ia'] });
    expect(Object.isFrozen(r) && Object.isFrozen(r.principals) && Object.isFrozen(r.sistema)).toBe(true);
  });

  test('una persona nova no hereta el menú de l’anterior: la reserva a l’instant fins que arriba el seu', async () => {
    m.capacitat = true;
    let resolV;
    m.dtoPerTenant = () => (m.crides === 1 ? dto('p-empresa') : new Promise((resolve) => { resolV = () => resolve(dto(null)); }));
    const { vist, rerender } = munta('U');
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
    rerender('V');
    expect(menuControlActiu()).toBeNull();
    expect(vist.valor.principals).toBe(RESERVA[0]);
    /* Mentre la lectura de V no arriba, continua la reserva. */
    await esperaTrossos();
    expect(m.crides).toBe(2);
    expect(menuControlActiu()).toBeNull();
    await act(async () => { resolV(); });
    await esperaTrossos();
    expect(menuControlActiu().principals).toEqual(['xat', 'mur', 'mercat', 'pobles']);
  });

  test('NUC-REV-01 · la relectura de l’avís en eixir no deixa res a la cau ni a la lectura compartida amb la clau de qui ix', async () => {
    m.capacitat = true;
    m.dto = dto('p-empresa');
    const { vist, rerender } = munta('U');
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
    expect(m.crides).toBe(1);

    /* L'eixida: el servidor ja no torna el mode de qui ix, i l'avís arriba abans que la closca sincronitze ningú. La
       relectura (amb els darrers arguments, encara U) es fa i es publica. */
    m.dto = { canonic: { versio: 1, mode: MODE_SOC_DE_POBLE }, personal: null };
    act(() => { avisaCanviModesMenuControl(); });
    expect(menuControlActiu()).toBeNull();
    await esperaTrossos();
    expect(m.crides).toBe(2);
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);

    /* La closca sincronitza ningú, i este servidor no dona la capacitat a l'anònim: cap lectura nova que substituïsca la
       compartida. */
    m.capacitat = false;
    rerender(null);
    await esperaTrossos();
    expect(m.crides).toBe(2);
    expect(menuControlActiu()).toBeNull();

    /* Torna a entrar U, en la mateixa pàgina: es torna a llegir i pinta el seu mode personal, no el canònic de l'avís. */
    m.capacitat = true;
    m.dto = dto('p-empresa');
    rerender('U');
    await esperaTrossos();
    expect(m.crides).toBe(3);
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
  });

  test('NUC-REV-01 · l’avís d’un desat de mode (mateixa persona i configuració) torna a llegir i pinta el mode nou sense recarregar', async () => {
    m.capacitat = true;
    m.dto = dto(null);
    const { vist } = munta('U');
    await esperaTrossos();
    expect(menuControlActiu().principals).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(m.crides).toBe(1);
    /* U desa i tria el seu mode personal; el gestor avisa. Cap canvi de persona ni de configuració a la closca. */
    m.dto = dto('p-empresa');
    act(() => { avisaCanviModesMenuControl(); });
    await esperaTrossos();
    expect(m.crides).toBe(2);
    expect(ids(vist.valor.principals)).toEqual(['notes', 'xat', 'mercat', 'mur']);
    expect(menuControlActiu().principals).toEqual(['notes', 'xat', 'mercat', 'mur']);
  });

  test('NUC-REV-03 · una fallada síncrona dins del tros (sense AbortController) deixa la reserva, sense soroll ni rebuig sense gestionar', async () => {
    m.capacitat = true;
    m.dto = dto('p-empresa');
    await act(async () => { sincronitzaMenuControl('U', undefined); });
    await esperaTrossos();
    expect(menuControlActiu().principals).toEqual(['notes', 'xat', 'mercat', 'mur']);

    const rebutjos = [];
    const anota = (motiu) => { rebutjos.push(motiu); };
    process.on('unhandledRejection', anota);
    const errors = vi.spyOn(console, 'error');
    const avisos = vi.spyOn(console, 'warn');
    /* Un navegador sense AbortController: `sincronitza` llança en síncron dins del callback de then de la fulla, on el
       segon argument (el de l'import()) ja no arriba. */
    vi.stubGlobal('AbortController', class { constructor() { throw new TypeError('AbortController is not defined'); } });
    try {
      sincronitzaMenuControl('V', undefined);
      for (let i = 0; i < 4; i += 1) await new Promise((r) => { setTimeout(r, 0); });
    } finally {
      vi.unstubAllGlobals();
      process.off('unhandledRejection', anota);
    }
    expect(rebutjos).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    expect(avisos).not.toHaveBeenCalled();
    /* I el menú de U no es queda per a V: la reserva de sèrie. */
    expect(menuControlActiu()).toBeNull();
    errors.mockRestore();
    avisos.mockRestore();
  });

  test('l’última sincronització mana: una lectura lenta d’una persona anterior no trepitja la nova', async () => {
    m.capacitat = true;
    let resolLenta;
    m.dtoPerTenant = () => (m.crides === 1 ? new Promise((resolve) => { resolLenta = () => resolve(dto('p-empresa')); }) : dto(null));
    const { vist, rerender } = munta('U');
    await esperaTrossos();
    rerender('V');
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    await act(async () => { resolLenta(); });
    await esperaTrossos();
    expect(ids(vist.valor.principals)).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(menuControlActiu().principals).toEqual(['xat', 'mur', 'mercat', 'pobles']);
  });
});
