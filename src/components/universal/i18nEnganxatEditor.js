/**
 * i18nEnganxatEditor.js — IDEA-377 (Onada Nocturna v1.2.27 · G27-3)
 *
 * Textos en 5 llengües per a l'avís no destructiu «Desfés l'enganxat» dins de
 * DocumentEditor.jsx. Viu dins del tros diferit de l'editor (`lazyRoute`),
 * garantint +0 B a `pesDelNucli` i cap clau nova a `ca.js`.
 * Decisió D1 de l'integrador (v1.2.27): «entradeta» només en valencià; les
 * altres llengües diuen el seu terme natiu (es «entradilla», en «standfirst»,
 * eu «sarrera», gl «entradiña»), els de HEAD 9ffb7fdd6.
 */
const TEXTOS = Object.freeze({
  ca: Object.freeze({
    repartit: 'Document repartit entre títol, entradeta i cos.',
    desfes: "Desfés l'enganxat",
    desfet: 'Enganxat desfet.'
  }),
  es: Object.freeze({
    repartit: 'Documento repartido entre título, entradilla y cuerpo.',
    desfes: 'Deshacer el pegado',
    desfet: 'Pegado deshecho.'
  }),
  en: Object.freeze({
    repartit: 'Document split into title, standfirst and body.',
    desfes: 'Undo paste',
    desfet: 'Paste undone.'
  }),
  eu: Object.freeze({
    repartit: 'Dokumentua izenburuan, sarreran eta gorputzean banatu da.',
    desfes: 'Desegin itsatsitakoa',
    desfet: 'Itsatsitakoa deseginda.'
  }),
  gl: Object.freeze({
    repartit: 'Documento repartido entre título, entradiña e corpo.',
    desfes: 'Desfacer o pegado',
    desfet: 'Pegado desfeito.'
  })
});

export function textosEnganxatEditor(idioma = 'ca') {
  const clau = String(idioma || 'ca').slice(0, 2).toLowerCase();
  return TEXTOS[clau] || TEXTOS.ca;
}
