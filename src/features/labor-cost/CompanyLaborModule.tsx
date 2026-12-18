import React from 'react';
import { HardHat, Users } from 'lucide-react';
import { DataAdmin } from '../../../components/DataAdmin';
import { LaborCostView } from './LaborCostView';

export const COMPANY_LABOR_TABS = ['company_labor_uocra', 'company_labor'] as const;

const TABS = [
  { id: 'company_labor_uocra', label: 'Valores UOCRA y cargas', icon: HardHat },
  { id: 'company_labor', label: 'Oficios y cuadrillas', icon: Users },
];

export const CompanyLaborModule: React.FC<{ tab: string; onNavigate: (tab: string) => void }> = ({ tab, onNavigate }) => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Mano de obra</h1>
      <p className="mt-1 text-sm text-slate-600">Cuánto cuesta cada oficio en tu empresa. Todas las obras toman la mano de obra de acá.</p>
    </div>
    <div role="tablist" aria-label="Mano de obra" className="flex flex-wrap gap-1 border-b border-slate-200">
      {TABS.map(t => {
        const selected = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onNavigate(t.id)}
            className={`-mb-px flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${
              selected ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <t.icon size={16} aria-hidden="true" /> {t.label}
          </button>
        );
      })}
    </div>
    {tab === 'company_labor_uocra' ? <LaborCostView /> : <DataAdmin key="company_labor" scope="labor" initialSubTab="labor" />}
  </div>
);
