#!/usr/bin/env node
/**
 * tooling/menjarIBeure/genera-rebost-referencia.mjs
 *
 * v1.2.28 · C6 (IDEA-410/411, paquet VER-10) · Generador determinista de
 * src/data/menjarIBeure/rebostReferencia.generated.js: els 176 productes canònics de cuina del Rebost amb el seu preu
 * de referència i la resolució de les 926 línies d'ingredients de «Què dinem?» en components
 * { producte, quantitat, unitat, origen de la quantitat } per a 4 racions.
 *
 * Font (no viu al repositori; es passa per argument):
 *   --font    cataleg_rebost_ampliat_preus_referencia.json (paquet VER-10 de Gemini, escandall_rebost_node0_v1228/).
 *   --eixida  camí del mòdul que s'escriu (per defecte src/data/menjarIBeure/rebostReferencia.generated.js).
 *
 * Trellat de consens (el paquet és una proposta): el generador
 *   - comprova que cada línia de la font és, lletra a lletra, la línia d'ingredients del llibre (queDinem.js);
 *   - comprova que el preu dels productes «casats» amb la botiga és el del catàleg conservat (mercadona.generated.js);
 *   - aplica CORRECCIONS explícites on la proposta assigna un producte que no és el de la línia (p. ex. sosa
 *     càustica per a la gasosa d'un arrebossat o llet per a unes costelletes de porc);
 *   - passa a mil·lilitres, amb la densitat documentada del producte, les masses d'un producte que es ven per litre;
 *   - no copia els 592 productes de botiga (ja viuen a mercadona.generated.js) ni el text de les receptes;
 *   - falla si cap component no té unitats compatibles o si cap de les 149 receptes no queda calculada sencera;
 *   - escriu l'empremta de les línies d'ingredients de cada recepta (empremtaQueDinem.js; Gauntlet v1.2.28): la
 *     resolució no s'aplica si el text viu canvia, encara que el recompte de línies siga el mateix.
 *
 * Ús:
 *   node tooling/menjarIBeure/genera-rebost-referencia.mjs --font <json> [--eixida <js>]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, tot) => {
  if (!a.startsWith('--')) return acc;
  return [...acc, [a.slice(2), tot[i + 1] && !tot[i + 1].startsWith('--') ? tot[i + 1] : true]];
}, []));
if (typeof args.font !== 'string') {
  console.error('Falta --font. Ús: node tooling/menjarIBeure/genera-rebost-referencia.mjs --font <json> [--eixida <js>]');
  process.exit(2);
}
const EIXIDA = typeof args.eixida === 'string' ? args.eixida : 'src/data/menjarIBeure/rebostReferencia.generated.js';
const importa = (rel) => import(pathToFileURL(path.resolve(rel)).href);
const bytesFont = readFileSync(args.font);
const font = JSON.parse(bytesFont.toString('utf8'));
const { RECEPTES_QUE_DINEM } = await importa('src/data/patrimoni/queDinem.js');
const { PRODUCTES_MERCADONA } = await importa('src/data/menjarIBeure/mercadona.generated.js');
const { calculaEscandall, unitatsCompatibles } = await importa('src/data/menjarIBeure/escandall.js');
const { empremtaLinies } = await importa('src/data/patrimoni/empremtaQueDinem.js');

const falla = (missatge) => { throw new Error(missatge); };
if (font.esquema !== 'socdepoble.rebost.cataleg_ampliat.v1') falla(`Esquema inesperat: ${font.esquema}`);

/* Codis curts de l'origen de la quantitat (la llegenda viatja amb el mòdul). */
const ORIGENS = Object.freeze({
  explicita_llibre: 'llibre', mesura_casolana: 'casolana', estimacio_4_racions: 'estimada',
  aigua_gratuita: 'aigua', estri_no_aliment: 'estri', reaprofitat_zero: 'reaprofitat'
});

/* Correccions del trellat de consens: [slug, línia literal, components nous, motiu]. */
const CORRECCIONS = [
  ['calamars-arrebossats', 'Llimonada (gasosa)', [['reb-gasosa', 250, 'ml', 'estimacio_4_racions']], 'La proposta hi posava sosa càustica d’adobar olives.'],
  ['calamars-xicotets-arrebossats', 'Llimonada (gasosa)', [['reb-gasosa', 250, 'ml', 'estimacio_4_racions']], 'La proposta hi posava sosa càustica d’adobar olives.'],
  ['arros-al-forn', 'Costelletes de porc', [['reb-costella-porc', 440, 'g', 'estimacio_4_racions']], 'La proposta hi posava llet sencera.'],
  ['arros-al-forn', '2 botifarres de ceba', [['reb-botifarra-ceba', 200, 'g', 'mesura_casolana']], 'La proposta hi posava cebes: és la botifarra de ceba.'],
  ['arros-negre', '4 gots grans de caldo de peix (el doble que d’arròs)', [['reb-caldo-peix', 1000, 'ml', 'mesura_casolana']], 'La proposta hi posava arròs; 4 gots grans de 250 ml de caldo.'],
  ['mones-de-pasqua', '200 gr. de mantega (n’hi ha qui fa servir oli)', [['reb-mantega', 200, 'g', 'explicita_llibre']], 'La proposta hi posava oli en grams: el llibre diu mantega.'],
  ['bajoques-al-chilindron', '2 bajoques (pebreres) roges grans', [['reb-pebrot-roig', 400, 'g', 'mesura_casolana']], 'Pebrot roig, no verd: 2 unitats de 200 g.'],
  ['bajoques-farcides', 'Bajoques roges', [['reb-pebrot-roig', 250, 'g', 'estimacio_4_racions']], 'Pebrot roig, no verd (es conserva la quantitat estimada).'],
  ['arnadi', 'Sucre (la meitat del pes de la pasta de carabassa)', [['reb-sucre', 300, 'g', 'estimacio_4_racions']], 'La proposta hi posava carabassa: és sucre, la meitat dels 600 g de carabassa.'],
  ['cocotets-de-tomaca-o-de-verdura', 'Un poquet de sucre', [['reb-sucre', 15, 'g', 'estimacio_4_racions']], '«Un poquet» no són 150 g: una cullerada.'],
  /* Gauntlet v1.2.28 · El catàleg ja té el producte de la línia i la proposta n'hi posava un altre. */
  ['mullador-de-vedella', 'Trossos de vedella', [['reb-vedella-guisar', 350, 'g', 'estimacio_4_racions']], 'La proposta hi posava ossos per a caldo («trOSSOS»): és vedella per a guisar.'],
  ['olla-de-carn', '1 tros de vedella, que es diu “peixet”', [['reb-vedella-guisar', 200, 'g', 'mesura_casolana']], 'La proposta hi posava ossos per a caldo: el «peixet» és vedella per a guisar.'],
  ['canelons-d-espinacs', 'Beixamel (farina, oli, llet, nous moscades)', [['reb-beixamel', 500, 'ml', 'estimacio_4_racions']], 'La proposta hi posava només 60 ml d’oli: és la beixamel sencera (mig litre per a 4).'],
  ['carinyitos', '1/4 (250 grams) de coco molt (o d’ametla, d’avellanes, de nous, etc.)', [['reb-coco-ratllat', 250, 'g', 'explicita_llibre']], 'La proposta hi posava ametla, que el llibre dona com a alternativa: el primer ingredient és el coco.'],
  /* Gauntlet v1.2.28 · El mateix criteri que «un poquet de sucre»: les estimacions grosses d'«un poc» i d'untar un motle. */
  ['ous-farcits', 'Un poc de sucre per a corregir el sofregit', [['reb-sucre', 15, 'g', 'estimacio_4_racions']], '«Un poc» per a corregir l’acidesa no són 150 g: una cullerada.'],
  ['cocotets-de-tomaca-o-de-verdura', 'Un poc de sucre per a corregir', [['reb-sucre', 15, 'g', 'estimacio_4_racions']], '«Un poc» per a corregir l’acidesa no són 150 g: una cullerada.'],
  ['pastis-de-galetes', 'Un poc de sucre (per al flam)', [['reb-sucre', 30, 'g', 'estimacio_4_racions']], '«Un poc» per a un flam de dues tasses de llet no són 150 g: dues cullerades.'],
  ['fabiola-de-coco', 'Un poc de sagí (mantega de porc per untar el motle)', [['reb-sagi-porc', 10, 'g', 'estimacio_4_racions']], 'Untar un motle no són 100 g de sagí: una nou.'],
  ['tortell-de-nous-i-ametles', 'Sagí (per a refregar el motle)', [['reb-sagi-porc', 10, 'g', 'estimacio_4_racions']], 'Refregar un motle no són 100 g de sagí: una nou.'],
  ['bescuit-d-ametla', 'Sagí (per a refregar el motle)', [['reb-sagi-porc', 10, 'g', 'estimacio_4_racions']], 'Refregar un motle no són 100 g de sagí: una nou.']
];

/* Gauntlet v1.2.28 · Noms visibles en valencià normatiu: [id, nom de la proposta, nom que es pinta]. L'id no canvia. */
const NOMS = [
  ['reb-crema-pastelera', 'Crema pastelera per a farcir', 'Crema pastissera per a farcir'],
  ['reb-verdures-variades', 'Verdura variada d’olla o ensaladilla', 'Verdura variada d’olla o per a amanida russa']
];

/* ---------- Productes ---------- */
const mercadona = new Map(PRODUCTES_MERCADONA.map((p) => [p.id, p]));
const nous = new Set(font.productesNousPerAfegirAlRebost.map((p) => p.id));
const productes = font.productesCanoniquesCuina.map((p) => {
  if (!/^reb-[a-z0-9-]+$/.test(p.id)) falla(`Identificador no canònic: ${p.id}`);
  if (!['kg', 'l', 'u'].includes(p.unitatPreuUnitari)) falla(`${p.id}: unitat de preu ${p.unitatPreuUnitari}`);
  if (!Number.isSafeInteger(p.preuUnitariCentims) || p.preuUnitariCentims < 0 || p.preuUnitariCentims > 500000) falla(`${p.id}: preu no vàlid`);
  if (p.referenciaMercadonaId) {
    const botiga = mercadona.get(p.referenciaMercadonaId) ?? falla(`${p.id}: la referència ${p.referenciaMercadonaId} no és al catàleg conservat.`);
    if (botiga.preuUnitariCentims !== p.preuUnitariCentims || botiga.unitatPreuUnitari !== p.unitatPreuUnitari) falla(`${p.id}: el preu no és el del catàleg conservat.`);
  }
  if (!['aliment', 'estri'].includes(p.tipus)) falla(`${p.id}: tipus ${p.tipus}`);
  const nomNormatiu = NOMS.find(([id]) => id === p.id);
  if (nomNormatiu && nomNormatiu[1] !== p.nom) falla(`${p.id}: el nom de la proposta ha canviat («${p.nom}»); revisa NOMS.`);
  return {
    id: p.id, nom: nomNormatiu ? nomNormatiu[2] : p.nom, categoriaId: p.categoriaId, tipus: p.tipus,
    preuUnitariCentims: p.preuUnitariCentims, unitatPreuUnitari: p.unitatPreuUnitari,
    origen: p.origen, tall: p.tall,
    ...(p.referenciaMercadonaId ? { referenciaBotiga: p.referenciaMercadonaId } : {}),
    ...(p.alternativaEmbotelladaId ? { alternativaEmbotelladaId: p.alternativaEmbotelladaId } : {}),
    ...(nous.has(p.id) ? { nou: true } : {}),
    ...(typeof p.densitatGPerMl === 'number' ? { densitatGPerMl: p.densitatGPerMl } : {})
  };
});
const perId = new Map(productes.map((p) => [p.id, p]));
if (perId.size !== productes.length) falla('Productes duplicats.');

/* ---------- Resolució de les línies ---------- */
const cobertura = new Map(font.coberturaReceptes149.map((r) => [r.slug, r]));
const correccionsAplicades = [];
const densitats = [];
const resolucio = {};
for (const recepta of RECEPTES_QUE_DINEM) {
  const c = cobertura.get(recepta.slug) ?? falla(`Sense resolució: ${recepta.slug}`);
  const linies = recepta.ingredients.flatMap((b) => b.linies);
  if (c.linies.length !== linies.length) falla(`${recepta.slug}: ${c.linies.length} línies resoltes per a ${linies.length} del llibre.`);
  resolucio[recepta.slug] = c.linies.map((l, i) => {
    if (l.ingredientLiteral !== linies[i]) falla(`${recepta.slug}#${i}: la línia no és la del llibre.`);
    const correccio = CORRECCIONS.find(([slug, literal]) => slug === recepta.slug && literal === linies[i]);
    let components = l.components.map((x) => [x.producteId, x.quantitat, x.unitat, x.origenQuantitat]);
    if (correccio) { components = correccio[2]; correccionsAplicades.push({ slug: recepta.slug, linia: linies[i], motiu: correccio[3] }); }
    return components.map(([id, quantitat, unitat, origen]) => {
      const producte = perId.get(id) ?? falla(`${recepta.slug}#${i}: producte desconegut ${id}`);
      if (!Object.hasOwn(ORIGENS, origen)) falla(`${recepta.slug}#${i}: origen ${origen}`);
      let [q, u] = [quantitat, unitat];
      if (['g', 'kg'].includes(u) && producte.unitatPreuUnitari === 'l' && producte.densitatGPerMl) {
        q = Math.round((u === 'kg' ? q * 1000 : q) / producte.densitatGPerMl); u = 'ml';
        densitats.push({ slug: recepta.slug, linia: linies[i], de: `${quantitat} ${unitat}`, a: `${q} ml` });
      }
      if (!unitatsCompatibles(u, producte.unitatPreuUnitari)) falla(`${recepta.slug}#${i}: ${u} no casa amb ${producte.unitatPreuUnitari} (${id}).`);
      if (typeof q !== 'number' || !Number.isFinite(q) || q < 0 || !/^\d+(?:\.\d{1,6})?$/.test(String(q))) falla(`${recepta.slug}#${i}: quantitat ${q}`);
      return [id, q, u, ORIGENS[origen]];
    });
  });
}
for (const [id] of NOMS) if (!perId.has(id)) falla(`Nom sense producte: ${id}`);
for (const [slug, literal] of CORRECCIONS) {
  if (!correccionsAplicades.some((x) => x.slug === slug && x.linia === literal)) falla(`Correcció sense aplicar: ${slug} · ${literal}`);
}

/* ---------- Comprovació: les 149 receptes, calculades senceres a 4 racions ---------- */
let minim = Infinity, maxim = 0, suma = 0;
for (const recepta of RECEPTES_QUE_DINEM) {
  const linies = resolucio[recepta.slug].flat().map(([id, quantitat, unitat], k) => {
    const p = perId.get(id);
    return { id: `${recepta.slug}-${k}`, preuCents: p.preuUnitariCentims, quantitatCompra: 1, unitatCompra: p.unitatPreuUnitari, quantitat, unitat, minvaPercent: 0 };
  });
  const r = calculaEscandall({ racions: 4, linies });
  if (r.estat !== 'complet') falla(`${recepta.slug}: escandall ${r.estat}`);
  minim = Math.min(minim, r.costTotalCents); maxim = Math.max(maxim, r.costTotalCents); suma += r.costTotalCents;
}

const sha256 = createHash('sha256').update(bytesFont).digest('hex');
const components = Object.values(resolucio).flat(2).length;
const metadades = {
  font: path.basename(args.font), sha256, esquema: font.esquema, generatEl: font.generatEl,
  racionsBase: 4, productes: productes.length, productesNous: productes.filter((p) => p.nou).length,
  receptes: RECEPTES_QUE_DINEM.length, linies: Object.values(resolucio).reduce((n, r) => n + r.length, 0), components,
  origensQuantitat: Object.values(ORIGENS), correccions: correccionsAplicades, conversionsPerDensitat: densitats,
  estatPreus: 'Preus de referència orientatius: el tall del catàleg de botiga conservat (2026-10-03) o una estimació de mercat 2026 del paquet VER-10. No són preus vigents.'
};
const cos = RECEPTES_QUE_DINEM.map((r) => `  ${JSON.stringify(r.slug)}: ${JSON.stringify(resolucio[r.slug])}`).join(',\n');
const empremtes = RECEPTES_QUE_DINEM.map((r) => `  ${JSON.stringify(r.slug)}: ${JSON.stringify(empremtaLinies(r.ingredients.flatMap((b) => b.linies)))}`).join(',\n');
const modul = `/* Rebost · Productes canònics de cuina i resolució de les línies d'ingredients de «Què dinem?» a 4 racions.
   v1.2.28 · C6 (IDEA-410/411, paquet VER-10).

   FITXER GENERAT per tooling/menjarIBeure/genera-rebost-referencia.mjs: no l'edites a mà, torna'l a generar.
   - Font: ${path.basename(args.font)}, SHA-256 ${sha256}.
   - ${productes.length} productes canònics (${metadades.productesNous} nous per al Rebost; la resta casats amb el catàleg de botiga conservat).
   - ${metadades.linies} línies del llibre en ${components} components [producte, quantitat, unitat, origen] per a 4 racions;
     ${correccionsAplicades.length} correccions del trellat de consens i ${densitats.length} conversions per densitat (METADADES_REBOST_REFERENCIA).
   - EMPREMTES_INGREDIENTS_QUE_DINEM: empremtaLinies() de les línies d'ingredients de cada recepta (empremtaQueDinem.js);
     resolucioDeRecepta no aplica la resolució si el text viu no hi casa.
   - A 4 racions i amb el preu de referència, les 149 receptes queden calculades senceres
     (de ${minim} a ${maxim} cèntims; mitjana ${Math.round(suma / RECEPTES_QUE_DINEM.length)}).
   Es carrega amb import() des de rebostReferencia.js, darrere del literal de la Nevera: mai entra al nucli. */
const congela = (valor) => { if (valor && typeof valor === 'object') { Object.values(valor).forEach(congela); Object.freeze(valor); } return valor; };

export const METADADES_REBOST_REFERENCIA = congela(${JSON.stringify(metadades, null, 2)});

export const PRODUCTES_REBOST_REFERENCIA = congela([
${productes.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}
]);

export const RESOLUCIO_QUE_DINEM = congela({
${cos}
});

export const EMPREMTES_INGREDIENTS_QUE_DINEM = congela({
${empremtes}
});
`;
writeFileSync(EIXIDA, modul);
console.log(JSON.stringify({ eixida: EIXIDA, productes: productes.length, nous: metadades.productesNous, linies: metadades.linies, components, correccions: correccionsAplicades.length, densitats: densitats.length, minim, maxim, mitjana: Math.round(suma / RECEPTES_QUE_DINEM.length), bytes: Buffer.byteLength(modul) }));
