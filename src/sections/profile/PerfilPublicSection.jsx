/**
 * PerfilPublicSection.jsx — la pàgina pública d'una persona, una entitat o
 * un agent IA (Lògica d'Usuari, T4).
 *
 *   · Rutes: /gent/:id, /empresa/:id, /grup/:id, /ajuntament/:id i
 *     /perfil/:id. El prefix és orientatiu; qui mana és l'identificador (id o
 *     slug), que es resol amb la capacitat 'directori' del port
 *     (loadPerfilPublic). Sense la capacitat, cau al catàleg d'agents del
 *     contingut base.
 *   · Mateixa anatomia que la fitxa editable (perfilCamps): H1 = nom, H2 =
 *     bio o descripció o rol, entradilla = lema, cos = presentació.
 *   · Una IA es diu: etiqueta i avís visibles, sempre.
 *   · Accions honestes: «Escriu-li» obri el xat amb eixa identitat (?amb=id)
 *     (fora de la fitxa del paquet de la persona pilot: on va la seua fila
 *     del Xat, Gauntlet 261022_0225, P4b-3; i mai a la fitxa pròpia ni a la
 *     d'una entitat que administres, xat-flux-04, 261104)
 *     i «Edita la fitxa» només si la fitxa és de qui mira. Per a la IAIA,
 *     «Parla amb la IAIA» va on va la seua fila de la llista del Xat
 *     (rutaDelXatDeLaIAIA, sections/xat/useObriXatPerDefecte.js).
 *   · T43 (ordre del Mestre, 260928) · Una organització que la persona
 *     administra (pertinença owner/admin d'IdentitatContext) també porta
 *     «Edita la fitxa» (obri el Perfil a la seua fitxa, sense canviar
 *     d'identitat) i, si no és l'actor actiu, «Actua com a {Org}». El correu
 *     de l'organització només ix si l'ha fet públic, amb un mailto validat.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Bot, Contact, Flag, MessageCircle, UserCheck } from 'lucide-react';
import { useLocation, useNavigate, useParams } from '../../app/contexts/RouterContext';
import { useIdentitat } from '../../app/contexts/IdentitatContext.jsx';
/* Gauntlet 261025_0545 (CUR-01) · Qui mira: la persona i l'entrada de la
   sessió, la mateixa parella que la clau del PerfilProvider (PerfilContext.jsx). */
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { entradaSessio } from '../../data/identitat.js';
import { PARAM_REGISTRE_PUBLICADOR, corresponPerfilAcreditat, esTipusIdAcreditat } from '../../data/copublicacio.js';
import { esRolQueMana } from '../../components/universal/identitat/rols.js';
import { omple } from '../../config/moderacio.js';
import { enllacMailto } from './contacteOrganitzacio.js';
import { desaVcard, nomFitxerVcard } from './vcardOrganitzacio.js';
/* IDEA-25 i V-03 (marató 261101_2143, B4) · La porta única de la targeta de contacte: organització o persona. */
import { vcardDePerfilPublic } from '../../utils/exportaVCard.js';
import {
  COMPTE_INSTITUCIONAL_CANONIC,
  DESCRIPTOR_IDENTITAT_INSTITUCIONAL_SOCDEPOBLE,
  construeixEnllacosRelMe
} from '../../utils/identitatFederadaRelMe.js';
import { FORMA_USERNAME } from '../onboarding/onboardingModel.js';
import { rutaFitxaOrganitzacio } from './perfilModel.js';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { dataHoraDeBarra } from '../../components/universal/editorial.js';
import { Alerta, Boto } from '../../components/PedraSeca/index.js';
import { useUIActions, useUIState } from '../../app/contexts/UIContext';
import { useSEO } from '../../hooks/useSEO';
import { loadPerfilPublic, teCapacitat } from '../../data/backendPort.js';
import { renderRichText } from '../detail/detailRichText.jsx';
import { useLlenguaDelContingut } from '../../components/universal/traduccio/llenguaDelContingut.js';
import { ProveidorSincronitzacioTargetes } from '../detail/SincronitzacioTargetes.jsx';
/* P0-SEO-UNIVERSAL · Les fitxes del paquet i la regla que les fa de reserva
   (mòdul pur, compartit amb el prerender social del build). El tipus de perfil
   d'un agent del catàleg (Gauntlet 261016, Bloc 3) el llig ell de agentsSeed.js. */
import {
  ambReservaDelPaquet, perfilDelCataleg, perfilDeLaIADelPaquet, perfilDeLaPersonaPilot, perfilFundacionalDelPaquet
} from './perfilsDelPaquet.js';
/* P0-SEO-UNIVERSAL · El head de la fitxa (títol, descripció, imatge, adreça
   canònica i indexació): la mateixa regla que escriu el prerender. */
import { indexDePerfil, metadadesDePerfil, rutaPublicaDePerfil } from '../../config/metadadesDePerfil.js';
/* v1.2.28 · VER-9 (Onada 2.2) · La normalització de l'adreça d'una fitxa oberta per un àlies. */
import { rutaDeNormalitzacio } from './normalitzacioDeLaFitxa.js';
import { opcionsDeLaImatgeSocial } from '../../config/opcionsImatgeSocial.js';
/* El propietari del head (seoHead) diu si el document en porta un de servit pel prerender. */
import { hiHaHeadServit } from '../../hooks/seoHead.js';
import { backendScope, normalizeBackendConfig } from '../../config/backendConfig.js';
import { esAppNativa, origenPublic } from '../../config/origenPublic.js';
/* T43 (ordre del Mestre, 260928) · Connectar una fitxa pública porta el seu
   descriptor i, per a una entitat o un grup, `organitzacio=ID`. La funció viu
   a config/navigation.js: el directori (ProfileSection) fa el mateix camí. */
import {
  RUTA_PERFIL_PROJECTE, objecteDePerfil, registraEntitatDelProjecte, rutaCanonicaDePerfil, rutaConnectarPerfil, rutaDAutoria
} from '../../config/navigation.js';
import { DEFAULT_AUTHOR, esRutaDelProjecte } from '../../components/universal/UniversalUtils';
import { useResolvedAsset } from '../../hooks/useResolvedAsset.js';
import { useEntitatDelProjecte } from '../../hooks/useEntitatDelProjecte.js';
import { resolveAsset } from '../../config/assetResolver.js';
import { fontVideoPropia } from '../../utils/sanitize.js';
import {
  ENTITAT_PILOT_SLUG, ENTITAT_RENTONAR_SLUG, POBLE_FUNDACIONAL, agentIASeed, clauFundacional, esComptePersonaPilot,
  esIAIA
} from '../../data/identitatsSeed.js';
/* Onada 11 (261010; refutació del front C, D12) · El destí del xat de la IAIA
   és el mateix que el de la seua fila de la llista i el del botó de /iaia. */
import { rutaDelXatDeJavi, rutaDelXatDeLaIAIA } from '../xat/useObriXatPerDefecte.js';
import { ID_FIL_DE_MOSTRA_DE_JAVI, esLaPersonaDeContacte } from '../../data/xatsPerDefecte.js';
import { useXat } from '../xat/XatContext';
import SelectorRealitat from '../realitat/SelectorRealitat.jsx';
import { esModeHumaPur } from '../realitat/nivellIaia.js';
import useNivellIaia from '../realitat/useNivellIaia.js';
import { PAGE_COPY } from '../text/pageContent.js';
/* T6b (IDEA-14; decisió del Mestre, 261024) · «Veïnat connectat amb tu» (abans «Gent que et seguix»; P1-11, G1945-04), a la fitxa pròpia d'una persona. */
import { GentQueEtSegueix } from './Seguidors.jsx';
import { VisibilitatConnexions } from './ConnexionsPubliques.jsx';
/* P1-11 (pla 261024_2230, T5B-02) · L'aparador de la fitxa (Mur, Mercat i Agenda). */
import { useHiHaMur } from './PublicacionsDeLaFitxa.jsx';
/* v1.2.28 · C3 (IDEA-412) · El peu amb les pestanyes del PillToggle: Publicat · Gent connectada · Entitats · Pobles. */
import { PeuDeLaFitxa, etiquetaDelPeuDeLaFitxa, useConnexionsAlPeu } from './PeuDeLaFitxa.jsx';
import { teAparador } from './usePublicacionsDeLaFitxa.js';
import {
  altAvatarPerfilPublic,
  altLogotipPerfilPublic,
  etiquetaTipusPerfilPublic
} from './textosPerfilPublic.js';
import { textosDenunciaContingut } from '../../components/universal/i18nDenunciaContingut.js';
import { adoptaFullDiferit } from '../../config/fullDiferit.js';
import cssFitxaDetall from '../../css/diferit-fitxa-detall.css?inline';

const adoptaEstilsFitxaDetall = (node) => {
  if (node) adoptaFullDiferit(node, 'fitxa-detall', cssFitxaDetall);
};

/* Onada R17 (AH-R17-10) · El dossier històric, estatutari i el model d'acta
   d'El Rentonar, en un tros diferit: les seues dades (data/patrimoni/actaRentonar.js)
   només es baixen a la fitxa de Rentonar. Per això l'atribució de la fitxa és
   una còpia ací i no una importació, que s'emportaria les dades al tros del
   perfil: DocumentacioHistoricaRentonar.test.jsx comprova que és idèntica a
   ATRIBUCIO_RENTONAR, la font. */
const DocumentacioHistoricaRentonar = lazy(() => import('./DocumentacioHistoricaRentonar.jsx'));
const DialegDenunciaContingut = lazy(() => import('../../components/universal/DialegDenunciaContingut.jsx'));
export const ATRIBUCIO_PERFIL_RENTONAR = 'CC BY-NC-SA 4.0 Pedro Ferrer Rodriguez · El Rentonar. Natura i Patrimoni.';

/* Gauntlet 261016 (Bloc 3; regressió de la Fase 1, T1 «Dignitat de persona»)
   · Només una entitat, un grup o una IA porten la píndola del seu tipus. Una
   persona no es categoritza: no n'hi ha cap per a ella (abans, «Persona»). */

const atributHtml = (valor) => String(valor ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Ordre del Mestre (261021, pla 261021_0015 §8.2: «Incrustació bidireccional
 * de targetes») · A /iaia, la targeta viva de «L'Ànima de la IAIA» (/anima),
 * amb el mecanisme de targetes incrustades de sempre (data-sdp-targetes,
 * lliçó 261007 de sdp-universal-page): una targeta sola, a la dreta, dins del
 * flux de la presentació, just després del seu H3. Les dades són les de la
 * pàgina (PAGE_COPY.anima), mai una còpia. El text de la IAIA (decisió del
 * Mestre del 261010) no canvia: la targeta s'hi afig en pintar-lo. El sentit
 * contrari (la targeta de la IAIA dins de /anima) toca un contingut
 * estructural de la frontissa i espera l'aprovació del Mestre.
 */
export function presentacioAmbLaTargetaDeLAnima(html) {
  const anima = PAGE_COPY.anima;
  const text = String(html || '');
  if (!anima || !text) return text;
  const targeta = '<div data-sdp-targetes="" class="sdp-targetes" data-forma="sola" data-alineacio="dreta">'
    + `<div data-sdp-targeta="pagina:anima" class="sdp-targeta" data-ruta="/anima" data-titol="${atributHtml(anima.title)}"`
    + ` data-subtitol="${atributHtml(anima.subtitle)}" data-entradilla="${atributHtml(anima.lead)}"`
    + ` data-imatge="${atributHtml(anima.image)}" data-autor="IAIA MarIA" data-autor-ruta="/iaia">`
    + `<a href="/anima" rel="noopener noreferrer nofollow">${atributHtml(anima.title)}</a></div></div>`;
  const fiDelTitol = text.indexOf('</h3>');
  return fiDelTitol === -1 ? `${text}${targeta}` : `${text.slice(0, fiDelTitol + 5)}${targeta}${text.slice(fiDelTitol + 5)}`;
}

/* P0-SEO-UNIVERSAL (ordre del Mestre, 13-11-2026) · Les fitxes del paquet
   (perfilDelCataleg, perfilDeLaIADelPaquet, perfilDeLaPersonaPilot i
   perfilFundacionalDelPaquet) viuen ara a perfilsDelPaquet.js, un mòdul pur que
   també carrega el prerender social del build: el cos de cada una no ha canviat.
   Es reexporten ací perquè cap import d'abans es trenque. */
export { perfilDelCataleg, perfilDeLaIADelPaquet, perfilDeLaPersonaPilot, perfilFundacionalDelPaquet };

/**
 * Gauntlet 261022_0225 (Tasca 1: «Erradicació del Spinner Infinit») · La
 * reserva local d'una clau, la que la càrrega ja posa quan el servidor no dona
 * res: la IA del paquet (D12) o una de les tres identitats del Mestre (els
 * àlies de la persona pilot inclosos), o null. És el que es pinta si el host i
 * la xarxa no han respost en TERMINI_DEL_PERFIL_MS.
 */
export function perfilDeReservaLocal(clau) {
  return perfilDeLaIADelPaquet(agentIASeed(clau)) || perfilFundacionalDelPaquet(clau);
}

/* Gauntlet 261022_0225 (Tasca 1) · El termini estricte de la càrrega, l'espera
   del host inclosa: passat, la càrrega s'avorta (cap petició tardana) i es
   pinta la reserva local o l'avís amb «Torna-ho a provar». */
export const TERMINI_DEL_PERFIL_MS = 3000;
/* Revisió del Gauntlet 261022_0225 (REV-PERF-2) · «Torna-ho a provar» de la
   mateixa clau té el temps d'una petició (els 12 s de runtime.js): amb els
   3 s de la primera, en una línia lenta fallaria sempre igual. Una clau nova
   torna a tindre els 3 s. */
export const TERMINI_DEL_REINTENT_MS = 12000;

let hostPromise;
function hostReady({ signal } = {}) {
  hostPromise ||= import('../../host.js').catch((error) => { hostPromise = null; throw error; });
  return hostPromise.then((host) => host.quanLlest({ signal }));
}

/* Valor per defecte estable: un `[]` nou a cada render entraria als deps de
   l'efecte de càrrega i el faria girar sense parar (troballa de la refutació). */
const AGENTS_BUITS = Object.freeze([]);

/* Gauntlet 261025_0545 (CUR-01) · La clau de qui mira: la persona de la
   sessió i la seua entrada (entradaSessio: una renovació del JWT no la mou;
   eixir, tornar a entrar o canviar de compte, sí). `propietari` («La teua
   fitxa», «Edita la fitxa») i «Veïnat connectat amb tu» són d'eixa persona:
   el port els calcula amb la sessió de la consulta (supabase/perfils.js), i
   una fitxa llegida per a una altra clau no es pinta. Sense proveïdor de
   sessió (una peça muntada sola), ningú. */
const clauDelVisor = (sessio) => JSON.stringify([sessio?.currentUser?.id ?? null, entradaSessio()]);

/* Gauntlet 261016 (Bloc 3.5.1; ordre del Mestre: «socdepoble.org/javillinares»)
   · La URL canònica d'una de les tres identitats del Mestre: la seua ruta neta
   (rutaCanonicaDePerfil) a l'origen canònic del build, el mateix que fa servir
   useSEO.js (VITE_CANONICAL_URL o, si no, el de la pàgina). És l'adreça que el
   Mestre nomena, a l'arrel del domini: no depén d'on estiga muntada l'app.
   Ordre del Mestre (261021, pla 261021_0015 §13, P1-03) · L'origen ve
   d'origenPublic.js: dins de l'app nativa, socdepoble.org. */
function urlCanonica(ruta) {
  return `${origenPublic()}${ruta}`;
}

/**
 * Pla 261027_0845 (Guarda Nocturna), P1-55 · La càrrega de la fitxa pública
 * d'una clau (id o slug), sense useParams ni useSEO. La criden la ruta
 * (PerfilPublicSection, davall) i la pàgina viva d'una comunitat a la columna
 * dreta del Xat (xat/components/FitxaVivaDeComunitat.jsx), que no pot
 * registrar cap SEO: un useSEO posterior guanyaria a seoHead i s'enduria el
 * títol i el canònic de /xat. És la càrrega de sempre, moguda sense cap canvi:
 * la cancel·lació, els terminis, la reserva local, el reintent i la clau de
 * qui mira (CUR-01). Torna { perfil, carregant, senseResposta, reintenta }.
 */
export function usePerfilPublic(agentId, { agents = AGENTS_BUITS, tipusIdAcreditat } = {}) {
  const { externalConfig } = useUIState();
  /* Gauntlet 261025_0545 (CUR-01) · L'estat porta la clau de qui mira. Si la
     sessió s'acaba (eixida en una altra pestanya, renovació fallida, expulsió
     de l'amfitrió) o passa d'A a B sense que la ruta canvie, la fitxa d'A no
     es queda a la pantalla: es buida en el mateix pintat i es torna a llegir. */
  const visor = clauDelVisor(useSessioOpcional());
  const clau = String(agentId || '');
  const clauEstat = JSON.stringify([backendScope(externalConfig ?? {}), clau, tipusIdAcreditat]);
  const [estat, setEstat] = useState({ id: null, visor: null, status: 'loading', perfil: null });
  /* Gauntlet 261022_0225 (Tasca 1) · «Torna-ho a provar» de l'avís: cada clic
     torna a llançar la càrrega (REV-PERF-2: amb la clau, per al seu termini). */
  const [intent, setIntent] = useState({ clau: null, n: 0 });
  /* Auditoria de seguretat 261019 (F6) · La fitxa del projecte oberta per id
     (/empresa/<uuid>) ja no es registra sola (vegeu la càrrega, davall): la
     reconeix la resolució de l'app, pel slug i dins del poble actiu, i esta
     subscripció la torna a pintar quan l'id arriba, com la boina del Mur
     (TargetaDelMur) i el lector del MAS (PublicacioDetall). */
  useEntitatDelProjecte();

  /* Gauntlet 261022_0225 (T9-1) · App.jsx passa un `agents` nou cada vegada
     que el contingut base canvia d'estat, i la fitxa es tornava a carregar
     sencera (una segona consulta i «Carregant el perfil…» enmig). El catàleg
     només el llig un node sense la capacitat de directori i fora del remot:
     només llavors entra als deps de la càrrega. */
  const agentsDelCataleg = !teCapacitat('directori') && normalizeBackendConfig(externalConfig).dataMode !== 'remote'
    ? agents
    : AGENTS_BUITS;

  useEffect(() => {
    let viu = true;
    /* Gauntlet 261022_0225 (Tasca 1) · La càrrega es pot cancel·lar: en
       desmuntar o en canviar de clau, l'espera del host i la consulta
       s'avorten, i el termini es lleva. */
    const controlador = new AbortController();
    /* T9-1 · La mateixa clau ja pintada es revalida sense buidar la pantalla.
       CUR-01 · La mateixa clau i el mateix visor: la d'un altre es buida. */
    const jaPintada = (previ) => previ.id === clauEstat && previ.visor === visor && previ.status === 'ready';
    setEstat((previ) => (jaPintada(previ) ? previ : { id: clauEstat, visor, status: 'loading', perfil: null }));
    /* Gauntlet 261022_0225 (Tasca 1) · Si en TERMINI_DEL_PERFIL_MS el host i
       la consulta no han acabat, la càrrega s'avorta (un host que ignore el
       senyal ja no encetarà cap consulta) i es pinta la reserva local o
       l'avís amb «Torna-ho a provar». Mai «Carregant el perfil…» per sempre. */
    let vencut = false;
    const reintent = intent.clau === clauEstat;
    const terminiMs = reintent ? TERMINI_DEL_REINTENT_MS : TERMINI_DEL_PERFIL_MS;
    const termini = setTimeout(() => {
      if (!viu) return;
      vencut = true;
      controlador.abort();
      const reserva = tipusIdAcreditat ? null : perfilDeReservaLocal(clau);
      if (reserva && clau === ENTITAT_PILOT_SLUG) registraEntitatDelProjecte(reserva);
      setEstat((previ) => {
        if (jaPintada(previ)) return previ;
        return reserva ? { id: clauEstat, visor, status: 'ready', perfil: reserva } : { id: clauEstat, visor, status: 'senseResposta', perfil: null };
      });
    }, terminiMs);
    (async () => {
      let perfil = null;
      let fallada = false;
      /* Gauntlet 261022_0225 (T9-1) · Primer el host i després la capacitat: al
         primer pintat el port encara pot no estar segellat, i abans era la
         segona càrrega (la de l'`agents` nou) la que arribava a preguntar. */
      try {
        await hostReady({ signal: controlador.signal });
        if (!viu || vencut) return;
        if (teCapacitat('directori')) {
          /* REV-PERF-2 · La primera, el pressupost de l'adaptador (els mateixos 3 s). */
          perfil = await loadPerfilPublic(clau, { ...(externalConfig || {}), signal: controlador.signal,
            ...(tipusIdAcreditat ? { tipusIdAcreditat } : {}), ...(reintent ? { terminiMs } : {}) });
          if (tipusIdAcreditat && !corresponPerfilAcreditat(perfil, clau, tipusIdAcreditat)) perfil = null;
        }
      } catch (error) {
        if (!viu || vencut) return;
        if (error?.name !== 'AbortError') console.warn('[PerfilPublic] No s’ha pogut llegir el perfil:', error?.message);
        fallada = true;
      }
      if (!viu || vencut) return;
      // Una resposta buida del servidor és autoritativa (fora de la IA del
      // paquet, D12, i de les tres identitats del Mestre, més avall). El
      // catàleg només suplix un node demostratiu que no implementa el port de
      // directori.
      if (!tipusIdAcreditat && !teCapacitat('directori') && normalizeBackendConfig(externalConfig).dataMode !== 'remote') {
        perfil = perfilDelCataleg(agentsDelCataleg.find((agent) => String(agent.id) === clau));
      }
      /* Onada 11 (261010; prompt 261010_1730, tasca 6, D12) · Una IA del
         paquet (AGENTS_IA_SEED: hui, la IAIA MarIA) no viu a cap taula: en
         remot el servidor no la coneix (supabase/perfils.js) i loadPerfilPublic
         torna null, mentre que el Xat ja la pinta del paquet
         (data/xatsPerDefecte.js, FakeChatOnboarding.jsx) i la seua fila porta
         ací. La pàgina cau al paquet per a ella, també en remot, pel seu id o
         pel seu slug declarat (agentIASeed). Per a una persona o una entitat,
         la resposta buida del servidor continua manant: cap identitat del
         paquet suplix una d'inexistent al servidor (fora de les tres del
         Mestre, davall). Amb la capacitat de directori en llavor i en local el
         port ja la torna, i ací no es passa.
         Revisió adversarial del Gauntlet 261016 (encàrrec C; pla aprovat,
         Onada 1 punt 5, «Paritat total entre local i producció»; prompt, Bloc
         3.5.1, les rutes canòniques dels beta-testers) · EXCEPCIÓ A D12,
         revocable per Direcció Tècnica: /javillinares, /gent/0001 i
         /gent/javi-llinares donaven «Perfil no trobat», amb sessió i sense.
         R30.2 (D-R24.2-3) · L'adaptador traduïx ara els àlies declarats al
         UUID remot abans de llegir profiles/perfil_public; la RPC continua
         exigint sessió i respectant la visibilitat de la fila.
         Per a les tres identitats que controla el Mestre (Javi Llinares, Sóc
         de Poble i Rentonar), i NOMÉS per a elles, la fitxa cau al paquet
         (perfilFundacionalDelPaquet) quan el servidor no la dona: la clau
         demanada s'hi reconeix per un identificador declarat a la llavor,
         mai pel nom ni per un slug que qualsevol organització podria
         registrar. Si el servidor dona la fitxa, mana el servidor. Una clau de
         la persona només la pot resoldre una PERSONA: una organització que
         haja pres el slug «javillinares» (o '0001', 'javi'…) no es queda la
         fitxa del Mestre. Per a tota altra persona o entitat, D12 es manté.
         P0-SEO-UNIVERSAL (13-11-2026) · La regla sencera viu a
         perfilsDelPaquet.js · ambReservaDelPaquet, que també crida el
         prerender social del build, amb una guarda més: una clau d'IA del
         paquet només la resol una IA (una empresa amb el slug 'iaia-maria' no
         es queda la fitxa de la IAIA). */
      if (!tipusIdAcreditat) perfil = ambReservaDelPaquet(clau, perfil);
      clearTimeout(termini);
      /* Gauntlet 261022_0225 (Tasca 1) · Una fallada (el host que no
         arrenca, la consulta que es talla) no és «Perfil no trobat»: sense
         reserva, l'avís amb «Torna-ho a provar». Una fitxa ja pintada de la
         mateixa clau es queda. */
      if (!perfil && fallada) {
        setEstat((previ) => (jaPintada(previ) ? previ : { id: clauEstat, visor, status: 'senseResposta', perfil: null }));
        return;
      }
      /* Revisió dels verificadors (front «logo», 261004) · En remot, l'id de
         l'entitat del projecte és el del servidor (un UUID) i només el
         registrava la resolució de l'app (useEntitatDelProjecte). Si esta
         fitxa arribava abans, o si eixa resolució havia fallat i esperava,
         rutaDAutoria no la reconeixia i el bloc del títol pintava l'avatar
         quadrat en lloc del logotip rectangular. La fitxa registra ella
         mateixa el perfil que ha llegit, abans de pintar-lo: és
         idempotent i reconeix el projecte pel slug declarat, mai pel nom. Un
         perfil del catàleg no porta slug i no hi fa res.
         Auditoria de seguretat 261019 (F6) · Només quan la fitxa s'ha demanat
         pel slug declarat: eixa cerca, l'adaptador la limita al poble actiu
         (supabase/perfils.js), com la resolució de l'app
         (resolEntitatDelProjecte). Una fitxa demanada per id travessa pobles,
         i el slug només és únic dins d'un poble: una empresa d'un altre poble
         amb el slug «socdepoble», oberta per /empresa/<uuid>, es registrava
         com el projecte i se'n duia la marca i la identitat oficial. Per id,
         el projecte el registra la resolució de l'app. */
      if (clau === ENTITAT_PILOT_SLUG) registraEntitatDelProjecte(perfil);
      setEstat({ id: clauEstat, visor, status: 'ready', perfil });
    })();
    /* CUR-01 · Un canvi de visor torna a llegir: la neteja d'ací avorta la
       consulta de l'altra identitat i `viu` en descarta la resposta tardana. */
    return () => {
      viu = false;
      clearTimeout(termini);
      controlador.abort();
    };
  }, [clau, clauEstat, tipusIdAcreditat, agentsDelCataleg, externalConfig, intent, visor]);

  /* Gauntlet 261025_0545 (CUR-01) · La purga en el mateix pintat (com
     useScopedResource): una fitxa d'un altre visor no es pinta ni un moment,
     mentre l'efecte la torna a llegir. */
  const delVisor = estat.visor === visor && estat.id === clauEstat;
  const perfil = delVisor && estat.status === 'ready' ? estat.perfil : null;
  const carregant = !delVisor || estat.status === 'loading';
  const senseResposta = delVisor && estat.status === 'senseResposta';
  /* Gauntlet 261022_0225 (Tasca 1) · «Torna-ho a provar» de l'avís
     (REV-PERF-2: amb la clau, per al seu termini). */
  const reintenta = () => setIntent((previ) => ({ clau: clauEstat, n: previ.n + 1 }));
  return { perfil, carregant, senseResposta, reintenta };
}

/**
 * `id` (Gauntlet 261016, Bloc 3.5.1): l'identificador fix d'una ruta canònica
 * (/javillinares, /socdepoble, /rentonar; App.jsx), que no porta cap
 * paràmetre. Sense, el de la ruta (/gent/:agentId i les germanes).
 * Pla 261027_0845 (Guarda Nocturna), P1-55 · La càrrega viu a
 * usePerfilPublic (dalt); la ruta hi afig el SEO, la pantalla de càrrega i
 * els avisos.
 */
export default function PerfilPublicSection({ agents = AGENTS_BUITS, id = null }) {
  const { agentId: idDeLaRuta } = useParams();
  const agentId = id ?? idDeLaRuta;
  const { t } = useUIActions();
  const { externalConfig } = useUIState();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const registre = new URLSearchParams(search).get(PARAM_REGISTRE_PUBLICADOR);
  const tipusIdAcreditat = esTipusIdAcreditat(registre) ? registre : undefined;
  const { perfil, carregant, senseResposta, reintenta } = usePerfilPublic(agentId, { agents, tipusIdAcreditat });

  /* Gauntlet 261016 (Bloc 3.5.1; ordre del Mestre) · La fitxa d'una de les
     tres identitats del Mestre declara la seua URL canònica neta, s'obriga
     per la ruta canònica o per una d'abans (/gent/0001, /empresa/socdepoble,
     /grup/rentonar…): un sol perfil, una sola adreça per al SEO. La resta de
     fitxes, la URL de sempre (useSEO, sense `canonical`).
     Gauntlet 261016_1530 (Bloc 3.6.3) · La fitxa de la IAIA MarIA (pel seu
     id, mai pel nom) declara /iaia, s'obriga per /iaia, /perfil/<id> o
     /perfil/iaia-maria (rutaCanonicaDePerfil).
     P0-SEO-UNIVERSAL (13-11-2026) · La resta de fitxes també declaren ara la
     seua (rutaPublicaDePerfil, davall): /empresa/<slug>, /grup/<slug> o
     /gent/<id>; mai la d'una identitat del Mestre que no són. */

  /* Gauntlet 261022_0225 (T9-4) · Mentre carrega, el títol del document diu
     que carrega, no «Perfil no trobat», i no s'indexa; el de l'avís, l'avís. */
  const titolSenseFitxa = carregant
    ? t('section.perfil.public.carregant', 'Carregant el perfil…')
    : senseResposta
      ? t('section.perfil.public.senseResposta', 'No s’ha pogut carregar el perfil')
      : t('section.perfil.public.noTrobat', 'Perfil no trobat');
  /* P0-SEO-UNIVERSAL (ordre del Mestre, 13-11-2026) · El head de la fitxa és el
     de metadadesDePerfil, la mateixa regla que escriu el prerender del build
     (dist/<ruta>/index.html): títol = nom; descripció = lema o, sense, bio;
     imatge = portada o, sense, avatar, ja resolta (una foto sdp-media:// del
     bucket públic ix amb la seua URL; abans arribava crua a useSEO i el head
     queia a la targeta genèrica). Tota fitxa declara la seua adreça canònica
     (rutaPublicaDePerfil): s'obriga per on s'obriga, un sol perfil té una sola
     adreça, la mateixa que porta el fitxer prerenderitzat. Mentre carrega, si el
     document porta un head servit (el del fitxer prerenderitzat; ho diu
     seoHead · hiHaHeadServit), index: true: un index: false ací feia que seoHead el purgara
     abans de saber qui era la fitxa. Sense head servit, com sempre: mentre
     carrega no s'indexa (T9-4). Una fitxa no trobada o sense resposta continua
     sense indexar, i llavors seoHead sí que retira el head servit. */
  const metadades = perfil ? metadadesDePerfil(perfil, opcionsDeLaImatgeSocial()) : null;
  const rutaPublica = perfil ? rutaPublicaDePerfil(perfil) : null;
  useSEO({
    title: metadades ? metadades.title : titolSenseFitxa,
    description: metadades ? metadades.description : '',
    /* Ordre del Mestre (261021, prompt 261021_0015, tasca 7) · La imatge SEO
       és la portada (sdp-universal-page §1.B); sense portada, l'avatar. */
    image: metadades?.image || null,
    type: perfil?.tipus === 'persona' ? 'Person' : 'Organization',
    index: perfil ? indexDePerfil(perfil, rutaPublica) : (carregant && hiHaHeadServit()),
    ...(rutaPublica ? { canonical: urlCanonica(rutaPublica) } : {})
  });

  /* v1.2.28 · VER-9 (Onada 2.2) · Resolta la fitxa, un àlies (/empresa/socdepoble,
     /gent/0001, /entitats/<id>, /perfil/iaia-maria, /grup/el-rentonar…) passa a
     la seua adreça amb replace, sense perdre ?consulta ni #fragment. Mai a una
     ruta neta (`id`: ja és la seua) ni en el registre d'un publicador
     (tipusIdAcreditat: la clau ha de ser l'UUID de la consulta). */
  const rutaNormalitzada = perfil && id == null && !tipusIdAcreditat ? rutaDeNormalitzacio(pathname, perfil, rutaPublica) : null;
  useEffect(() => {
    if (rutaNormalitzada) navigate(`${rutaNormalitzada}${search ? `?${search}` : ''}${hash || ''}`, { replace: true });
  }, [rutaNormalitzada, search, hash, navigate]);

  /* T63.2 · Mentre carrega o si no el troba, encara no sabem qui és (el prefix
     de la ruta és orientatiu i l'id pot ser un slug): cap xat, ni el comú de la
     ruta. Comentar es queda i el clic avisa (objecte={null}, useAccions). */
  if (carregant) {
    return (
      <UniversalPage chrome="system" showLogos={true} title={t('section.perfil.public.carregant', 'Carregant el perfil…')} objecte={null}>
        <p className="sdp-buit" role="status" aria-live="polite">{t('section.perfil.public.carregant', 'Carregant el perfil…')}</p>
      </UniversalPage>
    );
  }

  /* Gauntlet 261022_0225 (Tasca 1) · El servidor no ha respost a temps (o ha
     fallat) i la clau no té reserva local: un avís clar, «Torna-ho a provar»
     i el camí de sempre cap al directori. La navegació no queda bloquejada. */
  if (senseResposta) {
    return (
      <UniversalPage
        chrome="system"
        showLogos={true}
        title={titolSenseFitxa}
        lead={t('section.perfil.public.senseRespostaText', 'El servidor de Sóc de Poble no respon ara mateix. Pots tornar-ho a provar o continuar navegant.')}
        objecte={null}
      >
        {/* Revisió del Gauntlet 261022_0225 (REV-PERF-9) · El «Carregant…» era
            una regió viva i desapareix: un lector de pantalla també sap que
            la càrrega ha fallat. Cap canvi visual. */}
        <p className="sdp-nomes-lector" role="alert">{titolSenseFitxa}</p>
        <div className="sdp-alerta__accions">
          <Boto varietat="primari" onClick={reintenta}>{t('common.reintenta', 'Torna-ho a provar')}</Boto>
          <Boto varietat="secundari" onClick={() => navigate('/perfil')}>{t('section.perfil.public.directori', 'Torna al directori')}</Boto>
        </div>
      </UniversalPage>
    );
  }

  if (!perfil) {
    /* Poliment T45 · En remot la fitxa d'una altra persona encara no es pot
       llegir (falta la RPC perfil_public, supabase/perfils.js): dir només
       «és privada» seria fals per a qui la té pública. */
    const remot = normalizeBackendConfig(externalConfig).dataMode === 'remote';
    return (
      <UniversalPage
        chrome="system"
        showLogos={true}
        title={t('section.perfil.public.noTrobat', 'Perfil no trobat')}
        lead={remot
          ? t('section.perfil.public.noTrobatTextRemot', 'No hi ha ningú amb este identificador, o la seua fitxa és privada. Les fitxes d’altres persones encara no es poden obrir en este servidor.')
          : t('section.perfil.public.noTrobatText', 'No hi ha ningú amb este identificador, o la seua fitxa és privada.')}
        labels={[{ text: 'Error', className: 'sdp-badge-system' }]}
        objecte={null}
      >
        <div className="sdp-alerta__accions">
          <Boto varietat="secundari" onClick={() => navigate('/perfil')}>{t('section.perfil.public.directori', 'Torna al directori')}</Boto>
        </div>
      </UniversalPage>
    );
  }

  return <FitxaPublica perfil={perfil} />;
}

/**
 * Ordre del Mestre (261021, prompt 261021_0015, tasca 7: «Perfil ciutadà:
 * reutilitza el mateix component atòmic») · «La pàgina» d'un agent IA al
 * Perfil (perfilModel.js, vista 'pagina'): la seua FitxaPublica, amb el DTO
 * del padró (perfilDeLaIADelPaquet) des de la fila de l'agent. Qui la veu ací
 * l'administra: és la seua fitxa («La teua fitxa», sense «Més opcions») i
 * «Edita la fitxa» no cal, «La fitxa» és l'apartat del costat. PerfilShell la
 * carrega a demanda (lazy): el Perfil no arrossega la fitxa pública si no
 * s'obri.
 */
export function PaginaDeLAgent({ identitat }) {
  const agent = identitat?.dades;
  if (!agent) return null;
  return <FitxaPublica perfil={{ ...perfilDeLaIADelPaquet(agent), propietari: true }} ambEdita={false} chrome="context" />;
}

/* Gauntlet 261030 (cicle 4, lang-ca-nomes-a-textsection) · La presentació
   de la fitxa, amb el lang que li dona la pàgina (useLlenguaDelContingut:
   només la de la IAIA el declara, i només amb la interfície en una altra
   llengua). Sense, renderRichText de sempre: el DOM no canvia. */
function PresentacioDeLaFitxa({ html }) {
  const lang = useLlenguaDelContingut();
  return renderRichText(html, { lang });
}

/**
 * Ordre del Mestre (261021, prompt 261021_0015, tasca 7: «Pàgina Única
 * Atòmica») · La fitxa pública ja carregada: la pinta /iaia (i qualsevol
 * fitxa de /gent, /empresa, /perfil…) i també el Perfil (/el-meu-perfil,
 * apartat «La pàgina» d'un agent IA), el mateix component i no una còpia. La
 * càrrega, l'error i el SEO són de la ruta (PerfilPublicSection): el Perfil no
 * canvia el títol del document.
 *   · Per a la IAIA MarIA, al peu de la presentació, el Selector de Realitat
 *     (sections/realitat/SelectorRealitat.jsx): qui la coneix tria, en el
 *     mateix lloc, quanta IA l'acompanya. /realitat redirigix ací.
 *   · `ambEdita` false lleva «Edita la fitxa»: al Perfil, «La fitxa» és
 *     l'apartat del costat.
 *   · `chrome` és el de la UniversalPage: 'full' a la ruta, 'context' dins
 *     del Workspace del Perfil (com «Les vistes») i a la columna dreta del Xat.
 *   · Pla 261027_0845 (Guarda Nocturna), P1-55 · `ambXat` false lleva
 *     «Escriu-li al xat» (i «Parla amb…» d'una IA) i «Comentar» de la barra
 *     blava: la pàgina viva d'una comunitat ja és dins del Xat
 *     (FitxaVivaDeComunitat).
 */
export function FitxaPublica({ perfil, ambEdita = true, ambXat = true, chrome = 'full' }) {
  const [revisioConnexions, setRevisioConnexions] = useState(0);
  const { t } = useUIActions();
  /* T6b · `locale`: la data de «Veïnat connectat amb tu», en la llengua de la fitxa. */
  const { externalConfig, locale, language = 'ca', llenguaDelText = language } = useUIState();
  const navigate = useNavigate();
  const { memberships = [], actor, setActor } = useIdentitat();
  /* Onada 11 (261010; refutació del front C, D12) · En remot, el directe
     /xat?amb=<id> amb la IAIA no s'obri: el servidor no coneix el seu UUID
     (crea_fil_directe falla i el Xat avisa) i, sense sessió, el fil de mostra
     que obri és el de Sóc de Poble, no el seu. El botó va on va la seua fila
     (rutaDelXatDeLaIAIA). `senseSessio` és el de useXat() (fora del
     proveïdor, el BUIT: false); el mode de dades es llig de la configuració,
     com a la càrrega de la ruta, i no de useXat(), que fora del proveïdor diu
     'remote' també en llavor. */
  const { senseSessio } = useXat();
  const modeHumaPur = esModeHumaPur(useNivellIaia());
  /* Gauntlet 261025_0545 (CUR-01) · «Veïnat connectat amb tu» és la llista
     de qui té la sessió (quiEmSegueix sense entitat): només a la fitxa de la
     persona que mira ara, comprovat en este pintat i no només amb el
     `propietari` de la càrrega. Sense proveïdor de sessió, el `propietari`. */
  const sessio = useSessioOpcional();
  const visor = clauDelVisor(sessio);
  const esDeQuiMira = !sessio || (sessio.currentUser?.id != null && String(sessio.currentUser.id) === String(perfil?.id));
  const modeDades = normalizeBackendConfig(externalConfig).dataMode;
  /* P1-11 (T5B-02) · L'aparador del peu: dins del Mur de l'App i per a una fitxa que publica. */
  const ambAparador = useHiHaMur() && teAparador(perfil);

  /* Norma del Mestre, 261004 (prompt 261004_1108, logotips) · La pàgina
     d'una entitat porta dalt el seu logotip. L'entitat del projecte es
     reconeix per l'identificador (rutaDAutoria torna la seua ruta,
     esRutaDelProjecte; des de l'Onada 8, el seu perfil; l'id remot
     el registra la resolució de l'app, pel slug i dins del poble actiu, i la
     càrrega d'esta fitxa quan es demana pel slug: auditoria de seguretat
     261019, F6), mai pel nom: el seu logotip
     rectangular, clar i fosc. Una altra entitat, el seu logo_url (l'avatar
     del perfil) resolt ací, que pot ser un sdp-media://: una sola imatge per
     als dos temes. Un grup no en porta (com abans).
     Correcció final (ordre del Mestre, 261004) · Només un sdp-media:// passa
     pel port (useResolvedAsset); un camí o una URL es resolen en el mateix
     render (resolveAsset). Abans tot passava pel hook, que torna '' en el
     primer render: el logotip entrava un commit més tard i la fitxa saltava
     fins a 600px. FitxaPublica no té eixides primerenques: el hook es crida
     sempre. */
  const esEntitat = perfil?.tipus === 'entitat';
  const esElProjecte = esEntitat && esRutaDelProjecte(rutaDAutoria({ tipus: perfil.tipus, id: perfil.id }));
  const logoCru = esEntitat && !esElProjecte && typeof perfil.avatar === 'string' ? perfil.avatar.trim() : '';
  const logoDelPort = useResolvedAsset(logoCru.startsWith('sdp-media://') ? logoCru : '');
  const logoPropi = logoCru.startsWith('sdp-media://') ? logoDelPort : (logoCru ? resolveAsset(logoCru) : '');
  const videoCru = typeof perfil?.heroVideo === 'string' ? perfil.heroVideo.trim() : '';
  const videoDelPort = useResolvedAsset(videoCru.startsWith('sdp-media://') ? videoCru : '');
  const videoCandidat = videoCru.startsWith('sdp-media://') ? videoDelPort : (videoCru ? resolveAsset(videoCru) : '');
  const videoPropi = videoCandidat ? fontVideoPropia(videoCandidat) : null;
  const posterCru = typeof perfil?.hero === 'string' ? perfil.hero.trim() : '';
  const posterDelPort = useResolvedAsset(posterCru.startsWith('sdp-media://') ? posterCru : '');
  const posterPropi = posterCru.startsWith('sdp-media://')
    ? (posterDelPort || undefined)
    : (posterCru ? resolveAsset(posterCru) : undefined);
  /* Ordre del Mestre (261022): les persones ja porten avatar a la barra
     taronja. Només els altres agents IA el conserven davant de l'H1. */
  const esAgentIA = perfil?.tipus === 'ia';

  /* Gauntlet 261016 (Bloc 3; regressió de la Fase 1, T1 «Dignitat de persona»)
     · Una persona no és una obra ni es categoritza: la seua fitxa pública no
     porta la píndola del tipus ni els drets d'autor (ni el desat ni el «© Nom»
     de reserva), com la seua targeta (UniversalCard) i la seua fitxa editable
     (perfilCamps.js · fitxaDeLectura). Mana el tipus de l'objecte representat,
     el del descriptor (objecteDePerfil), que també fa persona d'un tipus
     desconegut; sense descriptor, el del DTO. Es queden el poble i «La teua
     fitxa». L'entitat, el grup i la IA no canvien. */
  const objecte = objecteDePerfil(perfil);
  const etiquetaDelTipus = etiquetaTipusPerfilPublic(objecte?.tipus || perfil.tipus, {
    t,
    language: llenguaDelText
  });
  const esPersona = !etiquetaDelTipus;
  /* Gauntlet 261016 (Bloc 3.5.2; ordre del Mestre: «Prohibit mostrar
     entitats sense poble») · El poble que porta la fitxa; si no en porta cap
     i és una de les tres identitats del Mestre (clauFundacional: per id o per
     slug declarat, mai pel nom), el seu, La Torre de les Maçanes
     (POBLE_FUNDACIONAL). En llavor i en local les tres ja el porten; en remot
     una fila sense poble no el perd a la pantalla. Cap altra fitxa s'inventa
     cap poble: el poble desat sempre mana.
     Revisió adversarial del Gauntlet 261016 (encàrrec C) · En remot, només
     una fila amb l'id del servidor que declara la llavor
     (IDS_REMOTS_FUNDACIONALS): un homònim d'un altre poble, amb el mateix
     slug, ja no rep La Torre de les Maçanes. */
  const poble = perfil.poble || (clauFundacional(perfil) ? POBLE_FUNDACIONAL : '');
  /* P1-68 (decisió del Mestre 261028: «públic si el perfil és públic») · El
     @usuari d'una persona, només amb la fitxa publicada i en la forma del
     servidor (2610282100). perfil_public ja no el dona d'una fitxa privada;
     ací es torna a mirar, també per a la fitxa pròpia sense publicar. */
  const usuari = esPersona && perfil.publicat === true && typeof perfil.usuari === 'string' && FORMA_USERNAME.test(perfil.usuari)
    ? perfil.usuari : '';
  const etiquetes = [
    ...(etiquetaDelTipus ? [{ text: etiquetaDelTipus, className: perfil.esIA ? 'sdp-badge-accent' : 'sdp-badge-system' }] : []),
    /* D-R24.2-3 · El municipi que ja és el subtítol no es repetix en una
       etiqueta de la mateixa capçalera. La ubicació de la barra es conserva. */
    ...(poble && poble.trim() !== String(perfil.bio || '').trim() ? [{ text: poble, className: 'sdp-badge-category' }] : []),
    ...(usuari ? [{ text: `@${usuari}`, className: 'sdp-badge-tag' }] : []),
    ...(perfil.propietari ? [{ text: t('section.perfil.public.teua', 'La teua fitxa'), className: 'sdp-badge-tag' }] : [])
  ];

  /* T43 · La pertinença de qui mira (per id o per slug). En remot, el
     directori no diu `propietari` per a una organització: la pertinença sí. */
  const esOrganitzacio = perfil.tipus === 'entitat' || perfil.tipus === 'grup';
  /* Onada R17 (AH-R17-10; arbitratge R18) · La fitxa de Rentonar, reconeguda com
     la resta de les tres identitats del Mestre (clauFundacional: l'id o un àlies
     que declara la llavor, o un id remot declarat; mai el slug que torna el
     servidor ni el nom). Un grup «rentonar» d'un altre poble no la rep. */
  const esRentonar = esOrganitzacio && clauFundacional(perfil) === ENTITAT_RENTONAR_SLUG;
  const membership = esOrganitzacio
    ? memberships.find((m) => String(m.id) === String(perfil.id) || (perfil.slug && m.slug === perfil.slug)) || null
    : null;
  const administra = Boolean(membership) && esRolQueMana(membership.role);
  const actuaComEsta = administra && actor?.tipus === 'entitat' && String(actor.id) === String(membership.id);
  /* Ordre del Mestre (261021, prompt 261021_0015, tasca 7) · «Edita la fitxa»
     d'una IA obri el Perfil a la seua fitxa (l'agent del grup AGENTS IA,
     seleccioInicialDePerfil), no a la de la persona. */
  const rutaEdita = administra
    ? rutaFitxaOrganitzacio(membership.id)
    : (perfil.esIA ? rutaFitxaOrganitzacio(perfil.id) : '/el-meu-perfil');
  /* v1.2.28 · C4 · IDEA-412 (ordre del Mestre, 261128_0013: «l'acció d'editar va sempre i únicament com a icona
     de llapis ✏️ a la barra blava superior, just al costat esquerre del botó CONNECTAR», fora «Edita la fitxa» del
     cos) · El mateix permís de sempre (la fitxa pròpia o una organització que administres, i no dins del Perfil,
     ambEdita) ara encén el llapis de la barra blava (UniversalPage → PageFrame → BarraBlava), com a /projecte. */
  const potEditarLaFitxa = ambEdita && (perfil.propietari || administra);
  const correuPublic = esOrganitzacio ? String(perfil.correu || '').trim() : '';
  const mailto = correuPublic ? enllacMailto(correuPublic) : null;
  const adrecesFedivers = perfil.mastodon || perfil.fedivers || perfil.identitatFederada
    || (esElProjecte ? DESCRIPTOR_IDENTITAT_INSTITUCIONAL_SOCDEPOBLE.replicaPosseMastodon : null);
  const enllacosRelMe = adrecesFedivers
    ? construeixEnllacosRelMe(adrecesFedivers, {
      urlCanonicaSocDePoble: urlCanonica(rutaCanonicaDePerfil(perfil) || rutaDAutoria({ tipus: perfil.tipus, id: perfil.id }))
    })
    : [];
  /* P1-59 (b) (Llibre Mestre, Fita 23 i IDEA-45; guàrdia nocturna 261030) ·
     «📇 Descarrega el contacte (vCard)» a la fitxa d'una organització PÚBLICA
     (entitat o grup): la targeta es fa en local amb el que la pàgina ja
     ensenya (nom, poble, el correu si és públic i l'adreça de la fitxa).
     IDEA-25 (marató 261101_2143, B4) · I a la d'una persona PUBLICADA: el nom,
     el @usuari, la bio, el lema i l'adreça de la fitxa; mai cap correu,
     telèfon, adreça ni poble. V-03 · Totes dues passen per la porta única
     (vcardDePerfilPublic, utils/exportaVCard.js): la d'una organització és la
     de vcardOrganitzacio.js byte a byte (el mateix correu validat que el
     mailto). Mai la d'una IA, la d'una fitxa sense publicar ni la d'un tipus
     desconegut. Dins de l'app nativa un enllaç blob: no desa res (vegeu
     DetallPrivacitat): allí, cap botó. */
  const vcard = esAppNativa()
    ? null
    : vcardDePerfilPublic(perfil, { poble, url: urlCanonica(rutaCanonicaDePerfil(perfil) || rutaDAutoria({ tipus: perfil.tipus, id: perfil.id })) });
  /* Gauntlet 261016 (Bloc 3) · L'avís i el botó d'una IA porten el seu nom:
     abans deien «La IAIA MarIA» i «Parla amb la IAIA» per a qualsevol IA (un
     personatge del catàleg, com El Gall o Nano Banana). Per a la IAIA, pel seu
     id o pel seu slug declarat (agentIASeed), mai pel nom, els textos de
     sempre. Només ella respon amb frases fetes (la seua resposta fixa,
     localXat.js · RESPOSTA_IAIA): l'avís d'una altra IA no ho promet.
     Ordre del Mestre (261021, pla §8.1) · I ha de ser una IA: ara també decidix
     el logotip oficial, i una persona o una entitat que prenguera el slug
     «iaia-maria» no se l'ha de quedar (com navigation.js · esLaFitxaDeLaIAIA). */
  const esLaIAIA = Boolean(perfil.esIA) && (esIAIA(perfil.id) || esIAIA(agentIASeed(perfil.slug)?.id));
  /* Ordre del Mestre (261021, pla 261021_0015 §8.1: «Capçalera canònica del
     Mas») · A /iaia, la cara de la IAIA no es repetix davall de la barra
     taronja com a cercle de 300px: ja hi viu, a la mateixa barra. Damunt de
     l'H1 porta el logotip oficial rectangular de Sóc de Poble
     (DEFAULT_AUTHOR.logo), com totes les pàgines del Mas. La resta de fitxes
     (els altres agents del catàleg) seguixen amb el seu avatar redó
     (sdp-pedra-seca §11), i el d'una IA no és cap botó («clics honestos»). */
  const logoDeLaFitxa = (esElProjecte || esLaIAIA)
    ? DEFAULT_AUTHOR.logo
    : (logoPropi ? { clar: logoPropi, alt: altLogotipPerfilPublic(perfil.nom, llenguaDelText) } : null);
  const avatarDeLaFitxa = esAgentIA && !esLaIAIA && perfil.avatar ? {
    src: perfil.avatar,
    alt: altAvatarPerfilPublic(perfil.nom, llenguaDelText)
  } : null;
  /* El directe de sempre per a tothom; per a la IAIA, la conversa de la seua
     fila en cada mode de dades (en llavor i en local, el mateix directe).
     Gauntlet 261022_0225 (P4b-3) · La fitxa del paquet de la persona pilot
     (id d'un àlies seu: '0001', mai un UUID del servidor) va on va la seua fila
     del Xat: en llavor i en local, el directe del padró (rutaDelXatDeJavi); en
     remot sense sessió, el seu xat de només lectura. En remot amb sessió el
     servidor no en coneix el compte (crea_fil_directe rebutja '0001') i el
     botó no es pinta: cap clic que acabe en error.
     Pla 261027_0845 (Guarda Nocturna), P1-55 · Amb `ambXat` false (la pàgina
     viva d'una comunitat dins del Xat), cap botó de xat: ja s'és al Xat. */
  const esLaPilotDelPaquet = perfil.tipus === 'persona' && esLaPersonaDeContacte(perfil);
  /* xat-flux-04 (Gauntlet T7a, 261104) · Cap directe amb un mateix ni amb una
     entitat que representes: crea_fil_directe (2610081543) ho rebutja amb
     SDP-XAT-002 (p_altre_usuari = auth.uid(), o can_manage_organization:
     owner o admin, com `administra`) i localXat, «tu mateix»; el Xat en feia
     un toast i la persona es quedava a /xat?amb=… sense cap fil. Com «En
     privat» (esDeQuiMira), la fitxa pròpia (`propietari`) o la d'una entitat
     que administres no pinta «Escriu-li al xat»: la fila es queda amb «Edita
     la fitxa» (REV-PERF-7) i el xat comú, a Comentar → «En públic» (T63.2).
     Es queden «Parla amb…» d'una IA (en llavor, qui té sessió mana a Sóc de
     Poble i és propietari de la IAIA) i la persona pilot pel seu id (el del
     padró o l'UUID declarat): XatContext.creaFil la porta al servei tècnic
     (P1-70), també per id i mai pel slug.
     Onada R24.2 (revisió adversarial) · Llevat que qui té la sessió siga la
     persona pilot (esComptePersonaPilot de l'usuari de sessió: id d'un àlies,
     UUID declarat o correu acreditat): amb l'UUID declarat, el botó de la seua
     fitxa (/javillinares o /gent/<UUID>) l'enviava a /xat?amb=<el seu UUID>,
     el xat amb ell mateix («Encara no pots escriure't a tu mateix»). Per a
     ella, la fitxa de la persona pilot és la pròpia i no pinta el botó. */
  const esFitxaDeLaPilot = esLaPilotDelPaquet || esComptePersonaPilot({ id: perfil.id });
  const directeAmbUnMateix = !perfil.esIA && (esFitxaDeLaPilot
    ? esComptePersonaPilot(sessio?.currentUser)
    : (perfil.propietari === true || administra));
  const rutaDelXat = (!ambXat || directeAmbUnMateix) ? null : esIAIA(perfil.id)
    ? (modeHumaPur ? null : rutaDelXatDeLaIAIA(modeDades, senseSessio))
    : esLaPilotDelPaquet
      ? (senseSessio ? `/xat/${ID_FIL_DE_MOSTRA_DE_JAVI}` : rutaDelXatDeJavi(modeDades))
      : `/xat?amb=${encodeURIComponent(perfil.id)}`;
  const avisDIA = esLaIAIA
    ? t('section.perfil.public.iaText', 'La IAIA MarIA és una màquina de Sóc de Poble, en proves. Respon amb frases fetes i no substituïx cap persona de poble.')
    : omple(t('section.perfil.public.iaAltresText', '{nom} és una màquina de Sóc de Poble, en proves. No substituïx cap persona de poble.'), { nom: perfil.nom });
  const parlaAmbLaIA = esLaIAIA
    ? t('section.perfil.public.parlaIA', 'Parla amb la IAIA')
    : omple(t('section.perfil.public.parlaIAAltres', 'Parla amb {nom}'), { nom: perfil.nom });
  /* Revisió del Gauntlet 261022_0225 (REV-PERF-7) · Sense cap botó (la fitxa
     del paquet de la persona pilot en remot amb sessió, P4b-3, o mirada per
     ella mateixa, R24.2), la fila no es pinta: el seu marge deixava un forat
     davall de l'entradilla. */
  const ambAccions = Boolean(rutaDelXat) || (administra && !actuaComEsta);
  /* Gauntlet 261030 (cicle 2, traduir-fitxa-propia-veinat-connectat;
     decisió 7) · La fitxa pròpia d'una persona, mirada per ella, porta al peu
     el veïnat connectat amb ella («Esta llista només la veus tu»): Traduir no
     hi envia res (el botó avisa). La fitxa que veuen els altres es traduïx. */
  const ambVeinatConnectat = esPersona && perfil.propietari && esDeQuiMira;
  /* v1.2.28 · C3 · Les pestanyes de connexions del peu: com el bloc d'abans, mai a la fitxa pròpia (hi va el veïnat connectat).
     Gauntlet v1.2.28 · Ni quan la lectura calla (useConnexionsAlPeu): cap pestanya buida i, sense aparador, cap regió. */
  const connexionsAlPeu = useConnexionsAlPeu({ perfil, config: externalConfig, visor, revisio: revisioConnexions });
  const ambConnexionsAlPeu = !ambVeinatConnectat && connexionsAlPeu.ambConnexions;
  /* Gauntlet 261030 (Fase 3, TC3.2; traduir-contingut-de-membres) · I només
     una fitxa pública (DTO `publicat`: is_public de la persona, visibility
     'public' de l'organització): la d'una entitat només per als membres, o
     una fitxa privada que només veu qui la té, no ix cap al motor. Sense la
     marca, tampoc (fallada tancada). */
  const fitxaTraduible = perfil.publicat === true && !ambVeinatConnectat;
  const [denunciaLssiOberta, setDenunciaLssiOberta] = useState(false);
  const [denunciaLssiMuntada, setDenunciaLssiMuntada] = useState(false);
  /* Onada R32.14 (integració de Gemini R32.13) · Ni la fitxa pròpia (directeAmbUnMateix, també la de la persona
     pilot mirada per ella mateixa, R24.2) ni la de la persona de contacte del paquet (institucional, com la del
     projecte; en remot el servidor no la coneix) oferixen l'avís LSSI: cap fila d'accions buida (REV-PERF-7). */
  const potNotificarLssi = !perfil.propietari && !perfil.esIA && !esElProjecte && !administra
    && !directeAmbUnMateix && !esLaPilotDelPaquet
    && (perfil.tipus === 'persona' || perfil.tipus === 'entitat');
  const txDenunciaLssi = textosDenunciaContingut(llenguaDelText);
  const obriDenunciaLssi = () => {
    setDenunciaLssiMuntada(true);
    setDenunciaLssiOberta(true);
  };

  return (
    <UniversalPage
      chrome={chrome}
      layout="contained"
      traduccio={fitxaTraduible}
      /* Gauntlet 261030 (cicle 4, lang-ca-nomes-a-textsection) · Decisió del
         Mestre (261030): «lang="ca" al contingut original en valencià». La
         fitxa de la IAIA (nom, presentació, lema i la targeta de l'Ànima) és
         text del projecte, en valencià: amb la interfície en una altra llengua
         en porta el lang. La d'una persona o una entitat no declara cap
         llengua: l'escriu qui vol, en la llengua que vol. */
      llenguaDelContingut={esLaIAIA ? 'ca' : null}
      title={perfil.nom}
      subtitle={perfil.bio || undefined}
      lead={perfil.lema || undefined}
      heroImage={perfil.hero || undefined}
      heroAlt={perfil.hero ? perfil.nom : ''}
      /* Derogat el showLogos={false} (ordre del Mestre, 261004): una entitat
         porta el seu logotip; una persona o la IA, el seu avatar redó. */
      logoEntitat={logoDeLaFitxa}
      avatarAutor={avatarDeLaFitxa}
      labels={etiquetes}
      copyright={esPersona ? undefined : (perfil.copyright || (esRentonar ? ATRIBUCIO_PERFIL_RENTONAR : `© ${perfil.nom}`))}
      /* T51 · la data real de la fitxa: `creat` i `modificat` del PerfilPublic
         (created_at i updated_at de la fila, que supabase/perfils.js i
         localPerfils.js ja passen). Sense ells no hi ha pastilla: mai la d'ara. */
      {...dataHoraDeBarra({ creat: perfil.creat, modificat: perfil.modificat })}
      /* T66 · L'espai central de la barra taronja, en lectura: l'emoticona
         triada (DTO PerfilPublic.emoticona) o la cel·la buida. Mai la ploma.
         Onada 8 (261009) · «Un clic a QUALSEVOL boina taronja porta SEMPRE al
         perfil públic»: la boina de la fitxa porta a la fitxa mateixa, per la
         seua ruta pública (rutaPublicaDePerfil; el pilot, a /socdepoble).
         Abans no era cap enllaç.
         Prompt 261014_0400 (ordre del Mestre, tasca 4: «Quan l'usuari actua
         com a Sóc de Poble, la barra taronja ha de carregar automàticament
         l'autoria oficial», el PNG verd, «evitant en qualsevol cas la silueta
         negra») · La fitxa del pilot (esElProjecte, el mateix que hi fixa el
         logotip de damunt de l'H1) porta el PNG verd oficial, com l'editor,
         «Les vistes» i «El compte» (avatarDeLaBarraDeFitxa, fitxaDePerfil.js).
         El nom, el poble i l'enllaç no canvien. */
      topBarData={{
        authorName: perfil.nom,
        authorAvatar: esElProjecte ? DEFAULT_AUTHOR.avatarUrl : (perfil.avatar || ''),
        authorLocation: poble, emoticona: perfil.emoticona || '',
        /* v1.2.28 · VER-9 (Onada 2) · L'adreça pública de la fitxa (rutaPublicaDePerfil).
           Gauntlet v1.2.28 · La fitxa del projecte (esElProjecte, la mateixa decisió que el logotip i
           l'avatar) porta a /socdepoble com la resta de boines (rutaDAutoria), també si l'UUID del
           node no és el declarat: rutaPublicaDePerfil no el coneix. La canònica del <head> no canvia. */
        authorHref: esElProjecte ? RUTA_PERFIL_PROJECTE : rutaPublicaDePerfil(perfil),
        ...(videoPropi ? {
          heroComponent: (
            <div className="sdp-hero-video">
              <video
                className="sdp-hero-video__player"
                src={videoPropi}
                poster={posterPropi}
                controls
                playsInline
                /* v1.2.19 · P0-CONSOLA-ZERO (Mestre, 22-11-2026 00:02) · Res de xarxa en repòs: el vídeo, en prémer «reproduir». */
                preload="none"
              />
            </div>
          )
        } : null)
      }}
      onConnect={rutaConnectarPerfil(perfil) ? () => navigate(rutaConnectarPerfil(perfil)) : false}
      {...(potEditarLaFitxa ? { showEdit: true, onEdit: () => navigate(rutaEdita), editLabel: t('section.perfil.public.edita', 'Edita la fitxa') } : null)}
      /* Fase D (261020, tasca 2; crítica 261020, 6) · Des de 2610181800 els
         perfils són públics per defecte: nom, avatar i presentació són
         contingut de la gent, i Google Play demana poder-los denunciar i
         bloquejar. «Més opcions» a la barra taronja, mai a la fitxa pròpia
         (ni a la del pilot, la IAIA o una entitat que representes:
         objectiuDeTargeta). */
      ambModeracio={!perfil.propietari}
      /* Pla 261027_0845 (Guarda Nocturna), P1-55 (revisió adversarial) · Amb
         `ambXat` false, tampoc «Comentar» a la barra blava: el xat comú
         d'una entitat és la mateixa comunitat on ja s'és (UniversalPage:
         onComment={false} vol dir «sense botó»). Per defecte, cap prop nova. */
      {...(ambXat ? null : { onComment: false })}
      /* T63.2 (doctrina del Mestre, 260928) · Comentar d'una persona o d'una IA
         és el missatge directe de sempre (/xat?amb=); d'una entitat o d'un
         grup, el xat comú de la seua pàgina (la Comunitat). «Escriu-li al xat»
         continua sent el directe per a tothom (llevat de la fitxa del paquet
         de la persona pilot, P4b-3, i de la fitxa pròpia o d'una entitat que
         administres, on no es pinta: xat-flux-04, 261104). */
      objecte={objecte}
      /* P1-11 (pla 261024_2230, T5B-02; ordre del Mestre 261024 18:21) · Al
         peu, fora de l'article (revisió adversarial 261024), l'aparador de la
         fitxa: el que la persona, l'empresa, l'entitat o el grup ha publicat
         al Mur, al Mercat i a l'Agenda, en pestanyes (PublicacionsDeLaFitxa).
         Una IA no en porta, ni una peça fora del Mur de l'App: cap regió
         buida. Cap botó de seguir: la relació passa per «Connectar»
         (onConnect, /connectar). */
      /* v1.2.28 · C3 (pla 261128_0115 §BLOC C2; IDEA-412) · El peu porta ara, a més de l'aparador, les connexions
         públiques que abans anaven dins de l'article, en pestanyes del PillToggle (PeuDeLaFitxa.jsx). */
      peuDePagina={ambAparador || ambConnexionsAlPeu ? (
        <PeuDeLaFitxa perfil={perfil} t={t} idioma={llenguaDelText} ambAparador={ambAparador} ambConnexions={ambConnexionsAlPeu}
          config={externalConfig} visor={visor} revisioConnexions={revisioConnexions} onConnexionsCallades={connexionsAlPeu.onCallat} />
      ) : null}
      etiquetaPeuDePagina={etiquetaDelPeuDeLaFitxa({ perfil, ambAparador, ambConnexions: ambConnexionsAlPeu, idioma: llenguaDelText, t })}
    >
      {/* Ordre del Mestre (261021) · Botó centrat amb respiració sota el lema, seguit de l'avís */}
      {ambAccions ? (
        <div className="sdp-alerta__accions sdp-alerta__accions--centrades">
          {rutaDelXat ? (
            <Boto varietat="primari" icona={perfil.esIA ? Bot : MessageCircle} onClick={() => navigate(rutaDelXat)}>
              {perfil.esIA ? parlaAmbLaIA : t('section.perfil.public.escriu', 'Escriu-li al xat')}
            </Boto>
          ) : null}
          {administra && !actuaComEsta ? (
            <Boto varietat="secundari" icona={UserCheck} onClick={() => setActor?.('entitat', membership.id)}>
              {omple(t('section.perfil.public.actuaCom', 'Actua com a {nom}'), { nom: perfil.nom })}
            </Boto>
          ) : null}
        </div>
      ) : null}
      {perfil.esIA ? (
        <Alerta to="avis" titol={t('section.perfil.public.iaTitol', 'Este perfil és una intel·ligència artificial')}>
          {avisDIA}
        </Alerta>
      ) : null}
      {actuaComEsta ? <p role="status" className="sdp-perfil-public__meta">{omple(t('section.perfil.public.actuaComEsta', 'Ara actues com a {nom}.'), { nom: perfil.nom })}</p> : null}
      {mailto || enllacosRelMe.length > 0 || vcard ? (
        <div ref={adoptaEstilsFitxaDetall} className="sdp-perfil-public__contacte">
          {mailto ? (
            <p className="sdp-perfil-public__meta">
              {t('section.perfil.public.correuEtiqueta', 'Correu: ')}
              <a href={mailto}>{correuPublic}</a>
            </p>
          ) : null}
          {enllacosRelMe.length > 0 ? (
            <p
              className="sdp-perfil-public__meta"
              data-compte-institucional={esElProjecte ? COMPTE_INSTITUCIONAL_CANONIC : undefined}
            >
              {t('section.perfil.public.fediversEtiqueta', 'Fedivers: ')}
              {enllacosRelMe.map((item, idx) => (
                <span key={item.profileUrl}>
                  {idx > 0 ? ', ' : null}
                  <a rel="me noopener noreferrer" href={item.profileUrl} target="_blank">{item.handle}</a>
                </span>
              ))}
            </p>
          ) : null}
          {/* P1-59 (b) i IDEA-25 · La targeta de contacte (.vcf), al costat del correu públic d'una organització (el d'una persona no ix mai). */}
          {vcard ? (
            <div className="sdp-alerta__accions sdp-perfil-public__accions">
              <Boto varietat="secundari" icona={Contact} onClick={() => desaVcard(vcard, nomFitxerVcard(perfil.nom))}>
                {t('section.perfil.public.vcard', 'Descarrega el contacte (vCard)')}
              </Boto>
            </div>
          ) : null}
        </div>
      ) : null}
      {/* Ordre del Mestre (261007, «cards de veritat») · Les targetes
          incrustades de la presentació, sincronitzades amb el seu original. */}
      {perfil.presentacioHtml ? (
        <ProveidorSincronitzacioTargetes>
          <PresentacioDeLaFitxa html={esLaIAIA ? presentacioAmbLaTargetaDeLAnima(perfil.presentacioHtml) : perfil.presentacioHtml} />
        </ProveidorSincronitzacioTargetes>
      ) : null}
      {/* Onada R17 (AH-R17-10) · A la fitxa de Rentonar, davall de la presentació,
          el seu arxiu històric, estatutari i el model d'acta (tros diferit). */}
      {esRentonar ? (
        <Suspense fallback={null}>
          <DocumentacioHistoricaRentonar />
        </Suspense>
      ) : null}
      {/* Ordre del Mestre (261021, prompt 261021_0015, tasca 7) · Al peu de la
          presentació de la IAIA, el Selector de Realitat dels 4 nivells: fora
          de l'article de la presentació i sense cap regió viva. */}
      {esLaIAIA ? <SelectorRealitat /> : null}
      {/* T6b (IDEA-14; decisió del Mestre, 261024) · Qui és seguit ho sap: a
          la fitxa pròpia d'una persona, qui la seguix (quiEmSegueix), al peu.
          Mai a la d'una altra persona, ni a la d'una entitat, un grup o una IA
          (qui seguix una entitat ho veu qui l'administra, a «El compte»).
          Sense la capacitat 'seguiments', res.
          Gauntlet 261025_0545 (CUR-01) · I només per a qui mira ara, amb la seua clau. */}
      {ambVeinatConnectat ? <>
        <GentQueEtSegueix config={externalConfig} t={t} locale={locale} visor={visor} />
        <VisibilitatConnexions tipus="persona" id={perfil.id} config={externalConfig} t={t} visor={visor} />
      </> : null}
      {/* v1.2.28 · C3 · Les connexions públiques són ara al peu (PeuDeLaFitxa); ací només en queda la visibilitat per a qui administra. */}
      {['persona', 'entitat', 'grup'].includes(perfil.tipus) && !ambVeinatConnectat && administra ? (
        <VisibilitatConnexions onCanvi={() => setRevisioConnexions(n => n + 1)} tipus="entitat" id={perfil.id} config={externalConfig} t={t} visor={visor} />
      ) : null}
      {potNotificarLssi ? (
        <div className="sdp-alerta__accions sdp-alerta__accions--centrades">
          <Boto varietat="fantasma" icona={Flag} onClick={obriDenunciaLssi}>
            {txDenunciaLssi.botoObrirPerfil}
          </Boto>
        </div>
      ) : null}
      {potNotificarLssi && denunciaLssiMuntada ? (
        <Suspense fallback={null}>
          <DialegDenunciaContingut
            obert={denunciaLssiOberta}
            onTanca={() => setDenunciaLssiOberta(false)}
            objectiu={{
              tipus: perfil.tipus,
              id: perfil.id,
              titol: perfil.nom,
              autor: { tipus: perfil.tipus, id: perfil.id, nom: perfil.nom },
              bloquejable: true
            }}
            idioma={llenguaDelText}
            config={externalConfig}
          />
        </Suspense>
      ) : null}
    </UniversalPage>
  );
}
