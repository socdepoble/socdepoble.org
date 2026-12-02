/** Test-only forensic whitelist for the /legal 2.7 proposal. Never import into product code.
 *
 * Onada 261201_1533 · Carril 1 · La 2.7 és la 2.6 de 2611080440 (7db70d01…, que no s'aplica mai)
 * més EXACTAMENT estos parells [abans_26, despres_27], en l'ordre del document: el rètol, la
 * conciliació de NLnet (apartat 1), les cinc línies 5L (push natiu als apartats 8, 10, 11, 12 i 20;
 * actualitzacions del codi de l'aplicació als apartats 2, 9, 11, 17 i 20) i l'allotjament de
 * socdepoble.org (apartat 11). Aplicar-los a la 2.6 dona la 2.7, i desfer-los, la 2.6; encadenat
 * amb legal26A25, la 2.5 que /legal servix.
 *
 * La data de vigència la fixa el Mestre en publicar-la: fins aleshores el rètol porta el marcador
 * MARCADOR_DATA i la migració avorta (SDP-RGPD-027). fixaDataPolitica27 posa la data definitiva al
 * text i a la fila i recalcula l'empremta; també ho fa la línia d'ordres, que a més rebutja un dia
 * anterior al d'avui a Madrid (mai una data retroactiva), i mai la fixa dues vegades:
 *   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD            (només mostra l'empremta)
 *   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu   (reescriu la migració)
 * T19 (v1.2.30, ordre del Mestre del 2-12-2026): la migració 20261202090000 (la 152, append-only darrere
 * d'S5 i d'S6) ja porta la data 2026-12-02; plantillaPolitica27 en reconstruïx la plantilla.
 * Gauntlet T22 L27-01 · Per a tornar a datar-la, dos passos (i després, pins nous):
 *   node tests/helpers/legalR27Forense.js --plantilla                  (torna la migració a la plantilla, validada en sec)
 *   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu   (la fixa amb la data nova)
 * Totes dues reescriuen també la capçalera que diu la data (DATA DEL MESTRE i l'ordre --data).
 */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { legal26A25 } from './legalR54Forense.js';

export const MARCADOR_DATA = '{{DATA_DEL_MESTRE}}';
export const MIGRACIO_27 = '20261202090000_politica_privacitat_2_7.sql';
export const DELIM_27 = '$politica_2_7$';
/** El primer dia possible: la 2.7 es va escriure l'1-12-2026. Abans seria retroactiva per construcció. */
export const PRIMER_DIA_27 = '2026-12-01';
/** Les actualitzacions del codi (L5) són CONDICIONALS: cada frase que en parla ho diu dins del text. */
export const CONDICIO_OTA = /quan l'aplicació (?:per al mòbil )?(?:les porte|porte actualitzacions del seu codi)/i;

const ROTUL_26 = "    <p><em><strong>Versió 2.6</strong> · <strong>En vigor</strong> des del <strong>8 de novembre de 2026</strong>. <strong>Substitueix</strong> <strong>qualsevol versió anterior</strong> <strong>d'aquest text</strong>.</em></p>";
const ROTUL_27 = `    <p><em><strong>Versió 2.7</strong> · <strong>En vigor</strong> des del <strong>${MARCADOR_DATA}</strong>. <strong>Substitueix</strong> <strong>qualsevol versió anterior</strong> <strong>d'aquest text</strong>.</em></p>`;

export const CANVIS_ROTUL_R27 = Object.freeze([[ROTUL_26, ROTUL_27]]);

/* Apartat 1 · La subvenció de NLnet no existix: la candidatura 2026-08-1a6 no va passar la primera
   selecció (PAGE_COPY.fediversity.lead; deute de la Llibre Mestre, línia 4754). */
export const CANVIS_NLNET_R27 = Object.freeze([
  [
    ", s'informa que <strong>el titular i promotor responsable d'aquest portal i del seu tractament de dades és una persona física</strong>, que també n'és el responsable davant la subvenció europea de NLnet (50.000 €):</p>",
    ", s'informa que <strong>el titular i promotor responsable d'aquest portal i del seu tractament de dades és una persona física</strong>. La candidatura 2026-08-1a6 de Sóc de Poble a la convocatòria europea NGI Fediversity, de NLnet, no va passar la primera selecció, i no s'ha concedit cap subvenció. Les dades del titular són aquestes:</p>"
  ]
]);

/* L1-L4 · Push natiu opt-in: apartats 8 (L1 i L2), 10 (L4), 11 (L3), 12 (transferència) i 20 (la clau). */
export const CANVIS_PUSH_NATIU_R27 = Object.freeze([
  [
    " A l'aplicació per al mòbil, els avisos també necessiten que els encengues tu, el permís del sistema i un servidor preparat per a enviar-los. Guardem el testimoni del dispositiu en lloc de l'adreça del navegador. Al dispositiu només conservem una marca de la teua tria vinculada al teu compte, sense cap testimoni ni missatge; s'esborra quan els apagues o tanques la sessió.",
    " <strong>A l'aplicació per al mòbil (Android i iPhone)</strong>, els avisos vénen apagats i només s'encenen si tu ho demanes, amb el botó «🔔 Activar notificacions del xat» o amb l'interruptor «Avisos en este dispositiu», i després dones el permís del telèfon; fins aleshores l'aplicació no demana cap testimoni a Apple ni a Google. Quan els encens, guardem als nostres servidors, lligat al teu compte i a la sessió d'eixe aparell, el testimoni que Apple (APNs) o Google (FCM) donen al teu telèfon, amb el tipus d'aparell, la llengua de l'avís i quan es va desar i renovar; al telèfon només hi queda una marca de la teua tria amb l'identificador del teu compte (<code>sdp.push.optin.v1</code>), mai el testimoni ni cap missatge."
  ],
  [
    " També els pots apagar retirant el permís als ajustos del navegador: llavors l'aparell ja no rep res.</li>",
    " També els pots apagar retirant el permís als ajustos del navegador: llavors l'aparell ja no rep res. <strong>A l'aplicació per al mòbil</strong>, esborrem el testimoni quan apagues els avisos, quan tanques la sessió en eixe aparell o en tots, quan Apple o Google ens diuen que ja no existix, si passen 60 dies sense que l'aplicació el renove i, com tot, quan s'esborra el teu compte; com a molt en guardem deu per persona, i si només retires el permís als ajustos del telèfon, l'aparell deixa de rebre res.</li>"
  ],
  [
    " A l'aplicació per al mòbil passen per <strong>APNs d'Apple</strong> o per <strong>FCM de Google</strong>, segons el telèfon, amb el testimoni del dispositiu i el text «Tens missatges nous» en la seua llengua.</p>",
    " <strong>A l'aplicació per al mòbil</strong> passen per <strong>APNs d'Apple</strong> o per <strong>FCM de Google</strong>, segons el telèfon, i l'avís també és cec: Apple o Google només reben el testimoni i el text «Tens missatges nous» en la teua llengua, que guarden com a molt un dia si el telèfon no està connectat, mai qui t'escriu ni què et diu; pots retirar el consentiment quan vulgues amb el mateix interruptor, i el xat funciona igual sense avisos.</p>"
  ],
  [
    "    <p>Els <strong>serveis de push</strong> dels <strong>avisos del xat</strong> (apartat 11) són de <strong>Google, Apple, Mozilla i Microsoft</strong> i poden tractar l'adreça del teu aparell <strong>fora de l'Espai Econòmic Europeu</strong>.",
    "    <p>Els <strong>serveis de push</strong> dels <strong>avisos del xat</strong> (apartat 11) són de <strong>Google, Apple, Mozilla i Microsoft</strong> i poden tractar l'adreça del teu aparell o, a l'aplicació per al mòbil, el testimoni que APNs o FCM donen al teu telèfon, <strong>fora de l'Espai Econòmic Europeu</strong>."
  ],
  [
    "      <li><code>sdp_embed_arxius-locals-oblit-pendent</code> — un sí o un no: l'oblit de les carpetes locals recordades (davall) encara no s'ha pogut confirmar, i es torna a provar abans d'obrir-ne cap.</li>\n    </ul>",
    "      <li><code>sdp_embed_arxius-locals-oblit-pendent</code> — un sí o un no: l'oblit de les carpetes locals recordades (davall) encara no s'ha pogut confirmar, i es torna a provar abans d'obrir-ne cap.</li>\n      <li><code>sdp.push.optin.v1</code> — només a l'aplicació per al mòbil i només si hi encens els avisos push del xat (apartat 8): l'identificador del teu compte, perquè l'aplicació recupere la teua tria en reobrir-la. Mai hi guarda el testimoni ni cap missatge, i s'esborra quan els apagues o tanques la sessió.</li>\n    </ul>"
  ]
]);

/* L5 (CONDICIONAL) · Actualitzacions del codi de l'aplicació: apartats 2, 9 (base jurídica), 11
   (l'allotjament de socdepoble.org), 17 (seguretat) i 20 (emmagatzematge natiu). Cada frase porta
   CONDICIO_OTA mentre la cerimònia de claus i src/natiu/actualitzacioOta.js no siguen a la build. */
export const CANVIS_OTA_R27 = Object.freeze([
  [
    "      <li>El teu navegador guarda algunes coses tècniques xicotetes, que t'enumerem una per una a l'apartat 20. Cap d'elles és la teua informació del poble: això és al servidor.</li>\n    </ul>",
    "      <li>El teu navegador guarda algunes coses tècniques xicotetes, que t'enumerem una per una a l'apartat 20. Cap d'elles és la teua informació del poble: això és al servidor.</li>\n      <li><strong>Actualitzacions del codi de l'aplicació per al mòbil</strong> (quan l'aplicació les porte): a banda de les botigues, l'aplicació pot baixar actualitzacions només del seu codi web (pantalles, textos i correccions; mai codi natiu ni permisos nous), signades per Sóc de Poble i servides des del nostre domini socdepoble.org, sense cap servei d'actualitzacions de tercers; el telèfon en comprova la signatura abans d'instal·lar-les, i si una actualització no arrenca bé, torna sola a la versió que va vindre amb l'aplicació de la botiga. En cada baixada, el component d'actualitzacions envia un identificador aleatori d'eixa instal·lació de l'aplicació (a l'iPhone, l'identificador de proveïdor que Apple dona a l'aplicació), que no està lligat al teu compte; el servidor que allotja socdepoble.org veu també la teua adreça IP, com en qualsevol connexió.</li>\n    </ul>"
  ],
  [
    "<li><strong>Donar-te el servei</strong> (crear el compte, autenticar-te, publicar, xatejar, seguir persones i entitats, guardar notes): base jurídica",
    "<li><strong>Donar-te el servei</strong> (crear el compte, autenticar-te, publicar, xatejar, seguir persones i entitats, guardar notes i, quan l'aplicació per al mòbil les porte, baixar-ne les actualitzacions del codi de l'apartat 2): base jurídica"
  ],
  [
    "<li><strong>Mantindre això segur</strong> (prevenir suplantacions, abusos i atacs; atendre les denúncies i fer complir les normes de convivència; conservar registres tècnics): base jurídica",
    "<li><strong>Mantindre això segur</strong> (prevenir suplantacions, abusos i atacs; atendre les denúncies i fer complir les normes de convivència; conservar registres tècnics; comprovar, quan l'aplicació per al mòbil les porte, la signatura de les actualitzacions del seu codi abans d'instal·lar-les): base jurídica"
  ],
  [
    "      <li><strong>Google Workspace</strong> — gestió del correu i enviament de les notificacions d'accés (socdepoble.org).</li>\n    </ul>",
    "      <li><strong>Google Workspace</strong> — gestió del correu i enviament de les notificacions d'accés (socdepoble.org).</li>\n      <li><strong>Firebase Hosting</strong>, de <strong>Google</strong> — servix la web socdepoble.org i, quan l'aplicació per al mòbil les porte, les actualitzacions del seu codi (apartat 2). Com qualsevol servidor web, veu la teua adreça IP i, en cada baixada d'una actualització, l'identificador aleatori de la instal·lació de l'aplicació.</li>\n    </ul>"
  ],
  [
    "<strong>principi de mínim privilegi</strong> en els accessos.</p>",
    "<strong>principi de mínim privilegi</strong> en els accessos. <strong>Quan l'aplicació per al mòbil porte actualitzacions del seu codi</strong> (apartat 2), només n'instal·larà les signades per Sóc de Poble: el telèfon en comprova la signatura abans d'instal·lar-les i, si una actualització no arrenca bé, torna sola a la versió que va vindre amb l'aplicació de la botiga.</p>"
  ],
  [
    "mai el testimoni del dispositiu ni el contingut de les converses.</p>\n",
    "mai el testimoni del dispositiu ni el contingut de les converses.</p>\n    <p><strong>Quan l'aplicació per al mòbil porte actualitzacions del seu codi</strong> (apartat 2), el component d'actualitzacions guarda dins de l'aplicació els paquets baixats, quin és el que s'executa i l'identificador aleatori de la instal·lació que envia en cada baixada; i l'aplicació hi guarda, a l'emmagatzematge local, <code>sdp.ota.estat.v2</code> i <code>sdp.ota.marca.v1</code>: l'estat tècnic de les actualitzacions i la marca que impedix tornar a un codi més antic. Cap d'elles porta dades del teu compte.</p>\n"
  ]
]);

/** Tots els parells, en l'ordre del document (el rètol, l'apartat 1, el 2, el 8, el 9, el 10, l'11, el 12, el 17 i el 20). */
export const CANVIS_R27 = Object.freeze([
  CANVIS_ROTUL_R27[0],
  CANVIS_NLNET_R27[0],
  CANVIS_OTA_R27[0],
  CANVIS_PUSH_NATIU_R27[0],
  CANVIS_OTA_R27[1],
  CANVIS_OTA_R27[2],
  CANVIS_PUSH_NATIU_R27[1],
  CANVIS_OTA_R27[3],
  CANVIS_PUSH_NATIU_R27[2],
  CANVIS_PUSH_NATIU_R27[3],
  CANVIS_OTA_R27[4],
  CANVIS_PUSH_NATIU_R27[4],
  CANVIS_OTA_R27[5]
]);

const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** «AAAA-MM-DD» → { any, mes, dia } d'una data real, o error. */
function partsDeData(iso) {
  const m = ISO.exec(String(iso));
  if (!m) throw new TypeError(`Data invàlida (cal AAAA-MM-DD): ${iso}`);
  const [any, mes, dia] = m.slice(1).map(Number);
  const prova = new Date(Date.UTC(any, mes - 1, dia));
  if (prova.getUTCFullYear() !== any || prova.getUTCMonth() !== mes - 1 || prova.getUTCDate() !== dia) throw new TypeError(`Data inexistent: ${iso}`);
  return { any, mes, dia };
}

/** El rètol amb la data: «des del 3 de desembre de 2026», «des de l'1 d'abril de 2027». */
export function rotulAmbData(iso) {
  const { any, mes, dia } = partsDeData(iso);
  const nom = MESOS[mes - 1];
  const article = dia === 1 || dia === 11 ? "de l'" : 'del ';
  const preposicio = /^[aeiou]/.test(nom) ? "d'" : 'de ';
  return ROTUL_27.replace(`des del <strong>${MARCADOR_DATA}</strong>`, `des ${article}<strong>${dia} ${preposicio}${nom} de ${any}</strong>`);
}

/** La mitjanit d'eixe dia a Europe/Madrid, en el format de les migracions: «AAAA-MM-DD 00:00:00+01». */
export function vigenciaSql(iso) {
  const { any, mes, dia } = partsDeData(iso);
  const nom = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(Date.UTC(any, mes - 1, dia, 0, 0, 0))).find((p) => p.type === 'timeZoneName')?.value;
  const desfase = /^GMT\+([12])$/.exec(nom ?? '');
  if (!desfase) throw new Error(`Desfasament de Europe/Madrid inesperat: ${nom}`);
  return `${iso} 00:00:00+0${desfase[1]}`;
}

const sha = (text) => createHash('sha256').update(text).digest('hex');

/** El dia d'avui a Europe/Madrid («AAAA-MM-DD»). */
export const avuiAMadrid = (ara = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ara);

/** En fixar-la, la vigència no pot ser anterior a avui: seria retroactiva respecte de la publicació. */
export function comprovaNoRetroactiva(iso, avui = avuiAMadrid()) {
  partsDeData(iso);
  partsDeData(avui);
  if (iso < avui) throw new RangeError(`La 2.7 no pot entrar en vigor abans d'avui (${avui}): ${iso} seria retroactiva`);
  return iso;
}
const unaVegada = (text, tros, nom) => {
  if (text.split(tros).length !== 2) throw new Error(`${nom}: el fragment no hi és exactament una vegada`);
};

/** 2.6 → 2.7 (amb el marcador): cada «abans» hi ha de ser exactament una vegada. */
export function legal26A27(html26) {
  let text = html26;
  for (const [abans, despres] of CANVIS_R27) {
    unaVegada(text, abans, 'R27 (2.6 → 2.7)');
    text = text.replace(abans, despres);
  }
  return text;
}

/** La data («AAAA-MM-DD») del rètol 2.7, o null si encara porta el marcador. Llança si el rètol no és el canònic. */
export function dataDelRotul27(html27) {
  if (html27.split(ROTUL_27).length === 2) return null;
  const rotul = / {4}<p><em><strong>Versió 2\.7<\/strong> · <strong>En vigor<\/strong> des (?:del |de l')<strong>(\d{1,2}) (?:de |d')([a-zç]+) de (\d{4})<\/strong>\. <strong>Substitueix<\/strong> <strong>qualsevol versió anterior<\/strong> <strong>d'aquest text<\/strong>\.<\/em><\/p>/.exec(html27);
  if (!rotul) throw new Error('R27: rètol 2.7 absent o fora de format');
  const mes = MESOS.indexOf(rotul[2]) + 1;
  if (mes < 1) throw new Error(`R27: mes desconegut «${rotul[2]}»`);
  const iso = `${rotul[3]}-${String(mes).padStart(2, '0')}-${rotul[1].padStart(2, '0')}`;
  if (rotulAmbData(iso) !== rotul[0] || html27.split(rotul[0]).length !== 2) throw new Error('R27: el rètol no és el canònic per a eixa data');
  return iso;
}

/** Torna a posar el marcador en un rètol 2.7 amb una data real (o deixa el text com era si ja el porta). */
export function ambMarcador(html27) {
  const iso = dataDelRotul27(html27);
  return iso === null ? html27 : html27.replace(rotulAmbData(iso), ROTUL_27);
}

/** 2.7 (amb el marcador o amb la data definitiva) → 2.6 segellada (7db70d01…). */
export function legal27A26(html27) {
  let text = ambMarcador(html27);
  for (const [abans, despres] of [...CANVIS_R27].reverse()) {
    unaVegada(text, despres, 'R27 forensic inverse (2.7 → 2.6)');
    text = text.replace(despres, abans);
  }
  return text;
}

/** 2.7 → 2.5 servida: la cadena forense R27 i després la R54 (legal26A25). */
export const legal27A25 = (html27) => legal26A25(legal27A26(html27));

/* Gauntlet T22 L27-01 · El paràgraf de la capçalera de la migració que diu la data: la línia DATA DEL MESTRE,
   l'ordre --data … --escriu i l'empremta. fixaDataPolitica27 i plantillaPolitica27 el reescriuen de forma
   simètrica, perquè la capçalera diga sempre la data de la fila (o «sense fixar» a la plantilla). Línies
   senceres (del salt de línia anterior al final de l'última); cap marcador ni empremta sencera a dins. */
function capcaleraData27(iso, empremtaPlantilla) {
  const curta = `${empremtaPlantilla.slice(0, 8)}…`;
  const linies = iso === null
    ? [
        '-- DATA DEL MESTRE: sense fixar (plantilla). Es fixa, mai amb un dia ja passat, amb',
        '--   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu',
        '-- Fins aleshores porta el marcador DATA_DEL_MESTRE (entre dobles claus) al rètol i a la',
        "-- vigència, i amb ell la primera guarda avorta (SDP-RGPD-027) abans d'inserir res. L'empremta",
        `-- d'ací és la de la plantilla, ${curta}; en fixar la data, l'eina posa la definitiva.`
      ]
    : [
        `-- DATA DEL MESTRE: ${iso} (vigència ${vigenciaSql(iso)}), fixada sobre la plantilla amb`,
        `--   node tests/helpers/legalR27Forense.js --data ${iso} --escriu`,
        '-- La plantilla portava el marcador DATA_DEL_MESTRE (entre dobles claus) al rètol i a la',
        "-- vigència, i amb ell la primera guarda avortava (SDP-RGPD-027) abans d'inserir res. L'empremta",
        `-- d'ací ja és la definitiva, la del text amb la data; la de la plantilla era ${curta}.`
      ];
  return `\n${linies.join('\n')}\n`;
}

/**
 * Fixa la data del Mestre a la migració de la 2.7: el rètol del text, la vigència de la fila i de
 * les dues guardes, l'empremta (fila, guarda d'identitat i consulta «Després») i el paràgraf de la
 * capçalera que diu la data. Mai una data anterior a PRIMER_DIA_27. Torna l'SQL nou, el text,
 * l'empremta i la longitud.
 */
export function fixaDataPolitica27(sql, iso) {
  partsDeData(iso);
  if (iso < PRIMER_DIA_27) throw new RangeError(`La 2.7 no pot entrar en vigor abans del ${PRIMER_DIA_27} (seria retroactiva): ${iso}`);
  const parts = sql.split(DELIM_27);
  if (parts.length !== 3) throw new Error('R27: el delimitador del text no hi és exactament dues vegades');
  const [cap, html, cua] = parts;
  unaVegada(html, ROTUL_27, 'R27: rètol amb el marcador');
  const empremtaVella = sha(html);
  /* Gauntlet T22 L27-01 · La capçalera de la plantilla passa a dir la data nova (mai la d'una fixació anterior). */
  const capcaleraPlantilla = capcaleraData27(null, empremtaVella);
  unaVegada(cap, capcaleraPlantilla, 'R27: capçalera de la plantilla');
  const htmlNou = html.replace(ROTUL_27, rotulAmbData(iso));
  const empremtaNova = sha(htmlNou);
  const literal = `'${MARCADOR_DATA}'`, vigencia = `'${vigenciaSql(iso)}'`;
  if (cap.split(literal).length !== 3 || cua.split(literal).length !== 2) throw new Error('R27: el marcador de data no és a la guarda, a la fila i a la guarda d\'identitat');
  if ((cap + cua).split(empremtaVella).length !== 4) throw new Error('R27: l\'empremta de la plantilla no és a la fila, a la guarda i a la consulta «Després»');
  const capNou = cap.split(capcaleraPlantilla).join(capcaleraData27(iso, empremtaVella));
  const nou = [capNou, htmlNou, cua].join(DELIM_27).split(literal).join(vigencia).split(empremtaVella).join(empremtaNova);
  if (nou.includes(MARCADOR_DATA)) throw new Error('R27: hi queda el marcador de data');
  return { sql: nou, html: htmlNou, sha256: empremtaNova, length: htmlNou.length, vigentDesDe: vigenciaSql(iso) };
}

/**
 * La inversa exacta de fixaDataPolitica27: d'una migració amb la data fixada torna la plantilla (el
 * marcador al rètol, a la fila i a les dues guardes, l'empremta de la plantilla als tres llocs i la
 * capçalera «sense fixar»); una plantilla es torna tal qual. Llança si la data no és a tots els llocs
 * (capçalera inclosa) o l'empremta no és la del text, de manera que
 * fixaDataPolitica27(plantillaPolitica27(sql), data).sql === sql només val per a la decidida.
 */
export function plantillaPolitica27(sql) {
  const parts = String(sql).split(DELIM_27);
  if (parts.length !== 3) throw new Error('R27: el delimitador del text no hi és exactament dues vegades');
  const [cap, html, cua] = parts;
  const iso = dataDelRotul27(html);
  if (iso === null) return sql;
  const htmlPlantilla = ambMarcador(html);
  const empremtaFixada = sha(html), empremtaPlantilla = sha(htmlPlantilla);
  const vigencia = `'${vigenciaSql(iso)}'`, literal = `'${MARCADOR_DATA}'`;
  if (html.includes(vigencia) || html.includes(empremtaFixada)) throw new Error('R27: la data o l\'empremta apareixen dins del text');
  if (cap.split(vigencia).length !== 3 || cua.split(vigencia).length !== 2) throw new Error('R27: la data no és a la guarda, a la fila i a la guarda d\'identitat');
  if ((cap + cua).split(empremtaFixada).length !== 4) throw new Error('R27: l\'empremta del text no és a la fila, a la guarda i a la consulta «Després»');
  /* Gauntlet T22 L27-01 · La capçalera ha de dir la data de la fila, i la plantilla en diu «sense fixar». */
  const capcaleraFixada = capcaleraData27(iso, empremtaPlantilla);
  unaVegada(cap, capcaleraFixada, 'R27: capçalera amb la data de la fila');
  const capPlantilla = cap.split(capcaleraFixada).join(capcaleraData27(null, empremtaPlantilla));
  return [capPlantilla, htmlPlantilla, cua].join(DELIM_27).split(vigencia).join(literal).split(empremtaFixada).join(empremtaPlantilla);
}

/* Línia d'ordres per al Mestre en publicar /legal 2.7 (cap xarxa, cap SQL). */
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    const ruta = fileURLToPath(new URL(`../../supabase/migrations/${MIGRACIO_27}`, import.meta.url));
    /* Gauntlet T22 L27-01 · --plantilla (tot sol, exclusiu amb --data) torna la migració a la plantilla, capçalera
       inclosa, i abans d'escriure-la la fixa en sec: amb la data de la migració n'ha de tornar els bytes exactes (un
       text que cite el marcador entre cometes no hi tornaria: fixaDataPolitica27 el canviaria per la vigència), i
       una plantilla es fixa amb PRIMER_DIA_27 perquè llance si la capçalera, el marcador o l'empremta no són els
       canònics (revisió T22 de L27-01, esmenes 2 i 4). */
    if (args.length === 1 && args[0] === '--plantilla') {
      const sql = readFileSync(ruta, 'utf8');
      const plantilla = plantillaPolitica27(sql);
      const iso = dataDelRotul27(sql.split(DELIM_27)[1]);
      const enSec = fixaDataPolitica27(plantilla, iso ?? PRIMER_DIA_27);
      if (iso !== null && enSec.sql !== sql) throw new Error('R27: la plantilla no torna exactament la migració amb la seua data; no s\'escriu res');
      const html = plantilla.split(DELIM_27)[1];
      writeFileSync(ruta, plantilla);
      process.stdout.write(`${JSON.stringify({ migracio: MIGRACIO_27, plantilla: true, vigent_des_de: null, text_sha256: sha(html), longitud: html.length, escrita: true }, null, 2)}\n`);
    } else {
      const i = args.indexOf('--data');
      if (i < 0 || !args[i + 1] || args.some((a, k) => !['--data', '--escriu'].includes(a) && k !== i + 1)) throw new Error('Ús: node tests/helpers/legalR27Forense.js --data AAAA-MM-DD [--escriu] | --plantilla');
      const resultat = fixaDataPolitica27(readFileSync(ruta, 'utf8'), comprovaNoRetroactiva(args[i + 1]));
      if (args.includes('--escriu')) writeFileSync(ruta, resultat.sql);
      process.stdout.write(`${JSON.stringify({ migracio: MIGRACIO_27, vigent_des_de: resultat.vigentDesDe, text_sha256: resultat.sha256, longitud: resultat.length, escrita: args.includes('--escriu') }, null, 2)}\n`);
    }
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
