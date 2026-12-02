// P0-05 / P1-11 G-P11-01 / P1-68 / P2-10: l'«Estat declarat» de la taula canònica de supabase/README.md
// cita un rebut per fila. Font del veredicte: deriva R22 (bolcat de producció del 13-11-2026).
// Només llig l'arbre real; cap xarxa ni base de dades.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as V from '../scripts/supabase/verifica-migracions.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README = fs.readFileSync(path.join(REPO, 'supabase/README.md'), 'utf8');
const taula = V.llegixReadme(README).taula;
const informe = V.verifica({ arrel: REPO, ara: new Date('2026-11-18T00:00:00Z') });
const declarat = new Map(informe.migracions.map((m) => [m.versio, m.estatDeclarat]));
const fila = (versio) => taula.find((f) => f.versio === versio);

// Rebuts d'una lectura de la base (no narratives del manifest com el «70/70»).
// Onada v1.2.13 · També la postverificació 10/10 del Super-Bundle R32.14 que el Mestre va executar a producció el 19-11-2026.
// v1.2.24 · F-03 · I el rebut de les sondes de la tanda 132 a 136 (nit del 24 al 25-11-2026).
// v1.2.26 · Opció A (T3) · I el de la tanda 137 a 140 (26-11-2026, 19:43–19:45 CET).
// v1.2.27 · d2 · I el de la tanda 1450, corrector PF03, 141, 142 i 1448 (28-11-2026, 15:00–15:41 CET).
const RE_REBUT = /bolcat del 13-11-2026|T2 del 13-11-2026|13-11-2026 al T2|certificat 261117_0155|captura 2611\d{2}_\d{4}|lectura REST del 6-11|REBUT_SUPABASE_PRODUCCIO_R32_14_10_DE_10_TRUE|REBUT_SUPABASE_PRODUCCIO_V1223_T2_SONDES_VERDES|261125_0039_rebut_sql_produccio_132_136\.json|261126_1845_rebut_sql_produccio_137_140\.json|261128_1541_rebut_sql_produccio_v1227\.json/;
// v1.2.24 · F-03 · L'estat de les files 133, 134 i 136 que el rebut 261125_0039 dona APLICADA amb les sondes en verd.
// v1.2.26 · Opció A (T3) · L'estat de les files 137 a 140, aplicades amb els bytes de c7688f5fb i les sondes en verd.
const RE_APLICADA_V1226 = /^Aplicada a producció el 26-11-2026 \(19:43–19:45 CET\) per l'integrador de la v1\.2\.26 \(Claude Opus 5\.5\), autoritzat pel Mestre, amb els bytes del commit c7688f5fb i SHA-256 comprovada a l'editor; .*posterior en verd.*\(`261126_1845_rebut_sql_produccio_137_140\.json`\)$/;
// v1.2.27 · d2 · Les files 141 i 142, aplicades amb els fitxers de r27-fusio (1e303a4f7) i acreditades pel SHA-256 dels cossos.
// Les files 35 (2610061448) i 36 (2610061450), també aplicades el 28-11-2026, viuen dins de l'històric congelat i no canvien.
const RE_APLICADA_V1227 = /^Aplicada a producció el 28-11-2026 \(entre les 15:00 i les 15:41 CET\) per la IAIA MarIA amb el Mestre a l'editor SQL, autoritzada pel Mestre, amb els fitxers de `r27-fusio` \(`1e303a4f7`\)[,;] .*sonda posterior en verd: .*\(`261128_1541_rebut_sql_produccio_v1227\.json`\)$/;
const RE_APLICADA_V1224 = /^Aplicada a producció la nit del 24 al 25-11-2026 \(00:31–00:38 CET\) per l'integrador de la v1\.2\.24 \(Claude Opus 5\.5\), autoritzat pel Mestre, amb els bytes del commit 840c31d33 i SHA-256 comprovada a l'editor[,;] .*\(`261125_0039_rebut_sql_produccio_132_136\.json`\)$/;
// El text sencer de la vinyeta «- `migrations/<versió>_…`» del README, en una sola línia.
function vinyeta(versio) {
  const linies = README.split('\n');
  const i = linies.findIndex((l) => l.startsWith(`- \`migrations/${versio}_`));
  if (i < 0) return null;
  let j = i + 1;
  while (j < linies.length && !/^(- |#)/.test(linies[j])) j += 1;
  return linies.slice(i, j).join(' ').replace(/\s+/g, ' ');
}
// NO aplicades que el bolcat del 13-11-2026 confirma o contradiu: cada una ho cita.
const NO_APLICADES_DEL_BOLCAT = [
  '2610061448', '2610061450', '2610081400', '2610081543', '2610101900', '2611110010',
  '2611070600', '2611080430', '2611080432', '2611082238',
];

// Veredictes congelats de la deriva R22 per a les files problemàtiques.
const MAI_APLICADES = [
  '2610061448', '2610061450', '2610081400', '2610081543', '2610101900', // NO aplicades
  '2610081401', '2610282100', '2609080000', '2609130500', '2609140100', '2609160600', // parcials
];
const JA_NO_DESCONEGUDES = ['2610201500', '2610220240', '2610241400', '2610290400', '2610312000'];
// Les úniques files que continuen «no acreditat»: sense empremta d'esquema (5), parcials (6), evidència REST
// contradictòria (2609121600), cap objecte coincident sinó només superats (5) o desconeguts (2), i la guarda
// de curadoria i la RPC de revisió de 2611091500, que no coincidixen amb cap versió de Git.
const DESCONEGUDES = [
  '2609211820', '2610042350', '2610090100', '2610211715', '2611121700',
  '2609080000', '2609130500', '2609140100', '2609160600', '2610081401', '2610282100',
  '2609121600',
  '2609110600', '2609200600', '2610021520', '2610241410', '2610311900',
  '2610160250', '2610181800',
  '2611091500',
];

test('la taula canònica es llig sencera i cada estat és reconegut', () => {
  // R32.14 adds 20261119143000; R32.25 afig 20261121090000, encara NO aplicada.
  // Onada v1.2.13 · Les files 122–124 giren a «Aplicada» amb el rebut del Super-Bundle
  // R32.14 (19-11-2026); la resta de rebuts històrics es queden com eren, i l'empremta es torna a fixar.
  // v1.2.22 · R32.42 (lots 02 i 03) afig 20261122160000, 20261122160200 i 20261122160300 (files 127 a 129),
  // NO aplicades a Producció en esta versió: les 124 files històriques i la seua empremta no canvien.
  // Preserva els rebuts de producció del HEAD; contrasta totes les files amb els SQL reals.
  const fitxers = fs.readdirSync(path.join(REPO, 'supabase/migrations'), { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.sql')).map((e) => e.name).sort();
  assert.equal(taula.length, fitxers.length, 'una fila per fitxer SQL real');
  assert.equal(new Set(taula.map((f) => f.versio)).size, taula.length, 'cap versió duplicada');
  assert.deepEqual(taula.map((f) => f.fitxer).sort(), fitxers, 'cap migració absent ni fila fantasma, encara que el recompte coincidisca');
  // v1.2.24 · IDEA-339 (Claude 01c) afig 20261124030000: per ordre de versió és la fila 134, entre la 133 (R32.64)
  // i la 135 (C12/R32.72); les 124 files històriques no canvien.
  const R3242 = [
    [127, '20261122160000', '20261122160000_r3242_ajuntament_acreditacio_institucional.sql'],
    [128, '20261122160200', '20261122160200_r32_42_xat_ubicacio_dos_decimals.sql'],
    [129, '20261122160300', '20261122160300_r32_42_mur_visibilitat_publica.sql'],
    [130, '20261122230000', '20261122230000_r3244_edicio_propia_i_page_revisions.sql'],
    [131, '20261123010000', '20261123010000_r3246_quota_owner_id.sql']
  ];
  const KITS_RECONCILIATS = [
    [130, '20261122230000', '20261122230000_r3244_edicio_propia_i_page_revisions.sql'],
    [131, '20261123010000', '20261123010000_r3246_quota_owner_id.sql']
  ];
  // C1..C12 afigen només estes tres propostes: no entren al rebut històric.
  const PROPOSTES_C1_C12 = [
    [132, '20261123180000', '20261123180000_r3252_indexs_suport_fk_verificats.sql'],
    [133, '20261123233000', '20261123233000_r3264_xat_elimina_per_a_tothom_sense_caducitat.sql'],
    [135, '20261124033000', '20261124033000_r3272_profiles_sense_enumeracio_i_execute_minim.sql']
  ];
  // v1.2.24 · IDEA-339 (Claude 01c) · Va per versió entre la 133 i la de C12: fila 134, fora del rebut històric.
  const FILA_V1224 = [134, '20261124030000', '20261124030000_v1224_integritat_xat_perfils_i_realtime.sql'];
  // v1.2.24 · R32.87 (blindatges P0 de Gemini Neon) · fila 136, fora del rebut històric.
  const FILA_R3287 = [136, '20261124174000', '20261124174000_r3287_blindatge_xat_elimina_lssi_i_resol_reclamacio.sql'];
  // v1.2.25 · Costura 1 (Claude) · C1, C2 i C16 de Codex afigen les files 137, 138 i 139, NO aplicades: fora del rebut
  // històric, nomenades una a una perquè cap migració nova entre a l'històric sense revisar-la.
  const FILES_V1225 = [
    [137, '20261125010000', '20261125010000_v1225_xat_cerca_fil_documents_i_purga_blobs.sql'],
    [138, '20261125013000', '20261125013000_v1225_calendari_agricola_subscripcions.sql'],
    [139, '20261125020000', '20261125020000_v1225_purga_lssi_abans_claim.sql']
  ];
  // v1.2.26 · Lot C1-3 · C26-3 de Codex afig la fila 140 (IDEA-375), NO aplicada: fora del rebut històric i nomenada,
  // com les de la v1.2.25, perquè cap migració nova entre a l'històric sense revisar-la.
  const FILES_V1226 = [
    [140, '20261126030500', '20261126030500_v1226_taxonomia_pagines.sql']
  ];
  // C27-6 és una proposta provada només en local, fora dels rebuts històrics de producció.
  const FILA_C276 = [141, '20261126234500', '20261126234500_c276_capcalera_client_no_verificada.sql'];
  const FILES_V1227 = [[142, '20261127010000', '20261127010000_v1227_lssi_baixa_i_fil_retirat.sql']];
  // v1.2.28 · C1 (MOD-UGC-02) · La 143, la Safata de moderació, NO aplicada: fora del rebut històric i nomenada.
  const FILES_V1228 = [[143, '20261128030000', '20261128030000_v1228_llista_denuncies_moderacio.sql']];
  // v1.2.29 · Costura final · Les sis candidates (144 CX-2, 145 M4-D, 146 M5-B, 147 Q1, 148 Q2-A i 149 Q3), NO aplicades:
  // fora del rebut històric i nomenades una a una.
  const FILES_V1229 = [
    [144, '20261129165500', '20261129165500_cx29_modes_menu_control.sql'],
    [145, '20261130030000', '20261130030000_m4d_connexions_arestes_indexades.sql'],
    [146, '20261130040000', '20261130040000_m5b_fk_i_xat_mur_indexos.sql'],
    [147, '20261130050000', '20261130050000_q1_denuncies_anon_dedup_i_cubell_mur.sql'],
    [148, '20261130060000', '20261130060000_q2a_membre_entitat_respecta_bloqueig.sql'],
    [149, '20261130070000', '20261130070000_q3_isoglosses_resum_moderat.sql']
  ];
  // v1.2.30 (build 33, onada 261201_2117) · Les candidates de KIT_S5 (150) i KIT_S6 SQL (151), NO aplicades: fora del rebut
  // històric i nomenades una a una.
  const FILES_V1230 = [
    [150, '20261201164000', '20261201164000_s5_privadesa_lectures_publiques.sql'],
    [151, '20261201213000', '20261201213000_s6_menu_quota_i_q3_indexat.sql']
  ];
  // Onada 261201_1533 · Carril 1 · La /legal 2.7, NO aplicada: fora del rebut històric i nomenada. Substituïx la 2.6 de la
  // fila 84, que no s'aplica mai (troballa F07). T19 (v1.2.30) · És la 152, append-only darrere d'S5 i d'S6 (que conserven
  // la 150 i la 151, les de Producció), amb la data del Mestre (2026-12-02) fixada.
  const FILES_V27 = [[152, '20261202090000', '20261202090000_politica_privacitat_2_7.sql']];
  const ESTAT_84_ABANS = '**NO aplicada: l’aplica el Mestre**';
  const ESTAT_84 = '**NO aplicada: substituïda per la 2.7 (`20261202090000`); no s’aplica mai**';
  // v1.2.24 · F-03 · Rebut 261125_0039: la nit del 24 al 25-11-2026, amb els bytes de 840c31d33, s'apliquen a Producció
  // la 133, la 134 i la 136; les guardes de la 132 i la 135 les refusen sense canvis, i continuen NO aplicades.
  const APLICADES_V1224 = [PROPOSTES_C1_C12[1], FILA_V1224, FILA_R3287];
  const REFUSADES_V1224 = [
    [...PROPOSTES_C1_C12[0], /ERROR 55000 `r3252_fk_constraint_drift`.{0,20}87 de 88 FK casen.{0,10} falta `public\.app_content_historial`, que crea `2610101900`, NO aplicada per decisió del Mestre/],
    [...PROPOSTES_C1_C12[2], /ERROR 55000 `r3272_hygiene_function_drift`.{0,20}3 de 4 funcions casen; `private\.trigger_rate_limit_xat\(\)` té el cos de 2609080200\/R22\.0 i la migració espera el de R22\.3, `20261114000200`, NO aplicada per decisió del Mestre/]
  ];
  const historic = taula.filter(f => !['20261119143000', '20261121090000', FILA_V1224[1], FILA_R3287[1], FILA_C276[1], ...FILES_V1227.map(([, versio]) => versio), ...FILES_V1228.map(([, versio]) => versio), ...FILES_V1229.map(([, versio]) => versio), ...FILES_V1230.map(([, versio]) => versio), ...FILES_V27.map(([, versio]) => versio), ...FILES_V1225.map(([, versio]) => versio), ...FILES_V1226.map(([, versio]) => versio), ...R3242.map(([, versio]) => versio), ...KITS_RECONCILIATS.map(([, versio]) => versio), ...PROPOSTES_C1_C12.map(([, versio]) => versio)].includes(f.versio));
  assert.equal(historic.length, 124);
  const empremtaHistoric = (files) => createHash('sha256').update(JSON.stringify(files.map(({ ordre, versio, fitxer, estat }) => ({ ordre, versio, fitxer, estat })))).digest('hex');
  // Onada 261201_1533 · L'única fila històrica que canvia és la 84: amb el seu estat d'abans, l'empremta és la de HEAD.
  assert.equal(fila('2611080440').estat, ESTAT_84);
  assert.equal(empremtaHistoric(historic.map((f) => (f.versio === '2611080440' ? { ...f, estat: ESTAT_84_ABANS } : f))),
    'bdda6ff119c42476c82de334a9788b18f2e8d87660d913f5a90bf876f209e096');
  // T19 · Amb el segell append-only de la 2.7 (20261202090000), la fila 84 la nomena per eixe segell (abans 4bcb93b7…,
  // del segell 20261201160000 de la proposta); la de dalt, amb l'estat d'abans, no es mou.
  assert.equal(empremtaHistoric(historic), '779f6ae561e8eccfbe3892eb7ab57bd951fad0259b922cd7f9860072803873fe');
  assert.equal(declarat.get('2611080440'), 'declarada_no_aplicada');
  for (const [ordre, versio, fitxer] of FILES_V27) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_no_aplicada', versio);
    assert.match(fila(versio).estat, /^\*\*NO aplicada: l’aplica el Mestre en publicar \/legal 2\.7\*\* \(Onada 261201_1533; data del Mestre 2026-12-02 fixada a T19, /, versio);
    assert.match(vinyeta(versio), /^- `migrations\/20261202090000_politica_privacitat_2_7\.sql` \*\*NO aplicada: l'aplica el Mestre\.\*\* /, versio);
    for (const dep of vinyeta(versio).matchAll(/`(\d{10}|\d{14})`/g)) assert.ok(taula.some((f) => f.versio === dep[1]), `${versio} cita ${dep[1]}, sense fila`);
  }
  assert.equal(fila(FILA_C276[1]).ordre, FILA_C276[0]);
  assert.equal(fila(FILA_C276[1]).fitxer, FILA_C276[2]);
  // v1.2.27 · d2 · La 141 és aplicada a Producció: la fila cita el cos de la migració i el rebut, i la vinyeta diu
  // que la lectura de l'editor no prova res sense `request.headers` (Àrbitre CL-R4, P2).
  assert.equal(declarat.get(FILA_C276[1]), 'declarada_aplicada');
  assert.match(fila(FILA_C276[1]).estat, RE_APLICADA_V1227);
  assert.match(fila(FILA_C276[1]).estat, /`private\.capcalera_client\(text\)` té el cos `3aab811c…` d'esta migració/);
  assert.doesNotMatch(fila(FILA_C276[1]).estat, /NO aplicada/);
  assert.match(vinyeta(FILA_C276[1]), /\*\*aplicada a Producció\*\* el 28-11-2026 \(15:00–15:41 CET; v1\.2\.27, fitxers de `r27-fusio` `1e303a4f7`, `261128_1541_rebut_sql_produccio_v1227\.json`\)/);
  assert.match(vinyeta(FILA_C276[1]), /la prova vàlida és el SHA-256 del cos \(`3aab811c…`\)/);
  assert.doesNotMatch(vinyeta(FILA_C276[1]), /\*\*NO aplicada\*\*/);
  assert.equal(fila('20261119143000').ordre, 125);
  assert.equal(fila('20261119143000').fitxer, '20261119143000_r32_14_xat_fils_previa_sense_amagats.sql');
  assert.equal(declarat.get('20261119143000'), 'declarada_aplicada');
  assert.equal(fila('20261124030000').ordre, 134);
  assert.equal(fila('20261124030000').fitxer, '20261124030000_v1224_integritat_xat_perfils_i_realtime.sql');
  assert.equal(declarat.get('20261124030000'), 'declarada_aplicada');
  assert.match(fila('20261124030000').estat, RE_APLICADA_V1224);
  assert.match(fila('20261124030000').estat, /sonda prèvia del sublot 01c: 1 compte d'`auth\.users` sense `profiles`.*posterior en verd: 0 comptes sense `profiles` i els 2 disparadors diferits presents/);
  assert.equal(fila('20261121090000').ordre, 126);
  assert.equal(fila('20261121090000').fitxer, '20261121090000_r32_25_push_directes_i_bandols.sql');
  assert.equal(declarat.get('20261121090000'), 'declarada_no_aplicada');
  assert.match(fila('20261121090000').estat, /NO aplicada/);
  for (const [ordre, versio, fitxer] of [...R3242, ...KITS_RECONCILIATS]) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    // v1.2.23 · T2 · Aplicades a producció la nit del 23 al 24-11-2026 per l'integrador, amb el rebut de les sondes.
    assert.equal(declarat.get(versio), 'declarada_aplicada', versio);
    assert.match(fila(versio).estat, /^Aplicada a producció la nit del 23 al 24-11-2026 .*12d34bc46.*REBUT_SUPABASE_PRODUCCIO_V1223_T2_SONDES_VERDES\.json/, versio);
  }
  assert.deepEqual(taula.filter(f => f.ordre >= 132).map(({ ordre, versio, fitxer }) => [ordre, versio, fitxer]),
    [...PROPOSTES_C1_C12.slice(0, 2), FILA_V1224, PROPOSTES_C1_C12[2], FILA_R3287, ...FILES_V1225, ...FILES_V1226, FILA_C276, ...FILES_V1227, ...FILES_V1228, ...FILES_V1229, ...FILES_V1230, ...FILES_V27], 'cap proposta nova es pot absorbir automàticament dins de l’històric');
  // v1.2.25 · Costura 1 · Cada fila nova dona una lectura de verificació.
  // v1.2.26 · Opció A (T3) · Aplicades a Producció el 26-11-2026 amb el rebut 261126_1845: la fila i la vinyeta ho diuen.
  for (const [ordre, versio, fitxer] of FILES_V1225) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_aplicada', versio);
    assert.match(fila(versio).estat, RE_APLICADA_V1226, versio);
    assert.doesNotMatch(fila(versio).estat, /NO aplicada/, versio);
    assert.match(vinyeta(versio), /\*\*aplicada a Producció\*\* el 26-11-2026 \(19:43–19:45 CET; v1\.2\.26, bytes de c7688f5fb, `261126_1845_rebut_sql_produccio_137_140\.json`\)/, versio);
    assert.doesNotMatch(vinyeta(versio), /NO aplicada a Producció/, versio);
    assert.match(vinyeta(versio), /Verificació posterior \(lectura\): `select [^`]+;`/, versio);
  }
  // Les dependències que la vinyeta declara són fitxers reals del catàleg.
  for (const [, versio] of FILES_V1225) {
    for (const dep of vinyeta(versio).matchAll(/`(\d{10}|\d{14})`/g)) assert.ok(taula.some((f) => f.versio === dep[1]), `${versio} cita ${dep[1]}, sense fila`);
  }
  assert.match(vinyeta('20261125010000'), /SDP-C1-DRIFT/);
  assert.match(vinyeta('20261125020000'), /SDP-PURGA-LSSI-DRIFT/);
  assert.match(vinyeta('20261125020000'), /private\.xat_adjunt_protegit_lssi\(private\.xat_id_de_ruta\(c\.nom\)\)/);
  assert.match(vinyeta('20261125020000'), /Límit declarat: una protecció apareguda després del claim/);
  assert.match(vinyeta('20261125013000'), /private\.xat_participant_vigent\(uuid,uuid\)/);
  assert.match(vinyeta('20261125013000'), /private\.es_participant\(uuid\)/);
  assert.match(vinyeta('20261125013000'), /private\.is_town_member\(uuid\)/);
  // v1.2.26 · Lot C1-3 · La 140 diu la dependència real: es_superadmin més aal2 en línia, i la frontera canònica del Mur.
  for (const [ordre, versio, fitxer] of FILES_V1226) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_aplicada', versio);
    assert.match(fila(versio).estat, RE_APLICADA_V1226, versio);
    assert.match(fila(versio).estat, /AAL2 en línia/, versio);
    assert.match(vinyeta(versio), /\*\*aplicada a Producció\*\* el 26-11-2026 \(19:43–19:45 CET; v1\.2\.26, bytes de c7688f5fb, `261126_1845_rebut_sql_produccio_137_140\.json`\)/, versio);
    assert.match(vinyeta(versio), /Verificació posterior \(lectura\): `select [^`]+;`/, versio);
    for (const dep of vinyeta(versio).matchAll(/`(\d{10}|\d{14})`/g)) assert.ok(taula.some((f) => f.versio === dep[1]), `${versio} cita ${dep[1]}, sense fila`);
  }
  // v1.2.27 · La 142 té vinyeta i les dependències que cita són files reals.
  // v1.2.27 · d2 · Aplicada a Producció el 28-11-2026: la fila dona els cossos de la postcondició i el rebut.
  for (const [ordre, versio, fitxer] of FILES_V1227) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_aplicada', versio);
    assert.match(fila(versio).estat, RE_APLICADA_V1227, versio);
    assert.match(fila(versio).estat, /`bae47bf6…` i `96217b1e…` de la postcondició `SDP-CL27-PRESERVE`/, versio);
    assert.doesNotMatch(fila(versio).estat, /NO aplicada/, versio);
    assert.match(vinyeta(versio), /\*\*aplicada a Producció\*\* el 28-11-2026 \(15:00–15:41 CET; v1\.2\.27, fitxers de `r27-fusio` `1e303a4f7`, `261128_1541_rebut_sql_produccio_v1227\.json`; sonda posterior: cossos `bae47bf6…` i `96217b1e…`\)/, versio);
    assert.doesNotMatch(vinyeta(versio), /NO aplicada: l'aplica el Mestre/, versio);
    assert.ok(vinyeta(versio), `${versio} sense vinyeta`);
    for (const dep of vinyeta(versio).matchAll(/`(\d{10}|\d{14})`/g)) assert.ok(taula.some((f) => f.versio === dep[1]), `${versio} cita ${dep[1]}, sense fila`);
  }
  // v1.2.28 · C1 · La 143 és declarada i NO aplicada: l'aplica el Mestre. Té vinyeta i les dependències que cita són files reals.
  // v1.2.29 · Costura final · Les 144 a 149, igual: declarades i NO aplicades, amb vinyeta i dependències reals.
  // v1.2.30 · Les 150 (S5) i 151 (S6 SQL), igual: declarades i NO aplicades, amb vinyeta i dependències reals.
  for (const [ordre, versio, fitxer] of [...FILES_V1228, ...FILES_V1229, ...FILES_V1230]) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_no_aplicada', versio);
    assert.match(fila(versio).estat, /^\*\*NO aplicada: l'aplica el Mestre\*\*/, versio);
    assert.ok(vinyeta(versio), `${versio} sense vinyeta`);
    for (const dep of vinyeta(versio).matchAll(/`(\d{10}|\d{14})`/g)) assert.ok(taula.some((f) => f.versio === dep[1]), `${versio} cita ${dep[1]}, sense fila`);
  }
  const v140 = vinyeta('20261126030500');
  assert.match(v140, /`private\.es_superadmin\(\)` de `2609080000` \*\*i\*\*, en línia a les dues RPC, `auth\.jwt\(\)->>'aal'='aal2'`/);
  assert.match(v140, /`2610061448` no està aplicada a Producció/);
  assert.match(v140, /frontera canònica del Mur de `2611121430` i `2611122200` \(`visibility='public'`, `moderation_state='visible'`, `deleted_at is null`, `private\.mur_public_eligible\(payload\)` i cap fila a `private\.mur_publicacions_revocades`\)/);
  // La vinyeta d'abans deia que la 140 reutilitzava publicacio_mur_es_publica directament: la migració no la crida.
  assert.doesNotMatch(fs.readFileSync(path.join(REPO, 'supabase/migrations/20261126030500_v1226_taxonomia_pagines.sql'), 'utf8'), /publicacio_mur_es_publica/);
  assert.doesNotMatch(README, /reutilitza `private\.es_superadmin\(\)` i `private\.publicacio_mur_es_publica\(\)`/);
  for (const [ordre, versio, fitxer] of APLICADES_V1224) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_aplicada', versio);
    assert.match(fila(versio).estat, RE_APLICADA_V1224, versio);
    assert.doesNotMatch(fila(versio).estat, /NO aplicada/, versio);
    assert.match(vinyeta(versio), /Estat vigent: aplicada a producció la nit del 24 al 25-11-2026 \(v1\.2\.24, bytes de 840c31d33, `261125_0039_rebut_sql_produccio_132_136\.json`\)/, versio);
    assert.doesNotMatch(vinyeta(versio), /Estat vigent: NO aplicada/, versio);
  }
  assert.match(fila('20261123233000').estat, /sonda posterior en verd: RPC `xat_elimina_per_a_tothom\(uuid,uuid\)` present, EXECUTE per a authenticated i no per a anon, i índex de la cua push/);
  assert.match(fila('20261124174000').estat, /encara que la 135, que la precedix, no s'hi va aplicar perquè la seua guarda la va refusar; verificació posterior en verd: les quatre columnes `r3287_\*` a `true` i cap EXECUTE anon de la RPC del xat/);
  for (const [ordre, versio, fitxer, guarda] of REFUSADES_V1224) {
    assert.equal(fila(versio).ordre, ordre, versio);
    assert.equal(fila(versio).fitxer, fitxer, versio);
    assert.equal(declarat.get(versio), 'declarada_no_aplicada', versio);
    assert.match(fila(versio).estat, /^NO aplicada a Producció;/, versio);
    assert.match(fila(versio).estat, /; la nit del 24 al 25-11-2026 \(00:31–00:38 CET\), amb els bytes del commit 840c31d33, la seua guarda la va refusar sense canvis \(/, versio);
    assert.match(fila(versio).estat, guarda, versio);
    assert.match(fila(versio).estat, /; `261125_0039_rebut_sql_produccio_132_136\.json`\)$/, versio);
    assert.match(vinyeta(versio), /Estat vigent: NO aplicada\. La nit del 24 al 25-11-2026 \(00:31–00:38 CET\), amb els bytes del commit 840c31d33, la seua guarda la va refusar sense canvis: /, versio);
    assert.match(vinyeta(versio), guarda, versio);
    assert.match(vinyeta(versio), /261125_0039_rebut_sql_produccio_132_136\.json/, versio);
  }
  assert.deepEqual(informe.errors, []);
  assert.deepEqual(informe.avisos.filter((a) => a.codi === 'A-ESTAT-NO-RECONEGUT'), []);
});

test('cap fila es recolza en el «70/70» ni en «declarat en esta llista»', () => {
  for (const f of taula) {
    assert.doesNotMatch(f.estat, /70\/70 verificat pel Mestre|declarat en esta llista/, `fila ${f.ordre} (${f.versio})`);
  }
});

test('tota fila «Aplicada» cita un rebut d’una lectura de la base', () => {
  for (const f of taula) {
    if (declarat.get(f.versio) !== 'declarada_aplicada') continue;
    assert.match(f.estat, RE_REBUT, `fila ${f.ordre} (${f.versio}) sense rebut`);
    // El bolcat només acredita una migració si hi ha algun objecte amb l'estat exacte que deixa.
    assert.doesNotMatch(f.estat, /^Aplicada a producció segons el bolcat del 13-11-2026 \(deriva R22: 0 coincidents/, `fila ${f.ordre}`);
  }
});

test('les «NO aplicada» que el bolcat del 13-11-2026 confirma o contradiu el citen', () => {
  for (const v of NO_APLICADES_DEL_BOLCAT) {
    assert.equal(declarat.get(v), 'declarada_no_aplicada', v);
    assert.match(fila(v).estat, /bolcat del 13-11-2026/, v);
  }
});

test('els veredictes de la deriva R22 es respecten', () => {
  for (const v of MAI_APLICADES) {
    assert.ok(fila(v), `${v} absent de la taula`);
    assert.notEqual(declarat.get(v), 'declarada_aplicada', `${v} no es pot declarar aplicada`);
  }
  for (const v of ['2610061448', '2610061450', '2610081400', '2610081543', '2610101900']) {
    assert.equal(declarat.get(v), 'declarada_no_aplicada', v);
  }
  for (const v of JA_NO_DESCONEGUDES) assert.equal(declarat.get(v), 'declarada_aplicada', v);
  // Les instruccions d'R22 es conserven.
  assert.match(fila('2610081543').estat, /MAI sencera, la substituïx `20261114000100`/);
  assert.match(fila('2610081400').estat, /sencera després de `20261114000100`/);
  assert.match(fila('2610061450').estat, /sencera després de `20261114000100`/);
  // Evidència contradictòria: es diu, però no es gira.
  for (const v of ['2611070600', '2611080430', '2611080432', '2611082238']) {
    assert.equal(declarat.get(v), 'declarada_no_aplicada', v);
    assert.match(fila(v).estat, /evidència contradictòria: el bolcat del 13-11-2026 hi troba \d+ objectes? coincidents?/, v);
  }
});

test('només les files sense rebut que les acredite continuen «no acreditat», i cada una diu per què', () => {
  const desconegudes = taula.filter((f) => declarat.get(f.versio) === 'desconegut').map((f) => f.versio);
  assert.deepEqual([...desconegudes].sort(), [...DESCONEGUDES].sort());
  for (const v of desconegudes) assert.match(fila(v).estat, /bolcat del 13-11-2026/, v);
});

test('2611091500 no es declara aplicada: les dues funcions que no coincidixen amb Git són de seguretat i s’hi nomenen', () => {
  const e = fila('2611091500').estat;
  assert.equal(declarat.get('2611091500'), 'desconegut');
  assert.match(e, /`private\.pot_curar_cultura\(\)`/);
  assert.match(e, /`revisa_aportacio_cultural\(uuid,text,text\)`/);
  assert.match(e, /no exigix aal2 \(2610061448 encara no aplicada\)/);
});

test('tota vinyeta d’una fila declarada aplicada que encara diu «NO aplicada» o «no acreditat» porta l’estat vigent', () => {
  assert.match(README, /L'estat vigent és el d'esta taula/);
  const linies = README.split('\n');
  for (const f of taula) {
    if (declarat.get(f.versio) !== 'declarada_aplicada') continue;
    const i = linies.findIndex((l) => l.startsWith(`- \`migrations/${f.versio}_`));
    if (i < 0) continue;
    let j = i + 1;
    while (j < linies.length && !/^(- |#)/.test(linies[j])) j += 1;
    const text = linies.slice(i, j).join(' ').replace(/\s+/g, ' ');
    if (!/NO aplicada|no acreditat/.test(text)) continue;
    assert.match(text, /Estat vigent: aplicada a producció (?:segons el bolcat del 13-11-2026|el 19-11-2026|la nit del 23 al 24-11-2026 \(T2 de la v1\.2\.23|la nit del 24 al 25-11-2026 \(v1\.2\.24, bytes de 840c31d33, `261125_0039_rebut_sql_produccio_132_136\.json`\))/, `vinyeta de ${f.versio}`);
  }
});
