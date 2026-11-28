/**
 * declaracioAccessibilitatEAA.js — T3 · P-AUT-08 (Onada v1.2.28)
 *
 * Declaració d'accessibilitat de /legal («Llei Europea d'Accessibilitat · EAA»)
 * servida com a tros accessori diferit (`DeclaracioAccessibilitatEAA.jsx` amb `lazyRoute`)
 * fora de `legalContent.js` per preservar intactes el segell SDP-RGPD-021 i el sostre
 * d'arrencada del connector WordPress (`pesDelNucli.test.js`).
 *
 * Invariants verificats:
 *   - Llei 32: «el servidor de Sóc de Poble» en les 5 llengües.
 *   - Llei 35: 6–8 etiquetes `<strong>` en cada `<p>` de les 5 llengües (ca, es, en, eu, gl).
 *   - P0-128: zero taules HTML (`<table>`) i caixa d'oració natural en encapçalaments.
 *
 * v1.2.28 · Revisió adversarial (28-11-2026):
 *   - L'H4 no porta número: /legal amaga l'apartat 23 (projeccioLecturaLegal.js el passa a
 *     /page/reconeixements), i un «24.» hi faria saltar la numeració visible de 22 a 24.
 *   - Els rètols són els literals dels diccionaris (src/config/idiomes/*.js i textosModeSenior.js):
 *     «section.xat.ajustos.contrast.bancal» per al Mode Bancal i «page.avisador.titol» (L’Avisador,
 *     nom propi en les cinc llengües).
 *   - Base legal: la Directiva (UE) 2019/882 (Llei Europea d'Accessibilitat), la Llei 11/2023, de 8 de
 *     maig, que la transposa, i el Reial Decret 193/2023. La UNE-EN 301 549 (v3.2.1) remet a WCAG 2.1 AA;
 *     els criteris nous de WCAG 2.2 es diuen a banda, sense igualar-los amb la norma.
 */

export const DECLARACIO_ACCESSIBILITAT_EAA_5L = /*#__PURE__*/ Object.freeze({
  ca: `
    <h3>Declaració d’accessibilitat (Llei Europea d’Accessibilitat · EAA)</h3>

    <h4>Compromís d’accessibilitat, abast real i canals d’ajuda</h4>
    <p><strong>Sóc de Poble</strong> es compromet a fer <strong>accessible el portal web i l’aplicació mòbil</strong> per a totes les persones, amb prioritat expressa per a la <strong>gent major</strong>, persones amb <strong>baixa visió</strong> i qui navega amb <strong>connexions o dispositius humils</strong>, d’acord amb la <strong>Directiva (UE) 2019/882</strong> (Llei Europea d’Accessibilitat), la <strong>Llei 11/2023, de 8 de maig</strong>, que la transposa a l’ordenament espanyol, el Reial Decret 193/2023 i els criteris <strong>WCAG 2.1 AA (UNE-EN 301 549)</strong>, amb els criteris nous de WCAG 2.2.</p>
    <p><strong>Situació actual de compliment:</strong> esta aplicació és <strong>parcialment conforme</strong> amb <strong>WCAG 2.1 AA</strong> i <strong>UNE-EN 301 549</strong>, i amb els <strong>criteris nous de WCAG 2.2</strong>. <strong>No declarem un compliment total</strong> perquè diverses pantalles interactives continuen en <strong>revisió i millora contínua</strong>.</p>

    <h5>Mesures tècniques implementades</h5>
    <ul>
      <li><strong>Mode Bancal · Sol i Lletra Gran:</strong> interruptor d’un sol toc al Perfil, al Panell de Control i a L’Avisador que es guarda al navegador quan el mode privat ho permet, eleva el contrast de lectura a objectiu WCAG AAA (≥ 7:1), amplia la lletra i assegura àrees tàctils mínimes de 48 × 48 píxels (i almenys 56 × 56 píxels en les accions principals).</li>
      <li><strong>Tipografia inclosa sense tercers:</strong> la família Noto Sans se servix des del <strong>servidor de Sóc de Poble</strong> i viatja integrada dins de les aplicacions mòbils, sense carregar tipografies des de servidors externs de rastreig.</li>
      <li><strong>Comprovacions de zoom al 200 % i pantalles estretes:</strong> verifiquem en navegador real les pantalles principals amb zoom del 200 %, lletra ampliada al doble i vista mòbil amb Mode Bancal per previndre desplaçaments horitzontals i controls tallats o solapats.</li>
    </ul>

    <h5>Contingut i fluxos parcialment accessibles o en revisió</h5>
    <ul>
      <li><strong>Mapes cartogràfics interactius:</strong> la vista geogràfica basada en Leaflet i OpenStreetMap oferix informació textual alternativa sobre els pobles i punts d’interés, però l’exploració lliure del llenç pot presentar barreres només amb lector de pantalla o teclat.</li>
      <li><strong>Editor enriquit i espais multicolumna:</strong> alguns fluxos avançats d’edició i la lectura completa amb lectors de pantalla externs (NVDA, VoiceOver o TalkBack) continuen requerint proves manuals periòdiques en aparells reals.</li>
      <li><strong>Portals municipals i webs amfitriones:</strong> quan Sóc de Poble s’incrusta dins d’un web extern (com ara amb el connector de WordPress o integracions d’altres portals), la capçalera i els menús exteriors depenen de la pàgina amfitriona.</li>
    </ul>

    <h5>Comunicació d’incidències, queixes i reclamacions</h5>
    <p>Si trobes <strong>cap barrera d’accessibilitat</strong>, un <strong>botó difícil de llegir</strong>, un <strong>text retallat al 200 %</strong> o qualsevol dificultat amb <strong>lector de pantalla o teclat</strong>, escriu-nos a <a href="mailto:socdepoble@socdepoble.org?subject=Accessibilitat%20EAA%20S%C3%B3c%20de%20Poble"><strong>socdepoble@socdepoble.org</strong></a> indicant la <strong>pàgina exacta i el dispositiu</strong>; et respondrà una <strong>persona real en quinze dies hàbils</strong>.</p>
    <p><strong>Si la resposta no és satisfactòria</strong> o <strong>no reps contestació en termini</strong>, pots presentar una <strong>reclamació formal</strong> davant l’<strong>autoritat competent</strong> en matèria d’accessibilitat de consum i serveis digitals d’acord amb la <strong>Llei 11/2023</strong>, el <strong>Reial Decret 193/2023</strong> i la <strong>Directiva (UE) 2019/882</strong>.</p>
  `,

  es: `
    <h3>Declaración de accesibilidad (Ley Europea de Accesibilidad · EAA)</h3>

    <h4>Compromiso de accesibilidad, alcance real y canales de ayuda</h4>
    <p><strong>Sóc de Poble</strong> se compromete a hacer <strong>accesible el portal web y la aplicación móvil</strong> para todas las personas, con prioridad expresa para la <strong>gente mayor</strong>, personas con <strong>baja visión</strong> y quien navega con <strong>conexiones o dispositivos sencillos</strong>, conforme a la <strong>Directiva (UE) 2019/882</strong> (Ley Europea de Accesibilidad), la <strong>Ley 11/2023, de 8 de mayo</strong>, que la transpone al ordenamiento español, el Real Decreto 193/2023 y los criterios <strong>WCAG 2.1 AA (UNE-EN 301 549)</strong>, con los nuevos criterios de WCAG 2.2.</p>
    <p><strong>Situación actual de cumplimiento:</strong> esta aplicación es <strong>parcialmente conforme</strong> con <strong>WCAG 2.1 AA</strong> y <strong>UNE-EN 301 549</strong>, y con los <strong>nuevos criterios de WCAG 2.2</strong>. <strong>No declaramos un cumplimiento total</strong> porque diversas pantallas interactivas siguen en <strong>revisión y mejora continua</strong>.</p>

    <h5>Medidas técnicas implementadas</h5>
    <ul>
      <li><strong>Modo Bancal · Sol y Letra Grande:</strong> interruptor de un solo toque en el Perfil, en el Panel de Control y en L’Avisador que se guarda en el navegador cuando el modo privado lo permite, eleva el contraste de lectura a objetivo WCAG AAA (≥ 7:1), amplía la letra y asegura áreas táctiles mínimas de 48 × 48 píxeles (y al menos 56 × 56 píxeles en las acciones principales).</li>
      <li><strong>Tipografía incluida sin terceros:</strong> la familia Noto Sans se sirve desde el <strong>servidor de Sóc de Poble</strong> y viaja integrada en las aplicaciones móviles, sin cargar fuentes desde servidores externos de rastreo.</li>
      <li><strong>Comprobaciones de zoom al 200 % y pantallas estrechas:</strong> verificamos en navegador real las pantallas principales con zoom del 200 %, letra ampliada al doble y vista móvil con Modo Bancal para prevenir desplazamientos horizontales y controles cortados o solapados.</li>
    </ul>

    <h5>Contenido y flujos parcialmente accesibles o en revisión</h5>
    <ul>
      <li><strong>Mapas cartográficos interactivos:</strong> la vista geográfica basada en Leaflet y OpenStreetMap ofrece información textual alternativa sobre los pueblos y puntos de interés, pero la exploración libre del lienzo puede presentar barreras solo con lector de pantalla o teclado.</li>
      <li><strong>Editor enriquecido y espacios multicolumna:</strong> algunos flujos avanzados de edición y la lectura completa con lectores de pantalla externos (NVDA, VoiceOver o TalkBack) siguen requiriendo pruebas manuales periódicas en dispositivos reales.</li>
      <li><strong>Portales municipales y webs anfitrionas:</strong> cuando Sóc de Poble se incrusta dentro de una web externa (como con el conector de WordPress o integraciones de otros portales), la cabecera y los menús exteriores dependen de la página anfitriona.</li>
    </ul>

    <h5>Comunicación de incidencias, quejas y reclamaciones</h5>
    <p>Si encuentras <strong>alguna barrera de accesibilidad</strong>, un <strong>botón difícil de leer</strong>, un <strong>texto recortado al 200 %</strong> o cualquier dificultad con <strong>lector de pantalla o teclado</strong>, escríbenos a <a href="mailto:socdepoble@socdepoble.org?subject=Accesibilidad%20EAA%20S%C3%B3c%20de%20Poble"><strong>socdepoble@socdepoble.org</strong></a> indicando la <strong>página exacta y el dispositivo</strong>; te responderá una <strong>persona real en quince días hábiles</strong>.</p>
    <p><strong>Si la respuesta no resulta satisfactoria</strong> o <strong>no recibes contestación en plazo</strong>, puedes presentar una <strong>reclamación formal</strong> ante la <strong>autoridad competente</strong> en materia de accesibilidad de consumo y servicios digitales conforme a la <strong>Ley 11/2023</strong>, el <strong>Real Decreto 193/2023</strong> y la <strong>Directiva (UE) 2019/882</strong>.</p>
  `,

  en: `
    <h3>Accessibility statement (European Accessibility Act · EAA)</h3>

    <h4>Accessibility commitment, verified scope and support channels</h4>
    <p><strong>Sóc de Poble</strong> is committed to making <strong>its web portal and mobile application accessible</strong> to everyone, with explicit priority for <strong>older adults</strong>, people with <strong>low vision</strong>, and neighbours browsing on <strong>modest connections or devices</strong>, in accordance with <strong>Directive (EU) 2019/882</strong> (European Accessibility Act), <strong>Spanish Law 11/2023 of 8 May</strong>, which transposes it into Spanish law, Spanish Royal Decree 193/2023, and <strong>WCAG 2.1 AA (EN 301 549)</strong>, together with the new WCAG 2.2 criteria.</p>
    <p><strong>Current compliance status:</strong> this application is <strong>partially compliant</strong> with <strong>WCAG 2.1 Level AA</strong> and <strong>EN 301 549</strong>, and with the <strong>new WCAG 2.2 criteria</strong>. <strong>We do not claim full compliance</strong> because several interactive views remain under <strong>continuous review and improvement</strong>.</p>

    <h5>Implemented technical measures</h5>
    <ul>
      <li><strong>Bancal Mode · Sun &amp; Large Text:</strong> one-tap switch available in Profile, Control Panel, and L’Avisador that persists in browser storage when private browsing permits, raises reading contrast toward WCAG AAA (≥ 7:1), enlarges body type, and enforces minimum touch targets of 48 × 48 pixels (and at least 56 × 56 pixels on primary actions).</li>
      <li><strong>Self-hosted typography without third parties:</strong> the Noto Sans font family is served directly from the <strong>Sóc de Poble server</strong> and bundled inside the mobile apps, without loading fonts from external tracking servers.</li>
      <li><strong>200% zoom and narrow-screen checks:</strong> we verify core screens in a real browser at 200% zoom, doubled root font size, and a narrow mobile view with Bancal Mode to prevent horizontal scrolling and clipped or overlapping controls.</li>
    </ul>

    <h5>Partially accessible content and flows under review</h5>
    <ul>
      <li><strong>Interactive cartographic maps:</strong> the geographic view built on Leaflet and OpenStreetMap provides alternative text listings for towns and local landmarks, though free canvas exploration can still pose barriers when using only a screen reader or keyboard.</li>
      <li><strong>Rich text editor and multi-column workspaces:</strong> certain advanced editing flows and end-to-end navigation with external screen readers (NVDA, VoiceOver, or TalkBack) continue to require periodic manual verification on physical devices.</li>
      <li><strong>Municipal portals and host websites:</strong> when Sóc de Poble is embedded inside an external site (such as through the WordPress plugin or third-party host pages), surrounding headers and menus depend on the host website’s own accessibility.</li>
    </ul>

    <h5>Feedback, assistance and formal enforcement</h5>
    <p>If you encounter <strong>any accessibility barrier</strong>, a <strong>hard-to-read button</strong>, <strong>clipped text at 200% zoom</strong>, or difficulty using a <strong>screen reader or keyboard</strong>, please write to <a href="mailto:socdepoble@socdepoble.org?subject=Accessibility%20EAA%20S%C3%B3c%20de%20Poble"><strong>socdepoble@socdepoble.org</strong></a> noting the <strong>exact page and device</strong>; a <strong>real person replies within fifteen working days</strong>.</p>
    <p><strong>If our response is unsatisfactory</strong> or <strong>you receive no reply in time</strong>, you may submit a <strong>formal complaint</strong> to the <strong>competent authority</strong> for consumer and digital-service accessibility under <strong>Spanish Law 11/2023</strong>, <strong>Royal Decree 193/2023</strong> and <strong>Directive (EU) 2019/882</strong>.</p>
  `,

  eu: `
    <h3>Irisgarritasun-adierazpena (Irisgarritasunaren Europako Legea · EAA)</h3>

    <h4>Irisgarritasun-konpromisoa, benetako irismena eta laguntza-bideak</h4>
    <p><strong>Sóc de Poble</strong> proiektuak bere <strong>web-ataria eta aplikazio mugikorra irisgarri</strong> egiteko konpromisoa hartzen du pertsona guztientzat, lehentasun berezia emanez <strong>adineko jendeari</strong>, <strong>ikusmen urriko pertsonei</strong> eta <strong>konexio edo gailu xumeekin</strong> nabigatzen dutenei, <strong>2019/882 (EB) Zuzentarauarekin</strong> (Irisgarritasunaren Europako Legea), hura Espainiako ordenamendura ekartzen duen <strong>maiatzaren 8ko 11/2023 Legearekin</strong>, 193/2023 Errege Dekretuarekin eta <strong>WCAG 2.1 AA (UNE-EN 301 549)</strong> irizpideekin bat, WCAG 2.2ren irizpide berriekin batera.</p>
    <p><strong>Betetze-egoera gaur egun:</strong> aplikazio hau <strong>partzialki bat dator</strong> <strong>WCAG 2.1 AA</strong> eta <strong>UNE-EN 301 549</strong> eskakizunekin, baita <strong>WCAG 2.2ren irizpide berriekin</strong> ere. <strong>Ez dugu betetze osoa aldarrikatzen</strong> pantaila elkarreragile batzuk <strong>etengabeko berrikuspen eta hobekuntzan</strong> daudelako.</p>

    <h5>Ezarritako neurri teknikoak</h5>
    <ul>
      <li><strong>Bankal Modua · Eguzkia eta Letra Handia:</strong> ukitu bakarreko etengailua Profilean, Kontrol panelean eta L’Avisador orrian, modu pribatuak uzten duenean nabigatzailean gordetzen dena, irakurketa-kontrastea WCAG AAA (≥ 7:1) helburura igotzen duena, letra handitzen duena eta gutxienez 48 × 48 pixeleko ukipen-eremuak bermatzen dituena (eta gutxienez 56 × 56 pixelekoak ekintza nagusietan).</li>
      <li><strong>Hirugarrenik gabeko tipografia propioa:</strong> Noto Sans letra-familia <strong>Sóc de Pobleren zerbitzaritik</strong> zerbitzatzen da eta aplikazio mugikorretan txertatuta doa, jarraipen-zerbitzarietatik iturririk kargatu gabe.</li>
      <li><strong>% 200eko zooma eta pantaila estuen egiaztapenak:</strong> nabigatzaile errealean egiaztatzen ditugu pantaila nagusiak % 200eko zoomarekin, tamaina bikoitzeko letrarekin eta Bankal Modua aktibatuta duen ikuspegi mugikorrean, korritze horizontalak eta moztutako edo gainjarritako botoiak saihesteko.</li>
    </ul>

    <h5>Partzialki irisgarriak edo berrikuspenean dauden edukiak</h5>
    <ul>
      <li><strong>Mapa kartografiko elkarreragileak:</strong> Leaflet eta OpenStreetMap gainean eraikitako ikuspegiak herrien eta interesguneen testu-alternatiba eskaintzen du, baina oihalaren esplorazio libreak oztopoak izan ditzake pantaila-irakurlearekin edo teklatuarekin bakarrik.</li>
      <li><strong>Editore aberastua eta zutabe anitzeko lan-eremuak:</strong> edizio-fluxu aurreratu batzuek eta kanpoko pantaila-irakurleekiko (NVDA, VoiceOver edo TalkBack) irakurketa osoak eskuzko probak behar dituzte oraindik gailu errealetan.</li>
      <li><strong>Udal-atariak eta webgune ostalariak:</strong> Sóc de Poble kanpoko webgune batean txertatzen denean (adibidez WordPress konektorearekin edo beste atari batzuetan), inguruko goiburua eta menuak orri ostalariaren mende daude.</li>
    </ul>

    <h5>Gorabeherak, kexak eta erreklamazioak jakinaraztea</h5>
    <p><strong>Irisgarritasun-oztoporen bat</strong>, <strong>irakurtzeko zaila den botoiren bat</strong>, <strong>% 200ean moztutako testua</strong> edo <strong>pantaila-irakurle zein teklatuarekin</strong> arazorik aurkitzen baduzu, idatzi <a href="mailto:socdepoble@socdepoble.org?subject=Irisgarritasuna%20EAA%20S%C3%B3c%20de%20Poble"><strong>socdepoble@socdepoble.org</strong></a> helbidera <strong>orri zehatza eta gailua</strong> adieraziz; <strong>benetako pertsona batek hamabost lanegunetan</strong> erantzungo dizu.</p>
    <p><strong>Erantzuna egokia ez bada</strong> edo <strong>epe barruan erantzunik ez baduzu</strong>, <strong>erreklamazio formala</strong> aurkez dezakezu kontsumoko eta zerbitzu digitaletako irisgarritasunaren <strong>agintaritza eskudunaren</strong> aurrean, <strong>11/2023 Legearen</strong>, <strong>193/2023 Errege Dekretuaren</strong> eta <strong>2019/882 (EB) Zuzentarauaren</strong> arabera.</p>
  `,

  gl: `
    <h3>Declaración de accesibilidade (Lei Europea de Accesibilidade · EAA)</h3>

    <h4>Compromiso de accesibilidade, alcance real e canles de axuda</h4>
    <p><strong>Sóc de Poble</strong> comprométese a facer <strong>accesibles o portal web e a aplicación móbil</strong> para todas as persoas, con prioridade expresa para a <strong>xente maior</strong>, persoas con <strong>baixa visión</strong> e quen navega con <strong>conexións ou dispositivos humildes</strong>, consonte á <strong>Directiva (UE) 2019/882</strong> (Lei Europea de Accesibilidade), á <strong>Lei 11/2023, do 8 de maio</strong>, que a traspón ao ordenamento español, ao Real Decreto 193/2023 e aos criterios <strong>WCAG 2.1 AA (UNE-EN 301 549)</strong>, cos novos criterios de WCAG 2.2.</p>
    <p><strong>Situación actual de cumprimento:</strong> esta aplicación é <strong>parcialmente conforme</strong> con <strong>WCAG 2.1 AA</strong> e <strong>UNE-EN 301 549</strong>, e cos <strong>novos criterios de WCAG 2.2</strong>. <strong>Non declaramos un cumprimento total</strong> porque diversas pantallas interactivas seguen en <strong>revisión e mellora continua</strong>.</p>

    <h5>Medidas técnicas implementadas</h5>
    <ul>
      <li><strong>Modo Bancal · Sol e Letra Grande:</strong> interruptor dun só toque no Perfil, no Panel de control e en L’Avisador que se garda no navegador cando o modo privado o permite, eleva o contraste de lectura cara ao obxectivo WCAG AAA (≥ 7:1), amplía a letra e asegura áreas táctiles mínimas de 48 × 48 píxeles (e polo menos 56 × 56 píxeles nas accións principais).</li>
      <li><strong>Tipografía incluída sen terceiros:</strong> a familia Noto Sans sérvese desde o <strong>servidor de Sóc de Poble</strong> e viaxa integrada nas aplicacións móbiles, sen cargar fontes desde servidores externos de rastrexo.</li>
      <li><strong>Comprobacións de zoom ao 200 % e pantallas estreitas:</strong> verificamos en navegador real as pantallas principais con zoom do 200 %, letra ampliada ao dobre e vista móbil con Modo Bancal para previr desprazamentos horizontais e controis cortados ou solapados.</li>
    </ul>

    <h5>Contido e fluxos parcialmente accesibles ou en revisión</h5>
    <ul>
      <li><strong>Mapas cartográficos interactivos:</strong> a vista xeográfica baseada en Leaflet e OpenStreetMap ofrece información textual alternativa sobre as vilas e puntos de interese, mais a exploración libre do lenzo pode presentar barreiras só con lector de pantalla ou teclado.</li>
      <li><strong>Editor enriquecido e espazos multicolumna:</strong> algúns fluxos avanzados de edición e a lectura completa con lectores de pantalla externos (NVDA, VoiceOver ou TalkBack) seguen requirindo probas manuais periódicas en dispositivos reais.</li>
      <li><strong>Portais municipais e webs anfitrioas:</strong> cando Sóc de Poble se incrusta dentro dunha web externa (como co conector de WordPress ou integracións doutros portais), a cabeceira e os menús exteriores dependen da páxina anfitrioa.</li>
    </ul>

    <h5>Comunicación de incidencias, queixas e reclamacións</h5>
    <p>Se atopas <strong>algunha barreira de accesibilidade</strong>, un <strong>botón difícil de ler</strong>, un <strong>texto recortado ao 200 %</strong> ou calquera dificultade con <strong>lector de pantalla ou teclado</strong>, escríbenos a <a href="mailto:socdepoble@socdepoble.org?subject=Accesibilidade%20EAA%20S%C3%B3c%20de%20Poble"><strong>socdepoble@socdepoble.org</strong></a> indicando a <strong>páxina exacta e o dispositivo</strong>; responderache unha <strong>persoa real en quince días hábiles</strong>.</p>
    <p><strong>Se a resposta non resulta satisfactoria</strong> ou <strong>non recibes contestación en prazo</strong>, podes presentar unha <strong>reclamación formal</strong> perante a <strong>autoridade competente</strong> en materia de accesibilidade de consumo e servizos dixitais consonte á <strong>Lei 11/2023</strong>, ao <strong>Real Decreto 193/2023</strong> e á <strong>Directiva (UE) 2019/882</strong>.</p>
  `,
});

export function htmlDeclaracioAccessibilitatEAA(idioma = 'ca') {
  const clau = typeof idioma === 'string' ? idioma.trim().toLowerCase() : 'ca';
  return DECLARACIO_ACCESSIBILITAT_EAA_5L[clau] || DECLARACIO_ACCESSIBILITAT_EAA_5L.ca;
}
