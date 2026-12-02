import {test,expect} from 'vitest';
import {PAGE_COPY} from './pageContent.js';
for(const slug of ['descarregues','fediversity'])for(const lang of ['ca','es','en','eu','gl'])test('P2 current WordPress version '+slug+'/'+lang,()=>{const p=lang==='ca'?PAGE_COPY[slug]:PAGE_COPY[slug].translations[lang];expect(p).toBeTruthy();expect(p.html).not.toContain('1.1.12');if(slug==='descarregues'||lang==='ca')expect(p.html).toContain('1.1.36');});
