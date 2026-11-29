import { afterEach, describe, expect, it } from 'vitest';
import {
  CATEGORIES_MUR_INICIALS,
  CATEGORIES_SISTEMA_INICIALS,
  CATEGORIA_CALENDARI_CANONICA,
  CATEGORIA_CATALEGS_CANONICA,
  CATEGORIA_MERCAT_CANONICA,
  CATEGORIA_MUR_CANONICA,
  CATEGORIA_POBLES_CANONICA,
  CATEGORIA_SISTEMA_CANONICA,
  FORMATS_CATEGORIES_SISTEMA,
  NOMS_CATEGORIES_SISTEMA_12,
  _reiniciaFontUnicaTaxonomia,
  afigCategoriaUsuari,
  afigEtiquetaUsuari,
  alternaCategoriesSistema,
  alternaEtiquetesSistema,
  categoriesMarePerIdioma,
  etiquetesVivesDelSistema,
  pindolaCategoriaMare,
  pindolaCategoriaSistema,
  pindolaEtiquetaComuna,
} from './fontUnicaTaxonomia.js';
import { NOM_NATURA_PATRIMONI_5L, NOM_TIC_5L, projectaLabelsV27 } from './projeccioTaxonomiaV27.js';
import { capturaTaxonomiaPagina } from './taxonomiaPagina.js';
import { categoriesSistemaPerPublicar } from '../../utils/publicacioSistema.js';

describe('Bloc G-N2 · Sanejament Taxonòmic i Font Única (IDEA-452/453/455)', () => {
  afterEach(() => {
    _reiniciaFontUnicaTaxonomia();
  });

  it('exposa les 12 categories canòniques de sistema i les píndoles localitzades en 5 llengües', () => {
    expect(NOMS_CATEGORIES_SISTEMA_12).toHaveLength(12);
    expect(NOMS_CATEGORIES_SISTEMA_12).toContain(CATEGORIA_SISTEMA_CANONICA);
    expect(NOMS_CATEGORIES_SISTEMA_12).toContain(CATEGORIA_MUR_CANONICA);
    expect(NOMS_CATEGORIES_SISTEMA_12).toContain(CATEGORIA_MERCAT_CANONICA);
    expect(NOMS_CATEGORIES_SISTEMA_12).toContain(CATEGORIA_CALENDARI_CANONICA);
    expect(NOMS_CATEGORIES_SISTEMA_12).toContain(CATEGORIA_CATALEGS_CANONICA);
    expect(CATEGORIA_POBLES_CANONICA).toBe('Pobles');
    expect(FORMATS_CATEGORIES_SISTEMA).toEqual(['Vídeo', 'PDF']);
    expect(CATEGORIES_SISTEMA_INICIALS).toEqual(['Sistema']);
    expect(CATEGORIES_MUR_INICIALS).toEqual(['Mur']);

    for (const lang of ['ca', 'es', 'en', 'eu', 'gl']) {
      const mares = categoriesMarePerIdioma(lang);
      expect(mares).toHaveLength(2);
      expect(mares[0].nom).toBe(NOM_NATURA_PATRIMONI_5L[lang]);
      expect(mares[1].nom).toBe(NOM_TIC_5L[lang]);

      const pMare = pindolaCategoriaMare('natura-patrimoni', { idioma: lang, href: '/categoria/natura-i-patrimoni' });
      expect(pMare.className).toBe('sdp-badge-category');
      expect(pMare.text).toBe(NOM_NATURA_PATRIMONI_5L[lang]);

      const pTag = pindolaEtiquetaComuna('Herbari', { idioma: lang, className: 'sdp-badge-tag-system' });
      expect(pTag.className).toBe('sdp-badge-tag-system');
      expect(pTag.text.length).toBeGreaterThan(2);

      const pSis = pindolaCategoriaSistema(CATEGORIA_MERCAT_CANONICA, { idioma: lang });
      expect(pSis.className).toBe('sdp-badge-system');
      expect(pSis.text.length).toBeGreaterThan(2);
    }
  });

  it('manté la coherència entre projeccioTaxonomiaV27, taxonomiaPagina i publicacioSistema', () => {
    const projectades = projectaLabelsV27(
      [{ text: 'Sistema', className: 'sdp-badge-system' }],
      { clauPagina: 'disseny', idioma: 'gl' }
    );
    expect(projectades.map((p) => p.text)).toContain('💻 TIC');
    expect(projectades.map((p) => p.text)).toContain('Máquina');

    const queDinemGl = projectaLabelsV27(
      [{ text: 'Catàlegs', className: 'sdp-badge-system' }],
      { clauPagina: 'que-dinem', idioma: 'gl' }
    );
    expect(queDinemGl.map((p) => p.text)).toContain('🌿 Natureza e Patrimonio');

    const pag = capturaTaxonomiaPagina('page/disseny', { categoriesSistema: [...CATEGORIES_SISTEMA_INICIALS], versio: 1 });
    expect(pag.categoriesSistema).toEqual(['Sistema']);

    const pubMur = categoriesSistemaPerPublicar({ title: 'Prova' }, 'mur');
    expect(pubMur.categoriesSistema).toEqual(['Mur']);
    const pubEv = categoriesSistemaPerPublicar({ title: 'Acte' }, 'events');
    expect(pubEv.categoriesSistema).toEqual(['Calendari']);
  });

  it('gestiona categories i etiquetes d’usuari per àmbit sense contaminar altres àmbits', () => {
    expect(etiquetesVivesDelSistema('ca').length).toBeGreaterThan(15);
    expect(afigCategoriaUsuari('usuari:anna', 'Receptes de la iaia')).toBe(true);
    expect(afigEtiquetaUsuari('usuari:anna', 'forn-de-llenya')).toBe(true);
    alternaCategoriesSistema('usuari:anna', false);
    alternaEtiquetesSistema('usuari:anna', false);
    expect(afigCategoriaUsuari('usuari:anna', '   ')).toBe(false);
  });
});
