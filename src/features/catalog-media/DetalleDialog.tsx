import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { EsquemaSelector, type VistaEsquema } from './EsquemaSelector';
import { ficha3dImage, fichaImage, type Ficha } from './catalogMedia';

interface Props {
  title: string;
  detalles: { ficha: Ficha; nota?: string }[];
  onClose: () => void;
}

/** Detalle constructivo de una opción: vista 3D o corte, qué es y notas de obra. */
export const DetalleDialog: React.FC<Props> = ({ title, detalles, onClose }) => {
  const [i, setI] = useState(0);
  const [vista, setVista] = useState<VistaEsquema>('3d');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, []);

  const { ficha, nota } = detalles[i];
  const img3d = ficha3dImage(ficha);
  const en3d = vista === '3d' && !!img3d;
  const notas = ficha.sections.find(s => s.title === 'Notas de ejecución')?.items ?? [];

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={e => { e.stopPropagation(); onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={`Detalle: ${title}`} onClick={e => e.stopPropagation()}
        className="bg-white w-full sm:max-w-3xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 pl-4 pr-2 py-2 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-800">{title}</h3>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar detalle" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {img3d && <EsquemaSelector vista={vista} onChange={setVista} />}
            {detalles.length > 1 && detalles.map(({ ficha: f }, k) => (
              <button key={f.slug} type="button" aria-pressed={k === i} onClick={() => setI(k)}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold text-left ${k === i ? 'border-orange-500 bg-orange-50 text-orange-900' : 'border-slate-200 text-slate-600'}`}>
                {f.title}
              </button>
            ))}
          </div>
          {/* En el celular el esquema se desliza de costado para que se lean los rótulos. */}
          <div className="overflow-x-auto border border-slate-100 rounded-lg" tabIndex={0} aria-label="Esquema">
            <img src={en3d ? img3d! : fichaImage(ficha)} alt={ficha.title} className="block mx-auto w-[560px] max-w-none sm:w-full sm:max-h-[55vh] object-contain" />
          </div>
          <p className="text-[11px] text-slate-500">Esquema ilustrativo, sin escala. Medidas y armaduras según cálculo.<span className="sm:hidden"> Deslizá de costado para verlo completo.</span></p>
          {nota && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{nota}</p>}
          <div className="text-sm text-slate-700">
            <p className="font-bold text-slate-800">{ficha.title}</p>
            <p className="mt-1">{ficha.description}</p>
          </div>
          {notas.length > 0 && <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">{notas.map((n, k) => <li key={k}>{n}</li>)}</ul>}
        </div>
      </div>
    </div>
  );
};
