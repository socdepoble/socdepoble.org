/* «Què dinem?» · Capa de maquetació editorial de l'Elaboració (v1.2.28 · C6 · IDEA-410/411).

   FITXER GENERAT per tooling/patrimoni/genera-que-dinem-editorial.mjs: no l'edites a mà, torna'l a generar.
   - Font: queDinem_maquetacio_editorial_v1228.json (paquet VER-10 de Gemini), SHA-256 0c77c5aa523db201575653d941d6b1b686be9008affc74d83e66a744da74c70f.
   - Cap text copiat: per a cada bloc de preparació, [fronteres, negretes, empremta] sobre linies.join(' ') de queDinem.js.
     · fronteres: l'índex de l'espai que separa dos paràgrafs (l'espai no es pinta).
     · negretes: parells [inici, fi) de trams que es pinten amb <strong>.
     · empremta: empremtaLinies(linies) del bloc (empremtaQueDinem.js); si el text viu no hi casa, la capa no s'aplica.
   - 149 receptes · 412 paràgrafs · 334 negretes. El generador comprova que cada
     paràgraf reconstruïx el text del llibre lletra a lletra i que cada línia original acaba en una frontera. */
import { empremtaLinies } from './empremtaQueDinem.js';

export const FONT_MAQUETACIO_QUE_DINEM = Object.freeze({
  fitxer: "queDinem_maquetacio_editorial_v1228.json",
  sha256: "0c77c5aa523db201575653d941d6b1b686be9008affc74d83e66a744da74c70f",
  idees: Object.freeze(['IDEA-410', 'IDEA-411']),
  paragrafs: 412,
  negretes: 334
});

const MAQUETACIO = Object.freeze({
  "pa-rustic": [[[124,434,619,922,1079],[16,32,293,302,367,380,499,516,517,529,769,787,962,973,1036,1049,1051,1078,1089,1105,1106,1117,1118,1134],"e5c8cab9"]],
  "caragols-amb-tomaca": [[[263],[16,37,288,304,459,469,471,490],"60b596d6"]],
  "espigues-torrades": [[[176],[68,86,96,108],"96e2fa05"]],
  "dacsa-fregida": [[[],[138,149],"efc9ffb2"]],
  "allioli": [[[],[257,268],"b9f39bc2"]],
  "amanida-de-tomaca-all-i-tonyina": [[[129],[],"b1a89e52"]],
  "conserva-de-tomaca": [[[253,395],[144,165,613,626,630,646,647,654],"f4815392"]],
  "aigua-sal": [[[180],[164,179,278,295,296,312],"c8a26330"]],
  "olives-blanquetes": [[[],[223,238,320,333],"c55c8dcf"]],
  "olives-mancanelles-en-sosa": [[[202],[203,217,231,242],"a29eb966"]],
  "olives-negretes-madures": [[[214],[],"b55de2d8"]],
  "creilles-al-forn": [[[145,257],[146,161,173,184,213,229],"b6d3288a"]],
  "aletes-i-cuixes-de-pollastre": [[[118,307,465,605],[89,102,477,492,494,505,507,522],"16c4deb9"]],
  "esclata-sangs-torrats": [[[205],[163,174],"ff862ba3"]],
  "xampinyons-fregits-amb-allets": [[[188],[216,236,271,286],"a3fd5940"]],
  "rubiols-fregits-amb-allets": [[[163],[],"9df81fb8"]],
  "cacaus-fregits": [[[133],[],"bead48c9"]],
  "cacaus-torrats": [[[159,410],[39,50,256,265,285,295],"c7fd225b"]],
  "sang-amb-ceba": [[[],[46,54],"44b31a92"]],
  "fetge-o-magre-fregit": [[[241,378],[],"4a34a6f1"]],
  "mandonguilles-de-carn": [[[148,313],[187,195,304,312,342,351],"d324e1b7"]],
  "mandonguilles-de-bacalla": [[[318,540],[30,36,37,47,134,140,607,613],"3ae4df4c"]],
  "mandonguilles-d-aladroc": [[[173,374],[72,78,441,447],"b61878a2"]],
  "costelles-de-vedella": [[[207,325],[221,230,257,268],"e681049b"]],
  "calamars-arrebossats": [[[133,245],[147,157,191,197],"d13881b5"]],
  "calamars-xicotets-arrebossats": [[[127,239],[141,151,185,191],"cf8edbda"]],
  "sepia-torrada": [[[179],[],"166ad26a"]],
  "capella-torrat": [[[113],[],"921b2dc3"]],
  "pericana": [[[207,373],[81,87],"c73e9139"]],
  "tomaques-seques-fregides": [[[167],[],"01de8c77"]],
  "morro-fregit": [[[174],[],"b9f512ef"]],
  "faves-bullides": [[[280],[49,58],"f54905ac"]],
  "faves-fregides": [[[216],[],"f3d9b194"]],
  "ventre-de-vedella": [[[254],[268,276,290,298],"4cd055c8"]],
  "ventre-de-corder": [[[260],[274,282,296,304],"65635bf1"]],
  "anxoves": [[[253],[244,252],"4008e77e"]],
  "carxofes-fregides": [[[118],[],"038ef231"]],
  "clotxines-al-vapor": [[[],[166,175],"ddbfc031"]],
  "petxines-fregides": [[[177],[102,111],"06025830"]],
  "peixet-fregit": [[[218],[159,170],"17041880"]],
  "aladroc-fregit": [[[294],[225,236],"5b85d70f"]],
  "aladroc-amb-vinagre": [[[251,449],[242,250],"1f65b81c"]],
  "cuixot-i-formatge": [[[193],[],"7f370738"]],
  "amanida-russa": [[[110,243,412],[],"1877297b"]],
  "rosquetes-de-pa-al-forn": [[[],[182,195,205,216],"485aac04"]],
  "formatge-blanquet": [[[134,288,444,701],[849,858],"c8de5666"]],
  "renyons-de-masero": [[[111,381],[469,478,498,509,511,523],"5dd53a9e"]],
  "blat-picat": [[[213,543,845,973],[69,78,229,237,716,725,754,762,869,881,985,1002],"bcd29302"]],
  "coca-de-batre": [[[237],[],"dac98e09"]],
  "coca-de-tomaca": [[[180,309],[284,293,542,553],"e05c6fc5"]],
  "coca-de-farina": [[[261],[288,299],"0d0386b3"]],
  "arros-melos-de-peix": [[[140,345],[30,38,100,108,156,164,220,228,391,396,401,418,422,435],"e95ba9ca"]],
  "arros-al-forn": [[[112,231,573],[128,136,712,723,725,738],"47add93c"]],
  "arros-amb-conill": [[[276],[353,361,362,379,599,609,711,719],"bbbf6d8f"]],
  "arros-blanc": [[[152,339],[101,107,244,252,265,274],"ca6b4563"]],
  "arros-d-hivern": [[[244,435,675,875],[330,339,614,622,866,874,887,896],"8069d0d1"]],
  "arros-amb-ventre": [[[199,363],[215,223,472,480],"bbac67e1"]],
  "arros-negre": [[[296],[38,47,198,206,286,295],"0d74d325"]],
  "paella-de-floricol": [[[306],[13,21,38,47,504,512],"bfcfac51"]],
  "paella-de-carxofes-i-faves": [[[275],[38,47,51,59,131,139,517,525,527,540],"9ce721b5"]],
  "fideua": [[[121,362],[38,47,65,73,379,387],"05d74a55"]],
  "guisat-de-verdures-i-pollastre": [[[182,310],[437,443,454,461],"65bd2ea4"]],
  "bullit": [[[195],[243,251,254,263],"870c8c00"]],
  "escabetx-de-sardina": [[[],[264,270],"37f9c0d4"]],
  "canelons-de-pollastre": [[[249,560],[36,44,104,110,590,601],"702719a0"]],
  "canelons-d-espinacs": [[[133,421],[177,185,436,447],"eb826555"]],
  "floricol-bullida": [[[151],[142,150,162,171],"249ed64b"]],
  "potatge": [[[440],[138,144,641,654],"2ee6e978"]],
  "alberginies-al-forn": [[[184],[151,169,185,200,201,212,213,228],"5e8dcd5c"]],
  "alberginies-farcides-al-forn": [[[337],[458,469,470,487],"919ed1ee"]],
  "alberginies-fregides": [[[139,251],[126,138,202,215,227,237],"1ecca265"]],
  "alberginies-torrades": [[[],[149,155,191,204],"1e579dda"]],
  "macarrons-amb-tomaca": [[[226,376],[129,137,155,163,253,270],"3843e938"]],
  "bajoca-torrada": [[[177],[134,147,165,176],"8ec52844"],[[156],[],"a57a49b9"]],
  "espencat-de-tomaca": [[[],[],"49bec441"]],
  "bajoques-farcides": [[[346,627],[33,41,172,180,483,498,499,510,849,866,867,881],"551daf69"]],
  "llentilles": [[[190],[162,170,217,234],"0d758d14"]],
  "borreta": [[[290],[195,203,204,220,223,232],"240822ee"]],
  "olla-de-carn": [[[],[],"851f7874"],[[373,611,890],[57,63,546,553,983,991,1056,1069,1236,1247],"112d58b6"]],
  "olleta-murera": [[[],[],"93164175"],[[258,379,542],[57,63,480,488,490,497,702,713],"9eba3b98"]],
  "llucets-passats-per-farina-i-fregits": [[[],[171,177],"236982f5"]],
  "lluc-amb-gambes": [[[226],[242,257,258,269,283,292],"ffc02c43"]],
  "conill-al-forn-amb-creilles": [[[366],[407,419,429,440,442,456],"745567ab"]],
  "carxofes-al-forn": [[[302],[234,245,247,260],"11211bbc"]],
  "carxofes-torrades": [[[205],[],"09199e0c"]],
  "carxofes-arrebossades": [[[251],[157,162,337,343],"9da70d48"]],
  "carxofes-amb-gambes": [[[246,512],[199,205,219,229,614,627,645,656],"55b3b027"]],
  "ou-de-tomaca": [[[],[28,34],"d8445cf0"]],
  "fregit-de-tomaca-amb-conill": [[[119],[28,34],"c4c78269"]],
  "fregit-de-tomaca-amb-bacallarets": [[[113,274],[57,63,183,189],"e17543e7"]],
  "bacallarets-fregits": [[[112],[175,181],"b9155907"]],
  "fregit-de-tomaca-amb-llomellos-i-llonganisses": [[[119],[28,34,135,143],"ba18c308"]],
  "truita-de-creilla": [[[164,282],[130,138,153,163,215,220],"06dcd487"]],
  "bajoquins-al-forn": [[[],[140,151,153,163],"0cf359c2"]],
  "mullador-de-vedella": [[[217,540],[16,24],"74e7b6b9"]],
  "espinacs-passats-per-la-paella": [[[144,313],[],"eea6c815"]],
  "polpets-amb-ceba-i-tomaca": [[[],[],"951f442e"]],
  "bajoques-al-chilindron": [[[263],[229,239],"c8dffeaa"]],
  "mero-torrat": [[[135],[],"33f96a1d"]],
  "sopa-d-alls": [[[214],[97,105],"6cadd388"]],
  "mullador-de-pesols-amb-conill": [[[144,275,437,576],[53,62,66,74,200,208,567,575,714,724,725,735],"857c61d6"]],
  "mongetes": [[[289],[53,62,132,140],"91cb2994"]],
  "fesols-estofats": [[[141,270],[207,215,217,232,347,356],"2e4d659e"]],
  "ous-farcits": [[[130,308,574],[16,22,47,56,146,154],"ba7cc61a"]],
  "sopetes": [[[],[],"9b5c2d58"]],
  "roses-amb-mel": [[[],[],"a78537d1"]],
  "figues-seques": [[[205],[420,429],"02d9cc6e"]],
  "dolc-de-tomaca": [[[],[148,156,158,165],"94edcca7"]],
  "codonyat": [[[146],[75,83,268,276,302,308,311,320],"f7b4f662"]],
  "mones-de-pasqua": [[[226,444,577],[16,32,240,254,281,288,378,396,578,595,603,616,692,710],"a1cf365d"]],
  "rosquetes-de-pa": [[[336],[],"96b22c91"]],
  "carabassa-al-forn": [[[167],[149,166],"87844018"]],
  "bunyols-de-carabassa": [[[191,465,617,877],[44,53,369,378],"b4038a5f"]],
  "bunyols-de-vent-o-de-pessic": [[[198,394],[323,335],"8e4ff19f"]],
  "cocotets-de-tomaca-o-de-verdura": [[[165],[],"57b79fe1"],[[130],[33,41],"0beccb35"],[[],[63,71],"a4d2dfbe"],[[137],[219,232,242,253,255,265],"2655d402"]],
  "crema-per-a-farcir": [[[186],[97,105],"ddcaebd7"]],
  "pastissos-de-fullada": [[[243,396],[280,297,298,309,320,329],"559a79fd"]],
  "fabiola-de-coco": [[[141,412,617,787,877],[40,54,524,539,540,551],"ed20d922"]],
  "tortell-de-nous-i-ametles": [[[297,515],[40,54,527,542,544,555,581,587],"dee169b1"]],
  "mantegades": [[[138,385,524],[456,468,478,489],"0cd31b3a"]],
  "magdalenes": [[[131,320],[52,66,527,544,579,590],"9abd928a"]],
  "bescuit-d-ametla": [[[331,528,704],[40,54,557,568,594,603,623,634,678,687],"3f65e178"]],
  "bambes": [[[144,290,447,623],[486,504,505,515,596,607],"f00bfd13"]],
  "flam-d-ametla": [[[246,373,558],[40,54,570,585,587,598,602,614],"45f2884c"]],
  "carquinyols-de-bescuit": [[[131,259],[16,21,271,286,287,298,300,310],"c6d572ef"]],
  "pastissos-de-nadal": [[[270,415],[586,597,599,609],"e2214ffc"]],
  "pastissos-d-aire": [[[237,382],[],"c9570f8e"]],
  "carinyitos": [[[120],[288,299,301,310],"377b7434"]],
  "coca-de-nous": [[[249,492],[40,54,613,628,630,641,669,675],"2797061f"]],
  "coca-de-canonge": [[[131,320,523],[52,66,459,476,511,522],"62a0ae0b"]],
  "coca-de-xocolate": [[[116,308,497],[48,62,608,620,630,641,643,653],"a90f4543"]],
  "coca-de-perellons": [[[126,353,574],[40,54,587,602,603,614,616,631],"2c716cdf"]],
  "coca-de-carabassa-de-tots-sants": [[[136,312,473,797,957],[51,62,64,78,222,227,281,286,872,883,921,932],"057712d6"]],
  "esparteros": [[[197,325,508,865],[266,283,721,732,814,827],"4a58db4a"]],
  "rollets-d-ou": [[[211,358,505,653],[486,504,574,588,694,705,769,778,798,808],"051a0d9c"]],
  "natilles": [[[115,358],[],"fc66450c"]],
  "panellets-de-tots-sants": [[[140,437,575,690],[71,88,89,104,261,266,419,436,644,657,667,676,678,689,800,808],"31a425a3"]],
  "arrop-i-talladetes": [[[302],[286,301],"95ea6064"]],
  "arnadi": [[[209,434,576],[107,116,201,208,614,624,647,656],"fb699ead"]],
  "pastis-de-galetes": [[[134,316,487,656,839],[35,41,74,82],"1f6298ee"]],
  "gelat-de-vainilla": [[[125,490],[35,41,112,117],"a5dbe5aa"]],
  "xurros": [[[228,342,614],[35,41,268,277],"318b1780"]],
  "coquetes-fregides": [[[211,334,478,592],[307,324,325,333],"82cb547b"]],
  "cafe-licor": [[[242,360],[385,390],"f0ce15d8"]],
  "licor-de-salvia": [[[349],[196,202],"50435028"]],
  "vi-de-nous": [[[166,298],[128,145,158,165],"59dced24"]],
  "vi-de-cirer": [[[165,306],[],"903953f1"]],
  "patxaran": [[[216],[139,146,241,246],"c7a99528"]],
  "herbero": [[[129,404],[74,91],"0d6639a5"]]
});

/** Retalla un bloc en paràgrafs de segments { text, negreta }; null si la capa no casa amb el text. */
function paragrafsDeBloc(text, capaBloc) {
  if (!Array.isArray(capaBloc) || capaBloc.length !== 3) return null;
  const [fronteres, negretes] = capaBloc;
  if (!Array.isArray(fronteres) || !Array.isArray(negretes) || negretes.length % 2) return null;
  const limits = [];
  let anterior = 0;
  for (const f of fronteres) {
    if (!Number.isSafeInteger(f) || f <= anterior || f >= text.length || text[f] !== ' ') return null;
    limits.push([anterior, f]);
    anterior = f + 1;
  }
  limits.push([anterior, text.length]);
  const trams = [];
  for (let i = 0; i < negretes.length; i += 2) {
    const [a, b] = [negretes[i], negretes[i + 1]];
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a >= b || (trams.length && a < trams.at(-1)[1])) return null;
    if (!limits.some(([ini, fi]) => a >= ini && b <= fi)) return null;
    trams.push([a, b]);
  }
  return limits.map(([ini, fi]) => {
    const segments = [];
    let pos = ini;
    for (const [a, b] of trams) {
      if (b <= ini || a >= fi) continue;
      if (a > pos) segments.push({ text: text.slice(pos, a), negreta: false });
      segments.push({ text: text.slice(a, b), negreta: true });
      pos = b;
    }
    if (pos < fi) segments.push({ text: text.slice(pos, fi), negreta: false });
    return segments;
  });
}

/** La preparació d'una recepta en paràgrafs editorials, o null (aleshores es pinta el text literal per línies). */
export function preparacioEditorialDe(recepta) {
  if (!recepta || typeof recepta.slug !== 'string' || !Object.hasOwn(MAQUETACIO, recepta.slug)) return null;
  const capa = MAQUETACIO[recepta.slug];
  if (!Array.isArray(recepta.preparacio) || capa.length !== recepta.preparacio.length) return null;
  const blocs = [];
  for (let i = 0; i < capa.length; i++) {
    const bloc = recepta.preparacio[i];
    if (!Array.isArray(bloc?.linies) || bloc.linies.some((l) => typeof l !== 'string')) return null;
    if (!Array.isArray(capa[i]) || capa[i][2] !== empremtaLinies(bloc.linies)) return null;
    const paragrafs = paragrafsDeBloc(bloc.linies.join(' '), capa[i]);
    if (!paragrafs) return null;
    blocs.push({ titol: bloc.titol ?? null, paragrafs });
  }
  return blocs;
}
