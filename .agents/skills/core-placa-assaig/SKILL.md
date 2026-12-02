---
name: core-placa-assaig
description: "Prepara assajos sintètics locals d’ús i viabilitat amb evidència CDP, arquetips del Node 0, informes independents i debat creuat. No simula activitat en producció."
type: skill
status: actiu
triggers_on:
  - Assaig a la Placa
  - estudi sintetic UX
  - reunio inter-IA
contracte.llig:
  - .agents/consell.json
  - .agents/skills/sdp-workflow/SKILL.md
  - src
  - _wiki_de_poble/04_escriptori
contracte.escriu:
  - _wiki_de_poble/04_escriptori
---

# 🏛️ SKILL: Assaig a la Plaça (`core-placa-assaig` · Mercat + UX Social + Reunió Inter-IA)

> **Llei Terminològica Inamovible del Mestre (`21/11/2026`):** En llengua viva de poble i de banda de música es diu SEMPRE **«Assaig a la Plaça»** (subtítols oficials: **«Assaig a la Plaça · Estudi sintètic d'ús i viabilitat»** i **«Assaig a la Plaça · Contrast humà»**). **Queda prohibit invertir el sintagma com a *«Plaça d'Assaig»*** en qualsevol informe, títol o interfície (només es conserva l'identificador tècnic de carpeta `core-placa-assaig` per compatibilitat amb rutes històriques).

Aquesta skill defineix el procediment autòcton de **Sóc de Poble** per realitzar **estudis de mercat previs**, **proves d'adopció de xarxa social**, **auditories cognitives d'Experiència d'Usuari (`UX Walkthrough`)** i **reunions humanes de debat entre totes les IAs** des del punt de vista de provadors reals que entren i fan servir el sistema.

> **Origen i Destil·lació en Sala Neta (`Fitxa 09 · IDEA-297`):** Inspirat conceptualment en `666ghj/MiroFish` (`OASIS`) i `TheQmaks/crowdcast` (`MIT`), però reescrit 100 % des de zero per eliminar el bloqueig a `Zep Cloud`, el cost d'APIs externes, la cambra d'eco d'un sol LLM i la ceguesa davant la interfície real.

***

## 1. Línia Roja Ètica i d'Aïllament (Innegociable · Llei 0)

1. **100 % Laboratori Local (`Zero Bots Falsos en Producció`):** Tots els arquetips, rondes `JSONL` i informes viuen exclusivament a `/Users/javillinares/Documents/Antigravity/Som de Poble/_investigacio_ia_de_poble/<aammdd>_placa_assaig_<nn>_<tema>/` (o resum executiu a `_wiki_de_poble/04_escriptori/`). **Està terminantment prohibit connectar agents sintètics al Supabase real de producció ni simular activitat falsa davant veïns reals.**
2. **100 % Privat i a `0,00 €`:** Cap document d'estratègia ni cap idea del Mestre s'envia a serveis tercers tipus `Zep Cloud`. Tota la inferència multi-persona corre contra les **8 escoles heterogènies d'Ollama al `Node 0` (`http://192.168.0.20:11434`)** en cua seqüencial amable (`1` petició alhora amb respir de `2–3 s`) per conviure amb qualsevol altre daemon del Mac mini M4.
3. **Termòmetre, no Oracle:** Els resultats són un detector primerenc de friccions d'UX, punts cecs de retenció i objeccions de mercat que s'han de contrastar sempre amb el Trellat del Mestre i els provadors humans.

***

## 2. Els 8 Arquetips Canònics del Poble (Heterogeneïtat Cognitiva Real)

Per evitar que tots els perfils pensen i parlen amb el mateix biaix, cada arquetip s'assigna a una **família de model diferent** del `Node 0`:

1. **`llorenc_tester_android` (`58` anys · Provador d'Android · `mistral-nemo:12b`):** Rep l'enllaç per WhatsApp, té un Android de gamma mitjana, vol entrar amb el seu Gmail a la primera sense errors rars i vol que el telèfon li avise quan li parlen pel xat o quan ix alguna cosa nova al poble.
2. **`pepa_senior` (`77` anys · Jubilada en Mode Sènior · `gemma3:12b`):** Lletra gran, vista cansada, por d'esborrar alguna cosa o que li demanen claus complicades; entra per vore fotos antigues, esqueles/avisos, missa/farmàcia i què passa al carrer.
3. **`carme_fornera` (`51` anys · Forn i Comerç Local · `glm4:9b`):** Té 2 minuts lliures a les 08:30; només publicarà al Mercat o al Mur si és tan ràpid com fer una foto per WhatsApp i si sap que als veïns els arribarà un avís al mòbil.
4. **`pau_jove_banda` (`21` anys · Músic de la Banda i Estudiant · `hermes3:8b`):** Acostumat a la immediatesa d'Instagram i grups de WhatsApp; si l'app tarda, sembla buida o pareix un tauler burocràtic fred, tanca en 10 segons.
5. **`rosa_ajuntament` (`44` anys · Tècnica Municipal / ADL · `phi4:14b`):** Necessita difondre bàndols, talls d'aigua, cursos i agendes culturals amb garanties que arriben a la gent i sense duplicar la faena que ja fa a la web municipal.
6. **`jordi_neorural` (`35` anys · Teletreballador Neorural · `qwen3:8b`):** Busca integrar-se al poble, producte de proximitat al Rebost/Mercat, rutes, intercanvi de llavors i conéixer veïns sense invasió de privacitat.
7. **`empar_associacio` (`63` anys · Presidenta d'Associació Cultural · `iaia-maria:latest`):** Vol convocar actes, pujar cartells i fer memòria viva del patrimoni sense barallar-se amb formularis infinits.
8. **`toni_esceptic_bar` (`49` anys · L'Advocat del Diable a l'Esmorzar · `deepseek-r1:14b`):** Desconfiat de mena (*«Una altra app més? Per a què si ja tenim el grup de WhatsApp!»*). El seu rol és caçar sense pietat qualsevol fricció d'entrada, falta de ganxo diari o excés de complexitat.

***

## 3. Pipeline Operatiu de 6 Fases (Individual Primer → Reunió Inter-IA Després)

1. **Fase 1 · Observació Empírica de Pantalla Real (`Chrome Headless CDP`):**
   - Abans d'opinar, l'script obri `http://localhost:3340` amb Chrome Headless CDP en viewport mòbil Android (`360×800`) i Mode Sènior (`375×812`) sobre les rutes objectiu de l'assaig (ex. `/`, `/registre`, `/registre?mode=entrar`, `/xat`, `/pobles`, `/mercat`, `/calendari`, `/descarregues`) i bolca al JSON d'eixida de l'assaig acabat de crear (un artefacte generat, no una font existent) els títols, botons visibles, camps de formulari, textos d'ajuda, avisos de notificacions i nombre d'elements en pantalla.
2. **Fase 2 · Ronda 1 (`Xoc Inicial a la Primera — 15 Segons i Missió Real`):**
   - Cada arquetip rep l'evidència real del que s'ha trobat al mòbil i respon en primera persona: (a) he pogut complir la meua missió a la primera?, (b) on m'he perdut o què m'ha frenat?, (c) com sabré demà que algú ha publicat o m'ha escrit si tanque l'app?, (d) nota d'intenció de tornar demà (`0–10`).
3. **Fase 3 · Ronda 2 (`Debat a la Plaça i Punts d'Inflexió Socials`):**
   - Els arquetips lligen el resum de les reaccions dels altres 7 veïns (horari d'esmorzar `09:30` i de la fresca `20:00`), debaten si hi ha massa crítica per abandonar WhatsApp o complementar-lo, i proposen quin canvi concret els faria quedar-se (`Tipping Point`).
4. **Fase 4 · Síntesi Executiva Individual de Cada IA (`Informe de Mercat i Friccions d'UX`):**
   - Cada IA (`Node 0 #01`, `Claude #02`, `Gemini #03`, `Codex #04`) genera primer el seu informe independent sense biaix de grup amb: Taxa d'èxit a la primera, Top friccions que espanten provadors nous, comparativa amb referents mundials (`WhatsApp`, xarxes socials, `Bring!`, `Loyverse`, `Obsidian`) i propostes obertes.
5. **Fase 5 · «La Reunió Humana Inter-IA d'Assaig a la Plaça» (`Ordre del Mestre 21/11/2026` — OBLIGATÒRIA):**
   - Exactament com en una reunió humana d'equip on cadascú ha portat el seu estudi des de l'experiència real de provador (més humà i viu que una auditoria tècnica freda), **un colp publicats els 4 informes individuals s'obri una ronda de lectura creuada i discussió entre totes les IAs (`Claude`, `Gemini`, `Codex`, `Node 0` i `MarIA`)**:
     1. **Totes les Opinions Visibles (Zero Aplanament):** Es preserven íntegres totes les visions i matisos de cada IA i dels seus agents provadors perquè el Mestre veja el ventall complet d'opinions reals.
     2. **Lectura Mútua, Comentari i Debat Obert:** Cada IA llig íntegrament els informes de les altres tres companyes, comenta què li ha semblat més revelador del que han vist els agents de les altres, discuteix o matisa allà on tinga una visió distinta, i fa nàixer **idees emergents noves** que cap IA hauria vist tota sola.
     3. **Conclusions Cristal·lines + Mapa de Decisions:** D'aquesta conversa creuada es destil·len els **punts unànimes indiscutibles** (el que cau pel seu propi pes que cal millorar ja) i els **punts oberts de disseny/producte** amb els arguments de cada postura clars per al Mestre.
6. **Fase 6 · Mode Entrevista (`1-a-1` o `Enquesta Ràpida`):**
   - Qualsevol persona simulada conserva la seua memòria a `personas/<id>.json` perquè el Mestre puga preguntar-li en directe (*«Carme, com voldries que fóra el botó de publicar el pa del dia?»*).

## Vincles
- [[00_INDEX_SKILLS]]
