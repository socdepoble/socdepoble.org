---
type: document
status: actiu
description: "Gramàtica i límits de l'escàner HTML i CSS propi de la porta de visibilitat SEO (P-AUT-03): model de text inert sense DOM extern, CSS de quatre propietats i refús tipat del que no acredita autoria."
---
# P-AUT03.atomic.v1 · Visibilitat acreditable sense DOM extern

Autoritat: MarIA q_a3dfc7c8 (2026-12-02T00:34:42Z). C5 no admet cap excepció jsdom. Este document descriu l’únic model exportat per `visibility-html-scanner.mjs`; no és una segona implementació. L’API pública JSON-LD/CLI es conserva.

## Què acredita

Un model de text d’HTML inert amb CSS de quatre propietats, mai layout, contrast, animacions, disponibilitat de xarxa, pixels o scripts executats. La política no transforma descripcions o noms declarats en proves si no són text del cos acreditat. Els valors d’input, alt/title i continguts de script/style/template/noscript no proven autoria visible.

HTML equilibrat explícit, incloent els marcs html/head/body implícits en fragments. No hi ha reparació silenciosa: atributs duplicats, elements amb tancament implícit (p/blocs, a/form/button anidats), wrappers repetits, foreign content i controls UA fora de llista es refusen tipadament. S’admet noscript de body equilibrat sense metadades/estils actius; el primer tancament RAW governa la frontera i travessar-lo dins una quote/comentari és un error HARD abans de descobrir JSON-LD. Nested noscript es refusa. Script amb modes legacy `<!--`/`<script` es refusa; end-tags RAW amb `/` es reconeixen i la sintaxi no admesa és un refús, mai un script ignorat que oculte JSON-LD real.

Tag names/attribute names/keywords CSS són ASCII-insensibles; classes i id són sensibles al case. Separadors sintàctics HTML/CSS són només TAB/LF/FF/CR/SPACE. NBSP no separa atributs/classes/CSS. Atributs i text descodifiquen referències numèriques i un subconjunt explícit de noms HTML4 amb significats HTML5 (inclòs lang/rang U+27E8/U+27E9); desconegudes o sense punt i coma es refusen. Raw script/style no descodifica entitats. El text final conserva la normalització d’espais Unicode i la separació de nodes de V2.

CSS: només àtoms `*`, tag ASCII, `.classe` i `#id`, o llistes de comes. No compostos/combinadors/atributs/pseudos/at-rules/escapes/var/calc. Només display/visibility/opacity/content-visibility amb els valors del codi i inherit/initial/unset. Cascada: important, especificitat d’inline (1000)/id(100)/classe(10)/tag(1) i ordre. La herència transmet valors, no especificitat ni important. visibility:hidden/collapse pot ser revertida per declaració visible del fill; display:none, opacity0, content-visibility:hidden i hidden/aria-hidden són bloqueig de subarbre. Altres declaracions són fora de model. Style només admet media absent/buit/all i type absent/buit/text/css; title no buit i disabled són no acreditats. Els fulls externs no s’interpreten ni es carreguen.

## Refús i aplicabilitat

Errors HTML i límits durs llancen `HtmlVisibilityError` amb code/offset; el gate els converteix en SCHEMA_HTML_NO_ACREDITAT, mai stack trace ni PASS buit. CSS fora de gramàtica acumula diagnòstics per codi; `extreuTextVisibleHtml` els refusa tipadament. Amb autoria i cos, `auditaDocumentHtml` produïx SCHEMA_VISIBILITAT_NO_ACREDITADA. Sense autoria el resultat declara no_aplicable_sense_autoria i conserva els diagnòstics; no afirma haver acreditat CSS. Person/URI/arrays/@graph i author/creator/accountablePerson (objectes, strings i arrays) comparteixen el mateix traversal entre descoberta i auditor. Contextos amb alias no interpretats i formes JSON-LD no acreditables es refusen, no es tracten com absència d’autoria.

## Cost i límits

Lexer monotònic i mapes per àtom amb quatre slots; cada node consulta només els àtoms que porta. Sense regles×nodes o matching d’ancestres. Profunditat és pila de tags oberts explícits; nodes compta tres wrappers implícits més elements/text. HTML/CSS/atributs/selectors es limiten per bytes UTF-8. CSS és agregat de style blocks i style attributes actius. El pressupost de treball és 64×bytesHTML+1.000.000 operacions comptades; cap truncament. JSON-LD limita scripts512, nodes10.000/prova, profunditat64 i autors128/document, per acotar també cerca de text i output. HTML de fitxer es limita abans de llegir-lo a un buffer2MiB+1 i descodifica UTF-8 fatal. Les regles fora de model no donen cap promesa de cost d’un browser complet.

## Constants exportades (generades des del mateix mòdul)

```json
{
  "grammar": {
    "html": "Balanced ordinary HTML subset; unique ASCII attribute names, quoted/unquoted values, strict comments and doctype html; raw script/style, inert template and balanced body noscript without active metadata/styles; no parser repair/foreign content/UA-dependent controls.",
    "entities": "HTML4 name subset plus apos/AMP/LT/GT/QUOT with HTML5 semicolon mappings; semicolons mandatory; numeric references include HTML replacement/C1 mapping. Script/style are never entity-decoded.",
    "selectors": "*, ASCII tag, .ASCII-class, #ASCII-id; comma lists. Case-sensitive classes/IDs, ASCII-insensitive tags. No compounds/combinators/attributes/pseudo/escapes/at-rules.",
    "properties": "display, visibility, opacity, content-visibility only; inherit/initial/unset, !important, specificity and source order. Other declarations are unsupported.",
    "whitespace": "HTML/CSS syntax uses TAB LF FF CR SPACE only; text output retains V2 Unicode whitespace normalization.",
    "scope": "DOM text model, not geometry/layout/contrast. External CSS cannot certify author visibility."
  },
  "limits": {
    "htmlBytes": 2097152,
    "cssBytes": 262144,
    "depth": 128,
    "nodes": 50000,
    "attrsPerNode": 64,
    "attributeBytes": 8192,
    "rules": 4096,
    "selectors": 10000,
    "selectorBytes": 128,
    "declarations": 16384,
    "classesPerNode": 64,
    "classTokens": 100000,
    "scripts": 512
  },
  "tags": [
    "html",
    "head",
    "body",
    "title",
    "base",
    "meta",
    "link",
    "script",
    "style",
    "template",
    "noscript",
    "main",
    "article",
    "section",
    "header",
    "footer",
    "nav",
    "aside",
    "address",
    "div",
    "p",
    "span",
    "a",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "small",
    "mark",
    "q",
    "cite",
    "abbr",
    "code",
    "pre",
    "blockquote",
    "br",
    "wbr",
    "hr",
    "img",
    "input",
    "button",
    "label",
    "form",
    "fieldset",
    "legend",
    "ul",
    "ol",
    "li",
    "dl",
    "dt",
    "dd",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "time",
    "figure",
    "figcaption",
    "sup",
    "sub",
    "kbd",
    "samp",
    "var",
    "del",
    "ins"
  ],
  "properties": [
    "display",
    "visibility",
    "opacity",
    "content-visibility"
  ]
}
```

## Vincles

- [[00_index]]
