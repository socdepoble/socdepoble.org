import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const catalog = JSON.parse(read('tooling/lib/tellado-cataleg-r32_14.json'));
const maps = catalog.mapesComarcalsLocals;
function auditSvg(bytes) {
  const text = bytes.toString();
  assert.doesNotMatch(text, /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i);
  const dom = new JSDOM(text, { contentType: 'image/svg+xml' });
  const doc = dom.window.document;
  assert.equal(doc.documentElement.localName, 'svg');
  assert.equal(doc.querySelector('parsererror'), null);
  assert.ok(Number(doc.documentElement.getAttribute('width')) > 0);
  assert.ok(Number(doc.documentElement.getAttribute('height')) > 0);
  for (const node of doc.querySelectorAll('*')) {
    assert.ok(!['script', 'foreignobject', 'image', 'iframe', 'audio', 'video', 'animate', 'set'].includes(node.localName.toLowerCase()));
    for (const attr of node.attributes) {
      assert.ok(!attr.localName.toLowerCase().startsWith('on'));
      if (attr.localName === 'href') assert.ok(attr.value.startsWith('#'));
      assert.ok(!attr.value.toLowerCase().includes('@import'));
      for (const match of attr.value.matchAll(/url\(([^)]*)\)/gi)) assert.match(match[1], /^#[a-zA-Z0-9_-]+$/);
    }
    if (node.localName === 'style') assert.fail('CSS blocks require a separate resource audit');
  }
  assert.ok(doc.querySelectorAll('path').length > 20);
  dom.window.close();
}
test('5 originals SVG exactes segellats amb llicència i inventari Tellado', () => {
  assert.deepEqual(maps.actius.map(x => x.slug), ['el-comtat', 'l-alacanti', 'l-alcoia', 'la-marina-alta', 'la-marina-baixa']);
  assert.equal(maps.sha256, hash(read(maps.fontRevisada)));
  assert.equal(catalog.signatures.length, 41, 'cap excepció runtime afegida');
  for (const item of maps.actius) {
    const bytes = read(item.cami), license = read(`${item.cami}.license`).toString();
    assert.equal(hash(bytes), item.sha256); assert.equal(bytes.length, item.bytes);
    assert.equal(item.spdx, 'CC-BY-SA-2.5'); assert.equal(item.autor, 'Joan M. Borràs (ebrenc)');
    assert.ok(license.includes('SPDX-FileCopyrightText: 2007 Joan M. Borràs (ebrenc)'));
    assert.ok(license.includes('SPDX-License-Identifier: CC-BY-SA-2.5'));
    for (const literal of [item.fontUrl, item.originalUrl, item.sha256, 'Changes: none']) assert.ok(license.includes(literal));
    auditSvg(bytes);
  }
});
test('auditor SVG rebutja recursos externs, codi, CSS i entitats', () => {
  const original = read(maps.actius[0].cami).toString();
  const envelope = body => original.replace('</svg>', `${body}</svg>`);
  for (const body of ['<script/>', '<foreignObject/>', '<image href="https://evil.test/x"/>', '<path onload="alert(1)"/>', '<use href="https://evil.test/x"/>', '<path fill="url(https://evil.test/x)"/>', '<style>@import "https://evil.test/x";</style>']) {
    assert.throws(() => auditSvg(Buffer.from(envelope(body))));
  }
  assert.throws(() => auditSvg(Buffer.from('<!DOCTYPE svg SYSTEM "https://evil.test/dtd">' + envelope(''))));
});
test('la ruta segueix diferida i només referencia SVG del paquet per carregar mapes', () => {
  const page = read(maps.fontRevisada).toString();
  assert.equal(page.includes('Special:FilePath'), false);
  assert.equal((page.match(/src: '\/assets\/comarques\/[a-z-]+\.svg'/g) || []).length, 5);
  assert.equal(page.includes('heroImage={mapaActivat ? mapaComarcal.src : undefined}'), true);
  const app = read('src/app/App.jsx').toString();
  assert.ok(app.includes("const PaginaComarca = lazyRoute(() => import('../sections/pobles/PaginaComarca.jsx'));"));
});
