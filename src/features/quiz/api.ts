import type { Answers, Profile } from './quiz';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const rpc = (fn: string, body: object) =>
  fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export function utmFrom(search: string): Record<string, string> {
  const params = new URLSearchParams(search);
  const out: Record<string, string> = {};
  for (const k of ['source', 'medium', 'campaign', 'content']) {
    const v = params.get(`utm_${k}`)?.trim().slice(0, 80);
    if (v) out[k] = v;
  }
  return out;
}

/** Medición: si falla, el test sigue igual. */
export const saveResponse = (id: string, role: string, profile: Profile, answers: Answers, utm: Record<string, string>): Promise<boolean> =>
  rpc('save_quiz_response', { p_id: id, p_role: role, p_profile: profile, p_answers: answers, p_utm: utm }).then(r => r.ok, () => false);

export const saveClick = (id: string): void => {
  rpc('mark_quiz_click', { p_id: id }).catch(() => undefined);
};

export const saveContact = (id: string, contact: string): Promise<boolean> =>
  rpc('save_quiz_contact', { p_id: id, p_contact: contact, p_consent: true })
    .then(async r => r.ok && (await r.json()) === true, () => false);

export const isValidContact = (value: string): boolean => {
  const v = value.trim();
  if (v.includes('@')) return v.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  return /^[+\d\s().-]+$/.test(v) && /^\d{8,15}$/.test(v.replace(/\D/g, ''));
};

/** En obraflow.net el contacto queda apagado hasta completar la política de privacidad. */
export const contactEnabled = (hostname: string): boolean =>
  import.meta.env.VITE_TEST_CONTACTO === '1' || !/(^|\.)obraflow\.net$/.test(hostname);
