import { useEffect, useState } from 'react';

/* CL27-3 (v1.2.27) · L'estudi universitari i les fotos verificades de cada espècie de l'Herbari de La Torre.
   Estudis: Codex (001–060) i Gemini (061–117), amb la revisió creuada de Claude (CL27-2). Fotos: miniatures
   de Wikimedia Commons triades pel Node 0 i verificades visualment per Claude. Un tros diferit per espècie
   (import.meta.glob): res d'açò viatja al nucli ni es baixa fins que s'obri la fitxa. Sense dades, null, i la
   fitxa es pinta com abans, sense cap afirmació de verificació (decisió D2). */
const FITXES = import.meta.glob('../../data/patrimoni/herbariUniversitari/*.json', { import: 'default' });
const cau = new Map();

export function carregaEstudiUniversitariHerbari(id) {
  const carrega = typeof id === 'string' && /^herbari-\d{3}-[a-z0-9-]+$/.test(id)
    ? FITXES[`../../data/patrimoni/herbariUniversitari/${id}.json`]
    : null;
  if (!carrega) return Promise.resolve(null);
  if (!cau.has(id)) {
    cau.set(id, carrega().then((dades) => dades ?? null).catch(() => {
      cau.delete(id);
      return null;
    }));
  }
  return cau.get(id);
}

/** Les dades {estudi, fotos} de l'espècie `id`, o null mentre arriben o si no n'hi ha. */
export function useEstudiUniversitariHerbari(id) {
  const [estat, posaEstat] = useState({ id: null, dades: null });
  useEffect(() => {
    let viu = true;
    void carregaEstudiUniversitariHerbari(id).then((dades) => {
      if (viu) posaEstat({ id, dades });
    });
    return () => {
      viu = false;
    };
  }, [id]);
  return estat.id === id ? estat.dades : null;
}
