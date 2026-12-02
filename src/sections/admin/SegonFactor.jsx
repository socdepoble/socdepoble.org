/**
 * SegonFactor.jsx — el segon factor (TOTP) del superadmin.
 * Onada 11 (261010; prompt 261010_1730, tasca 2) · Requeriment del Mestre
 * (261010_1140 §2): el segon factor «s'ha de resoldre i programar al client»
 * amb una aplicació d'autenticació, el panell ha de ser «altament usable»,
 * accessible des del perfil del superadministrador, i «cap administrador pot
 * quedar atrapat o expulsat de la consola». private.es_superadmin() exigix
 * aal2 (migració 2610061448): sense el segon factor confirmat en ESTA sessió
 * el servidor rebutja tot el que faça el Tauler.
 *
 * Onada Nocturna v1.2.27 (G27-7 · IDEA-388 + esmenes R3 G275-F01/F02/F03):
 * - Guia pas a pas humanitzada en 5 llengües (ca, es, en, eu, gl) incloent
 *   tots els cossos d'error per codi i indisponibilitat (G275-F02).
 * - Estat sensible (secret/QR, estat de còpia, errors i factors) lligat a la
 *   identitat activa i generació en el mateix render (G275-F03) i invalidació
 *   de respostes tardanes de porta-retalls en cancel·lar o reinscriure (G275-F01).
 */
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ShieldCheck, ShieldOff } from 'lucide-react';
import { useSession } from '../../app/contexts/SessionContext.jsx';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssSegonFactor from '../../css/diferit-segon-factor.css?inline';
import { Alerta, Boto, Camp, CampText, Carregant, DialegConfirmacio, EstatBuit, Insignia } from '../../components/PedraSeca/index.js';
import { useTraductorOpcional } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';
import { textosAdminA11y } from './i18nAdminA11y.js';
import { APPS_SEGON_FACTOR, esCancelSegonFactor as esCancel, textDErrorSegonFactorTraduit, textosSegonFactor } from './i18nSegonFactor.js';
import { dataHoraDeBarra } from '../../components/universal/editorial.js';
import { inscriuFactor, llistaFactors, reptaFactor, retiraFactor, teCapacitat, verificaFactor } from '../../data/backendPort.js';
import { CODI_SEGON_FACTOR } from '../../data/errorsBackend.js';
import { MIDA_QR, NOM_FACTOR, XIFRES_CODI, nomesXifres } from './segonFactorModel.js';

function clauIdentitatDeSessio(sessio) {
  const uid = sessio?.currentUser?.id
    ?? sessio?.usuari?.id
    ?? sessio?.user?.id
    ?? sessio?.userId
    ?? sessio?.personaId
    ?? sessio?.currentUser?.email
    ?? '';
  const gen = sessio?.generacio ?? '';
  return `${uid}|${gen}`;
}

function portDeSegonFactor() {
  try {
    if (!teCapacitat('segonFactor')) return null;
    const metodes = [llistaFactors, inscriuFactor, reptaFactor, verificaFactor, retiraFactor];
    if (!metodes.every((metode) => typeof metode === 'function')) return null;
    return { llista: llistaFactors, inscriu: inscriuFactor, repta: reptaFactor, verifica: verificaFactor, retira: retiraFactor };
  } catch {
    return null;
  }
}

export function SegonFactor() {
  const sessio = useSession();
  const { nivell = null } = sessio || {};
  const clauPersona = clauIdentitatDeSessio(sessio);
  const traductor = useTraductorOpcional();
  const txAdmin = textosAdminA11y({ t: traductor });
  const tx = textosSegonFactor({ t: traductor });
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'segon-factor', cssSegonFactor);

  const [port] = useState(portDeSegonFactor);
  const [factors, setFactors] = useState(() => ({ persona: clauPersona, fase: 'carregant', llista: [], error: null }));
  const [versio, setVersio] = useState(0);
  /* La inscripció en marxa, vinculada a persona i generació: { persona, gen, dades: { id, qr, secret, uri } }. */
  const [inscripcio, setInscripcio] = useState(null);
  const [codi, setCodi] = useState('');
  const [ocupat, setOcupat] = useState(null);
  const [missatge, setMissatge] = useState(null);
  const [copiaEstat, setCopiaEstat] = useState(null);
  const [confirmaRetirada, setConfirmaRetirada] = useState(false);

  /* Guardes síncrones de doble enviament, desmuntatge, canvi d'identitat i
     generació d'inscripció (G275-F01 / G275-F03). */
  const ocupatRef = useRef(false);
  const viu = useRef(true);
  const personaRef = useRef(clauPersona);
  const genOperacioRef = useRef(0);
  const genInscripcioRef = useRef(0);

  /* En el MATEIX render en què canvia la persona (A -> B sense desmuntar),
     invalidem síncronament qualsevol promesa pendent d'A (inscriu, copia, llista). */
  if (personaRef.current !== clauPersona) {
    personaRef.current = clauPersona;
    genOperacioRef.current += 1;
    genInscripcioRef.current += 1;
    ocupatRef.current = false;
  }

  useEffect(() => {
    viu.current = true;
    return () => {
      viu.current = false;
      genOperacioRef.current += 1;
      genInscripcioRef.current += 1;
    };
  }, []);

  /* Neteja reactiva de tots els estats en canviar de persona. */
  useEffect(() => {
    setInscripcio(null);
    setCodi('');
    setOcupat(null);
    setMissatge(null);
    setCopiaEstat(null);
    setConfirmaRetirada(false);
  }, [clauPersona]);

  /* La llista de factors: en muntar-se, en canviar de persona i després de cada canvi (versio). */
  useEffect(() => {
    if (!port) return undefined;
    let viva = true;
    const personaInici = clauPersona;
    setFactors({ persona: personaInici, fase: 'carregant', llista: [], error: null });
    Promise.resolve()
      .then(() => port.llista())
      .then((llista) => {
        if (viva && personaRef.current === personaInici) {
          setFactors({ persona: personaInici, fase: 'llest', llista: Array.isArray(llista) ? llista : [], error: null });
        }
      })
      .catch((error) => {
        if (viva && personaRef.current === personaInici && !esCancel(error)) {
          setFactors({ persona: personaInici, fase: 'error', llista: [], error });
        }
      });
    return () => { viva = false; };
  }, [port, versio, clauPersona]);

  /* Projeccions segures en el MATEIX render: cap secret, missatge ni còpia d'A
     es pinta mai sobre la sessió B ni sobre una inscripció nova. */
  const factorsActius = factors.persona === clauPersona
    ? factors
    : { persona: clauPersona, fase: 'carregant', llista: [], error: null };
  const inscripcioActiva = inscripcio && inscripcio.persona === clauPersona && inscripcio.gen === genInscripcioRef.current
    ? inscripcio.dades
    : null;
  const missatgeActiu = missatge && missatge.persona === clauPersona ? missatge : null;
  const copiaEstatActiu = copiaEstat
    && copiaEstat.persona === clauPersona
    && copiaEstat.gen === genInscripcioRef.current
    ? copiaEstat
    : null;
  const ocupatActiu = ocupat && ocupat.persona === clauPersona ? ocupat.clau : null;

  const recarrega = () => setVersio((v) => v + 1);
  const verificats = factorsActius.llista.filter((factor) => factor.estat === 'verificat');
  const pendents = factorsActius.llista.filter((factor) => factor.estat !== 'verificat');
  const actiu = verificats.length > 0;

  /* Una operació a la vegada, acotada a la persona i generació vigents. */
  async function opera(clau, feina) {
    if (ocupatRef.current) return;
    const personaInici = personaRef.current;
    const torn = ++genOperacioRef.current;
    ocupatRef.current = true;
    setOcupat({ persona: personaInici, clau });
    setMissatge(null);
    try {
      const exit = await feina({ personaInici, torn });
      if (viu.current && personaRef.current === personaInici && genOperacioRef.current === torn && exit) {
        setMissatge({ persona: personaInici, tipus: 'exit', text: exit });
      }
    } catch (error) {
      if (viu.current && personaRef.current === personaInici && genOperacioRef.current === torn && !esCancel(error)) {
        setMissatge({ persona: personaInici, tipus: 'error', error });
      }
    } finally {
      if (personaRef.current === personaInici && genOperacioRef.current === torn) {
        ocupatRef.current = false;
        if (viu.current) setOcupat(null);
      }
    }
  }

  const activa = () => opera('activa', async ({ personaInici, torn }) => {
    for (const pendent of pendents) {
      if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
      await Promise.resolve().then(() => {
        if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
        return port.retira(pendent.id);
      }).catch(() => null);
    }
    if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
    const nova = await port.inscriu(NOM_FACTOR);
    if (viu.current && personaRef.current === personaInici && genOperacioRef.current === torn) {
      const novaGen = ++genInscripcioRef.current;
      setInscripcio({ persona: personaInici, gen: novaGen, dades: nova });
      setCodi('');
      setCopiaEstat(null);
    }
    return null;
  });

  const cancellaInscripcio = () => {
    const pendent = inscripcioActiva;
    const personaInici = personaRef.current;
    const torn = genOperacioRef.current;
    const gen = ++genInscripcioRef.current;
    setInscripcio(null);
    setCodi('');
    setMissatge(null);
    setCopiaEstat(null);
    if (pendent?.id) Promise.resolve().then(() => {
      if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn || genInscripcioRef.current !== gen) return null;
      return port.retira(pendent.id);
    }).catch(() => null);
  };

  /* Copiar la clau secreta vinculada a la generació d'inscripció i persona (G275-F01). */
  async function copiaClauSecreta() {
    if (!inscripcioActiva?.secret) return;
    const personaInici = personaRef.current;
    const genInici = genInscripcioRef.current;
    const secretACopiar = inscripcioActiva.secret;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(secretACopiar);
        if (viu.current && personaRef.current === personaInici && genInscripcioRef.current === genInici) {
          setCopiaEstat({ persona: personaInici, gen: genInici, tipus: 'exit' });
        }
        return;
      }
      throw new Error('clipboard_unavailable');
    } catch {
      if (viu.current && personaRef.current === personaInici && genInscripcioRef.current === genInici) {
        setCopiaEstat({ persona: personaInici, gen: genInici, tipus: 'error' });
      }
    }
  }

  function confirma(event) {
    event.preventDefault();
    const factorId = inscripcioActiva?.id ?? verificats[0]?.id ?? null;
    const net = nomesXifres(codi);
    if (net.length !== XIFRES_CODI) {
      setMissatge({ persona: clauPersona, tipus: 'error', text: tx.errorXifres(XIFRES_CODI) });
      return undefined;
    }
    if (!factorId) return undefined;
    return opera('confirma', async ({ personaInici, torn }) => {
      const { repteId } = await port.repta(factorId);
      if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
      await port.verifica({ factorId, repteId, codi: net });
      if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
      genInscripcioRef.current += 1;
      setInscripcio(null);
      setCodi('');
      setCopiaEstat(null);
      recarrega();
      return tx.exitConfirmat;
    });
  }

  const retira = () => {
    setConfirmaRetirada(false);
    return opera('retira', async ({ personaInici, torn }) => {
      for (const factor of verificats) {
        if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
        await port.retira(factor.id);
      }
      if (!viu.current || personaRef.current !== personaInici || genOperacioRef.current !== torn) return null;
      recarrega();
      return tx.exitRetirat;
    });
  };

  const nomApp = (id) => (id === 'iphone' ? tx.appIphone : id === 'google' ? tx.appGoogle : tx.appAegis);

  const textMissatge = missatgeActiu
    ? (missatgeActiu.error ? textDErrorSegonFactorTraduit(missatgeActiu.error, tx) : missatgeActiu.text)
    : null;

  const blocMissatge = missatgeActiu && textMissatge ? (
    <p className={missatgeActiu.tipus === 'exit' ? 'sdp-text-exit' : 'sdp-camp__error'} role={missatgeActiu.tipus === 'exit' ? 'status' : 'alert'}>
      {textMissatge}
    </p>
  ) : null;

  const formulariCodi = (etiquetaBoto) => (
    <form className="sdp-segon-factor__formulari" onSubmit={confirma} noValidate>
      <Camp etiqueta={tx.etiquetaCodi} ajuda={tx.ajudaCodi}>
        <CampText className="sdp-segon-factor__codi" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*"
          placeholder="000000" spellCheck={false}
          maxLength={XIFRES_CODI} value={codi} onChange={(e) => setCodi(nomesXifres(e.target.value))} disabled={Boolean(ocupatActiu)} />
      </Camp>
      <div className="sdp-alerta__accions">
        <Boto varietat="primari" tipus="submit" disabled={Boolean(ocupatActiu)} carregant={ocupatActiu === 'confirma'}>{etiquetaBoto}</Boto>
        {inscripcioActiva ? <Boto varietat="fantasma" onClick={cancellaInscripcio} disabled={Boolean(ocupatActiu)}>{tx.botoCancella}</Boto> : null}
      </div>
    </form>
  );

  let contingut;
  if (!port) {
    contingut = (
      <Alerta to="info" viva={false} titol={tx.titolNoDisponible}>
        {tx.errors[CODI_SEGON_FACTOR.NO_DISPONIBLE]}
      </Alerta>
    );
  } else if (factorsActius.fase === 'carregant') {
    contingut = <Carregant etiqueta={tx.carregant} />;
  } else if (factorsActius.fase === 'error') {
    contingut = (
      <Alerta to="error" titol={tx.titolErrorLlista} accions={<Boto onClick={recarrega}>{tx.botoReintenta}</Boto>}>
        {textDErrorSegonFactorTraduit(factorsActius.error, tx)}
      </Alerta>
    );
  } else if (inscripcioActiva) {
    contingut = (
      <div className="sdp-segon-factor__inscripcio">
        <div className="sdp-segon-factor__intro">
          <p className="sdp-segon-factor__intro-titol">{tx.guiaTitol}</p>
          <p className="sdp-segon-factor__intro-text">{tx.queEsText}</p>
        </div>
        <ol role="list" className="sdp-segon-factor__passos">
          <li className="sdp-segon-factor__pas">
            <h3 className="sdp-segon-factor__pas-titol">{tx.pas1Titol}</h3>
            <p className="sdp-segon-factor__pas-text">{tx.pas1Text}</p>
            <ul role="list" className="sdp-segon-factor__apps">
              {APPS_SEGON_FACTOR.map((app) => (
                <li key={app.id}>
                  <a
                    className="sdp-segon-factor__app-enllac"
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${nomApp(app.id)} (${tx.obreFinestraNova})`}
                  >
                    {nomApp(app.id)}
                  </a>
                </li>
              ))}
            </ul>
            <p className="sdp-camp__ajuda">{tx.textPista}</p>
          </li>

          <li className="sdp-segon-factor__pas">
            <h3 className="sdp-segon-factor__pas-titol">{tx.pas2Titol}</h3>
            <p className="sdp-segon-factor__pas-text">{tx.pas2Text}</p>
            <p className="sdp-segon-factor__consell">{tx.ajudaMobilPas2}</p>
            <div className="sdp-segon-factor__qr">
              {inscripcioActiva.qr
                ? <img src={inscripcioActiva.qr} alt={txAdmin.codiQrAlt} width={MIDA_QR} height={MIDA_QR} />
                : <p className="sdp-camp__ajuda">{tx.senseQr}</p>}
            </div>
            <p className="sdp-segon-factor__clau-etiqueta">{tx.etiquetaClauManual}</p>
            <div className="sdp-segon-factor__clau-bloc">
              <code className="sdp-segon-factor__secret">{inscripcioActiva.secret}</code>
              <Boto
                varietat="secundari"
                className="sdp-segon-factor__copia-boto"
                onClick={copiaClauSecreta}
                disabled={Boolean(ocupatActiu)}
              >
                {copiaEstatActiu?.tipus === 'exit'
                  ? <Check size={18} aria-hidden="true" focusable="false" />
                  : <Copy size={18} aria-hidden="true" focusable="false" />}
                {tx.copiaClau}
              </Boto>
            </div>
            {copiaEstatActiu ? (
              <p
                className={copiaEstatActiu.tipus === 'exit' ? 'sdp-text-exit' : 'sdp-camp__error'}
                role={copiaEstatActiu.tipus === 'exit' ? 'status' : 'alert'}
              >
                {copiaEstatActiu.tipus === 'exit' ? tx.clauCopiada : tx.clauNoCopiada}
              </p>
            ) : null}
          </li>

          <li className="sdp-segon-factor__pas">
            <h3 className="sdp-segon-factor__pas-titol">{tx.pas3Titol}</h3>
            <p className="sdp-segon-factor__pas-text">{tx.pas3Text}</p>
            {formulariCodi(tx.botoConfirma)}
            <div className="sdp-segon-factor__recuperacio">
              <p className="sdp-segon-factor__recuperacio-titol">{tx.recuperacioTitol}</p>
              <p className="sdp-camp__ajuda">{tx.textRecuperacio}</p>
            </div>
          </li>
        </ol>
      </div>
    );
  } else if (!actiu) {
    contingut = (
      <div>
        <div className="sdp-segon-factor__intro">
          <p className="sdp-segon-factor__intro-titol">{tx.queEsTitol}</p>
          <p className="sdp-segon-factor__intro-text">{tx.queEsText}</p>
        </div>
        <EstatBuit icona={ShieldOff} titol={tx.titolSenseFactor}
          accio={<Boto varietat="primari" onClick={activa} disabled={Boolean(ocupatActiu)} carregant={ocupatActiu === 'activa'}>{tx.botoActiva}</Boto>}>
          <p>{tx.explicacioSenseFactor(XIFRES_CODI)}</p>
          <p>{tx.textRecuperacio}</p>
        </EstatBuit>
      </div>
    );
  } else if (nivell !== 'aal2') {
    contingut = (
      <div className="sdp-segon-factor__confirmacio">
        <Alerta to="avis" viva={false} titol={tx.titolConfirmaSessio}>
          {tx.textConfirmaSessio(verificats[0].nom || NOM_FACTOR)}
        </Alerta>
        {formulariCodi(tx.botoConfirmaSessio)}
      </div>
    );
  } else {
    const factor = verificats[0];
    const { date } = dataHoraDeBarra({ creat: factor.creat });
    contingut = (
      <div className="sdp-segon-factor__actiu">
        <p>
          <Insignia to="exit"><ShieldCheck size={16} aria-hidden="true" focusable="false" />{tx.badgeActiu}</Insignia>
        </p>
        <p>{tx.textActiu(factor.nom || NOM_FACTOR, date)}</p>
        <p className="sdp-camp__ajuda">{tx.textRecuperacio}</p>
        <div className="sdp-alerta__accions">
          <Boto varietat="perill" onClick={() => setConfirmaRetirada(true)} disabled={Boolean(ocupatActiu)} carregant={ocupatActiu === 'retira'}>
            {tx.botoRetira}
          </Boto>
        </div>
      </div>
    );
  }

  return (
    <section ref={arrelRef} className="sdp-segon-factor" aria-label={txAdmin.segonFactorAria}>
      {blocMissatge}
      {contingut}
      <DialegConfirmacio
        obert={factors.persona === clauPersona && confirmaRetirada}
        onTanca={() => setConfirmaRetirada(false)}
        onConfirma={retira}
        titol={tx.dialegRetiraTitol}
        descripcio={tx.dialegRetiraDesc}
        etiquetaConfirma={tx.dialegRetiraBoto}
        destructiu
      />
    </section>
  );
}

export default SegonFactor;
