/**
 * v1.2.28 · IDEA-402 · El comptador viu de l'H2 de /mur i de /mercat: el nombre real de publicacions
 * de la vista activa, en la llengua de la interfície (i18nMurA11y.js · comptadorDePublicacions).
 * Regió viva educada (aria-live="polite", aria-atomic): en canviar de filtre, el lector de pantalla
 * en diu el nombre nou sencer, sense interrompre. El `lang` és el del text (WCAG 3.1.2): la
 * .page-intro porta el del contingut de la pàgina.
 * Gauntlet v1.2.28 · `mes`: queden publicacions per carregar («Mostra més»); el nombre porta «+».
 */
import { comptadorDePublicacions } from './i18nMurA11y.js';

export function ComptadorDePublicacions({ quantes, language = 'ca', mes = false }) {
  const { codi, text } = comptadorDePublicacions(quantes, language, mes);
  // Cap classe pròpia: el vocabulari CSS no en té cap i l'H2 ja porta l'estil canònic.
  return <span aria-live="polite" aria-atomic="true" lang={codi}>{text}</span>;
}
