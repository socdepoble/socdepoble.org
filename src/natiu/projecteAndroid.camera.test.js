// @vitest-environment node
/* K1-CL12-A1-A3 (v1.2.27) · La càmera del xat a Android, tal com és als fitxers
   (sense gradle ni aapt), com projecteAndroid.test.js:
     · AndroidManifest.xml: amb targetSdk 30 o més, Android amaga les altres apps
       si el manifest no les demana. BridgeWebChromeClient (Capacitor) pregunta
       resolveActivity per a android.media.action.IMAGE_CAPTURE abans d'obrir la
       càmera, i si no la veu obri el selector de fitxers. Cal un <queries> amb
       eixe intent, fill directe de <manifest> (fora d'<application>), i cap
       QUERY_ALL_PACKAGES;
     · res/xml/file_paths.xml: el FileProvider «${applicationId}.fileprovider» només
       ha de servir on Capacitor escriu la foto (getExternalFilesDir(Pictures), i la
       cache si no hi ha emmagatzematge extern), mai l'arrel de l'emmagatzematge
       extern (external-path amb path=".").
   Android i el connector Capacitor són prerequisits del repositori: si en falta cap,
   esta porta falla en lloc de certificar-la amb proves saltades. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAIN = path.join(ARREL, 'android', 'app', 'src', 'main');
const HI_HA_PROJECTE = fs.existsSync(path.join(MAIN, 'AndroidManifest.xml'));
const CROMAT = path.join(ARREL, 'node_modules', '@capacitor', 'android', 'capacitor', 'src', 'main', 'java', 'com', 'getcapacitor', 'BridgeWebChromeClient.java');
const HI_HA_CAPACITOR = fs.existsSync(CROMAT);
const llig = (...trossos) => fs.readFileSync(path.join(...trossos), 'utf8');
const senseComentarisXml = (xml) => xml.replace(/<!--[\s\S]*?-->/g, '');
const atributs = (etiqueta) => Object.fromEntries([...etiqueta.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)].map(([, nom, valor]) => [nom, valor]));
/** Les etiquetes `<nom …/>` o `<nom …>` d'un XML, com a llista d'atributs. */
const etiquetes = (xml, nom) => [...xml.matchAll(new RegExp(`<${nom}\\b[^>]*>`, 'g'))].map(([tros]) => atributs(tros));

describe('la càmera del xat a Android (manifest i FileProvider)', () => {
  test('AndroidManifest.xml: <queries> amb IMAGE_CAPTURE, fill directe de <manifest>, sense QUERY_ALL_PACKAGES', () => {
    const manifest = senseComentarisXml(llig(MAIN, 'AndroidManifest.xml'));
    const aplicacio = /<application\b[\s\S]*?<\/application>/.exec(manifest)?.[0] ?? '';
    expect(aplicacio).not.toBe('');
    // Dins d'<application> un <queries> no compta: Android només el llig com a fill de <manifest>.
    expect(aplicacio).not.toMatch(/<queries\b/);
    const foraAplicacio = manifest.replace(aplicacio, '');
    const consultes = [...foraAplicacio.matchAll(/<queries\b[^>]*>([\s\S]*?)<\/queries>/g)].map(([, cos]) => cos);
    expect(consultes.length).toBeGreaterThan(0);
    const intents = consultes.flatMap((cos) => [...cos.matchAll(/<intent\b[^>]*>([\s\S]*?)<\/intent>/g)].map(([, dins]) => dins));
    const accions = intents.flatMap((dins) => etiquetes(dins, 'action').map((a) => a['android:name']));
    expect(accions).toContain('android.media.action.IMAGE_CAPTURE');
    // Visibilitat fitada: res de demanar totes les apps de l'aparell.
    expect(manifest).not.toMatch(/QUERY_ALL_PACKAGES/);
  });

  test('AndroidManifest.xml: el FileProvider «${applicationId}.fileprovider» llig @xml/file_paths i no s’exporta', () => {
    const manifest = senseComentarisXml(llig(MAIN, 'AndroidManifest.xml'));
    const proveidor = /<provider\b[^>]*>[\s\S]*?<\/provider>/.exec(manifest)?.[0] ?? '';
    const obertura = atributs(/<provider\b[^>]*>/.exec(proveidor)?.[0] ?? '');
    expect(obertura['android:name']).toBe('androidx.core.content.FileProvider');
    expect(obertura['android:authorities']).toBe('${applicationId}.fileprovider');
    expect(obertura['android:exported']).toBe('false');
    const metadades = etiquetes(proveidor, 'meta-data');
    expect(metadades).toContainEqual(expect.objectContaining({ 'android:name': 'android.support.FILE_PROVIDER_PATHS', 'android:resource': '@xml/file_paths' }));
  });

  test('res/xml/file_paths.xml: només Pictures/ dels fitxers externs de l’App i la cache, mai l’arrel externa', () => {
    const rutes = senseComentarisXml(llig(MAIN, 'res', 'xml', 'file_paths.xml'));
    // Cap ruta que obriga l'arrel de l'emmagatzematge extern ni la del sistema.
    const arrels = etiquetes(rutes, 'external-path').filter((r) => ['.', '/', './', ''].includes((r.path ?? '').trim()));
    expect(arrels).toEqual([]);
    expect(rutes).not.toMatch(/<root-path\b/);
    expect(etiquetes(rutes, 'external-files-path')).toContainEqual({ name: 'my_images', path: 'Pictures/' });
    expect(etiquetes(rutes, 'cache-path')).toContainEqual({ name: 'my_cache_images', path: '.' });
  });

  /* Si Capacitor canvia on desa la foto, file_paths.xml s'ha de tornar a mirar. */
  test('BridgeWebChromeClient.java: la foto va a getExternalFilesDir(Pictures) per «.fileprovider»', () => {
    const codi = fs.readFileSync(CROMAT, 'utf8');
    expect(codi).toContain('new Intent(MediaStore.ACTION_IMAGE_CAPTURE)');
    expect(codi).toContain('takePictureIntent.resolveActivity(bridge.getActivity().getPackageManager()) == null');
    expect(codi).toContain('bridge.getContext().getPackageName() + ".fileprovider"');
    expect(codi).toContain('activity.getExternalFilesDir(Environment.DIRECTORY_PICTURES)');
  });
});

test('els prerequisits de la càmera d’Android i Capacitor estan presents', () => {
  expect(HI_HA_PROJECTE).toBe(true);
  expect(HI_HA_CAPACITOR).toBe(true);
});
