import {test,expect} from 'vitest';
import {elementDeMurMembre} from './murPublic.js';
const ID='46030000-0000-4000-8000-000000000700';
test('S5 · DTO públic dins la llista mixta conserva el cos i ignora metadades afegides',()=>{
 const row={_s5_public:true,id:ID,section_id:'mur',title:'Publicació oberta',description:'Resum',public_content:'Cos públic 2026-12-01 ISBN 9780306406157',
  owner_user_id:'S5_PRIVATE_OWNER',author_org_id:'S5_PRIVATE_ORG',payload:{EXIF:{GPS:'S5_PRIVATE_GPS'},contact_email:'S5_PRIVATE_EMAIL'},created_at:'2026-12-01T10:00:00Z'};
 const result=elementDeMurMembre(row,'mur');
 expect(result._murPublic).toBe(true);expect(result.ownerUserId).toBeNull();
 expect(JSON.stringify(result)).toContain('Cos públic');expect(JSON.stringify(result)).toContain('2026-12-01');expect(JSON.stringify(result)).toContain('9780306406157');
 expect(JSON.stringify(result)).not.toContain('S5_PRIVATE');expect(result).not.toHaveProperty('_murMembre');
});
test('S5 · la fila rica pròpia conserva el mapper existent i la identitat autoritzada',()=>{
 const result=elementDeMurMembre({id:ID,section_id:'mur',owner_user_id:ID,author_org_id:null,title:'Pròpia',payload:{content:'<p>Cos propi</p>',author_name:'Autoria pròpia'}},'mur');
 expect(result._murMembre).toBe(true);expect(result.ownerUserId).toBe(ID);expect(result.author_name).toBe('Autoria pròpia');expect(result).not.toHaveProperty('_murPublic');
});
test('S5 · el marcador públic no accepta una secció equivocada',()=>{
 expect(()=>elementDeMurMembre({_s5_public:true,id:ID,section_id:'mercat',public_content:'Cos'},'mur')).toThrow();
});
