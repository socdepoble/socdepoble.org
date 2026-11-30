export const ORIGEN_SOCIAL_PER_DEFECTE = 'https://socdepoble.org';
const congela = (objecte) => {
  for (const valor of Object.values(objecte)) if (valor && typeof valor === 'object') congela(valor);
  return Object.freeze(objecte);
};
/* v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · Títol i descripció base canònics:
   els mateixos literals que index.html (<title>, description, og:* i twitter:*)
   i que manifest.webmanifest (description). Abans eren «Sóc de Poble» i
   «Portal de pobles connectats»: massa curts per a deslligar la marca de les
   botigues alienes amb el mateix nom. imatgeSocial.test.js en fixa els literals
   i la igualtat amb index.html. */
export const CAP_SOCIAL_BASE = congela({
  title: 'Sóc de Poble · Portal de Pobles Connectats',
  description: 'Sóc de Poble - Portal de pobles connectats. Xarxa lliure per compartir informació, experiències i idees pel desenvolupament sostenible rural.',
  ogType: 'website',
  twitterCard: 'summary_large_image',
  image: {
    url: '/assets/system/ui/og-socdepoble-1200x630.png',
    type: 'image/png',
    width: '1200',
    height: '630',
    alt: 'Logotip de Sóc de Poble, Portal de Pobles Connectats, sobre el mapa verd'
  }
});
export const ATRIBUT_SSR = 'data-sdp-ssr';
export const MARQUES = Object.freeze({
  avatar: '/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png',
  clar: '/assets/system/ui/logo-socdepoble-rect-negre-985x256.png',
  fosc: '/assets/system/ui/logo-socdepoble-rect-blanc-985x256.png'
});
export const MARQUES_SVG_ANTIGUES = Object.freeze({
  avatar: '/assets/system/ui/logo-socdepoble-cuadrat-verd.svg',
  clar: '/assets/system/ui/logo-socdepoble-rect-negre.svg',
  fosc: '/assets/system/ui/logo-socdepoble-rect-blanc.svg'
});
export const HERO_PER_DEFECTE = '/assets/uploads/brain/hero_panoramic_rural_view_1774720664221.png';
