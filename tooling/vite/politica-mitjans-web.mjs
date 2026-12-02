import fs from 'node:fs';
import path from 'node:path';
import { bessonesDe } from '../../src/config/politicaDeMitjans.js';
import { CAP_SOCIAL_BASE } from '../../src/config/imatgeSocialBase.js';

/* T25 (Gauntlet de la composició, M1) · Les imatges socials no es bessonen: la SPA resol la imatge base de
   l'og:image amb resolveAsset (useSEO, TextSection, PluginPage, DesignSection, JocCadaCosaAlSeuLloc) i, amb la
   bessona, publicaria un .webp declarat com a image/png, que WhatsApp no pinta (imatgeSocial.js). La base
   canònica (CAP_SOCIAL_BASE) i qualsevol og-* o *-social-AMPLExALT es queden en l'original. */
const IMATGE_SOCIAL_BASE = CAP_SOCIAL_BASE.image.url.replace(/^\//, '');
const esImatgeSocial = (cami) => cami === IMATGE_SOCIAL_BASE || /(?:^|\/)og-[^/]*$|-social-\d+x\d+\.[^./]+$/.test(cami);

/**
 * Recull tots els camins relatius (amb prefix 'assets/') dins de `public/assets`
 * de manera determinista, ignorant fitxers ocults i enllaços fora d'arrel.
 * Pur sobre el sistema de fitxers local en temps de build.
 * @param {string} arrel
 * @returns {string[]}
 */
export function caminsAssetsDe(arrel) {
  const realArrel = fs.realpathSync(arrel);
  const assetsDir = path.join(realArrel, 'public', 'assets');
  if (!fs.existsSync(assetsDir)) return [];
  const realAssets = fs.realpathSync(assetsDir);
  const eixida = [];

  const recorre = (absDir, rel) => {
    for (const nom of fs.readdirSync(absDir).sort()) {
      if (nom.startsWith('.')) continue;
      const fill = path.join(absDir, nom);
      const st = fs.lstatSync(fill);
      if (st.isSymbolicLink()) {
        const realFill = fs.realpathSync(fill);
        if (!realFill.startsWith(`${realAssets}${path.sep}`)) continue;
      }
      const relFill = rel ? `${rel}/${nom}` : nom;
      if (fs.statSync(fill).isDirectory()) {
        // T25 (Gauntlet, m3) · Un enllaç de directori que torna a un avantpassat no fa un bucle infinit.
        const real = fs.realpathSync(fill);
        if (visitats.has(real)) continue;
        visitats.add(real);
        recorre(fill, relFill);
      } else eixida.push(`assets/${relFill}`);
    }
  };

  const visitats = new Set([realAssets]);
  recorre(realAssets, '');
  return eixida;
}

/**
 * Política de mitjans per al build web de Sóc de Poble (KIT_G21 · rendiment 2G):
 * només declara `bessones` (PNG/JPEG amb bessona .webp al costat a public/assets/),
 * sense `externs` ni `origen`: els originals es conserven a dist/assets/ per a
 * Open Graph, enllaços directes i fallbackBessones.js, mentre que la SPA servix
 * automàticament les bessones .webp via resolveAsset().
 * @param {string} arrel
 * @returns {{ bessones: string[] } | null}
 */
export function politicaMitjansWeb(arrel) {
  const bessones = bessonesDe(caminsAssetsDe(arrel)).filter((cami) => !esImatgeSocial(cami));
  if (!bessones.length) return null;
  return { bessones: [...bessones] };
}
