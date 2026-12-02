#!/usr/bin/env node
/** --check uses node0_authenticator; --install uses the privileged schema owner.
 * The static public DDL/owner readiness contains no session or secret values.
 * Explicit owner-only installer. main() invokes only the read-only readiness
 * check; it never elevates a request connection or installs a schema. */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {creaPostgres} from '../postgres-node0.mjs';

const schema=fs.readFileSync(new URL('./posse-ledger.sql',import.meta.url),'utf8');
// Single pin source shared with direct SQL installation; never accept just a count.
const migrationPins=schema.match(/-- POSSE_MIGRATION_PINS_BEGIN\n([\s\S]*?)\n-- POSSE_MIGRATION_PINS_END/)?.[1];
const migrationPairs=[...(migrationPins??'').matchAll(/\((76|77|78|79|80|81|85|86|114|116|119|120|121|123|124|125|126|129|131|135|136|139|140|141|142|143|144|145|146|147|148|149|150|151|152),'([a-f0-9]{64})'\)/g)].map(([,count,hash])=>[count,hash]);
// Two reviewed85 compositions exist (R54 and R15-A3). Preserve exact pair
// identity instead of silently overwriting one hash in a count-keyed object.
const expectedMigrationLedgers=new Set(migrationPairs.map(([count,hash])=>`${count}:${hash}`));
// D-R27-3: parells exactes (76..86 amb els dos 85) més els complets acceptats; recompte no és identitat.
// Onada R30: el complet de 114 (20261115230000); els de 112 i 113 ja no s'accepten.
// Onada R32: el complet era el de 116 (R31 20261116031000 i 20261116040000) i el de 114 es conserva.
// Onada R32.2: es conserven eixe 116 i el 114, i s'afig el 119 amb les tres R32; dotze parells exactes i onze
// recomptes distints. Cap perfil de 117 no hi és. Els perfils del kit R30/R31 amb 20261115231000 i
// 20261115233000 (116 21a3cfc3, 117 i 118) no hi són: eixes migracions no formen part del catàleg.
// Onada R32.4: es conserven el 114, el 116 i el 119, i s'afig el 120 amb 20261117150000 (la pàgina
// /page/sistema-nervios al registre de copublicació, NO aplicada); tretze parells exactes i dotze recomptes distints.
// Onada v1.2.7 (kit R32.5 de Codex): es conserven el 119 i el 120 d'R32.4, i s'afig el 121 amb 20261117140000 (safata
// i revisió LSSI cautelar, NO aplicada); catorze parells exactes i tretze recomptes distints. El 120 del kit R32.5
// (els 119 més 20261117140000, sense 20261117150000) no és cap catàleg publicat i no hi és.
// Onada v1.2.8 (kits R32.7 i R32.8 de Codex): es conserva el 121 de la v1.2.7 i s'afig el 123 amb 20261117173000 i
// 20261117193000 (NO aplicades); quinze parells exactes i catorze recomptes distints. Cap 122 intermedi no és un catàleg publicat.
// P1-74 (A-03): es conserva el 123 de la v1.2.8 i s'afig el 124 amb 20261118230000 (la caché de credencials natives per
// configuració, NO aplicada); setze parells exactes i quinze recomptes distints.
// R32.14: es conserva el 124 i s'afig el 125 exacte amb la vista prèvia sense amagats.
// R32.25: conserva125 i afig126 exacte amb la migració preparada, municipalapagat per defecte.
// v1.2.22 · R32.42 (lots 02 i 03): conserva el 126 i afig el 129 exacte amb 20261122160000, 20261122160200 i
// 20261122160300 (NO aplicades); dènou parells exactes i díhuit recomptes distints. Cap 127 ni 128 intermedi.
// v1.2.23 · L4-10 i M3-01 (ordre del Mestre 261123): el 129 es recalcula (bytes nous de 20261122160000 i 20261122160300)
// i s'afig el complet 131 amb 20261122230000 i 20261123010000 (NO aplicades); vint parells i dènou recomptes. Cap 130.
// v1.2.24 · conserva el 131 i afig el complet 135 amb 20261123180000 (R32.52), 20261123233000 (R32.64), 20261124030000
// (IDEA-339) i 20261124033000 (C12/R32.72), totes NO aplicades; vint-i-un parells i vint recomptes. Cap 132, 133 ni 134 intermedi.
// v1.2.24 · R32.87 · conserva el 135 i afig el complet 136 amb 20261124174000 (blindatges P0 de Gemini Neon, NO aplicada);
// vint-i-dos parells i vint-i-un recomptes.
// v1.2.25 · Costura 1 · conserva el 136 i afig el complet 139 amb 20261125010000 (C1), 20261125013000 (C2) i
// 20261125020000 (C16), NO aplicades; vint-i-tres parells i vint-i-dos recomptes. Cap 137 ni 138 intermedi.
// v1.2.26 · C26-3 · conserva el 139 i afig el complet 140 amb 20261126030500 (IDEA-375, taxonomia editable, NO aplicada);
// vint-i-quatre parells i vint-i-tres recomptes.
// v1.2.27 · cl27_1 · conserva el 140 i afig el complet 141 amb 20261127010000 (baixa amb adjunt LSSI i fil retirat, NO
// aplicada); vint-i-cinc parells i vint-i-quatre recomptes.
// INT2: 24 historics, dos141 diferenciats pel hash i142 complet:27 parelles/25 recomptes.
// v1.2.28 · C1 (MOD-UGC-02) · conserva el 142 i afig el complet 143 amb 20261128030000 (Safata de moderació, NO aplicada):
// vint-i-huit parells i vint-i-sis recomptes.
// v1.2.29 · Costura final · conserva el 143 i afig els complets 144 (CX-2), 145 (M4-D), 146 (M5-B), 147 (Q1), 148 (Q2-A)
// i 149 (Q3), totes NO aplicades: trenta-quatre parells i trenta-dos recomptes.
// v1.2.30 · CONTROL11 (T13) recalcula els complets 144 a 149 (nous bytes de 20261129165500, mateix recompte) i KIT_S5 i
// KIT_S6 afigen els complets 150 (20261201164000) i 151 (20261201213000), NO aplicades: trenta-sis parells i trenta-quatre recomptes.
// v1.2.30 · T19 · conserva el 151 i afig el complet 152 amb la /legal 2.7 (20261202090000, data del Mestre 2026-12-02, NO
// aplicada), append-only darrere d'S5 i d'S6: trenta-set parells i trenta-cinc recomptes.
if(migrationPairs.length!==37||expectedMigrationLedgers.size!==37||new Set(migrationPairs.map(([count])=>count)).size!==35)throw Error('posse_migration_pins_missing');
const FUNCTION_NAMES=['source_current','source_for_bridge','remote_current','assert_current','assert_history','rpc','credential_proof'];
const expectedFunctionHashes=Object.fromEntries(FUNCTION_NAMES.map(name=>{
  const start=schema.indexOf(`CREATE OR REPLACE FUNCTION node0_posse.${name}(`),body=schema.indexOf('AS $f$',start),end=schema.indexOf('$f$;',body+6);
  if(start<0||body<0||end<0)throw Error('posse_schema_definition_missing');
  return[name,createHash('sha256').update(schema.slice(body+6,end)).digest('hex')];
}));

export async function verificaEsquemaPosseNodeZero({db,ownerConnection=false}={}){
  if(typeof db?.query!=='function'||typeof ownerConnection!=='boolean')throw new TypeError('posse_readiness_database_required');
  let state;try{state=await db.query('SELECT node0_posse.readiness();',{privateValues:!ownerConnection});}catch{throw Error('posse_schema_unavailable');}
  if(state?.version!=='posse.r11.v1'||!Number.isInteger(state.migrations)||!expectedMigrationLedgers.has(`${state.migrations}:${state.migrationLedgerSha256}`)||state.ownerStable!==true||state.tablesPrivate!==true||state.sourceInstalled!==true||state.remoteInstalled!==true||FUNCTION_NAMES.some(name=>state.functionHashes?.[name]!==expectedFunctionHashes[name]))throw Error('posse_schema_drift');
  return true;
}
export async function instalaEsquemaPosseNodeZero({db}={}){
  if(typeof db?.query!=='function')throw new TypeError('posse_install_database_required');
  await db.query(schema+'\nSELECT json_build_object(\'installed\',true);',{privateValues:false});
  return verificaEsquemaPosseNodeZero({db,ownerConnection:true});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==3||!['--check','--install'].includes(process.argv[2]))throw Error('usage: instal-la-posse-node0.mjs --check|--install');
  const db=creaPostgres();
  try{await(process.argv[2]==='--check'?verificaEsquemaPosseNodeZero:instalaEsquemaPosseNodeZero)({db});process.stdout.write('posse_schema_ok\n');}
  catch{process.stderr.write('posse_schema_failed\n');process.exitCode=1;}
}
