import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';

type SaveFn = () => Promise<void>;

interface SaveContextValue {
  saveHandler: SaveFn | null;
  registerSave: (fn: SaveFn) => void;
  unregisterSave: () => void;
  /** La pantalla abierta avisa si tiene cambios sin guardar. */
  setUnsaved: (unsaved: boolean) => void;
  /** Sale de la pantalla; si hay cambios sin guardar, primero pregunta. */
  requestLeave: (leave: () => void) => void;
}

const SaveContext = createContext<SaveContextValue>({
  saveHandler: null,
  registerSave: () => {},
  unregisterSave: () => {},
  setUnsaved: () => {},
  requestLeave: leave => leave(),
});

export const SaveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [saveHandler, setSaveHandlerState] = useState<SaveFn | null>(null);
  const [unsaved, setUnsavedState] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const unsavedRef = useRef(false);

  const registerSave = useCallback((fn: SaveFn) => {
    setSaveHandlerState(() => fn);
  }, []);

  const unregisterSave = useCallback(() => {
    setSaveHandlerState(null);
  }, []);

  const setUnsaved = useCallback((value: boolean) => {
    unsavedRef.current = value;
    setUnsavedState(value);
  }, []);

  const requestLeave = useCallback((leave: () => void) => {
    if (unsavedRef.current) setPendingLeave(() => leave);
    else leave();
  }, []);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  return (
    <SaveContext.Provider value={{ saveHandler, registerSave, unregisterSave, setUnsaved, requestLeave }}>
      {children}
      {pendingLeave && (
        <UnsavedChangesDialog
          onSave={async () => { await saveHandler?.(); }}
          onLeave={() => { setPendingLeave(null); setUnsaved(false); pendingLeave(); }}
          onStay={() => setPendingLeave(null)}
        />
      )}
    </SaveContext.Provider>
  );
};

export const useSave = () => useContext(SaveContext);
