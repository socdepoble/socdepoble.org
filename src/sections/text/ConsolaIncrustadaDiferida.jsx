import { Suspense, useEffect, useRef, useState } from 'react';

/**
 * Embolcall diferit per a peces editorials pesants molt per davall del primer plec
 * (p. ex. ConsolaIncrustada a /page/node-zero): evita baixar trossos JS, JSON de
 * telemetria (/\_\_iaia/mapa.json, consola.json) i desenes d'avatars fins que la
 * persona s'acosta al bloc, protegint l'LCP sobre xarxes 2G rurals.
 * Sense IntersectionObserver (jsdom o entorns antics), munta immediatament.
 */
export default function ConsolaIncrustadaDiferida({ children, rootMargin = '400px 0px' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver !== 'function');

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== 'function') return undefined;
    const observador = new IntersectionObserver(
      (entrades) => {
        if (entrades.some((entrada) => entrada.isIntersecting || entrada.intersectionRatio > 0)) {
          setVisible(true);
          observador.disconnect();
        }
      },
      { rootMargin, threshold: 0 }
    );
    observador.observe(node);
    return () => observador.disconnect();
  }, [visible, rootMargin]);

  /* T25 (Gauntlet, m3) · El Suspense va dins de la secció: quan el fill mandrós (ConsolaIncrustada) suspén, la
     secció observada continua muntada i no es plega ni s'amaga sencera per la frontera de fora. */
  return (
    <section ref={ref} className="cms-preview" data-testid="node-zero-consola-incrustada-section">
      {visible ? <Suspense fallback={null}>{children}</Suspense> : null}
    </section>
  );
}
