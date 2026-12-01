import { expect, test } from 'vitest';
import { buildPrintDocument } from './DocumentPrintPreview.jsx';

test('S6-RX: metadata hostil no congela la preparació d’impressió', () => {
  const title = '<'.repeat(32000);
  const start = performance.now();
  const html = buildPrintDocument({ title, subtitle: 'Sóc <b>de poble</b>', content: '<p>Cos</p>' });
  const ms = performance.now() - start;
  expect(ms).toBeLessThan(250);
  expect(html).toContain(`<title>${'&lt;'.repeat(32000)}</title>`);
  expect(html).toContain('<h2>Sóc de poble</h2>');
});

test.each(['', '<>', '<b>món</b>', '<tall', '<<b>x>y', null, 0, 'à<em>ç</em>ò'])('S6-RX: conserva la neteja exacta %s', title => {
  const expected = String(title || '').replace(/<[^>]*>/g, '');
  const html = buildPrintDocument({ title: `${title || ''}FI` });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  expect(doc.title).toBe(`${expected}FI`);
});
