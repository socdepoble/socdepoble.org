/* v1.2.29 · IDEA-397 (ordre del Mestre, 261127_2113: «Quan un usuari o admin canvia l'ordre del menú (IDEA-396),
   les 4 primeres posicions són automàticament les 4 icones de la barra inferior en mòbil i tauleta») · La barra
   mòbil ja no porta una llista pròpia d'identificadors: pren les quatre primeres seccions visibles de la barra
   lateral, en el seu ordre, dues abans del botó central del Panell de Control i dues després. Deroga la separació
   de T3 (260930, «ja no ix de tallar SECTIONS»): el dia que IDEA-396 deixe reordenar el menú, la barra mòbil el
   seguirà sola. Hui el resultat és el de sempre: Xat i Mur davant, Mercat i Pobles darrere. */
const CASELLES_PER_BANDA = 2;

export function particioBarraMobil(seccions) {
  const primeres = (Array.isArray(seccions) ? seccions : []).filter(Boolean).slice(0, CASELLES_PER_BANDA * 2);
  return Object.freeze({
    davant: Object.freeze(primeres.slice(0, CASELLES_PER_BANDA)),
    darrere: Object.freeze(primeres.slice(CASELLES_PER_BANDA)),
  });
}
