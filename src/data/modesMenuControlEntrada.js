// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
/** Captura limitada abans d'importar l'escriptor diferit. No executa accessors. */
export function capturaEntradaModesMenu(input) {
  let nodes = 0;
  const fail = () => { throw new TypeError('Entrada de modes invàlida.'); };
  function visit(value, depth) {
    if (++nodes > 1024 || depth > 8) fail();
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'string') { if (value.length > 4096) fail(); return value; }
    if (typeof value === 'number') { if (!Number.isFinite(value)) fail(); return value; }
    if (!value || typeof value !== 'object' || ![Object.prototype, null, Array.prototype].includes(Object.getPrototypeOf(value))) fail();
    const array = Array.isArray(value), keys = Reflect.ownKeys(value);
    if (array ? value.length > 64 || keys.length !== value.length + 1 : keys.length > 8) fail();
    const result = array ? [] : Object.create(null);
    const names = array ? Array.from({ length: value.length }, (_, i) => String(i)) : keys;
    for (const key of names) {
      if (typeof key !== 'string' || key.length > 64) fail();
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !Object.hasOwn(d, 'value') || !d.enumerable) fail();
      Object.defineProperty(result, key, { value: visit(d.value, depth + 1), enumerable: true, writable: true, configurable: true });
    }
    return result;
  }
  const result = visit(input, 0);
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 65536) fail();
  return result;
}
