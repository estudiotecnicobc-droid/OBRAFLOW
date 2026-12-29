import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createNonce, googleClientId, loadGoogleIdentity } from '../services/googleIdentity';

interface Props {
  onStart: () => void;
  onError: (message: string) => void;
}

/** Botón oficial de Google con el separador «o con tu email». No se muestra si Google no está configurado o no carga. */
export const GoogleSignInButton: React.FC<Props> = ({ onStart, onError }) => {
  const { signInWithGoogle } = useAuth();
  const slotRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(!!googleClientId);
  const [submitting, setSubmitting] = useState(false);
  const handlers = useRef({ onStart, onError, signInWithGoogle });
  handlers.current = { onStart, onError, signInWithGoogle };

  useEffect(() => {
    if (!googleClientId) return;
    let cancelled = false;

    (async () => {
      try {
        const [api, nonce] = await Promise.all([loadGoogleIdentity(), createNonce()]);
        const slot = slotRef.current;
        if (cancelled || !slot) return;
        api.initialize({
          client_id: googleClientId,
          nonce: nonce.hashed,
          ux_mode: 'popup',
          callback: async ({ credential }) => {
            if (cancelled) return;
            handlers.current.onStart();
            setSubmitting(true);
            const { error } = await handlers.current.signInWithGoogle(credential, nonce.raw);
            if (cancelled) return;
            setSubmitting(false);
            if (error) handlers.current.onError(error);
          },
        });
        slot.replaceChildren();
        api.renderButton(slot, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          locale: 'es-419',
          width: Math.min(400, slot.clientWidth),
        });
      } catch (e) {
        console.error('[GoogleSignInButton]', e);
        if (!cancelled) setAvailable(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  if (!available) return null;

  return (
    <div className="space-y-4">
      <div className="relative min-h-[44px]">
        <div ref={slotRef} className={`flex justify-center ${submitting ? 'invisible' : ''}`} />
        {submitting && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" /> Ingresando con Google…
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        o con tu email
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
};
