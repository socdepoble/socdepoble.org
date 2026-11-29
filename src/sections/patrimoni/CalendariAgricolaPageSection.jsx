import { useNavigate } from '../../app/contexts/RouterContext.jsx';
import { useUIActions, useUIStateOpcional } from '../../app/contexts/UIContext.jsx';
import { UniversalPage } from '../../components/universal/UniversalPage.jsx';
import { COPYRIGHT_SDP_EDITORIAL } from '../../components/universal/editorial.js';
import { useSEO } from '../../hooks/useSEO.js';
import CalendariAgricolaLlavorsView from './CalendariAgricolaLlavorsView.jsx';
import { codiLlenguaBibliotecaAgricola, textosBibliotecaAgricola } from './i18nBibliotecaAgricola.js';

const SUBTITOLS_CALENDARI_PAGINA = Object.freeze({
  ca: 'Sembra, trasplantament i collita de cultius i tomaques tradicionals',
  es: 'Siembra, trasplante y cosecha de cultivos y tomates tradicionales',
  en: 'Sowing, transplanting and harvesting of traditional crops and tomatoes',
  eu: 'Labore eta tomate tradizionalen ereintza, birlandaketa eta uzta',
  gl: 'Sementeira, transplante e colleita de cultivos e tomates tradicionais',
});

export default function CalendariAgricolaPageSection() {
  const navigate = useNavigate();
  const uiActions = useUIActions();
  const language = useUIStateOpcional()?.language || uiActions?.language || 'ca';
  const codi = codiLlenguaBibliotecaAgricola(language);
  const txBib = textosBibliotecaAgricola(codi);
  const subtitle = SUBTITOLS_CALENDARI_PAGINA[codi] || SUBTITOLS_CALENDARI_PAGINA.ca;

  useSEO({
    title: `${txBib.titolCalendari} · Sóc de Poble`,
    description: subtitle,
    index: true,
  });

  return (
    <UniversalPage
      chrome="system"
      title={txBib.titolCalendari}
      subtitle={subtitle}
      showLogos={true}
      copyright={COPYRIGHT_SDP_EDITORIAL}
      llenguaDelContingut={codi}
    >
      <div className="content-wrapper">
        <CalendariAgricolaLlavorsView
          onObrirVarietat={(idVarietat) => {
            if (idVarietat) {
              navigate(`/page/banc-de-llavors/${encodeURIComponent(idVarietat)}`);
            }
          }}
        />
      </div>
    </UniversalPage>
  );
}
