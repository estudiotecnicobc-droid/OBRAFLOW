import React from 'react';

const link = 'font-semibold text-blue-700 underline';

export const PrivacyCheckbox: React.FC<{ checked: boolean; onChange: (v: boolean) => void }> = ({ checked, onChange }) => (
  <label className="flex items-start gap-2.5 text-sm leading-snug text-slate-600 cursor-pointer">
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} required className="mt-0.5 w-4 h-4 shrink-0" />
    <span>
      Acepto los <a href="/terminos" target="_blank" rel="noopener" className={link}>Términos</a> y la{' '}
      <a href="/privacidad" target="_blank" rel="noopener" className={link}>Política de privacidad</a>, que incluye{' '}
      <strong className="text-slate-800">registrar cómo uso la app</strong> y que el administrador de ObraFlow pueda ver mis obras para dar soporte y detectar errores.
    </span>
  </label>
);
