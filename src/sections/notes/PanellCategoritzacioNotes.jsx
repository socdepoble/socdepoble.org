/**
 * PanellCategoritzacioNotes.jsx — IDEA-452 + IDEA-454 (v1.2.29).
 *
 * Secció integrada dins la Pàgina Completa de Configuració de l'Espai de Treball (⚙️)
 * a la columna dreta de `/notes`:
 *   · Interruptors per activar/desactivar la categorització i etiquetes predefinides
 *     de Sóc de Poble / Sistema (`🌿 Natura i Patrimoni`, `💻 TIC` i etiquetes vives).
 *   · Creació i gestió directa de les categories i etiquetes pròpies de l'usuari actiu.
 *   · Diccionari 5L local (`ca`, `es`, `en`, `eu`, `gl`, +0 B al nucli WP).
 */
import { useId, useState } from 'react';
import { X } from 'lucide-react';
import { useUIStateOpcional } from '../../app/contexts/UIContext.jsx';
import { Boto, Camp, CampText } from '../../components/PedraSeca/index.js';
import { Interruptor } from '../../components/PedraSeca/organismes/formulari.jsx';
import {
  afigCategoriaUsuari,
  afigEtiquetaUsuari,
  alternaCategoriesSistema,
  alternaEtiquetesSistema,
  eliminaCategoriaUsuari,
  eliminaEtiquetaUsuari,
  useFontUnicaTaxonomia,
} from '../../data/taxonomia/fontUnicaTaxonomia.js';

const TEXTOS_5L = Object.freeze({
  ca: Object.freeze({
    titol: 'Categorització i etiquetes',
    ajuda: 'Tria si vols vore la classificació predefinida de Sóc de Poble a l’arbre i gestiona les teues pròpies categories i etiquetes (compartides amb Connectar).',
    swCategories: 'Categories de Sóc de Poble (🌿 Natura i Patrimoni, 💻 TIC)',
    swEtiquetes: 'Etiquetes vives del sistema',
    visible: 'Visible',
    amagada: 'Amagada',
    categoriesPropies: 'Les teues categories',
    novaCategoria: 'Nova categoria pròpia',
    afegirCategoria: 'Afegir categoria',
    llevaCategoria: 'Eliminar la categoria',
    etiquetesPropies: 'Les teues etiquetes',
    novaEtiqueta: 'Nova etiqueta pròpia',
    afegirEtiqueta: 'Afegir etiqueta',
    llevaEtiqueta: 'Eliminar l’etiqueta',
  }),
  es: Object.freeze({
    titol: 'Categorización y etiquetas',
    ajuda: 'Elige si quieres ver la clasificación predefinida de Sóc de Poble en el árbol y gestiona tus propias categorías y etiquetas (compartidas con Conectar).',
    swCategories: 'Categorías de Sóc de Poble (🌿 Naturaleza y Patrimonio, 💻 TIC)',
    swEtiquetes: 'Etiquetas vivas del sistema',
    visible: 'Visible',
    amagada: 'Oculta',
    categoriesPropies: 'Tus categorías',
    novaCategoria: 'Nueva categoría propia',
    afegirCategoria: 'Añadir categoría',
    llevaCategoria: 'Eliminar la categoría',
    etiquetesPropies: 'Tus etiquetas',
    novaEtiqueta: 'Nueva etiqueta propia',
    afegirEtiqueta: 'Añadir etiqueta',
    llevaEtiqueta: 'Eliminar la etiqueta',
  }),
  en: Object.freeze({
    titol: 'Categorisation and tags',
    ajuda: 'Choose whether to display the predefined Sóc de Poble classification in the tree and manage your own categories and tags (shared with Connect).',
    swCategories: 'Sóc de Poble categories (🌿 Nature and Heritage, 💻 ICT)',
    swEtiquetes: 'Live system tags',
    visible: 'Visible',
    amagada: 'Hidden',
    categoriesPropies: 'Your categories',
    novaCategoria: 'New custom category',
    afegirCategoria: 'Add category',
    llevaCategoria: 'Remove category',
    etiquetesPropies: 'Your tags',
    novaEtiqueta: 'New custom tag',
    afegirEtiqueta: 'Add tag',
    llevaEtiqueta: 'Remove tag',
  }),
  eu: Object.freeze({
    titol: 'Kategorizazioa eta etiketak',
    ajuda: 'Aukeratu Sóc de Pobleren aurrez definitutako sailkapena zuhaitzean ikusi nahi duzun eta kudeatu zure kategoria eta etiketa propioak (Konektatu-rekin partekatuak).',
    swCategories: 'Sóc de Poble kategoriak (🌿 Natura eta Ondarea, 💻 IKT)',
    swEtiquetes: 'Sistemaren etiketa biziak',
    visible: 'Ikusgai',
    amagada: 'Ezkutuan',
    categoriesPropies: 'Zure kategoriak',
    novaCategoria: 'Kategoria propio berria',
    afegirCategoria: 'Gehitu kategoria',
    llevaCategoria: 'Ezabatu kategoria',
    etiquetesPropies: 'Zure etiketak',
    novaEtiqueta: 'Etiketa propio berria',
    afegirEtiqueta: 'Gehitu etiketa',
    llevaEtiqueta: 'Ezabatu etiketa',
  }),
  gl: Object.freeze({
    titol: 'Categorización e etiquetas',
    ajuda: 'Escolle se queres ver a clasificación predefinida de Sóc de Poble na árbore e xestiona as túas propias categorías e etiquetas (compartidas con Conectar).',
    swCategories: 'Categorías de Sóc de Poble (🌿 Natureza e Patrimonio, 💻 TIC)',
    swEtiquetes: 'Etiquetas vivas do sistema',
    visible: 'Visible',
    amagada: 'Oculta',
    categoriesPropies: 'As túas categorías',
    novaCategoria: 'Nova categoría propia',
    afegirCategoria: 'Engadir categoría',
    llevaCategoria: 'Eliminar a categoría',
    etiquetesPropies: 'As túas etiquetas',
    novaEtiqueta: 'Nova etiqueta propia',
    afegirEtiqueta: 'Engadir etiqueta',
    llevaEtiqueta: 'Eliminar a etiqueta',
  }),
});

function textosPanell5L(language) {
  const base = String(language || 'ca').toLowerCase().split('-')[0];
  return Object.hasOwn(TEXTOS_5L, base) ? TEXTOS_5L[base] : TEXTOS_5L.ca;
}

export default function PanellCategoritzacioNotes({ scopeKey }) {
  const language = useUIStateOpcional()?.language || 'ca';
  const tx = textosPanell5L(language);
  const id = useId();
  const {
    mostraCategoriesSistema,
    mostraEtiquetesSistema,
    categoriesUsuari,
    etiquetesUsuari,
  } = useFontUnicaTaxonomia(scopeKey, { idioma: language });

  const [catInput, setCatInput] = useState('');
  const [tagInput, setTagInput] = useState('');

  const textosEstat = { actiu: tx.visible, inactiu: tx.amagada };

  const submitCategoria = () => {
    if (afigCategoriaUsuari(scopeKey, catInput)) setCatInput('');
  };

  const submitEtiqueta = () => {
    if (afigEtiquetaUsuari(scopeKey, tagInput)) setTagInput('');
  };

  return (
    <section className="sdp-workspace-settings__seccio" aria-labelledby={`${id}-titol`} data-testid="notes-taxonomia-settings">
      <div className="sdp-workspace-settings__titol">
        <h3 id={`${id}-titol`}>{tx.titol}</h3>
      </div>
      <p className="sdp-workspace-settings__ajuda">{tx.ajuda}</p>

      <ul className="sdp-workspace-settings__carpetes">
        <li className="sdp-workspace-settings__carpeta">
          <Interruptor
            etiqueta={tx.swCategories}
            textosEstat={textosEstat}
            actiu={mostraCategoriesSistema}
            onCanvi={(actiu) => alternaCategoriesSistema(scopeKey, actiu)}
          />
        </li>
        <li className="sdp-workspace-settings__carpeta">
          <Interruptor
            etiqueta={tx.swEtiquetes}
            textosEstat={textosEstat}
            actiu={mostraEtiquetesSistema}
            onCanvi={(actiu) => alternaEtiquetesSistema(scopeKey, actiu)}
          />
        </li>
      </ul>

      <div className="sdp-workspace-settings__opcions">
        <h4 className="sdp-workspace-settings__subtitol">{tx.categoriesPropies}</h4>
        <div className="sdp-accions">
          <Camp etiqueta={tx.novaCategoria}>
            <CampText
              value={catInput}
              onChange={(e) => setCatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitCategoria();
                }
              }}
            />
          </Camp>
          <Boto varietat="secundari" onClick={submitCategoria} disabled={!catInput.trim()}>
            {tx.afegirCategoria}
          </Boto>
        </div>
        {categoriesUsuari.length > 0 ? (
          <ul className="sdp-workspace-tags" aria-label={tx.categoriesPropies}>
            {categoriesUsuari.map((cat) => (
              <li key={cat}>
                <button
                  type="button"
                  className="sdp-workspace-tag"
                  aria-label={`${tx.llevaCategoria} ${cat}`}
                  onClick={() => eliminaCategoriaUsuari(scopeKey, cat)}
                >
                  {cat}{' '}
                  <X size={14} aria-hidden="true" focusable="false" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="sdp-workspace-settings__opcions">
        <h4 className="sdp-workspace-settings__subtitol">{tx.etiquetesPropies}</h4>
        <div className="sdp-accions">
          <Camp etiqueta={tx.novaEtiqueta}>
            <CampText
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitEtiqueta();
                }
              }}
            />
          </Camp>
          <Boto varietat="secundari" onClick={submitEtiqueta} disabled={!tagInput.trim()}>
            {tx.afegirEtiqueta}
          </Boto>
        </div>
        {etiquetesUsuari.length > 0 ? (
          <ul className="sdp-workspace-tags" aria-label={tx.etiquetesPropies}>
            {etiquetesUsuari.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  className="sdp-workspace-tag"
                  aria-label={`${tx.llevaEtiqueta} ${tag}`}
                  onClick={() => eliminaEtiquetaUsuari(scopeKey, tag)}
                >
                  {tag}{' '}
                  <X size={14} aria-hidden="true" focusable="false" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
