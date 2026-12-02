-- Onada 261201_1533 · Carril 1 · /legal 2.7 append-only: avisos push natius opt-in (L1-L4),
-- actualitzacions del codi de l'aplicació (L5, condicional) i conciliació de NLnet.
-- Substituïx la proposta 2.6 de 2611080440, que no s'aplica mai: la seua vigència del
-- 8-11-2026 seria retroactiva (F07). Text = la 2.6 (7db70d01…) amb la llista blanca de
-- tests/helpers/legalR27Forense.js i res més.
-- NO aplicada: l'aplica el Mestre, mai
-- un agent, en publicar /legal 2.7. Cap SQL remot en el kit de verificació.
-- Depén de: 2609261500 (public.politiques_privacitat i private.versio_vigent) i 2611061520.
-- Catàleg append-only: és la 152, darrere d'S5 (20261201164000, la 150) i d'S6 (20261201213000,
-- la 151). Cap de les dues toca public.politiques_privacitat, i esta no en depén.
-- DATA DEL MESTRE: 2026-12-02 (vigència 2026-12-02 00:00:00+01), fixada sobre la plantilla amb
--   node tests/helpers/legalR27Forense.js --data 2026-12-02 --escriu
-- La plantilla portava el marcador DATA_DEL_MESTRE (entre dobles claus) al rètol i a la
-- vigència, i amb ell la primera guarda avortava (SDP-RGPD-027) abans d'inserir res. L'empremta
-- d'ací ja és la definitiva, la del text amb la data; la de la plantilla era 6399add1….
-- Mai una data retroactiva: l'eina rebutja un dia anterior al d'avui en fixar-la, i la guarda
-- SDP-RGPD-028, un dia anterior al 2026-12-01 (quan es va escriure) o que no siga posterior a la
-- vigència de qualsevol altra versió. Cap regla depén de now(): el catàleg s'ha de poder
-- reconstruir des de zero (PGlite, Node 0) en qualsevol moment.
-- ABANS (lectura): comprovar versions, text i empremtes de public.politiques_privacitat,
-- i que cap versió no és vigent des d'una data igual o posterior a la de la 2.7.
-- DESPRÉS (lectura):
-- select text_sha256 = '39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3' as segellada_2_7 from public.politiques_privacitat where versio = '2.7';
-- ORDRE: aturar les altes (GoTrue, OAuth i Node0), construir/desplegar el text exacte
-- /legal 2.7 amb VERSIO_POLITICA_PRIVACITAT = '2.7', comprovar l'HTML servit i aplicar
-- esta migració el mateix dia de la vigència. Només reobrir altes quan
-- tooling/privacy/verifica-politica-publicada.mjs done valid:true amb evidència
-- recent del text servit i de la versió vigent real del servidor.
-- La línia L5 (actualitzacions del codi) és condicional i el text ho diu: no es dona per
-- certa fins que la build porta plugins.LiveUpdate.publicKey i src/natiu/actualitzacioOta.js.
-- Supabase handle_new_user substituïx en silenci una versió absent per la vigent:
-- la finestra de desajust NO acredita consentiment 2.7. Node0 la rebutja.
-- INVERSA: cap DELETE/UPDATE d'una versió segellada. Mantindre altes aturades
-- durant rollback; una correcció pública requerix nova versió append-only.
-- SHA HTML i SHA JSON.stringify(PAGE_COPY.legal) són empremtes diferents.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Guarda de la data: sense la del Mestre no s'insereix res, i mai no és retroactiva.
do $guarda_data_2_7$
declare
  v_vigent constant text := '2026-12-02 00:00:00+01';
  v_des_de timestamptz;
begin
  if v_vigent !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} 00:00:00[+]0[12]$' then
    raise exception 'SDP-RGPD-027: la política 2.7 encara no té la data de vigència fixada pel Mestre. Fixa-la amb node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu, que recalcula l''empremta, i torna a comprovar el SHA-256 del fitxer abans d''aplicar-la. No s''ha inserit res.' using errcode = '22023';
  end if;
  v_des_de := v_vigent::timestamptz;
  -- Repetició: la guarda d'identitat de baix decidix si la fila existent és esta.
  if exists (select 1 from public.politiques_privacitat p where p.versio = '2.7') then
    return;
  end if;
  if v_des_de < timestamptz '2026-12-01 00:00:00+01'
    or exists (select 1 from public.politiques_privacitat p where p.vigent_des_de >= v_des_de) then
    raise exception 'SDP-RGPD-028: la vigència % de la política 2.7 seria retroactiva (anterior al 2026-12-01, quan es va escriure, o no posterior a la d''una altra versió). Cal una data nova, que torna a canviar el rètol i l''empremta. No s''ha inserit res.', v_des_de using errcode = '22023';
  end if;
end;
$guarda_data_2_7$;

insert into public.politiques_privacitat (versio, vigent_des_de, url, text_sha256, text_complet, mecanisme, resum_canvis)
values (
  '2.7',
  timestamptz '2026-12-02 00:00:00+01',
  '/legal',
  '39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3',
$politica_2_7$
    <p><em><strong>Versió 2.7</strong> · <strong>En vigor</strong> des del <strong>2 de desembre de 2026</strong>. <strong>Substitueix</strong> <strong>qualsevol versió anterior</strong> <strong>d'aquest text</strong>.</em></p>

    <h3>0. Com llegir aquest document</h3>
    <p>Ací dins hi ha quatre coses, en aquest ordre. Primer, <strong>l'avís legal</strong>: qui hi ha darrere d'aquesta web i de què respon. Segon, la <strong>política de privacitat</strong>: què fem amb les teues dades i quins drets tens. Tercer, l'<strong>emmagatzematge al teu dispositiu</strong>: què deixem al teu navegador i per què. I quart, els <strong>reconeixements</strong>: les fonts, comunitats i divulgadors dels quals ens nodrim i aprenem.</p>
    <p><strong>Hem intentat escriure-ho</strong> <strong>com si t'ho contàrem</strong> <strong>a la plaça</strong>. Quan hem hagut de posar <strong>un article de llei</strong> és perquè <strong>la llei ens obliga a citar-lo</strong>, <strong>no per fer-ho difícil</strong>.</p>

    <hr />

    <h3>AVÍS LEGAL</h3>

    <h4>1. D'on ve el projecte i qui respon d'aquesta web</h4>
    <p>Sóc de Poble és hereu de més de trenta anys d'activisme rural de l'<strong>Associació ecologista El Rentonar</strong> (CIF G-03967668), entitat sense ànim de lucre validada per TechSoup i Goodstack. Aquesta és la casa d'on ve el projecte, la seua memòria i la seua gent.</p>
    <p>Al seu costat hi ha el reconeixement comarcal de la <strong>Coordinadora d'Estudis Eòlics del Comtat</strong> i de l'<strong>Aplec pel Territori</strong>, companys de camí en la defensa del territori i de la vida rural.</p>
    <p>Ara bé, per a la llei fa falta un nom i un domicili concrets. En compliment de l'article 10 de la Llei 34/2002, d'11 de juliol, de Serveis de la Societat de la Informació i de Comerç Electrònic (LSSI-CE), s'informa que <strong>el titular i promotor responsable d'aquest portal i del seu tractament de dades és una persona física</strong>. La candidatura 2026-08-1a6 de Sóc de Poble a la convocatòria europea NGI Fediversity, de NLnet, no va passar la primera selecció, i no s'ha concedit cap subvenció. Les dades del titular són aquestes:</p>
    <p>
      <strong>Titular i promotor responsable:</strong> Fco. Javier Llinares García<br />
      <strong>NIF:</strong> 21476359V<br />
      <strong>Domicili:</strong> Carrer Sant Isidre Llaurador, 16, 03108 - La Torre de les Maçanes (Alacant)<br />
      <strong>Nom del projecte:</strong> Sóc de Poble (socdepoble.org)<br />
      <strong>Activitat:</strong> Comunicació, tecnologia rural i vertebració etnogràfica.<br />
      <strong>Correu electrònic de contacte:</strong> <a href="mailto:socdepoble@socdepoble.org">socdepoble@socdepoble.org</a>
    </p>
    <p><strong>No s'ha designat</strong> <strong>Delegat de Protecció de Dades</strong> perquè <strong>aquest tractament</strong> no encaixa en <strong>cap dels tres supòsits</strong> de <strong>l'article 37.1 del RGPD</strong>. Per a <strong>qualsevol qüestió de dades</strong>, el contacte és <strong>el correu de dalt</strong>.</p>
    <p><strong>Qui és «nosaltres».</strong> En aquest text, quan diem «nosaltres» o «el responsable», o parlem en primera persona del plural, ens referim a la persona titular que acabem d'identificar. «Sóc de Poble» és el nom del projecte i de l'aplicació: quan diem que Sóc de Poble fa alguna cosa o es compromet a fer-la, qui ho fa i qui en respon és aquesta mateixa persona.</p>
    <p><strong>Punt únic de contacte.</strong> Els articles 11 i 12 del Reglament (UE) 2022/2065, de Serveis Digitals, ens obliguen a tindre un punt únic de contacte. El nostre és el correu <a href="mailto:socdepoble@socdepoble.org">socdepoble@socdepoble.org</a>. Hi poden escriure les autoritats dels Estats membres, la Comissió Europea i la Junta Europea de Serveis Digitals, i també tu. Ens pots escriure en valencià, en castellà o en anglés. Aquest correu l'atén una persona: no depén només d'eines automàtiques.</p>

    <h4>2. Com funciona això, de veritat</h4>
    <p>Volem ser francs, perquè hi ha molt de màrqueting tecnològic que promet coses que no compleix. <strong>Sóc de Poble és una aplicació connectada.</strong> Concretament:</p>
    <ul>
      <li>Necessita connexió a internet per a funcionar. Sense cobertura, no funciona.</li>
      <li>Les teues dades s'emmagatzemen en <strong>servidors nostres allotjats a proveïdors externs</strong> (els trobaràs nomenats a l'apartat 11). No viuen al teu telèfon.</li>
      <li>El teu navegador guarda algunes coses tècniques xicotetes, que t'enumerem una per una a l'apartat 20. Cap d'elles és la teua informació del poble: això és al servidor.</li>
      <li><strong>Actualitzacions del codi de l'aplicació per al mòbil</strong> (quan l'aplicació les porte): a banda de les botigues, l'aplicació pot baixar actualitzacions només del seu codi web (pantalles, textos i correccions; mai codi natiu ni permisos nous), signades per Sóc de Poble i servides des del nostre domini socdepoble.org, sense cap servei d'actualitzacions de tercers; el telèfon en comprova la signatura abans d'instal·lar-les, i si una actualització no arrenca bé, torna sola a la versió que va vindre amb l'aplicació de la botiga. En cada baixada, el component d'actualitzacions envia un identificador aleatori d'eixa instal·lació de l'aplicació (a l'iPhone, l'identificador de proveïdor que Apple dona a l'aplicació), que no està lligat al teu compte; el servidor que allotja socdepoble.org veu també la teua adreça IP, com en qualsevol connexió.</li>
    </ul>
    <p><strong>Cap on volem anar (i açò no és una promesa legal).</strong> L'horitzó del projecte és la sobirania tecnològica rural, amb arquitectures on cada poble controle la seua pròpia infraestructura. Hui no és així i no volem que cap frase bonica t'ho faça creure. Quan canvie, canviarem aquest text abans, no després.</p>

    <h4>3. Condicions d'ús</h4>
    <p><strong>Entrar i utilitzar Sóc de Poble</strong> et dona la <strong>condició d'Usuari</strong> i <strong>implica</strong> que <strong>acceptes aquest text sencer</strong>. <strong>Si no l'acceptes</strong>, <strong>no utilitzes l'aplicació</strong>.</p>
    <p>La <strong>finalitat de la plataforma</strong> és servir d'espai de <strong>comunicació</strong>, <strong>intercanvi d'informació</strong>, <strong>preservació etnogràfica</strong> i <strong>cohesió</strong> per a les <strong>comunitats rurals</strong>. Et compromets a fer-la servir per a això i a <strong>no publicar continguts il·lícits, ofensius</strong>, ni <strong>dades personals d'altres persones sense el seu permís</strong>.</p>
    <p><strong>Edat mínima: 16 anys.</strong> Per a obrir un compte i fer servir Sóc de Poble has de tindre 16 anys o més. És la mateixa edat a la web i a l'aplicació per al mòbil, i no hi ha cap excepció amb el permís de la família. Si detectem un compte d'una persona menor de 16 anys, el donarem de baixa.</p>
    <p><strong>Si incompleixes aquestes condicions</strong>, <strong>retirarem sempre el contingut</strong> que les incompleix. Amb el teu compte, la mesura dependrà de la <strong>gravetat</strong> i de <strong>si es repeteix</strong>: <strong>un avís, una suspensió temporal o la baixa definitiva</strong>; si publiques <strong>contingut il·legal greu</strong>, et donarem de baixa <strong>a la primera</strong>. T'ho direm <strong>com a molt tard quan apliquem la mesura</strong>, com expliquem tot seguit a «Normes de convivència i moderació».</p>
    <h5>Normes de convivència i moderació</h5>
    <p>Abans de publicar per primera vegada, et demanem que acceptes les <strong>normes de convivència del poble</strong>:</p>
    <ul>
      <li>Respecta les persones: res d'insults, amenaces, assetjament ni discriminació.</li>
      <li>Res de contingut sexual explícit, violent o il·legal, ni res que pose ningú en perill.</li>
      <li>Res d'enganys: ni spam, ni estafes, ni suplantar ningú, ni escampar desinformació.</li>
      <li>Publica només el que és teu o tens permís per a compartir, i respecta la intimitat dels altres.</li>
    </ul>
    <p><strong>Així les fem complir</strong>, d'acord amb els <strong>articles 14</strong>, <strong>16</strong>, <strong>17</strong> i <strong>18</strong> del <strong>Reglament (UE) 2022/2065, de Serveis Digitals</strong>:</p>
    <ul>
      <li><strong>Denunciar dins de l'aplicació, també sense compte:</strong> toca el botó <strong>⋮</strong> d'una publicació del Mur, del Mercat o de l'Agenda, d'un missatge del xat o de la fitxa d'una persona o d'una entitat, i tria l'opció de denunciar. Després tria el motiu (contingut ofensiu, spam o frau, desinformació o un altre motiu) i, si vols, afegeix-hi un detall. No direm a qui l'ha publicat, ni a la persona denunciada, que la denúncia és teua, llevat que ens hi obligue la llei o un jutjat.</li>
      <li><strong>Denunciar per correu, també sense compte:</strong> escriu a <a href="mailto:socdepoble@socdepoble.org?subject=Den%C3%BAncia%20de%20contingut">socdepoble@socdepoble.org</a>. Posa-hi l'enllaç exacte del contingut, per què creus que és il·legal o que incompleix aquestes normes, el teu nom i el teu correu, i una frase que diga que creus de bona fe que el que ens expliques és exacte i complet. Si denuncies abús o explotació sexual de menors, no cal que t'identifiques. Si ens deixes el teu correu, et confirmarem que hem rebut la denúncia i, quan decidim, et direm què hem fet i com pots reclamar.</li>
      <li><strong>Bloquejar:</strong> amb la sessió oberta, pots bloquejar una persona o una entitat. Deixaràs de veure les seues publicacions al Mur, al Mercat i a l'Agenda i, si és una persona, els seus missatges al xat; si et seguix, tampoc no la veuràs a la teua llista de qui et seguix. Qui bloqueges no en rebrà cap avís. Bloquejar només t'ho amaga a tu: no li impedeix veure el que publiques ni escriure't. Ho pots desfer quan vulgues a <strong>Perfil</strong>, <strong>Privacitat i dades</strong>, o al <strong>Control</strong> del xat, a <strong>Privacitat i seguretat</strong>.</li>
      <li><strong>Com ho revisem:</strong> cada denúncia la revisa una persona responsable de la moderació, <strong>en menys de 24 hores</strong>. No fem servir cap sistema automàtic per a decidir què es retira. Els únics filtres automàtics són de seguretat, per a evitar abusos: el que impedeix carregar imatges d'altres llocs dins de les publicacions (apartat 21), un límit de missatges al xat en pocs segons i uns límits de denúncies per hora: per a cada compte, per a cada connexió sense compte i, entre totes les denúncies sense compte, un sostre comú. A més, si amb el teu compte ja has denunciat un contingut i aquella denúncia encara està pendent, no se'n guarda una altra. <strong>Tolerància zero amb el contingut:</strong> el contingut que incompleix aquestes normes o la llei el retirem sempre. Amb qui l'ha publicat, la mesura depén de la gravetat i de si es repeteix: un avís, una suspensió temporal del compte o l'expulsió. Qui publica contingut il·legal greu, l'expulsem a la primera. És la mateixa regla que diuen les normes que acceptes a l'aplicació.</li>
      <li><strong>Si retirem un contingut teu</strong> o limitem el teu compte, t'ho direm al correu del teu compte, com a molt tard quan apliquem la mesura, llevat que la llei ens ho impedisca. Et direm què hem fet, fins quan i on s'aplica (si no diem res més, a tota l'aplicació), quin contingut és, si ho hem sabut per una denúncia o per una revisió nostra, quina norma o quina llei creiem que incompleix i per què, que ho ha decidit una persona i no un sistema automàtic, i que, si no hi estàs d'acord, pots acudir als jutjats.</li>
      <li><strong>Si hi ha un perill:</strong> si un contingut ens fa sospitar un delicte que posa en perill la vida o la seguretat d'una persona, ho comunicarem de seguida a la policia o a l'autoritat judicial del país afectat o, si no sabem quin és, a la policia d'Espanya o a Europol.</li>
    </ul>

    <h4>4. Propietat intel·lectual i industrial</h4>
    <div data-sdp-targetes="" class="sdp-targetes" data-forma="sola" data-alineacio="dreta"><div data-sdp-targeta="pagina:drets-autor" class="sdp-targeta" data-ruta="/page/drets-autor" data-titol="Drets d'autor" data-subtitol="Totes les llicències, explicades amb paraules de poble" data-entradilla="Per què el que publiques naix amb CC BY-NC-SA 4.0, què vol dir cada llicència i quan convé triar-ne una altra." data-autor="Sóc de Poble" data-autor-ruta="/projecte"><a href="/page/drets-autor" rel="noopener noreferrer nofollow">Drets d'autor</a></div></div>
    <p>La infraestructura tecnològica de Sóc de Poble abraça la cultura del codi obert. En canvi, el disseny original, el concepte estètic <strong>"Pedra Seca"</strong>, els logotips, les il·lustracions i els textos generats sota la marca Sóc de Poble estan protegits per drets de propietat intel·lectual i industrial.</p>
    <p><strong>Queda prohibida</strong> la <strong>reproducció total o parcial</strong> del <strong>sistema de disseny visual</strong> i dels <strong>elements d'interfície</strong> amb <strong>finalitats comercials alienes al projecte</strong> <strong>sense consentiment exprés</strong> de <strong>Fco. Javier Llinares García</strong>.</p>
    <p><strong>El contingut que publiques tu</strong> <strong>continua sent teu</strong>. <strong>En publicar-lo dins de l'aplicació</strong>, ens dones <strong>permís per a mostrar-lo</strong> <strong>als altres membres del teu poble</strong> <strong>segons la visibilitat que hages triat</strong> i, <strong>si el publiques al Mur o al Mercat</strong>, <strong>a qualsevol persona</strong>, <strong>també sense compte</strong> (apartat 13), i <strong>només per a això</strong>.</p>

    <h4>5. Exempció de responsabilitat: el Mercat entre veïns</h4>
    <p>El Mercat de Sóc de Poble és un <strong>tauler d'anuncis</strong>. L'aplicació <strong>no actua com a intermediària comercial, no rep comissions, no tramita pagaments i no participa en cap transacció</strong> entre usuaris.</p>
    <p><strong>Tota la responsabilitat</strong> sobre <strong>acords de compravenda</strong>, <strong>permutes</strong> o <strong>prestacions de serveis</strong> recau exclusivament en les <strong>persones que pacten el tracte</strong>. <strong>Sóc de Poble i el seu responsable</strong> <strong>queden eximits</strong> de qualsevol litigi derivat de l'<strong>incompliment de la paraula entre particulars</strong>.</p>

    <h4>6. Exempció de responsabilitat: la IAIA MarIA</h4>
    <p>Els assistents automatitzats d'aquest ecosistema tenen caràcter divulgatiu. El responsable del portal <strong>no respon d'errades ni d'invencions</strong> ("al·lucinacions") de l'agent IAIA MarIA en matèria agrícola, legal, mèdica, fiscal o social.</p>
    <p><strong>La màquina</strong> <strong>suggereix</strong>; <strong>la decisió</strong> i <strong>la responsabilitat civil de l'acte</strong> són <strong>sempre de la persona</strong>. Això és <strong>el Trellat</strong>.</p>

    <hr />

    <h3>POLÍTICA DE PRIVACITAT I PROTECCIÓ DE DADES</h3>
    <p><strong>Tractem les teues dades</strong> d'acord amb el <strong>Reglament (UE) 2016/679</strong> (<strong>RGPD</strong>) i la <strong>Llei Orgànica</strong> <strong>3/2018</strong> (<strong>LOPDGDD</strong>).</p>

    <h4>7. Responsable del tractament</h4>
    <p><strong>Fco. Javier Llinares García</strong> · <strong>NIF 21476359V</strong> · <strong>Carrer Sant Isidre Llaurador, 16</strong>, <strong>03108</strong> - <strong>La Torre de les Maçanes (Alacant)</strong> · <a href="mailto:socdepoble@socdepoble.org"><strong>socdepoble@socdepoble.org</strong></a></p>

    <h4>8. Quines dades tractem</h4>
    <ul>
      <li><strong>Dades d'identificació i accés:</strong> adreça de correu electrònic amb què inicies sessió. Si entres amb Google, l'identificador, el correu, el nom i la foto del teu compte de Google; el nom i la foto els fem servir per a començar el teu perfil, i els pots canviar. Si entres amb Apple, l'identificador que ens retorna Apple, el correu associat (o l'adreça privada de reenviament, si tries amagar-lo) i, la primera vegada, el nom, si decideixes compartir-lo, que posem com a nom del teu perfil i que pots canviar.</li>
      <li><strong>Dades de perfil:</strong> nom o pseudònim, imatge d'avatar i poble al qual pertanys.</li>
      <li><strong>Contingut que publiques:</strong> textos, imatges, notes, publicacions al Mur, anuncis del Mercat i missatges de xat.</li>
      <li><strong>Ubicació, data i càmera de les fotos que publiques:</strong> moltes fotos porten dins, posades pel mòbil o per la càmera, el lloc on es van fer, la data i les dades de la càmera (la marca, el model i, de vegades, un número de sèrie o un nom). Quan afiges una foto a una nota o a una publicació, o la poses de capçalera a la fitxa d'una entitat, abans de desar-la et diem què porta i tries si ho conserves: la casella «Conserva la ubicació i la data de la foto» (o «Conserva les dades de la càmera de la foto», si només porta les de la càmera) ve marcada i la pots desmarcar, i el lloc el pots deixar exacte o rebaixar-lo a uns 100 metres o només al poble. Si ho conserves, va dins del fitxer de la foto i el guardem amb la nota, la publicació o la fitxa; ho pot veure qui puga veure-les, i la foto d'una publicació pot eixir al mapa fotogràfic del Mur en eixe punt. Quan publiques una foto, o la poses de capçalera d'una fitxa, el seu fitxer es guarda en un espai públic: qualsevol persona que arribe al seu enllaç el pot baixar amb tot el que porta dins, encara que la publicació o la fitxa no siguen públiques. Si desmarques la casella, la foto es puja sense res d'això. La foto de perfil, la capçalera del teu perfil i el logotip d'una entitat es desen sempre sense res d'això. No llegim mai la ubicació del teu dispositiu.</li>
      <li><strong>Seguiments:</strong> a qui seguixes i qui et seguix (persones o entitats), i des de quan.</li>
      <li><strong>Dades tècniques:</strong> adreça IP, data i hora de connexió i tipus de navegador, que queden als registres del servidor.</li>
      <li><strong>Consentiments i normes:</strong> quan acceptes aquesta política, o dones o retires algun altre consentiment, guardem la data, la versió del text i, quan el servidor els rep, el tipus de navegador i una empremta (<em>hash</em>) de l'adreça IP; també una empremta del teu correu. Una empremta és un codi calculat amb una clau secreta, que guardem en lloc de l'adreça o del correu. Quan acceptes les normes de convivència, guardem la data, la versió de les normes i l'empremta de l'adreça IP. És la prova del teu consentiment.</li>
      <li><strong>Moderació:</strong> les denúncies que fas (què denuncies, el motiu, el detall que hi afegeixes i una empremta de l'adreça IP, per a frenar abusos; si denuncies per correu, també el teu nom, el teu correu i el que ens hi expliques), les denúncies que altres persones fan sobre tu o sobre el teu contingut, les persones o entitats que bloqueges (amb el nom que tenien quan les vas bloquejar) i els bloquejos que altres persones et fan a tu.</li>
      <li><strong>Permís d'Apple:</strong> si entres amb Apple a l'aplicació de l'iPhone, el permís que dones a Sóc de Poble des del teu compte d'Apple, guardat xifrat, i la data en què el vam guardar. Només el fem servir per a retirar-lo quan et dones de baixa. Quan el retirem, o si no el podem retirar, en guardem constància amb una empremta del teu compte, no amb el teu identificador: en quin pas es va intentar, el resultat i la data.</li>
      <li><strong>Si et dones de baixa:</strong> el motiu, si en vols escriure un.</li>
      <li><strong>Consultes a la IAIA MarIA:</strong> el text que li escrius, si decideixes fer-la servir.</li>
      <li><strong>Avisos push del xat:</strong> només si els encens tu, amb el botó «🔔 Activar notificacions del xat» o amb l'interruptor «Avisos en este dispositiu» dels ajustos del xat («Tu: ajustos» → «Notificacions»), i després de donar-hi permís al navegador. De cada aparell on els encens guardem, lligada al teu compte, l'adreça que li dona el servei de push del navegador (un enllaç <em>https</em>), el tipus d'aparell, la llengua de l'avís, quan es va desar, quan caduca i l'última vegada que es va renovar. No guardem les claus de xifratge de la subscripció. Quan algú escriu en una conversa, una cua interna n'apunta la conversa, el missatge i qui l'ha escrit i, si n'hi ha, l'organització en nom de la qual escriu i el missatge al qual respon, per a saber quins aparells dels altres membres cal despertar. L'avís és cec: només diu «Tens missatges nous», mai qui t'escriu ni què et diu, i en tocar-lo és l'aplicació, amb la teua sessió, la que tria la conversa. <strong>A l'aplicació per al mòbil (Android i iPhone)</strong>, els avisos vénen apagats i només s'encenen si tu ho demanes, amb el botó «🔔 Activar notificacions del xat» o amb l'interruptor «Avisos en este dispositiu», i després dones el permís del telèfon; fins aleshores l'aplicació no demana cap testimoni a Apple ni a Google. Quan els encens, guardem als nostres servidors, lligat al teu compte i a la sessió d'eixe aparell, el testimoni que Apple (APNs) o Google (FCM) donen al teu telèfon, amb el tipus d'aparell, la llengua de l'avís i quan es va desar i renovar; al telèfon només hi queda una marca de la teua tria amb l'identificador del teu compte (<code>sdp.push.optin.v1</code>), mai el testimoni ni cap missatge. La icona pot indicar que hi ha missatges pendents: només l'aplicació, amb la sessió oberta, calcula el recompte exacte.</li>
    </ul>
    <p><strong>No demanem ni volem</strong> <strong>dades de categories especials</strong> (<strong>salut, ideologia, religió, orientació sexual, afiliació sindical</strong>). <strong>Si en publiques</strong> <strong>dins d'un contingut lliure</strong>, ho fas <strong>sota la teua responsabilitat</strong>.</p>

    <h4>9. Per a què les fem servir i amb quina base jurídica</h4>
    <ul>
      <li><strong>Donar-te el servei</strong> (crear el compte, autenticar-te, publicar, xatejar, seguir persones i entitats, guardar notes i, quan l'aplicació per al mòbil les porte, baixar-ne les actualitzacions del codi de l'apartat 2): base jurídica <em>execució del contracte</em>, article 6.1.b del RGPD. Les condicions d'ús de l'apartat 3 són aquest contracte. Sense aquestes dades no hi ha servei.</li>
      <li><strong>Coses opcionals</strong> (imatge de perfil, ús de la IAIA MarIA, els avisos push del xat, comunicacions no imprescindibles, el motiu de la baixa si en vols escriure un): base jurídica <em>consentiment</em>, article 6.1.a. El pots retirar quan vulgues i sense donar explicacions.</li>
      <li><strong>Mantindre això segur</strong> (prevenir suplantacions, abusos i atacs; atendre les denúncies i fer complir les normes de convivència; conservar registres tècnics; comprovar, quan l'aplicació per al mòbil les porte, la signatura de les actualitzacions del seu codi abans d'instal·lar-les): base jurídica <em>interés legítim</em>, article 6.1.f. Hem valorat que el teu dret a la intimitat no queda per damunt de la necessitat de mantindre la xarxa del poble neta i operativa. Si vols que t'expliquem aquesta ponderació, demana-la i te la donem.</li>
      <li><strong>Complir la llei</strong> (atendre requeriments judicials o policials formals, obligacions comptables, de la LSSI-CE o del Reglament (UE) 2022/2065, de Serveis Digitals, i poder demostrar els consentiments que ens has donat, com exigeix l'article 7.1 del RGPD): base jurídica <em>obligació legal</em>, article 6.1.c.</li>
    </ul>
    <p><strong>El que no fem, en cap cas:</strong> publicitat comportamental, perfilat comercial, venda ni lloguer de dades a corredors de dades o agències de màrqueting.</p>

    <h4>10. Quant de temps guardem cada cosa</h4>
    <ul>
      <li><strong>Compte i perfil:</strong> mentre el compte estiga actiu.</li>
      <li><strong>Després de demanar la baixa:</strong> esborrem les teues dades en un termini màxim de <strong>30 dies naturals</strong>. Si vas entrar amb Apple a l'aplicació de l'iPhone i encara no hem pogut retirar el permís d'Apple, l'esborrat pot esperar fins a <strong>7 dies més</strong>.</li>
      <li><strong>Còpies de seguretat:</strong> el cicle de rotació és de <strong>30 dies</strong>; passat aquest termini, el que hages esborrat desapareix també d'ací.</li>
      <li><strong>Registres tècnics de seguretat</strong> (IP, marques de temps): <strong>12 mesos</strong>.</li>
      <li><strong>Missatges de xat:</strong> mentre el teu compte existisca. Si et dones de baixa, passats els 30 dies els missatges que has escrit s'esborren amb ell, també de les converses de les altres persones.</li>
      <li><strong>Avisos push del xat:</strong> l'adreça de cada aparell, mentre hi tingues els avisos encesos. S'esborra quan els apagues amb l'interruptor «Avisos en este dispositiu», quan tanques la sessió en aquell aparell, quan el servei de push ens diu que ja no existix, quan caduca, si passen 60 dies sense renovar-se (és el termini que fem servir ara; si el canviem, ho direm en una versió nova d'aquest text) i, com tot, quan s'esborra el teu compte. Com a molt en guardem deu per persona: si n'encens un altre, s'esborra el que fa més temps que no es renova. La cua interna s'esborra quan s'envien els avisos, i el que fa més d'una hora, en la neteja següent. També els pots apagar retirant el permís als ajustos del navegador: llavors l'aparell ja no rep res. <strong>A l'aplicació per al mòbil</strong>, esborrem el testimoni quan apagues els avisos, quan tanques la sessió en eixe aparell o en tots, quan Apple o Google ens diuen que ja no existix, si passen 60 dies sense que l'aplicació el renove i, com tot, quan s'esborra el teu compte; com a molt en guardem deu per persona, i si només retires el permís als ajustos del telèfon, l'aparell deixa de rebre res.</li>
      <li><strong>Bloquejos, acceptació de les normes de convivència i motiu de la baixa:</strong> s'esborren quan s'esborra definitivament el teu compte (o abans, si desfàs el bloqueig o cancel·les la baixa). El registre dels consentiments d'aquesta política, en canvi, es guarda bloquejat fins a 3 anys, com expliquem a l'apartat 16.</li>
      <li><strong>Seguiments</strong> (a qui seguixes i qui et seguix): s'esborren, com a molt tard, quan s'esborra definitivament el teu compte. Mentrestant, a qui seguixes és dins de la còpia de les teues dades que pots descarregar; de qui et seguix, només hi ha quantes persones són.</li>
      <li><strong>Permís d'Apple:</strong> l'esborrem quan l'hem retirat o, com a molt tard, quan s'esborra definitivament el teu compte. La constància de cada retirada, amb l'empremta del teu compte, la guardem mentre faça falta per a demostrar que el vam retirar o per què no el vam poder retirar; ara mateix no té cap termini d'esborrat fixat.</li>
      <li><strong>Denúncies:</strong> quan s'esborra definitivament el teu compte, les que has fet perden el vincle amb ell, però no queden anònimes del tot: en queden el que vas denunciar, el motiu, el detall que hi vas escriure, la data i l'empremta de l'adreça IP des d'on la vas enviar, que mentre guardem els registres tècnics encara es podria relacionar amb tu. Les que altres persones han fet sobre tu o sobre el teu contingut es conserven amb l'identificador intern que tenia el teu compte. Les guardem com a part de l'historial de moderació, mentre facen falta per a respondre reclamacions o requeriments sobre aquella decisió.</li>
      <li><strong>Dades bloquejades per a atendre possibles responsabilitats legals:</strong> durant els terminis de prescripció que marque la llei, i només per a això.</li>
    </ul>

    <h4>11. Qui més toca les teues dades: encarregats del tractament</h4>
    <p>Ací hem de ser exactes, perquè la versió anterior d'aquest text no ho era. <strong>Sóc de Poble no ven ni cedeix les teues dades a ningú.</strong> Però perquè l'aplicació funcione, hi ha empreses que les processen per encàrrec nostre, sota contracte d'encarregat del tractament de l'article 28 del RGPD. Aquestes empreses <strong>no poden fer-les servir per a res més que el que els encarreguem</strong>:</p>
    <ul>
      <li><strong>Supabase</strong> — base de dades, autenticació i emmagatzematge de fitxers. És on viu la informació del poble.</li>
      <li><strong>Sollutia</strong> (C/ Vistabella, 22, 03802 Alcoi, Alacant) — empresa sòcia que allotja i integra l'aplicació dins de la seua plataforma.</li>
      <li><strong>Google Workspace</strong> — gestió del correu i enviament de les notificacions d'accés (socdepoble.org).</li>
      <li><strong>Firebase Hosting</strong>, de <strong>Google</strong> — servix la web socdepoble.org i, quan l'aplicació per al mòbil les porte, les actualitzacions del seu codi (apartat 2). Com qualsevol servidor web, veu la teua adreça IP i, en cada baixada d'una actualització, l'identificador aleatori de la instal·lació de l'aplicació.</li>
    </ul>
    <p><strong>Fora d'aquesta llista</strong>, <strong>les teues dades no ixen d'ací</strong>, excepte el que el teu navegador envia, amb <strong>la teua adreça IP</strong>, als serveis de fora que <strong>tries fer servir amb un botó</strong> (apartat 21): el <strong>text de les pàgines que tries traduir</strong> amb el botó «Traduir», el <strong>nom del poble que completes</strong> amb «Porta-ho de la Viquipèdia» i la <strong>zona del mapa que mires</strong> amb «Vore mapa»; el que cal per als <strong>avisos push del xat</strong>, si els encens (el paràgraf següent); i excepte per <strong>obligació legal o requeriment formal d'un jutjat o de la policia</strong>.</p>
    <p><strong>Els avisos push del xat</strong> passen pel <strong>servei de push del teu navegador</strong>, que no triem nosaltres: <strong>Google</strong> (Firebase Cloud Messaging, FCM, el de Chrome), <strong>Apple</strong> (Apple Push Notification service, APNs, el de Safari), <strong>Mozilla</strong> (el de Firefox) o <strong>Microsoft</strong> (el de Windows). Només acceptem adreces d'aquests quatre. El teu navegador hi parla amb la teua adreça IP, com amb qualsevol web que envie avisos. Quan algú t'escriu, el servidor els envia l'adreça del teu aparell i un avís <strong>sense cap contingut</strong>, que el servei guarda com a molt un dia si l'aparell no està connectat: mai qui t'escriu ni què et diu. <strong>A l'aplicació per al mòbil</strong> passen per <strong>APNs d'Apple</strong> o per <strong>FCM de Google</strong>, segons el telèfon, i l'avís també és cec: Apple o Google només reben el testimoni i el text «Tens missatges nous» en la teua llengua, que guarden com a molt un dia si el telèfon no està connectat, mai qui t'escriu ni què et diu; pots retirar el consentiment quan vulgues amb el mateix interruptor, i el xat funciona igual sense avisos.</p>

    <h4>12. Transferències internacionals</h4>
    <p>Els servidors principals estan allotjats a <strong>Europa (Sollutia a Alcoi i Supabase a la regió europea de Frankfurt)</strong>. Si algun dels encarregats de l'apartat 11 tracta dades fora de l'Espai Econòmic Europeu, aquesta transferència es cobreix amb les <strong>Clàusules Contractuals Tipus</strong> aprovades per la Comissió Europea o amb una decisió d'adequació vigent. Pots demanar-nos una còpia d'aquestes garanties escrivint-nos.</p>
    <p>Els <strong>serveis de push</strong> dels <strong>avisos del xat</strong> (apartat 11) són de <strong>Google, Apple, Mozilla i Microsoft</strong> i poden tractar l'adreça del teu aparell o, a l'aplicació per al mòbil, el testimoni que APNs o FCM donen al teu telèfon, <strong>fora de l'Espai Econòmic Europeu</strong>. <strong>Encara no hem comprovat</strong> amb quina decisió d'adequació o amb quines garanties es cobrix aquesta transferència: <strong>està pendent de revisió legal</strong>, i ho direm en una versió nova d'aquest text quan estiga feta. Si no ho vols, <strong>no encengues els avisos</strong>: el xat funciona igual sense.</p>

    <h4>13. Qui pot veure el que publiques</h4>
    <p><strong>Perquè</strong> <strong>el poble</strong> <strong>puga parlar</strong>, <strong>cal</strong> <strong>que et veja</strong>. <strong>Concretament</strong>:</p>
    <ul>
      <li>El teu <strong>nom o pseudònim</strong> i la teua <strong>imatge de perfil</strong> són visibles per a la resta de membres verificats del teu poble.</li>
      <li>El teu <strong>identificador</strong> (el nom amb una @ davant que es fa amb el teu nom i que pots canviar al teu perfil) <strong>només el veuen les altres persones si el teu perfil és públic</strong>. Mentre la baixa està en curs no es mostra enlloc, i el guardem perquè ningú no te'l prenga fins que s'esborra el compte.</li>
      <li>Si <strong>seguixes</strong> una persona, ella veu el teu nom i des de quan la seguixes. Si seguixes una entitat, les persones que l'administren veuen el teu nom i des de quan la seguixes, siga quin siga el teu poble.</li>
      <li>El que publiques al <strong>Mur</strong> o al <strong>Mercat</strong> és visible segons la visibilitat que hages triat en publicar-ho. <strong>El Mur i el Mercat del poble són públics</strong>: <strong>qualsevol persona</strong>, <strong>també sense compte</strong>, pot llegir el que hi publiques.</li>
      <li>Els <strong>missatges de xat</strong> els veuen les persones del fil.</li>
      <li>Les teues <strong>notes</strong> són privades fins que decidisques publicar-les.</li>
      <li>La <strong>ubicació, la data i les dades de la càmera</strong> que conserves en una foto les pot veure qui veu la publicació o la fitxa on és, i també qualsevol persona que arribe a l'enllaç del fitxer de la foto, encara que la publicació o la fitxa no siguen públiques; la foto d'una publicació pot eixir al mapa fotogràfic del Mur.</li>
    </ul>
    <p>Això no és una cessió a tercers: és el funcionament del servei que has demanat. El que sí que has de saber és que <strong>una persona que veu el teu contingut el pot copiar</strong>, i això no ho pot impedir cap tecnologia.</p>

    <h4>14. Intel·ligència artificial: què podem garantir i què no</h4>
    <p>La IAIA MarIA conserva una <strong>resposta documental local</strong>: busca en textos de Sóc de Poble que l'aplicació ja porta (la Wiki pública, les pàgines del portal, les fitxes dels pobles i les fitxes de cultura i d'ús), al teu dispositiu. Quan el <strong>servici propi està disponible</strong>, també pot respondre amb un <strong>model propi</strong> als nostres servidors. Aquest servici requerix un desplegament en <strong>infraestructura pròpia</strong> de Sóc de Poble: <strong>no envia el que li escrius a cap empresa d'intel·ligència artificial</strong>. Si falta configuració o el model no està disponible, es conserva l'ajuda documental local, sense presentar-la com una inferència del model.</p>
    <p><strong>On va el que escrius:</strong> sense compte o amb les dades locals, la pregunta documental no ix del dispositiu. Amb el teu compte, la consulta privada al servici gestionat envia <strong>només la pregunta explícita</strong> als nostres servidors autenticats, quan el servici propi està disponible; <strong>no es publica</strong> en cap conversa per fer aquesta consulta. El fil privat i el seu <strong>historial visible</strong> es mantenen temporalment al <strong>navegador</strong>, i no s'envien com a context del model. El <strong>grup públic</strong> de la pàgina de la IAIA continua separat: si hi escrius, el teu missatge és públic i es guarda com qualsevol missatge d'aquell grup (apartat 13); la seua cortesia documental local només la veus tu. En un <strong>grup autoritzat</strong> per a la IAIA gestionada, una menció o resposta explícita pot generar una <strong>resposta del bot amb principal propi</strong>, que sí es guarda al grup i és visible per als seus membres autoritzats.</p>
    <p><strong>El que no podem garantir:</strong> el servici del model pot no estar disponible i la IAIA pot no trobar la resposta o donar-ne una que no et servisca; quan no en sap res, t'ho diu. Les seues respostes són suggeriments (apartats 6 i 15). Quan escrius en un grup públic o compartit, recorda qui el pot veure: <em>no li contes a la IAIA res que no li contaries a un desconegut per telèfon</em>.</p>
    <p><strong>Si algun dia la IAIA</strong> parla per <strong>un altre canal</strong> (per exemple, <strong>WhatsApp</strong>) o fa servir un <strong>servei d'intel·ligència artificial de fora</strong>, <strong>ho posarem ací abans</strong>, amb el <strong>nom de cada empresa</strong>, i <strong>t'avisarem</strong> com diu <strong>l'apartat 18</strong>.</p>
    <p><strong>La IAIA</strong> <strong>no llig</strong> <strong>el teu Mur</strong>, ni <strong>les teues notes</strong>, ni <strong>els teus altres xats</strong>. <strong>Només rep la pregunta que li adreces explícitament</strong>. El model <strong>no rep historial automàtic del grup</strong>, ni preguntes o respostes anteriors del fil privat: el seu context es manté buit per defecte. No es lligen missatges d'altres persones per completar la consulta.</p>

    <h4>15. Decisions automatitzades i perfilat</h4>
    <p><strong>No prenem decisions automatitzades</strong> que produïsquen <strong>efectes jurídics</strong> sobre tu ni que <strong>t'afecten significativament</strong>. <strong>No fem perfilat comercial</strong>. Les <strong>respostes de la IAIA MarIA</strong> són <strong>suggeriments, no resolucions</strong>.</p>

    <h4>16. Els teus drets</h4>
    <p><strong>Tens</strong> <strong>tots</strong> <strong>aquests</strong> <strong>drets</strong>, i <strong>exercir-los</strong> és <strong>gratuït</strong>:</p>
    <ul>
      <li><strong>Accés</strong> (art. 15): saber quines dades tenim de tu i obtindre'n una còpia.</li>
      <li><strong>Rectificació</strong> (art. 16): corregir el que estiga malament o incomplet.</li>
      <li><strong>Supressió</strong> (art. 17): que esborrem les teues dades quan ja no facen falta o retires el consentiment.</li>
      <li><strong>Limitació del tractament</strong> (art. 18): que les guardem però no les fem servir, mentre es resol una discrepància.</li>
      <li><strong>Portabilitat</strong> (art. 20): que et donem les teues dades en un fitxer estructurat i llegible per màquina, per a endur-te-les on vulgues.</li>
      <li><strong>Oposició</strong> (art. 21): oposar-te als tractaments basats en el nostre interés legítim.</li>
      <li><strong>No ser objecte de decisions automatitzades</strong> (art. 22).</li>
      <li><strong>Retirar el consentiment</strong> en qualsevol moment (art. 7.3), sense que això afecte la legalitat del que s'ha fet abans.</li>
    </ul>
    <p><strong>Com s'exerceixen:</strong> escriu-nos a <a href="mailto:socdepoble@socdepoble.org">socdepoble@socdepoble.org</a> <strong>des del correu del teu compte</strong>, dient què vols. Amb això n'hi ha prou; només et demanarem més identificació si tenim un dubte raonable que eres tu (art. 12.6 del RGPD), i mai et demanarem el DNI per defecte.</p>
    <p><strong>Termini de resposta:</strong> un mes des que rebem la petició, ampliable dos mesos més si el cas és complex, avisant-te sempre (art. 12.3).</p>
    <p><strong>Dret a reclamar:</strong> si creus que no t'hem atés bé, pots presentar una reclamació davant l'<strong>Agència Espanyola de Protecció de Dades</strong> (C/ Jorge Juan 6, 28001 Madrid — <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">www.aepd.es</a>). No cal que ens avises abans, però t'agraïm que ens dones l'oportunitat de resoldre-ho.</p>
    <h5 id="esborra-compte" data-sdp-ancora="esborra-compte">Com esborrar el teu compte</h5>
    <p>Pots esborrar el teu compte de <strong>Sóc de Poble</strong> (el web socdepoble.org i l'aplicació Sóc de Poble per a Android i iPhone) quan vulgues i sense cap cost. Hi ha dos camins:</p>
    <ul>
      <li><strong>Amb la sessió oberta, a l'aplicació o al web:</strong> obri <strong>Perfil</strong>, després <strong>Privacitat i dades</strong> i, a l'apartat <strong>Donar-se de baixa</strong>, toca <strong>«Donar-me de baixa»</strong>. En aquell moment amaguem el teu perfil: deixa d'aparéixer al padró del poble, hi posem un nom genèric en lloc del teu i li llevem la foto. La sessió es tanca a tots els teus dispositius.</li>
      <li><strong>Sense l'aplicació, o si ja no hi pots entrar:</strong> escriu a <a href="mailto:socdepoble@socdepoble.org?subject=Esborrar%20el%20meu%20compte">socdepoble@socdepoble.org</a> <strong>des del correu del teu compte</strong>, amb l'assumpte «Esborrar el meu compte». Si vas entrar amb Apple i vas amagar el teu correu, digues-nos-ho al missatge: et demanarem la confirmació a l'adreça privada que Apple ens va donar. Et responem en <strong>un mes</strong> com a màxim.</li>
    </ul>
    <p><strong>Trenta dies per a fer-te arrere:</strong> durant <strong>30 dies naturals</strong> pots cancel·lar la baixa. Torna a entrar com ho feies (amb el teu correu, amb Apple o amb Google) i, a <strong>Privacitat i dades</strong>, toca «Cancel·lar la baixa». Passat aquest termini, el compte s'esborra definitivament i ja no es pot recuperar. Si vas entrar amb Apple, pot tardar fins a 7 dies més, com t'expliquem tot seguit.</p>
    <p><strong>Si entres amb Apple:</strong> quan demanes la baixa, intentem retirar (revocar) el permís que vas donar a Sóc de Poble des del teu compte d'Apple. Si l'hem retirat i durant aquests 30 dies tornes a entrar amb Apple, Apple et tornarà a demanar permís. Mentre la retirada quede pendent, l'esborrat definitiu pot esperar fins a 7 dies més. Si no tenim aquest permís guardat (per exemple, perquè vas entrar amb Apple abans que el guardàrem) o no el podem retirar, el pots retirar tu: a l'iPhone, a <strong>Configuració › el teu nom › Inici de sessió amb Apple</strong>, o a <strong>account.apple.com</strong>.</p>
    <p><strong>Què s'esborra, passats els 30 dies:</strong> el compte i el perfil, les publicacions que vas fer en nom teu (al Mur, al Mercat o a l'Agenda), les notes privades, els missatges que has escrit al xat, el títol de les teues publicacions a les converses que s'hi havien obert, les teues pertinences a grups i entitats, els teus seguiments, el permís d'Apple que guardàvem, i les fotos i els fitxers que havies pujat, llevat dels que encara fa servir una entitat (a la seua fitxa o en una publicació) o una publicació d'una altra persona.</p>
    <p><strong>Què es conserva, i per què:</strong> el que vas publicar en nom d'una entitat és de l'entitat i es queda amb ella, amb les fotos que hi fa servir. Si eres l'única persona que quedava en un grup, el grup desapareix amb tu i el que hi vas publicar s'esborra amb la resta. Els missatges que altres persones van escriure a la conversa d'una publicació teua es queden a la conversa, sense el títol de la publicació. Les còpies de seguretat ho perden en 30 dies més, els registres tècnics de seguretat es guarden 12 mesos, el registre dels teus consentiments es guarda bloquejat fins a 3 anys, només per si una autoritat ens el demana, i l'historial de moderació i la constància de la retirada del permís d'Apple es conserven com expliquem a l'apartat 10.</p>

    <h4>17. Seguretat i bretxes</h4>
    <p>Apliquem <strong>mesures tècniques proporcionades</strong>: <strong>xifrat de les comunicacions</strong> <strong>(HTTPS/TLS)</strong>, <strong>autenticació per testimoni de sessió</strong>, <strong>aïllament de dades per files al servidor</strong> perquè <strong>cadascú només veja el que li pertoca</strong>, i <strong>principi de mínim privilegi</strong> en els accessos. <strong>Quan l'aplicació per al mòbil porte actualitzacions del seu codi</strong> (apartat 2), només n'instal·larà les signades per Sóc de Poble: el telèfon en comprova la signatura abans d'instal·lar-les i, si una actualització no arrenca bé, torna sola a la versió que va vindre amb l'aplicació de la botiga.</p>
    <p>Cap sistema és invulnerable, i qui diga el contrari menteix. Si es produeix una bretxa de seguretat que puga suposar un risc per als teus drets, ho notificarem a l'Agència Espanyola de Protecció de Dades en un termini de 72 hores (art. 33) i <strong>t'avisarem a tu sense dilació indeguda</strong> (art. 34), contant-te què ha passat i què has de fer.</p>

    <h4>18. Canvis en aquesta política</h4>
    <p><strong>Si canviem alguna cosa rellevant</strong> <strong>d'aquest text</strong>, actualitzarem el <strong>número de versió</strong> i la <strong>data del principi</strong>, i <strong>t'avisarem dins de l'aplicació</strong> <strong>abans que el canvi tinga efecte</strong>. <strong>No modifiquem aquest document en silenci</strong>.</p>

    <hr />

    <h3>EMMAGATZEMATGE AL TEU DISPOSITIU (POLÍTICA DE GALETES)</h3>

    <h4>19. Galetes i mètriques: el nucli i els portals amfitrions</h4>
    <p><strong>Sóc de Poble</strong> <strong>t'arriba</strong> per <strong>camins diferents</strong>, i <strong>no tots tenen les mateixes regles</strong>. <strong>T'ho expliquem per separat</strong> perquè <strong>no es confonguen</strong>.</p>
    <p><strong>Al nucli: socdepoble.org (allotjat a Sollutia) i l'aplicació nativa.</strong> Ací l'aplicació <strong>no instal·la galetes (cookies) al teu navegador</strong>: ni de publicitat, ni d'analítica, ni pròpies. No hi ha Píxel de Meta, no hi ha Google Analytics ni cap altra analítica comercial, i cap eina mesura quant de temps mires una pantalla per a vendre-ho després. L'únic recompte és el comptador de visites sense galetes que t'expliquem a l'apartat «Telemetria: què comptem i com ho pots comprovar», al final d'aquesta pàgina: respecta els senyals Do Not Track i Global Privacy Control, i el pots apagar quan vulgues.</p>
    <p>Per això, <strong>al nucli</strong> no et fem passar per <strong>cap bàner d'acceptar galetes</strong>: <strong>no n'hi ha cap a acceptar</strong>. <strong>Si algun dia n'hi haguera</strong>, <strong>t'ho advertiríem abans</strong> i <strong>et demanaríem permís</strong>.</p>
    <p><strong>Als portals amfitrions.</strong> Sóc de Poble també funciona dins de webs que no administrem nosaltres: portals de WordPress com <strong>gentdelatorre.net</strong>, els portals dels pobles que s'hi enxufen i la plataforma de <strong>Sollutia</strong> quan hi integra l'aplicació. Cada titular administra el seu portal pel seu compte, i el portal <strong>pot tindre les seues pròpies galetes i mètriques</strong>, com Google Analytics, Google Site Kit o un comptador propi. Quan accedeixes a Sóc de Poble a través d'un portal amfitrió, el teu navegador queda subjecte a <strong>la política de galetes i de privacitat d'eixe portal</strong>, i és el seu titular qui en respon.</p>
    <p><strong>Què compta Sóc de Poble dins d'un portal amfitrió.</strong> Dins d'un portal amfitrió, l'aplicació <strong>no envia cap visita ni cap acte al comptador de Sóc de Poble</strong>, llevat que el portal li cedisca la gestió de la capçalera de la pàgina (l'opció <code>manageDocumentHead</code>): en eixe cas, l'aplicació pot comptar com ho fa al nucli. Si el portal té el seu propi comptador Umami, l'aplicació li passa els actes de «Connectar» perquè els compte ell, amb les seues regles.</p>
    <p><strong>Què pot veure el portal de la teua navegació.</strong> Cada vegada que canvies de secció, l'aplicació avisa la pàgina amfitriona amb l'esdeveniment <code>sdp-navega</code>, que porta la secció, sense el text que cerques ni quina fitxa obris. A més, a WordPress (de manera predeterminada) i a qualsevol portal que ho active, la ruta sencera de l'aplicació, amb el text del cercador i els identificadors de les fitxes, s'escriu a l'adreça de la pàgina, al fragment <code>#sdp=</code>, i queda a l'historial del navegador. El fragment no arriba al servidor del portal, però els programes de la pàgina, com les seues eines de mètriques, el poden llegir; si el titular tria el paràmetre <code>?sdp=</code>, també arriba al seu servidor. Per tant, el portal pot veure per quines seccions de Sóc de Poble navegues.</p>
    <p><strong>Obligació dels portals amfitrions.</strong> Per la governança de Sóc de Poble, tot node o poble que s'hi enxufe ha de declarar amb transparència, a la seua pròpia web, quines galetes i quines mètriques fa servir amb les persones que el visiten. Si trobes un portal que no ho declara, escriu-nos a <a href="mailto:socdepoble@socdepoble.org">socdepoble@socdepoble.org</a>.</p>

    <h4>20. Què guardem al teu navegador, exactament</h4>
    <p>El que sí que fem servir és l'<em><strong>emmagatzematge web</strong></em> <strong>del navegador</strong>, que és una <strong>tecnologia diferent de les galetes</strong>: <strong>no viatja a cap servidor</strong> <strong>en cada petició</strong>. Ací tens la <strong>llista completa</strong>, <strong>sense excepcions</strong>.</p>
    <p><strong>Emmagatzematge de sessió</strong> (<em>sessionStorage</em>) — <strong>s'esborra sol quan tanques la pestanya</strong>:</p>
    <ul>
      <li><code>socdepoble-jwt</code> i <code>socdepoble-refresh-token</code> — els testimonis que mantenen la sessió oberta mentre navegues. <strong>No són anònims: t'identifiquen davant del servidor.</strong> Per això moren en tancar la pestanya i hauràs de tornar a entrar.</li>
      <li><code>socdepoble-user</code> — les dades bàsiques del teu perfil, perquè la pantalla sàpiga qui eres sense demanar-les cada volta.</li>
      <li><code>sdp:oauth:verificador</code>, <code>sdp:oauth:traspas</code> i <code>sdp:oauth:state</code> — peces de seguretat temporals de l'entrada amb Google (protocol PKCE). Impedeixen que un codi d'accés robat servisca per a res.</li>
      <li><code>sdp_notes_drafts</code> — els esborranys del que estàs escrivint al Bloc de Notes, per a no perdre'l en un tall de cobertura.</li>
    </ul>
    <p><strong>Emmagatzematge local</strong> (<em>localStorage</em>) — <strong>persisteix fins que l'esborres tu</strong>:</p>
    <ul>
      <li><code>socdepoble-language</code> — l'idioma que has triat.</li>
      <li><code>sdp_embed_normes-convivencia:*</code> — la versió de les normes de convivència que has acceptat, amb l'identificador del teu compte, quan el servidor ja l'ha guardada, perquè en aquest dispositiu no te les tornem a demanar cada vegada.</li>
      <li><code>sdp-theme</code> i <code>sdp-grid-widths</code> — si vols la pantalla clara o fosca, i la grandària de les columnes.</li>
      <li><code>sdp-mapa-fons</code> i <code>sdp-mapa-posicions-v1</code> — si vols el fons detallat del mapa fotogràfic del Mur (apartat 21) i on has deixat les targetes que has mogut.</li>
      <li><code>socdepoble-guest-session-id</code> — un identificador anònim per a poder mirar l'aplicació sense compte.</li>
      <li><code>socdepoble-iaia-level</code> i <code>socdepoble-iaia-companions</code> — el teu progrés i els personatges triats a la secció de la IAIA.</li>
      <li><code>socdepoble-device-profile-v1-*</code>, <code>socdepoble-device-chat-v1-*</code>, <code>socdepoble-device-connections-v1-*</code> i <code>socdepoble-device-selected-peer-v1-*</code> — el perfil, les converses i les connexions de la secció <strong>Dispositius</strong>. Aquestes converses entre dispositius <strong>es queden al teu telèfon</strong> i no pugen al servidor.</li>
      <li><code>sdp_embed_viquipedia</code> — si has marcat «Recorda-ho en este navegador» en portar de la Viquipèdia les dades d'un poble (apartat 21): un «sí», res més.</li>
      <li><code>sdp_embed_arxius-locals-oblit-pendent</code> — un sí o un no: l'oblit de les carpetes locals recordades (davall) encara no s'ha pogut confirmar, i es torna a provar abans d'obrir-ne cap.</li>
      <li><code>sdp.push.optin.v1</code> — només a l'aplicació per al mòbil i només si hi encens els avisos push del xat (apartat 8): l'identificador del teu compte, perquè l'aplicació recupere la teua tria en reobrir-la. Mai hi guarda el testimoni ni cap missatge, i s'esborra quan els apagues o tanques la sessió.</li>
    </ul>
    <p><strong>Base de dades del navegador</strong> (<em>IndexedDB</em>) — <strong>es queda al teu dispositiu fins que l'esborres</strong>:</p>
    <ul>
      <li><code>socdepoble_arxius_locals_v1</code> — les carpetes del teu dispositiu que vincules a <strong>Multimèdia</strong> (com a molt 12): el nom de cada carpeta, la referència que el navegador necessita per a tornar-la a obrir amb el teu permís i l'última vegada que l'has oberta. No hi guarda cap fitxer ni puja res al servidor. S'esborra quan prems «Oblidar» o quan ixes de la sessió.</li>
      <li><code>sdp-viquipedia</code> — les dades públiques de la Viquipèdia, Wikidata i Wikimedia Commons dels pobles que has completat amb «Porta-ho de la Viquipèdia» (apartat 21), perquè no s'hagen de tornar a demanar: com a molt 200 pobles, i passats 30 dies t'oferix tornar-les a portar. No hi ha cap dada teua, però sí que diu de quins pobles les has portades. «Deixa de portar-ho de la Viquipèdia» esborra les d'eixe poble.</li>
    </ul>
    <p>Tot això és <strong>estrictament tècnic i necessari</strong> per a <strong>funcions que has demanat tu</strong>, així que està <strong>emparat per l'excepció</strong> de <strong>l'article 22.2 de la LSSI-CE</strong> i <strong>no requereix consentiment previ</strong>. <strong>Res d'ací dins serveix per a rastrejar-te</strong> <strong>ni s'envia a tercers</strong>.</p>
    <p><strong>Si encens els avisos push del xat</strong> (apartat 8), <strong>la subscripció</strong> no la guardem nosaltres en cap d'aquests llocs: la crea i la <strong>guarda el teu navegador</strong> amb el seu servei de push, a petició teua, i <strong>la desfem</strong> quan els apagues o tanques la sessió. A l'aplicació mòbil conservem només la marca d'opt-in del compte per a recuperar la teua tria en reobrir-la; mai el testimoni del dispositiu ni el contingut de les converses.</p>
    <p><strong>Quan l'aplicació per al mòbil porte actualitzacions del seu codi</strong> (apartat 2), el component d'actualitzacions guarda dins de l'aplicació els paquets baixats, quin és el que s'executa i l'identificador aleatori de la instal·lació que envia en cada baixada; i l'aplicació hi guarda, a l'emmagatzematge local, <code>sdp.ota.estat.v2</code> i <code>sdp.ota.marca.v1</code>: l'estat tècnic de les actualitzacions i la marca que impedix tornar a un codi més antic. Cap d'elles porta dades del teu compte.</p>

    <h4>21. Contingut incrustat d'altres llocs</h4>
    <p>Hi ha una excepció honesta que t'hem de contar: el <strong>fons detallat del mapa fotogràfic del Mur</strong> el serveix <strong>OpenStreetMap Foundation</strong>. El mapa pinta les fotos de les publicacions sobre un fons neutre i, mentre no prems <strong>«Vore mapa»</strong>, el teu navegador no es connecta a OpenStreetMap ni a cap altre tercer: només baixa de Sóc de Poble el codi del mapa i les miniatures de les fotos. Quan el prems, es connecta als servidors d'OpenStreetMap per a baixar les tessel·les (les peces del fons) i, com passa amb qualsevol connexió a internet, ells veuen la teua adreça IP i quina zona del mapa estàs mirant. És una fundació sense ànim de lucre i no fa publicitat, però és un tercer i te'n volem informar. La tria es queda al teu navegador (<code>sdp-mapa-fons</code>), igual que el lloc on deixes les targetes que mous (<code>sdp-mapa-posicions-v1</code>), i «Ocultar mapa» la desfà. Les coordenades de les fotos <strong>no s'envien mai a ningú per a posar nom als llocs</strong>: el nom de la zona es calcula al teu dispositiu amb la llista de pobles que porta l'aplicació. Si el mapa fotogràfic no es pot carregar, el mapa de sempre del territori, que també és d'OpenStreetMap, tampoc no es carrega fins que prems «Vore mapa». A l'aplicació nativa, de moment, el botó «Vore mapa» no hi és.</p>
    <p><strong>El botó «Traduir».</strong> Les pàgines porten a la barra un botó <strong>«Traduir»</strong>. Només quan el prems i tries una llengua, el teu navegador envia el text de la pàgina que estàs llegint a un servei de traducció de fora: al servei públic d'<strong>Apertium</strong> (beta.apertium.org o apertium.org), que és programari lliure, per al castellà, l'anglés, el francés i el gallec; i a <strong>MyMemory</strong>, de l'empresa italiana <strong>Translated S.r.l.</strong>, per al basc i l'alemany, que Apertium no té des del valencià. Com en qualsevol connexió a internet, el servei rep el text i la teua adreça IP. Les condicions de MyMemory diuen que pot registrar l'adreça IP i guardar durant molt de temps els textos que rep, i que treballa amb proveïdors de traducció automàtica que no nomena. Sóc de Poble no hi envia galetes, cap identificador teu ni l'adreça de la pàgina: el servei només pot saber de quin lloc web ve la petició. Tampoc no guardem el text: la traducció només es conserva en la memòria de la pestanya. Els missatges del Xat i les pàgines de les aplicacions no passen mai pel traductor. En un portal amb servidor propi, com els de WordPress, el text passa per eixe servidor, que el pot enviar a Apertium o al proveïdor que tinga configurat i en pot guardar la traducció un temps. A l'aplicació nativa, de moment, el botó encara no fa cap traducció. Si no prems «Traduir», no ix cap text.</p>
    <p><strong>Les dades de la Viquipèdia per a completar la fitxa d'un poble.</strong> Si a la fitxa d'un poble li falta l'entradilla, la foto, la província o la comarca, la seua pàgina oferix el botó <strong>«Porta-ho de la Viquipèdia»</strong>. Mentre no el prems, el teu navegador no es connecta amb la Viquipèdia, Wikidata ni Wikimedia Commons, que són de la <strong>Wikimedia Foundation</strong>, una fundació sense ànim de lucre dels Estats Units. Quan el prems, el teu navegador els demana les dades públiques d'eixe poble: reben el nom del poble i, com en qualsevol connexió a internet, la teua adreça IP, el tipus de navegador, la llengua que hi tens configurada i de quin lloc web ve la petició. Sóc de Poble no hi envia galetes, cap identificador teu ni l'adreça de la pàgina. Les fotos de Commons es baixen dels seus servidors de la mateixa manera, sense galetes ni l'adreça de la pàgina, i només es mostren en l'apartat «D'on ve esta fitxa» de la pàgina del poble, amb el seu autor i la seua llicència. Les dades es guarden al teu navegador, a la base <code>sdp-viquipedia</code> (apartat 20), i només es tornen a demanar si tu ho tries. Si marques «Recorda-ho en este navegador», la tria es guarda a <code>sdp_embed_viquipedia</code> i les fotos es mostren sense tornar a preguntar; si no, el sí dura fins que tanques o recarregues la pàgina. «Deixa de portar-ho de la Viquipèdia» ho desfà. Si obris els enllaços dels crèdits, ja navegues pels llocs de Wikimedia, amb les seues pròpies regles de galetes i de privacitat. A l'aplicació nativa, de moment, el botó no hi és.</p>
    <p>Per la resta, l'aplicació <strong>bloqueja activament les imatges externes</strong> dins dels continguts que escriuen els usuaris: si algú enganxa una imatge allotjada fora, no es carrega. Així ningú no pot posar una balisa de rastreig dins d'una publicació.</p>

    <h4>22. Com esborrar-ho tot</h4>
    <p><strong>Tanca la pestanya</strong> i <strong>l'emmagatzematge de sessió desapareix sol</strong>. Per a <strong>l'emmagatzematge local i la base de dades del navegador</strong>, <strong>buida les dades del lloc</strong> des dels <strong>ajustos del teu navegador</strong>, o <strong>desinstal·la l'aplicació de la pantalla d'inici</strong> si l'hi tens. Amb això, <strong>el teu dispositiu queda net</strong>.</p>
    <p>Recorda que això <strong>només esborra el teu telèfon</strong>. Per a esborrar les dades del servidor, has de demanar la supressió tal com t'expliquem a l'apartat 16.</p>

    <hr />

    <h3>RECONEIXEMENTS I FONTS D'INSPIRACIÓ</h3>

    <h4>23. Agraïments a la comunitat divulgadora i de codi obert</h4>
    <p>A Sóc de Poble creiem en la <strong>generositat del coneixement compartit</strong>, en la <strong>cultura lliure</strong> i en el <strong>deure ètic de citar les fonts</strong>. <strong>Cap eina naix del no-res</strong>. Algunes de les nostres <strong>millores tecnològiques, fluxos de treball i components</strong> s'han nodrit directament del <strong>treball, el codi o les idees</strong> de <strong>divulgadors i creadors excepcionals</strong> que <strong>comparteixen solucions obertes amb la comunitat</strong>:</p>
    <ul>
      <li><strong>Emowe (Marcos)</strong> (<a href="https://emowe.com" target="_blank" rel="noopener noreferrer">emowe.com</a> / <a href="https://emowe.com/blog" target="_blank" rel="noopener noreferrer">blog</a> / <a href="https://www.youtube.com/@emowe" target="_blank" rel="noopener noreferrer">YouTube @emowe</a>) — pel seu desenvolupament i codi de la plantilla del mapa fotogràfic interactiu («El mapa de tu viaje con IA»), font directa d'inspiració per al nostre visualitzador territorial de fotos i targetes geolocalitzades amb privacitat des del dispositiu, així com per la seua metodologia de <em>Cerebro Digital</em> i arquitectura d'agents d'IA (sandboxes, perímetres per escrit, arnesos, operació atòmica basada en fitxers i gestió termodinàmica de tokens), que tant han aportat a la governança del nostre Mas.</li>
      <li><strong>Xavier Mitjana</strong> (<a href="https://iaenaccion.com" target="_blank" rel="noopener noreferrer">iaenaccion.com</a> / <a href="https://www.youtube.com/@XavierMitjana" target="_blank" rel="noopener noreferrer">YouTube @XavierMitjana</a>) — pel seu projecte <em>IA en Acción</em> i la seua extraordinària tasca de formació i divulgació pràctica d'intel·ligència artificial, models de llenguatge i fluxos de treball, de la qual ens nodrim habitualment per a crear i millorar les eines d'aquest ecosistema.</li>
      <li><strong>Jon Hernández</strong> (<a href="https://www.jonhernandez.education" target="_blank" rel="noopener noreferrer">jonhernandez.education</a> / <a href="https://www.youtube.com/@la_inteligencia_artificial" target="_blank" rel="noopener noreferrer">YouTube @la_inteligencia_artificial</a>) — divulgador i formador clau de referència sobre les novetats, l'impacte i les eines d'intel·ligència artificial (generació multimèdia, models visuals, agents i evolució tecnològica), per la seua capacitat pedagògica per a explicar aquesta revolució amb esperit crític, claredat i rigor perquè tothom puga entendre-la.</li>
      <li><strong>Ben Cord (Benjamín Cordero)</strong> (<a href="https://www.youtube.com/@bencord" target="_blank" rel="noopener noreferrer">YouTube @bencord</a> / comunitat <a href="https://www.skool.com/imperio/about" target="_blank" rel="noopener noreferrer">Imperio a Skool</a>) — divulgador i especialista en automatitzacions, agents autònoms i <em>vibe coding</em>, pel seu enfocament pràctic per a connectar models d'IA amb eines d'execució i per la seua pedagogia per a estructurar sistemes de treball àgils sense burocràcia inútil.</li>
      <li><strong>Migue Baena</strong> (<a href="https://www.youtube.com/@MigueBaenaIA" target="_blank" rel="noopener noreferrer">YouTube @MigueBaenaIA</a>) — divulgador especialitzat en intel·ligència artificial aplicada, enginyeria de <em>prompts</em> i l'ecosistema de <strong>Claude</strong> (Anthropic), projectes, <em>skills</em> i fluxos de treball pràctics de programació i productivitat, per la seua capacitat per a aterrar l'ús avançat d'assistents cognitius al dia a dia real.</li>
      <li><strong>Fernando Tellado</strong> (<a href="https://ayudawp.com" target="_blank" rel="noopener noreferrer">ayudawp.com</a> / <a href="https://tellado.es" target="_blank" rel="noopener noreferrer">tellado.es</a> / <a href="https://github.com/fernandotellado/ai-skills" target="_blank" rel="noopener noreferrer">GitHub ai-skills</a>) — màxim referent de la comunitat WordPress en espanyol, mestre en optimització, seguretat i alletjament web (creador de <em>DietPress</em> i <em>Vigilante</em>), i pioner en la creació d'estàndards oberts de <em>skills</em> d'intel·ligència artificial (<code>agentskills.io</code>) per al desenvolupament segur i eficient.</li>
      <li><strong>Projectes i biblioteques de programari lliure</strong> — especialment el projecte <strong>Leaflet</strong> (<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">leafletjs.com</a>) i la comunitat global d'<strong>OpenStreetMap</strong> (<a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer">openstreetmap.org</a>), pilars indispensables per a la sobirania cartogràfica sense dependre de monopolis privatius. També l'eina oberta <strong>REA</strong> (<a href="https://github.com/morluto/rea" target="_blank" rel="noopener noreferrer">github.com/morluto/rea</a>) de <em>morluto</em>, de deconstrucció d'interfícies web i enginyeria inversa a components de codi per a analitzar, calcar funcionalitats clau i aprendre de patrons d'experiència d'usuari i arquitectura lliure.</li>
    </ul>
    <p><strong>Reconéixer</strong> <strong>qui t'ha ensenyat</strong> <strong>el camí</strong> és una <strong>regla bàsica de poble</strong>. Des d'ací, <strong>el nostre agraïment</strong> <strong>sincer</strong>.</p>

    <hr />

    <blockquote class="page-content-quote">
      "En un món d'extraccions constants, el control de la pròpia terra és l'acte de més alta dignitat." — El Trellat
    </blockquote>
  $politica_2_7$,
  'Acceptació de la política de privacitat versionada a l’aplicació; estat_consentiment() demana tornar a acceptar a qui havia acceptat una versió anterior.',
  'Onada 261201_1533: avisos push natius opt-in (apartats 8, 10, 11, 12 i 20), actualitzacions del codi de l’aplicació per al mòbil quan les porte (apartats 2, 9, 11, 17 i 20), Firebase Hosting com a allotjament de socdepoble.org (apartat 11) i conciliació de NLnet (apartat 1). Substituïx la 2.6, que no s’aplica mai. Sense canviar drets; totes les versions anteriors es conserven intactes.'
)
on conflict (versio) do nothing;

-- El conflicte d'una versió immutable no pot passar en silenci: el text
-- existent ha de ser este mateix (el CHECK de 2609261500 valida el hash).
do $verifica_politica_2_7$
begin
  if not exists (
    select 1 from public.politiques_privacitat
    where versio = '2.7'
      and url = '/legal'
      and text_sha256 = '39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3'
      and text_complet is not null
      and vigent_des_de = timestamptz '2026-12-02 00:00:00+01'
  ) then
    raise exception 'SDP-RGPD-021: la política 2.7 preexistent no coincidix amb el text, la data o URL esperats; no es modifica cap versió segellada.' using errcode = '42501';
  end if;
end;
$verifica_politica_2_7$;
commit;
