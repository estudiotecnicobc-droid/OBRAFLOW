import React from 'react';
import { UsersPanel } from './UsersPanel';

export const CompanyTeam: React.FC = () => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Equipo y permisos</h1>
      <p className="mt-1 text-sm text-slate-600">Quiénes entran a tu empresa en ObraFlow y qué puede hacer cada uno.</p>
    </div>
    <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 sm:p-8">
      <UsersPanel />
    </div>
  </div>
);
