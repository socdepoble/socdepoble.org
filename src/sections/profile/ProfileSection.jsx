import { useEffect, useState } from 'react';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { Alerta, Boto, Carregant, UniversalCard, UniversalSearch } from '../../components/PedraSeca';
import { PortaDePagina } from '../../components/PedraSeca/organismes/PortesTargeta.jsx';
import { gestionaTeclaGraella } from '../../components/universal/workspace/navegacioTeclat.js';
import { encapcalamentDeTargeta } from '../../components/universal/editorial.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import { useUIActions } from '../../app/contexts/UIContext';
import { useNavigate, useSearchParams } from '../../app/contexts/RouterContext';
import { useSEO } from '../../hooks/useSEO';
import { useResolvedAsset } from '../../hooks/useResolvedAsset.js';
import { objecteDePerfil, rutaConnectarPerfil, rutaXatDePagina } from '../../config/navigation.js';
import { resolRecursPropi } from '../../config/assetResolver.js';
import { esMitjaOpac } from '../../utils/mitjaOpac.js';
import { fontVideoPropia } from '../../utils/sanitize.js';
import { EstatErrorDades } from '../mur/EstatErrorDades.jsx';
import SubnavigacioPoblesIGent from '../pobles/SubnavigacioPoblesIGent.jsx';
import { encapcalamentDirectoriGent, textosSubnavPoblesGent } from '../pobles/subnavigacioPoblesIGentModel.js';
import {
  entradesDelDirectori, filtraDirectori, filtreAmbPersones, filtreDelDirectori, textosDelDirectoriGent
} from './directoriGentModel.js';
import { useDirectoriGent } from './useDirectoriGent.js';

/* Les targetes que es pinten de cop; «Mostra més» n'afig altres tantes. */
export const PAS_TARGETES_DIRECTORI = 24;
/* La consulta viatja al servidor quan la persona para d'escriure. */
const REBOT_CERCA_MS = 300;

/**
 * Una targeta del directori. Persona: Dignitat Humana (cap etiqueta ni categoria; el poble a la barra taronja).
 * Entitat o grup: el tipus real de la fila (kind: Empresa, Entitat, Grup o Ajuntament, en la llengua de la
 * interfície), mai el «role: 'Empresa'» del catàleg congelat, i el botó secundari «Anar al xat» (PS-07).
 * El vídeo de capçalera d'una entitat, com a EntitatsDelPoble (R22.1): una referència opaca es resol pel port.
 */
function TargetaDelDirectori({ entrada, textos, t, navigate }) {
  const { tipus, id, nom, ruta } = entrada;
  const esPersona = tipus === 'persona';
  const capcalera = encapcalamentDeTargeta(entrada.fila, { author: nom, location: entrada.poble, t });
  const videoCru = entrada.heroVideo;
  const videoDelPort = useResolvedAsset(esMitjaOpac(videoCru) ? videoCru.replace(/^sdp-media:/i, 'sdp-media:') : '');
  const videoHero = videoCru ? fontVideoPropia(esMitjaOpac(videoCru) ? videoDelPort : resolRecursPropi(videoCru)) : null;
  const imatge = videoHero ? (resolRecursPropi(entrada.hero || entrada.avatar) || undefined) : (entrada.avatar || entrada.hero || undefined);
  const perfil = { tipus, id, nom, kind: entrada.kind };
  const objecte = objecteDePerfil(perfil) || undefined;
  const connectar = rutaConnectarPerfil(perfil);
  const verbXat = t('section.xat.anarAlXat', 'Anar al xat');
  const desti = esPersona ? null : rutaXatDePagina(objecteDePerfil(perfil));
  const portaXat = desti
    ? <PortaDePagina porta={{ id: 'xat-de-l-entitat', verb: verbXat, nom: `${verbXat} ${nom}`, desti, varietat: 'secundari' }} varietat="secundari" />
    : null;
  return (
    <UniversalCard
      author={capcalera.author}
      authorHref={ruta || undefined}
      avatarUrl={entrada.avatar || undefined}
      location={capcalera.location}
      date={capcalera.date}
      time={capcalera.time}
      dateTime={capcalera.dateTime}
      imageUrl={imatge}
      videoUrl={videoHero || undefined}
      imageAlt={nom}
      title={nom}
      subtitle={esPersona ? undefined : textos.tipus[entrada.kind] || textos.tipus.entity}
      body={(esPersona ? entrada.lema || entrada.bio : entrada.bio || entrada.lema) || ''}
      labels={[]}
      accio={portaXat}
      etiquetesAmbAccio
      mainHref={ruta || undefined}
      onMainClick={ruta ? (e) => { e.preventDefault(); navigate(ruta); } : undefined}
      hasFooter={true}
      showTranslate={true}
      showComment={true}
      showShare={true}
      showConnect={true}
      objecte={objecte}
      onConnect={connectar ? () => navigate(connectar) : undefined}
    />
  );
}

/**
 * R21.5 → v1.2.28 · C3 (IDEA-403, VER-9 §2.3 i §4.3.3) · El directori viu de persones, entitats i col·lectius
 * (/perfil, «Gent i Entitats»). Les dades són les reals del port neutral, en paral·lel: les organitzacions
 * públiques (listPublicOrganizations) i, si el node la té, les persones públiques (listPublicProfiles). Ja no
 * llig el catàleg congelat de CoreContentContext (agents, setembre de 2026) ni passa cap preloadedItem a la
 * fitxa: cada targeta porta a la ruta canònica única de la fitxa (rutaDeLEntrada). La IAIA no hi és: és una IA,
 * no una persona ni una entitat del poble (IDEA-403; té /iaia i el Xat).
 * Cerca (al servidor i plegada al client), filtre per tipus (?tipus=, directoriGentModel.js), «Mostra més» i,
 * a la barra taronja, la data real de l'última alta o canvi del directori (Llei Fractal, IDEA-395).
 */
export default function ProfileSection() {
  const { t, language } = useUIActions();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filtre = filtreDelDirectori(params.get('tipus'));
  const [cerca, setCerca] = useState('');
  const [consulta, setConsulta] = useState('');
  const [visibles, setVisibles] = useState(PAS_TARGETES_DIRECTORI);
  const textos = textosDelDirectoriGent(language);

  useEffect(() => {
    const neta = cerca.trim();
    if (neta === consulta) return undefined;
    const rellotge = setTimeout(() => { setConsulta(neta); setVisibles(PAS_TARGETES_DIRECTORI); }, REBOT_CERCA_MS);
    return () => clearTimeout(rellotge);
  }, [cerca, consulta]);

  const directori = useDirectoriGent({ consulta });
  const totesLesEntrades = entradesDelDirectori(directori.entitats, directori.persones);
  const entrades = filtraDirectori(totesLesEntrades, { filtre, consulta: cerca });
  const mostrades = entrades.slice(0, visibles);
  const hiHaMes = entrades.length > visibles || (filtreAmbPersones(filtre) && directori.hiHaMesPersones);

  const canviaFiltreTipus = (valor) => {
    const next = new URLSearchParams(params);
    const canonic = filtreDelDirectori(valor);
    if (canonic === 'tots') next.delete('tipus');
    else next.set('tipus', canonic);
    setVisibles(PAS_TARGETES_DIRECTORI);
    if (next.toString() !== params.toString()) setParams(next, { replace: false });
  };
  const mostraMes = () => {
    setVisibles((valor) => valor + PAS_TARGETES_DIRECTORI);
    if (entrades.length <= visibles + PAS_TARGETES_DIRECTORI && filtreAmbPersones(filtre)) return directori.carregaMesPersones();
    return undefined;
  };

  const reservesCap = encapcalamentDirectoriGent(language);
  const { titol, subtitol } = encapcalamentDirectoriGent(
    language,
    t('section.profile.title', reservesCap.titol),
    t('section.profile.subtitle', reservesCap.subtitol)
  );
  /* P0-SEO-UNIVERSAL (ordre del Mestre, 13-11-2026) · El head del directori diu el que la pàgina
     ja pinta (el títol i el subtítol de dalt): abans només hi havia la reserva «Perfil». La ruta
     continua sense indexar (useSEO.js · PRIVATE): el build en prerenderitza l'OpenGraph amb les
     mateixes claus (tooling/seo/build-social-manifest.mjs · LLISTA_DEL_DIRECTORI). */
  useSEO({ title: titol, description: subtitol });

  /* Arbitratge de l'integrador (CX-2) · Un error del directori de persones no tomba /perfil: les entitats es veuen i
     la part de persones porta un avís sobri amb «Torna-ho a provar», sense cap error a la consola. */
  const avisPersones = directori.errorPersones && filtreAmbPersones(filtre) ? (
    <Alerta to="avis" titol={textos.errorPersones} accions={(
      <Boto onClick={directori.refresh}>{t('common.reintenta', 'Torna-ho a provar')}</Boto>
    )} />
  ) : null;
  let cos;
  /* Gauntlet v1.2.28 · Mentre es torna a llegir (una cerca nova, «Torna-ho a provar»), la graella d'abans es queda; només
     si el filtre del client no en deixa cap, «Carregant» en lloc d'un «cap resultat» que encara no se sap. */
  if (directori.estat === 'loading' || (directori.revalidant && !entrades.length)) {
    cos = <Carregant etiqueta={t('loading.content', 'Carregant contingut...')} />;
  } else if (directori.estat === 'error' && !entrades.length) {
    cos = <EstatErrorDades titol={textos.error} error={directori.error} onReintenta={directori.refresh} />;
  } else if (!entrades.length && avisPersones) {
    cos = avisPersones;
  } else if (!entrades.length) {
    /* v1.2.28 · Integració C3 × C4 Gauntlet · Un filtre buit amb el directori ple no diu «ningú al directori»:
       diu que no hi ha cap fitxa d'este tipus (Grups sense cap grup, per exemple), amb el text de les píndoles. */
    const missatge = cerca.trim() ? textos.senseResultats
      : filtre === 'persona' && !directori.tePersones ? textos.sensePersones
        : filtre !== 'tots' && totesLesEntrades.length ? textosSubnavPoblesGent(language).buitTipus : textos.buit;
    cos = <p role="status" className="sdp-paragraf-centrat">{missatge}</p>;
  } else {
    cos = (
      <>
        <div className="sdp-card-grid" onKeyDown={gestionaTeclaGraella}>
          {mostrades.map((entrada) => (
            <TargetaDelDirectori key={entrada.clau} entrada={entrada} textos={textos} t={t} navigate={navigate} />
          ))}
        </div>
        {avisPersones}
        {hiHaMes ? (
          <div className="sdp-camp sdp-camp--centrat">
            <Boto carregant={directori.carregantMes} onClick={mostraMes}>{t('section.mur.loadMore', 'Mostra més')}</Boto>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <UniversalPage
      title={titol}
      subtitle={subtitol}
      chrome="system"
      showLogos={true}
      {...dataUltimaPublicacio(entrades.map((entrada) => entrada.fila))}
    >
      <SubnavigacioPoblesIGent
        actiu="perfil"
        idioma={language}
        filtreActiu={filtre}
        onCanviaFiltre={canviaFiltreTipus}
      />
      <div className="sdp-camp sdp-camp--centrat">
        <UniversalSearch
          value={cerca}
          onChange={(event) => setCerca(event.target.value)}
          placeholder={textos.cercaPlaceholder}
          ariaLabel={textos.cercaEtiqueta}
        />
      </div>
      {cos}
    </UniversalPage>
  );
}
