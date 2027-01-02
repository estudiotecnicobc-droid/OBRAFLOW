import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { mfaService, MfaEnrollment } from './mfaService';
import { fmtFecha } from './adminFormat';
import { LoadState, Section, useAdminData } from './AdminUi';
import { inputClass, primaryClass } from './AdminDrawer';

const secondaryClass = 'px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50';
const message = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo completar.');

const CodeForm: React.FC<{ label: string; button: string; onSubmit: (code: string) => Promise<void> }> = ({ label, button, onSubmit }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await onSubmit(code); }
    catch (err) { setError(message(err)); setCode(''); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm text-slate-600">{label}
        <input
          value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="000000"
          className={`${inputClass} mt-1.5 text-center text-2xl tracking-[0.3em] tabular-nums text-slate-800`}
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy || code.length !== 6} className={`${primaryClass} w-full py-2.5`}>{busy ? 'Verificando…' : button}</button>
    </form>
  );
};

const Enroll: React.FC<{ name: string; onDone: () => void }> = ({ name, onDone }) => {
  const [data, setData] = useState<MfaEnrollment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const start = async () => {
    setBusy(true);
    setError(null);
    try { setData(await mfaService.enroll(name)); } catch (e) { setError(message(e)); }
    setBusy(false);
  };
  if (!data) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-600">Necesitás una aplicación de códigos en el teléfono: Google Authenticator, Microsoft Authenticator o 1Password.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button onClick={start} disabled={busy} className={`${primaryClass} w-full py-2.5`}>{busy ? 'Preparando…' : 'Activar'}</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">1. Escaneá este código con la aplicación.</p>
      <img src={data.qr} alt="Código QR para la aplicación de códigos" className="w-48 h-48 mx-auto bg-white border border-slate-200 rounded-lg p-2" />
      <div className="text-sm text-slate-600 space-y-2">
        <p>¿Estás en el mismo teléfono? <a href={data.uri} className="font-semibold text-blue-700 underline">Abrí la aplicación</a> o copiá la clave:</p>
        <div className="flex gap-2">
          <code className="flex-1 min-w-0 break-all bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">{data.secret}</code>
          <button type="button" onClick={() => navigator.clipboard.writeText(data.secret).then(() => setCopied(true), () => undefined)} className={secondaryClass}>{copied ? 'Copiada' : 'Copiar'}</button>
        </div>
        <p className="text-xs text-slate-500">No compartas el código QR ni la clave: con ellos se generan tus códigos.</p>
      </div>
      <CodeForm label="2. Escribí el código de 6 dígitos que muestra." button="Confirmar" onSubmit={async c => { await mfaService.verify(data.factorId, c); onDone(); }} />
    </div>
  );
};

const Card: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <div className="max-w-sm mx-auto mt-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
    <div className="flex items-center gap-2"><Icon size={20} className="text-blue-600 shrink-0" /><h2 className="font-semibold text-slate-800">{title}</h2></div>
    {children}
  </div>
);

/** Puerta del panel: pide el código si la cuenta tiene segundo factor; si no, ofrece activarlo. La base hace el mismo control. */
export const TwoFactorGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: state, error, loading, reload } = useAdminData(mfaService.state);
  const [skipped, setSkipped] = useState(false);
  if (state === 'abierto' || (state === 'sin_activar' && skipped)) return <>{children}</>;
  return (
    <main className="p-4 sm:p-6">
      <LoadState loading={loading} error={error} onRetry={reload}>
        {state === 'codigo' ? (
          <Card icon={KeyRound} title="Segundo factor">
            <CodeForm label="Escribí el código de 6 dígitos de tu aplicación." button="Entrar al panel" onSubmit={async c => { await mfaService.verifyAny(c); await reload(); }} />
          </Card>
        ) : (
          <Card icon={ShieldCheck} title="Protegé el panel con un segundo factor">
            <p className="text-sm text-slate-600">Desde acá se ven las obras y los precios de todas las cuentas. Con el segundo factor, la contraseña sola no alcanza para entrar.</p>
            <Enroll name="Teléfono principal" onDone={reload} />
            <button onClick={() => setSkipped(true)} className="w-full text-sm text-slate-500 hover:text-slate-700 hover:underline">Ahora no</button>
          </Card>
        )}
      </LoadState>
    </main>
  );
};

export const SecurityTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(mfaService.listFactors);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const remove = async (id: string) => {
    setBusy(true);
    setFailed(null);
    try { await mfaService.remove(id); setConfirming(null); await reload(); } catch (e) { setFailed(message(e)); }
    setBusy(false);
  };
  const factors = data ?? [];
  const nextName = (() => {
    const used = new Set(factors.map(f => f.name));
    if (!used.has('Teléfono principal')) return 'Teléfono principal';
    let n = 2;
    while (used.has(`Dispositivo ${n}`)) n += 1;
    return `Dispositivo ${n}`;
  })();
  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      <div className="max-w-xl">
        <Section title="Segundo factor de tu cuenta">
          <div className="space-y-4">
            {factors.length === 0 && <p className="text-sm text-slate-600">No está activo: con la contraseña alcanza para entrar al panel.</p>}
            <ul className="divide-y divide-slate-100">
              {factors.map(f => (
                <li key={f.id} className="py-3 flex flex-wrap items-center gap-3 text-sm">
                  <Smartphone size={18} className="text-slate-400 shrink-0" />
                  <div className="flex-1 min-w-0"><div className="text-slate-800 font-medium">{f.name}</div><div className="text-xs text-slate-500">Desde el {fmtFecha(f.createdAt)}</div></div>
                  {confirming === f.id ? (
                    <div className="flex gap-2">
                      <button onClick={() => remove(f.id)} disabled={busy} className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold">{busy ? 'Quitando…' : 'Sí, quitar'}</button>
                      <button onClick={() => setConfirming(null)} disabled={busy} className={secondaryClass}>Cancelar</button>
                    </div>
                  ) : <button onClick={() => setConfirming(f.id)} className={secondaryClass}>Quitar</button>}
                </li>
              ))}
            </ul>
            {failed && <p role="alert" className="text-sm text-red-700">{failed}</p>}
            {factors.length === 1 && <p className="text-sm text-slate-600">Sumá un segundo dispositivo: si perdés el teléfono, podés entrar igual.</p>}
            {adding
              ? <Enroll name={nextName} onDone={() => { setAdding(false); reload(); }} />
              : <button onClick={() => setAdding(true)} className={secondaryClass}>{factors.length === 0 ? 'Activar el segundo factor' : 'Agregar otro dispositivo'}</button>}
          </div>
        </Section>
      </div>
    </LoadState>
  );
};
