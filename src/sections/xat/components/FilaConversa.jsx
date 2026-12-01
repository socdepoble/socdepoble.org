/**
 * FilaConversa.jsx — la fila de la llista de converses (XAT-A09, UX-B01):
 * avatar, nom, hora de l'últim missatge, previsualització d'una línia i el
 * comptador de no llegits. Un botó de --sdp-xat-fila-mida (96px des de
 * l'ordre del Mestre del 261026_2126, P1-36; abans 72px) amb l'avatar gran de
 * --sdp-xat-avatar-mida (76px).
 *
 * Onada 3 (T67 i T68, patró estàndard de missatgeria, captura de referència
 * 19.11.50):
 *   · Un grup porta l'avatar de grup (icona de persones si no té imatge; el
 *     General d'una comunitat, la bafarada) i, quan l'últim missatge és d'una
 *     altra persona i la dada existix (`altres`), l'avanç «Nom: text».
 *   · Un canal («Avisos») porta sempre el megàfon, tinga o no imatge.
 *   · FilaComunitat: UNA fila per comunitat, amb l'avatar QUADRAT i les
 *     targetes apilades darrere, el nom en negreta, el xebró «›» en lloc de
 *     l'hora i, a la segona línia, els noms dels grups de dins. La pastilla
 *     suma els no llegits dels fills.
 *   · Cada distintiu té el seu text per a lectors de pantalla: mai només un
 *     dibuix o un color.
 *   · Selecció (T68): amb `seleccio`, la fila és una casella (role=checkbox,
 *     aria-checked) amb el cercle a l'esquerra, com a les apps de missatgeria.
 *
 * Torn 260930 (T1, patró estàndard de missatgeria: les files porten ✓✓ i
 * «Tú:» als missatges propis):
 *   · Si l'últim missatge és teu, la previsualització comença amb les seues
 *     marques (MarquesEstat, amb l'estat d'estatDeLUltim); als grups i canals,
 *     a més, «Tu: ». En una conversa directa, només les marques.
 *   · Un fil silenciat no ressalta l'hora i la seua pastilla és grisa.
 *   · Un fil marcat a mà com a no llegit, sense recompte, porta el punt.
 *   · FilaComunitat no canvia.
 *
 * Ordre del Mestre (261026_2126; pla 261026_2130, P1-36) · Sense el «…» de la
 * fila de títol, la selecció de xats s'obri amb una pulsació llarga sobre la
 * fila. `premuda` ({ handlers, consumeix, pista }, el porta LlistaConverses
 * amb usePulsacioLlarga de Pedra Seca) afig al botó els gestors del dit, del
 * menú contextual i de Maj+F10; el clic que ve darrere d'una pulsació llarga
 * no obri la conversa ni alterna la casella. Fora de la selecció, la fila diu
 * la drecera (aria-keyshortcuts) i la pista per al lector de pantalla
 * (aria-describedby). Sense `premuda`, el botó de sempre.
 *
 * Onada R24 · IDEA-260 (a) (opció B, compatible amb R21.8) · `canals`: els
 * fils de la fila plegada d'una persona (unaFilaPerPersona.js). Amb dues
 * identitats o més, una píndola per identitat en ordre fix, la mateixa del
 * canal d'entitat (.sdp-xat-fila__entitat): «Personal» (persona) i cada
 * entitat (edifici); i el lector de pantalla diu «, 2 converses: Personal i
 * Sóc de Poble». Cap canal d'entitat no queda amagat. Una fila d'un sol canal
 * es pinta exactament igual que abans.
 */
import { BellOff, Building2, ChevronRight, Circle, CircleCheck, Megaphone, MessageCircleMore, Pin, User, Users } from 'lucide-react';
import CaraXat from './CaraXat.jsx';
import MarquesEstat from './MarquesEstat.jsx';
import PastillaNoLlegits from './PastillaNoLlegits.jsx';
import { estatDeLUltim } from '../missatges.js';
import { textDAdjunt } from '../conversa.js';
import { senseMarquesDeNegreta } from '../negreta.js';
import { etiquetaLlista } from '../temps.js';
import { caraDeComunitat } from '../caraDeSocDePoble.js';
import { identitatsDeLaFila, nomDIdentitat } from '../unaFilaPerPersona.js';

const esCanal = (fil) => Boolean(fil?.esCanal) || fil?.tipus === 'canal';
const esGrup = (fil) => Boolean(fil?.esGrup) || fil?.tipus === 'grup';
/** Una comunitat no té missatges: la seua fila obri la fitxa. */
export const esComunitat = (fil) => Boolean(fil) && (fil.tipus === 'comunitat' || fil.esComunitat === true);

/** El text per a lectors de pantalla que diu quin tipus de fila és. */
export function etiquetaDeTipus(fil, t) {
  if (esComunitat(fil)) return t('section.xat.comunitat.etiqueta', 'Comunitat');
  if (esCanal(fil)) return t('section.xat.canal.etiqueta', "Canal d'avisos");
  if (esGrup(fil)) return t('section.xat.grup.etiqueta', 'Grup');
  if (fil?.comEntitat) {
    return t('section.xat.entitat.canal', 'Canal de {nom}').replace('{nom}', () => nomDIdentitat({ nom: fil.entitatNom, tipus: 'entitat' }, t));
  }
  return null;
}

/* «Personal i Sóc de Poble» amb la conjunció de la llengua (Intl.ListFormat);
   un navegador sense, amb comes. */
function llistaDeNoms(noms, locale) {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.ListFormat === 'function') {
      return new Intl.ListFormat(locale || undefined, { style: 'long', type: 'conjunction' }).format(noms);
    }
  } catch {
    /* Un locale que el navegador no coneix: les comes de sempre. */
  }
  return noms.join(', ');
}

/** Onada R24 · El text per a lectors de pantalla d'una fila plegada. */
export function etiquetaDeLesConverses(identitats, t, locale) {
  const noms = identitats.map((identitat) => nomDIdentitat(identitat, t));
  return t('section.xat.canals.grup', '{n} converses: {llista}')
    .replace('{n}', () => String(identitats.length))
    .replace('{llista}', () => llistaDeNoms(noms, locale));
}

/**
 * L'avatar d'un fil. Un canal («Avisos») porta SEMPRE el megàfon, com a les
 * apps de missatgeria (captures de referència 19.41.43, 19.42.54 i
 * 19.43.00): a la llavor hereta la
 * imatge del primer participant i no és la seua. Un grup, la seua imatge o,
 * sense, la icona de persones (el General d'una comunitat, la bafarada). La
 * resta, la imatge o les inicials. `mida` 'sm' és la de la capçalera. La
 * cara passa per CaraXat (AV, 261003): una foto pujada (sdp-media://) es
 * resol pel port en lloc de pintar una imatge trencada.
 */
export function AvatarFil({ fil, nom, mida = 'md' }) {
  if (esCanal(fil) || (!fil?.avatar_url && esGrup(fil))) {
    const Icona = esCanal(fil) ? Megaphone : (fil?.comunitatId ? MessageCircleMore : Users);
    return (
      <span className={mida === 'sm' ? 'sdp-xat-avatar-icona sdp-xat-avatar-icona--sm' : 'sdp-xat-avatar-icona'} aria-hidden="true">
        <Icona size={mida === 'sm' ? 20 : 24} aria-hidden="true" focusable="false" />
      </span>
    );
  }
  return <CaraXat nom={nom} src={fil?.avatar_url} mida={mida} llavor={fil?.id} alt="" />;
}

/** La segona línia d'una comunitat: els noms dels grups de dins («Avisos, General»). */
export function nomsDelsGrups(fills = []) {
  return (Array.isArray(fills) ? fills : []).map((f) => f?.name || f?.title).filter(Boolean).join(', ');
}

/** L'avatar quadrat d'una comunitat, amb les targetes apilades darrere (CSS). */
export function AvatarComunitat({ fil, nom }) {
  // La comunitat remota pot arribar sense imatge. La identitat, mai el nom,
  // decidix el logotip oficial i evita atribuir-lo a una entitat homònima.
  // Gauntlet 261022_0225 (XAT-3) · La regla viu a caraDeSocDePoble.js.
  return (
    <span className="sdp-xat-apilat" aria-hidden="true">
      <CaraXat nom={nom} src={caraDeComunitat(fil)} mida="md" llavor={fil?.id} alt="" className="sdp-xat-avatar--quadrat" />
    </span>
  );
}

/* Qui ha escrit l'últim missatge d'un grup, si no soc jo i la dada existix. */
function autorDeLUltim(fil, joId) {
  if (!(esGrup(fil) || esCanal(fil)) || !fil?.ultimAutorId || joId == null) return null;
  if (String(fil.ultimAutorId) === String(joId)) return null;
  const autor = Array.isArray(fil.altres) ? fil.altres.find((a) => a?.id != null && String(a.id) === String(fil.ultimAutorId)) : null;
  return autor?.nom || null;
}

/* T1 · L'últim missatge és meu: la mateixa comparació que autorDeLUltim. */
function esMeuElUltim(fil, joId) {
  return joId != null && fil?.ultimAutorId != null && String(fil.ultimAutorId) === String(joId);
}

/* L'inici de la previsualització: «Nom: » si ha escrit una altra persona en
   un grup o canal; si soc jo, les marques i, en un grup o canal, «Tu: ». Un
   espai de text separa les marques: es veu i també talla el nom accessible
   («Llegit Tu: …», no «LlegitTu: …»). */
function IniciPrevia({ fil, joId, t }) {
  const autor = autorDeLUltim(fil, joId);
  if (autor) return `${autor}: `;
  if (!esMeuElUltim(fil, joId)) return null;
  const estat = estatDeLUltim(fil, joId);
  const tu = esGrup(fil) || esCanal(fil) ? `${t('section.xat.fila.tu', 'Tu')}: ` : null;
  return (
    <>
      {estat ? <><MarquesEstat estat={estat} rebutsConeguts={fil?.esPropi || fil?.rebutsConeguts !== false} t={t} />{' '}</> : null}
      {tu}
    </>
  );
}

/* La casella del mode de selecció: un cercle, ple quan està triada. */
function MarcaTria({ triada }) {
  return (
    <span className="sdp-xat-fila__tria" aria-hidden="true">
      {triada
        ? <CircleCheck size={24} aria-hidden="true" focusable="false" />
        : <Circle size={24} aria-hidden="true" focusable="false" />}
    </span>
  );
}

/* Atributs del botó: una fila normal o una casella de la selecció. Amb
   `premuda`, els gestors de la pulsació llarga i un clic que la gasta. */
function propsDeFila({ seleccio, activa, onPrem, classe, premuda = null }) {
  const gestors = premuda?.handlers || null;
  const clic = (accio) => (premuda ? () => { if (!premuda.consumeix()) accio?.(); } : accio);
  if (seleccio) {
    return {
      ...gestors,
      role: 'checkbox',
      'aria-checked': Boolean(seleccio.triada),
      className: `${classe} sdp-xat-fila--triable`,
      onClick: clic(seleccio.onAlterna)
    };
  }
  return {
    ...gestors,
    'aria-current': activa ? 'true' : undefined,
    'aria-keyshortcuts': premuda ? 'Shift+F10' : undefined,
    'aria-describedby': premuda?.pista || undefined,
    className: classe,
    onClick: clic(onPrem)
  };
}

export default function FilaConversa({ fil, activa = false, onSelect, locale, t, seleccio = null, joId = null, premuda = null, canals = null }) {
  const nomBase = fil.name || fil.title || t('section.xat.conversaSenseNom', 'Conversa');
  const sufixTu = `(${t('section.xat.rail.tu', 'Tu')})`;
  const nom = fil.esPropi && !nomBase.endsWith(sufixTu)
    ? t('section.xat.nou.tu', '{nom} (Tu)').replace('{nom}', () => nomBase)
    : nomBase;
  const previaBuida = fil.esPropi
    ? t('section.xat.nou.tuMateix', "Envia't missatges a tu mateix")
    : t('section.xat.capMissatge', 'Cap missatge.');
  const noLlegits = Number(fil.noLlegits) || 0;
  const silenciat = Boolean(fil.silenciat);
  /* T1 · Silenciat, l'hora no es ressalta: la pastilla grisa ja ho diu. */
  const ressaltada = !silenciat && (noLlegits > 0 || Boolean(fil.noLlegitManual));
  const hora = etiquetaLlista(fil.ultimAl, { locale, t });
  /* Onada R24 · Una fila plegada: les seues identitats (dues o més). */
  const identitats = identitatsDeLaFila(canals, fil.id);
  const plegada = identitats.length > 1;
  const tipus = plegada ? etiquetaDeLesConverses(identitats, t, locale) : etiquetaDeTipus(fil, t);
  const classe = `sdp-xat-fila${ressaltada ? ' sdp-xat-fila--nova' : ''}`;

  return (
    <button type="button" {...propsDeFila({ seleccio, activa, onPrem: () => onSelect(fil.id), classe, premuda })}>
      {seleccio ? <MarcaTria triada={seleccio.triada} /> : null}
      <AvatarFil fil={fil} nom={nomBase} />
      <span className="sdp-xat-fila__cos">
        {plegada ? (
          <span className="sdp-xat-fila__identitats" aria-hidden="true">
            {identitats.map(({ clau, nom, tipus }) => (
              <span key={clau} className="sdp-xat-fila__entitat">
                {tipus === 'entitat'
                  ? <Building2 size={14} aria-hidden="true" focusable="false" />
                  : <User size={14} aria-hidden="true" focusable="false" />}
                <span className="sdp-xat-fila__entitat-nom">{nomDIdentitat({ nom, tipus }, t)}</span>
              </span>
            ))}
          </span>
        ) : fil.comEntitat ? (
          <span className="sdp-xat-fila__entitat" aria-hidden="true">
            <Building2 size={14} aria-hidden="true" focusable="false" />
            <span className="sdp-xat-fila__entitat-nom">{nomDIdentitat({ nom: fil.entitatNom, tipus: 'entitat' }, t)}</span>
          </span>
        ) : null}
        <span className="sdp-xat-fila__cap">
          <span className="sdp-xat-fila__nom">
            {nom}
            {tipus ? <span className="sdp-nomes-lector">{`, ${tipus}`}</span> : null}
          </span>
          {hora ? <time className="sdp-xat-fila__hora" dateTime={fil.ultimAl || undefined}>{hora}</time> : null}
        </span>
        <span className="sdp-xat-fila__peu">
          {/* Gauntlet 261025_0545 (XU-14) · dir="auto": l'últim missatge pren
              la direcció del seu text, com la bombolla. */}
          <span className="sdp-xat-fila__previa" dir="auto">
            {/* Fase D (261020, tasca 2) · L'últim és d'algú que has bloquejat
                (XatContext, anotaFilsBloquejats): ni qui ni què. */}
            {fil.ultimAmagat ? t('section.moderacio.bloquejat.previa', 'Missatge amagat') : (
              <>
                {fil.ultimText || fil.ultimTipus ? <IniciPrevia fil={fil} joId={joId} t={t} /> : null}
                {/* IDEA-53 · La previa és una línia meta: sense les marques de
                    la negreta i sense <strong> (el pes ja diu els no llegits). */}
                {senseMarquesDeNegreta(fil.ultimText) || textDAdjunt(fil.ultimTipus, t) || previaBuida}
              </>
            )}
          </span>
          {silenciat || fil.fixat ? (
            <span className="sdp-xat-fila__icones">
              {silenciat ? (
                <>
                  <BellOff size={16} aria-hidden="true" focusable="false" />
                  <span className="sdp-nomes-lector">{t('section.xat.silenciada', 'Silenciada')}</span>
                </>
              ) : null}
              {fil.fixat ? (
                <>
                  <Pin size={16} aria-hidden="true" focusable="false" />
                  <span className="sdp-nomes-lector">{t('section.xat.fixada', 'Fixada')}</span>
                </>
              ) : null}
            </span>
          ) : null}
          <PastillaNoLlegits quants={noLlegits} manual={Boolean(fil.noLlegitManual)} silenciada={silenciat} t={t} />
        </span>
      </span>
    </button>
  );
}

/**
 * Una comunitat a la llista de Xats (T67): `comunitat` és una entrada de
 * useXat().comunitats ({ fil, fills, noLlegits, ultimAl }). Obri la fitxa, no
 * cap conversa.
 */
export function FilaComunitat({ comunitat, onObri, t, seleccio = null, premuda = null }) {
  const { fil, fills = [], noLlegits = 0 } = comunitat;
  const nom = fil.name || fil.title || t('section.xat.conversaSenseNom', 'Conversa');
  const grups = nomsDelsGrups(fills);
  /* La mateixa regla que «No llegits» (XatSection, passaFiltre): un fill
     marcat a mà com a no llegit també ressalta la comunitat. */
  const ressaltada = noLlegits > 0 || fills.some((f) => f?.noLlegitManual);
  const classe = `sdp-xat-fila sdp-xat-fila--comunitat${ressaltada ? ' sdp-xat-fila--nova' : ''}`;
  return (
    <button type="button" {...propsDeFila({ seleccio, activa: false, onPrem: () => onObri(fil.id), classe, premuda })}>
      {seleccio ? <MarcaTria triada={seleccio.triada} /> : null}
      <AvatarComunitat fil={fil} nom={nom} />
      <span className="sdp-xat-fila__cos">
        <span className="sdp-xat-fila__cap">
          <span className="sdp-xat-fila__nom">
            {nom}
            <span className="sdp-nomes-lector">{`, ${t('section.xat.comunitat.etiqueta', 'Comunitat')}`}</span>
          </span>
          <ChevronRight className="sdp-xat-fila__xebro" size={20} aria-hidden="true" focusable="false" />
        </span>
        <span className="sdp-xat-fila__peu">
          <span className="sdp-xat-fila__previa">{grups}</span>
          <PastillaNoLlegits quants={noLlegits} t={t} />
        </span>
      </span>
    </button>
  );
}
