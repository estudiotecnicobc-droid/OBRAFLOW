import React, { useEffect, useState } from 'react';

interface Props {
  label: string;
  value?: number;
  prefix?: string;
  suffix?: string;
  onSave: (value: number | undefined) => void;
}

/** Número entero que se guarda al salir del campo o con Enter. Vacío = valor de referencia. */
export const NumberField: React.FC<Props> = ({ label, value, prefix, suffix, onSave }) => {
  const format = (n?: number) => (n ? Math.round(n).toLocaleString('es-AR') : '');
  const [text, setText] = useState(format(value));
  useEffect(() => { setText(format(value)); }, [value]);
  const parse = (s: string) => Number(s.replace(/\D/g, '').slice(0, 9)) || undefined;
  const commit = () => {
    const next = parse(text);
    setText(format(next ?? value));
    if (next !== undefined && next !== Math.round(value ?? 0)) onSave(next);
  };
  return (
    <label className="block text-sm text-slate-700">
      {label}
      <span className="mt-1 flex items-center gap-2 min-h-11 px-3 rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-500">
        {prefix && <span className="text-slate-500">{prefix}</span>}
        <input
          inputMode="numeric"
          value={text}
          onChange={e => setText(format(parse(e.target.value)))}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          className="flex-1 min-w-0 bg-transparent text-base text-slate-900 outline-none"
        />
        {suffix && <span className="text-slate-500">{suffix}</span>}
      </span>
    </label>
  );
};
