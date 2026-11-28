/* v1.2.28 · C3 (IDEA-403) · El model pur del directori viu de /perfil: rutes canòniques úniques, tipus real
   (kind), sense la IAIA, sense duplicats per ruta, filtres de tipus i consulta plegada, i textos en 5 llengües. */
import { expect, test } from 'vitest';
import {
  FILTRES_DEL_DIRECTORI, TEXTOS_DIRECTORI_GENT, entradaDOrganitzacio, entradaDePersona, entradesDelDirectori,
  filtraDirectori, filtreAmbPersones, filtreDelDirectori, rutaDeLEntrada, textosDelDirectoriGent
} from './directoriGentModel.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';

test('ruta canònica única: les identitats del Mestre per la neta, la resta per la família i la clau pública', () => {
  expect(rutaDeLEntrada({ tipus: 'entitat', id: 'socdepoble', slug: 'socdepoble', kind: 'company' })).toBe('/socdepoble');
  expect(rutaDeLEntrada({ tipus: 'grup', id: 'rentonar', slug: 'rentonar', kind: 'group' })).toBe('/rentonar');
  expect(rutaDeLEntrada({ tipus: 'persona', id: '0001' })).toBe('/javillinares');
  expect(rutaDeLEntrada({ tipus: 'persona', id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4' })).toBe('/javillinares');
  expect(rutaDeLEntrada({ tipus: 'entitat', id: 'x1', slug: 'forn', kind: 'company' })).toBe('/empresa/forn');
  expect(rutaDeLEntrada({ tipus: 'entitat', id: 'x2', slug: 'ajuntament-sella', kind: 'city_hall' })).toBe('/ajuntament/ajuntament-sella');
  /* Un slug reservat per una identitat del paquet no és la clau d'una altra fitxa: va pel seu id. */
  expect(rutaDeLEntrada({ tipus: 'entitat', id: 'intrusa', slug: 'socdepoble', kind: 'company' })).toBe('/empresa/intrusa');
});

test('entrades: el tipus real de la fila, cap entrada sense id o nom, i mai la IAIA', () => {
  expect(entradaDOrganitzacio({ id: 'g', name: 'Colla', kind: 'group' })).toMatchObject({ tipus: 'grup', kind: 'group' });
  expect(entradaDOrganitzacio({ id: 'a', name: 'Ajuntament', kind: 'city_hall' })).toMatchObject({ tipus: 'entitat', kind: 'city_hall' });
  expect(entradaDOrganitzacio({ id: 'z', name: 'Rara', kind: 'altra' })).toMatchObject({ kind: 'entity' });
  expect(entradaDOrganitzacio({ id: '', name: 'Sense id' })).toBeNull();
  expect(entradaDOrganitzacio({ id: 'n', name: '  ' })).toBeNull();
  /* El DTO neutral de CX-2 (nom, avatar, poble, creat), mai les columnes crues de la RPC. */
  expect(entradaDePersona({ id: IAIA_ID, nom: 'IAIA MarIA' })).toBeNull();
  expect(entradaDePersona({ id: 'p', full_name: 'Pepa', town_name: 'Sella' })).toBeNull();
  expect(entradaDePersona({ id: 'p', nom: 'Pepa', poble: 'Sella', creat: '2026-11-01T00:00:00Z' })).toMatchObject({ tipus: 'persona', poble: 'Sella', ruta: '/gent/p', fila: { created_at: '2026-11-01T00:00:00Z' } });
});

test('entradesDelDirectori: organitzacions i després persones, sense duplicats per ruta canònica ni per clau', () => {
  const entrades = entradesDelDirectori(
    [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', kind: 'company' }, { id: 'socdepoble', name: 'Còpia', kind: 'company' }],
    [{ id: '0001', nom: 'Javi Llinares' }, { id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4', nom: 'Javi remot' }, { id: 'p', nom: 'Pepa' }]
  );
  expect(entrades.map((e) => e.nom)).toEqual(['Sóc de Poble', 'Javi Llinares', 'Pepa']);
  expect(entradesDelDirectori(null, undefined)).toEqual([]);
});

test('filtres de tipus i consulta plegada (accents, majúscules, punt volat)', () => {
  const entrades = entradesDelDirectori(
    [{ id: 'f', name: 'Forn', kind: 'company', description: 'Pa de llenya' }, { id: 'g', name: 'Colla', kind: 'group' },
      { id: 'a', name: 'Ajuntament de Sella', kind: 'city_hall', town_name: 'Sella' }, { id: 'e', name: 'Associació', kind: 'entity' }],
    [{ id: 'p', nom: 'Pepa Col·lell', poble: 'Benilloba' }]
  );
  const noms = (opcions) => filtraDirectori(entrades, opcions).map((e) => e.nom);
  expect(noms({ filtre: 'persona' })).toEqual(['Pepa Col·lell']);
  expect(noms({ filtre: 'entitat' })).toEqual(['Forn', 'Colla', 'Ajuntament de Sella', 'Associació']);
  expect(noms({ filtre: 'empresa' })).toEqual(['Forn']);
  expect(noms({ filtre: 'grup' })).toEqual(['Colla']);
  expect(noms({ filtre: 'ajuntament' })).toEqual(['Ajuntament de Sella']);
  expect(noms({ consulta: 'LLENYA' })).toEqual(['Forn']);
  expect(noms({ consulta: 'associacio' })).toEqual(['Associació']);
  expect(noms({ consulta: 'collell' })).toEqual(['Pepa Col·lell']);
  expect(noms({ consulta: 'sella ajuntament' })).toEqual(['Ajuntament de Sella']);
});

test('filtreDelDirectori accepta els àlies de la subnavegació i torna «tots» per a la resta', () => {
  expect(FILTRES_DEL_DIRECTORI).toEqual(['tots', 'persona', 'entitat', 'grup', 'empresa', 'ajuntament']);
  expect(['persona', 'gent', 'Persones', 'entitat', 'Entitats', 'grups', 'empreses', 'ajuntaments', '', null, 'ia', 'invalid']
    .map(filtreDelDirectori)).toEqual(['persona', 'persona', 'persona', 'entitat', 'entitat', 'grup', 'empresa', 'ajuntament', 'tots', 'tots', 'tots', 'tots']);
  expect(['tots', 'persona'].every(filtreAmbPersones)).toBe(true);
  expect(['entitat', 'grup', 'empresa', 'ajuntament'].some(filtreAmbPersones)).toBe(false);
});

test('textos en les 5 llengües, amb les mateixes claus; una llengua que no es servix, en valencià', () => {
  const claus = Object.keys(TEXTOS_DIRECTORI_GENT.ca).sort();
  for (const codi of ['es', 'en', 'eu', 'gl']) {
    expect(Object.keys(TEXTOS_DIRECTORI_GENT[codi]).sort(), codi).toEqual(claus);
    expect(Object.keys(TEXTOS_DIRECTORI_GENT[codi].tipus).sort(), codi).toEqual(['city_hall', 'company', 'entity', 'group']);
  }
  expect(textosDelDirectoriGent('fr')).toBe(TEXTOS_DIRECTORI_GENT.ca);
  expect(textosDelDirectoriGent('es-ES')).toBe(TEXTOS_DIRECTORI_GENT.es);
  expect(JSON.stringify(TEXTOS_DIRECTORI_GENT)).not.toMatch(/masia/i);
});
