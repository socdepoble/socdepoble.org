/** IDEA-469 + e_e66212a7: cards/pages rejection guard, never a chat/message/emoji-selector censor. Test-only. */
const CONTROL = 'button,a[href],input[type="button"],input[type="submit"],input[type="reset"],input[type="checkbox"],input[type="radio"],[role="button"],[role="switch"],[role="menuitem"],[role="checkbox"],[role="radio"]';
const SYMBOL = /[❤♥♡❣👍👎💖💗💓💘💙💚💛💜🤍🖤💕💞💝💟💔🧡🤎🩷🩵🩶🫶]/u;
const SYMBOLS = /[❤♥♡❣👍👎💖💗💓💘💙💚💛💜🤍🖤💕💞💝💟💔🧡🤎🩷🩵🩶🫶]/gu;
const LIKE_LABEL = /^(?:\d+[\s.,+]*)?(?:unlike\b|likes?\b|liked\b|(?:no\s+)?m[ '\s]*agrad(?:a|es|en)\b|me\s+gustan?\b|g[uú]stame\b|gogoko\b|atsegin\b)/iu;
const LIKE_MARKER = /(?:^|[\s_:/#-])(?:likes?|unlike)(?:$|[\s_:/#-])|(?:^|\W)(?:likeCount|likesCount|countLikes|toggleLike|onLike)(?:$|\W)/iu;
const ICON = /^(?:(?:lucide|fa|icon)[_-])?(?:heart(?:[-_](?:fill|filled|outline))?|thumbs?[-_]?(?:up|down))$/iu;
const COUNT_MARKER = /^(?:likes?[-_]count|count[-_]likes?|likes?Count)$/iu;
const FORMATTED_COUNT = /^[+-]?\d+(?:[., '\s]\d+)*(?:\s*(?:[kmbt]|mil|mils|milions?|millions?))?\+?$/iu;
const normalized = value => String(value ?? '').normalize('NFKC').replace(/[’‘´`ʼ]/gu, "'")
  .replace(/[\uFE0E\uFE0F\u200D\p{Emoji_Modifier}]/gu, '').replace(/\s+/gu, ' ').trim();
const onlyApprovalAndNumber = value => {
  const text = normalized(value);
  return SYMBOL.test(text) && text.replace(SYMBOLS, '').replace(/[\d\s.,+]/gu, '') === '';
};
const countValue = value => FORMATTED_COUNT.test(normalized(value));
const exactTextCounter = value => {
  const number = "[0-9]+(?:[., '\\s][0-9]+)*(?:\\s*[kKmM])?";
  const label = "(?:likes?|m[ '\\s]*agrad(?:a|es|en)|me\\s+gustan?|g[uú]stames?|atsegin|gogoko)";
  return new RegExp(`^(?:${number}\\s+${label}|${label}\\s*:?\\s+${number})$`, 'iu').test(normalized(value));
};
function closestWithin(node, selector, within) {
  for (let current = node; current && within(current); current = current.parentElement) {
    if (current.matches(selector)) return current;
  }
  return null;
}
function iconIdentity(node) {
  const attributes = ['class', 'data-icon', 'data-lucide', 'href', 'xlink:href', 'src'];
  if (node.matches?.('svg,img,use,i,[role="img"]')) attributes.push('aria-label', 'title', 'alt');
  return attributes.some(name => normalized(node.getAttribute?.(name)).split(/[\s/:#]+/u)
    .some(token => ICON.test(token.replace(/\.(?:svg|png|webp|gif)(?:\?.*)?$/iu, ''))));
}
function accessibleNames(node, idTables, within) {
  const names = ['aria-label', 'title', 'alt'].map(name => node.getAttribute(name));
  if (node.localName === 'input' && ['button', 'submit', 'reset'].includes(node.type)) names.push(node.value);
  names.push(...Array.from(node.labels ?? []).filter(within).map(label => label.textContent));
  const tree = node.getRootNode?.();
  const ids = (node.getAttribute('aria-labelledby') ?? '').split(/\s+/u).filter(Boolean);
  names.push(ids.map(id => idTables.get(tree)?.get(id)?.textContent ?? '').join(' '));
  return names.filter(Boolean).map(normalized);
}
function classificationNameOnly(node, within) {
  // Verified caller contracts: UniversalCard labels; Botonera's dialog opener; DialegValors' saved selection.
  // This classifies only the name of this exact control. It never exempts a subtree, icon or public count.
  if (node.matches('a.sp-card-label') && closestWithin(node, 'li.sp-card-label', within)
    && [null, 'link'].includes(node.getAttribute('role')) && !node.hasAttribute('aria-pressed') && !node.hasAttribute('data-action')) return true;
  if (node.matches('button.sdp-classificacio-pindola[aria-haspopup="dialog"]')) return true;
  return node.matches('input[type="checkbox"]') && Boolean(closestWithin(node, 'li.sdp-classificacio-dialeg__fila', within)
    && closestWithin(node, 'ul.sdp-classificacio-dialeg__llista', within) && closestWithin(node, 'dialog,[role="dialog"]', within));
}
function publicCounterNear(node, within) {
  let context = node;
  for (let depth = 0; context && within(context) && depth <= 3; depth += 1, context = context.parentElement) {
    const counters = context.matches?.('output,[aria-valuenow],[data-like-count],[data-likes-count]') ? [context] : [];
    counters.push(...context.querySelectorAll('output,[aria-valuenow],[data-like-count],[data-likes-count]'));
    if (counters.some(counter => countValue(counter.getAttribute('aria-valuenow')) || countValue(counter.textContent))) return true;
  }
  return false;
}
/** Checks the supplied rendered subtree and open shadow roots; no container or exception attribute grants a bypass. */
export function findLikeAffordances(root) {
  if (!root?.querySelectorAll) throw new TypeError('ZERO_LIKES requires an actual DOM root');
  const nodes = [], seen = new Set(), violations = [], evidence = new Set();
  const visit = tree => {
    for (const node of [tree, ...tree.querySelectorAll('*')]) {
      if (node.nodeType !== 1 || seen.has(node)) continue;
      seen.add(node); nodes.push(node); if (node.shadowRoot) visit(node.shadowRoot);
    }
  };
  visit(root);
  const within = node => seen.has(node), idTables = new WeakMap();
  for (const node of nodes) {
    const tree = node.getRootNode();
    if (!idTables.has(tree)) idTables.set(tree, new Map());
    const id = node.getAttribute('id'), table = idTables.get(tree);
    if (id && !table.has(id)) table.set(id, node);
  }
  const report = (node, reason, value) => {
    const identity = `${nodes.indexOf(node)}:${reason}`;
    if (evidence.has(identity)) return;
    evidence.add(identity);
    violations.push({ reason, tag: node.localName, evidence: normalized(value).slice(0, 180) });
  };
  for (const node of nodes) {
    const names = accessibleNames(node, idTables, within);
    const marker = ['id', 'class', 'data-action', 'data-testid', 'data-like-count', 'data-likes-count']
      .flatMap(name => node.hasAttribute(name) ? [name, node.getAttribute(name)] : []).join(' ');
    const numericValue = countValue(node.textContent) || countValue(node.getAttribute('aria-valuenow'));
    const explicitCount = ['class', 'id'].some(attribute => (node.getAttribute(attribute) ?? '').split(/\s+/u).some(token => COUNT_MARKER.test(token)));
    const namedCount = numericValue && names.some(name => LIKE_LABEL.test(name));
    const publicCount = explicitCount || node.hasAttribute('data-like-count') || node.hasAttribute('data-likes-count')
      || LIKE_MARKER.test(marker) && numericValue || namedCount;
    const labelControl = closestWithin(node, 'a.sp-card-label,button.sdp-classificacio-pindola', within);
    const classificationText = labelControl && classificationNameOnly(labelControl, within) && !node.matches('output,[aria-valuenow],[data-like-count],[data-likes-count]');
    if (!classificationText && node.matches('span,output,div') && exactTextCounter(node.textContent)) report(node, 'EXACT_TEXT_PUBLIC_REACTION_COUNTER', node.textContent);
    if (publicCount || LIKE_MARKER.test(marker) && node.matches(CONTROL) && !classificationNameOnly(node, within)) {
      report(node, 'LIKE_ACTION_MARKER_OR_PUBLIC_COUNTER', marker);
    }
    if (node.matches(CONTROL)) {
      for (const name of [...names, normalized(node.textContent)]) {
        if (LIKE_LABEL.test(name) && (!classificationNameOnly(node, within) || publicCounterNear(node, within))) report(node, 'LIKE_REACTION_ACTION_NAME', name);
        if (SYMBOL.test(name)) report(node, 'HEART_OR_THUMB_REACTION_CONTROL', name);
      }
    }
    if (onlyApprovalAndNumber(node.textContent) && /\d/u.test(node.textContent)) report(node, 'HEART_OR_THUMB_PUBLIC_COUNTER', node.textContent);
    if (iconIdentity(node)) {
      const label = closestWithin(node, 'label', within);
      const control = closestWithin(node, CONTROL, within) || (label?.control && within(label.control) ? label.control : null);
      if (control) report(control, 'HEART_OR_THUMB_ICON_REACTION', node.outerHTML);
      let parent = node.parentElement;
      for (let depth = 0; parent && within(parent) && depth < 3; depth += 1, parent = parent.parentElement) {
        if (/^[\d\s.,+]+$/u.test(parent.textContent) && /\d/u.test(parent.textContent)) report(parent, 'HEART_OR_THUMB_ICON_COUNTER', parent.textContent);
      }
    }
  }
  return violations;
}
export function assertNoLikeAffordances(root) {
  const violations = findLikeAffordances(root);
  if (violations.length) throw new Error(`ZERO_LIKES: forbidden reaction affordance ${JSON.stringify(violations)}`);
}
