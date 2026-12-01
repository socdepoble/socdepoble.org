/** Lexical preflight for the generated CapApp-SPM and Groovy Gradle profile.
 * Does not execute, compile or resolve either DSL. Unsupported lexical forms fail closed.
 * Comments and string contents are tokens, never code. Strings containing // remain intact. */
const NAME = 'CapawesomeCapacitorLiveUpdate';
const PROJECT = ':capawesome-capacitor-live-update';
const SPM_PATH = '../../../node_modules/@capawesome/capacitor-live-update';
const GRADLE_PATH = '../node_modules/@capawesome/capacitor-live-update/android';
const OPEN = new Map([['(', ')'], ['[', ']'], ['{', '}']]);
const CLOSE = new Set(OPEN.values());
const is = (token, value) => token?.value === value && token?.kind !== 'string';
const stringIs = (tokens, value) => tokens?.length === 1 && tokens[0].kind === 'string' && tokens[0].value === value;
function lex(text, language) {
 if (typeof text !== 'string' || text.length > 1024 * 1024) return null;
 const tokens = []; let i = 0;
 const add = (kind, value) => tokens.push({kind, value});
 while (i < text.length) {
  if (tokens.length > 50000) return null;
  const c = text[i], next = text[i + 1];
  if (c === '\r' || c === '\n') { if (c === '\r' && next === '\n') i++; add('newline', '\n'); i++; continue; }
  if (/\s/.test(c)) { i++; continue; }
  if (c === '/' && next === '/') { i += 2; while (i < text.length && !/[\r\n]/.test(text[i])) i++; continue; }
  if (c === '/' && next === '*') {
   let depth = 1; i += 2;
   while (i < text.length && depth) {
    if (text[i] === '/' && text[i + 1] === '*') { if (language !== 'swift') return null; depth++; i += 2; }
    else if (text[i] === '*' && text[i + 1] === '/') { depth--; i += 2; }
    else { if (/[\r\n]/.test(text[i])) add('newline', '\n'); i++; }
   }
   if (depth) return null; continue;
  }
  if (c === '"' || c === "'") {
   if (language === 'swift' && c !== '"' || text.slice(i, i + 3) === c.repeat(3)) return null;
   const quote = c; let value = '', closed = false; i++;
   while (i < text.length) {
    const ch = text[i++];
    if (ch === quote) { closed = true; break; }
    if (/[\r\n]/.test(ch)) return null;
    if (ch === '\\') {
     const escaped = text[i++], values = {'\\':'\\', '"':'"', "'":"'", n:'\n', r:'\r', t:'\t'};
     if (!Object.hasOwn(values, escaped)) return null; value += values[escaped];
    } else value += ch;
   }
   if (!closed || language === 'groovy' && quote === '"' && /\$/.test(value)) return null;
   add('string', value); continue;
  }
  if (/[A-Za-z_$]/.test(c)) { const start = i++; while (i < text.length && /[A-Za-z0-9_$]/.test(text[i])) i++; add('identifier', text.slice(start, i)); continue; }
  // No slashy/raw/multiline strings, interpolation or conditional compilation in this profile.
  if (c === '/' || c === '`' || c === '#') return null;
  add('punctuation', c); i++;
 }
 const stack = [];
 for (const token of tokens) {
  if (token.kind === 'string') continue;
  if (OPEN.has(token.value)) stack.push(OPEN.get(token.value));
  else if (CLOSE.has(token.value) && stack.pop() !== token.value) return null;
 }
 return stack.length ? null : tokens;
}
const compact = tokens => tokens.filter(t => t.kind !== 'newline');
function endOf(tokens, start) {
 const close = OPEN.get(tokens[start]?.value); if (!close) return -1;
 let depth = 0;
 for (let i = start; i < tokens.length; i++) {
  if (tokens[i].kind === 'string') continue;
  if (tokens[i].value === tokens[start].value) depth++;
  else if (tokens[i].value === close && --depth === 0) return i;
 }
 return -1;
}
function split(tokens, separator = ',') {
 const parts = []; let start = 0, depth = 0;
 for (let i = 0; i < tokens.length; i++) {
  const token = tokens[i]; if (token.kind === 'string') continue;
  if (OPEN.has(token.value)) depth++;
  else if (CLOSE.has(token.value)) depth--;
  else if (!depth && token.value === separator) { parts.push(tokens.slice(start, i)); start = i + 1; }
 }
 if (start < tokens.length) parts.push(tokens.slice(start));
 return parts;
}
function args(tokens) {
 if (!is(tokens[0], '(') || endOf(tokens, 0) !== tokens.length - 1) return null;
 const result = new Map();
 for (const part of split(tokens.slice(1, -1))) {
  if (part.length < 3 || part[0].kind !== 'identifier' || !is(part[1], ':') || result.has(part[0].value)) return null;
  result.set(part[0].value, part.slice(2));
 }
 return result;
}
function array(tokens) {
 return tokens && is(tokens[0], '[') && endOf(tokens, 0) === tokens.length - 1 ? split(tokens.slice(1, -1)) : null;
}
function call(tokens, name) {
 return is(tokens?.[0], '.') && is(tokens?.[1], name) ? args(tokens.slice(2)) : null;
}
function swift(text) {
 const raw = lex(text, 'swift'); if (!raw) return {valid:false, present:false, supported:false};
 const tokens = compact(raw); let packageArgs = null, count = 0, depth = 0, binding = -1, bindingEnd = -1;
 for (let i = 0; i < tokens.length; i++) {
  const token = tokens[i]; if (token.kind === 'string') continue;
  if (!depth && ['let','package','=','Package','('].every((v,n) => is(tokens[i+n],v))) {
   const end = endOf(tokens, i+4); packageArgs = args(tokens.slice(i+4,end+1)); count++; binding = i+1; bindingEnd = end;
  }
  if (OPEN.has(token.value)) depth++; else if (CLOSE.has(token.value)) depth--;
 }
 const outsideBinding = tokens.some((t,i) => is(t,'package') && (i < binding || i > bindingEnd));
 if (outsideBinding || count !== 1 || !packageArgs || !stringIs(packageArgs.get('name'),'CapApp-SPM')) return {valid:false,present:false,supported:false};
 const dependencies = array(packageArgs.get('dependencies')), targets = array(packageArgs.get('targets'));
 if (!dependencies || !targets) return {valid:false,present:false,supported:false};
 const packages = dependencies.map(t => call(t,'package')).filter(Boolean);
 const related = packages.filter(a => stringIs(a.get('name'),NAME) || stringIs(a.get('path'),SPM_PATH));
 const matchingTargets = targets.map(t => call(t,'target')).filter(a => a && stringIs(a.get('name'),'CapApp-SPM'));
 const products = matchingTargets.flatMap(a => (array(a.get('dependencies')) ?? []).map(t => call(t,'product')).filter(Boolean));
 const relatedProducts = products.filter(a => stringIs(a.get('name'),NAME) || stringIs(a.get('package'),NAME));
 const valid = related.length === 1 && stringIs(related[0].get('name'),NAME) && stringIs(related[0].get('path'),SPM_PATH)
  && matchingTargets.length === 1 && relatedProducts.length === 1 && stringIs(relatedProducts[0].get('name'),NAME) && stringIs(relatedProducts[0].get('package'),NAME);
 return {valid,present:related.length>0 || relatedProducts.length>0,supported:true};
}
const trim = tokens => { let a=0,b=tokens.length;while(tokens[a]?.kind==='newline')a++;while(b>a&&tokens[b-1].kind==='newline')b--;return tokens.slice(a,b); };
function statements(tokens) {
 const output = []; let depth = 0, start = 0;
 for (let i = 0; i < tokens.length; i++) {
  const t = tokens[i]; if (t.kind === 'string') continue;
  if (OPEN.has(t.value)) depth++; else if (CLOSE.has(t.value)) depth--;
  if (!depth && (t.kind === 'newline' || t.value === ';')) { const part=trim(tokens.slice(start,i));if(part.length)output.push(part);start=i+1; }
 }
 const tail=trim(tokens.slice(start));if(tail.length)output.push(tail);return output;
}
const pattern = (tokens, values) => tokens.length === values.length && values.every((v,n) => typeof v === 'string' ? is(tokens[n],v) : tokens[n].kind === 'string' && tokens[n].value === v.string);
function groovy(settings, build) {
 const a=lex(settings,'groovy'),b=lex(build,'groovy');if(!a||!b)return {valid:false,present:false,supported:false};
 const settingStatements=statements(a),buildStatements=statements(b);
 const includes=settingStatements.filter(t=>is(t[0],'include')&&t.some(x=>x.kind==='string'&&x.value===PROJECT));
 const assignments=settingStatements.filter(t=>is(t[0],'project')&&is(t[1],'(')&&t[2]?.kind==='string'&&(t[2].value===PROJECT||t.some(x=>x.kind==='string'&&x.value===GRADLE_PATH)));
 const includeGood=includes.length===1&&pattern(includes[0],['include',{string:PROJECT}]);
 const assignmentGood=assignments.length===1&&pattern(assignments[0],['project','(',{string:PROJECT},')','.','projectDir','=','new','File','(',{string:GRADLE_PATH},')']);
 const blocks=buildStatements.filter(t=>is(t[0],'dependencies')&&is(t[1],'{')&&endOf(t,1)===t.length-1);
 const implementations=blocks.flatMap(t=>statements(t.slice(2,-1))).filter(t=>is(t[0],'implementation')&&is(t[1],'project')&&is(t[2],'(')&&t[3]?.kind==='string'&&t[3].value===PROJECT);
 const implementationGood=implementations.length===1&&pattern(implementations[0],['implementation','project','(',{string:PROJECT},')']);
 return {valid:includeGood&&assignmentGood&&blocks.length===1&&implementationGood,present:includes.length>0||assignments.length>0||implementations.length>0,supported:true};
}
export function grafOtaGenerat({spm,gradleSettings,gradleBuild}={}) {
 const ios=swift(spm),android=groovy(gradleSettings,gradleBuild);
 return {natiu:{ios:ios.valid,android:android.valid},algunNatiu:ios.present||android.present,suportat:{ios:ios.supported,android:android.supported}};
}
