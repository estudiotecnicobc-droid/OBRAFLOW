import React from 'react';

export type VistaEsquema = 'corte' | '3d';

interface Props {
  vista: VistaEsquema;
  onChange: (v: VistaEsquema) => void;
}

const OPCIONES: { id: VistaEsquema; label: string }[] = [
  { id: 'corte', label: 'Corte' },
  { id: '3d', label: '3D' },
];

/** Botones para pasar del corte a la vista 3D del detalle. */
export const EsquemaSelector: React.FC<Props> = ({ vista, onChange }) => (
  <div role="group" aria-label="Vista del esquema" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
    {OPCIONES.map(o => (
      <button key={o.id} type="button" aria-pressed={vista === o.id}
        onClick={e => { e.preventDefault(); e.stopPropagation(); onChange(o.id); }}
        className={`min-h-[36px] px-4 rounded-md text-xs font-bold ${vista === o.id ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
        {o.label}
      </button>
    ))}
  </div>
);
