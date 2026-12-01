import {expect,test} from 'vitest';
import {propsDeTargetaDeProducte} from '../mercat/targetaDeProducte.js';
import {paginaDElement} from './elementDeSeccio.js';
import {buildMercatDetailSectionMeta} from './detailSectionMeta.jsx';
const t=(_,fallback)=>fallback;
test('D13 fallback HTML de description és text pla a targeta i pàgina, sense slug com a etiqueta',()=>{
 const item=Object.freeze({id:'oli-de-la-torre-verge-extra-250-ml',title:'Oli',description:'<h3>Oli</h3><p>Verge <strong>extra</strong></p><table><tr><td>250 ml</td></tr></table>'});
 const card=propsDeTargetaDeProducte(item,t),section=buildMercatDetailSectionMeta({marketItems:[item],t}),page=paginaDElement(section,item);
 expect(card.body).toBe('Oli Verge extra 250 ml');expect(section.getSubtitle(item)).toBe(card.body);
 expect(page.labels.map(l=>l.text)).toEqual(['Mur','Mercat']);expect(page.labels.some(l=>l.text===item.id)).toBe(false);
 expect(item.description).toContain('<strong>');
});
test('D13 sense categoria, labels no classificats no suplanten la taxonomia de reserva',()=>{
 const item={id:'slug-tecnic',title:'Oli',labels:[{text:'slug-tecnic',className:'sdp-badge-tag'}]};
 const section=buildMercatDetailSectionMeta({marketItems:[item],t});
 expect(paginaDElement(section,item).labels.map(l=>l.text)).toEqual(['Mur','Mercat']);
});
