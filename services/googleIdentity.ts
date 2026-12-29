/** Google Identity Services: botón oficial de Google en ventana emergente, sin salir de ObraFlow. */

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    nonce?: string;
    ux_mode?: 'popup' | 'redirect';
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

/** Es un dato público (viaja en cada pedido a Google). Sin él, el botón no se muestra. */
export const googleClientId = ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '').trim();

const getApi = (): GoogleIdApi | undefined => (window as any).google?.accounts?.id;

let loading: Promise<GoogleIdApi> | null = null;

export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  const ready = getApi();
  if (ready) return Promise.resolve(ready);
  if (!loading) {
    loading = new Promise<GoogleIdApi>((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        loading = null;
        script.remove();
        reject(new Error('No se pudo cargar el acceso con Google.'));
      };
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => {
        const api = getApi();
        if (api) resolve(api);
        else fail();
      };
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  return loading;
}

/** Google recibe el hash y Supabase el valor original: así un token robado no se puede reutilizar. */
export async function createNonce(): Promise<{ raw: string; hashed: string }> {
  const toHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  const raw = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return { raw, hashed: toHex(new Uint8Array(digest)) };
}
