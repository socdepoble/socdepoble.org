// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test, expect } from 'vitest';
import { inspectPublicJsx, PUBLIC_SURFACES, DEFERRED_SURFACES } from '../tooling/gates/zero-vanitat.mjs';
import CA from '../src/config/idiomes/ca.js';
import ES from '../src/config/idiomes/es.js';
import EN from '../src/config/idiomes/en.js';
import EU from '../src/config/idiomes/eu.js';
import GL from '../src/config/idiomes/gl.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dictionaries = { ca: CA, es: ES, en: EN, eu: EU, gl: GL };
const inspect = source => inspectPublicJsx(source, { dictionaries });

describe('IDEA-469 M4-A · AST de superfícies públiques amb controls observables', () => {
  test.each(PUBLIC_SURFACES)('%s no declara gest/comptador de vanitat', filename => {
    const result = inspectPublicJsx(fs.readFileSync(path.join(root, filename), 'utf8'), { filename, dictionaries });
    expect(result.deferred).toEqual([]);
    expect(result.findings).toEqual([]);
  });
  const mutants = [
    ['comptador textual sense marcador', `<span>{42} M'agrades</span>`],
    ['mutant real X1', `<><button type="button" aria-label="M agrada">M'agrada 42</button><UniversalCard title="Nota" /></>`],
    ['sinònim castellà', '<button>Me gusta</button>'],
    ['sinònim anglès', '<button>Like</button>'],
    ['sinònim gallec', '<button>Gústame</button>'],
    ['sinònim basc', '<button>Atsegin dut</button>'],
    ['SVG ocult', '<button><svg className="lucide lucide-heart" aria-hidden="true" /></button>'],
    ['alias import real', 'import { Heart as Icona } from "lucide-react"; const C=()=> <button><Icona/></button>;'],
    ['icona namespace', 'import * as Icons from "lucide-react"; const C=()=> <button><Icons.ThumbsUp/></button>;'],
    ['rol de botó', '<div role="button" aria-label="Likes"/>'],
    ['input de reacció', '<input type="checkbox" aria-label="Like"/>'],
    ['input value', '<input type="button" value="M’agrada"/>'],
    ['text dividit entre nodes', '<button>{"M"}<span>’agrada</span></button>'],
    ['text concatenat', '<button>{"M" + "’agrada"}</button>'],
    ['fallback tradueix', '<button>{tradueix(t,["arbitrary","M’agrada"])}</button>'],
    ['declaració constant', 'const label="M’agrada";const C=()=> <button aria-label={label}/>;'],
    ['comptador accessible', '<output aria-label="Likes" aria-valuenow={n}>{n}</output>'],
    ['comptador marcador', '<span className="likes-count">{n}</span>'],
    ['comptador data', '<span data-like-count={n}>{n}</span>'],
    ['callback explícit', '<button onClick={()=>toggleLike()}>+</button>'],
    ['prop antiga reintroduïda', '<UniversalCard showLike likesCount={n}/>'],
    ['glif en component de botó', '<Boto>👍🏽</Boto>'],
    ['branca condicional', '<button>{active ? "Unlike" : "Like"}</button>'],
  ];
  test.each(mutants)('REBUTJA AST %s', (_name, source) => expect(inspect(source).findings.length).toBeGreaterThan(0));
  test('la mateixa clau arbitrària traduïda a reacció en qualsevol de les5llengües es detecta', () => {
    for (const language of Object.keys(dictionaries)) {
      const ds = Object.fromEntries(Object.keys(dictionaries).map(l => [l, { custom: l === language ? 'M’agrada' : 'Obri' }]));
      const r = inspectPublicJsx('<button aria-label={t("custom")}/>', { dictionaries: ds });
      expect(r.translationKeys).toEqual(['custom']); expect(r.findings.length).toBeGreaterThan(0);
    }
  });
  test.each([
    '<p>M’agrada la vida rural: likes-count és un nom.</p>',
    '<input type="text" value="M’agrada"/>',
    '<UniversalCard labels={[{text:"M’agrada",className:"sdp-badge-tag"}]}/>',
    '<li className="sp-card-label"><a className="sp-card-label" href="/etiqueta/m-agrada">M’agrada</a></li>',
    '<button className="sdp-classificacio-pindola" aria-haspopup="dialog">M’agrada</button>',
    '<UniversalCard showLike={false}/>',
    '/* <button>Like</button> */ const policy="M’agrada";const C=()=> <p>Política documentada</p>;',
    '<button>Connectar</button>'
  ])('PRESERVA prosa/taxonomia/edició %s', source => expect(inspect(source).findings).toEqual([]));
  test.each(Object.entries(DEFERRED_SURFACES))('%s es declara fora de veredicte automàtic, mai APTE inventat', (filename, reason) => {
    const result = inspectPublicJsx(fs.readFileSync(path.join(root, filename), 'utf8'), { filename, dictionaries });
    expect(result.findings).toEqual([]); expect(result.deferred).toEqual([{ reason }]);
    expect(result.coverage).toBe('outside_automated_verdict');
  });
  test('dues funcions amb label diferent no comparteixen binding', () => {
    const source = `function Card(){const label="M'agrada";return <button>{label}</button>} function Other(){const label='Categoria';return <span>{label}</span>}`;
    expect(inspect(source).findings.some(f => f.reason === 'JSX_REACTION_ACTION_NAME')).toBe(true);
  });
  test('un icon local que ombregja la importació no és un cor', () => {
    const source = `import {Heart as Icon} from 'lucide-react'; function Card(){const Icon=()=> <span>Categoria</span>;return <button><Icon/></button>}`;
    expect(inspect(source).findings).toEqual([]);
  });
  test('paràmetre local label no pren la constant d’una altra funció', () => {
    const source = `const label="M'agrada"; function Card(label){return <button>{label}</button>}`;
    expect(inspect(source).findings).toEqual([]);
  });
  test('una assignació posterior en el mateix scope conserva totes les alternatives', () => {
    const source = `function Card(){let label="Categoria";label="M'agrada";return <button>{label}</button>}`;
    expect(inspect(source).findings.length).toBeGreaterThan(0);
  });
  test('font invàlida no dóna un fals verd', () => expect(() => inspect('<button')).toThrow());
});
