/* Lectura estàtica del subset Groovy generat: mai executa Gradle.
   El mascarat compartit prové de preflight.mjs (targetSdkAndroid). El mode
   estricte conserva posicions de literals i rebutja entrades incompletes. */
export function lexicGradle(text, { estricte = false } = {}) {
  const font = String(text ?? ''), parts = [], cadenes = [];
  let i = 0;
  while (i < font.length) {
    const inici = i;
    if (font.startsWith('//', i)) {
      while (i < font.length && font[i] !== '\n') i++;
    } else if (font.startsWith('/*', i)) {
      const fi = font.indexOf('*/', i + 2);
      if (fi < 0 && estricte) return null;
      i = fi < 0 ? font.length : fi + 2;
    } else if (font[i] === "'" || font[i] === '"') {
      const q = font[i], delimitador = font.startsWith(q.repeat(3), i) ? q.repeat(3) : q;
      i += delimitador.length;
      let tancada = false;
      while (i < font.length) {
        if (font[i] === '\\') { i = Math.min(font.length, i + 2); continue; }
        if (font.startsWith(delimitador, i)) { i += delimitador.length; tancada = true; break; }
        if (estricte && delimitador.length === 1 && /[\r\n]/.test(font[i])) return null;
        i++;
      }
      if (!tancada && estricte) return null;
      cadenes.push({ inici, fi: i, delimitador, text: font.slice(inici + delimitador.length, i - (tancada ? delimitador.length : 0)) });
    } else if (estricte && font[i] === '\\') {
      // No interpreta escapes Unicode ni continuacions de codi Groovy.
      return null;
    } else if (font[i] === '/') {
      // Slashy, dollar-slashy o divisió: fora del subset, no és evidència.
      return null;
    } else { parts.push(font[i++]); continue; }
    parts.push(font.slice(inici, i).replace(/[^\n]/g, ' '));
  }
  return { codi: parts.join(''), cadenes };
}

/* Mateix resultat que el lector anterior de targetSdk, incloent el mode
   tolerant de comentaris/cadenes incomplets. No amplia eixa evidència. */
export function codiGradle(text) {
  return lexicGradle(text)?.codi ?? null;
}

export function blocGradle(codi, nom) {
  if (typeof codi !== 'string') return null;
  const troballes = [...codi.matchAll(new RegExp(`\\b${nom}\\s*\\{`, 'g'))];
  if (troballes.length !== 1) return null;
  const inici = troballes[0].index + troballes[0][0].length;
  let profunditat = 1;
  for (let i = inici; i < codi.length; i++) {
    if (codi[i] === '{') profunditat++;
    if (codi[i] === '}' && --profunditat === 0) return { codi: codi.slice(inici, i), inici: troballes[0].index, fi: i + 1 };
  }
  return null;
}

function equilibrat(codi) {
  const pila = [], parelles = { ')': '(', ']': '[', '}': '{' };
  for (const c of codi) {
    if ('([{'.includes(c)) pila.push(c);
    else if (Object.hasOwn(parelles, c) && pila.pop() !== parelles[c]) return false;
  }
  return pila.length === 0;
}

function profunditat(codi) {
  return (codi.match(/\{/g) ?? []).length - (codi.match(/\}/g) ?? []).length;
}

function declaracioArrel(codi, inici) {
  const abans = codi.slice(0, inici);
  const limit = Math.max(abans.lastIndexOf('\n'), abans.lastIndexOf(';')) + 1;
  return profunditat(abans) === 0 && /^\s*$/.test(abans.slice(limit));
}

function controlArrel(codi) {
  return [...codi.matchAll(/\b(?:if|for|while|switch|try|catch|do|else)\b/g)]
    .some((trobat) => profunditat(codi.slice(0, trobat.index)) === 0);
}

/* Grammar tancada del defaultConfig generat que sabem llegir. No s'accepta
   una instrucció només perquè no continga un nom de versió conegut. */
function declaracionsGenerades(codi, offset, cadenes, aapt = false) {
  const resultat = new Map();
  const tipus = aapt
    ? { ignoreAssetsPattern: 'string' }
    : { applicationId: 'string', minSdkVersion: 'sdk', minSdk: 'sdk', targetSdkVersion: 'sdk', targetSdk: 'sdk',
        versionCode: 'build', versionName: 'string', testInstrumentationRunner: 'string', aaptOptions: 'block' };
  let i = 0;
  while (i < codi.length) {
    while (i < codi.length && /[\s;]/.test(codi[i])) i++;
    if (i === codi.length) break;
    const nom = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(codi.slice(i));
    if (!nom || !Object.hasOwn(tipus, nom[0]) || resultat.has(nom[0])) return null;
    const camp = nom[0], tipusCamp = tipus[camp];
    if (tipusCamp === 'block') {
      const bloc = blocGradle(codi, camp);
      if (bloc === null || bloc.inici !== i) return null;
      const iniciCos = codi.indexOf('{', i) + 1;
      const intern = declaracionsGenerades(bloc.codi, offset + iniciCos, cadenes, true);
      if (intern === null) return null;
      resultat.set(camp, intern);
      i = bloc.fi;
      continue;
    }
    const iniciValor = i + camp.length;
    const resta = codi.slice(iniciValor), limit = resta.search(/[;\n]/);
    const fiValor = limit < 0 ? codi.length : iniciValor + limit;
    const valor = codi.slice(iniciValor, fiValor);
    if (tipusCamp === 'string') {
      const valors = cadenes.filter((c) => c.inici >= offset + iniciValor && c.fi <= offset + fiValor);
      if (valors.length !== 1) return null;
      const cadena = valors[0];
      if (!/^\s*(?:=\s*)?$/.test(codi.slice(iniciValor, cadena.inici - offset))
          || !/^\s*$/.test(codi.slice(cadena.fi - offset, fiValor))) return null;
      if (cadena.delimitador.length !== 1 || !cadena.text || /[\\\r\n]/.test(cadena.text)) return null;
      if (cadena.delimitador === '"' && cadena.text.includes('$')) return null;
      resultat.set(camp, cadena.text);
    } else {
      const literal = /^\s*(?:=\s*)?([1-9]\d*)\s*$/.exec(valor);
      if (literal && Number.isSafeInteger(Number(literal[1]))) resultat.set(camp, literal[1]);
      else if (tipusCamp === 'sdk' && /^\s*(?:=\s*)?rootProject\.ext\.[a-zA-Z_][a-zA-Z0-9_]*\s*$/.test(valor)) resultat.set(camp, valor.trim());
      else return null;
    }
    i = fiValor;
  }
  if ((resultat.has('minSdk') && resultat.has('minSdkVersion')) || (resultat.has('targetSdk') && resultat.has('targetSdkVersion'))) return null;
  return resultat;
}

/** Només literals directes únics a android/defaultConfig. No resol plugins,
 * applies ni compilació; flavors, hooks i sobreescriptures conegudes es refusen.
 * Davant qualsevol ambigüitat retorna tots dos camps null: el caller ja para. */
export function versioGradleActiva(text) {
  const buit = { build: null, versio: null };
  const lexic = lexicGradle(text, { estricte: true });
  if (lexic === null || !equilibrat(lexic.codi)) return buit;
  const app = lexic.codi;
  if (/\b(?:productFlavors|applicationVariants|androidComponents|afterEvaluate|versionNameSuffix|versionCodeOverride|setVersionCode|setVersionName)\b/.test(app)) return buit;
  const android = blocGradle(app, 'android');
  if (android === null || !declaracioArrel(app, android.inici) || controlArrel(app.slice(0, android.inici))) return buit;
  const foraAndroid = app.slice(0, android.inici) + app.slice(android.fi);
  if (/\b(?:android|defaultConfig|versionCode|versionName)\b/.test(foraAndroid)) return buit;
  const config = blocGradle(android.codi, 'defaultConfig');
  if (config === null || !declaracioArrel(android.codi, config.inici)) return buit;
  const foraConfig = android.codi.slice(0, config.inici) + android.codi.slice(config.fi);
  if (/\b(?:defaultConfig|versionCode|versionName)\b/.test(foraConfig) || controlArrel(foraConfig)) return buit;
  const iniciAndroid = app.indexOf('{', android.inici) + 1;
  const iniciConfig = iniciAndroid + android.codi.indexOf('{', config.inici) + 1;
  const declaracions = declaracionsGenerades(config.codi, iniciConfig, lexic.cadenes);
  return declaracions?.has('versionCode') && declaracions.has('versionName')
    ? { build: declaracions.get('versionCode'), versio: declaracions.get('versionName') } : buit;
}
