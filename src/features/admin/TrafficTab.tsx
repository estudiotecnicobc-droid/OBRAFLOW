import React, { useState } from 'react';
import { Smartphone, UserPlus, Users } from 'lucide-react';
import { adminUsageService } from './adminUsageService';
import { pct } from './adminFormat';
import { Kpi, LoadState, Section, useAdminData } from './AdminUi';
import { BarList, Dias, inputClass, primaryClass } from './AdminDrawer';
import { SerieDiaria } from './UsageTab';

const slug = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const campaignLink = (source: string, medium: string, campaign: string): string => {
  const q = new URLSearchParams();
  if (slug(source)) q.set('utm_source', slug(source));
  if (slug(medium)) q.set('utm_medium', slug(medium));
  if (slug(campaign)) q.set('utm_campaign', slug(campaign));
  return `https://obraflow.net/?${q}`;
};

const Armador: React.FC = () => {
  const [source, setSource] = useState('instagram');
  const [medium, setMedium] = useState('social');
  const [campaign, setCampaign] = useState('');
  const [copied, setCopied] = useState(false);
  const link = campaignLink(source, medium, campaign);
  const field = (label: string, value: string, set: (v: string) => void, placeholder: string) => (
    <label className="block text-xs text-slate-500">{label}<input value={value} onChange={e => { set(e.target.value); setCopied(false); }} placeholder={placeholder} className={`${inputClass} mt-1 text-slate-800`} /></label>
  );
  return (
    <Section title="Armar un enlace con seguimiento">
      <div className="grid sm:grid-cols-3 gap-3">
        {field('Dónde lo publicás', source, setSource, 'instagram')}
        {field('Medio', medium, setMedium, 'social, impreso, mail')}
        {field('Campaña', campaign, setCampaign, 'lanzamiento-pintores')}
      </div>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <input readOnly value={link} aria-label="Enlace" onFocus={e => e.target.select()} className={`${inputClass} font-mono text-xs`} />
        <button onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined)} className={`${primaryClass} shrink-0`}>{copied ? 'Copiado' : 'Copiar'}</button>
      </div>
    </Section>
  );
};

const Periodo: React.FC<{ dias: number }> = ({ dias }) => {
  const { data, error, loading, reload } = useAdminData(() => adminUsageService.traffic(dias));
  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi icon={Users} label="Visitantes" value={data.visitantes} hint={`${data.visitas.toLocaleString('es-AR')} páginas vistas`} />
            <Kpi icon={UserPlus} label="Abrieron el registro" value={data.registro} hint={pct(data.registro, data.visitantes)} />
            <Kpi icon={UserPlus} label="Cuentas nuevas" value={data.altas} hint={`${pct(data.altas, data.visitantes)} de los visitantes`} />
            <Kpi icon={Smartphone} label="Desde el celular" value={pct(data.celular, data.visitas)} hint="De las páginas vistas" />
          </div>
          <Section title="Visitantes por día"><SerieDiaria data={data.porDia.map(d => ({ dia: d.dia, valor: d.visitantes }))} nombre="Visitantes" /></Section>
          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="De dónde vienen (visitantes)"><BarList rows={data.origenes.map(o => ({ label: o.origen, value: o.visitantes }))} empty="Sin visitas todavía." /></Section>
            <Section title="Campañas (visitantes)">
              <BarList rows={data.campanias.map(c => ({ label: [c.source, c.medium, c.campaign].filter(Boolean).join(' · '), value: c.visitantes, hint: `· ${c.altas} ${c.altas === 1 ? 'cuenta' : 'cuentas'}` }))} empty="Ninguna visita llegó con un enlace de campaña." />
            </Section>
          </div>
          <p className="text-xs text-slate-400">Se cuenta un visitante por día y dispositivo; quien vuelve otro día suma de nuevo. No se guarda la IP.</p>
        </div>
      )}
    </LoadState>
  );
};

export const TrafficTab: React.FC = () => {
  const [dias, setDias] = useState(30);
  return <div className="space-y-4"><Dias value={dias} onChange={setDias} /><Periodo key={dias} dias={dias} /><Armador /></div>;
};
