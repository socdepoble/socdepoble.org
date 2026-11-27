import { describe, expect, test } from 'vitest';
import { IAIA_ID, agentIASeed } from '../../data/identitatsSeed.js';
import { ambReservaDelPaquet, perfilDeLaIADelPaquet } from './perfilsDelPaquet.js';

describe('IDEA-400 · la reserva de /iaia no accepta una persona sobre el seu UUID', () => {
  test('una persona remota @veina-3 sobre l’UUID de la IAIA torna la fitxa oficial del paquet', () => {
    const personaRemota = Object.freeze({
      tipus: 'persona', id: IAIA_ID, slug: 'veina-3', nom: 'Veïna 3',
      avatar: '/assets/avatar-veina.webp', publicat: true, propietari: true,
      presentacioHtml: '<p>Perfil de la veïna.</p>'
    });
    const oficial = perfilDeLaIADelPaquet(agentIASeed(IAIA_ID));
    const resultat = ambReservaDelPaquet(IAIA_ID, personaRemota);
    expect(resultat).toEqual(oficial);
    expect(resultat).toMatchObject({ tipus: 'ia', id: IAIA_ID, nom: 'IAIA MarIA', esIA: true, propietari: false });
    expect(resultat.slug).not.toBe('veina-3');
    expect(personaRemota.tipus).toBe('persona');
  });

  test('una fila remota que sí és IA continua manant', () => {
    const iaRemota = Object.freeze({ tipus: 'ia', id: IAIA_ID, nom: 'IAIA del servidor', publicat: true });
    expect(ambReservaDelPaquet(IAIA_ID, iaRemota)).toBe(iaRemota);
  });

  test('una persona amb una clau no reservada conserva la fila remota', () => {
    const veina = Object.freeze({ tipus: 'persona', id: 'perfil-veina-3', slug: 'veina-3', nom: 'Veïna 3' });
    expect(ambReservaDelPaquet('perfil-veina-3', veina)).toBe(veina);
  });
});
