import { useEffect, useState } from 'react';

export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState<boolean>(get);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** Pantallas por debajo del breakpoint md de Tailwind (768px). */
export const useIsMobile = () => useMediaQuery('(max-width: 767px)');

/** Sin lugar para el índice y la tabla lado a lado: celular (también acostado) y tablet vertical. */
export const useIsCompact = () => useMediaQuery('(max-width: 1023px)');

/** Celular en vertical o acostado: el menú lateral se abre por encima del contenido. */
export const useIsPhone = () => useMediaQuery('(max-width: 767px), (max-height: 500px) and (pointer: coarse)');
