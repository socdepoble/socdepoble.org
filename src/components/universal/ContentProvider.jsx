import { createContext, useContext, useState, useMemo } from 'react';

const ContentContext = createContext({});

/* Gauntlet cl27 (15) · La config ix de la prop a cada render: la mateixa
   instància (de /vehicle a /treball, o una llengua nova) no es queda la
   capçalera d'abans. updateConfig només guarda el que hi afig, damunt. */
export function ContentProvider({ children, initialConfig = {} }) {
  const [extra, setExtra] = useState();

  const value = useMemo(() => ({
    config: { ...initialConfig, ...extra },
    updateConfig: (newConfig) => setExtra((prev) => ({ ...prev, ...newConfig })),
  }), [initialConfig, extra]);

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  );
}

export function useContent() {
  return useContext(ContentContext);
}

