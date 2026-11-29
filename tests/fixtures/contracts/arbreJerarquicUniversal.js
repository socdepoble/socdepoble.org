/**
 * IDEA-449 / IDEA-447 · Motor pur de carpetes i territori, sense persistència.
 *
 * Entrada: nodes { id, pareId?, nom?, tipus? }; cartes { id, nodes: [id] }.
 * Un id de carta identifica una publicació, no cada etiqueta que porta.
 * Rebutja cicles, pares absents i ids repetits després de normalitzar NFC.
 *
 * Construcció i recomptes: O(N + A + B), espai O(N + A + B), on N són nodes,
 * A assignacions i B bytes de les claus. Les correccions LCA eviten comptar
 * dues vegades una carta etiquetada al pare, als fills o en branques germanes.
 * LCA usa Euler ±1, microblocs de ½log N i RMQ de macroblocs: O(1) per consulta
 * i O(N) preprocés. No es materialitza un Set de cartes per cada avantpassat.
 * Filtrar és O(nodes del subarbre + assignacions visitades + resultat), sense
 * cost amagat de copiar tots els resultats a cada node durant la construcció.
 */
import { nomDeLaGent, slugDelPoble } from '../../../src/sections/pobles/nomsDelPoble.js';
import { DEMARCACIONS } from '../../../src/sections/pobles/territoriDelPoble.js';

// L'id de la fitxa canònica existent a poblesAplecViquipedia.js és muro-d-alcoi.
export const ALIAS_TERRITORIALS = Object.freeze({ muro: 'muro-d-alcoi' });

const text = (valor) => typeof valor === 'string' ? valor.normalize('NFC').trim() : '';
const clau = (valor, camp) => {
  const id = text(valor);
  if (!id) throw new TypeError(`${camp}: cal una cadena no buida`);
  return Object.hasOwn(ALIAS_TERRITORIALS, id) ? ALIAS_TERRITORIALS[id] : id;
};

/** Accepta nom o slug; el resultat és sempre l'id de la fitxa canònica. */
export function resolAliasTerritorial(valor) {
  if (typeof valor !== 'string') return null;
  const id = slugDelPoble(valor);
  return id && Object.hasOwn(ALIAS_TERRITORIALS, id) ? ALIAS_TERRITORIALS[id] : id;
}

/** Gramàtica compartida amb els títols existents, sense duplicar-ne les regles. */
export function titolGentDe(nom, article = '') {
  const top = text(nom).replace(/’/g, "'");
  if (!top) return '';
  const art = text(article).toLocaleLowerCase('ca').replace(/’/g, "'");
  if (art && !['el', 'la', 'els', 'les', "l'"].includes(art)) {
    throw new TypeError('Article territorial desconegut');
  }
  // Si el nom ja porta article, el nom complet és qui mana.
  const complet = /^(?:els |el |les |la |l')/i.test(top) || !art
    ? top : `${art}${art === "l'" ? '' : ' '}${top}`;
  return nomDeLaGent(complet);
}

/** RMQ lineal per al recorregut d'Euler, on les profunditats varien ±1. */
function creaLca(euler, profunditats, primera) {
  const b = Math.max(1, Math.floor(Math.log2(euler.length) / 2));
  const blocs = [];
  const formes = new Map();
  const minim = (a, c) => profunditats[a] <= profunditats[c] ? a : c;
  for (let inici = 0; inici < euler.length; inici += b) {
    const llarg = Math.min(b, euler.length - inici);
    let forma = 0;
    for (let j = 1; j < llarg; j++) {
      if (profunditats[inici + j] > profunditats[inici + j - 1]) forma += 2 ** (j - 1);
    }
    const id = `${llarg}:${forma}`;
    let taula = formes.get(id);
    if (!taula) {
      taula = new Uint32Array(llarg * llarg);
      for (let i = 0; i < llarg; i++) {
        let m = i;
        for (let j = i; j < llarg; j++) {
          if (profunditats[inici + j] < profunditats[inici + m]) m = j;
          taula[i * llarg + j] = m;
        }
      }
      formes.set(id, taula);
    }
    blocs.push({ inici, llarg, taula });
  }
  const macro = [blocs.map(({ inici, llarg, taula }) => inici + taula[llarg - 1])];
  const logs = new Uint32Array(blocs.length + 1);
  for (let i = 2; i <= blocs.length; i++) logs[i] = logs[Math.floor(i / 2)] + 1;
  for (let nivell = 1; 2 ** nivell <= blocs.length; nivell++) {
    const mig = 2 ** (nivell - 1);
    const fila = [];
    for (let i = 0; i + 2 ** nivell <= blocs.length; i++) {
      fila.push(minim(macro[nivell - 1][i], macro[nivell - 1][i + mig]));
    }
    macro.push(fila);
  }
  const dins = (bloc, esquerra, dreta) => bloc.inici + bloc.taula[esquerra * bloc.llarg + dreta];
  return (a, c) => {
    let l = primera[a];
    let r = primera[c];
    if (l > r) [l, r] = [r, l];
    const bl = Math.floor(l / b);
    const br = Math.floor(r / b);
    if (bl === br) return euler[dins(blocs[bl], l % b, r % b)];
    let m = minim(dins(blocs[bl], l % b, blocs[bl].llarg - 1), dins(blocs[br], 0, r % b));
    if (br - bl > 1) {
      const k = logs[br - bl - 1];
      m = minim(m, minim(macro[k][bl + 1], macro[k][br - 2 ** k]));
    }
    return euler[m];
  };
}

const validaMode = (mode) => {
  if (mode !== 'agregat' && mode !== 'directe') throw new TypeError('Mode: agregat o directe');
};

/**
 * El resultat i cada fitxa són immutables. Els Map/Set interns no s'exposen.
 * filtra() retorna ids de carta (mai còpies editables de les publicacions).
 */
export function creaArbreJerarquicUniversal(nodes = [], cartes = []) {
  if (!Array.isArray(nodes) || !Array.isArray(cartes)) throw new TypeError('Calen llistes de nodes i cartes');
  const index = new Map();
  const dades = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) throw new TypeError('Node no vàlid');
    const id = clau(node.id, 'node.id');
    if (index.has(id)) throw new TypeError(`Node duplicat: ${id}`);
    index.set(id, dades.length);
    dades.push({ id, nom: text(node.nom) || id, tipus: text(node.tipus) || 'carpeta',
      pareId: node.pareId == null ? null : clau(node.pareId, 'node.pareId') });
  }
  const n = dades.length;
  const fills = Array.from({ length: n + 1 }, () => []);
  const pares = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const p = dades[i].pareId === null ? n : index.get(dades[i].pareId);
    if (p === undefined) throw new TypeError(`Pare absent: ${dades[i].pareId}`);
    pares[i] = p;
    fills[p].push(i);
  }
  // DFS iteratiu: cap límit artificial de profunditat ni desbordament de pila.
  const ordre = [];
  const entrada = new Uint32Array(n);
  const eixida = new Uint32Array(n);
  const profunditat = new Uint32Array(n + 1);
  const primera = new Uint32Array(n + 1);
  const euler = [n];
  const fondaries = [0];
  const pila = [{ node: n, fill: 0 }];
  while (pila.length) {
    const marc = pila[pila.length - 1];
    if (marc.fill < fills[marc.node].length) {
      const i = fills[marc.node][marc.fill++];
      profunditat[i] = profunditat[marc.node] + 1;
      entrada[i] = ordre.length;
      ordre.push(i);
      primera[i] = euler.length;
      euler.push(i);
      fondaries.push(profunditat[i]);
      pila.push({ node: i, fill: 0 });
    } else {
      pila.pop();
      if (marc.node !== n) eixida[marc.node] = ordre.length;
      if (pila.length) {
        const p = pila[pila.length - 1].node;
        euler.push(p);
        fondaries.push(profunditat[p]);
      }
    }
  }
  // Cada node té un sol pare: els nodes que no arriben a l'arrel són un cicle.
  if (ordre.length !== n) throw new TypeError('Cicle en l’arbre jeràrquic');
  const perNode = Array.from({ length: n }, () => []);
  const idsCartes = new Set();
  for (const carta of cartes) {
    if (!carta || typeof carta !== 'object' || Array.isArray(carta)) throw new TypeError('Carta no vàlida');
    const id = text(carta.id);
    if (!id) throw new TypeError('carta.id: cal una cadena no buida');
    if (idsCartes.has(id)) throw new TypeError(`Carta duplicada: ${id}`);
    idsCartes.add(id);
    if (!Array.isArray(carta.nodes)) throw new TypeError('carta.nodes: cal una llista');
    const vistos = new Set();
    for (const etiqueta of carta.nodes) {
      const i = index.get(clau(etiqueta, 'carta.nodes'));
      if (i === undefined) throw new TypeError(`Etiqueta absent: ${String(etiqueta)}`);
      if (!vistos.has(i)) {
        vistos.add(i);
        perNode[i].push(id);
      }
    }
  }
  const lca = creaLca(euler, fondaries, primera);
  const deltes = new Float64Array(n + 1);
  const ultim = new Map();
  // Les assignacions d'una mateixa carta arriben en ordre DFS sense ordenar-les.
  for (const i of ordre) {
    for (const id of perNode[i]) {
      deltes[i]++;
      if (ultim.has(id)) deltes[lca(ultim.get(id), i)]--;
      ultim.set(id, i);
    }
  }
  for (let j = ordre.length - 1; j >= 0; j--) deltes[pares[ordre[j]]] += deltes[ordre[j]];
  const fitxes = dades.map((node, i) => Object.freeze({
    id: node.id, nom: node.nom, tipus: node.tipus, pareId: node.pareId,
    nivell: profunditat[i], fills: Object.freeze(fills[i].map((f) => dades[f].id)),
    directe: perNode[i].length, agregat: deltes[i]
  }));
  const troba = (id) => {
    if (typeof id !== 'string' || !text(id)) return undefined;
    return index.get(clau(id, 'id'));
  };
  return Object.freeze({
    nodes: Object.freeze(fitxes),
    arrels: Object.freeze(fills[n].map((i) => dades[i].id)),
    node(id) { return fitxes[troba(id)] || null; },
    compta(id, mode = 'agregat') {
      validaMode(mode);
      return fitxes[troba(id)]?.[mode] ?? 0;
    },
    filtra(id, mode = 'agregat') {
      validaMode(mode);
      const i = troba(id);
      if (i === undefined) return Object.freeze([]);
      if (mode === 'directe') return Object.freeze(perNode[i].slice());
      const resultat = new Set();
      for (let j = entrada[i]; j < eixida[i]; j++) {
        for (const cartaId of perNode[ordre[j]]) resultat.add(cartaId);
      }
      return Object.freeze(Array.from(resultat));
    }
  });
}

/**
 * Projecta el nomenclàtor proporcionat, sense xarxa ni llavors inventades.
 * Reutilitza les demarcacions i els slugs canònics; admet un cinqué nivell
 * opcional amb poble.paratges = [{ id, nom }]. Els ids interns porten tipus
 * (poble:alacant / demarcacio:alacant); un slug sense tipus també funciona quan
 * és inequívoc. Una assignació ambigua es rebutja, mai es tria per accident.
 */
export function creaArbreTerritorial(pobles = [], cartes = []) {
  if (!Array.isArray(pobles)) throw new TypeError('pobles: cal una llista');
  const nodes = [{ id: 'xarxa-de-pobles', nom: 'Xarxa de Pobles', tipus: 'xarxa' }];
  const demarcacions = new Set();
  for (const d of DEMARCACIONS) {
    demarcacions.add(d.id);
    nodes.push({ id: `demarcacio:${d.id}`, nom: d.etiqueta, pareId: 'xarxa-de-pobles', tipus: 'demarcacio' });
  }
  const comarques = new Map();
  for (const p of pobles) {
    if (!p || typeof p !== 'object') throw new TypeError('Poble no vàlid');
    const provincia = resolAliasTerritorial(p.provincia);
    const comarca = resolAliasTerritorial(p.comarca);
    const id = resolAliasTerritorial(p.id || p.slug || p.title || p.name);
    if (!demarcacions.has(provincia) || !comarca || !id) throw new TypeError('Poble sense territori canònic');
    if (comarques.has(comarca) && comarques.get(comarca) !== provincia) throw new TypeError('Comarca amb dues demarcacions');
    if (!comarques.has(comarca)) {
      comarques.set(comarca, provincia);
      nodes.push({ id: `comarca:${comarca}`, nom: titolGentDe(p.comarca), pareId: `demarcacio:${provincia}`, tipus: 'comarca' });
    }
    nodes.push({ id: `poble:${id}`, nom: titolGentDe(p.title || p.name || p.id), pareId: `comarca:${comarca}`, tipus: 'poble' });
    if (p.paratges != null && !Array.isArray(p.paratges)) throw new TypeError('paratges: cal una llista');
    for (const paratge of p.paratges || []) {
      const parId = resolAliasTerritorial(paratge?.id || paratge?.nom);
      if (!parId) throw new TypeError('Paratge sense id');
      // Un mateix nom de paratge pot existir legítimament en pobles diferents.
      nodes.push({ id: `paratge:${id}:${parId}`, nom: text(paratge.nom) || parId, pareId: `poble:${id}`, tipus: 'paratge' });
    }
  }
  const aliases = new Map();
  for (const node of nodes) {
    const tros = node.id.split(':');
    const curt = tros[tros.length - 1];
    aliases.set(curt, aliases.has(curt) && aliases.get(curt) !== node.id ? null : node.id);
  }
  const tradueix = (valor) => {
    if (typeof valor !== 'string') return valor;
    const id = text(valor);
    if (id.includes(':')) {
      const parts = id.split(':');
      if (!['poble', 'comarca', 'demarcacio', 'paratge'].includes(parts[0])) return id;
      return [parts[0], ...parts.slice(1).map(resolAliasTerritorial)].join(':');
    }
    const curt = resolAliasTerritorial(id);
    const resultat = aliases.get(curt);
    if (resultat === null) throw new TypeError(`Territori ambigu; indica el tipus: ${id}`);
    return resultat || curt;
  };
  if (!Array.isArray(cartes)) throw new TypeError('cartes: cal una llista');
  const classificades = cartes.map((c) => {
    if (!c || typeof c !== 'object' || !Array.isArray(c.nodes)) throw new TypeError('Carta no vàlida');
    return { id: c.id, nodes: c.nodes.map(tradueix) };
  });
  const arbre = creaArbreJerarquicUniversal(nodes, classificades);
  return Object.freeze({
    nodes: arbre.nodes, arrels: arbre.arrels,
    node(id) { return arbre.node(tradueix(id)); },
    compta(id, mode = 'agregat') { return arbre.compta(tradueix(id), mode); },
    filtra(id, mode = 'agregat') { return arbre.filtra(tradueix(id), mode); }
  });
}
