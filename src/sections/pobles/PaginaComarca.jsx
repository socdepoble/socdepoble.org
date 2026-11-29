/**
 * PaginaComarca.jsx — IDEA-360 (v1.2.26 · Pàgina Universal de Comarca).
 *
 * Ruta `/comarca/:slug`, carregada sempre via `lazyRoute` (+0 B al nucli WP).
 * Mostra la molla de pa territorial (Xarxa de Pobles → Demarcació → Comarca),
 * els pobles documentats de la comarca i les publicacions/actes del territori.
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from '../../app/contexts/RouterContext.jsx';
import { useCoreContent } from '../../app/contexts/CoreContentContext.jsx';
import { useMur } from '../mur/MurContext.jsx';
import { useUIActions } from '../../app/contexts/UIContext.jsx';
import { useSEO } from '../../hooks/useSEO.js';
import { UniversalPage } from '../../components/universal/UniversalPage.jsx';
import { Boto } from '../../components/PedraSeca/atoms/Boto.jsx';
import { MollaPa } from '../../components/PedraSeca/organismes/navegacio.jsx';
import { UniversalCard } from '../../components/PedraSeca/organismes/UniversalCard.jsx';
import { COPYRIGHT_SDP, COPYRIGHT_SDP_EDITORIAL, COPYRIGHT_VIQUIPEDIA, encapcalamentDeTargeta } from '../../components/universal/editorial.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import { rutaTerritorial } from './territoriDelPoble.js';
import { nomDeLaGent, slugDelPoble } from './nomsDelPoble.js';
import { resolComarcaPerSlug, RUTA_XARXA_DE_POBLES } from '../../data/taxonomia/taxonomiaGeografica.js';
import { entradetaDeComarca, textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';
import { CATEGORIA_POBLES_CANONICA, pindolaCategoriaSistema } from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { netejaCreditVisibleCommons, resolDretsElementAmbImatge } from '../../utils/atribucioImatgeSistema.js';

/* v1.2.28 · Llicència verificada a l'API de Commons (29-11-2026): els 5 mapes porten {{Cc-by-sa-2.5|Joan M. Borràs (ebrenc)}}. */
const DRETS_MAPA_COMARCAL_BORRAS = 'Mapa: Joan M. Borràs (ebrenc) · CC BY-SA 2.5 · Wikimedia Commons';

const TEXTOS_MAPA_COMARCAL_5L = Object.freeze({
  ca: Object.freeze({
    mapaAlt: 'Mapa comarcal',
    mapaLabel: 'Mapa',
    finestraNova: 'obri en una finestra nova',
    carregaMapa: 'Mostrar el mapa comarcal de Wikimedia Commons',
    avisPrivacitat: 'Per respectar la teua privacitat (Legal §21), el navegador no es connecta a Wikimedia Commons fins que ho demanes.',
  }),
  es: Object.freeze({
    mapaAlt: 'Mapa comarcal',
    mapaLabel: 'Mapa',
    finestraNova: 'abre en una ventana nueva',
    carregaMapa: 'Mostrar el mapa comarcal de Wikimedia Commons',
    avisPrivacitat: 'Por respeto a tu privacidad (Legal §21), el navegador no se conecta a Wikimedia Commons hasta que lo solicites.',
  }),
  en: Object.freeze({
    mapaAlt: 'County map',
    mapaLabel: 'Map',
    finestraNova: 'opens in a new window',
    carregaMapa: 'Load county map from Wikimedia Commons',
    avisPrivacitat: 'To protect your privacy (Legal §21), your browser does not connect to Wikimedia Commons unless you request it.',
  }),
  eu: Object.freeze({
    mapaAlt: 'Eskualdeko mapa',
    mapaLabel: 'Mapa',
    finestraNova: 'leiho berri batean irekitzen da',
    carregaMapa: 'Erakutsi Wikimedia Commonseko eskualdeko mapa',
    avisPrivacitat: 'Zure pribatutasuna zaintzeko (Lege §21), nabigatzailea ez da Wikimedia Commonsera konektatzen zuk eskatu arte.',
  }),
  gl: Object.freeze({
    mapaAlt: 'Mapa comarcal',
    mapaLabel: 'Mapa',
    finestraNova: 'abre nunha xanela nova',
    carregaMapa: 'Amosar o mapa comarcal de Wikimedia Commons',
    avisPrivacitat: 'Para respectar a túa privacidade (Legal §21), o navegador non se conecta a Wikimedia Commons ata que o pidas.',
  }),
});

function textosMapaComarcal(language = 'ca') {
  const base = String(language || 'ca').toLowerCase().split('-')[0];
  return Object.hasOwn(TEXTOS_MAPA_COMARCAL_5L, base) ? TEXTOS_MAPA_COMARCAL_5L[base] : TEXTOS_MAPA_COMARCAL_5L.ca;
}

const MAPES_COMARCALS_COMMONS = Object.freeze({
  'el-comtat': Object.freeze({
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Localitzaci%C3%B3_del_Comtat_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg?width=960',
    fontUrl: 'https://commons.wikimedia.org/wiki/File:Localitzaci%C3%B3_del_Comtat_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg',
    autor: 'Joan M. Borràs (ebrenc)',
    llicencia: 'CC BY-SA 2.5 · Wikimedia Commons',
    drets: DRETS_MAPA_COMARCAL_BORRAS,
  }),
  'l-alacanti': Object.freeze({
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Localitzaci%C3%B3_de_l'Alacant%C3%AD_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg?width=960",
    fontUrl: "https://commons.wikimedia.org/wiki/File:Localitzaci%C3%B3_de_l'Alacant%C3%AD_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg",
    autor: 'Joan M. Borràs (ebrenc)',
    llicencia: 'CC BY-SA 2.5 · Wikimedia Commons',
    drets: DRETS_MAPA_COMARCAL_BORRAS,
  }),
  'l-alcoia': Object.freeze({
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Localitzaci%C3%B3_de_l'Alcoi%C3%A0_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg?width=960",
    fontUrl: "https://commons.wikimedia.org/wiki/File:Localitzaci%C3%B3_de_l'Alcoi%C3%A0_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg",
    autor: 'Joan M. Borràs (ebrenc)',
    llicencia: 'CC BY-SA 2.5 · Wikimedia Commons',
    drets: DRETS_MAPA_COMARCAL_BORRAS,
  }),
  'la-marina-alta': Object.freeze({
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Localitzaci%C3%B3_de_la_Marina_Alta_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg?width=960',
    fontUrl: 'https://commons.wikimedia.org/wiki/File:Localitzaci%C3%B3_de_la_Marina_Alta_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg',
    autor: 'Joan M. Borràs (ebrenc)',
    llicencia: 'CC BY-SA 2.5 · Wikimedia Commons',
    drets: DRETS_MAPA_COMARCAL_BORRAS,
  }),
  'la-marina-baixa': Object.freeze({
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Localitzaci%C3%B3_de_la_Marina_Baixa_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg?width=960',
    fontUrl: 'https://commons.wikimedia.org/wiki/File:Localitzaci%C3%B3_de_la_Marina_Baixa_respecte_del_Pa%C3%ADs_Valenci%C3%A0.svg',
    autor: 'Joan M. Borràs (ebrenc)',
    llicencia: 'CC BY-SA 2.5 · Wikimedia Commons',
    drets: DRETS_MAPA_COMARCAL_BORRAS,
  }),
});

export default function PaginaComarca() {
  const { slug = '' } = useParams();
  const { towns = [] } = useCoreContent();
  const { feedPosts = [], events = [], marketItems = [] } = useMur();
  const { language = 'ca' } = useUIActions();
  const tx = textosTaxonomiaV26(language);

  const comarca = useMemo(() => resolComarcaPerSlug(slug, towns), [slug, towns]);

  const publicacionsTerritori = useMemo(() => {
    if (!comarca) return [];
    const slugsPobles = new Set(comarca.pobles.flatMap((p) => [
      slugDelPoble(p.id),
      slugDelPoble(p.slug),
      slugDelPoble(p.title || p.name)
    ].filter(Boolean)));
    const tots = [...(feedPosts || []), ...(events || []), ...(marketItems || [])];
    return tots.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      if (slugDelPoble(item.comarca) === comarca.slug) return true;
      if (Array.isArray(item.comarques) && item.comarques.some((c) => slugDelPoble(c) === comarca.slug)) return true;
      if (Array.isArray(item.pobles_esmentats) && item.pobles_esmentats.some((p) => slugsPobles.has(slugDelPoble(p)))) return true;
      return [item.poble_id, item.town_name, item.population].some((v) => slugsPobles.has(slugDelPoble(v)));
    });
  }, [comarca, feedPosts, events, marketItems]);

  const titolComarca = comarca ? nomDeLaGent(comarca.nom) : tx.taxonomiaV26ComarcaNoTrobada;
  const subtitol = comarca
    ? `${comarca.nom} · ${tx.taxonomiaV26ComarcaSubtitol
      .replace('{demarcacio}', () => comarca.demarcacio?.etiqueta || tx.taxonomiaV26XarxaPobles)
      .replace('{n}', () => String(comarca.pobles.length))}`
    : tx.taxonomiaV26ComarcaNoTrobadaSub;

  const entradeta = comarca
    ? entradetaDeComarca(comarca.nom, language)
    : tx.taxonomiaV26ComarcaNoTrobadaSub;

  const [comarcaAmbMapaActiu, setComarcaAmbMapaActiu] = useState('');

  useSEO({
    title: comarca ? `${comarca.nom} · ${tx.taxonomiaV26XarxaPobles}` : tx.taxonomiaV26ComarcaNoTrobada,
    description: entradeta,
    index: Boolean(comarca && comarca.pobles.length > 0)
  });

  if (!comarca) {
    return (
      <UniversalPage
        title={tx.taxonomiaV26ComarcaNoTrobada}
        subtitle={tx.taxonomiaV26ComarcaNoTrobadaSub}
        chrome="system"
        showLogos={true}
        copyright={COPYRIGHT_SDP_EDITORIAL}
      >
        <div className="content-wrapper">
          <Link className="sdp-boto sdp-boto--primari" to={RUTA_XARXA_DE_POBLES}>
            {tx.taxonomiaV26ComarcaTornarPobles}
          </Link>
        </div>
      </UniversalPage>
    );
  }

  const passosMolla = [
    { etiqueta: tx.taxonomiaV26XarxaPobles, a: RUTA_XARXA_DE_POBLES },
    ...(comarca.demarcacio ? [{ etiqueta: comarca.demarcacio.etiqueta, a: rutaTerritorial(comarca.demarcacio.id) }] : []),
    { etiqueta: comarca.nom }
  ];

  const pindolesComarca = [
    pindolaCategoriaSistema(CATEGORIA_POBLES_CANONICA, { idioma: language, href: RUTA_XARXA_DE_POBLES }),
    ...(comarca.demarcacio
      ? [{ text: comarca.demarcacio.etiqueta, className: 'sdp-badge-category', href: rutaTerritorial(comarca.demarcacio.id) }]
      : []),
    { text: comarca.nom, className: 'sdp-badge-tag', href: `/comarca/${encodeURIComponent(comarca.slug)}` }
  ];
  const dataFractal = dataUltimaPublicacio([...publicacionsTerritori, ...comarca.pobles]);
  const mapaComarcal = Object.hasOwn(MAPES_COMARCALS_COMMONS, comarca.slug)
    ? MAPES_COMARCALS_COMMONS[comarca.slug]
    : null;
  const mapaActivat = Boolean(mapaComarcal && comarcaAmbMapaActiu === comarca.slug);
  const txMapa = textosMapaComarcal(language);

  return (
    <UniversalPage
      chrome="system"
      title={titolComarca}
      subtitle={subtitol}
      lead={entradeta}
      heroImage={mapaActivat ? mapaComarcal.src : undefined}
      heroAlt={mapaActivat ? `${comarca.nom} · ${txMapa.mapaAlt}` : undefined}
      labels={pindolesComarca}
      showLogos={true}
      copyright={mapaActivat ? mapaComarcal.drets : COPYRIGHT_SDP_EDITORIAL}
      {...dataFractal}
      llenguaDelContingut="ca"
    >
      <div className="content-wrapper">
        <MollaPa className="sdp-molla--panell" passos={passosMolla} />
        {mapaComarcal ? (
          <div>
            {!mapaActivat ? (
              <p>
                <Boto varietat="secundari" onClick={() => setComarcaAmbMapaActiu(comarca.slug)}>
                  {txMapa.carregaMapa}
                </Boto>{' '}
                <span>{txMapa.avisPrivacitat}</span>
              </p>
            ) : null}
            <p>
              <a href={mapaComarcal.fontUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                {`${comarca.nom} · ${txMapa.mapaLabel}: ${mapaComarcal.autor} · ${mapaComarcal.llicencia}`}
                <span className="sdp-sr-only">{` (${txMapa.finestraNova})`}</span>
              </a>
            </p>
          </div>
        ) : null}

        <section aria-labelledby="comarca-pobles-titol">
          <h3 id="comarca-pobles-titol">{tx.taxonomiaV26ComarcaPoblesTitol}</h3>
          <div className="sdp-card-grid">
            {comarca.pobles.map((poble) => {
              const nomPoble = poble.title || poble.name || poble.id;
              const nomGent = poble.author || nomDeLaGent(nomPoble);
              const ruta = `/pobles/${encodeURIComponent(poble.id || poble.slug || slugDelPoble(nomPoble))}`;
              const pindolesFitxaPoble = [
                pindolaCategoriaSistema(CATEGORIA_POBLES_CANONICA, { idioma: language, href: RUTA_XARXA_DE_POBLES }),
                { text: comarca.nom, className: 'sdp-badge-tag', href: `/comarca/${encodeURIComponent(comarca.slug)}` }
              ];
              return (
                <UniversalCard
                  key={poble.id || nomPoble}
                  headingLevel="h4"
                  title={nomGent}
                  subtitle={nomPoble}
                  body={poble.entradilla || poble.subtitle || undefined}
                  imageUrl={poble.image_url || poble.avatar_url || undefined}
                  imageAlt={nomPoble}
                  authorHref={ruta}
                  mainHref={ruta}
                  labels={pindolesFitxaPoble}
                  copyright={poble.copyright ? netejaCreditVisibleCommons(poble.copyright) : COPYRIGHT_VIQUIPEDIA}
                  /* LU02 · La capçalera de lectura completa, de la font
                     editorial compartida (encapcalamentDeTargeta, que llig la
                     data amb dataDElement): sense data, el marcador honest. */
                  {...encapcalamentDeTargeta(poble, {
                    author: nomGent,
                    location: nomPoble,
                    idioma: language
                  })}
                />
              );
            })}
          </div>
        </section>

        <section aria-labelledby="comarca-publicacions-titol">
          <h3 id="comarca-publicacions-titol">{tx.taxonomiaV26ComarcaPublicacionsTitol}</h3>
          {publicacionsTerritori.length > 0 ? (
            <div className="sdp-card-grid">
              {publicacionsTerritori.map((item) => {
                const seccio = item.type === 'event' ? 'events' : item.type === 'market' || item.type === 'product' ? 'mercat' : 'mur';
                const ruta = `/${seccio}/${encodeURIComponent(item.slug || item.id)}`;
                return (
                  <UniversalCard
                    key={`${seccio}-${item.id}`}
                    headingLevel="h4"
                    title={item.title || item.titol}
                    subtitle={item.subtitle}
                    body={item.entradilla || item.summary || undefined}
                    imageUrl={item.image_url || item.image || undefined}
                    imageAlt={item.title || ''}
                    mainHref={ruta}
                    labels={Array.isArray(item.labels) ? item.labels : []}
                    copyright={resolDretsElementAmbImatge(item, COPYRIGHT_SDP)}
                    {...encapcalamentDeTargeta(item, {
                      author: item.author_name || 'Sóc de Poble',
                      location: item.town_name || item.location || comarca.nom,
                      idioma: language
                    })}
                  />
                );
              })}
            </div>
          ) : (
            <p>{tx.taxonomiaV26ComarcaCapPublicacio}</p>
          )}
        </section>
      </div>
    </UniversalPage>
  );
}
