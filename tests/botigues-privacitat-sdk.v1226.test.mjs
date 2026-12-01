/* A02 / D1 (v1.2.26, Lot C1-0c) · Guarda de coherència entre els manifests de privacitat dels SDK
   enllaçats i el que declara l'App. Arrels, carpetes de builds i App.app sintètiques; plutil només en
   la prova de macOS. La revisió d'ASC viu fora de Git (Gauntlet 261126, lent B).
   Onada 261201 (build 33, ios_spec pas 7b) · Alamofire i ZIPFoundation de l'OTA, entrades «pendent» sense
   categories inventades, la guarda de Package.resolved (IOS-07) i la data de fitxer de ZIPFoundation (IOS-06). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parellsDelManifest, privacitatSdkIos, liniesPrivacitatSdk, manifestsDeLApp, cobertura, llegixRegistre, llegixManifest,
  llegixRevisioAsc, parellsRevisats, nomDeLSdk, comprovaPrivacitatIpa, NOM_REVISIO_ASC,
  apisDelManifest, dependenciesSpmIos, liniesDependenciesSpm, problemaDataDeFitxer, fixaZipFoundation, API_DATA_DE_FITXER, PACKAGE_RESOLVED
} from '../scripts/botigues/privacitat-sdk.mjs';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tipus = (t, ...finalitats) => ({ NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${t}`, NSPrivacyCollectedDataTypeLinked: true, NSPrivacyCollectedDataTypeTracking: false, NSPrivacyCollectedDataTypePurposes: finalitats.map((f) => `NSPrivacyCollectedDataTypePurpose${f}`) });
const GOOGLE = { NSPrivacyTracking: false, NSPrivacyCollectedDataTypes: [tipus('Name', 'AppFunctionality'), tipus('PhoneNumber', 'AppFunctionality'), tipus('UserID', 'AppFunctionality', 'Analytics'), tipus('DeviceID', 'Analytics')] };
const APP = { NSPrivacyTracking: false, NSPrivacyCollectedDataTypes: [tipus('Name', 'AppFunctionality'), tipus('UserID', 'AppFunctionality')] };
const PARELLS = ['DeviceID|Analytics', 'Name|AppFunctionality', 'PhoneNumber|AppFunctionality', 'UserID|Analytics', 'UserID|AppFunctionality'];
const REGISTRE = JSON.stringify({ schema: 'sdp.botigues.privacitat-sdk.v1', sdks: { GoogleSignIn: { parells: PARELLS } } });
const revisio = (revisadaEl, parells = PARELLS) => ({ schema: 'sdp.botigues.revisio-etiqueta-asc.v1', sdks: { GoogleSignIn: { revisadaEl, versio: '1.2.24', per: 'Mestre', parells } } });

function arrel(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-privacitat-sdk-'));
  const escriu = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  try { return fn(dir, escriu); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const enllaca = (escriu, comentat = false) => {
  escriu('ios/App/CapApp-SPM/Package.swift', '.package(name: "CapgoCapacitorSocialLogin", path: "../../../node_modules/@capgo/capacitor-social-login")\n');
  escriu('node_modules/@capgo/capacitor-social-login/Package.swift', `${comentat ? '// ' : ''}.product(name: "GoogleSignIn", package: "GoogleSignIn-iOS")\n`);
};
const llegixJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('parellsDelManifest dona Tipus|Finalitat curts, ordenats i sense repetits', () => {
  assert.deepEqual(parellsDelManifest(GOOGLE), PARELLS);
  assert.deepEqual(parellsDelManifest({}), []);
});

test('nomDeLSdk: SPM, CocoaPods, frameworks, extensions i el manifest de l’App', () => {
  assert.equal(nomDeLSdk('PrivacyInfo.xcprivacy'), null);
  assert.equal(nomDeLSdk('GoogleSignIn_GoogleSignIn.bundle/PrivacyInfo.xcprivacy'), 'GoogleSignIn');
  assert.equal(nomDeLSdk('GoogleUtilities_GoogleUtilities-Logger.bundle/PrivacyInfo.xcprivacy'), 'GoogleUtilities-Logger');
  assert.equal(nomDeLSdk('Frameworks/Capacitor.framework/PrivacyInfo.xcprivacy'), 'Capacitor');
  assert.equal(nomDeLSdk('GoogleSignIn_Privacy.bundle/PrivacyInfo.xcprivacy'), 'GoogleSignIn');
  assert.equal(nomDeLSdk('FirebaseCorePrivacy.bundle/PrivacyInfo.xcprivacy'), 'FirebaseCore');
  assert.equal(nomDeLSdk('PlugIns/Compartir.appex/PrivacyInfo.xcprivacy'), 'Compartir');
});

test('la revisió d’ASC només compta amb data AAAA-MM-DD i parelles vàlides', () => {
  assert.equal(parellsRevisats(revisio('2026-11-26'), 'GoogleSignIn').size, 5);
  assert.equal(parellsRevisats(revisio('pendent'), 'GoogleSignIn').size, 0);
  assert.equal(parellsRevisats(revisio(null), 'GoogleSignIn').size, 0);
  assert.equal(parellsRevisats(revisio('2026-11-26', 'DeviceID|Analytics'), 'GoogleSignIn').size, 0);
  assert.equal(parellsRevisats(revisio('2026-11-26', ['DeviceID Analytics']), 'GoogleSignIn').size, 0);
});

test('preflight: sense l’SDK enllaçat (o comentat) no diu res', () => arrel((dir, escriu) => {
  assert.deepEqual(privacitatSdkIos(dir).enllacats, []);
  enllaca(escriu, true);
  assert.deepEqual(privacitatSdkIos(dir).enllacats, []);
  assert.deepEqual(liniesPrivacitatSdk(privacitatSdkIos(dir), { plataformes: ['ios'], produccio: true }).linies, []);
}));

test('preflight: enllaçat sense registre és ✗ fins i tot en intern; un registre amb parelles en text també', () => arrel((dir, escriu) => {
  enllaca(escriu);
  const r = liniesPrivacitatSdk(privacitatSdkIos(dir), { plataformes: ['ios'] });
  assert.equal(r.mal.length, 1); assert.match(r.linies[0], /no hi és/);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', JSON.stringify({ schema: 'sdp.botigues.privacitat-sdk.v1', sdks: { GoogleSignIn: { parells: 'Name|AppFunctionality' } } }));
  assert.match(llegixRegistre(dir).problema, /Tipus\|Finalitat/);
}));

test('preflight: sense revisió d’ASC, avís en intern i ✗ a producció; revisada, ✓; Android no en diu res', () => arrel((dir, escriu) => {
  enllaca(escriu);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE);
  const builds = path.join(dir, 'builds'); fs.mkdirSync(builds);
  let r = llegixRevisioAsc(builds);
  assert.equal(r.revisio, null); assert.equal(r.problema, null);
  const estat = privacitatSdkIos(dir, { revisio: r.revisio });
  const intern = liniesPrivacitatSdk(estat, { plataformes: ['ios'] });
  assert.equal(intern.mal.length, 0); assert.match(intern.linies[0], /^ {2}! GoogleSignIn: .*5 de 5 parelles.*fora de Git/);
  const prod = liniesPrivacitatSdk(estat, { plataformes: ['ios'], produccio: true });
  assert.equal(prod.mal.length, 1); assert.match(prod.linies[0], /^ {2}✗ GoogleSignIn/);
  assert.deepEqual(liniesPrivacitatSdk(estat, { plataformes: ['android'], produccio: true }).linies, []);
  fs.writeFileSync(path.join(builds, NOM_REVISIO_ASC), JSON.stringify(revisio('2026-11-26')));
  r = llegixRevisioAsc(builds);
  const revisat = liniesPrivacitatSdk(privacitatSdkIos(dir, { revisio: r.revisio }), { plataformes: ['ios'], produccio: true });
  assert.equal(revisat.mal.length, 0); assert.match(revisat.linies[0], /^ {2}✓ GoogleSignIn: les 5 parelles/);
  fs.writeFileSync(path.join(builds, NOM_REVISIO_ASC), '{ trencat');
  assert.match(llegixRevisioAsc(builds).problema, /no és una revisió/);
  assert.match(llegixRevisioAsc(null).problema, /SDP_BUILDS_DIR/);
}));

test('IPA: cobertura troba les parelles que ni l’App ni la revisió d’ASC cobrixen', () => arrel((dir, escriu) => {
  escriu('App.app/PrivacyInfo.xcprivacy', JSON.stringify(APP));
  escriu('App.app/GoogleSignIn_GoogleSignIn.bundle/PrivacyInfo.xcprivacy', JSON.stringify(GOOGLE));
  escriu('App.app/Frameworks/Capacitor.framework/PrivacyInfo.xcprivacy', JSON.stringify({ NSPrivacyTracking: false }));
  const manifests = manifestsDeLApp(path.join(dir, 'App.app'), { llegix: llegixJson });
  assert.deepEqual(manifests.map((m) => m.sdk), ['Capacitor', 'GoogleSignIn', null]);
  const registre = JSON.parse(REGISTRE);
  const sense = cobertura(manifests, { registre });
  assert.deepEqual(sense.noCobertes.map((n) => n.parell), ['DeviceID|Analytics', 'PhoneNumber|AppFunctionality', 'UserID|Analytics']);
  assert.ok(sense.noCobertes.every((n) => n.registrat));
  assert.deepEqual(cobertura(manifests, { registre, revisio: revisio('2026-11-26') }).noCobertes, []);
  const parcial = cobertura(manifests, { revisio: revisio('2026-11-26', ['DeviceID|Analytics']) });
  assert.deepEqual(parcial.noCobertes.map((n) => [n.parell, n.registrat]), [['PhoneNumber|AppFunctionality', false], ['UserID|Analytics', false]]);
}));

test('puja-ios (comprovaPrivacitatIpa): avís en intern, atura a producció, passa revisada i el catch no culpa sempre plutil', () => arrel((dir, escriu) => {
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE);
  escriu('App.app/PrivacyInfo.xcprivacy', JSON.stringify(APP));
  escriu('App.app/GoogleSignIn_GoogleSignIn.bundle/PrivacyInfo.xcprivacy', JSON.stringify(GOOGLE));
  const builds = path.join(dir, 'builds'); fs.mkdirSync(builds);
  const base = { app: path.join(dir, 'App.app'), arrel: dir, carpetaBuilds: builds, llegix: llegixJson };
  const intern = comprovaPrivacitatIpa(base);
  assert.equal(intern.atura, null); assert.match(intern.linies[0], /^ {2}! privacitat dels SDK sense revisió d'ASC: GoogleSignIn DeviceID\|Analytics/);
  const prod = comprovaPrivacitatIpa({ ...base, produccio: true });
  assert.match(prod.atura, /no consta revisada per a GoogleSignIn DeviceID\|Analytics.*fora de Git/);
  fs.writeFileSync(path.join(builds, NOM_REVISIO_ASC), JSON.stringify(revisio('2026-11-26')));
  assert.deepEqual(comprovaPrivacitatIpa({ ...base, produccio: true }), { linies: ['✓ privacitat: les parelles dels 1 SDK amb dades estan cobertes (A02)'], atura: null });
  const trenca = () => { throw new Error('readdir: permís denegat'); };
  const internMal = comprovaPrivacitatIpa({ ...base, llegix: trenca });
  assert.equal(internMal.atura, null); assert.match(internMal.linies[0], /permís denegat/);
  assert.match(comprovaPrivacitatIpa({ ...base, llegix: trenca, produccio: true }).atura, /permís denegat/);
}));

test('el registre real té les 10 parelles de GoogleSignIn observades a l’arxiu 1.2.24-29 i cap revisió d’ASC dins de Git', () => {
  const { registre: r, problema } = llegixRegistre(ARREL);
  assert.equal(problema, null);
  assert.equal(r.sdks.GoogleSignIn.parells.length, 10);
  assert.equal('etiquetaASC' in r.sdks.GoogleSignIn, false);
  for (const p of ['PhoneNumber|AppFunctionality', 'OtherDataTypes|Analytics', 'DeviceID|Analytics', 'OtherUsageData|Analytics', 'UserID|Analytics']) assert.ok(r.sdks.GoogleSignIn.parells.includes(p), p);
});

test('plutil llig un .xcprivacy XML real', { skip: process.platform !== 'darwin' }, () => arrel((dir, escriu) => {
  escriu('PrivacyInfo.xcprivacy', '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>NSPrivacyCollectedDataTypes</key><array><dict><key>NSPrivacyCollectedDataType</key><string>NSPrivacyCollectedDataTypeDeviceID</string><key>NSPrivacyCollectedDataTypePurposes</key><array><string>NSPrivacyCollectedDataTypePurposeAnalytics</string></array></dict></array></dict></plist>\n');
  assert.deepEqual(parellsDelManifest(llegixManifest(path.join(dir, 'PrivacyInfo.xcprivacy'))), ['DeviceID|Analytics']);
}));

/* ─────────────── Onada 261201 · Alamofire i ZIPFoundation (OTA), Package.resolved i FileTimestamp ─────────────── */

const SPM_CAP_APP = (...connectors) => `let package = Package(\n  name: "CapApp-SPM",\n  dependencies: [\n    .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", exact: "8.5.3"),\n${
  connectors.map(([nom, rel]) => `    .package(name: "${nom}", path: "../../../node_modules/${rel}")`).join(',\n')}\n  ]\n)\n`;
const SPM_OTA = `// swift-tools-version: 6.1
let package = Package(
    name: "CapawesomeCapacitorLiveUpdate",
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0"),
        .package(url: "https://github.com/Alamofire/Alamofire.git", .upToNextMajor(from: "5.10.2")),
        .package(url: "https://github.com/weichsel/ZIPFoundation.git", .upToNextMinor(from: "0.9.0")),
        // .package(url: "https://github.com/exemple/comentat.git", from: "1.0.0"),
        .package(url: "https://github.com/ionic-team/live-update-provider-sdk.git", from: "1.0.0")
    ],
    targets: [
        .target(name: "LiveUpdatePlugin", dependencies: [
            .product(name: "Capacitor", package: "capacitor-swift-pm"),
            .product(name: "Alamofire", package: "Alamofire"),
            .product(name: "ZIPFoundation", package: "ZIPFoundation"),
            .product(
                name: "LiveUpdateProvider",
                package: "live-update-provider-sdk",
                condition: .when(traits: ["IonicProvider"])
            )
        ])
    ]
)
`;
const resolt = (...urls) => JSON.stringify({ pins: urls.map((location) => ({ identity: location.split('/').at(-1).replace(/\.git$/, '').toLowerCase(), kind: 'remoteSourceControl', location, state: { version: '1.0.0' } })), version: 3 });
const ambOta = (escriu, { resolt: text = null } = {}) => {
  escriu('ios/App/CapApp-SPM/Package.swift', SPM_CAP_APP(['CapawesomeCapacitorLiveUpdate', '@capawesome/capacitor-live-update']));
  escriu('node_modules/@capawesome/capacitor-live-update/Package.swift', SPM_OTA);
  if (text !== null) escriu(PACKAGE_RESOLVED.join('/'), text);
};
const REGISTRE_OTA = (entrades) => JSON.stringify({ schema: 'sdp.botigues.privacitat-sdk.v1', sdks: entrades });

test('261201 · el connector OTA enllaça Alamofire i ZIPFoundation: sense registre, ✗ fins i tot en intern', () => arrel((dir, escriu) => {
  ambOta(escriu);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE);
  const estat = privacitatSdkIos(dir);
  assert.deepEqual(estat.enllacats, ['Alamofire', 'ZIPFoundation']);
  const r = liniesPrivacitatSdk(estat, { plataformes: ['ios'] });
  assert.deepEqual(r.mal, [
    'Alamofire s\'enllaça i aporta manifest de privacitat, però no té parelles a scripts/botigues/revisio-privacitat-sdk.json (A02)',
    'ZIPFoundation s\'enllaça i aporta manifest de privacitat, però no té parelles a scripts/botigues/revisio-privacitat-sdk.json (A02)'
  ]);
  /* Un producte comentat no l'enllaça. */
  escriu('node_modules/@capawesome/capacitor-live-update/Package.swift', SPM_OTA.replace('.product(name: "Alamofire", package: "Alamofire"),', '// .product(name: "Alamofire", package: "Alamofire"),'));
  assert.deepEqual(privacitatSdkIos(dir).enllacats, ['ZIPFoundation']);
}));

test('261201 · una entrada «pendent» (sense parelles): avís en intern, ✗ a producció; «observat» sense parelles: ✓', () => arrel((dir, escriu) => {
  ambOta(escriu);
  const pendent = { parells: [], pendent: 'pendent d\'observar a l\'arxiu de la build 33' };
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE_OTA({ Alamofire: pendent, ZIPFoundation: { parells: [], observat: 'arxiu 1.2.30-33, sense dades recollides' } }));
  const estat = privacitatSdkIos(dir);
  assert.equal(estat.problema, null);
  const intern = liniesPrivacitatSdk(estat, { plataformes: ['ios'] });
  assert.deepEqual(intern.mal, []);
  assert.match(intern.linies[0], /^ {2}! Alamofire: scripts\/botigues\/revisio-privacitat-sdk\.json el té «pendent d'observar a l'arxiu de la build 33»/);
  assert.equal(intern.linies[1], '  ✓ ZIPFoundation: el seu manifest no declara cap dada recollida (observat)');
  const prod = liniesPrivacitatSdk(estat, { plataformes: ['ios'], produccio: true });
  assert.equal(prod.mal.length, 1);
  assert.match(prod.mal[0], /^Alamofire: .*pendent/);
}));

test('261201 · el registre: «pendent» amb parelles, o cap parella sense «observat» ni «pendent», no és vàlid', () => arrel((dir, escriu) => {
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE_OTA({ Alamofire: { parells: ['Name|AppFunctionality'], pendent: 'pendent' } }));
  assert.match(llegixRegistre(dir).problema, /no és un registre/);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE_OTA({ Alamofire: { parells: [] } }));
  assert.match(llegixRegistre(dir).problema, /no és un registre/);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE_OTA({ Alamofire: { parells: [], pendent: '  ' } }));
  assert.match(llegixRegistre(dir).problema, /no és un registre/);
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE_OTA({ Alamofire: { parells: [], observat: 'sense dades' } }));
  assert.equal(llegixRegistre(dir).problema, null);
}));

/* Integració (onada 261201) · Observats a la compilació iOS de l'arbre integrat (sandbox verifica_natiu_n1): cap dels
   dos declara dades recollides; ZIPFoundation declara FileTimestamp 0A2A.1 al seu propi manifest. */
test('261201 · el registre real porta Alamofire i ZIPFoundation observats, sense cap parella ni categoria inventada; l\'arbre real els enllaça', () => {
  const { registre: r, problema } = llegixRegistre(ARREL);
  assert.equal(problema, null);
  for (const sdk of ['Alamofire', 'ZIPFoundation']) {
    assert.deepEqual(r.sdks[sdk].parells, [], sdk);
    assert.equal(r.sdks[sdk].pendent, undefined, sdk);
    assert.match(r.sdks[sdk].observat, /verifica_natiu_n1/, sdk);
  }
  assert.match(r.sdks.ZIPFoundation.observat, /FileTimestamp amb el motiu 0A2A\.1/);
  assert.deepEqual(privacitatSdkIos(ARREL).enllacats, ['GoogleSignIn', 'Alamofire', 'ZIPFoundation']);
});

test('IOS-07 · dependenciesSpmIos: cada dependència per URL dels connectors ha de constar a Package.resolved; la de trait, no', () => arrel((dir, escriu) => {
  ambOta(escriu, { resolt: resolt('https://github.com/ionic-team/capacitor-swift-pm.git') });
  let estat = dependenciesSpmIos(dir);
  assert.deepEqual(estat.connectors, ['CapawesomeCapacitorLiveUpdate']);
  assert.equal(estat.requerides, 3);
  assert.deepEqual(estat.falten, [{ connector: 'CapawesomeCapacitorLiveUpdate', paquet: 'alamofire' }, { connector: 'CapawesomeCapacitorLiveUpdate', paquet: 'zipfoundation' }]);
  assert.deepEqual(estat.condicionals, [{ connector: 'CapawesomeCapacitorLiveUpdate', paquet: 'live-update-provider-sdk' }]);
  let r = liniesDependenciesSpm(estat, { plataformes: ['ios'] });
  assert.equal(r.mal.length, 1);
  assert.match(r.mal[0], /^2 dependència\(es\) SPM dels connectors enllaçats no consten a ios\/App\/App\.xcodeproj\/project\.xcworkspace\/xcshareddata\/swiftpm\/Package\.resolved \(alamofire de CapawesomeCapacitorLiveUpdate, zipfoundation de CapawesomeCapacitorLiveUpdate\)/);
  assert.ok(r.linies.some((l) => l.startsWith('  ! live-update-provider-sdk (de CapawesomeCapacitorLiveUpdate) només s\'usa amb un trait')));
  assert.deepEqual(liniesDependenciesSpm(estat, { plataformes: ['android'] }), { linies: [], mal: [] });
  /* Fixades (amb una URL sense .git i amb una altra caixa): ✓. */
  escriu(PACKAGE_RESOLVED.join('/'), resolt('https://github.com/ionic-team/capacitor-swift-pm.git', 'https://github.com/alamofire/alamofire', 'https://github.com/weichsel/ZIPFoundation.git'));
  estat = dependenciesSpmIos(dir);
  r = liniesDependenciesSpm(estat, { plataformes: ['ios'] });
  assert.deepEqual(r.mal, []);
  assert.ok(r.linies.includes('  ✓ les 3 dependències SPM dels 1 connectors enllaçats consten a ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved'));
  /* El format v1 (object.pins amb repositoryURL) també es llig. */
  escriu(PACKAGE_RESOLVED.join('/'), JSON.stringify({ object: { pins: ['https://github.com/ionic-team/capacitor-swift-pm.git', 'https://github.com/Alamofire/Alamofire.git', 'https://github.com/weichsel/ZIPFoundation.git']
    .map((repositoryURL) => ({ package: 'x', repositoryURL, state: {} })) }, version: 1 }));
  assert.deepEqual(dependenciesSpmIos(dir).falten, []);
}));

test('IOS-07 · sense Package.resolved, o amb un connector que no és a node_modules: ✗', () => arrel((dir, escriu) => {
  ambOta(escriu);
  assert.match(liniesDependenciesSpm(dependenciesSpmIos(dir), { plataformes: ['ios'] }).mal[0], /Package\.resolved no hi és o no es llig/);
  escriu('ios/App/CapApp-SPM/Package.swift', SPM_CAP_APP(['CapawesomeCapacitorLiveUpdate', '@capawesome/capacitor-live-update'], ['NoInstallat', '@exemple/no-installat']));
  escriu(PACKAGE_RESOLVED.join('/'), resolt('https://github.com/ionic-team/capacitor-swift-pm.git', 'https://github.com/Alamofire/Alamofire.git', 'https://github.com/weichsel/ZIPFoundation.git'));
  const r = liniesDependenciesSpm(dependenciesSpmIos(dir), { plataformes: ['ios'] });
  assert.deepEqual(r.mal, ['NoInstallat: ios/App/CapApp-SPM/Package.swift l\'enllaça des de ../../../node_modules/@exemple/no-installat, però no hi ha cap Package.swift (npm ci i npx cap sync ios)']);
  assert.deepEqual(dependenciesSpmIos(path.join(dir, 'no-hi-es')).connectors, []);
}));

/* Integració (onada 261201) · Package.resolved resolt a la compilació iOS de l'arbre integrat i comès:
   alamofire 5.12.2 i zipfoundation 0.9.21; el paquet de trait (live-update-provider-sdk) no hi entra. */
test('IOS-07 · l\'arbre real: Alamofire i ZIPFoundation consten a Package.resolved; el de trait continua condicional', () => {
  const estat = dependenciesSpmIos(ARREL);
  assert.ok(estat.connectors.includes('CapawesomeCapacitorLiveUpdate'));
  assert.deepEqual(estat.falten, []);
  assert.ok(estat.condicionals.some((c) => c.paquet === 'live-update-provider-sdk'));
});

test('IOS-06 · ZIPFoundation fixat a Package.resolved: algun manifest ha de declarar FileTimestamp; avís en intern, atura a producció', () => arrel((dir, escriu) => {
  escriu('scripts/botigues/revisio-privacitat-sdk.json', REGISTRE);
  escriu('App.app/PrivacyInfo.xcprivacy', JSON.stringify(APP));
  escriu('App.app/ZIPFoundation_ZIPFoundation.bundle/PrivacyInfo.xcprivacy', JSON.stringify({ NSPrivacyTracking: false }));
  const builds = path.join(dir, 'builds'); fs.mkdirSync(builds);
  const base = { app: path.join(dir, 'App.app'), arrel: dir, carpetaBuilds: builds, llegix: llegixJson };
  assert.equal(fixaZipFoundation(dir), false);
  assert.deepEqual(comprovaPrivacitatIpa({ ...base, produccio: true }), { linies: ['✓ privacitat: les parelles dels 0 SDK amb dades estan cobertes (A02)'], atura: null }, 'sense ZIPFoundation fixat no es mira');
  escriu(PACKAGE_RESOLVED.join('/'), resolt('https://github.com/weichsel/ZIPFoundation.git'));
  assert.equal(fixaZipFoundation(dir), true);
  const intern = comprovaPrivacitatIpa(base);
  assert.equal(intern.atura, null);
  assert.match(intern.linies.at(-1), /! Package\.resolved fixa ZIPFoundation, .*NSPrivacyAccessedAPICategoryFileTimestamp \(ITMS-91053; IOS-06\) \(a producció no es puja\)/);
  assert.match(comprovaPrivacitatIpa({ ...base, produccio: true }).atura, /^Package\.resolved fixa ZIPFoundation/);
  escriu('App.app/ZIPFoundation_ZIPFoundation.bundle/PrivacyInfo.xcprivacy', JSON.stringify({ NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: API_DATA_DE_FITXER, NSPrivacyAccessedAPITypeReasons: ['C617.1'] }] }));
  assert.equal(comprovaPrivacitatIpa({ ...base, produccio: true }).atura, null);
  const manifests = manifestsDeLApp(base.app, { llegix: llegixJson });
  assert.deepEqual(manifests.find((m) => m.sdk === 'ZIPFoundation').apis, [API_DATA_DE_FITXER]);
  assert.equal(problemaDataDeFitxer([{ sdk: null, apis: [API_DATA_DE_FITXER] }], { zipFoundation: true }), null, 'el de l\'App també el cobrix');
  assert.equal(problemaDataDeFitxer([], { zipFoundation: false }), null);
  assert.deepEqual(apisDelManifest({ NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'B' }, { NSPrivacyAccessedAPIType: 'A' }, { NSPrivacyAccessedAPIType: 'A' }, {}] }), ['A', 'B']);
}));
