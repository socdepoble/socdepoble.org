/** Política vigent (IDEA-435): bytes crus de l'arrencada estàtica autònoma.
 * El monolític del directori conté també vistes diferides i usa React del
 * nucli WP: es publica a banda, mai s'identifica amb esta mida de nucli.
 */
export const SOSTRE_DE_L_ARRENCADA_ESTATICA = 1_591_000;

/** Clausura transitiva dels imports estàtics del manifest de Vite. */
export function clausuraNucli(manifest, entrada) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Manifest de Vite invàlid.');
  const arrels = Object.keys(manifest).filter(key => manifest[key]?.isEntry && manifest[key]?.file === entrada);
  if (arrels.length !== 1) throw new Error('Entrada única del nucli absent al manifest de Vite.');
  const vistos = new Set(), fitxers = new Set(), pendents = [...arrels];
  while (pendents.length) {
    const key = pendents.pop();
    if (vistos.has(key)) continue;
    vistos.add(key);
    const row = manifest[key];
    if (!row || typeof row.file !== 'string' || (row.imports !== undefined && !Array.isArray(row.imports))) throw new Error('Import estàtic del nucli absent o invàlid.');
    fitxers.add(row.file);
    for (const name of row.imports ?? []) {
      if (typeof name !== 'string' || !Object.hasOwn(manifest, name)) throw new Error('Import estàtic del nucli desconegut.');
      pendents.push(name);
    }
  }
  return [...fitxers].sort();
}
