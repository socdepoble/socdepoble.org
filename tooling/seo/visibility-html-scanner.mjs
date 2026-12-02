/** P-AUT03 bounded visibility model. No browser, script execution or network.
 * See GRAMMAR_P_AUT03 and LIMITS_HTML_VISIBILITY; unsupported syntax is not evidence.
 * Selectors are indexed single atoms: there is no rules × nodes/ancestors loop.
 */
export const LIMITS_HTML_VISIBILITY = Object.freeze({
  htmlBytes: 2097152,
  cssBytes: 262144,
  depth: 128,
  nodes: 50000,
  attrsPerNode: 64,
  attributeBytes: 8192,
  rules: 4096,
  selectors: 10000,
  selectorBytes: 128,
  declarations: 16384,
  classesPerNode: 64,
  classTokens: 100000,
  scripts: 512
});
export const GRAMMAR_P_AUT03 = Object.freeze({
  html: 'Balanced ordinary HTML subset; unique ASCII attribute names, quoted/unquoted values, strict comments and doctype html; raw script/style, inert template and balanced body noscript without active metadata/styles; no parser repair/foreign content/UA-dependent controls.',
  entities: 'HTML4 name subset plus apos/AMP/LT/GT/QUOT with HTML5 semicolon mappings; semicolons mandatory; numeric references include HTML replacement/C1 mapping. Script/style are never entity-decoded.',
  selectors: '*, ASCII tag, .ASCII-class, #ASCII-id; comma lists. Case-sensitive classes/IDs, ASCII-insensitive tags. No compounds/combinators/attributes/pseudo/escapes/at-rules.',
  properties: 'display, visibility, opacity, content-visibility only; inherit/initial/unset, !important, specificity and source order. Other declarations are unsupported.',
  whitespace: 'HTML/CSS syntax uses TAB LF FF CR SPACE only; text output retains V2 Unicode whitespace normalization.',
  scope: 'DOM text model, not geometry/layout/contrast. External CSS cannot certify author visibility.'
});
export class HtmlVisibilityError extends Error {
  constructor(code, offset = 0) {
    super(`P-AUT03: ${code} at offset ${offset}`);
    this.name = 'HtmlVisibilityError';
    this.code = code;
    this.offset = offset;
  }
}
const lowerAscii = s => s.replace(/[A-Z]/g, c => c.toLowerCase());
const WS = c => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';
const trim = s => {
  let a = 0,
    b = s.length;
  while (a < b && WS(s[a])) a++;
  while (b > a && WS(s[b - 1])) b--;
  return s.slice(a, b);
};
const alpha = c => !!c && /[A-Za-z]/.test(c),
  nameChar = c => !!c && /[A-Za-z0-9_-]/.test(c),
  attrChar = c => !!c && /[A-Za-z0-9_:.-]/.test(c);
const VOID = new Set(['base', 'br', 'hr', 'img', 'input', 'link', 'meta', 'wbr']);
const TAGS = new Set('html head body title base meta link script style template noscript main article section header footer nav aside address div p span a b strong i em u s small mark q cite abbr code pre blockquote br wbr hr img input button label form fieldset legend ul ol li dl dt dd h1 h2 h3 h4 h5 h6 time figure figcaption sup sub kbd samp var del ins'.split(' '));
const BLOCK = new Set('main article section header footer nav aside address div p pre blockquote ul ol li dl dt dd h1 h2 h3 h4 h5 h6 figure form fieldset hr'.split(' '));
const HEAD = new Set(['title', 'base', 'meta', 'link', 'script', 'style']);
const PROPERTIES = ['display', 'visibility', 'opacity', 'content-visibility'];
const DISPLAY = new Set('none block inline inline-block flex inline-flex grid inline-grid table inline-table table-row table-cell table-caption table-row-group table-header-group table-footer-group table-column table-column-group list-item contents flow-root'.split(' '));
export const HTML_ALLOWED_TAGS = Object.freeze([...TAGS]);
export const CSS_VISIBILITY_PROPERTIES = Object.freeze([...PROPERTIES]);
const C1 = new Map([[128, 8364], [130, 8218], [131, 402], [132, 8222], [133, 8230], [134, 8224], [135, 8225], [136, 710], [137, 8240], [138, 352], [139, 8249], [140, 338], [142, 381], [145, 8216], [146, 8217], [147, 8220], [148, 8221], [149, 8226], [150, 8211], [151, 8212], [152, 732], [153, 8482], [154, 353], [155, 8250], [156, 339], [158, 382], [159, 376]]);
const ENTITIES = Object.freeze({
  "AElig": 198,
  "AMP": 38,
  "Aacute": 193,
  "Acirc": 194,
  "Agrave": 192,
  "Alpha": 913,
  "Aring": 197,
  "Atilde": 195,
  "Auml": 196,
  "Beta": 914,
  "Ccedil": 199,
  "Chi": 935,
  "Dagger": 8225,
  "Delta": 916,
  "ETH": 208,
  "Eacute": 201,
  "Ecirc": 202,
  "Egrave": 200,
  "Epsilon": 917,
  "Eta": 919,
  "Euml": 203,
  "GT": 62,
  "Gamma": 915,
  "Iacute": 205,
  "Icirc": 206,
  "Igrave": 204,
  "Iota": 921,
  "Iuml": 207,
  "Kappa": 922,
  "LT": 60,
  "Lambda": 923,
  "Mu": 924,
  "Ntilde": 209,
  "Nu": 925,
  "OElig": 338,
  "Oacute": 211,
  "Ocirc": 212,
  "Ograve": 210,
  "Omega": 937,
  "Omicron": 927,
  "Oslash": 216,
  "Otilde": 213,
  "Ouml": 214,
  "Phi": 934,
  "Pi": 928,
  "Prime": 8243,
  "Psi": 936,
  "QUOT": 34,
  "Rho": 929,
  "Scaron": 352,
  "Sigma": 931,
  "THORN": 222,
  "Tau": 932,
  "Theta": 920,
  "Uacute": 218,
  "Ucirc": 219,
  "Ugrave": 217,
  "Upsilon": 933,
  "Uuml": 220,
  "Xi": 926,
  "Yacute": 221,
  "Yuml": 376,
  "Zeta": 918,
  "aacute": 225,
  "acirc": 226,
  "acute": 180,
  "aelig": 230,
  "agrave": 224,
  "alefsym": 8501,
  "alpha": 945,
  "amp": 38,
  "and": 8743,
  "ang": 8736,
  "apos": 39,
  "aring": 229,
  "asymp": 8776,
  "atilde": 227,
  "auml": 228,
  "bdquo": 8222,
  "beta": 946,
  "brvbar": 166,
  "bull": 8226,
  "cap": 8745,
  "ccedil": 231,
  "cedil": 184,
  "cent": 162,
  "chi": 967,
  "circ": 710,
  "clubs": 9827,
  "cong": 8773,
  "copy": 169,
  "crarr": 8629,
  "cup": 8746,
  "curren": 164,
  "dArr": 8659,
  "dagger": 8224,
  "darr": 8595,
  "deg": 176,
  "delta": 948,
  "diams": 9830,
  "divide": 247,
  "eacute": 233,
  "ecirc": 234,
  "egrave": 232,
  "empty": 8709,
  "emsp": 8195,
  "ensp": 8194,
  "epsilon": 949,
  "equiv": 8801,
  "eta": 951,
  "eth": 240,
  "euml": 235,
  "euro": 8364,
  "exist": 8707,
  "fnof": 402,
  "forall": 8704,
  "frac12": 189,
  "frac14": 188,
  "frac34": 190,
  "frasl": 8260,
  "gamma": 947,
  "ge": 8805,
  "gt": 62,
  "hArr": 8660,
  "harr": 8596,
  "hearts": 9829,
  "hellip": 8230,
  "iacute": 237,
  "icirc": 238,
  "iexcl": 161,
  "igrave": 236,
  "image": 8465,
  "infin": 8734,
  "int": 8747,
  "iota": 953,
  "iquest": 191,
  "isin": 8712,
  "iuml": 239,
  "kappa": 954,
  "lArr": 8656,
  "lambda": 955,
  "lang": 10216,
  "laquo": 171,
  "larr": 8592,
  "lceil": 8968,
  "ldquo": 8220,
  "le": 8804,
  "lfloor": 8970,
  "lowast": 8727,
  "loz": 9674,
  "lrm": 8206,
  "lsaquo": 8249,
  "lsquo": 8216,
  "lt": 60,
  "macr": 175,
  "mdash": 8212,
  "micro": 181,
  "middot": 183,
  "minus": 8722,
  "mu": 956,
  "nabla": 8711,
  "nbsp": 160,
  "ndash": 8211,
  "ne": 8800,
  "ni": 8715,
  "not": 172,
  "notin": 8713,
  "nsub": 8836,
  "ntilde": 241,
  "nu": 957,
  "oacute": 243,
  "ocirc": 244,
  "oelig": 339,
  "ograve": 242,
  "oline": 8254,
  "omega": 969,
  "omicron": 959,
  "oplus": 8853,
  "or": 8744,
  "ordf": 170,
  "ordm": 186,
  "oslash": 248,
  "otilde": 245,
  "otimes": 8855,
  "ouml": 246,
  "para": 182,
  "part": 8706,
  "permil": 8240,
  "perp": 8869,
  "phi": 966,
  "pi": 960,
  "piv": 982,
  "plusmn": 177,
  "pound": 163,
  "prime": 8242,
  "prod": 8719,
  "prop": 8733,
  "psi": 968,
  "quot": 34,
  "rArr": 8658,
  "radic": 8730,
  "rang": 10217,
  "raquo": 187,
  "rarr": 8594,
  "rceil": 8969,
  "rdquo": 8221,
  "real": 8476,
  "reg": 174,
  "rfloor": 8971,
  "rho": 961,
  "rlm": 8207,
  "rsaquo": 8250,
  "rsquo": 8217,
  "sbquo": 8218,
  "scaron": 353,
  "sdot": 8901,
  "sect": 167,
  "shy": 173,
  "sigma": 963,
  "sigmaf": 962,
  "sim": 8764,
  "spades": 9824,
  "sub": 8834,
  "sube": 8838,
  "sum": 8721,
  "sup": 8835,
  "sup1": 185,
  "sup2": 178,
  "sup3": 179,
  "supe": 8839,
  "szlig": 223,
  "tau": 964,
  "there4": 8756,
  "theta": 952,
  "thetasym": 977,
  "thinsp": 8201,
  "thorn": 254,
  "tilde": 732,
  "times": 215,
  "trade": 8482,
  "uArr": 8657,
  "uacute": 250,
  "uarr": 8593,
  "ucirc": 251,
  "ugrave": 249,
  "uml": 168,
  "upsih": 978,
  "upsilon": 965,
  "uuml": 252,
  "weierp": 8472,
  "xi": 958,
  "yacute": 253,
  "yen": 165,
  "yuml": 255,
  "zeta": 950,
  "zwj": 8205,
  "zwnj": 8204
});
function context(html, overrides) {
  const limits = {
    ...LIMITS_HTML_VISIBILITY
  };
  if (overrides !== undefined && overrides !== null && (typeof overrides !== 'object' || Array.isArray(overrides) || ![null, Object.prototype].includes(Object.getPrototypeOf(overrides)))) throw new HtmlVisibilityError('INVALID_LIMIT');
  for (const [k, v] of Object.entries(overrides || {})) {
    if (!Object.hasOwn(limits, k) || !Number.isSafeInteger(v) || v < 1 || v > limits[k]) throw new HtmlVisibilityError('INVALID_LIMIT');
    limits[k] = v;
  }
  const stats = {
    htmlBytes: Buffer.byteLength(html),
    cssBytes: 0,
    nodes: 0,
    rules: 0,
    selectors: 0,
    declarations: 0,
    classTokens: 0,
    operations: 0
  };
  if (stats.htmlBytes > limits.htmlBytes) throw new HtmlVisibilityError('HTML_SIZE_LIMIT');
  return {
    limits,
    stats,
    work(n = 1) {
      stats.operations += n;
      if (stats.operations > stats.htmlBytes * 64 + 1000000) throw new HtmlVisibilityError('OPERATION_LIMIT');
    },
    bound(key, value, at = 0) {
      if (value > limits[key]) throw new HtmlVisibilityError(key.toUpperCase() + '_LIMIT', at);
    }
  };
}
function decode(text, ctx, offset) {
  const parts = [];
  let start = 0,
    i = 0;
  while (i < text.length) {
    ctx.work();
    if (text[i] !== '&') {
      i++;
      continue;
    }
    parts.push(text.slice(start, i));
    const begin = i++;
    let j = i;
    while (j < text.length && j - i <= 40 && text[j] !== ';' && /[A-Za-z0-9#]/.test(text[j])) {
      j++;
      ctx.work();
    }
    if (text[j] !== ';') {
      if (text[i] === '#' || alpha(text[i])) throw new HtmlVisibilityError('ENTITY_SEMICOLON_OR_NAME', offset + begin);
      parts.push('&');
      start = i;
      continue;
    }
    const token = text.slice(i, j);
    let cp;
    if (token[0] === '#') {
      const hex = token[1] === 'x' || token[1] === 'X',
        digits = token.slice(hex ? 2 : 1);
      if (!digits || !(hex ? /^[0-9a-f]+$/i : /^[0-9]+$/).test(digits)) throw new HtmlVisibilityError('ENTITY_NUMERIC', offset + begin);
      cp = Number.parseInt(digits, hex ? 16 : 10);
      if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff || cp >= 0xd800 && cp <= 0xdfff) cp = 0xfffd;
      cp = C1.get(cp) ?? cp;
    } else {
      if (!Object.hasOwn(ENTITIES, token)) throw new HtmlVisibilityError('ENTITY_UNSUPPORTED', offset + begin);
      cp = ENTITIES[token];
    }
    parts.push(String.fromCodePoint(cp));
    i = j + 1;
    start = i;
  }
  parts.push(text.slice(start));
  return parts.join('');
}
function cssWithoutComments(text, ctx) {
  let i = 0,
    start = 0,
    quote = '',
    out = [];
  while (i < text.length) {
    ctx.work();
    const c = text[i];
    if (c === '\\') throw new HtmlVisibilityError('CSS_ESCAPE', i);
    if (quote) {
      if (c === quote) quote = '';
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      out.push(text.slice(start, i), ' ');
      const end = text.indexOf('*/', i + 2);
      if (end < 0) throw new HtmlVisibilityError('CSS_COMMENT_EOF', i);
      ctx.work(end - i);
      i = end + 2;
      start = i;
      continue;
    }
    i++;
  }
  if (quote) throw new HtmlVisibilityError('CSS_QUOTE_EOF', i);
  out.push(text.slice(start));
  return out.join('');
}
function splitOutside(text, separator, ctx) {
  const out = [];
  let start = 0,
    quote = '',
    depth = 0;
  for (let i = 0; i < text.length; i++) {
    ctx.work();
    const c = text[i];
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === '(' || c === '[') depth++;else if (c === ')' || c === ']') {
      if (!depth) throw new HtmlVisibilityError('CSS_BALANCE', i);
      depth--;
    } else if (c === separator && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  if (quote || depth) throw new HtmlVisibilityError('CSS_BALANCE', text.length);
  out.push(text.slice(start));
  return out;
}
function valueFor(property, value) {
  const v = value.toLowerCase();
  if (['inherit', 'initial', 'unset'].includes(v)) return v;
  if (property === 'display' && DISPLAY.has(v)) return v;
  if (property === 'visibility' && ['visible', 'hidden', 'collapse'].includes(v)) return v;
  if (property === 'content-visibility' && ['visible', 'hidden', 'auto'].includes(v)) return v;
  if (property === 'opacity' && /^[-+]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)%?$/.test(v) && v.length <= 32) {
    let n = Number(v.endsWith('%') ? v.slice(0, -1) : v);
    if (v.endsWith('%')) n /= 100;
    if (Number.isFinite(n)) return Math.min(1, Math.max(0, n));
  }
  throw new HtmlVisibilityError('CSS_VALUE_UNSUPPORTED');
}
function declarations(text, ctx) {
  const result = {};
  for (const raw of splitOutside(text, ';', ctx)) {
    const item = trim(raw);
    if (!item) continue;
    ctx.stats.declarations++;
    ctx.bound('declarations', ctx.stats.declarations);
    const colon = item.indexOf(':');
    if (colon < 1) throw new HtmlVisibilityError('CSS_DECLARATION');
    const property = trim(item.slice(0, colon)).toLowerCase();
    if (!PROPERTIES.includes(property)) throw new HtmlVisibilityError('CSS_PROPERTY_UNSUPPORTED');
    let value = trim(item.slice(colon + 1)),
      important = false;
    const priority = /![\t\n\f\r ]*important[\t\n\f\r ]*$/i.exec(value);
    if (priority) {
      important = true;
      value = trim(value.slice(0, priority.index));
    }
    const entry = {
      value: valueFor(property, value),
      important,
      order: ctx.stats.declarations
    };
    if (!result[property] || important || !result[property].important) result[property] = entry;
  }
  return result;
}
function atom(selector, ctx) {
  const s = trim(selector);
  ctx.bound('selectorBytes', Buffer.byteLength(s));
  if (s === '*') return {
    key: '*',
    specificity: 0
  };
  const prefix = s[0] === '.' || s[0] === '#' ? s[0] : '';
  const name = prefix ? s.slice(1) : s;
  if (!/^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(name)) throw new HtmlVisibilityError('CSS_SELECTOR_UNSUPPORTED');
  return {
    key: prefix ? prefix + name : 'tag:' + name.toLowerCase(),
    specificity: prefix === '#' ? 100 : prefix === '.' ? 10 : 1
  };
}
function better(a, b) {
  return !b || Number(a.important) > Number(b.important) || a.important === b.important && (a.specificity > b.specificity || a.specificity === b.specificity && a.order >= b.order);
}
function recordDiagnostic(list, code, offset = 0) {
  if (!list.some(item => item.code === code)) list.push({
    code,
    offset
  });
}
function stylesheets(blocks, ctx, diagnostics) {
  const map = new Map();
  for (const raw of blocks) {
    try {
      const css = cssWithoutComments(raw, ctx);
      let i = 0;
      while (i < css.length) {
        while (i < css.length && WS(css[i])) i++;
        if (i === css.length) break;
        if (css[i] === '@') throw new HtmlVisibilityError('CSS_AT_RULE_UNSUPPORTED', i);
        const start = i;
        while (i < css.length && css[i] !== '{') {
          if (css[i] === '}') throw new HtmlVisibilityError('CSS_RULE_BALANCE', i);
          i++;
          ctx.work();
        }
        if (i === css.length) throw new HtmlVisibilityError('CSS_RULE_EOF', i);
        const selectors = splitOutside(css.slice(start, i), ',', ctx);
        i++;
        const bodyStart = i;
        let quote = '';
        while (i < css.length) {
          ctx.work();
          if (quote) {
            if (css[i] === quote) quote = '';
          } else if (css[i] === '"' || css[i] === "'") quote = css[i];else if (css[i] === '{') throw new HtmlVisibilityError('CSS_NESTING_UNSUPPORTED', i);else if (css[i] === '}') break;
          i++;
        }
        if (i === css.length || quote) throw new HtmlVisibilityError('CSS_RULE_EOF', i);
        const body = declarations(css.slice(bodyStart, i++), ctx);
        ctx.stats.rules++;
        ctx.bound('rules', ctx.stats.rules);
        for (const s of selectors) {
          const a = atom(s, ctx);
          ctx.stats.selectors++;
          ctx.bound('selectors', ctx.stats.selectors);
          const current = map.get(a.key) || {};
          for (const property of PROPERTIES) {
            if (!body[property]) continue;
            const entry = {
              ...body[property],
              specificity: a.specificity
            };
            if (better(entry, current[property])) current[property] = entry;
          }
          map.set(a.key, current);
        }
      }
    } catch (error) {
      if (!(error instanceof HtmlVisibilityError) || error.code.endsWith('_LIMIT')) throw error;
      recordDiagnostic(diagnostics, error.code, error.offset);
    }
  }
  return map;
}
function rawEnd(html, lower, name, start, ctx) {
  let i = start;
  while (true) {
    const found = lower.indexOf('</' + name, i);
    if (found < 0) throw new HtmlVisibilityError('HTML_RAWTEXT_EOF', start);
    ctx.work(found - i + name.length + 2);
    const after = lower[found + name.length + 2];
    if (after === '>' || after === '/' || WS(after)) return found;
    i = found + name.length + 2;
  }
}
function parseHtml(html, ctx) {
  const lower = lowerAscii(html),
    nodes = [{
      tag: '#root',
      attrs: {},
      parent: -1,
      body: false,
      inert: false
    }, {
      tag: 'html',
      attrs: {},
      parent: 0,
      body: false,
      head: false,
      inert: false
    }, {
      tag: 'head',
      attrs: {},
      parent: 1,
      body: false,
      head: true,
      inert: false
    }, {
      tag: 'body',
      attrs: {},
      parent: 1,
      body: true,
      head: false,
      inert: false
    }],
    stack = [0],
    blocks = [],
    scripts = [],
    diagnostics = [];
  let i = 0,
    bodyStarted = false,
    bodyClosed = false,
    htmlSeen = false,
    headSeen = false,
    bodySeen = false,
    paragraphDepth = 0,
    headingDepth = 0,
    anchorDepth = 0,
    formDepth = 0,
    buttonDepth = 0,
    noscriptBoundary = null,
    teCosAmbContingut = false;
  ctx.stats.nodes = 3;
  ctx.bound('nodes', 3);
  const add = node => {
    ctx.stats.nodes++;
    ctx.bound('nodes', ctx.stats.nodes, i);
    nodes.push(node);
    return nodes.length - 1;
  };
  const text = (raw, start) => {
    if (!raw) return;
    let parentIndex = stack.at(-1);
    const decoded = decode(raw, ctx, start);
    if ([0, 1].includes(parentIndex)) {
      if (!bodyStarted && !decoded.trim()) return;
      parentIndex = 3;
    }
    const parent = nodes[parentIndex];
    if (noscriptBoundary !== null && i > noscriptBoundary) throw new HtmlVisibilityError('HTML_NOSCRIPT_BOUNDARY_UNSUPPORTED', noscriptBoundary);
    if (parent.head && decoded.trim()) throw new HtmlVisibilityError('HTML_HEAD_REPAIR_UNSUPPORTED', start);
    if (bodyClosed && decoded.trim()) throw new HtmlVisibilityError('HTML_AFTER_BODY', start);
    if (!parent.head && !parent.template && decoded.trim()) {
      bodyStarted = true;
      teCosAmbContingut = true;
    }
    add({
      text: decoded,
      parent: parentIndex,
      body: !parent.head && bodyStarted,
      inert: parent.inert
    });
  };
  while (i < html.length) {
    if (noscriptBoundary !== null && i > noscriptBoundary) throw new HtmlVisibilityError('HTML_NOSCRIPT_BOUNDARY_UNSUPPORTED', noscriptBoundary);
    ctx.work();
    if (html[i] !== '<') {
      const start = i;
      while (i < html.length && html[i] !== '<') {
        i++;
        ctx.work();
      }
      text(html.slice(start, i), start);
      continue;
    }
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      if (end < 0) throw new HtmlVisibilityError('HTML_COMMENT_EOF', i);
      const content = html.slice(i + 4, end);
      if (content.includes('--!>') || content.includes('<!--') || content.startsWith('>') || content.startsWith('->')) throw new HtmlVisibilityError('HTML_COMMENT_UNSUPPORTED', i);
      ctx.work(end - i);
      i = end + 3;
      continue;
    }
    if (lower.startsWith('<!doctype', i)) {
      const end = html.indexOf('>', i + 9);
      if (end < 0 || !/^<!doctype[\t\n\f\r ]+html[\t\n\f\r ]*>$/i.test(html.slice(i, end + 1))) throw new HtmlVisibilityError('HTML_DOCTYPE_UNSUPPORTED', i);
      i = end + 1;
      continue;
    }
    const start = i++;
    const closing = html[i] === '/';
    if (closing) i++;
    const nameStart = i;
    if (!alpha(html[i])) throw new HtmlVisibilityError('HTML_TAG_UNSUPPORTED', start);
    while (nameChar(html[i])) {
      i++;
      ctx.work();
    }
    const tag = html.slice(nameStart, i).toLowerCase();
    if (!TAGS.has(tag) || i < html.length && !WS(html[i]) && html[i] !== '>' && html[i] !== '/') throw new HtmlVisibilityError('HTML_TAG_UNSUPPORTED', start);
    while (WS(html[i])) i++;
    if (closing) {
      if (html[i] !== '>') throw new HtmlVisibilityError('HTML_CLOSE_UNSUPPORTED', i);
      i++;
      if (stack.length === 1 || nodes[stack.at(-1)].tag !== tag) throw new HtmlVisibilityError('HTML_UNBALANCED_CLOSE', start);
      stack.pop();
      if (tag === 'p') paragraphDepth--;
      if (tag === 'a') anchorDepth--;
      if (tag === 'form') formDepth--;
      if (tag === 'button') buttonDepth--;
      if (tag === 'noscript') {
        if (start !== noscriptBoundary) throw new HtmlVisibilityError('HTML_NOSCRIPT_BOUNDARY_UNSUPPORTED', start);
        noscriptBoundary = null;
      }
      if (/^h[1-6]$/.test(tag)) headingDepth--;
      if (tag === 'body') bodyClosed = true;
      continue;
    }
    const attrs = Object.create(null);
    let count = 0,
      selfClosing = false;
    while (i < html.length && html[i] !== '>') {
      if (html[i] === '/' && html[i + 1] === '>') {
        selfClosing = true;
        i++;
        break;
      }
      const astart = i;
      if (!alpha(html[i]) && html[i] !== '_' && html[i] !== ':') throw new HtmlVisibilityError('HTML_ATTRIBUTE_UNSUPPORTED', i);
      while (attrChar(html[i])) {
        i++;
        ctx.work();
      }
      const name = html.slice(astart, i).toLowerCase();
      if (Object.hasOwn(attrs, name)) throw new HtmlVisibilityError('HTML_DUPLICATE_ATTRIBUTE', astart);
      count++;
      ctx.bound('attrsPerNode', count, astart);
      while (WS(html[i])) i++;
      let value = '';
      if (html[i] === '=') {
        i++;
        while (WS(html[i])) i++;
        const quote = html[i];
        let vstart;
        if (quote === '"' || quote === "'") {
          vstart = ++i;
          while (i < html.length && html[i] !== quote) {
            i++;
            ctx.work();
          }
          if (i === html.length) throw new HtmlVisibilityError('HTML_ATTRIBUTE_QUOTE_EOF', vstart);
          value = html.slice(vstart, i++);
        } else {
          vstart = i;
          while (i < html.length && !WS(html[i]) && html[i] !== '>') {
            if (/[<"'`=]/.test(html[i])) throw new HtmlVisibilityError('HTML_ATTRIBUTE_VALUE_UNSUPPORTED', i);
            i++;
            ctx.work();
          }
          if (i === vstart) throw new HtmlVisibilityError('HTML_ATTRIBUTE_VALUE_UNSUPPORTED', i);
          value = html.slice(vstart, i);
        }
        ctx.bound('attributeBytes', Buffer.byteLength(value), vstart);
        value = decode(value, ctx, vstart);
        if (i < html.length && !WS(html[i]) && html[i] !== '>' && !(html[i] === '/' && html[i + 1] === '>')) throw new HtmlVisibilityError('HTML_ATTRIBUTE_SEPARATOR', i);
      }
      attrs[name] = value;
      while (WS(html[i])) i++;
    }
    if (html[i] !== '>') throw new HtmlVisibilityError('HTML_TAG_EOF', start);
    i++;
    if (selfClosing && !VOID.has(tag)) throw new HtmlVisibilityError('HTML_SELF_CLOSE_UNSUPPORTED', start);
    if (bodyClosed) throw new HtmlVisibilityError('HTML_AFTER_BODY', start);
    let parentIndex = stack.at(-1);
    if (['html', 'head', 'body'].includes(tag)) {
      if (![0, 1].includes(parentIndex)) throw new HtmlVisibilityError('HTML_WRAPPER_REPAIR_UNSUPPORTED', start);
      const index = tag === 'html' ? 1 : tag === 'head' ? 2 : 3;
      if (tag === 'html') {
        if (htmlSeen || headSeen || bodySeen || bodyStarted || nodes.length > 4) throw new HtmlVisibilityError('HTML_WRAPPER_REPAIR_UNSUPPORTED', start);
        htmlSeen = true;
      }
      if (tag === 'head') {
        if (headSeen || bodyStarted) throw new HtmlVisibilityError('HTML_HEAD_REPAIR_UNSUPPORTED', start);
        headSeen = true;
      }
      if (tag === 'body') {
        if (bodySeen) throw new HtmlVisibilityError('HTML_BODY_REPAIR_UNSUPPORTED', start);
        bodySeen = true;
        bodyStarted = true;
      }
      nodes[index].attrs = attrs;
      if (attrs.style) {
        ctx.stats.cssBytes += Buffer.byteLength(attrs.style);
        ctx.bound('cssBytes', ctx.stats.cssBytes, start);
      }
      stack.push(index);
      ctx.bound('depth', stack.length - 1, start);
      continue;
    }
    if ([0, 1].includes(parentIndex)) parentIndex = !bodyStarted && HEAD.has(tag) ? 2 : 3;
    const parent = nodes[parentIndex];
    if (tag === 'noscript') {
      if (parent.noscript) throw new HtmlVisibilityError('HTML_NOSCRIPT_NESTED_UNSUPPORTED', start);
      noscriptBoundary = rawEnd(html, lower, 'noscript', i, ctx);
    }
    if (noscriptBoundary !== null && i > noscriptBoundary) throw new HtmlVisibilityError('HTML_NOSCRIPT_BOUNDARY_UNSUPPORTED', noscriptBoundary);
    if (parent.head && !HEAD.has(tag)) throw new HtmlVisibilityError('HTML_HEAD_REPAIR_UNSUPPORTED', start);
    if (paragraphDepth && BLOCK.has(tag) || headingDepth && /^h[1-6]$/.test(tag) || tag === 'a' && anchorDepth || tag === 'form' && formDepth || tag === 'button' && buttonDepth) throw new HtmlVisibilityError('HTML_IMPLICIT_CLOSE_UNSUPPORTED', start);
    if (tag === 'li' && !['ul', 'ol'].includes(parent.tag) || ['dt', 'dd'].includes(tag) && parent.tag !== 'dl') throw new HtmlVisibilityError('HTML_PARENT_UNSUPPORTED', start);
    const head = parent.head,
      template = parent.template || tag === 'template',
      noscript = parent.noscript || tag === 'noscript',
      inert = template || noscript;
    if (noscript && ['script', 'style', 'link', 'meta', 'base', 'title'].includes(tag)) throw new HtmlVisibilityError('HTML_NOSCRIPT_ACTIVE_UNSUPPORTED', start);
    if (!head) bodyStarted = true;
    const body = !head && bodyStarted;
    if (body && !template && ['main', 'article', 'h1', 'p'].includes(tag)) teCosAmbContingut = true;
    const index = add({
      tag,
      attrs,
      parent: parentIndex,
      head,
      body,
      inert,
      template,
      noscript
    });
    if (tag === 'link' && !inert && trim(attrs.rel || '').toLowerCase().split(/[\t\n\f\r ]+/).includes('stylesheet')) recordDiagnostic(diagnostics, 'CSS_EXTERNAL_STYLESHEET', start);
    if (attrs.style && !inert) {
      ctx.stats.cssBytes += Buffer.byteLength(attrs.style);
      ctx.bound('cssBytes', ctx.stats.cssBytes, start);
    }
    if (tag === 'script' || tag === 'style' || tag === 'title') {
      const end = rawEnd(html, lower, tag, i, ctx),
        raw = html.slice(i, end);
      if (tag === 'script' && (raw.includes('<!--') || lowerAscii(raw).includes('<script'))) throw new HtmlVisibilityError('HTML_SCRIPT_ESCAPED_UNSUPPORTED', start);
      if (tag === 'style' && !inert && (attrs.type && trim(attrs.type).toLowerCase() !== 'text/css' || attrs.media && trim(attrs.media).toLowerCase() !== 'all' || attrs.title || Object.hasOwn(attrs, 'disabled'))) recordDiagnostic(diagnostics, 'CSS_STYLE_ATTRIBUTES_UNSUPPORTED', start);
      if (tag === 'style' && !inert) {
        ctx.stats.cssBytes += Buffer.byteLength(raw);
        ctx.bound('cssBytes', ctx.stats.cssBytes, start);
        blocks.push(raw);
      }
      if (tag === 'script' && !inert && trim(attrs.type || '').toLowerCase().split(';')[0] === 'application/ld+json') {
        scripts.push(raw);
        ctx.bound('scripts', scripts.length, start);
      }
      if (body && !template && raw.trim()) teCosAmbContingut = true;
      i = end;
      stack.push(index);
      ctx.bound('depth', stack.length - 1, start);
      continue;
    }
    if (!VOID.has(tag)) {
      stack.push(index);
      ctx.bound('depth', stack.length - 1, start);
      if (tag === 'p') paragraphDepth++;
      if (tag === 'a') anchorDepth++;
      if (tag === 'form') formDepth++;
      if (tag === 'button') buttonDepth++;
      if (/^h[1-6]$/.test(tag)) headingDepth++;
    }
  }
  if (stack.length !== 1) throw new HtmlVisibilityError('HTML_UNCLOSED_ELEMENT', html.length);
  return {
    nodes,
    blocks,
    scripts,
    diagnostics,
    teCosAmbContingut
  };
}
function classTokens(text, ctx) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    while (WS(text[i])) i++;
    const start = i;
    while (i < text.length && !WS(text[i])) {
      i++;
      ctx.work();
    }
    if (i > start) {
      out.push(text.slice(start, i));
      ctx.stats.classTokens++;
      ctx.bound('classTokens', ctx.stats.classTokens);
      ctx.bound('classesPerNode', out.length);
    }
  }
  return out;
}
function render(parsed, map, ctx) {
  const frames = [{
      blocked: false,
      visibility: 'visible',
      display: 'inline',
      opacity: 1,
      'content-visibility': 'visible'
    }],
    parts = [];
  for (let i = 1; i < parsed.nodes.length; i++) {
    const node = parsed.nodes[i],
      parent = frames[node.parent];
    ctx.work();
    if (Object.hasOwn(node, 'text')) {
      if (node.body && !node.inert && !parent.blocked && parent.visibility === 'visible') parts.push(node.text);
      frames[i] = parent;
      continue;
    }
    const keys = ['*', 'tag:' + node.tag, ...classTokens(node.attrs.class || '', ctx).map(x => '.' + x)];
    if (node.attrs.id) keys.push('#' + node.attrs.id);
    const winner = {};
    for (const key of keys) {
      const rules = map.get(key);
      if (!rules) continue;
      for (const p of PROPERTIES) {
        ctx.work();
        if (rules[p] && better(rules[p], winner[p])) winner[p] = rules[p];
      }
    }
    if (node.attrs.style && !node.inert) {
      try {
        const inline = declarations(cssWithoutComments(node.attrs.style, ctx), ctx);
        for (const p of PROPERTIES) {
          if (!inline[p]) continue;
          const entry = {
            ...inline[p],
            specificity: 1000
          };
          if (better(entry, winner[p])) winner[p] = entry;
        }
      } catch (error) {
        if (!(error instanceof HtmlVisibilityError) || error.code.endsWith('_LIMIT')) throw error;
        recordDiagnostic(parsed.diagnostics, error.code, error.offset);
      }
    }
    const frame = {
      blocked: parent.blocked || node.head || node.inert || ['title', 'script', 'style', 'head'].includes(node.tag) || Object.hasOwn(node.attrs, 'hidden') || trim(node.attrs['aria-hidden'] || '').toLowerCase() === 'true',
      visibility: parent.visibility,
      display: 'inline',
      opacity: 1,
      'content-visibility': 'visible'
    };
    for (const p of PROPERTIES) {
      const v = winner[p]?.value;
      if (v === undefined) continue;
      frame[p] = v === 'inherit' || p === 'visibility' && v === 'unset' ? parent[p] : v === 'initial' || v === 'unset' ? p === 'visibility' ? 'visible' : p === 'opacity' ? 1 : p === 'display' ? 'inline' : 'visible' : v;
    }
    frame.blocked = frame.blocked || frame.display === 'none' || frame.opacity === 0 || frame['content-visibility'] === 'hidden';
    frames[i] = frame;
  }
  return parts.join(' ').replace(/\s+/gu, ' ').trim();
}
export function scanHtmlVisibility(value, {
  limits
} = {}) {
  const html = String(value ?? '');
  if (html.includes('\0') || !html.isWellFormed()) throw new HtmlVisibilityError('HTML_UNICODE_UNSUPPORTED');
  const ctx = context(html, limits),
    parsed = parseHtml(html, ctx),
    map = stylesheets(parsed.blocks, ctx, parsed.diagnostics),
    textVisible = render(parsed, map, ctx);
  return {
    textVisible,
    scripts: parsed.scripts,
    teCosAmbContingut: parsed.teCosAmbContingut,
    visibilityDiagnostics: parsed.diagnostics,
    stats: ctx.stats,
    grammar: 'P-AUT03.atomic.v1'
  };
}
