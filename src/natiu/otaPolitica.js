/* Onada 261201_1533 (mòbils al 100 %, build 33 OTA) · La política de l'OTA autoallotjada d'esta generació
   de binari natiu: d'on es baixa, amb quines claus es verifica i quina seqüència porta el codi que s'executa.
   Pur: cap DOM, cap pont natiu, cap xarxa, cap rellotge (src/natiu/frontera.test.js).

   Les claus són material PÚBLIC que fixa la cerimònia del Mestre (tooling/ota/cerimonia-claus.mjs), fora
   de línia i fora del repositori per a la part privada:
     · EMPREMTA_SPKI_RSA: sha256 (hex) del DER SubjectPublicKeyInfo de plugins.LiveUpdate.publicKey
       (capacitor.config.json). El natiu de Capawesome 8.10.0 verifica amb eixa clau la signatura
       RSA-PKCS#1 v1.5/SHA-256 del zip; el JS no veu mai els bytes del zip.
     · CONFIANCA_MANIFEST: l'anell de claus P-256/Ed25519 que signa el manifest v2
       (tooling/ota/ota-capawesome.mjs). Revocar o rotar una clau del manifest és independent de la RSA.
   Mentre qualsevol de les dues siga null, l'OTA és INERT: cap consulta, cap baixada i cap programació
   (fail-closed). El binari continua amb el paquet de sèrie, com la build 32.

   SEQ_DEL_CODI · El sòl antidegradació entre generacions de binari (Gauntlet OTA-A11): un paquet OTA
   porta build_seq = VERSIO_CLIENT_NATIU × 1000 + ORDINAL_OTA, i el de sèrie, ORDINAL_OTA = 0. Així una
   build de botiga nova (×1000 més alta) deixa enrere qualsevol OTA de la generació anterior, i el client
   no accepta mai una seqüència igual o inferior a la del codi que ja s'executa. Cada OTA publicada puja
   ORDINAL_OTA en el mateix commit que tria el codi del paquet. */
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';

export const ESQUEMA_MANIFEST_OTA = 'sdp.ota-manifest.v2';
export const PERFIL_NATIU_OTA = 'capawesome.8.10.0.scheduled.v1';
export const APP_ID_OTA = 'org.socdepoble.app';
export const ORIGEN_OTA = 'https://socdepoble.org';
/** La generació de la clau RSA nativa: una clau nova vol dir binari nou i camins nous (contract.capawesome.v2.json). */
export const GENERACIO_RSA_OTA = 'g1';
/** El canal que consulta este binari. 'alpha' només amb una decisió del Mestre per a la pista de proves. */
export const CANAL_OTA = 'prod';
export const CANALS_OTA = Object.freeze(['alpha', 'prod']);
export const FITXER_IDENTITAT_OTA = 'sdp-ota-identity.json';

const ruta = (canal, fitxer) => `${ORIGEN_OTA}/ota/v2/${GENERACIO_RSA_OTA}/${canal}/${fitxer}`;
/** Quatre URL distintes, una per algorisme i canal: la forma exacta que exigix selectManifestProfile. */
export const ENDPOINTS_OTA = Object.freeze({
  ed25519: Object.freeze({ alpha: ruta('alpha', 'manifest.ed25519.json'), prod: ruta('prod', 'manifest.ed25519.json') }),
  'ecdsa-p256-sha256': Object.freeze({ alpha: ruta('alpha', 'manifest.p256.json'), prod: ruta('prod', 'manifest.p256.json') })
});
/** On viu el zip d'una seqüència: immutable, un camí per seqüència. */
export const rutaPaquetOta = (canal, seq) => ruta(canal, `${seq}/bundle.zip`);
export const ORIGENS_PAQUET_OTA = Object.freeze([ORIGEN_OTA]);

/** RSA-2048: 256 octets de signatura (el natiu d'iOS crea la clau amb kSecAttrKeySizeInBits 2048). */
export const BYTES_SIGNATURA_RSA_OTA = 256;
/** Sostre del zip (Gauntlet OTA-A07): 32 MiB, el del contracte de la disposició (native-zip-layout.contract.v1).
    La build 32 en feia ≈105,8 MB; amb els mitjans editorials sota demanda (CARPETES_NATIVES_SOTA_DEMANDA de
    vite.natiu.config.js, C1-PUB-02) el paquet és el codi i la closca. Un zip més gran no es baixa mai. */
export const MIDA_MAXIMA_PAQUET_OTA = 33_554_432;

/** hex64 o null. El posa la cerimònia (tooling/ota/cerimonia-claus.mjs genera-rsa).
    v1.2.30 · tall build 33 · Cerimònia fora de línia del Mestre (01-12-2026, Guió e_1ed2f5f1): generació g1,
    RSA-2048 en SPKI; només la part pública és ací i a capacitor.config.json (plugins.LiveUpdate.publicKey). */
export const EMPREMTA_SPKI_RSA = 'a7c7f77c8eeec033862c6408a433cde7262ee326115b5d2fc445be75531d59e5';
/** { keys: [...], revokedKeyIds: [] } o null. El posa la cerimònia (genera-manifest).
    v1.2.30 · tall build 33 · Les dues claus públiques del manifest de la mateixa cerimònia (Ed25519 i P-256). */
export const CONFIANCA_MANIFEST = Object.freeze({
  keys: Object.freeze([
    Object.freeze({ key_id: 'sdp-ed25519-c881ecbd6fd97526', alg: 'ed25519', public_key: 'TmtUjhe6adWi_UVFpFe94HhooVZ3tkH5722J1iJTHIA', status: 'active', channels: Object.freeze(['alpha', 'prod']), notBeforeMs: 1796159588000, notAfterMs: 1953839588000 }),
    Object.freeze({ key_id: 'sdp-p256-b978887f39f0f2bb', alg: 'ecdsa-p256-sha256', public_key: 'BDpAcOv--L_Zw4_dYb_b_2-k_rsIXBwZ_WLOgne71wJI1EXuWvr91_luFrBIYaaLWvN-o3GoAR6h4SjkqUPKOUc', status: 'active', channels: Object.freeze(['alpha', 'prod']), notBeforeMs: 1796159626000, notAfterMs: 1953839626000 })
  ]),
  revokedKeyIds: Object.freeze([])
});

/** 0 = el paquet de sèrie d'este binari. */
export const ORDINAL_OTA = 0;
export const SEQ_DEL_CODI = VERSIO_CLIENT_NATIU * 1000 + ORDINAL_OTA;

export const CLAUS_MAGATZEM_OTA = Object.freeze({ estat: 'sdp.ota.estat.v2', marcaAigua: 'sdp.ota.marca.v1' });

const HEX64 = /^[a-f0-9]{64}$/;
/** true només si la cerimònia ha fixat l'empremta RSA i un anell amb almenys una clau. Mai llança. */
export function politicaOtaCompleta({ empremta = EMPREMTA_SPKI_RSA, confianca = CONFIANCA_MANIFEST } = {}) {
  try {
    return typeof empremta === 'string' && HEX64.test(empremta)
      && Boolean(confianca) && Array.isArray(confianca.keys) && confianca.keys.length > 0
      && Array.isArray(confianca.revokedKeyIds);
  } catch {
    return false;
  }
}
