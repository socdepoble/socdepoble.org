/** Prova exacta del registre de fonts POSSE; sense socket de servidor, accés al Node 0 ni SQL extern.
 * Onada R32.2 · Conserva els pins acceptats (114 d'R30 i 116 d'R32) i afig el 119 del catàleg real
 * (les tres R32, NO aplicades a Producció; 20261116170000 amb set ALTER FUNCTION literals). Cap perfil
 * de 117 no s'accepta: ni l'experimental del kit R32 de Codex ni el catàleg sense les dues R31 originals,
 * perquè ordre_desplegament.json posa 20261116040000 abans de 20261116170000 i de 20261116170200.
 * Onada R32.4 · El 119 es conserva com a perfil històric i s'afig el 120 del catàleg real amb 20261117150000
 * (la pàgina /page/sistema-nervios al registre de copublicació, NO aplicada a cap base).
 * Onada v1.2.7 · El 120 es conserva com a perfil històric i s'afig el 121 amb 20261117140000 (kit R32.5 de Codex:
 * safata i revisió LSSI cautelar, NO aplicada). El 120 del kit (calculat sobre la v1.2.5, sense 20261117150000)
 * no és cap catàleg publicat i no s'accepta.
 * Onada v1.2.30 · CONTROL11 (T13) canvia els bytes de 20261129165500 (local i NO aplicada enlloc): els complets 144 a 149
 * es recalculen i els d'abans deixen de valer. KIT_S5 i KIT_S6 afigen el 150 (20261201164000) i el 151 (20261201213000),
 * locals i NO aplicades, en ordre de segell.
 * Onada v1.2.30 · T19 · La /legal 2.7 (20261202090000, data del Mestre 2026-12-02, NO aplicada) afig el 152, append-only
 * darrere d'S5 i d'S6: el 150 i el 151 es conserven exactes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {creaPlaMigracions} from '../tooling/node0/hidrata-postgres-node0.mjs';
import {comparaVersions} from '../scripts/supabase/verifica-migracions.mjs';
import {verificaEsquemaPosseNodeZero} from '../tooling/node0/posse/instal-la-posse-node0.mjs';
const sql=fs.readFileSync(new URL('../tooling/node0/posse/posse-ledger.sql',import.meta.url),'utf8');
const ordre=JSON.parse(fs.readFileSync(new URL('../supabase/ordre_desplegament.json',import.meta.url),'utf8'));
// El catàleg R32.2 es fixa fins a la darrera R32: una onada posterior no trenca esta instantània.
const rows=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261116170200')<=0);
// El catàleg R32.4 es fixa fins a 20261117150000, amb el mateix criteri; 20261117140000 (R32.5), de versió anterior
// però integrada després, no en formava part.
const rows120=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261117150000')<=0&&row.version!=='20261117140000');
// El catàleg de la v1.2.7 es fixa també fins a 20261117150000: el 120 d'R32.4 més 20261117140000.
const rows121=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261117150000')<=0);
// El catàleg de la v1.2.8 es fixa fins a 20261117193000: el 121 més 20261117173000 (R32.7) i 20261117193000 (R32.8).
const rows123=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261117193000')<=0);
// P1-74 (A-03): el complet real és el 123 més 20261118230000 (la caché de credencials natives per configuració).
const rows124=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261118230000')<=0);
const rows125=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261119143000')<=0);
// v1.2.22 · el 126 de la v1.2.17 es fixa fins a 20261121090000; el complet real passa a 129 amb les tres R32.42.
const rows126=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261121090000')<=0);
// v1.2.23 · L4-10 i M3-01 (ordre del Mestre 261123) · El 129 es fixa fins a 20261122160300 (amb els bytes nous de
// 20261122160000 i 20261122160300); el complet real passa a 131 amb 20261122230000 (R32.44) i 20261123010000 (R32.46).
const rows129=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261122160300')<=0);
// v1.2.24 · El 131 es fixa fins a 20261123010000; el complet real passa a 135 amb 20261123180000 (R32.52), 20261123233000
// (R32.64), 20261124030000 (IDEA-339) i 20261124033000 (C12/R32.72), totes NO aplicades.
const rows131=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261123010000')<=0);
// v1.2.24 · R32.87 · El 135 es fixa fins a 20261124033000; el complet real passa a 136 amb 20261124174000 (NO aplicada).
const rows135=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261124033000')<=0);
// v1.2.25 · Costura 1 · El 136 es fixa fins a 20261124174000; el complet real passa a 139 amb 20261125010000 (C1),
// 20261125013000 (C2) i 20261125020000 (C16), NO aplicades. Cap 137 ni 138 intermedi.
const rows136=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261124174000')<=0);
// v1.2.26 · C26-3 · El 139 es fixa fins a 20261125020000; el complet real passa a 140 amb 20261126030500 (IDEA-375, NO aplicada).
const rows139=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261125020000')<=0);
// El 140 continua sent el tall històric de v1.2.26; C27-6 només afig el catàleg local141.
const rows140=creaPlaMigracions().migrations.filter(row=>comparaVersions(row.version,'20261126030500')<=0);
// v1.2.28 · C1 (MOD-UGC-02) · El 142 es fixa sense 20261128030000; el complet real passa a 143 amb la Safata de moderació (NO aplicada).
// v1.2.29 · Costura final · El 143 es fixa sense les sis candidates; cada complet 144 a 149 n'afig una, en ordre de segell
// (144 CX-2, 145 M4-D, 146 M5-B, 147 Q1, 148 Q2-A i 149 Q3), totes NO aplicades.
const V1229=['20261129165500','20261130030000','20261130040000','20261130050000','20261130060000','20261130070000'];
// v1.2.30 · El 149 es fixa sense les dues candidates de KIT_S5 i KIT_S6; el complet 150 afig la S5 i el 151 la S6, en ordre
// de segell (KIT_S6 va sobre 144..150), totes dues NO aplicades.
const V1230=['20261201164000','20261201213000'];
// v1.2.30 · T19 · El 151 es fixa sense la /legal 2.7; el complet 152 l'afig (append-only, l'última en ordre de segell).
const V1230_T19='20261202090000';
const rows152=creaPlaMigracions().migrations;
const rows151=rows152.filter(row=>row.version!==V1230_T19);
const rows150=rows151.filter(row=>row.version!==V1230[1]);
const rows149=rows150.filter(row=>row.version!==V1230[0]);
const rows148=rows149.filter(row=>row.version!==V1229[5]);
const rows147=rows148.filter(row=>row.version!==V1229[4]);
const rows146=rows147.filter(row=>row.version!==V1229[3]);
const rows145=rows146.filter(row=>row.version!==V1229[2]);
const rows144=rows145.filter(row=>row.version!==V1229[1]);
const rows143=rows144.filter(row=>row.version!==V1229[0]);
const rows142=rows143.filter(row=>row.version!=='20261128030000');
const rows141=rows142.filter(row=>row.version!=='20261127010000');
const rows141Claude=rows142.filter(row=>row.version!=='20261126234500');
// El 120 del kit R32.5 de Codex: els 119 d'R32.2 més 20261117140000, sense 20261117150000.
const kitR325=rows121.filter(row=>row.version!=='20261117150000');
const r32=new Set(['20261116170000','20261116170100','20261116170200']);
const base116=rows.filter(row=>!r32.has(row.version));
const historical=rows.filter(row=>comparaVersions(row.version,'20261115230000')<=0);
const r31Originals={
 '20261116031000_r31_push_sessio_i_revocacio.sql':'5c681904b9e85ab872b5207f1006e9cd9dc8b6a637636c0d3583c0357e7f21d0',
 '20261116040000_r31_definer_search_path.sql':'ec947ff60c7197172fbf90ca3de16f7a1e3aaefb27316123389cca35084bca67'
};
const r31=new Set(rows.filter(row=>Object.hasOwn(r31Originals,row.file)).map(row=>row.version));
// Les tres R32 sense les dues R31: cap ordre vàlid hi arriba.
const senseR31=rows.filter(row=>!r31.has(row.version));
const sha=text=>createHash('sha256').update(text).digest('hex');
// Hash canònic: version TAB file TAB sha256, ordre binari de versions, salt de línia entre files i cap al final.
const ledgerHash=entries=>sha([...entries].sort((a,b)=>Buffer.compare(Buffer.from(a.version),Buffer.from(b.version)))
  .map(({version,file,sha256})=>`${version}\t${file}\t${sha256}`).join('\n'));
const pins=[...sql.match(/-- POSSE_MIGRATION_PINS_BEGIN\n([\s\S]*?)\n-- POSSE_MIGRATION_PINS_END/)[1]
  .matchAll(/\((\d+),'([a-f0-9]{64})'\)/g)].map(([,count,hash])=>`${count}:${hash}`);
const oldPins=[
  '76:091d1e11b6e773c531cb88a5f79d1d932f96d19bc50fca837cbdd1dea30b0260',
  '77:9b021cd927914be1ab8223a976a4b2518a96a0d85f068999aeebd174969dc94e',
  '78:76d70ba0f769ddeda61980e489814adbd318146a00825574879ac985b2be52b1',
  '79:a4c9054de9898e7a7c0de7825f23fde105c9bed77c833fadee69e2a9c5840798',
  '80:6d03b86a5f9236a3d1734b4c52e23752c23b42a19009b666e22b40f0ba14d858',
  '81:2b805488de510fb5c433c238dcf81b14d1b877920c2c4b221c88005c86ee8187',
  '85:c068a25593a05717070adc14f32d9d4c95762d15f3bb3facd7b622c10224ee5b',
  '85:33070384775ba945ca7a464fda17c9cafb450f954fa96585eba1097cc96f857e',
  '86:2dee56621a634f1699b2124a19f35923c82686e18a0b9e2a4fa5c7b762ea2eab',
  '114:9072d6ee39c18ff2156573d2cbf0fa6a815b1e5c4fd3a3073fd158beac3d1fd5',
  '116:34ddc81cbf6670272e99603f985db38f85663f93b901e5ea3b212552b556d589'
];
// 119 recalculat amb causa registrada: set ALTER FUNCTION literals substituïxen l'ALTER dinàmic de 20261116170000.
const PIN119='119:4c3151035be4784842fba08d88e59425a22ed3d89e64016c8dd99c81f08774b2';
// 120 calculat des dels bytes reals del catàleg (els 119 anteriors més 20261117150000), amb el ledgerHash d'esta prova.
const PIN120='120:91dabe476f642579862bffbb10b8d56f946722b8efd65deedf43e7f8fbae9f71';
// 121 calculat des dels bytes reals del catàleg (el 120 d'R32.4 més 20261117140000), amb el ledgerHash d'esta prova.
const PIN121='121:851f46d48edca7e5147c8075469a0f5c46992f7e033ca87996b51fa1df1241e0';
// 123 calculat des dels bytes reals del catàleg (el 121 de la v1.2.7 més les dues de Codex R32.7 i R32.8).
const PIN123='123:1de4ff25c313f242b463d00445377f5692f87b762927a13e1ed20464ab1f0bab';
// 124 calculat des dels bytes reals del catàleg (el 123 de la v1.2.8 més 20261118230000, P1-74 A-03).
const PIN124='124:8446cad1c497adbc31a4903d9161479ba1eef081de6445cbe148fb615a961277';
const PIN125='125:f09f94686782ea28b4ae500ce21567994670f53d1b91782246a0b4d841e56dc7';
const PIN126='126:595c69b52d28713884c9af3d802dc1f1a3a47853e2d8eb180e65f53b51be3e51';
// v1.2.22 · 129 calculat des dels bytes reals del catàleg (el 126 de la v1.2.17 més les tres R32.42, NO aplicades).
// v1.2.23 · L4-10 i M3-01 (ordre del Mestre 261123) · Recalculat: el 129 de la v1.2.22 (75dab97b) no el tenia cap base
// i deixa de valer. El 131 és el complet real amb R32.44 i R32.46 (NO aplicades).
// v1.2.23 · R2D-02 (Gauntlet R2) · 20261122160000 canvia de bytes (el nom públic de l'ajuntament sembrat) i el 129 es
// recalcula; el 7e3d0a4b d'abans no el tenia cap base i deixa de valer.
const PIN129='129:04b61ce71c4579476fa4f550c0d38b788f159fc05ae01eeae96c60cc312e246a';
const PIN129_ABANS_GAUNTLET_R2='129:7e3d0a4bd86d34fd31b94942a6a06aee24fb70d7b40177b405098f0c594a1207';
const PIN129_V1222='129:75dab97bc68995d76540d0cf705f8a8f7f7bd75841e6934a1c31f4e176fc065b';
// v1.2.23 · L4-03, L6-01 i L6-02 (Gauntlet R1) · La 130 s'esmena en el lloc (cap base no l'havia aplicada): FK en cascada
// de page_revisions, sostre d'octets i exportació. El 131 es recalcula des dels bytes nous i el d'abans (56779e00) deixa de valer.
// v1.2.23 · R2F-01, R2D-03 i R2D-04 (Gauntlet R2) · La 130 torna a esmenar-se en el lloc (embolcall de l'exportació a
// nivell superior, òrfenes de laboratori i sostre de 50 MiB només de revisions de publicacions) i, amb la 127 nova, el
// 131 es recalcula; el 3a3fb97f del Gauntlet R1 deixa de valer.
const PIN131='131:c279b24d3b3b9330fdf0cf4726a95593c2c172dab0d37f11b52b14955f347cbe';
// v1.2.24 · 135 calculat des dels bytes reals del catàleg (el 131 de la v1.2.23 més les quatre noves, NO aplicades), amb el
// ledgerHash d'esta prova. El 132 de la Fase 1 (131 més 20261124030000 sola, 4453fe0a…) deixa de valer: per versió, el 01c és la 134.
const PIN135='135:39e372b6115858251c34e1093012b9281a9c0be2e5dc41184d878ef0aad9d14b';
const PIN136='136:28ebf52fee2073de63f15cb203a68deb6b0f0b87e59db34f3dca09f99475d2c3';
// v1.2.25 · D-PIN-POSSE · PROVISIONAL: calculat sobre els bytes finals de K-C1-SQL i SV-01 (C1) i de K-C16-RLS i SV-01 (C16).
const PIN139='139:319f92aa32c1b9f0db18c097d377b8bf44a6ebcd347dd425369d1b43635ab80f';
// v1.2.26 · C26-3 · 140 calculat amb el ledgerHash d'esta prova sobre els bytes finals de 20261126030500, després de les esmenes del
// Lot C1-3 (frontera canònica del Mur, AAL2 en línia, bloqueig per pàgina i normalització al servidor).
const PIN140='140:135082b7d28375bc1a78355c011d437594b7c9dd08b10026945a54392d17b6e1';
// C27-6: proposta local exacta, sense afirmar cap migració ni release publicada.
const PIN141='141:d35337444d705541e0920ab01288fc411ed1c9c9e3826e4b9314b5a1e4affb22';
const PIN141_CLAUDE='141:5b4e4aa28af62a3264f5d8dbc0cc84f1ec021f45899ba558093f028f3622b4ba';
const PIN142='142:b65faa7c065108332c923964d762b06f8ca55a11376acec87fef1a0b55d625c7';
// v1.2.28 · 143 calculat amb el ledgerHash d'esta prova sobre els bytes de 20261128030000 (llista_denuncies_moderacio, NO aplicada).
const PIN143='143:f8268433a269e93abb46056238929b0cd5a02c71ed9d543f27c0d40f7ef9ce04';
// v1.2.29 · Costura final · 144 a 149 calculats amb el ledgerHash d'esta prova sobre els bytes finals de cada candidata (NO aplicades).
// v1.2.30 · T13 · CONTROL11 (deriva de KIT_G5, ordre del Mestre) · 20261129165500 canvia de bytes en el lloc (contracte d'11
// entrades; local i NO aplicada enlloc): 144 a 149 es recalculen amb el mateix ledgerHash i els de la v1.2.29, que no els tenia
// cap base, deixen de valer (PINS_V1229_ABANS_CONTROL11).
const PIN144='144:3c881eb3a38a1af94709affca407328f440d1b725909c604bda1da292e5f03e0';
const PIN145='145:176a3f5328e1be54a55b6c6705fd78f6e2de868a1a343ed620cf9ea9a0af8f85';
const PIN146='146:d34c09fb909919e5206389efa1871d567a3867e3e75542ee33df657f602cc899';
const PIN147='147:7fdaa99e5ac0b5072646af4f55cb643bcfb6d6da75965a7724e169893d83250b';
const PIN148='148:7f12fb4129f33903ec74080f6cd5d97052c5df5ebab3e466ca8eac8e79760023';
const PIN149='149:f6c9868062584182ff32efb3465244e542c2b05408fa7edebb06220759a490c2';
// v1.2.30 · KIT_S5 i KIT_S6 · 150 i 151 calculats amb el ledgerHash d'esta prova sobre els bytes finals de 20261201164000 i de
// 20261201213000 (NO aplicades).
const PIN150='150:b79855fc1d6c1463ab3e788aabbc9ab649958b00484cd2d7df7a723815b66010';
const PIN151='151:b3b12d9595b43d2917aec92c84eac9f29e79a7c32d23493c6dc5db52ad486552';
// v1.2.30 · T19 · 152 calculat amb el ledgerHash d'esta prova sobre els bytes finals de 20261202090000 (la 2.7 amb la data
// del Mestre; NO aplicada). Una data nova canvia els bytes i obliga a recalcular-lo. El 152 s'afig al final: les posicions
// relatives (pins.at) del 143 al 151 es desplacen una, sense canviar cap pin.
const PIN152='152:ecfcfcbaf7746a8e219d5dd4e7e454967abc6e6d41968361ff698f8b2e32b7ea';
const PINS_V1229_ABANS_CONTROL11=[
  '144:6a131a2caa55cbe4c45e9fd829ed782a30432e442e9fd8765f482cf63f0e54c9',
  '145:05c7f1482e6a82b4cb4d49987311245c87902ee3701f84d60eb6c1379e40f948',
  '146:f181a9a4eef75a5ecf3ad14d7d57e68cbfe33fefa24f41a96b1b72ef4be8c7b1',
  '147:89f3dff33fcba37007315a757a7db7fab9663a5acb7f0dac1a823239d51968d2',
  '148:9a199bda2e9ebaa0d756e36841c09d43eaeee8c7f06ca10048ed2bc6e660f49e',
  '149:a3bec954aa9582fa8a2a6fa3ec2d30f4c096639157ef58edc309740cabefb274'
];
const C276_SOURCE={version:'20261126234500',file:'20261126234500_c276_capcalera_client_no_verificada.sql',sha256:'ca9e0bbc71fc6c898ffc46b7a40697878a5c5b627e0c97222fa2c5905a5aaca6'};
const HISTORICAL_PINS=[...oldPins,PIN119,PIN120,PIN121,PIN123,PIN124,PIN125,PIN126,PIN129,PIN131,PIN135,PIN136,PIN139,PIN140];
// El 140 amb els bytes del kit C26-3 d'abans de les esmenes (fuita de la frontera del Mur i AAL1 a Producció): no és canònic.
const PIN140_KIT_C26_3='140:74b38f29a52d54d6cea8eebe26c71d4a9f0d081c137ce1166fcfdf73c6dfecc2';
const PIN132_FASE1='132:4453fe0aead2ba990e8aaccd55d30e1872031a3cf52c0d3b7f4c1badc1ebc79f';
const PIN131_GAUNTLET_R1='131:3a3fb97f508ea4c8ed2cfac837d3eef202354260187886c39557b1f016c183ee';
const PIN131_ABANS_GAUNTLET_R1='131:56779e0011dcd81eae82be9c19314f18b813c7a43c122e608bc5ae8c80c3c330';
// Perfil 120 del kit R32.5 de Codex, calculat sobre la v1.2.5 (sense 20261117150000): no és canònic.
const PIN_EXPERIMENTAL_120='120:3e45e1da922cb8a51c43ae23504b4e279eae11f0db7f1046b1f31156800edb85';
// Perfil experimental del kit R32 de Codex, calculat amb la versió anterior de 20261116170000: no és canònic.
const PIN_EXPERIMENTAL_117='117:1d55fe9ef6d0bb1a31aea153f5408699340403a9994d75b5399580eb0b8bc94a';
function ready(entries){
  const functionHashes=Object.fromEntries(['source_current','source_for_bridge','remote_current','assert_current','assert_history','rpc','credential_proof'].map(name=>{
    const start=sql.indexOf(`CREATE OR REPLACE FUNCTION node0_posse.${name}(`),body=sql.indexOf('AS $f$',start),end=sql.indexOf('$f$;',body+6);
    return[name,sha(sql.slice(body+6,end))];
  }));
  return{version:'posse.r11.v1',migrations:entries.length,migrationLedgerSha256:ledgerHash(entries),ownerStable:true,tablesPrivate:true,sourceInstalled:true,remoteInstalled:true,functionHashes};
}
test('R32.2 adds only three R32 sources to HEAD116 and preserves every exact canonical pin',()=>{
 assert.equal(rows.length,119);assert.equal(base116.length,116);assert.equal(historical.length,114);assert.equal(senseR31.length,117);
 assert.deepEqual(base116.filter(row=>Object.hasOwn(r31Originals,row.file)).map(({file,sha256})=>[file,sha256]).sort(),Object.entries(r31Originals).sort());
 assert.equal(ledgerHash(historical),'9072d6ee39c18ff2156573d2cbf0fa6a815b1e5c4fd3a3073fd158beac3d1fd5');
 assert.equal(ledgerHash(base116),'34ddc81cbf6670272e99603f985db38f85663f93b901e5ea3b212552b556d589');
 assert.equal(`119:${ledgerHash(rows)}`,PIN119);
 // Els pins d'R32.2 es conserven en el mateix ordre; les onades posteriors només n'afigen al final.
 assert.deepEqual(pins.slice(0,oldPins.length+1),[...oldPins,PIN119]);
 for(const forbidden of ['20261115231000','20261115233000'])assert.equal(rows.some(row=>row.version===forbidden),false);
 assert.equal(rows.filter(row=>r32.has(row.version)).length,3);
 // Cap perfil de 117 és un pin: ni l'experimental de Codex ni el catàleg real sense les dues R31.
 for(const pin of[PIN_EXPERIMENTAL_117,`117:${ledgerHash(senseR31)}`])assert.equal(pins.includes(pin),false,pin);
 for(const despres of['20261116170000','20261116170200'])assert.ok(ordre.restriccions.some(r=>r.abans==='20261116040000'&&r.despres===despres),`20261116040000 abans de ${despres}`);
 // L'ordre canònic no repetix restriccions: cap consumidor no ha de desduplicar-les.
 const parells=ordre.restriccions.map(r=>`${r.abans}>${r.despres}`);
 assert.equal(new Set(parells).size,parells.length,'restriccions repetides a ordre_desplegament.json');
});
test('R32.4 adds only 20261117150000 to the 119 and pins the exact 120',()=>{
 const nous=rows120.filter(row=>!rows.some(anterior=>anterior.version===row.version));
 assert.equal(rows120.length,120);
 assert.deepEqual(nous.map(({version,file})=>[version,file]),[['20261117150000','20261117150000_r324_copublicacio_pagina_sistema_nervios.sql']]);
 assert.equal(`120:${ledgerHash(rows120)}`,PIN120);
 // Els pins d'R32.4 es conserven en el mateix ordre; les onades posteriors només n'afigen al final.
 assert.deepEqual(pins.slice(0,oldPins.length+2),[...oldPins,PIN119,PIN120]);
 assert.ok(ordre.restriccions.some(r=>r.abans==='2611111735'&&r.despres==='20261117150000'),'2611111735 abans de 20261117150000');
});
test('v1.2.7 adds only the R32.5 LSSI source 20261117140000 to the 120 and pins the exact 121',()=>{
 const nous=rows121.filter(row=>!rows120.some(anterior=>anterior.version===row.version));
 assert.equal(rows121.length,121);
 assert.deepEqual(nous.map(({version,file,sha256})=>[version,file,sha256]),[['20261117140000','20261117140000_r32_5_lssi_revisio_cautelar.sql','82218b186f1ee6becc08f77056efa6ae02808f357da6facb6df03643d74b82c0']]);
 assert.equal(`121:${ledgerHash(rows121)}`,PIN121);
 // Llista exacta de l'onada actual: els onze anteriors, el 119 d'R32.2, el 120 d'R32.4 i el 121 de la v1.2.7.
 assert.deepEqual(pins.slice(0,oldPins.length+3),[...oldPins,PIN119,PIN120,PIN121]);
 // El 120 del kit es reprodueix byte a byte des del catàleg real, però no és cap pin.
 assert.equal(kitR325.length,120);
 assert.equal(`120:${ledgerHash(kitR325)}`,PIN_EXPERIMENTAL_120);
 assert.equal(pins.includes(PIN_EXPERIMENTAL_120),false);
 assert.ok(ordre.restriccions.some(r=>r.abans==='2611122200'&&r.despres==='20261117140000'),'2611122200 abans de 20261117140000');
});
test('v1.2.8 adds only the R32.7 and R32.8 sources to the 121 and pins the exact 123',()=>{
 const nous=rows123.filter(row=>!rows121.some(anterior=>anterior.version===row.version)).map(row=>row.version);
 assert.deepEqual(nous,['20261117173000','20261117193000']);
 assert.equal(rows123.length,123);
 assert.equal(`123:${ledgerHash(rows123)}`,PIN123);
 assert.deepEqual(pins.slice(0,oldPins.length+4),[...oldPins,PIN119,PIN120,PIN121,PIN123]);
});
test('P1-74 (A-03) adds only 20261118230000 to the 123 and pins the exact 124',()=>{
 const nous=rows124.filter(row=>!rows123.some(anterior=>anterior.version===row.version)).map(row=>row.version);
 assert.deepEqual(nous,['20261118230000']);
 assert.equal(rows124.length,124);
 assert.equal(`124:${ledgerHash(rows124)}`,PIN124);
 assert.deepEqual(pins.slice(0,oldPins.length+5),[...oldPins,PIN119,PIN120,PIN121,PIN123,PIN124]);
});

test('R32.14 adds only the private-preview migration and pins exact125 while preserving every historical source',()=>{
 const added=rows125.filter(row=>!rows124.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file})=>[version,file]),[['20261119143000','20261119143000_r32_14_xat_fils_previa_sense_amagats.sql']]);
 assert.equal(rows125.length,125);assert.equal(`125:${ledgerHash(rows125)}`,PIN125);
 assert.deepEqual(pins.slice(0,oldPins.length+6),[...oldPins,PIN119,PIN120,PIN121,PIN123,PIN124,PIN125]);
});

test('R32.25 adds only its disabled urgent and D24 migration, preserves exact125 and pins exact126',()=>{
 const added=rows126.filter(row=>!rows125.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[['20261121090000','20261121090000_r32_25_push_directes_i_bandols.sql','2122eceeef44039f60c9cf6931043a5d7dcc1bfd4c1ae834d651743119315b36']]);
 assert.equal(rows126.length,126);assert.equal(`126:${ledgerHash(rows126)}`,PIN126);
 assert.deepEqual(pins.slice(0,oldPins.length+7),[...oldPins,PIN119,PIN120,PIN121,PIN123,PIN124,PIN125,PIN126]);
});

test('v1.2.22 · R32.42 adds only its institutional, two-decimal location and public Mur migrations, preserves exact126 and pins exact129',()=>{
 // Ordenades per versió: la prova no depén de l'ordre topològic d'ordre_desplegament.json.
 const added=rows129.filter(row=>!rows126.some(previous=>previous.version===row.version)).sort((a,b)=>comparaVersions(a.version,b.version));
 // v1.2.23 · L4-10 i M3-01 (ordre del Mestre 261123) · Les tres SHA de R32.42 amb els bytes de la v1.2.23.
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  // v1.2.23 · R2D-02 (Gauntlet R2) · Els bytes nous de 20261122160000.
  ['20261122160000','20261122160000_r3242_ajuntament_acreditacio_institucional.sql','1d7145966548be2986c653cf2f1ad2861a7c9cc23812a78c6b3050d741213dca'],
  ['20261122160200','20261122160200_r32_42_xat_ubicacio_dos_decimals.sql','ce45516f5607dc857e24d1e6bc7ae4d3d285484c0ac68f3032e84b3ec43785fe'],
  ['20261122160300','20261122160300_r32_42_mur_visibilitat_publica.sql','dc507246891caeed9ad00b66a236f8771ee6443aef54d40b0b26d0567459cdee']
 ]);
 assert.equal(rows129.length,129);assert.equal(`129:${ledgerHash(rows129)}`,PIN129);
 assert.equal(pins.includes(PIN129_V1222),false);
 assert.equal(pins.includes(PIN129_ABANS_GAUNTLET_R2),false);
});

test('v1.2.23 · R32.44 i R32.46 afigen només les seues dues migracions, conserven el 129 exacte i fixen el complet exacte 131',()=>{
 const added=rows131.filter(row=>!rows129.some(previous=>previous.version===row.version)).sort((a,b)=>comparaVersions(a.version,b.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  // v1.2.23 · R2F-01, R2D-03 i R2D-04 (Gauntlet R2) · Els bytes nous de 20261122230000.
  ['20261122230000','20261122230000_r3244_edicio_propia_i_page_revisions.sql','5b5631c3dcc79a25c600f430f36eab836aec9932bfd6966fe853b47ea439b788'],
  ['20261123010000','20261123010000_r3246_quota_owner_id.sql','f704d3995c9f7173c849a8f01e74ebabbe4184d80dbebde9737857dbd5269bc4']
 ]);
 assert.equal(rows131.length,131);assert.equal(`131:${ledgerHash(rows131)}`,PIN131);
 assert.deepEqual(pins.slice(0,HISTORICAL_PINS.length),HISTORICAL_PINS);
 assert.equal(pins.includes(PIN132_FASE1),false);
 assert.equal(pins.includes(PIN131_ABANS_GAUNTLET_R1),false);
 assert.equal(pins.includes(PIN131_GAUNTLET_R1),false);
});

test('v1.2.24 · R32.52, R32.64, IDEA-339 i C12 afigen només les seues quatre migracions i fixen el complet exacte 135',()=>{
 const added=rows135.filter(row=>!rows131.some(previous=>previous.version===row.version)).sort((a,b)=>comparaVersions(a.version,b.version));
 assert.deepEqual(added.map(row=>row.file),[
  '20261123180000_r3252_indexs_suport_fk_verificats.sql',
  '20261123233000_r3264_xat_elimina_per_a_tothom_sense_caducitat.sql',
  '20261124030000_v1224_integritat_xat_perfils_i_realtime.sql',
  '20261124033000_r3272_profiles_sense_enumeracio_i_execute_minim.sql'
 ]);
 assert.equal(rows135.length,135);assert.equal(`135:${ledgerHash(rows135)}`,PIN135);
 assert.equal(rows131.length,131);assert.equal(`131:${ledgerHash(rows131)}`,PIN131);
});

test('v1.2.24 · R32.87 afig només la migració 136 i fixa el complet exacte 136',()=>{
 const added=rows136.filter(row=>!rows135.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261124174000','20261124174000_r3287_blindatge_xat_elimina_lssi_i_resol_reclamacio.sql','7c787d9509b6bd32da61b52f6f73d5d793314fe18006525a503e95a8ccfa2029']
 ]);
 assert.equal(rows136.length,136);assert.equal(`136:${ledgerHash(rows136)}`,PIN136);
});

test('v1.2.25 · C1, C2 i C16 afigen només les migracions 137, 138 i 139, conserven el 136 exacte i fixen el complet exacte 139',()=>{
 const added=rows139.filter(row=>!rows136.some(previous=>previous.version===row.version)).sort((a,b)=>comparaVersions(a.version,b.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261125010000','20261125010000_v1225_xat_cerca_fil_documents_i_purga_blobs.sql','823d1296abbd816a08033083a8b0f29352b67943e0951ca17d3367e91c03d98d'],
  ['20261125013000','20261125013000_v1225_calendari_agricola_subscripcions.sql','d9d9974c28a96933af074b9af8c8873675ca7c85687256de310e9bad88ab092e'],
  ['20261125020000','20261125020000_v1225_purga_lssi_abans_claim.sql','22ceb721a41c3a5204fba94378d0c2bfcca46f808af4a8982b8ed4b51f99c3ea']
 ]);
 assert.equal(rows139.length,139);assert.equal(`139:${ledgerHash(rows139)}`,PIN139);
 assert.equal(rows136.length,136);assert.equal(`136:${ledgerHash(rows136)}`,PIN136);
 assert.equal(pins.slice(0,HISTORICAL_PINS.length).at(-2),PIN139,'el complet 139 es conserva just abans del 140 històric');
 assert.equal(pins.some(pin=>pin.startsWith('137:')||pin.startsWith('138:')),false,'cap 137 ni 138 intermedi');
});

test('v1.2.26 afig només la 140, conserva el 139 exacte i fixa el complet exacte 140',()=>{
 const added=rows140.filter(row=>!rows139.some(previous=>previous.version===row.version));
 // Els bytes finals de 20261126030500, després de les esmenes del Lot C1-3; els del kit C26-3 (25e1c684…) ja no valen.
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261126030500','20261126030500_v1226_taxonomia_pagines.sql','2b948f552600d4f772ee793b0cfb612fa0c3c854ecaa680b260f09b8c060c9fc']
 ]);
 assert.equal(rows140.length,140);assert.equal(`140:${ledgerHash(rows140)}`,PIN140);
 assert.equal(rows139.length,139);assert.equal(`139:${ledgerHash(rows139)}`,PIN139);
 assert.equal(pins.slice(0,HISTORICAL_PINS.length).at(-1),PIN140,'el complet 140 és l’últim pin del tall històric');
 assert.equal(pins.includes(PIN140_KIT_C26_3),false,'el 140 del kit, d’abans de les esmenes, no és cap pin');
 for(const abans of['20261125020000','2610061448'])assert.ok(ordre.restriccions.some(r=>r.abans===abans&&r.despres==='20261126030500'),`${abans} abans de 20261126030500`);
});

test('C27-6 conserva24 pins historics i els dos141 exactes dins la composicio142 de27 pins',()=>{
 const added=rows141.filter(row=>!rows140.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>({version,file,sha256})),[C276_SOURCE]);
 assert.equal(rows141.length,141);
 assert.equal(new Set(rows141.map(row=>row.version)).size,141);
 assert.equal(`141:${ledgerHash(rows141)}`,PIN141);
 assert.equal(HISTORICAL_PINS.length,24);
 assert.deepEqual(pins,[...HISTORICAL_PINS,PIN141_CLAUDE,PIN141,PIN142,PIN143,PIN144,PIN145,PIN146,PIN147,PIN148,PIN149,PIN150,PIN151,PIN152]);
});

test('INT2: conserva141Claude exacte i nomes la composicio142 coneguda',()=>{
 const source={version:'20261127010000',file:'20261127010000_v1227_lssi_baixa_i_fil_retirat.sql',sha256:'1adffc39c9c503832344c965ad44adebe3fbbc5fa18ed52f5d5abc8220bd9bb3'};
 assert.deepEqual(rows141Claude.filter(row=>!rows140.some(old=>old.version===row.version)).map(({version,file,sha256})=>({version,file,sha256})),[source]);
 assert.equal(rows141Claude.length,141);assert.equal(`141:${ledgerHash(rows141Claude)}`,PIN141_CLAUDE);
 assert.equal(rows142.length,142);assert.equal(`142:${ledgerHash(rows142)}`,PIN142);
 assert.equal(pins.length,37);assert.equal(new Set(pins).size,37);
});

test('v1.2.28 afig només la 143, conserva el 142 exacte i fixa el complet exacte 143',()=>{
 const added=rows143.filter(row=>!rows142.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261128030000','20261128030000_v1228_llista_denuncies_moderacio.sql','a67305da98c8d9756660e88ca416d4113afb9dfc11c72998b88c85c9845c044a']
 ]);
 assert.equal(rows143.length,143);assert.equal(`143:${ledgerHash(rows143)}`,PIN143);
 assert.equal(rows142.length,142);assert.equal(`142:${ledgerHash(rows142)}`,PIN142);
 assert.equal(pins.at(-10),PIN143,'el complet 143 es conserva just abans del 144');
});

test('v1.2.29 costura final afig només la 144 (CX-2 (IDEA-396, modes del menú CONTROL, amb M3b plegat)), conserva el 143 exacte i fixa el complet exacte 144',()=>{
 const added=rows144.filter(row=>!rows143.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  // v1.2.30 · T13 · CONTROL11 · els bytes nous de 20261129165500 (contracte d'11 entrades); els 84519158… de la v1.2.29 ja no valen.
  ['20261129165500','20261129165500_cx29_modes_menu_control.sql','1c824ee0432d04afbd37f7ae0488affda8df4141bdf51d161909bc5864a54ec4']
 ]);
 assert.equal(rows144.length,144);assert.equal(`144:${ledgerHash(rows144)}`,PIN144);
 assert.equal(rows143.length,143);assert.equal(`143:${ledgerHash(rows143)}`,PIN143);
 assert.equal(pins.at(-9),PIN144,'el complet 144 va just abans del 145');
 for(const pin of PINS_V1229_ABANS_CONTROL11)assert.equal(pins.includes(pin),false,`${pin.slice(0,12)}… d'abans de CONTROL11 no és cap pin`);
});

test('v1.2.29 costura final afig només la 145 (M4-D (connexions_arestes_de)), conserva el 144 exacte i fixa el complet exacte 145',()=>{
 const added=rows145.filter(row=>!rows144.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261130030000','20261130030000_m4d_connexions_arestes_indexades.sql','e341f83d014cd05dbde28f043c741b1aaa99d45cfc72330216d977dbc8683af3']
 ]);
 assert.equal(rows145.length,145);assert.equal(`145:${ledgerHash(rows145)}`,PIN145);
 assert.equal(rows144.length,144);assert.equal(`144:${ledgerHash(rows144)}`,PIN144);
 assert.equal(pins.at(-8),PIN145,'el complet 145 va just abans del 146');
});

test('v1.2.29 costura final afig només la 146 (M5-B (tres índexs)), conserva el 145 exacte i fixa el complet exacte 146',()=>{
 const added=rows146.filter(row=>!rows145.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261130040000','20261130040000_m5b_fk_i_xat_mur_indexos.sql','e6f51cc88c071336e6eff262107c647616af4ebb3bb5a3173f2a0a6ff85f1034']
 ]);
 assert.equal(rows146.length,146);assert.equal(`146:${ledgerHash(rows146)}`,PIN146);
 assert.equal(rows145.length,145);assert.equal(`145:${ledgerHash(rows145)}`,PIN145);
 assert.equal(pins.at(-7),PIN146,'el complet 146 va just abans del 147');
});

test('v1.2.29 costura final afig només la 147 (Q1 (denúncies anònimes, Cubell A per peces)), conserva el 146 exacte i fixa el complet exacte 147',()=>{
 const added=rows147.filter(row=>!rows146.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261130050000','20261130050000_q1_denuncies_anon_dedup_i_cubell_mur.sql','4e2bbfa2d10264171db1de452657b6759abd422325290421a33d0f7e21777c1f']
 ]);
 assert.equal(rows147.length,147);assert.equal(`147:${ledgerHash(rows147)}`,PIN147);
 assert.equal(rows146.length,146);assert.equal(`146:${ledgerHash(rows146)}`,PIN146);
 assert.equal(pins.at(-6),PIN147,'el complet 147 va just abans del 148');
});

test('v1.2.29 costura final afig només la 148 (Q2-A (SDP-ORGMEM-009)), conserva el 147 exacte i fixa el complet exacte 148',()=>{
 const added=rows148.filter(row=>!rows147.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261130060000','20261130060000_q2a_membre_entitat_respecta_bloqueig.sql','07a4cee2cd79296032beb69f05591dc7ee02a6108b63f145a44ba483f1cb0ee5']
 ]);
 assert.equal(rows148.length,148);assert.equal(`148:${ledgerHash(rows148)}`,PIN148);
 assert.equal(rows147.length,147);assert.equal(`147:${ledgerHash(rows147)}`,PIN147);
 assert.equal(pins.at(-5),PIN148,'el complet 148 va just abans del 149');
});

test('v1.2.29 costura final afig només la 149 (Q3 (isoglosses, tres votants per variant)), conserva el 148 exacte i fixa el complet exacte 149',()=>{
 const added=rows149.filter(row=>!rows148.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261130070000','20261130070000_q3_isoglosses_resum_moderat.sql','8f4bd7ad611399542ec5409ed5af2335b41d7c43500a6108b06b276150f5bd87']
 ]);
 assert.equal(rows149.length,149);assert.equal(`149:${ledgerHash(rows149)}`,PIN149);
 assert.equal(rows148.length,148);assert.equal(`148:${ledgerHash(rows148)}`,PIN148);
 assert.equal(pins.at(-4),PIN149,'el complet 149 va just abans del 150');
});

test('v1.2.30 afig només la 150 (S5-2 (privadesa de les lectures públiques)), conserva el 149 exacte i fixa el complet exacte 150',()=>{
 const added=rows150.filter(row=>!rows149.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261201164000','20261201164000_s5_privadesa_lectures_publiques.sql','3276ef65da6930cafed579e80a036971ea95608f8d35b57ac004097d41641cb6']
 ]);
 assert.equal(rows150.length,150);assert.equal(`150:${ledgerHash(rows150)}`,PIN150);
 assert.equal(rows149.length,149);assert.equal(`149:${ledgerHash(rows149)}`,PIN149);
 assert.equal(pins.at(-3),PIN150,'el complet 150 va just abans del 151');
});

test('v1.2.30 afig només la 151 (S6 (sostre dels modes personals i Q3 indexat)), conserva el 150 exacte i fixa el complet exacte 151',()=>{
 const added=rows151.filter(row=>!rows150.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261201213000','20261201213000_s6_menu_quota_i_q3_indexat.sql','463d953d647a148b6c6918856ca7abcac914880eaeb27da929664b888b5687e2']
 ]);
 assert.equal(rows151.length,151);assert.equal(`151:${ledgerHash(rows151)}`,PIN151);
 assert.equal(rows150.length,150);assert.equal(`150:${ledgerHash(rows150)}`,PIN150);
 assert.equal(pins.at(-2),PIN151,'el complet 151 va just abans del 152');
 // KIT_S6 va sobre 144..150: el complet 150 sense la S5 no és cap pin.
 assert.equal(pins.includes(`150:${ledgerHash(rows151.filter(row=>row.version!==V1230[0]))}`),false,'cap 150 sense la S5');
});

test('v1.2.30 · T19 afig només la 152 (/legal 2.7 amb la data del Mestre), conserva el 151 exacte i fixa el complet exacte 152',()=>{
 const added=rows152.filter(row=>!rows151.some(previous=>previous.version===row.version));
 assert.deepEqual(added.map(({version,file,sha256})=>[version,file,sha256]),[
  ['20261202090000','20261202090000_politica_privacitat_2_7.sql','38cf33ab3eadf8204483a9f114e21c40f1ebfc0427454cd16826de054593cd97']
 ]);
 assert.equal(rows152.length,152);assert.equal(`152:${ledgerHash(rows152)}`,PIN152);
 assert.equal(rows151.length,151);assert.equal(`151:${ledgerHash(rows151)}`,PIN151);
 assert.equal(rows152.at(-1).version,V1230_T19,'la 2.7 és l’última del catàleg (append-only)');
 assert.equal(pins.at(-1),PIN152,'el complet 152 és l’últim pin');
 // Append-only: cap 151 amb la 2.7 i sense la S6, ni cap 150 amb la 2.7 i sense la S5 o la S6.
 assert.equal(pins.includes(`151:${ledgerHash(rows152.filter(row=>row.version!==V1230[1]))}`),false,'cap 151 sense la S6');
 assert.equal(pins.includes(`150:${ledgerHash(rows152.filter(row=>!V1230.includes(row.version)))}`),false,'cap 150 amb la 2.7');
});

function invalid141Ledgers(){
 const mutate=(field,value)=>rows141.map(row=>row.version===C276_SOURCE.version?{...row,[field]:value}:row);
 return[
  mutate('sha256','0'.repeat(64)),
  mutate('file','20261126234500_unknown.sql'),
  mutate('version','20261126234501'),
  [...rows141,{version:'20261126234501',file:'20261126234501_unknown.sql',sha256:'f'.repeat(64)}]
 ];
}

test('the real installer accepts preserved ledgers through 140 and exact local 141, and rejects source/count drift, the R32.5 kit 120 and every 117 profile',async()=>{
 for(const entries of[historical,base116,rows,rows120,rows121,rows123,rows124,rows125,rows126,rows129,rows131,rows135,rows136,rows139,rows140,rows141Claude,rows141,rows142,rows143,rows144,rows145,rows146,rows147,rows148,rows149,rows150,rows151,rows152])assert.equal(await verificaEsquemaPosseNodeZero({db:{query:async()=>ready(entries)}}),true);
 // Ni mateix recompte amb una font canviada, ni142 desconegut, ni intercanvi de compte/hash140/141.
 for(const state of[...invalid141Ledgers().map(ready),{...ready(rows141),migrations:140},{...ready(rows140),migrations:141},{...ready(rows141),migrations:142}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 // INT2: els dos141 i142 requerixen fonts exactes; cap142 o143 desconegut.
 for(const entries of[rows141Claude,rows142]){
  for(const version of['20261126234500','20261127010000']){
   if(!entries.some(row=>row.version===version))continue;
   for(const field of['version','file','sha256']){
    const corrupt=entries.map(row=>row.version===version?{...row,[field]:field==='sha256'?'0'.repeat(64):field==='version'?'20990101000000':'20990101000000_unknown.sql'}:row);
    await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(corrupt)}}),/posse_schema_drift/);
   }
  }
 }
 // v1.2.29 · Cap complet 144 a 149 amb un recompte desplaçat ni amb els bytes d'una candidata canviats.
 for(const [k,rowsK] of[[144,rows144],[145,rows145],[146,rows146],[147,rows147],[148,rows148],[149,rows149]]){
  await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rowsK),migrations:k-1})}}),/posse_schema_drift/);
  await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rowsK.map(row=>row.version===V1229[k-144]?{...row,sha256:'0'.repeat(64)}:row))}}),/posse_schema_drift/);
 }
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows149.filter(row=>row.version!==V1229[2]))}}),/posse_schema_drift/);
 // v1.2.30 · Cap complet 150 ni 151 amb un recompte desplaçat ni amb els bytes de la seua candidata canviats; cap 150 sense la S5
 // (només la S6) i cap complet 144 a 149 amb els bytes de la v1.2.29, d'abans de CONTROL11.
 for(const [k,rowsK] of[[150,rows150],[151,rows151]]){
  await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rowsK),migrations:k-1})}}),/posse_schema_drift/);
  await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rowsK.map(row=>row.version===V1230[k-150]?{...row,sha256:'0'.repeat(64)}:row))}}),/posse_schema_drift/);
 }
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows151.filter(row=>row.version!==V1230[0]))}}),/posse_schema_drift/);
 // v1.2.30 · T19 · Cap complet 152 amb un recompte desplaçat ni amb els bytes de la 2.7 canviats (una data fixada a mà), ni
 // cap 151 que porte la 2.7 en lloc de la S6.
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rows152),migrations:151})}}),/posse_schema_drift/);
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows152.map(row=>row.version===V1230_T19?{...row,sha256:'0'.repeat(64)}:row))}}),/posse_schema_drift/);
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows152.filter(row=>row.version!==V1230[1]))}}),/posse_schema_drift/);
 for(const pin of PINS_V1229_ABANS_CONTROL11){
  const [count,hash]=pin.split(':'),rowsK=rows151.slice(0,Number(count));
  await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rowsK),migrationLedgerSha256:hash})}}),/posse_schema_drift/);
 }
 for(const state of[{...ready(rows143),migrations:142},{...ready(rows142),migrations:143},ready(rows143.map(row=>row.version==='20261128030000'?{...row,sha256:'0'.repeat(64)}:row)),{...ready(rows142),migrations:141},{...ready(rows141Claude),migrations:140},{...ready(rows141Claude),migrations:142},ready([...rows142,{version:'20990101000000',file:'20990101000000_unknown.sql',sha256:'f'.repeat(64)}])])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 // v1.2.24 · el 135 exacte; cap 132, 133 ni 134 intermedi (ni el 132 de la Fase 1, el 131 més 20261124030000 sola).
 for(const omet of[['20261124033000'],['20261123233000','20261124033000'],['20261123233000','20261124030000','20261124033000'],['20261123180000','20261123233000','20261124033000']])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows135.filter(row=>!omet.includes(row.version)))}}),/posse_schema_drift/);
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rows135),migrations:134})}}),/posse_schema_drift/);
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rows136),migrations:135})}}),/posse_schema_drift/);
 // v1.2.25 · el 139 exacte; cap 137 ni 138 intermedi (qualsevol subconjunt propi de C1, C2 i C16) ni un recompte desplaçat.
 for(const omet of[['20261125020000'],['20261125013000'],['20261125010000'],['20261125013000','20261125020000'],['20261125010000','20261125020000'],['20261125010000','20261125013000']])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows139.filter(row=>!omet.includes(row.version)))}}),/posse_schema_drift/);
 await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>({...ready(rows139),migrations:138})}}),/posse_schema_drift/);
 // v1.2.26 · el 140 exacte: ni un byte de 20261126030500, ni el 140 del kit d'abans de les esmenes, ni un recompte desplaçat.
 const corrupt140=structuredClone(rows140);corrupt140.find(row=>row.version==='20261126030500').sha256='0'.repeat(64);
 for(const state of[ready(corrupt140),{...ready(rows140),migrationLedgerSha256:PIN140_KIT_C26_3.split(':')[1]},{...ready(rows140),migrations:139},{...ready(rows139),migrations:140}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 // v1.2.23 · el 131 exacte; un byte, un recompte o un 130 intermedi (només R32.44 o només R32.46) no s'accepten, ni el 129 de la v1.2.22.
 const corrupt131=structuredClone(rows131);corrupt131.find(row=>row.version==='20261123010000').sha256='0'.repeat(64);
 for(const state of[ready(corrupt131),{...ready(rows131),migrations:129},{...ready(rows129),migrations:131},{...ready(rows129),migrationLedgerSha256:PIN129_V1222.split(':')[1]},{...ready(rows131),migrationLedgerSha256:PIN131_ABANS_GAUNTLET_R1.split(':')[1]},{...ready(rows131),migrationLedgerSha256:PIN131_GAUNTLET_R1.split(':')[1]},{...ready(rows129),migrationLedgerSha256:PIN129_ABANS_GAUNTLET_R2.split(':')[1]}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 for(const omet of[['20261122230000'],['20261123010000']])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows131.filter(row=>!omet.includes(row.version)))}}),/posse_schema_drift/);
 // v1.2.22 · el 129 exacte; un byte, un recompte o un 127/128 intermedi (només un dels dos lots R32.42) no s'accepten.
 const corrupt129=structuredClone(rows129);corrupt129.find(row=>row.version==='20261122160300').sha256='0'.repeat(64);
 for(const state of[ready(corrupt129),{...ready(rows129),migrations:126},{...ready(rows126),migrations:129}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 for(const omet of[['20261122160200','20261122160300'],['20261122160000'],['20261122160200'],['20261122160300']])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>ready(rows129.filter(row=>!omet.includes(row.version)))}}),/posse_schema_drift/);
 const corrupt126=structuredClone(rows126);corrupt126.find(row=>row.version==='20261121090000').sha256='0'.repeat(64);
 for(const state of[ready(corrupt126),{...ready(rows126),migrations:125},{...ready(rows125),migrations:126}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 const corrupt125=structuredClone(rows125);corrupt125.find(row=>row.version==='20261119143000').sha256='0'.repeat(64);
 for(const state of[ready(corrupt125),{...ready(rows125),migrations:124},{...ready(rows124),migrations:125}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 const corrupt120=structuredClone(rows120);corrupt120.at(-1).sha256='0'.repeat(64);
 for(const state of[ready(corrupt120),{...ready(rows120),migrations:119},{...ready(rows),migrations:120}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 const corrupt121=structuredClone(rows121);corrupt121.find(row=>row.version==='20261117140000').sha256='0'.repeat(64);
 for(const state of[ready(corrupt121),ready(kitR325),{...ready(rows121),migrations:120},{...ready(rows120),migrations:121}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
 const corrupt=structuredClone(rows);corrupt.find(row=>r32.has(row.version)).sha256='0'.repeat(64);
 const r31Corrupt=structuredClone(rows);r31Corrupt.find(row=>Object.hasOwn(r31Originals,row.file)).sha256='0'.repeat(64);
 const [,experimental]=PIN_EXPERIMENTAL_117.split(':');
 for(const state of[ready(corrupt),ready(r31Corrupt),ready(senseR31),{...ready(rows),migrations:114},{...ready(rows),migrations:116},{...ready(base116),migrations:119},{...ready(historical),migrations:116},{...ready(rows),migrations:117,migrationLedgerSha256:experimental}])await assert.rejects(verificaEsquemaPosseNodeZero({db:{query:async()=>state}}),/posse_schema_drift/);
});
test('PostgreSQL evaluates the actual install guard for both preserved and full ledgers and rejects the 117 without R31',{skip:!process.env.SDP_PGLITE_MODULE&&'Explicit local PGlite required'},async t=>{
  const {PGlite}=await import(pathToFileURL(process.env.SDP_PGLITE_MODULE).href);
  const initial=new PGlite();await initial.exec('create database socdepoble_node0');const image=await initial.dumpDataDir('none');await initial.close();
  const db=new PGlite({database:'socdepoble_node0',loadDataDir:image});t.after(()=>db.close());
  await db.exec('create schema node0; create table node0.schema_migrations(version text primary key,file text,sha256 text)');
  const guard=sql.match(/DO \$guard\$[\s\S]*?END \$guard\$;/)[0];
  const carrega=async entries=>{
    await db.exec('truncate node0.schema_migrations');
    for(const {version,file,sha256} of entries)await db.query('insert into node0.schema_migrations values($1,$2,$3)',[version,file,sha256]);
  };
  for(const entries of[historical,base116,rows,rows120,rows121,rows123,rows124,rows125,rows126,rows129,rows131,rows135,rows136,rows139,rows140,rows141Claude,rows141,rows142,rows143,rows144,rows145,rows146,rows147,rows148,rows149,rows150,rows151,rows152]){
    await carrega(entries);
    await db.exec(guard);
    assert.equal((await db.query('select count(*)::int n from node0.schema_migrations')).rows[0].n,entries.length);
    await db.query("update node0.schema_migrations set sha256=repeat('0',64) where version=$1",[entries.at(-1).version]);
    await assert.rejects(db.exec(guard),/posse_install_guard/);
  }
  for(const entries of invalid141Ledgers()){
    await carrega(entries);
    await assert.rejects(db.exec(guard),/posse_install_guard/);
  }
  await carrega(senseR31);
  await assert.rejects(db.exec(guard),/posse_install_guard/);
  await carrega(kitR325);
  await assert.rejects(db.exec(guard),/posse_install_guard/);
});
