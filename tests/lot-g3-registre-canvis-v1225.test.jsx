/**
 * lot-g3-registre-canvis-v1225.test.jsx — Bateria de verificació del Lot G3
 * (Onada v1.2.25 · IDEA-354: Registre de canvis atòmic en 3 columnes a /disseny +
 * versió clicable al peu de la barra lateral).
 *
 * IDEA-442 (v1.2.28) · Porta contigua fail-closed: llig la versió de package.json (1.2.N) i exigix
 * que el Registre de canvis de /disseny porte TOTES les versions v1.2.N, v1.2.N-1, …, v1.2.20, de la
 * més nova a la més vella, sense cap salt ni duplicat, en tres llocs alhora: VERSIONS_REGISTRE
 * (dadesRegistreCanvis.js), CATALOG_ITEMS (manifest.js) i CATALOG_DETAIL_LOADERS (detailRegistry.jsx).
 * Si package.json no diu una 1.2.N llegible, la porta cau: mai passa per omissió.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { MemoryRouter } from '../src/app/contexts/RouterContext';
import RegistreCanvisDisseny from '../src/sections/disseny/registre-canvis/RegistreCanvisDisseny.jsx';
import {
  LLENGUES_REGISTRE_CANVIS,
  TEXTOS_REGISTRE_CANVIS,
  VERSIONS_REGISTRE,
  localitzaItemRegistreCanvis
} from '../src/sections/disseny/registre-canvis/dadesRegistreCanvis.js';
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from '../src/sections/disseny/cataleg/manifest.js';
import { CATALOG_DETAIL_LOADERS } from '../src/sections/disseny/cataleg/detailRegistry.jsx';
import { FITA_V1226, FITA_V1228, FITA_V1229, FITA_V1230 } from '../src/sections/text/pageContent.r10.js';

afterEach(() => {
  cleanup();
});

const ARREL = process.cwd();
const CATEGORIA = 'registre-de-canvis';
/* La v1.2.20 és la més vella del registre atòmic: les d'abans viuen a l'arxiu històric diferit. */
const MENOR_MES_VELL = 20;
const SLUGS_FIXOS = Object.freeze(['conjunt', 'historic']);

/** La versió del paquet com a nombre menor N de 1.2.N; llança si no és una 1.2.N >= 1.2.20 (fail-closed). */
function menorDelPaquet(versio) {
  const coincidencia = /^1\.2\.(\d+)$/.exec(String(versio ?? '').trim());
  if (!coincidencia) throw new Error(`package.json.version no és una 1.2.N: «${versio}»`);
  const menor = Number(coincidencia[1]);
  if (!Number.isSafeInteger(menor) || menor < MENOR_MES_VELL) {
    throw new Error(`package.json.version (1.2.${coincidencia[1]}) és anterior a la v1.2.${MENOR_MES_VELL}`);
  }
  return menor;
}

/** v1.2.N, v1.2.N-1, …, v1.2.20: l'única seqüència acceptada, de la més nova a la més vella. */
function versionsEsperades(menor) {
  return Array.from({ length: menor - MENOR_MES_VELL + 1 }, (_, i) => `v1.2.${menor - i}`);
}

const slugDe = (versio) => versio.replace(/\./g, '-');
const nomEspecimen = (versio) => `EspecimenRegistreCanvisV${versio.slice(1).replace(/\./g, '')}.jsx`;

/**
 * Contrasta una llista observada amb l'esperada i torna els problemes (buida = correcta).
 * Diu la primera discrepància de posició, els duplicats, les absents i les sobrants.
 */
function problemesDeContiguitat(lloc, observades, esperades) {
  const problemes = [];
  const vistes = new Set();
  for (const versio of observades) {
    if (vistes.has(versio)) problemes.push(`${lloc}: ${versio} duplicada`);
    vistes.add(versio);
  }
  for (const versio of esperades) {
    if (!vistes.has(versio)) problemes.push(`${lloc}: falta la ${versio}`);
  }
  const esperadesSet = new Set(esperades);
  for (const versio of vistes) {
    if (!esperadesSet.has(versio)) problemes.push(`${lloc}: ${versio} sobra (fora de v1.2.${MENOR_MES_VELL}…${esperades[0]})`);
  }
  if (observades[0] !== esperades[0]) {
    problemes.push(`${lloc}: la més nova és ${observades[0] ?? '(cap)'} i ha de ser ${esperades[0]}`);
  }
  const posicio = esperades.findIndex((versio, i) => observades[i] !== versio);
  if (posicio >= 0 || observades.length !== esperades.length) {
    problemes.push(`${lloc}: l'ordre ha de ser ${esperades.join(' → ')} i és ${observades.join(' → ')}`);
  }
  return problemes;
}

/** VERSIONS_REGISTRE com a llista de versions; id, itemId i versio han de dir el mateix. */
function versionsDelRegistre(llista) {
  const problemes = [];
  const versions = llista.map((entrada) => {
    const versio = String(entrada?.versio ?? '');
    if (!/^v1\.2\.\d+$/.test(versio)) problemes.push(`VERSIONS_REGISTRE: versio il·legible «${versio}»`);
    if (entrada?.id !== slugDe(versio)) problemes.push(`VERSIONS_REGISTRE: id «${entrada?.id}» no casa amb ${versio}`);
    if (entrada?.itemId !== `${CATEGORIA}-${slugDe(versio)}`) {
      problemes.push(`VERSIONS_REGISTRE: itemId «${entrada?.itemId}» no casa amb ${versio}`);
    }
    return versio;
  });
  return { versions, problemes };
}

/** Els espècimens de versió de CATALOG_ITEMS, en l'ordre del manifest; títol, detailKey i id han de casar. */
function versionsDelManifest(items) {
  const problemes = [];
  const versions = [];
  for (const item of items.filter((i) => i.categoryIds?.[0] === CATEGORIA)) {
    const slug = item.id.slice(`${CATEGORIA}-`.length);
    if (SLUGS_FIXOS.includes(slug)) continue;
    const coincidencia = /^v1-2-(\d+)$/.exec(slug);
    if (!coincidencia) {
      problemes.push(`CATALOG_ITEMS: espècimen desconegut «${item.id}»`);
      continue;
    }
    const versio = `v1.2.${coincidencia[1]}`;
    if (item.title !== versio) problemes.push(`CATALOG_ITEMS: ${item.id} té el títol «${item.title}»`);
    if (item.detailKey !== `${CATEGORIA}/${slug}`) problemes.push(`CATALOG_ITEMS: ${item.id} té el detailKey «${item.detailKey}»`);
    versions.push(versio);
  }
  return { versions, problemes };
}

/** Les claus de versió de CATALOG_DETAIL_LOADERS, en l'ordre del registre; cada una amb el seu espècimen físic. */
function versionsDelsCarregadors(claus, fontRegistre) {
  const problemes = [];
  const versions = [];
  for (const clau of claus.filter((c) => c.startsWith(`${CATEGORIA}/`))) {
    const slug = clau.slice(`${CATEGORIA}/`.length);
    if (SLUGS_FIXOS.includes(slug)) continue;
    const coincidencia = /^v1-2-(\d+)$/.exec(slug);
    if (!coincidencia) {
      problemes.push(`CATALOG_DETAIL_LOADERS: clau desconeguda «${clau}»`);
      continue;
    }
    const versio = `v1.2.${coincidencia[1]}`;
    const fitxer = nomEspecimen(versio);
    if (fontRegistre !== null) {
      const carregador = `'${clau}': lazyRoute(() => import('./detalls/${fitxer}'))`;
      if (!fontRegistre.includes(carregador)) problemes.push(`detailRegistry.jsx: ${clau} no carrega ./detalls/${fitxer}`);
      const cami = path.join(ARREL, 'src/sections/disseny/cataleg/detalls', fitxer);
      if (!existsSync(cami)) {
        problemes.push(`detalls/${fitxer} no existix`);
      } else if (!readFileSync(cami, 'utf8').includes(`versioId="${slug}"`)) {
        problemes.push(`detalls/${fitxer} no pinta versioId="${slug}"`);
      }
    }
    versions.push(versio);
  }
  return { versions, problemes };
}

const VERSIO_PAQUET = JSON.parse(readFileSync(path.join(ARREL, 'package.json'), 'utf8')).version;
const FONT_REGISTRE = readFileSync(path.join(ARREL, 'src/sections/disseny/cataleg/detailRegistry.jsx'), 'utf8');

describe('IDEA-442 · Porta contigua fail-closed del Registre de canvis (package.json → v1.2.20)', () => {
  test('package.json diu una 1.2.N llegible, igual o posterior a la v1.2.20', () => {
    expect(() => menorDelPaquet(VERSIO_PAQUET)).not.toThrow();
  });

  test('VERSIONS_REGISTRE porta exactament v1.2.N … v1.2.20, la més nova primer, sense salts ni duplicats', () => {
    const esperades = versionsEsperades(menorDelPaquet(VERSIO_PAQUET));
    const { versions, problemes } = versionsDelRegistre(VERSIONS_REGISTRE);
    expect([...problemes, ...problemesDeContiguitat('VERSIONS_REGISTRE', versions, esperades)]).toEqual([]);
  });

  test('CATALOG_ITEMS (manifest.js) porta un espècimen per versió, en el mateix ordre, entre la Vista de conjunt i l’Arxiu històric', () => {
    const esperades = versionsEsperades(menorDelPaquet(VERSIO_PAQUET));
    const { versions, problemes } = versionsDelManifest(CATALOG_ITEMS);
    expect([...problemes, ...problemesDeContiguitat('CATALOG_ITEMS', versions, esperades)]).toEqual([]);
    const itemsRc = CATALOG_ITEMS.filter((i) => i.categoryIds[0] === CATEGORIA).map((i) => i.id);
    expect(itemsRc).toEqual([
      `${CATEGORIA}-conjunt`,
      ...esperades.map((versio) => `${CATEGORIA}-${slugDe(versio)}`),
      `${CATEGORIA}-historic`
    ]);
  });

  test('CATALOG_DETAIL_LOADERS (detailRegistry.jsx) porta un carregador diferit per versió, amb el seu espècimen físic', () => {
    const esperades = versionsEsperades(menorDelPaquet(VERSIO_PAQUET));
    const { versions, problemes } = versionsDelsCarregadors(Object.keys(CATALOG_DETAIL_LOADERS), FONT_REGISTRE);
    expect([...problemes, ...problemesDeContiguitat('CATALOG_DETAIL_LOADERS', versions, esperades)]).toEqual([]);
    for (const slug of SLUGS_FIXOS) {
      expect(CATALOG_DETAIL_LOADERS[`${CATEGORIA}/${slug}`], slug).toBeTruthy();
    }
  });

  /* La porta s'ha de poder vore caure: es lleva, es duplica o es desordena cada versió en memòria,
     sobre còpies de les llistes reals, i també es simula un package.json una versió per davant. */
  test('la porta cau si falta, es repetix o es desordena qualsevol versió, i si package.json va per davant', () => {
    const menor = menorDelPaquet(VERSIO_PAQUET);
    const esperades = versionsEsperades(menor);
    const llocs = {
      VERSIONS_REGISTRE: versionsDelRegistre(VERSIONS_REGISTRE).versions,
      CATALOG_ITEMS: versionsDelManifest(CATALOG_ITEMS).versions,
      CATALOG_DETAIL_LOADERS: versionsDelsCarregadors(Object.keys(CATALOG_DETAIL_LOADERS), null).versions
    };
    for (const [lloc, versions] of Object.entries(llocs)) {
      expect(problemesDeContiguitat(lloc, versions, esperades), lloc).toEqual([]);
      for (let i = 0; i < versions.length; i += 1) {
        const senseUna = versions.filter((_, j) => j !== i);
        expect(problemesDeContiguitat(lloc, senseUna, esperades), `${lloc} sense ${versions[i]}`)
          .toContain(`${lloc}: falta la ${versions[i]}`);
        const ambDuplicat = [...versions.slice(0, i + 1), versions[i], ...versions.slice(i + 1)];
        expect(problemesDeContiguitat(lloc, ambDuplicat, esperades), `${lloc} amb ${versions[i]} repetida`)
          .toContain(`${lloc}: ${versions[i]} duplicada`);
      }
      const capgirades = [...versions].reverse();
      expect(problemesDeContiguitat(lloc, capgirades, esperades).length, `${lloc} capgirada`).toBeGreaterThan(0);
      expect(problemesDeContiguitat(lloc, versions, versionsEsperades(menor + 1)), `${lloc} amb package.json 1.2.${menor + 1}`)
        .toContain(`${lloc}: falta la v1.2.${menor + 1}`);
    }
    expect(() => menorDelPaquet('1.3.0')).toThrow();
    expect(() => menorDelPaquet('1.2.19')).toThrow();
    expect(() => menorDelPaquet(undefined)).toThrow();
  });

  test('una clau o un espècimen de versió que no siga v1-2-N fa caure la porta', () => {
    const { problemes: delsCarregadors } = versionsDelsCarregadors([`${CATEGORIA}/v1-2-26b`], FONT_REGISTRE);
    expect(delsCarregadors).toEqual([`CATALOG_DETAIL_LOADERS: clau desconeguda «${CATEGORIA}/v1-2-26b»`]);
    const { problemes: delManifest } = versionsDelManifest([{ id: `${CATEGORIA}-v1-2`, categoryIds: [CATEGORIA] }]);
    expect(delManifest).toEqual([`CATALOG_ITEMS: espècimen desconegut «${CATEGORIA}-v1-2»`]);
    const { problemes: delRegistre } = versionsDelRegistre([{ id: 'v1-2-26', itemId: 'registre-de-canvis-v1-2-26', versio: 'v1.2.026x' }]);
    expect(delRegistre.length).toBeGreaterThan(0);
  });
});

describe('Lot G3 · IDEA-354 · Simetria 5 llengües i catàleg /disseny', () => {
  test('totes les versions i etiquetes del Registre de Canvis són 100 % simètriques en ca/es/en/eu/gl', () => {
    const claus = Object.keys(TEXTOS_REGISTRE_CANVIS.ca).sort();
    for (const lang of LLENGUES_REGISTRE_CANVIS) {
      expect(Object.keys(TEXTOS_REGISTRE_CANVIS[lang]).sort()).toEqual(claus);
    }
    for (const v of VERSIONS_REGISTRE) {
      for (const lang of LLENGUES_REGISTRE_CANVIS) {
        expect(v.data[lang].length).toBeGreaterThan(4);
        expect(v.titol[lang].length).toBeGreaterThan(8);
        expect(v.resum[lang].length).toBeGreaterThan(15);
        expect(v.abast[lang].length).toBeGreaterThan(10);
        expect(v.millores[lang].length).toBeGreaterThanOrEqual(2);
        expect(v.correccions[lang].length).toBeGreaterThanOrEqual(2);
        /* IDEA-442 · Cada llengua porta tants punts com el valencià: cap llengua no perd ni guanya un fet. */
        expect(v.millores[lang].length, `${v.id} · millores · ${lang}`).toBe(v.millores.ca.length);
        expect(v.correccions[lang].length, `${v.id} · correccions · ${lang}`).toBe(v.correccions.ca.length);
      }
    }
  });

  test('la categoria registre-de-canvis existix al manifest de /disseny i cada espècimen es localitza', () => {
    expect(CATALOG_CATEGORIES.find((c) => c.id === CATEGORIA)).toMatchObject({
      id: CATEGORIA,
      label: 'Registre de canvis',
      icon: '📋'
    });
    const itemsRc = CATALOG_ITEMS.filter((i) => i.categoryIds[0] === CATEGORIA);
    expect(itemsRc.length).toBe(VERSIONS_REGISTRE.length + SLUGS_FIXOS.length);
    for (const item of itemsRc) {
      const en = localitzaItemRegistreCanvis(item, 'en');
      expect(en?.categoriaLabel).toBe('Changelog');
    }
  });
});

/* v1.2.28 · Revisió adversarial (28-11-2026) · Les entrades v1.2.28 i v1.2.26 del registre diuen el mateix que les
   cròniques FITA_V1228 i FITA_V1226 de /versions: títols, lliurament coordinat (build 31 i WP 1.1.35), la Safata que depén
   de la migració 143 no aplicada i la norma de la casa («llegixes»). */
describe('v1.2.28 · Revisió adversarial · registre i cròniques de /versions diuen el mateix', () => {
  const entrada = (id) => VERSIONS_REGISTRE.find((v) => v.id === id);
  const sensePrefixDeData = (titol) => titol.slice(titol.indexOf(' · ') + 3);

  test('la v1.2.26: el títol del registre i el de la targeta del catàleg són els de FITA_V1226', () => {
    const v1226 = entrada('v1-2-26');
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      expect(v1226.titol[llengua], llengua).toBe(sensePrefixDeData(FITA_V1226[llengua][0]));
    }
    const targeta = CATALOG_ITEMS.find((i) => i.id === `${CATEGORIA}-v1-2-26`);
    expect(targeta.subtitle).toBe(FITA_V1226.ca[0]);
  });

  test('la v1.2.28: lliurament coordinat amb el build 31 i la Safata pendent de la migració 143, en les cinc llengües', () => {
    const v1228 = entrada('v1-2-28');
    const BOTIGUES = { ca: '1.2.28 (build 31)', es: '1.2.28 (build 31)', en: '1.2.28 (build 31)', eu: '1.2.28 (31. builda)', gl: '1.2.28 (build 31)' };
    const MIGRACIO = { ca: 'migració 143', es: 'migración 143', en: 'migration 143', eu: '143. migrazioa', gl: 'migración 143' };
    const BOTIGUES_FITA = { ca: '1.2.28 (build 31)', es: '1.2.28 (build 31)', en: '1.2.28 (build 31)', eu: '1.2.28 bertsiora (31. builda)', gl: '1.2.28 (build 31)' };
    const SAFATA = { ca: '«Missatges i perfils»', es: '«Mensajes y perfiles»', en: '«Messages and profiles»', eu: '«Mezuak eta profilak»', gl: '«Mensaxes e perfís»' };
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      const abast = v1228.abast[llengua];
      expect(abast, llengua).toContain('1.1.35');
      expect(abast, llengua).toContain('WordPress.org');
      expect(abast, llengua).toContain(BOTIGUES[llengua]);
      expect(abast, llengua).toContain(MIGRACIO[llengua]);
      expect(abast, llengua).toContain(SAFATA[llengua]);
      // La mateixa prudència que la crònica: FITA_V1228 diu el build 31 al paràgraf de l'abast.
      expect(FITA_V1228[llengua][2], llengua).toContain(BOTIGUES_FITA[llengua]);
      const tot = [v1228.titol, v1228.resum, v1228.abast].map((camp) => camp[llengua]).join(' ')
        + [...v1228.millores[llengua], ...v1228.correccions[llengua]].join(' ');
      expect(tot, llengua).not.toMatch(/emoji|llibre únic|libro único|single book|bakarra|Acta Europea|ja no admet|ya no admite|no longer allows|xa non admite|apuntaven a adreces velles|apuntaban a direcciones viejas|pointed to old addresses|apuntaban a enderezos vellos|helbide zaharretara/i);
    }
    const ca = [v1228.resum.ca, ...v1228.millores.ca, ...v1228.correccions.ca].join(' ');
    expect(ca).not.toMatch(/llegeix/);
    expect(CATALOG_ITEMS.find((i) => i.id === `${CATEGORIA}-v1-2-28`).lead).toBe(v1228.resum.ca);
  });
});

/* v1.2.29 · build 32 · WP 1.1.36 (aprovada pel Mestre al xat el 01-12-2026, Frontissa «versions» 2f07fc04) · L'entrada v1.2.29 del registre
   diu el mateix que la crònica FITA_V1229 de /versions: el títol, el lliurament coordinat (build 32 i WP 1.1.36) i els
   modes del menú, que encara no es poden triar i depenen de la migració 144 (l'única que es nomena) i d'una versió
   posterior de l'aplicació, sense res de fora de la directiva de fets. */
describe('v1.2.29 · registre i crònica de /versions diuen el mateix', () => {
  const entrada = (id) => VERSIONS_REGISTRE.find((v) => v.id === id);
  const sensePrefixDeData = (titol) => titol.slice(titol.indexOf(' · ') + 3);

  test('la v1.2.29: el títol del registre i el de la targeta del catàleg són els de FITA_V1229, i va darrere de la v1.2.30', () => {
    const v1229 = entrada('v1-2-29');
    /* v1.2.30 · build 33 · Tall del 02-12-2026: la v1.2.30 obri ara el registre i la v1.2.29 va just darrere. */
    expect(VERSIONS_REGISTRE[1]).toBe(v1229);
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      expect(v1229.titol[llengua], llengua).toBe(sensePrefixDeData(FITA_V1229[llengua][0]));
    }
    const targeta = CATALOG_ITEMS.find((i) => i.id === `${CATEGORIA}-v1-2-29`);
    expect(targeta.subtitle).toBe(FITA_V1229.ca[0]);
    expect(targeta.lead).toBe(v1229.resum.ca);
  });

  test('la v1.2.29: lliurament coordinat amb el build 32 i els modes del menú pendents de la migració 144, en les cinc llengües', () => {
    const v1229 = entrada('v1-2-29');
    const BOTIGUES = { ca: '1.2.29 (build 32)', es: '1.2.29 (build 32)', en: '1.2.29 (build 32)', eu: '1.2.29 (32. builda)', gl: '1.2.29 (build 32)' };
    const MIGRACIO = { ca: 'migració 144', es: 'migración 144', en: 'migration 144', eu: '144. migrazioa', gl: 'migración 144' };
    const BOTIGUES_FITA = { ca: '1.2.29 (build 32)', es: '1.2.29 (build 32)', en: '1.2.29 (build 32)', eu: '1.2.29 bertsiora (32. builda)', gl: '1.2.29 (build 32)' };
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      const abast = v1229.abast[llengua];
      expect(abast, llengua).toContain('1.1.36');
      expect(abast, llengua).toContain('WordPress.org');
      expect(abast, llengua).toContain(BOTIGUES[llengua]);
      expect(abast, llengua).toContain(MIGRACIO[llengua]);
      expect(abast, llengua).toContain('CONTROL');
      // La mateixa prudència que la crònica: FITA_V1229 diu el build 32 al paràgraf de l'abast.
      expect(FITA_V1229[llengua][2], llengua).toContain(BOTIGUES_FITA[llengua]);
      const tot = [v1229.titol, v1229.resum, v1229.abast].map((camp) => camp[llengua]).join(' ')
        + [...v1229.millores[llengua], ...v1229.correccions[llengua]].join(' ');
      // Cap número de migració fora de la 144, cap actualització en calent ni automàtica, cap avís natiu ni eina o agent intern.
      expect([...tot.matchAll(/\b1[34]\d\b/g)].map((m) => m[0]).filter((n) => n !== '144'), llengua).toEqual([]);
      expect(tot, llengua).not.toMatch(/\bOTA\b|over the air|en calent|en caliente|automàtic|automátic|automatic|automatiko|\bpush\b|notificaci|notification|jakinarazpen|Capawesome|popup|IDEA-\d|Claude|Codex|Gemini|MarIA|Gauntlet|Frontissa|Enxufe|\br3\d\b/i);
    }
    expect([v1229.resum.ca, ...v1229.millores.ca, ...v1229.correccions.ca].join(' ')).not.toMatch(/llegeix/);
  });
});

describe('Lot G3 · IDEA-354 · Acordions nadius <details>/<summary> i Expandir/Plegar tot', () => {
  test('Vista de conjunt usa <details>/<summary> sense headings dins <summary> i gestiona aria-expanded', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/disseny?categoria=registre-de-canvis&item=registre-de-canvis-conjunt">
        <RegistreCanvisDisseny versioId="conjunt" llengua="ca" />
      </MemoryRouter>
    );
    const boto = screen.getByTestId('registre-canvis-alterna-tots');
    expect(boto.getAttribute('aria-expanded')).toBe('false');
    expect(boto.textContent).toBe('Expandir tot');

    // Guia modern-web-guidance/accordion: cap heading h1..h6 dins de <summary>
    const summaries = [...container.querySelectorAll('summary')];
    expect(summaries.length).toBe(VERSIONS_REGISTRE.length * 2);
    for (const summary of summaries) {
      expect(summary.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull();
    }

    fireEvent.click(boto);
    expect(boto.getAttribute('aria-expanded')).toBe('true');
    expect(boto.textContent).toBe('Plegar tot');
    for (const d of container.querySelectorAll('details')) {
      expect(d.open).toBe(true);
    }

    fireEvent.click(boto);
    expect(boto.getAttribute('aria-expanded')).toBe('false');
    expect(boto.textContent).toBe('Expandir tot');
  });

  test('una fitxa de versió concreta (v1.2.25) mostra abast, millores, correccions i navegació', () => {
    render(
      <MemoryRouter rutaInicial="/disseny?categoria=registre-de-canvis&item=registre-de-canvis-v1-2-25">
        <RegistreCanvisDisseny versioId="v1-2-25" llengua="en" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('registre-canvis-v1-2-25')).toBeTruthy();
    expect(screen.getByText('Status and scope of this release')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Previous release · v1\.2\.24/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Next release · v1\.2\.26/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Overview/ })).toBeTruthy();
  });

  test('la fitxa de la v1.2.26 restaurada enllaça amb la v1.2.25 i amb la v1.2.27, sense salt', () => {
    render(
      <MemoryRouter rutaInicial="/disseny?categoria=registre-de-canvis&item=registre-de-canvis-v1-2-26">
        <RegistreCanvisDisseny versioId="v1-2-26" llengua="ca" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('registre-canvis-v1-2-26')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Versió anterior · v1\.2\.25/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Versió següent · v1\.2\.27/ })).toBeTruthy();
  });

  test('la fitxa de la versió més nova no té «Versió següent» i enllaça amb la immediatament anterior', () => {
    const [mesNova, anterior] = VERSIONS_REGISTRE;
    render(
      <MemoryRouter rutaInicial={`/disseny?categoria=registre-de-canvis&item=${mesNova.itemId}`}>
        <RegistreCanvisDisseny versioId={mesNova.id} llengua="ca" />
      </MemoryRouter>
    );
    expect(screen.getByTestId(`registre-canvis-${mesNova.id}`)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Versió següent/ })).toBeNull();
    expect(screen.getByRole('link', { name: new RegExp(`Versió anterior · ${anterior.versio.replace(/\./g, '\\.')}`) })).toBeTruthy();
  });

  test('la fitxa historic ofereix la càrrega diferida d’ArxiuHistoricVersions sense inflar l’arrencada', () => {
    render(
      <MemoryRouter rutaInicial="/disseny?categoria=registre-de-canvis&item=registre-de-canvis-historic">
        <RegistreCanvisDisseny versioId="historic" llengua="ca" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('registre-canvis-historic')).toBeTruthy();
    expect(screen.getByTestId('versions-boto-arxiu-historic')).toBeTruthy();
  });
});

/* v1.2.30 · build 33 · WP 1.1.37 (tall de versió del 02-12-2026, ordre del Mestre 23:15 CET) · L'entrada v1.2.30 del
   registre diu el mateix que la crònica FITA_V1230 de /versions: el títol, el lliurament coordinat (build 33 i WP 1.1.37),
   els enllaços que obrin l'aplicació i que l'aplicació encara s'actualitza només per les botigues, sense res de fora de la
   directiva de fets. */
describe('v1.2.30 · registre i crònica de /versions diuen el mateix', () => {
  const entrada = (id) => VERSIONS_REGISTRE.find((v) => v.id === id);
  const sensePrefixDeData = (titol) => titol.slice(titol.indexOf(' · ') + 3);

  test('la v1.2.30: el títol del registre i el de la targeta del catàleg són els de FITA_V1230, i obri el registre', () => {
    const v1230 = entrada('v1-2-30');
    expect(VERSIONS_REGISTRE[0]).toBe(v1230);
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      expect(v1230.titol[llengua], llengua).toBe(sensePrefixDeData(FITA_V1230[llengua][0]));
    }
    const targeta = CATALOG_ITEMS.find((i) => i.id === `${CATEGORIA}-v1-2-30`);
    expect(targeta.subtitle).toBe(FITA_V1230.ca[0]);
    expect(targeta.lead).toBe(v1230.resum.ca);
  });

  test('la v1.2.30: lliurament coordinat amb el build 33 i el connector 1.1.37, en les cinc llengües', () => {
    const v1230 = entrada('v1-2-30');
    const BOTIGUES = { ca: '1.2.30 (build 33)', es: '1.2.30 (build 33)', en: '1.2.30 (build 33)', eu: '1.2.30 (33. builda)', gl: '1.2.30 (build 33)' };
    const BOTIGUES_FITA = { ca: '1.2.30 (build 33)', es: '1.2.30 (build 33)', en: '1.2.30 (build 33)', eu: '1.2.30 bertsiora (33. builda)', gl: '1.2.30 (build 33)' };
    for (const llengua of LLENGUES_REGISTRE_CANVIS) {
      const abast = v1230.abast[llengua];
      expect(abast, llengua).toContain('1.1.37');
      expect(abast, llengua).toContain('WordPress.org');
      expect(abast, llengua).toContain(BOTIGUES[llengua]);
      expect(FITA_V1230[llengua][2], llengua).toContain(BOTIGUES_FITA[llengua]);
      expect(v1230.millores[llengua][1], llengua).toContain('/mur');
      // /legal continua en la 2.5: cap promesa de la política 2.7, que espera els avisos de l'app.
      expect(v1230.millores[llengua].join(' '), llengua).not.toMatch(/\b2\.7\b|\/legal/);
      const tot = [v1230.titol, v1230.resum, v1230.abast].map((camp) => camp[llengua]).join(' ')
        + [...v1230.millores[llengua], ...v1230.correccions[llengua]].join(' ');
      // Cap actualització en calent ni automàtica, cap avís natiu amb nom de servei ni eina o agent intern.
      expect(tot, llengua).not.toMatch(/\bOTA\b|over the air|en calent|en caliente|automàtic|automátic|automatic|automatiko|\bpush\b|notificaci|notification|jakinarazpen|Capawesome|popup|IDEA-\d|Claude|Codex|Gemini|MarIA|Gauntlet|Frontissa|Enxufe|\br3\d\b|Android/i);
    }
    expect([v1230.resum.ca, ...v1230.millores.ca, ...v1230.correccions.ca].join(' ')).not.toMatch(/llegeix/);
  });
});
