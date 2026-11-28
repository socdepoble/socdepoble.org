/**
 * T5 (ordre del Mestre, 260930) · La pastilla i la insígnia d'un acte es
 * lligen del model d'esdeveniment (acteAEsdeveniment, que MurSection passa
 * per prop) en hora local, amb els lectors d'editorial.js: cap toISOString ni
 * new Date('AAAA-MM-DD'), que es lligen en UTC. Sense acte vàlid, cap
 * insígnia i la pastilla de publicació (regla T51).
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../../app/contexts/RouterContext', async () => {
  const { createElement: h } = await import('react');
  return {
    useNavigate: () => mocks.navigate,
    Link: ({ to, children, ...resta }) => h('a', { href: to, ...resta }, children)
  };
});
vi.mock('./NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

import { EventCard, etiquetaAgendaDelDia, rutaDeLaBoinaDeLActe } from './EventCard.jsx';
import { UIActionsContext } from '../../app/contexts/objectesDeContext.js';
import { DEFAULT_AUTHOR } from './UniversalUtils.js';
import { acteAEsdeveniment } from '../../sections/mur/agendaMur.js';
import { CALENDAR_EVENTS, CURSOS_PEDRA_EN_SEC_2026_EVENT } from '../../sections/mur/eventsSeed.js';
import { elementDeFilaPublicada } from '../../data/mapejadorSeccions.js';
import { ocorreElDia } from '../../utils/esdeveniment.js';
import { permetOrigenMitjans } from '../../utils/sanitize.js';
import { resolveAsset } from '../../config/assetResolver.js';

let arrel;
beforeEach(() => {
  arrel = document.createElement('div');
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/* Com la pinta MurSection: el model de l'acte passa per prop. */
const pinta = (item, esdeveniment = acteAEsdeveniment(item)) => {
  cleanup();
  arrel = document.createElement('div');
  act(() => { render(<EventCard item={item} esdeveniment={esdeveniment} />, { container: arrel }); });
};
/* AH-18: l'Aplec ja no és CALENDAR_EVENTS[0] (hi ha el Manifest abans); es tria per id. */
const APLEC = CALENDAR_EVENTS.find((acte) => acte.id === 'aplec-2023');
/* Publicat el 17/11/2022 a les 21:03 (Europe/Madrid, UTC+1): la pastilla és la de publicació, en hora local. */
const PASTILLA_APLEC = {
  'Europe/Madrid': ['21:03', '17/11/22'],
  'America/Los_Angeles': ['12:03', '17/11/22'],
  'Pacific/Kiritimati': ['10:03', '18/11/22']
};
const pastilla = () => [...arrel.querySelectorAll('.btn-date-time span')].map((s) => s.textContent);
const insignia = () => arrel.querySelector('.sp-card-calendar-badge');
const pecesInsignia = () => ['dia', 'mes', 'any'].map((peca) => insignia().querySelector(`.sp-card-calendar-badge__${peca}`)?.textContent ?? null);

test('AH-18 · l’Aplec de la llavor té dates simètriques: pastilla «21:03 17/11/22» (publicació) i insígnia 29 / GEN / 2023 (celebració)', () => {
  vi.stubEnv('TZ', 'Europe/Madrid');
  pinta(APLEC);
  expect(pastilla()).toEqual(['21:03', '17/11/22']);
  expect(pecesInsignia()).toEqual(['29', 'GEN', '2023']);
  expect(insignia().getAttribute('aria-label')).toBe('29 de gener de 2023');
  expect(insignia().getAttribute('datetime')).toBe('2023-01-29');
  // Ordre del Mestre (23:53, 261104, AH-19): la pastilla de la barra taronja
  // porta al Calendari en el mes de la publicació; la insígnia, en el de la
  // celebració (el clic de la insígnia el prova ocorreElDia més avall).
  act(() => { arrel.querySelector('.btn-date-time').click(); });
  expect(mocks.navigate).toHaveBeenLastCalledWith('/calendari?mes=2022-11');
});

test('sense dia real no hi ha insígnia i la pastilla és la de publicació, en hora local', () => {
  vi.stubEnv('TZ', 'Europe/Madrid');
  pinta({ id: 'x', title: 'Ball', created_at: '2026-09-30T22:30:00+00:00' });
  expect(insignia()).toBeNull();
  expect(pastilla()).toEqual(['00:30', '01/10/26']);
  // El mes LOCAL que pinta (octubre), no el d'UTC (setembre).
  act(() => { arrel.querySelector('.btn-date-time').click(); });
  expect(mocks.navigate).toHaveBeenLastCalledWith('/calendari?mes=2026-10');
});

test('la data de publicació triada (publish_date) no fa d’insígnia', () => {
  vi.stubEnv('TZ', 'Europe/Madrid');
  pinta({ id: 'y', title: 'Ball', publish_date: '2026-10-05T18:00:00Z', created_at: '2026-09-01T10:00:00Z' });
  expect(insignia()).toBeNull();
  expect(pastilla()).toEqual(['20:00', '05/10/26']);
});

/* Llei del Píxel · Una hora escrita al costat del dia que el model no sap
   llegir es pinta tal qual, com abans: no s'inventa cap hora, però tampoc no
   se'n perd cap d'escrita. Per al calendari, l'acte continua sent de tot el
   dia. La que sap llegir es normalitza (canvi declarat: «9.05» → «09:05»). */
test('una hora que el model no sap llegir es pinta com l’ha escrita l’autor; la que sap llegir, normalitzada', () => {
  vi.stubEnv('TZ', 'Europe/Madrid');
  for (const hora of ['19h', '19 h', '10:00:00', '19:00-21:00', 'A les 19:00']) {
    const item = { id: 'h', title: 'Ball', date: '2026-11-14', time: hora };
    pinta(item);
    expect(pastilla()).toEqual([hora, '14/11/26']);
    expect(pecesInsignia()).toEqual(['14', 'NOVEMBRE', '2026']);
    expect(insignia().getAttribute('datetime')).toBe('2026-11-14');
    expect(acteAEsdeveniment(item).totElDia).toBe(true);
  }
  pinta({ id: 'n', title: 'Ball', date: '2026-11-14', time: '9.05' });
  expect(pastilla()).toEqual(['09:05', '14/11/26']);
  // Amb un inici al payload mana el model: el `time` solt no l'acompanya.
  pinta({ id: 'i', title: 'Ball', inici: { data: '2026-11-14' }, time: '19h' });
  expect(pastilla()).toEqual(['14/11/26']);
});

test('sense la prop esdeveniment, la regla T51 de qualsevol element i cap insígnia', () => {
  vi.stubEnv('TZ', 'Europe/Madrid');
  act(() => { render(<EventCard item={{ id: 'aplec-2023', title: 'Aplec', date: '2026-08-14T09:00:00' }} />, { container: arrel }); });
  expect(insignia()).toBeNull();
  expect(pastilla()).toEqual(['09:00', '14/08/26']);
});

/* T6 (ordre del Mestre, 261004, prompt 261004_0515 §5) · La boina d'un acte
   enllaça SEMPRE a la pàgina de qui signa: la que en fa qui pinta la targeta
   (authorHref, TargetaDelMur); sense, el sistema i la reserva «Sóc de Poble»
   van al projecte. Derogat per l'ordre del Mestre del 261004 (prompt
   261004_0515): el sistema ja no porta a /pobles. Un nom sense identitat
   coneguda queda sense enllaç.
   Onada 8 (261009) · «Al projecte» és ara el perfil de Sóc de Poble
   (DEFAULT_AUTHOR.href, '/empresa/socdepoble'), mai /projecte. */
describe('T6 · la boina de l’acte', () => {
  const enllacDeLAutor = () => arrel.querySelector('.sp-card-header a.sp-card-author-link')?.getAttribute('href') ?? null;
  const nomDeLAutor = () => arrel.querySelector('.sp-card-header .sp-card-author-name').textContent;

  test('el sistema i la reserva «Sóc de Poble» porten al perfil de Sóc de Poble', () => {
    pinta({ id: 's', title: 'Avís del sistema', isSystem: true, date: '2026-11-14' });
    expect([nomDeLAutor(), enllacDeLAutor()]).toEqual(['Sóc de Poble', DEFAULT_AUTHOR.href]);
    pinta({ id: 'r', title: 'Sense autor', date: '2026-11-14' });
    expect([nomDeLAutor(), enllacDeLAutor()]).toEqual(['Sóc de Poble', DEFAULT_AUTHOR.href]);
    expect(DEFAULT_AUTHOR.href).toBe('/socdepoble'); // v1.2.28 · VER-9
  });

  test('una persona o una entitat porta a la seua pàgina; un nom sense identitat, sense enllaç', () => {
    cleanup();
    arrel = document.createElement('div');
    act(() => {
      render(<EventCard item={{ id: 'p', title: 'Ball', author_name: 'Javi', date: '2026-11-14' }} authorHref="/gent/javillinares" />, { container: arrel });
    });
    expect([nomDeLAutor(), enllacDeLAutor()]).toEqual(['Javi', '/gent/javillinares']);
    pinta({ id: 'n', title: 'Ball', author_name: 'Pepa', date: '2026-11-14' });
    expect([nomDeLAutor(), enllacDeLAutor()]).toEqual(['Pepa', null]);
    expect(arrel.querySelector('.sp-card-header span.sp-card-author-block')).not.toBeNull();
  });

  test('rutaDeLaBoinaDeLActe: qui signa mana; després, el sistema i la reserva', () => {
    expect(rutaDeLaBoinaDeLActe({ isSystem: true, author_name: 'Javi' }, '/gent/javillinares')).toBe('/gent/javillinares');
    expect(rutaDeLaBoinaDeLActe({ isSystem: true }, undefined)).toBe(DEFAULT_AUTHOR.href);
    expect(rutaDeLaBoinaDeLActe({}, null)).toBe(DEFAULT_AUTHOR.href);
    expect(rutaDeLaBoinaDeLActe({ author: 'Associació' }, undefined)).toBeUndefined();
    expect(rutaDeLaBoinaDeLActe({ author_name: 'Pepa' }, '')).toBeUndefined();
    expect(rutaDeLaBoinaDeLActe(null)).toBe(DEFAULT_AUTHOR.href);
  });
});

/* Auditoria 261007 (B) · L'enllaç de tota la targeta només és una ruta de
   l'app: un mainHref de fora (un payload escrit per PostgREST) navegava la
   pestanya de l'amfitrió. */
describe('l’enllaç de tota la targeta', () => {
  const enllac = () => arrel.querySelector('a.sp-card-link-overlay')?.getAttribute('href') ?? null;

  test('sense mainHref, el detall de l’acte com sempre', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14' });
    expect(enllac()).toBe('/events/fira');
  });

  test('una ruta interna es conserva', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', mainHref: '/page/xat' });
    expect(enllac()).toBe('/page/xat');
  });

  test.each(['https://fals-poble.example/entra', '//fals-poble.example', 'javascript:alert(1)'])('una adreça de fora (%s) cau al detall de l’acte', (mainHref) => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', mainHref });
    expect(enllac()).toBe('/events/fira');
  });
});

/* Onada 6 (prompt 261009_0230, punt 1; pla de l'Onada 5, tasca 16: «El botó
   "Agenda" de la targeta portarà a la data específica del Calendari») ·
   L'etiqueta «Agenda» d'un acte porta a la vista Mes del Calendari amb el dia
   de l'acte triat (el de la seua insígnia), amb el Link del router.
   P0-77 / IDEA-208 (R16-P; ordre del Mestre, 261109) · Derogat per als actes
   el carril A del 261001: la pastilla també porta al dia de l'acte. */
/* v1.2.28 · C4 · IDEA-412 · L'etiqueta es diu «Calendari», el nom de la pàgina única dels actes. */
describe('Onada 6 · l’etiqueta «Calendari» porta al dia de l’acte', () => {
  const agenda = () => [...arrel.querySelectorAll('.sp-card-labels li')].find((li) => li.textContent === 'Calendari');

  test('un acte de tot el dia: /calendari?vista=mes&date=2026-11-14, amb la diana de l’etiqueta enllaçada', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14' });
    const li = agenda();
    expect(li.className).toBe('sp-card-label sdp-badge-category sp-card-label--enllac');
    const enllac = li.querySelector('a');
    expect([enllac.getAttribute('href'), enllac.className, enllac.textContent]).toEqual(['/calendari?vista=mes&date=2026-11-14', 'sp-card-label', 'Calendari']);
    // P0-77 / IDEA-208 (R16-P) · La pastilla de l'acte, al mateix dia.
    act(() => { arrel.querySelector('.btn-date-time').click(); });
    expect(mocks.navigate).toHaveBeenLastCalledWith('/calendari?vista=mes&date=2026-11-14');
  });

  test('el dia és el de la insígnia, en hora local, també a la vora de la mitjanit', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    pinta({ id: 'b', title: 'Ball', date: '2026-08-14', time: '00:30' });
    expect(insignia().getAttribute('datetime')).toBe('2026-08-14');
    expect(agenda().querySelector('a').getAttribute('href')).toBe('/calendari?vista=mes&date=2026-08-14');
  });

  test('sense acte vàlid (cap dia real o cap model), l’etiqueta «Agenda» porta al Calendari general (IDEA-365, sense ?date=)', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    pinta({ id: 'x', title: 'Ball', created_at: '2026-09-30T22:30:00+00:00' });
    expect(agenda().className).toBe('sp-card-label sdp-badge-category');
    expect(agenda().querySelector('a')?.getAttribute('href')).toBe('/calendari');
    cleanup();
    arrel = document.createElement('div');
    act(() => { render(<EventCard item={{ id: 'f', title: 'Fira', date: '2026-11-14' }} />, { container: arrel }); });
    expect(agenda().querySelector('a')?.getAttribute('href')).toBe('/calendari');
  });

  test('un acte amb etiquetes pròpies les conserva i les fa clicables cap a /etiqueta/ (IDEA-365)', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', labels: [{ text: 'Festa', className: 'sdp-badge-tag' }] });
    expect([...arrel.querySelectorAll('.sp-card-labels li')].map((li) => [li.textContent, li.className, li.querySelector('a')?.getAttribute('href')])).toEqual([
      ['Festa', 'sp-card-label sdp-badge-tag', '/etiqueta/festa']
    ]);
  });

  /* v1.2.28 · C4 · Gauntlet (P2) · IDEA-412: «Calendari (en les 5 llengües)». L'etiqueta d'un acte sense etiquetes
     pròpies diu el nom de la secció en la llengua de la interfície (nav.events), com la píndola del Mur. */
  test('amb la interfície en castellà, l’etiqueta diu «Calendario» (nav.events), no «Calendari»', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    const NOMS = { es: 'Calendario', en: 'Calendar', eu: 'Egutegia', gl: 'Calendario' };
    for (const [language, nom] of Object.entries(NOMS)) {
      const t = (clau, reserva) => (clau === 'nav.events' ? nom : reserva);
      cleanup();
      arrel = document.createElement('div');
      act(() => {
        render(
          <UIActionsContext.Provider value={{ t, language }}>
            <EventCard item={{ id: 'fira', title: 'Fira', date: '2026-11-14' }} esdeveniment={acteAEsdeveniment({ id: 'fira', title: 'Fira', date: '2026-11-14' })} />
          </UIActionsContext.Provider>,
          { container: arrel }
        );
      });
      expect([...arrel.querySelectorAll('.sp-card-labels li')].map((li) => li.textContent), language).toEqual([nom]);
    }
    expect(etiquetaAgendaDelDia('2026-11-14', (clau, reserva) => (clau === 'nav.events' ? 'Egutegia' : reserva)).text).toBe('Egutegia');
  });

  test('etiquetaAgendaDelDia: un dia que existix porta l’enllaç; la brossa, l’etiqueta de sempre', () => {
    expect(etiquetaAgendaDelDia('2026-11-14')).toEqual({ text: 'Calendari', className: 'sdp-badge-category sp-card-label--enllac', href: '/calendari?vista=mes&date=2026-11-14' });
    for (const brossa of [null, undefined, '', '2026-02-30', '0026-01-01', '2026-11-14T10:00', 'demà']) {
      expect(etiquetaAgendaDelDia(brossa), String(brossa)).toEqual({ text: 'Calendari', className: 'sdp-badge-category' });
    }
  });
});

/* Decisió 3 del Mestre (261007, confirmada) · «Imatges externes al Mur:
   PROHIBIDES (PRIVACITAT).» La imatge i l'avatar d'un acte passen pel mode
   estricte (fontImatgePropia) i es demanen sense referent: una de fora no es
   demana (cap portada; la silueta en lloc de l'avatar); una de pròpia, com
   abans. */
describe('Decisió 3 · només imatges pròpies', () => {
  const fonts = () => [...arrel.querySelectorAll('img')].map((img) => img.getAttribute('src'));

  test('una imatge o un avatar de tercers (també de Google) no es demanen', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image_url: 'https://lh3.googleusercontent.com/a/x.png', author_avatar: 'https://rastreig.example/p.gif' });
    expect(fonts()).toEqual([]);
    expect(arrel.querySelector('.sp-card-media-container')).toBeNull();
    expect(arrel.querySelector('.sp-card-avatar--fallback')).not.toBeNull();
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image: 'https://rastreig.example/p.gif', author_avatar: 'https://lh3.googleusercontent.com/a/x.png' });
    expect(fonts()).toEqual([]);
  });

  test('les pròpies es pinten amb la mateixa font, sense referent; sense avatar, el logotip de reserva', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image_url: '/assets/agenda/fira.webp', author_avatar: '/assets/gent/associacio.webp' });
    expect(fonts()).toEqual(['/assets/gent/associacio.webp', '/assets/agenda/fira.webp']);
    expect([...arrel.querySelectorAll('img')].map((img) => img.getAttribute('referrerpolicy'))).toEqual(['no-referrer', 'no-referrer']);
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14' });
    // Onada 8 (261009) · La reserva és l'avatar de Sóc de Poble, ara el PNG.
    expect(fonts()).toEqual(['/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png']);
  });

  /* Revisió adversarial del 261007 · Les altres fonts pròpies d'un acte, com
     les d'una publicació: el nostre Storage quan la configuració el registra
     (runtime.js; un origen sintètic d'esta prova) i una referència sdp-media://,
     que fa el camí de sempre (resolveAsset, sense filtre de més). */
  test('el nostre Storage registrat i una referència sdp-media:// es pinten com abans', () => {
    const STORAGE = 'https://projecte-acte.supabase.co';
    const foto = `${STORAGE}/storage/v1/object/public/mitjans/poble/u/agenda/fira.webp`;
    const avatar = `${STORAGE}/storage/v1/object/public/mitjans/poble/u/perfil/a.webp`;
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image_url: foto, author_avatar: avatar });
    expect(fonts()).toEqual([]);
    permetOrigenMitjans(STORAGE);
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image_url: foto, author_avatar: avatar });
    expect(fonts()).toEqual([avatar, foto]);
    const ref = 'sdp-media://mitjans/poble/u/agenda/fira.webp';
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14', image: ref });
    expect(arrel.querySelector('img.sp-card-media').getAttribute('src')).toBe(resolveAsset(ref));
  });
});

/* Revisió del Gauntlet 261017 (ID1; ordre del Mestre: «TERMINANTMENT
   PROHIBIT que aparega el logotip verd de l'entitat Sóc de Poble associat a
   Javi Llinares», i relleu 3: una identitat a totes les superfícies) ·
   `authorAvatar={null}` vol dir «signa una persona sense foto»: cap reserva
   de la marca, la silueta de sempre, la mateixa del detall de l'acte
   (elementDeSeccio.js). L'avatar propi de l'acte, si en porta, continua
   pintant-se. Sense la prop (undefined), el de sempre: el logotip de reserva
   per a una entitat o un acte sense signatura (Llei del Píxel, dalt). */
describe('ID1 · una persona sense foto no signa l’acte amb el logotip', () => {
  const fonts = () => [...arrel.querySelectorAll('img')].map((img) => img.getAttribute('src'));
  const pintaAmb = (item, props) => {
    cleanup();
    arrel = document.createElement('div');
    act(() => { render(<EventCard item={item} esdeveniment={acteAEsdeveniment(item)} {...props} />, { container: arrel }); });
  };

  test('authorAvatar null: la silueta, cap <img> del logotip; el nom de qui signa', () => {
    pintaAmb({ id: 'fira', title: 'Fira', date: '2026-11-14' }, { authorName: 'Pepa Soler', authorAvatar: null });
    expect(fonts()).toEqual([]);
    expect(arrel.querySelector('.sp-card-avatar--fallback')).not.toBeNull();
    expect(arrel.querySelector('.sp-card-author-name')?.textContent).toBe('Pepa Soler');
  });

  test('authorAvatar null amb un avatar propi a l’acte: es pinta el seu', () => {
    pintaAmb({ id: 'fira', title: 'Fira', date: '2026-11-14', author_avatar: '/assets/gent/pepa.webp' }, { authorAvatar: null });
    expect(fonts()).toEqual(['/assets/gent/pepa.webp']);
  });

  test('sense la prop, el logotip de reserva de sempre', () => {
    pintaAmb({ id: 'fira', title: 'Fira', date: '2026-11-14' }, {});
    expect(fonts()).toEqual([DEFAULT_AUTHOR.avatarUrl]);
  });
});

/* seguretat-01 (261104) · La insígnia d'un acte multi-dia (`calendar_badge`)
   només pinta peces de text. Un veí escriu el payload directament per l'API
   (section_submissions, 'mur' o 'events'), i un objecte sense conversió a
   primitiu ({"toString":0}) dins de `dia` tombava la targeta amb un TypeError
   per damunt de la frontera d'error de la ruta: /mur i /calendari en blanc per
   a tot el poble. La neteja és al traductor d'entrada (mapejadorSeccions.js);
   ací es prova també la defensa de la vista per a les files que no hi passen
   (la llavor, app_content). La targeta dels Cursos de pedra en sec, la mateixa
   de sempre (Llei del Píxel). */
describe('seguretat-01 · la insígnia d’un acte només pinta text', () => {
  const HOSTIL = '{"toString":0}';
  const insigniaHostil = () => JSON.parse(`{"dia":${HOSTIL},"mes":${HOSTIL},"any":${HOSTIL},"dateTime":${HOSTIL},"label":${HOSTIL}}`);

  test('una insígnia hostil que no passa pel traductor (app_content) no tomba la targeta', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    const item = { id: 'h', title: 'Hola', date: '2026-11-14', calendar_badge: insigniaHostil() };
    expect(() => pinta(item)).not.toThrow();
    expect(pecesInsignia()).toEqual(['', '', '2026']);
    expect(insignia().getAttribute('datetime')).toBe('2026-11-14');
    expect(insignia().getAttribute('aria-label')).toBe('2026');
    expect(() => pinta(item, null)).not.toThrow();
    expect(pecesInsignia()).toEqual(['', '', '2026']);
  });

  test('la publicació d’un veí al Mur (type event) amb la insígnia hostil es pinta', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    for (const sectionId of ['mur', 'events']) {
      const item = elementDeFilaPublicada({
        id: `p-${sectionId}`, sectionId, titol: 'Veí', createdAt: '2026-11-04T10:00:00Z', ownerUserId: 'U',
        payload: JSON.parse(`{"type":"event","title":"Hola","calendar_badge":{"dia":${HOSTIL},"label":${HOSTIL}}}`)
      });
      expect(() => pinta(item), sectionId).not.toThrow();
      expect(arrel.querySelector('.sp-card-title')?.textContent, sectionId).toBe('Hola');
    }
  });

  test('una peça numèrica es pinta com el seu text, com abans', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    pinta({ id: 'n', title: 'Ball', date: '2026-11-14', calendar_badge: { dia: 23, mes: 'OCT', label: 5, dateTime: 20261114 } });
    expect(pecesInsignia()).toEqual(['23', 'OCT', '2026']);
    expect(insignia().getAttribute('aria-label')).toBe('5');
    expect(insignia().getAttribute('datetime')).toBe('20261114');
    pinta({ id: 'z', title: 'Ball', date: '2026-11-14', calendar_badge: { dia: 0, mes: '', any: 0 } });
    expect(pecesInsignia()).toEqual(['', '', '2026']);
  });

  test('Llei del Píxel · la insígnia dels Cursos de pedra en sec, la de sempre', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    for (const esdeveniment of [acteAEsdeveniment(CURSOS_PEDRA_EN_SEC_2026_EVENT), null]) {
      pinta(CURSOS_PEDRA_EN_SEC_2026_EVENT, esdeveniment);
      /* d79a0b530 (COMMIT R6) · La insígnia porta al Calendari amb el teclat:
         role="button" i tabindex="0". Cap píxel canvia. */
      expect(insignia().outerHTML).toBe(
        '<time class="sp-card-calendar-badge" aria-label="Del 23 d’octubre al 14 de novembre de 2026" datetime="2026-10-23" role="button" tabindex="0">'
        + '<span class="sp-card-calendar-badge__dia" data-mida="mitjana">23–14</span>'
        + '<span class="sp-card-calendar-badge__mes">OCT–NOV</span>'
        + '<span class="sp-card-calendar-badge__any">2026</span></time>'
      );
    }
  });
});

/* Tres fusos: el del poble, un de negatiu (on el dia UTC recula) i el més
   positiu que hi ha (UTC+14). El desfasament de gener fa de guarda: si el
   canvi de TZ no s'aplica al worker, la guarda falla en lloc de deixar les
   altres proves verdes sense provar res. */
const DESFAS_GENER = Object.freeze({ 'Europe/Madrid': -60, 'America/Los_Angeles': 480, 'Pacific/Kiritimati': -840 });
/* Un instant amb desfasament (16:00 UTC del 3-10), en hora local. */
const INSTANT_LOCAL = Object.freeze({
  'Europe/Madrid': { pastilla: ['18:00', '03/10/26'], dia: '3' },
  'America/Los_Angeles': { pastilla: ['09:00', '03/10/26'], dia: '3' },
  'Pacific/Kiritimati': { pastilla: ['06:00', '04/10/26'], dia: '4' }
});

describe.each(Object.keys(DESFAS_GENER))('en hora local (%s)', (zona) => {
  beforeEach(() => { vi.stubEnv('TZ', zona); });

  test('guarda: la zona s’aplica de veres al worker', () => {
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(DESFAS_GENER[zona]);
  });

  test('l’Aplec: pastilla de publicació en hora local i 29 / GEN / 2023, el mateix dia que el calendari', () => {
    pinta(APLEC);
    expect(pastilla()).toEqual(PASTILLA_APLEC[zona]);
    expect(pecesInsignia()).toEqual(['29', 'GEN', '2023']);
    expect(ocorreElDia(acteAEsdeveniment(APLEC), 2023, 0, 29)).toBe(true);
  });

  test('un acte de tot el dia no porta cap hora inventada ni recula de dia', () => {
    pinta({ id: 'fira', title: 'Fira', date: '2026-11-14' });
    expect(pastilla()).toEqual(['14/11/26']);
    expect(insignia().getAttribute('datetime')).toBe('2026-11-14');
    expect(pecesInsignia()).toEqual(['14', 'NOVEMBRE', '2026']);
  });

  test('a la vora de la mitjanit, la insígnia diu el dia de la pastilla', () => {
    pinta({ id: 'b', title: 'Ball', date: '2026-08-14', time: '00:30' });
    expect(pastilla()).toEqual(['00:30', '14/08/26']);
    expect(insignia().getAttribute('datetime')).toBe('2026-08-14');
    expect(pecesInsignia()[0]).toBe('14');
  });

  test('els dies del canvi d’hora europeu', () => {
    pinta({ id: 'p', title: 'Primavera', date: '2026-03-29' });
    expect(pastilla()).toEqual(['29/03/26']);
    expect(pecesInsignia()[0]).toBe('29');
    pinta({ id: 'o', title: 'Tardor', date: '2026-10-25', time: '02:30' });
    expect(pastilla()).toEqual(['02:30', '25/10/26']);
    expect(pecesInsignia()[0]).toBe('25');
  });

  test('un instant amb desfasament es llig en hora local, el mateix dia que ocorreElDia', () => {
    const item = { id: 'i', title: 'Concert', inici: '2026-10-03T16:00:00Z' };
    pinta(item);
    expect(pastilla()).toEqual(INSTANT_LOCAL[zona].pastilla);
    expect(pecesInsignia()[0]).toBe(INSTANT_LOCAL[zona].dia);
    const [any, mes, dia] = insignia().getAttribute('datetime').split('-').map(Number);
    expect(ocorreElDia(acteAEsdeveniment(item), any, mes - 1, dia)).toBe(true);
  });
});
