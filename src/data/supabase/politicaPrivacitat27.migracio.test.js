// @vitest-environment node
/* Onada 261201_1533 · Carril 1 · la 2.7 és una PROPOSTA a la migració 20261202090000 (NO aplicada: l'aplica
   el Mestre en publicar /legal 2.7). Substituïx la 2.6 de 2611080440, que no s'aplica mai: la seua
   vigència del 8-11-2026 seria retroactiva (F07). Mentrestant el client continua mostrant, servint i
   enviant la 2.5. T19 (v1.2.30): el Mestre fixa la data el 2-12-2026, i la migració, la 152 del
   catàleg (append-only darrere d'S5 i d'S6), ja la porta. Esta prova:
     1. segella la plantilla (el text amb el marcador de data del Mestre, reconstruïda de la migració
        amb plantillaPolitica27) pel seu hash i la seua longitud, i la migració com exactament eixa
        plantilla fixada amb DATA_DEL_MESTRE (text, empremta definitiva i bytes del fitxer);
     2. comprova la cadena forense 2.7 → 2.6 (llista blanca de legalR27Forense.js) → 2.5 servida;
     3. ancora cada afirmació dels 5L al codi real (push natiu, avís cec, esborrats, OTA);
     4. documenta l'estat de la línia 5 (OTA): «condicional pendent» mentre la build no porta la clau
        pública de LiveUpdate ni src/natiu/actualitzacioOta.js, i el text ho diu a cada frase;
     5. prova la porta de publicació (F08) amb la vigència per versió. */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { PAGE_COPY } from '../../sections/text/pageContent.js';
import { legalContent } from '../../sections/text/legalContent.js';
import { VERSIO_POLITICA_PRIVACITAT } from '../../config/politicaPrivacitat.js';
import { TEXTOS_AVISOS } from '../../sections/xat/useAvisosPushXat.js';
import { TEXTOS_PINDOLA } from '../../sections/xat/components/PindolaAvisosPushXat.jsx';
import { TEXTOS_AVIS, AVIS_NATIU } from '../../../supabase/functions/notifica-xat/natius.js';
import { legal26A25 } from '../../../tests/helpers/legalR54Forense.js';
import {
  CANVIS_NLNET_R27, CANVIS_OTA_R27, CANVIS_PUSH_NATIU_R27, CANVIS_R27, CANVIS_ROTUL_R27, CONDICIO_OTA, DELIM_27,
  MARCADOR_DATA, MIGRACIO_27, PRIMER_DIA_27, ambMarcador, avuiAMadrid, comprovaNoRetroactiva, dataDelRotul27, fixaDataPolitica27, legal26A27, legal27A25,
  legal27A26, plantillaPolitica27, rotulAmbData, vigenciaSql
} from '../../../tests/helpers/legalR27Forense.js';
import { VIGENCIA, verificaPoliticaPublicada, vigenciaDeSql } from '../../../tooling/privacy/verifica-politica-publicada.mjs';

const ARREL = new URL('../../../', import.meta.url);
const ruta = (nom) => new URL(nom, ARREL);
const llig = (nom) => readFileSync(ruta(nom), 'utf8');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const NET = (s) => s.replace(/\s+/g, ' ').trim();
const pla = (s) => NET(s.replace(/<[^>]+>/g, ''));

const SQL = llig(`supabase/migrations/${MIGRACIO_27}`);
const HTML = SQL.split(DELIM_27)[1];
/* T19 · La data del Mestre (ordre del 2-12-2026): la migració porta el text amb eixa data, la seua empremta
   definitiva i, als bytes del fitxer, l'SQL exacte que el Mestre aplicarà a mà. */
const DATA_DEL_MESTRE = '2026-12-02';
const HASH_FIXAT = '39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3';
const LONGITUD_FIXADA = 65316;
const SHA_FITXER_27 = '38cf33ab3eadf8204483a9f114e21c40f1ebfc0427454cd16826de054593cd97';
/* La plantilla (el text 2.7 amb el marcador de data), reconstruïda de la migració: l'empremta que es comprova sempre. */
const SQL_PLANTILLA = plantillaPolitica27(SQL);
const HTML_PLANTILLA = SQL_PLANTILLA.split(DELIM_27)[1];
const HASH_PLANTILLA = '6399add169e9fcb52a5107108ccc3ba72cfa28f0d6358da2e949829d73eacaf3';
const LONGITUD_PLANTILLA = 65314;
const SQL_26 = llig('supabase/migrations/2611080440_politica_privacitat_2_6.sql');
const HTML_26 = SQL_26.split('$politica_2_6$')[1];
const HASH_26 = '7db70d0101ef51d095ed94110ed560bbd010f62d7d1b8ccf6b0d3f6cc9901d4e';
const SHA_25 = 'ea13f0c4ca8f69ebf8c29035d6f7804d401d48dbdc6e3b5d5fb2b1b975fc1fc7';
const SERVIT = PAGE_COPY.legal.html;

/** Un apartat del text (`<h4>N. …` fins al següent `<h4>`, o fins al final). */
function apartat(html, numero) {
  const inici = html.indexOf(`<h4>${numero}. `);
  const seguent = html.indexOf('<h4>', inici + 4);
  expect([numero, inici > 0]).toEqual([numero, true]);
  return html.slice(inici, seguent < 0 ? undefined : seguent);
}

/* Les sentències del codi: es pleguen els cossos $…$, es lleven els comentaris i es pleguen les cadenes. */
const sentencies = (sql) => sql.replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, () => '$$cos$$').split('\n').map((l) => l.replace(/--.*$/, '')).join('\n')
  .replace(/'(?:[^']|'')*'/g, "'txt'").split(';').map((s) => NET(s).toLowerCase()).filter(Boolean);
const SENTENCIES_27 = ['begin', "set local lock_timeout = 'txt'", "set local statement_timeout = 'txt'", 'do $$cos$$',
  "insert into public.politiques_privacitat (versio, vigent_des_de, url, text_sha256, text_complet, mecanisme, resum_canvis) values ( 'txt', timestamptz 'txt', 'txt', 'txt', $$cos$$, 'txt', 'txt' ) on conflict (versio) do nothing",
  'do $$cos$$', 'commit'];

const guardaData = (vigencia) => `declare
  v_vigent constant text := ${vigencia};
  v_des_de timestamptz;
begin
  if v_vigent !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} 00:00:00[+]0[12]$' then
    raise exception 'SDP-RGPD-027: la política 2.7 encara no té la data de vigència fixada pel Mestre. Fixa-la amb node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu, que recalcula l''empremta, i torna a comprovar el SHA-256 del fitxer abans d''aplicar-la. No s''ha inserit res.' using errcode = '22023';
  end if;
  v_des_de := v_vigent::timestamptz;
  if exists (select 1 from public.politiques_privacitat p where p.versio = '2.7') then
    return;
  end if;
  if v_des_de < timestamptz '2026-12-01 00:00:00+01'
    or exists (select 1 from public.politiques_privacitat p where p.vigent_des_de >= v_des_de) then
    raise exception 'SDP-RGPD-028: la vigència % de la política 2.7 seria retroactiva (anterior al 2026-12-01, quan es va escriure, o no posterior a la d''una altra versió). Cal una data nova, que torna a canviar el rètol i l''empremta. No s''ha inserit res.', v_des_de using errcode = '22023';
  end if;
end;`;
const guardaIdentitat = (empremta, vigencia) => `begin
  if not exists (
    select 1 from public.politiques_privacitat
    where versio = '2.7'
      and url = '/legal'
      and text_sha256 = '${empremta}'
      and text_complet is not null
      and vigent_des_de = timestamptz ${vigencia}
  ) then
    raise exception 'SDP-RGPD-021: la política 2.7 preexistent no coincidix amb el text, la data o URL esperats; no es modifica cap versió segellada.' using errcode = '42501';
  end if;
end;`;
/* Sense els comentaris de línia d'un cos plpgsql (en porten amb apòstrofs). */
const cosSenseComentaris = (cos) => NET(cos.split('\n').map((l) => l.replace(/^\s*--.*$/, '')).join('\n'));

/** Els problemes de la migració 2.7 (amb el marcador o amb la data del Mestre); [] vol dir que és la decidida. */
function problemes27(sql) {
  const errors = [];
  const parts = sql.split(DELIM_27);
  if (parts.length !== 3) return ['delimitador'];
  const [cap, html, cua] = parts;
  let plantilla, iso;
  try { plantilla = ambMarcador(html); iso = dataDelRotul27(html); } catch { return ['rètol']; }
  if (sha(plantilla) !== HASH_PLANTILLA || plantilla.length !== LONGITUD_PLANTILLA) errors.push('text');
  const empremta = sha(html);
  const vigencia = iso === null ? `'${MARCADOR_DATA}'` : `'${vigenciaSql(iso)}'`;
  if (!cap.includes(`\n  '2.7',\n  timestamptz ${vigencia},\n  '/legal',\n  '${empremta}',\n`)) errors.push('fila');
  if (!cap.includes(`-- select text_sha256 = '${empremta}' as segellada_2_7 from public.politiques_privacitat where versio = '2.7';\n`)) errors.push('postcheck');
  const data = sql.split('$guarda_data_2_7$');
  if (data.length !== 3 || cosSenseComentaris(data[1]) !== NET(guardaData(vigencia))) errors.push('guarda de data');
  const identitat = sql.split('$verifica_politica_2_7$');
  if (identitat.length !== 3 || NET(identitat[1]) !== NET(guardaIdentitat(empremta, vigencia))) errors.push('guarda d’identitat');
  if (JSON.stringify(sentencies(sql)) !== JSON.stringify(SENTENCIES_27)) errors.push('sentències');
  for (const marca of ["NO aplicada: l'aplica el Mestre, mai\n-- un agent, en publicar /legal 2.7.", 'ABANS (lectura):', 'DESPRÉS (lectura):', 'ORDRE:', 'INVERSA:', 'Substituïx la proposta 2.6 de 2611080440, que no s\'aplica mai']) {
    if (!sql.includes(marca)) errors.push(marca);
  }
  if (sql.split(MARCADOR_DATA).length !== (iso === null ? 5 : 1)) errors.push('marcador');
  if (cua.length > 4000) errors.push('cua');
  /* Gauntlet T22 L27-01 · La capçalera diu la data de la fila: la línia DATA DEL MESTRE i, just davall, l'ordre
     --data … --escriu (a la plantilla, «sense fixar» i AAAA-MM-DD); cap altra data que la de la fila o el primer
     dia, i «ja és la definitiva» només amb la data fixada. */
  const capcalera = cap.slice(0, cap.indexOf('\nbegin;\n') + 1);
  const linies = capcalera.split('\n');
  const k = linies.findIndex((l) => l.startsWith('-- DATA DEL MESTRE:'));
  const [diuData, diuOrdre] = iso === null
    ? ['-- DATA DEL MESTRE: sense fixar (plantilla).', '--   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu']
    : [`-- DATA DEL MESTRE: ${iso} (vigència ${vigenciaSql(iso)}), fixada sobre la plantilla amb`, `--   node tests/helpers/legalR27Forense.js --data ${iso} --escriu`];
  if (k < 0 || linies.filter((l) => l.startsWith('-- DATA DEL MESTRE:')).length !== 1 || !linies[k].startsWith(diuData) || (iso !== null && linies[k] !== diuData)
    || linies[k + 1] !== diuOrdre || linies.filter((l) => l.includes('legalR27Forense.js --data')).length !== 1
    || (capcalera.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? []).some((d) => d !== iso && d !== PRIMER_DIA_27)
    || capcalera.includes("L'empremta\n-- d'ací ja és la definitiva") !== (iso !== null)) errors.push('capçalera');
  return errors;
}

describe('/legal 2.7 (20261202090000, NO aplicada): plantilla segellada, append-only i encadenada fins a la 2.5', () => {
  test('/legal continua servint la 2.5 segellada; la 2.7 viu només dins de la migració', () => {
    expect(SERVIT).toBe(legalContent.html);
    expect([SERVIT.length, sha(SERVIT)]).toEqual([59594, SHA_25]);
    expect(VERSIO_POLITICA_PRIVACITAT).toBe('2.5');
    expect(SERVIT).not.toMatch(/Versió 2\.[67]/);
  });

  test('la plantilla 2.7 té el seu hash i la seua longitud, i la migració és la decidida', () => {
    expect(HTML_PLANTILLA.includes(MARCADOR_DATA)).toBe(true);
    expect([HTML_PLANTILLA.length, sha(HTML_PLANTILLA)]).toEqual([LONGITUD_PLANTILLA, HASH_PLANTILLA]);
    expect(problemes27(SQL_PLANTILLA)).toEqual([]);
    expect(problemes27(SQL)).toEqual([]);
    expect(pla(HTML_PLANTILLA)).toContain(`Versió 2.7 · En vigor des del ${MARCADOR_DATA}.`);
    /* Gauntlet T22 L27-01 · La plantilla reconstruïda també té la capçalera de plantilla: cap rastre de la data del Mestre. */
    expect(SQL_PLANTILLA).not.toContain(DATA_DEL_MESTRE);
    expect(SQL_PLANTILLA).toContain('\n-- DATA DEL MESTRE: sense fixar (plantilla). Es fixa, mai amb un dia ja passat, amb\n--   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu\n');
    expect(SQL_PLANTILLA).not.toContain('ja és la definitiva');
  });

  /* T19 · La migració és la plantilla fixada amb la data del Mestre i res més: el mateix text llevat del rètol, la
     vigència als tres llocs i l'empremta definitiva als tres llocs, i els bytes exactes del fitxer. */
  test('la data del Mestre (2026-12-02): la migració és exactament la plantilla fixada amb eixa data', () => {
    expect(SQL).not.toContain(MARCADOR_DATA);
    expect(dataDelRotul27(HTML)).toBe(DATA_DEL_MESTRE);
    expect([HTML.length, sha(HTML)]).toEqual([LONGITUD_FIXADA, HASH_FIXAT]);
    expect(sha(SQL)).toBe(SHA_FITXER_27);
    const fixada = fixaDataPolitica27(SQL_PLANTILLA, DATA_DEL_MESTRE);
    expect(fixada.sql).toBe(SQL);
    expect([fixada.html, fixada.sha256, fixada.length, fixada.vigentDesDe]).toEqual([HTML, HASH_FIXAT, LONGITUD_FIXADA, '2026-12-02 00:00:00+01']);
    expect(SQL.split(HASH_FIXAT)).toHaveLength(4);
    expect(SQL).not.toContain(HASH_PLANTILLA);
    expect(SQL.split("'2026-12-02 00:00:00+01'")).toHaveLength(4);
    expect(ambMarcador(HTML)).toBe(HTML_PLANTILLA);
    expect(pla(HTML)).toContain('Versió 2.7 · En vigor des del 2 de desembre de 2026.');
    expect(vigenciaDeSql(SQL, '2.7')).toBe('2026-12-02T00:00:00+01:00');
    /* Mai retroactiva per construcció: posterior al dia que es va escriure i a la vigència de la 2.6 (2026-11-08). */
    expect(DATA_DEL_MESTRE >= PRIMER_DIA_27).toBe(true);
    expect(Date.parse('2026-12-02T00:00:00+01:00')).toBeGreaterThan(Date.parse(VIGENCIA['2.6']));
    /* I la plantilla reconstruïda és un punt fix: tornar-la a reconstruir no la canvia. */
    expect(plantillaPolitica27(SQL_PLANTILLA)).toBe(SQL_PLANTILLA);
  });

  test('cadena forense: 2.7 → 2.6 (7db70d01…) → 2.5 servida, i 2.6 + llista blanca = 2.7', () => {
    expect(sha(HTML_26)).toBe(HASH_26);
    expect(legal27A26(HTML)).toBe(HTML_26);
    expect(legal27A26(HTML_PLANTILLA)).toBe(HTML_26);
    expect(legal26A27(HTML_26)).toBe(HTML_PLANTILLA);
    expect(legal27A25(HTML)).toBe(SERVIT);
    expect(legal26A25(legal27A26(HTML))).toBe(SERVIT);
    expect(() => legal27A26(HTML + HTML)).toThrow();
    expect(() => legal27A26(HTML.replace('Firebase Hosting', 'Firebase Hostin'))).toThrow();
    expect(() => legal27A26(HTML.replace('Versió 2.7', 'Versió 2.8'))).toThrow();
    expect(() => legal26A27(HTML)).toThrow();
  });

  test('la llista blanca: cada parell és d’un tema declarat i cada frase d’OTA diu que és condicional', () => {
    expect(CANVIS_R27).toHaveLength(13);
    expect(new Set(CANVIS_R27).size).toBe(CANVIS_ROTUL_R27.length + CANVIS_NLNET_R27.length + CANVIS_PUSH_NATIU_R27.length + CANVIS_OTA_R27.length);
    for (const [abans, despres] of CANVIS_R27) {
      expect(HTML_26.split(abans).length, abans.slice(0, 60)).toBe(2);
      expect(HTML_PLANTILLA.split(despres).length, despres.slice(0, 60)).toBe(2);
      /* Cap frase enganxada a la següent (els dominis i les claus amb punts no compten). */
      expect(pla(despres).replace(/\b[\w-]+(?:\.[\w-]+)+\b/g, 'X'), despres.slice(0, 60)).not.toMatch(/[a-zà-úï)»][.;:?!][A-ZÀ-Úa-zà-ú«(]/);
    }
    for (const [, despres] of CANVIS_OTA_R27) expect(pla(despres), despres.slice(0, 60)).toMatch(CONDICIO_OTA);
    for (const [, despres] of CANVIS_PUSH_NATIU_R27) expect(pla(despres), despres.slice(0, 60)).toMatch(/aplicació per al mòbil|APNs|FCM/);
    for (const [, despres] of [...CANVIS_PUSH_NATIU_R27, ...CANVIS_NLNET_R27, ...CANVIS_ROTUL_R27]) expect(pla(despres)).not.toMatch(CONDICIO_OTA);
  });

  test('apartat 1: la subvenció de NLnet no es va concedir (la mateixa candidatura que diu /fediversity)', () => {
    const lead = PAGE_COPY.fediversity.lead;
    for (const fet of ['2026-08-1a6', 'no va passar la primera selecció', 'No s’ha concedit finançament']) expect(lead).toContain(fet);
    const u = pla(apartat(HTML, 1));
    expect(u).toContain('La candidatura 2026-08-1a6 de Sóc de Poble a la convocatòria europea NGI Fediversity, de NLnet, no va passar la primera selecció, i no s\'ha concedit cap subvenció.');
    expect(pla(HTML)).not.toMatch(/50\.000|subvenció europea de NLnet|responsable davant la subvenció/);
    expect(pla(HTML_26)).toContain('responsable davant la subvenció europea de NLnet (50.000 €)');
  });
});

/* Sobre la plantilla (la migració abans de fixar-la): qualsevol altra data possible, i mai dues vegades. */
describe('la data del Mestre: marcador guardat, mai retroactiva, empremta recalculada', () => {
  const fixat = fixaDataPolitica27(SQL_PLANTILLA, '2026-12-03');

  test('fixar la data treu el marcador, recalcula l’empremta a tots els llocs i conserva la plantilla', () => {
    expect(fixat.sql).not.toContain(MARCADOR_DATA);
    expect(fixat.sha256).toBe(sha(fixat.html));
    expect(fixat.sha256).not.toBe(HASH_PLANTILLA);
    expect(fixat.sql.split(fixat.sha256)).toHaveLength(4);
    expect(fixat.sql).not.toContain(HASH_PLANTILLA);
    expect(fixat.vigentDesDe).toBe('2026-12-03 00:00:00+01');
    expect(fixat.sql.split("'2026-12-03 00:00:00+01'")).toHaveLength(4);
    /* Gauntlet T22 L27-01 · La capçalera diu la data nova, i cap rastre de la del Mestre. */
    expect(fixat.sql).not.toContain(DATA_DEL_MESTRE);
    expect(fixat.sql).toContain('\n-- DATA DEL MESTRE: 2026-12-03 (vigència 2026-12-03 00:00:00+01), fixada sobre la plantilla amb\n--   node tests/helpers/legalR27Forense.js --data 2026-12-03 --escriu\n');
    expect(problemes27(fixat.sql)).toEqual([]);
    expect(ambMarcador(fixat.html)).toBe(HTML_PLANTILLA);
    expect(plantillaPolitica27(fixat.sql)).toBe(SQL_PLANTILLA);
    expect(legal27A25(fixat.html)).toBe(SERVIT);
    expect(pla(fixat.html)).toContain('Versió 2.7 · En vigor des del 3 de desembre de 2026.');
    expect(vigenciaDeSql(fixat.sql, '2.7')).toBe('2026-12-03T00:00:00+01:00');
  });

  test('el rètol es llig com els de la 2.3 a la 2.6 (amb «de l’» davant de l’1 i de l’11) i l’horari és el de Madrid', () => {
    expect(pla(rotulAmbData('2026-12-01'))).toBe("Versió 2.7 · En vigor des de l'1 de desembre de 2026. Substitueix qualsevol versió anterior d'aquest text.");
    expect(pla(rotulAmbData('2027-04-11'))).toBe("Versió 2.7 · En vigor des de l'11 d'abril de 2027. Substitueix qualsevol versió anterior d'aquest text.");
    expect([vigenciaSql('2027-01-15'), vigenciaSql('2027-07-15')]).toEqual(['2027-01-15 00:00:00+01', '2027-07-15 00:00:00+02']);
    expect(dataDelRotul27(fixaDataPolitica27(SQL_PLANTILLA, '2027-08-05').html)).toBe('2027-08-05');
  });

  test('mai una data retroactiva ni inexistent, i mai dues vegades', () => {
    expect(() => fixaDataPolitica27(SQL_PLANTILLA, '2026-11-30')).toThrow(RangeError);
    expect(() => fixaDataPolitica27(SQL_PLANTILLA, '2026-11-08')).toThrow(RangeError);
    for (const dolenta of ['2026-12-32', '2027-02-29', '3-12-2026', '', 'demà']) expect(() => fixaDataPolitica27(SQL_PLANTILLA, dolenta), dolenta).toThrow();
    expect(() => fixaDataPolitica27(fixat.sql, '2026-12-04')).toThrow();
    /* La migració real ja porta la data del Mestre: no es pot tornar a fixar (ni amb la mateixa data). */
    for (const data of [DATA_DEL_MESTRE, '2026-12-03']) expect(() => fixaDataPolitica27(SQL, data), data).toThrow();
    /* La inversa tampoc no accepta una data o una empremta que no són a tots els llocs. */
    expect(() => plantillaPolitica27(SQL.replace(`  '${HASH_FIXAT}',`, `  '${'0'.repeat(64)}',`))).toThrow();
    expect(() => plantillaPolitica27(SQL.replace("  timestamptz '2026-12-02 00:00:00+01',", "  timestamptz '2026-12-03 00:00:00+01',"))).toThrow();
  });

  test('en fixar-la, la línia d’ordres rebutja un dia anterior al d’avui a Madrid', () => {
    expect(avuiAMadrid(new Date('2026-12-01T22:59:59Z'))).toBe('2026-12-01');
    expect(avuiAMadrid(new Date('2026-12-01T23:00:00Z'))).toBe('2026-12-02');
    expect(comprovaNoRetroactiva('2026-12-03', '2026-12-03')).toBe('2026-12-03');
    expect(comprovaNoRetroactiva('2026-12-04', '2026-12-03')).toBe('2026-12-04');
    expect(() => comprovaNoRetroactiva('2026-12-02', '2026-12-03')).toThrow(RangeError);
    expect(() => comprovaNoRetroactiva('2026-12-31', 'demà')).toThrow();
  });

  /* T19 · Sobre una còpia de la plantilla en un directori temporal (la mateixa línia d'ordres, la mateixa ruta
     relativa): mostra l'empremta, només escriu amb --escriu i mai fixa dues vegades. La migració real, que ja
     porta la data del Mestre, la rebutja tancada i no es toca. */
  test('la línia d’ordres només mostra l’empremta (sense --escriu no toca la migració) i falla tancada', () => {
    const helper = fileURLToPath(new URL('tests/helpers/legalR27Forense.js', ARREL));
    const avui = avuiAMadrid();
    const esperat = fixaDataPolitica27(SQL_PLANTILLA, avui);
    const copia = mkdtempSync(join(realpathSync(tmpdir()), 'legal27-cli-'));
    try {
      mkdirSync(join(copia, 'tests/helpers'), { recursive: true });
      mkdirSync(join(copia, 'supabase/migrations'), { recursive: true });
      for (const f of ['legalR27Forense.js', 'legalR54Forense.js', 'legalR54IAIA.js']) copyFileSync(fileURLToPath(new URL(`tests/helpers/${f}`, ARREL)), join(copia, 'tests/helpers', f));
      const helperCopia = join(copia, 'tests/helpers/legalR27Forense.js'), migracioCopia = join(copia, 'supabase/migrations', MIGRACIO_27);
      writeFileSync(migracioCopia, SQL_PLANTILLA);
      const bo = spawnSync(process.execPath, [helperCopia, '--data', avui], { encoding: 'utf8' });
      expect(bo.status, bo.stderr).toBe(0);
      expect(JSON.parse(bo.stdout)).toEqual({ migracio: MIGRACIO_27, vigent_des_de: esperat.vigentDesDe, text_sha256: esperat.sha256, longitud: esperat.length, escrita: false });
      expect(readFileSync(migracioCopia, 'utf8')).toBe(SQL_PLANTILLA);
      for (const args of [['--data', '2026-11-30'], ['--data'], [], ['--data', '2026-12-03', '--forca']]) {
        const dolent = spawnSync(process.execPath, [helperCopia, ...args], { encoding: 'utf8' });
        expect(dolent.status, args.join(' ')).toBe(1);
      }
      expect(readFileSync(migracioCopia, 'utf8')).toBe(SQL_PLANTILLA);
      const escriu = spawnSync(process.execPath, [helperCopia, '--data', avui, '--escriu'], { encoding: 'utf8' });
      expect(escriu.status, escriu.stderr).toBe(0);
      expect(JSON.parse(escriu.stdout).escrita).toBe(true);
      expect(readFileSync(migracioCopia, 'utf8')).toBe(esperat.sql);
      const segona = spawnSync(process.execPath, [helperCopia, '--data', avui, '--escriu'], { encoding: 'utf8' });
      expect(segona.status).toBe(1);
      expect(readFileSync(migracioCopia, 'utf8')).toBe(esperat.sql);
    } finally { rmSync(copia, { recursive: true, force: true }); }
    for (const args of [['--data', avui], ['--data', avui, '--escriu'], ['--data', '2026-11-30'], ['--data'], [], ['--data', '2026-12-03', '--forca']]) {
      const dolent = spawnSync(process.execPath, [helper, ...args], { encoding: 'utf8' });
      expect(dolent.status, args.join(' ')).toBe(1);
    }
    expect(llig(`supabase/migrations/${MIGRACIO_27}`)).toBe(SQL);
  });

  /* Gauntlet T22 L27-01 · Si el dia de la vigència passa sense publicar-la: dos passos sobre una còpia de la migració
     REAL (la datada), --plantilla i després --data AAAA-MM-DD --escriu amb una data futura. Fila, rètol, empremta i
     capçalera queden coherents; --plantilla és exclusiu amb --data i la doble fixació continua refusada tancada. */
  test('la línia d’ordres torna a datar-la en dos passos: --plantilla i després --data … --escriu', () => {
    const avui = avuiAMadrid();
    const futura = new Date(Date.parse(`${avui}T12:00:00Z`) + 30 * 86400000).toISOString().slice(0, 10);
    const esperat = fixaDataPolitica27(SQL_PLANTILLA, futura);
    const copia = mkdtempSync(join(realpathSync(tmpdir()), 'legal27-cli-'));
    const executa = (...args) => spawnSync(process.execPath, [join(copia, 'tests/helpers/legalR27Forense.js'), ...args], { encoding: 'utf8' });
    try {
      mkdirSync(join(copia, 'tests/helpers'), { recursive: true });
      mkdirSync(join(copia, 'supabase/migrations'), { recursive: true });
      for (const f of ['legalR27Forense.js', 'legalR54Forense.js', 'legalR54IAIA.js']) copyFileSync(fileURLToPath(new URL(`tests/helpers/${f}`, ARREL)), join(copia, 'tests/helpers', f));
      const migracioCopia = join(copia, 'supabase/migrations', MIGRACIO_27);
      /* --plantilla la fixa en sec abans d'escriure; si no torna o no és canònica, ix amb 1 i no escriu res. (a) Una
         migració datada amb un marcador de més a la capçalera. (b) Revisió T22 de L27-01, esmena 2: una datada i
         coherent (empremta i capçalera recalculades) amb un text que cita el marcador entre cometes;
         plantillaPolitica27 la invertix, però fixar-la de nou canviaria el text, i només la comparació de bytes ho
         veu. (c) Esmena 4: plantilles amb una capçalera que no és la canònica, que abans només fallaven amb --data. */
      const ambMarcadorDeMes = SQL.replace('-- ABANS (lectura):', `-- '${MARCADOR_DATA}'\n-- ABANS (lectura):`);
      const htmlCita = HTML.replace('NIF 21476359V', `NIF 21476359V '${MARCADOR_DATA}'`);
      const ambCita = [SQL.split(DELIM_27)[0], htmlCita, SQL.split(DELIM_27)[2]].join(DELIM_27).split(HASH_FIXAT).join(sha(htmlCita))
        .replace(`la de la plantilla era ${HASH_PLANTILLA.slice(0, 8)}…`, `la de la plantilla era ${sha(ambMarcador(htmlCita)).slice(0, 8)}…`);
      expect(fixaDataPolitica27(plantillaPolitica27(ambCita), DATA_DEL_MESTRE).sql).not.toBe(ambCita);
      /* La plantilla que feia el codi d'abans de L27-01: el marcador al rètol i a la fila, però la capçalera datada. */
      const capcaleraData = (s) => s.slice(s.indexOf('\n-- DATA DEL MESTRE:'), s.indexOf('\n-- Mai una data retroactiva'));
      const plantillaAmbCapcaleraVella = SQL_PLANTILLA.split(capcaleraData(SQL_PLANTILLA)).join(capcaleraData(SQL));
      const plantillaAmbCapcaleraEstranya = SQL_PLANTILLA.replace('sense fixar (plantilla).', 'sense fixar.');
      /* plantillaPolitica27 torna una plantilla tal qual, sense validar-la: per això la fixació en sec. */
      for (const t of [plantillaAmbCapcaleraVella, plantillaAmbCapcaleraEstranya]) expect(plantillaPolitica27(t)).toBe(t);
      for (const [nom, sql, error] of [['marcador de més', ambMarcadorDeMes, /marcador de data/], ['text que cita el marcador', ambCita, /no torna exactament/],
        ['plantilla amb la capçalera d’una data', plantillaAmbCapcaleraVella, /capçalera de la plantilla/], ['plantilla amb una capçalera estranya', plantillaAmbCapcaleraEstranya, /capçalera de la plantilla/]]) {
        expect(sql, nom).not.toBe(nom.startsWith('plantilla') ? SQL_PLANTILLA : SQL);
        writeFileSync(migracioCopia, sql);
        const refusada = executa('--plantilla');
        expect([refusada.status, refusada.stdout], nom).toEqual([1, '']);
        expect(refusada.stderr, nom).toMatch(error);
        expect(readFileSync(migracioCopia, 'utf8'), nom).toBe(sql);
      }
      writeFileSync(migracioCopia, SQL);
      for (const args of [['--data', futura], ['--data', futura, '--escriu'], ['--plantilla', '--data', futura], ['--data', futura, '--plantilla'], ['--plantilla', '--escriu'], ['--plantilla', '--plantilla']]) {
        const dolent = executa(...args);
        expect(dolent.status, args.join(' ')).toBe(1);
        expect(readFileSync(migracioCopia, 'utf8'), args.join(' ')).toBe(SQL);
      }
      const plantilla = executa('--plantilla');
      expect(plantilla.status, plantilla.stderr).toBe(0);
      expect(JSON.parse(plantilla.stdout)).toEqual({ migracio: MIGRACIO_27, plantilla: true, vigent_des_de: null, text_sha256: HASH_PLANTILLA, longitud: LONGITUD_PLANTILLA, escrita: true });
      expect(readFileSync(migracioCopia, 'utf8')).toBe(SQL_PLANTILLA);
      expect(executa('--plantilla').status).toBe(0);
      expect(readFileSync(migracioCopia, 'utf8')).toBe(SQL_PLANTILLA);
      const escriu = executa('--data', futura, '--escriu');
      expect(escriu.status, escriu.stderr).toBe(0);
      expect(JSON.parse(escriu.stdout)).toEqual({ migracio: MIGRACIO_27, vigent_des_de: esperat.vigentDesDe, text_sha256: esperat.sha256, longitud: esperat.length, escrita: true });
      const nova = readFileSync(migracioCopia, 'utf8');
      expect(nova).toBe(esperat.sql);
      expect(problemes27(nova)).toEqual([]);
      expect(nova).not.toContain(DATA_DEL_MESTRE);
      const htmlNou = nova.split(DELIM_27)[1];
      expect([dataDelRotul27(htmlNou), sha(htmlNou)]).toEqual([futura, esperat.sha256]);
      expect(nova.split(esperat.sha256)).toHaveLength(4);
      expect(nova.split(`'${vigenciaSql(futura)}'`)).toHaveLength(4);
      expect(vigenciaDeSql(nova, '2.7')).toBe(`${vigenciaSql(futura).replace(' ', 'T')}:00`);
      expect(nova).toContain(`\n-- DATA DEL MESTRE: ${futura} (vigència ${vigenciaSql(futura)}), fixada sobre la plantilla amb\n--   node tests/helpers/legalR27Forense.js --data ${futura} --escriu\n`);
      expect(plantillaPolitica27(nova)).toBe(SQL_PLANTILLA);
      for (const data of [futura, avui]) {
        const segona = executa('--data', data, '--escriu');
        expect(segona.status, data).toBe(1);
      }
      expect(readFileSync(migracioCopia, 'utf8')).toBe(esperat.sql);
    } finally { rmSync(copia, { recursive: true, force: true }); }
    expect(sha(llig(`supabase/migrations/${MIGRACIO_27}`))).toBe(SHA_FITXER_27);
  });

  const mutacions = [
    ['text', (s) => s.replace('NIF 21476359V', 'NIF 00000000X')],
    ['nlnet', (s) => s.replace("i no s'ha concedit cap subvenció", 'i hi ha subvenció')],
    ['hash', (s) => s.replace(`  '${HASH_PLANTILLA}',`, `  '${'0'.repeat(64)}',`)],
    ['versió', (s) => s.replace("  '2.7',\n", "  '2.6',\n")],
    ['data retroactiva a la fila', (s) => s.replace(`  timestamptz '${MARCADOR_DATA}',`, "  timestamptz '2026-11-08 00:00:00+01',")],
    ['guarda de data desactivada', (s) => s.replace('  if v_vigent !~', '  if false and v_vigent !~')],
    ['sense la vigència de les altres versions', (s) => s.replace('\n    or exists (select 1 from public.politiques_privacitat p where p.vigent_des_de >= v_des_de) then', ' then')],
    ['regla de now() que impediria reconstruir el catàleg', (s) => s.replace("  if v_des_de < timestamptz '2026-12-01 00:00:00+01'\n", "  if v_des_de < timestamptz '2026-12-01 00:00:00+01'\n    or v_des_de < now() - interval '48 hours'\n")],
    ['primer dia mogut', (s) => s.replace("v_des_de < timestamptz '2026-12-01 00:00:00+01'", "v_des_de < timestamptz '2026-11-01 00:00:00+01'")],
    ['upsert', (s) => s.replace('on conflict (versio) do nothing;', 'on conflict (versio) do update set text_complet = excluded.text_complet;')],
    ['ddl', (s) => s.replace(/commit;\n$/, 'drop table public.politiques_privacitat; commit;\n')],
    ['delete', (s) => s.replace(/commit;\n$/, 'delete from public.politiques_privacitat; commit;\n')],
    ['guarda', (s) => s.replace('  if not exists (', '  if exists (')],
    ['guarda hash', (s) => s.replace(`and text_sha256 = '${HASH_PLANTILLA}'`, 'and true')],
    ['guarda url', (s) => s.replace("and url = '/legal'", 'and true')],
    ['postcheck', (s) => s.replace(`select text_sha256 = '${HASH_PLANTILLA}'`, 'select true')],
    ['capçalera', (s) => s.replace("NO aplicada: l'aplica el Mestre, mai", 'Aplicada')],
    /* Gauntlet T22 L27-01 · Una plantilla amb la capçalera d'una data. */
    ['capçalera de la plantilla amb una data', (s) => s.replace('--data AAAA-MM-DD --escriu\n', '--data 2026-12-02 --escriu\n')],
    /* Revisió T22 (segona passada), esmena 1 · regla N: la línia de la plantilla comença exactament així. */
    ['plantilla amb una línia DATA DEL MESTRE estranya', (s) => s.replace('sense fixar (plantilla).', 'sense fixar.')]
  ];
  test.each(mutacions)('mutació rebutjada: %s', (_nom, muta) => {
    const mutat = muta(SQL_PLANTILLA);
    expect(mutat).not.toBe(SQL_PLANTILLA);
    expect(problemes27(mutat).length).toBeGreaterThan(0);
    /* La mateixa mutació sobre una migració amb una data fixada i sobre la real (on el fragment hi és). */
    const mutatFixat = muta(fixat.sql);
    if (mutatFixat !== fixat.sql) expect(problemes27(mutatFixat).length).toBeGreaterThan(0);
    const mutatReal = muta(SQL);
    if (mutatReal !== SQL) expect(problemes27(mutatReal).length).toBeGreaterThan(0);
  });
  /* T19 · Les mateixes mutacions de les dades de la fila, adreçades als valors reals de la migració fixada. */
  const mutacionsReals = [
    /* Revisió T22 (segona passada), esmena 1 · regla K: l'ordre va just davall de DATA DEL MESTRE i porta --escriu. */
    ['capçalera amb l’ordre sense --escriu', (s) => s.replace('--data 2026-12-02 --escriu\n', '--data 2026-12-02\n')],
    ['hash definitiu', (s) => s.replace(`  '${HASH_FIXAT}',`, `  '${'0'.repeat(64)}',`)],
    ['data de la fila retroactiva', (s) => s.replace("  timestamptz '2026-12-02 00:00:00+01',", "  timestamptz '2026-11-08 00:00:00+01',")],
    ['data de la fila sense la guarda', (s) => s.replace("  timestamptz '2026-12-02 00:00:00+01',", "  timestamptz '2026-12-03 00:00:00+01',")],
    ['guarda d’identitat sense la data', (s) => s.replace("and vigent_des_de = timestamptz '2026-12-02 00:00:00+01'", 'and true')],
    ['guarda d’identitat sense el hash', (s) => s.replace(`and text_sha256 = '${HASH_FIXAT}'`, 'and true')],
    ['consulta «Després» sense el hash', (s) => s.replace(`select text_sha256 = '${HASH_FIXAT}'`, 'select true')],
    ['rètol d’un altre dia sense recalcular', (s) => s.replace('des del <strong>2 de desembre de 2026</strong>', 'des del <strong>3 de desembre de 2026</strong>')],
    /* Gauntlet T22 L27-01 · La capçalera ha de dir la data de la fila. */
    ['capçalera amb l’ordre d’un altre dia', (s) => s.replace('--data 2026-12-02 --escriu\n', '--data 2026-12-03 --escriu\n')],
    ['capçalera amb la DATA DEL MESTRE d’un altre dia', (s) => s.replace('-- DATA DEL MESTRE: 2026-12-02 (vigència 2026-12-02 00:00:00+01)', '-- DATA DEL MESTRE: 2026-12-03 (vigència 2026-12-03 00:00:00+01)')],
    ['capçalera que diu que l’empremta és la de la plantilla', (s) => s.replace("-- d'ací ja és la definitiva", "-- d'ací és la de la plantilla")],
    /* Revisió T22 de L27-01, esmena 1 · Una per regla de la capçalera, cadascuna només visible per a eixa regla. */
    ['capçalera amb una altra data', (s) => s.replace('-- ABANS (lectura):', '-- (abans 2026-12-03)\n-- ABANS (lectura):')],
    ['capçalera amb l’ordre --data repetida', (s) => s.replace('-- ABANS (lectura):', '--   node tests/helpers/legalR27Forense.js --data 2026-12-02 --escriu\n-- ABANS (lectura):')],
    ['capçalera amb text afegit a la línia DATA DEL MESTRE', (s) => s.replace('), fixada sobre la plantilla amb\n', '), fixada sobre la plantilla amb (provisional)\n')],
    ['capçalera amb la línia DATA DEL MESTRE repetida', (s) => s.replace('-- ABANS (lectura):', '-- DATA DEL MESTRE: 2026-12-02 (vigència 2026-12-02 00:00:00+01), fixada sobre la plantilla amb\n-- ABANS (lectura):')]
  ];
  test.each(mutacionsReals)('mutació rebutjada a la migració real: %s', (nom, muta) => {
    const mutat = muta(SQL);
    expect(mutat).not.toBe(SQL);
    expect(problemes27(mutat).length).toBeGreaterThan(0);
    /* Les de la capçalera només les veu la regla de la capçalera. */
    if (nom.startsWith('capçalera')) expect(problemes27(mutat)).toEqual(['capçalera']);
    expect(sha(mutat)).not.toBe(SHA_FITXER_27);
  });
  test('una data fixada a mà, sense recalcular l’empremta, o en un sol lloc, també es rebutja', () => {
    expect(problemes27(SQL_PLANTILLA.replace(`des del <strong>${MARCADOR_DATA}</strong>`, 'des del <strong>3 de desembre de 2026</strong>')).length).toBeGreaterThan(0);
    expect(problemes27(SQL_PLANTILLA.split(`'${MARCADOR_DATA}'`).join("'2026-12-03 00:00:00+01'")).length).toBeGreaterThan(0);
    expect(problemes27(fixat.sql.replace("v_vigent constant text := '2026-12-03 00:00:00+01'", "v_vigent constant text := '2026-12-02 00:00:00+01'"))).toContain('guarda de data');
    expect(problemes27(SQL.replace("v_vigent constant text := '2026-12-02 00:00:00+01'", "v_vigent constant text := '2026-12-03 00:00:00+01'"))).toContain('guarda de data');
    /* Gauntlet T22 L27-01 · La reconstrucció a mà de la troballa: fila, rètol i empremta del 3-12 amb la capçalera del
       2-12. problemes27 la rebutja i plantillaPolitica27 no la torna a la plantilla. */
    const capcaleraVella = fixat.sql
      .replace('-- DATA DEL MESTRE: 2026-12-03 (vigència 2026-12-03 00:00:00+01)', '-- DATA DEL MESTRE: 2026-12-02 (vigència 2026-12-02 00:00:00+01)')
      .replace('--data 2026-12-03 --escriu\n', '--data 2026-12-02 --escriu\n');
    expect(capcaleraVella).not.toBe(fixat.sql);
    expect(vigenciaDeSql(capcaleraVella, '2.7')).toBe('2026-12-03T00:00:00+01:00');
    expect(problemes27(capcaleraVella)).toEqual(['capçalera']);
    expect(() => plantillaPolitica27(capcaleraVella)).toThrow(/capçalera/);
  });
});

/* Cada afirmació dels 5L té el codi al darrere (com legal.avisosPush.test.js per a la 2.5). */
describe('5L · cada afirmació de la 2.7 ancorada al codi real', () => {
  const MIG_PUSH = llig('supabase/migrations/2611020417_xat_avisos_push.sql');
  const MIG_LEASES = llig('supabase/migrations/2611080431_xat_push_leases.sql');
  const MIG_SESSIO = llig('supabase/migrations/20261116031000_r31_push_sessio_i_revocacio.sql');
  const NATIU = llig('src/natiu/avisosPushNatius.js');
  const NATIUS = llig('supabase/functions/notifica-xat/natius.js');

  test('L1 · apagats fins que tu ho demanes: bandera de build, permís només amb gest i FCM sense inici automàtic', () => {
    const vuit = pla(apartat(HTML, 8));
    expect(vuit).toContain(`amb el botó «${TEXTOS_PINDOLA.activa[1]}» o amb l'interruptor «${TEXTOS_AVISOS.interruptor[1]}», i després dones el permís del telèfon; fins aleshores l'aplicació no demana cap testimoni a Apple ni a Google.`);
    expect(NATIU).toContain("const pushNatiuConfigurat = () => import.meta.env.VITE_SDP_PUSH_NATIU === '1';");
    expect(NATIU.match(/requestPermissions\(/g)).toHaveLength(1);
    expect(NATIU).toContain("if (PREGUNTABLES.has(permis) && opcions.gest !== false) permis = textDelPermis(await push.requestPermissions());");
    /* Cap altre consumidor del connector de push (no el de LocalNotifications) no demana permís. */
    const fontsNatives = readdirSync(ruta('src/natiu/')).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f) && f !== 'avisosPushNatius.js');
    for (const f of fontsNatives.filter((f) => /PushNotifications|CONNECTOR_PUSH/.test(llig(`src/natiu/${f}`)))) expect(llig(`src/natiu/${f}`), f).not.toMatch(/requestPermissions\(/);
    expect(llig('src/natiu/cicleAvisosPush.js')).toContain('if (!gest && memoria.llegeix() !== ambit) return desactiva({ retira: crida.retira });');
    const manifest = llig('android/app/src/main/AndroidManifest.xml');
    expect(manifest).toContain('<meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false" />');
    expect(manifest).toContain('<meta-data android:name="firebase_analytics_collection_enabled" android:value="false" />');
  });

  test('L2 · el que es guarda: la taula real, lligada al compte i a la sessió, i al telèfon només la marca sdp.push.optin.v1', () => {
    const vuit = pla(apartat(HTML, 8));
    expect(vuit).toContain("guardem als nostres servidors, lligat al teu compte i a la sessió d'eixe aparell, el testimoni que Apple (APNs) o Google (FCM) donen al teu telèfon, amb el tipus d'aparell, la llengua de l'avís i quan es va desar i renovar; al telèfon només hi queda una marca de la teua tria amb l'identificador del teu compte (sdp.push.optin.v1), mai el testimoni ni cap missatge.");
    const taula = MIG_PUSH.slice(MIG_PUSH.indexOf('create table if not exists public.xat_dispositius_push'), MIG_PUSH.indexOf('constraint xat_dispositius_push_adreca_forma'));
    for (const columna of ['tipus', 'adreca', 'llengua', 'creat_al', 'renovat_al']) expect(taula, columna).toMatch(new RegExp(`\\b${columna}\\b`));
    expect(taula).toContain("check (tipus in ('web', 'apns', 'fcm'))");
    expect(taula).toMatch(/usuari_id\s+uuid not null references auth\.users \(id\) on delete cascade/);
    expect(MIG_SESSIO).toContain('foreign key (sessio_id) references auth.sessions(id) on delete cascade;');
    expect(MIG_SESSIO).toContain('alter table public.xat_dispositius_push alter column sessio_id set not null;');
    expect(llig('src/natiu/consentimentPush.js')).toContain("const CLAU = 'sdp.push.optin.v1';");
    expect(llig('src/natiu/cicleAvisosPush.js')).toContain('memoria.desa(ambit);');
    const vint = pla(apartat(HTML, 20));
    expect(vint).toContain("sdp.push.optin.v1 — només a l'aplicació per al mòbil i només si hi encens els avisos push del xat (apartat 8): l'identificador del teu compte");
    expect(vint).toContain("s'esborra quan els apagues o tanques la sessió.");
    /* Oblit en apagar i en eixir de la sessió (avisosPushNatius.cicle.test.js ho prova en execució). */
    expect(llig('src/natiu/cicleAvisosPush.js').match(/memoria\.oblida\(\)/g)).toHaveLength(2);
  });

  test('L3 · l’avís és cec: text fix en la teua llengua, un dia de vida, cap fil ni remitent', () => {
    const onze = pla(apartat(HTML, 11));
    expect(onze).toContain("Apple o Google només reben el testimoni i el text «Tens missatges nous» en la teua llengua, que guarden com a molt un dia si el telèfon no està connectat, mai qui t'escriu ni què et diu");
    expect(TEXTOS_AVIS.ca.cos).toBe('Tens missatges nous');
    expect(Object.values(TEXTOS_AVIS).every((t) => t.titol === 'Sóc de Poble')).toBe(true);
    expect(AVIS_NATIU.TTL_S).toBe(86400);
    expect(NATIUS).toContain("data: urgent ? { desti: forma.DESTI, avis: 'urgent' } : { desti: AVIS_NATIU.DESTI }");
    expect(NATIUS).toContain('Cap fil, remitent, text del missatge ni loc-key');
    expect(pla(apartat(HTML, 12))).toContain("el testimoni que APNs o FCM donen al teu telèfon, fora de l'Espai Econòmic Europeu. Encara no hem comprovat amb quina decisió d'adequació o amb quines garanties es cobrix aquesta transferència: està pendent de revisió legal");
  });

  test('L4 · quan s’esborra: apagar, sessió (eixe aparell o totes), 404/410, 60 dies, el compte i deu per persona', () => {
    const deu = pla(apartat(HTML, 10));
    expect(deu).toContain("esborrem el testimoni quan apagues els avisos, quan tanques la sessió en eixe aparell o en tots, quan Apple o Google ens diuen que ja no existix, si passen 60 dies sense que l'aplicació el renove i, com tot, quan s'esborra el teu compte; com a molt en guardem deu per persona");
    expect(MIG_PUSH).toContain('create or replace function public.xat_push_retira(p_plataforma text, p_adreca text)');
    expect(MIG_PUSH).toMatch(/order by x\.renovat_al desc, x\.id desc\s+offset 10\);/);
    expect(NATIUS).toContain("if (estat === 410) return 'expulsa';");
    expect(NATIUS).toContain("if (estat === 404 && codi === 'UNREGISTERED') return 'expulsa';");
    expect(MIG_LEASES).toContain("if v->>'resultat'='expulsa' then");
    for (const sql of [MIG_PUSH, MIG_LEASES]) {
      expect(sql).toContain('v_dies := coalesce(v_dies, 60);');
      expect(sql).toContain('x.renovat_al <= now() - make_interval(days => v_dies)');
    }
    expect(MIG_SESSIO).toContain('foreign key (sessio_id) references auth.sessions(id) on delete cascade;');
  });

  test('L5 · el component d’actualitzacions envia X-Capawesome-Device-Id (IDFV a l’iPhone) i la 2.7 ho declara', () => {
    expect(JSON.parse(llig('package.json')).dependencies['@capawesome/capacitor-live-update']).toBe('8.10.0');
    const connector = 'node_modules/@capawesome/capacitor-live-update/';
    expect(JSON.parse(llig(`${connector}package.json`)).version).toBe('8.10.0');
    expect(llig(`${connector}android/src/main/java/io/capawesome/capacitorjs/plugins/liveupdate/LiveUpdateHttpClient.java`)).toContain('builder.addHeader("X-Capawesome-Device-Id", deviceId);');
    expect(llig(`${connector}ios/Plugin/LiveUpdateHttpClient.swift`)).toContain('request.setValue(deviceId, forHTTPHeaderField: "X-Capawesome-Device-Id")');
    expect(llig(`${connector}ios/Plugin/LiveUpdate.swift`)).toContain('UIDevice.current.identifierForVendor?.uuidString');
    expect(pla(apartat(HTML, 2))).toContain("En cada baixada, el component d'actualitzacions envia un identificador aleatori d'eixa instal·lació de l'aplicació (a l'iPhone, l'identificador de proveïdor que Apple dona a l'aplicació), que no està lligat al teu compte; el servidor que allotja socdepoble.org veu també la teua adreça IP");
    expect(pla(apartat(HTML, 11))).toContain("Firebase Hosting, de Google — servix la web socdepoble.org i, quan l'aplicació per al mòbil les porte, les actualitzacions del seu codi (apartat 2).");
    const hosting = JSON.parse(llig('firebase.json')).hosting;
    expect([hosting.site, hosting.public]).toEqual(['soc-de-poble', 'dist']);
    /* La llista d'encarregats (art. 28) continua sense els serveis de push, que van a part. */
    const llista = apartat(HTML, 11).slice(apartat(HTML, 11).indexOf('<ul>'), apartat(HTML, 11).indexOf('</ul>'));
    expect(llista).not.toMatch(/Apple|Mozilla|Microsoft|FCM|APNs/);
  });

  /* La línia 5 només es dona per certa amb la clau pública de LiveUpdate i src/natiu/actualitzacioOta.js a
     la build. Fins aleshores és «condicional pendent»: la prova ho documenta i exigix que el text ho diga a
     cada frase; mai se salta. Amb les dues peces, exigix també les condicions de la proposta 5L. */
  test('L5 · estat de les actualitzacions del codi: «condicional pendent» fins a la clau i el mòdul, i el text ho diu', () => {
    const liveUpdate = JSON.parse(llig('capacitor.config.json')).plugins?.LiveUpdate ?? {};
    const clau = typeof liveUpdate.publicKey === 'string' && liveUpdate.publicKey.trim().length > 0;
    const modul = existsSync(ruta('src/natiu/actualitzacioOta.js'));
    const estat = clau && modul ? 'certa' : 'condicional-pendent';
    for (const [, despres] of CANVIS_OTA_R27) expect(pla(despres), despres.slice(0, 60)).toMatch(CONDICIO_OTA);
    expect(liveUpdate.autoUpdateStrategy).toBe('none');
    for (const camp of ['appId', 'serverDomain']) expect(Object.hasOwn(liveUpdate, camp), camp).toBe(false);
    /* Cap consumidor del connector no crida els mètodes de núvol de Capawesome (sense tercers). */
    const fonts = readdirSync(ruta('src/'), { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f));
    const consumidors = fonts.filter((f) => /connectorLiveUpdate|capacitor-live-update|CONNECTOR_LIVE_UPDATE/.test(llig(join('src', f))));
    expect(consumidors.length).toBeGreaterThan(0);
    for (const f of consumidors) expect(llig(join('src', f)), f).not.toMatch(/\b(?:sync|fetchLatestBundle|fetchChannels|setChannel)\s*\(/);
    if (existsSync(ruta('src/natiu/otaPolitica.js'))) {
      const politica = llig('src/natiu/otaPolitica.js');
      expect(politica).toContain("export const ORIGEN_OTA = 'https://socdepoble.org';");
      expect(politica).toContain("export const CLAUS_MAGATZEM_OTA = Object.freeze({ estat: 'sdp.ota.estat.v2', marcaAigua: 'sdp.ota.marca.v1' });");
      expect(pla(apartat(HTML, 20))).toContain('sdp.ota.estat.v2 i sdp.ota.marca.v1');
    }
    if (estat === 'condicional-pendent') {
      /* Hui (onada 261201_1533): sense clau o sense mòdul, cap frase d'OTA no es dona per certa. */
      expect({ estat, clau, modul }).toMatchObject({ estat: 'condicional-pendent' });
      expect(clau && modul).toBe(false);
      return;
    }
    expect(liveUpdate.publicKey.replace(/-----[A-Z ]+-----|\s/g, '')).toMatch(/^[A-Za-z0-9+/]{300,}={0,2}$/);
    expect(llig('src/natiu/actualitzacioOta.js')).toMatch(/https:\/\/socdepoble\.org|ORIGEN_OTA|ORIGENS_PAQUET_OTA/);
  });
});

/* F08 · La porta de publicació llig la vigència per versió: la 2.6 conserva la seua, la 2.7 la pren de
   20261202090000 (T19: la data del Mestre, 2026-12-02) i, amb el marcador de la plantilla, és null (falla tancada). */
const NOW = Date.parse('2026-12-02T10:00:00Z');
const FIXAT = { sql: SQL, html: HTML, sha256: HASH_FIXAT };
const evidencia27 = (backend, vigent = '2026-12-02T00:00:00+01:00') => ({ schema: 'sdp.policy-publication-evidence.v1', backend, signupsPaused: true, observedAt: new Date(NOW).toISOString(), currentVersion: '2.7', policy: { versio: '2.7', url: '/legal', text_sha256: FIXAT.sha256, text_complet: FIXAT.html, vigent_des_de: vigent }, node0Policy: { privacy: { version: '2.7', url: '/legal', sha256: FIXAT.sha256 } } });
let verifica27, VIGENCIA_27;
beforeAll(async () => {
  vi.resetModules();
  vi.doMock('../../sections/text/pageContent.js', () => ({ PAGE_COPY: { legal: { html: FIXAT.html } } }));
  vi.doMock('../../config/politicaPrivacitat.js', () => ({ VERSIO_POLITICA_PRIVACITAT: '2.7' }));
  try {
    ({ verificaPoliticaPublicada: verifica27, VIGENCIA: VIGENCIA_27 } = await import('../../../tooling/privacy/verifica-politica-publicada.mjs'));
  } finally {
    vi.doUnmock('../../sections/text/pageContent.js'); vi.doUnmock('../../config/politicaPrivacitat.js'); vi.resetModules();
  }
});
describe('F08 · porta de publicació amb vigència per versió', () => {
  test('la taula: la 2.6 conserva la data de 2611080440 i la 2.7 la de la seua migració (la del Mestre); amb el marcador, null', () => {
    expect(VIGENCIA['2.6']).toBe('2026-11-08T00:00:00+01:00');
    expect(vigenciaDeSql(SQL_26, '2.6')).toBe(VIGENCIA['2.6']);
    expect(VIGENCIA['2.7']).toBe('2026-12-02T00:00:00+01:00');
    expect(vigenciaDeSql(SQL, '2.7')).toBe(VIGENCIA['2.7']);
    expect(vigenciaDeSql(SQL_PLANTILLA, '2.7')).toBeNull();
    expect(VIGENCIA_27).toEqual(VIGENCIA);
    expect(Object.isFrozen(VIGENCIA)).toBe(true);
    for (const dolent of [null, undefined, 42, '']) expect(vigenciaDeSql(dolent, '2.7')).toBeNull();
    expect(vigenciaDeSql(FIXAT.sql, '2.6')).toBeNull();
  });
  const VIG = () => ({ ...VIGENCIA, '2.7': vigenciaDeSql(FIXAT.sql, '2.7') });
  test.each(['supabase', 'node0'])('%s: la 2.7 amb la data fixada i evidència coherent és vàlida', (backend) => {
    const informe = verifica27({ html: FIXAT.html, evidence: evidencia27(backend), now: NOW, vigencia: VIG() });
    expect(informe).toMatchObject({ valid: true, version: '2.7', htmlSha256: FIXAT.sha256, errors: [] });
    /* T19 · Sense cap taula injectada: la de la CLI (VIGENCIA, llegida de la migració real) ja la valida. */
    expect(verifica27({ html: FIXAT.html, evidence: evidencia27(backend), now: NOW })).toMatchObject({ valid: true, version: '2.7', errors: [] });
  });
  test.each([
    ['un dia abans (retroactiva)', '2026-12-01T00:00:00+01:00'],
    ['un dia després', '2026-12-03T00:00:00+01:00'],
    ['una hora de diferència', '2026-12-02T01:00:00+01:00'],
    ['absent', null],
    ['il·legible', 'demà']
  ])('la 2.7 falla amb la vigència del servidor %s', (_nom, vigent) => {
    const informe = verifica27({ html: FIXAT.html, evidence: evidencia27('supabase', vigent), now: NOW, vigencia: VIG() });
    expect([informe.valid, informe.errors]).toEqual([false, ['server_policy_not_effective']]);
  });
  test('la 2.7 falla tancada si la seua vigència esperada és absent (el marcador encara hi és o la taula no la té)', () => {
    for (const vigencia of [{ ...VIGENCIA, '2.7': vigenciaDeSql(SQL_PLANTILLA, '2.7') }, { ...VIGENCIA_27, '2.7': null }, { '2.6': VIGENCIA['2.6'] }, { ...VIG(), '2.7': 'no-és-una-data' }, null]) {
      const informe = verifica27({ html: FIXAT.html, evidence: evidencia27('node0'), now: NOW, vigencia });
      expect([informe.valid, informe.errors]).toEqual([false, ['server_policy_not_effective']]);
    }
  });
  test('una vigència futura respecte de l’evidència tampoc no obri les altes', () => {
    const informe = verifica27({ html: FIXAT.html, evidence: evidencia27('supabase'), now: Date.parse('2026-12-01T22:00:00Z'), vigencia: VIG() });
    expect(informe.valid).toBe(false);
    expect(informe.errors).toContain('server_policy_not_effective');
  });
  test('el build real (2.5) mai valida la 2.7, ni amb evidència perfecta', () => {
    const informe = verificaPoliticaPublicada({ html: FIXAT.html, evidence: evidencia27('supabase'), now: NOW, vigencia: VIG() });
    expect(informe.valid).toBe(false);
    expect(informe.version).toBe('2.5');
    expect(informe.errors).toEqual(expect.arrayContaining(['served_html_mismatch', 'server_current_version_mismatch', 'server_policy_identity_mismatch', 'server_policy_not_effective']));
  });
});
