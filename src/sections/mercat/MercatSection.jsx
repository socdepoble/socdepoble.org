import ProjeccionsEnSuperficie from '../../components/universal/workspace/ProjeccionsEnSuperficie.jsx';
import { adoptaFullDiferit } from '../../config/fullDiferit.js';
import cssLlistesEscalables from '../../css/diferit-llistes-escalables.css?inline';
import { adoptaEstilsTaulellFeed } from '../../components/universal/estilsTaulellFeed.js';
import { gestionaTeclaGraella } from '../../components/universal/workspace/navegacioTeclat.js';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import { ContentProvider } from '../../components/universal/ContentProvider';

import { useSEO } from '../../hooks/useSEO';
import { useMur } from '../mur/MurContext';
import { useUIActions } from '../../app/contexts/UIContext';
import { Carregant, Boto } from '../../components/PedraSeca/index.js';
// T2 · El mateix estat d'error que el Mur (un sol contracte per a les dues seccions).
import { EstatErrorDades } from '../mur/EstatErrorDades.jsx';
/* Revisió del 261007 (M3-12) · Les props de la targeta d'un producte (boina,
   data, drets, foto, etiquetes) viuen a targetaDeProducte.js: la mostra del
   catàleg passa pel mateix camí.
   Esmena 2 del pla 261007_1645 · La targeta de cada producte és
   TargetaDelMercat (extracció pura del JSX d'ací): la mateixa de l'històric de
   l'actor (PublicacionsDeLActor) al peu d'una publicació oberta
   (PublicacioDetall; l'editor de Notes ja no en porta, F45). */
import { TargetaDelMercat } from './TargetaDelMercat.jsx';
import { totsPublics } from '../../components/universal/traduccio/visibilitatTraduible.js';
/* IDEA-61 (T0, prompt 261102_1532) · El botó «Publicar un producte» a la
   ranura accioPrincipal de la UniversalPage: la mateixa porta que
   /page/publicar_mur (PortaDePagina), cap a l'editor amb l'àmbit fixat. */
import { PortaDePagina } from '../../components/PedraSeca/organismes/PortesTargeta.jsx';
import { esFitxaDAmbit, esVisibleALaLlista } from '../../utils/publicacioUniversal.js';
import { ComptadorDePublicacions } from '../mur/ComptadorDePublicacions.jsx';

const RUTA_PUBLICAR_PRODUCTE = '/notes?ambit=mercat';
const adoptaEstilsLlistesEscalables = (node) => {
  if (node) adoptaFullDiferit(node, 'llistes-escalables', cssLlistesEscalables);
};

/* Decisió 4 del Mestre (261007) · «Carregar-ne més». Un useMur sense
   paginació (un doble d'abans de la Decisió 4) no en porta: cap botó. */
const SENSE_MES = () => false;
const SENSE_ERROR = () => null;
const SENSE_CARREGA = async () => false;

/* idea61-04 (Gauntlet T7a, 261104) · Com SeccioVertical: una fitxa d'àmbit
   'tancada' no ix a la llista (esVisibleALaLlista), i la targeta del Mercat no
   pinta cap estat. Només les fitxes d'àmbit: un producte de sempre (sense
   `ambit`) es pinta com abans, porte el que porte (Llei del Píxel). El detall
   per enllaç continua obert. La traducció continua mirant tots els productes
   carregats (totsPublics), també els amagats: més prudent, i com abans. */
const esProducteVisible = (item) => !esFitxaDAmbit(item) || esVisibleALaLlista(item);

export default function MercatSection() {
  const {
    sortedMarketItems, status, error, refresh,
    carregaMes = SENSE_CARREGA, hiHaMes = SENSE_MES, carregantMes = SENSE_MES, errorMes = SENSE_ERROR
  } = useMur();
  const { t, language = 'ca' } = useUIActions();
  const productes = (sortedMarketItems || []).filter(item => item && !Object.hasOwn(item, 'projeccioCataleg')).filter(esProducteVisible);
  /* Decisió 4 · Els productes de més enllà dels primers 50. hiHaMes ja inclou
     teCapacitat('paginacioSeccions'); si la càrrega falla, l'avís és el de
     sempre i «Torna-ho a provar» torna a demanar la mateixa pàgina. */
  const errorDeMes = errorMes('mercat');
  const mostraMes = () => carregaMes('mercat');

  useSEO({
    title: t('section.mercat.kicker', 'Mercat'),
    description: t('section.mercat.subtitle', 'Explora els productes i les ofertes disponibles.')
  });

  const config = {
    title: t('section.mercat.kicker', 'Mercat'),
    /* v1.2.28 · IDEA-402 · Amb el Mercat carregat, l'H2 diu quantes publicacions es veuen (el mateix
       nombre que la pestanya Mercat del /mur), amb «+» si encara n'hi ha per carregar (Gauntlet);
       mentre carrega o falla, el rètol de sempre. */
    subtitle: status === 'ready'
      ? <ComptadorDePublicacions quantes={productes.length} language={language} mes={hiHaMes('mercat')} />
      : t('section.mercat.title', 'Productes i intercanvis'),
    lead: t('section.mercat.subtitle', 'Explora els productes i les ofertes disponibles.'),
    chrome: "feed",
    showLogos: true,
    /* v1.2.17 · El full del mode de taulell viatja amb esta secció, no amb l'arrencada (estilsTaulellFeed.js). */
    adoptaEstilsChrome: adoptaEstilsTaulellFeed
  };
  /* IDEA-61 (T0, prompt 261102_1532) · «Publicar un producte»: verb i nom
     iguals (el nom accessible conté el text visible, WCAG 2.5.3). */
  const textPublicar = t('section.mercat.publicar', 'Publicar un producte');
  const portaPublicar = { id: 'publicar', verb: textPublicar, nom: textPublicar, desti: RUTA_PUBLICAR_PRODUCTE, varietat: 'primari' };

  return (
    <ContentProvider initialConfig={config}>
      {/* Gauntlet 261030 (Fase 3, TC3.2) · Traduir només si tots els
          productes són públics: un del veïnat (només per als membres)
          l'apaga (traduccio/visibilitatTraduible.js). */}
      {/* v1.2.28 · C3 (IDEA-395, Llei Fractal) · A la barra taronja, la data real de l'últim producte publicat.
          Gauntlet v1.2.28 · Dels productes que la pàgina pinta: mai una fitxa d'àmbit tancada que la llista amaga. */}
      <UniversalPage traduccio={totsPublics(sortedMarketItems)} {...dataUltimaPublicacio(productes)} accioPrincipal={<PortaDePagina porta={portaPublicar} />}>
        {status === 'loading' ? <Carregant etiqueta={t('section.mercat.carregant', 'Carregant els productes…')} /> : null}
        {status === 'error'
          ? <EstatErrorDades titol={t('section.mercat.error', 'No s’ha pogut carregar el Mercat')} error={error} onReintenta={refresh} />
          : null}
        {status === 'ready' && !productes.length ? <p role="status">
          {t('section.mercat.buit', 'Encara no hi ha productes publicats en este poble.')}
        </p> : null}
        <ProjeccionsEnSuperficie desti="mercat" />
        <div
          ref={adoptaEstilsLlistesEscalables}
          className="sdp-card-grid sdp-graella-escalable"
          data-graella-teclat=""
          onKeyDown={gestionaTeclaGraella}
        >
          {/* Esmena 2 (261007_1645) · el descriptor, Connectar i el peu, a
              TargetaDelMercat: el JSX de sempre, píxel a píxel. */}
          {productes.map((item) => <TargetaDelMercat key={item.id} item={item} />)}
        </div>
        {/* Decisió 4 del Mestre (261007) · «Carregar-ne més», al final de la
            llista i només amb més pàgines. Sense, el DOM és el de sempre. */}
        {errorDeMes
          ? <EstatErrorDades titol={t('section.mercat.error', 'No s’ha pogut carregar el Mercat')} error={errorDeMes} onReintenta={mostraMes} />
          : hiHaMes('mercat')
            ? (
              <div className="sdp-camp sdp-camp--centrat">
                <Boto carregant={carregantMes('mercat')} onClick={mostraMes}>{t('section.mur.loadMore', 'Mostra més')}</Boto>
              </div>
            )
            : null}
      </UniversalPage>
    </ContentProvider>
  );
}
