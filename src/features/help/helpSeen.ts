import { useEffect, useState } from 'react';
import { LATEST_CHANGELOG_DATE } from './helpContent';

const KEY = 'obraflow.help.lastSeenChangelog';
const EVENT = 'obraflow:help-seen';

const readSeen = (): string => {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return LATEST_CHANGELOG_DATE; }
};

export const markChangelogSeen = () => {
  try { localStorage.setItem(KEY, LATEST_CHANGELOG_DATE); } catch { /* sin almacenamiento local */ }
  window.dispatchEvent(new Event(EVENT));
};

/** true si hay novedades publicadas después de la última vez que se abrió «Novedades». */
export const useHasUnseenChangelog = (): boolean => {
  const [seen, setSeen] = useState(readSeen);
  useEffect(() => {
    const update = () => setSeen(readSeen());
    window.addEventListener(EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return LATEST_CHANGELOG_DATE > seen;
};
