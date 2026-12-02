/* Gauntlet T22 F5 · El nom de cada cas diu el que prova. Descarregues (cinc llengües) i fediversity/ca citen
   el connector: han de dir la 1.1.37 i no la 1.1.12. Les traduccions de fediversity no citen cap versió:
   el seu cas només guarda que no hi torne la 1.1.12 vella. */
import {test,expect} from 'vitest';
import {PAGE_COPY} from './pageContent.js';
for(const slug of ['descarregues','fediversity'])for(const lang of ['ca','es','en','eu','gl']){
  const citaVersio=slug==='descarregues'||lang==='ca';
  test(`P2 · ${slug}/${lang}: ${citaVersio?'diu la 1.1.37 i no la 1.1.12 vella':'sense la 1.1.12 vella'}`,()=>{const p=lang==='ca'?PAGE_COPY[slug]:PAGE_COPY[slug].translations[lang];expect(p).toBeTruthy();expect(p.html).not.toContain('1.1.12');if(citaVersio)expect(p.html).toContain('1.1.37');});
}
