export type LaborCategory = 'oficial_especializado' | 'oficial' | 'medio_oficial' | 'ayudante';
export type LaborZone = 'A' | 'B' | 'C' | 'C_AUSTRAL';
export type BurdenMode = 'con' | 'sin' | 'elegir';
export type BurdenGroup = 'adicionales' | 'dias_pagos' | 'aguinaldo' | 'fondo_cese' | 'aportes' | 'art';

export const CATEGORIES: { id: LaborCategory; label: string; short: string }[] = [
  { id: 'oficial_especializado', label: 'Oficial especializado', short: 'Of. especializado' },
  { id: 'oficial', label: 'Oficial', short: 'Oficial' },
  { id: 'medio_oficial', label: 'Medio oficial', short: 'Medio oficial' },
  { id: 'ayudante', label: 'Ayudante', short: 'Ayudante' },
];

export const ZONES: { id: LaborZone; label: string }[] = [
  { id: 'A', label: 'A · CABA y GBA' },
  { id: 'B', label: 'B' },
  { id: 'C', label: 'C' },
  { id: 'C_AUSTRAL', label: 'C Austral' },
];

export const BURDEN_GROUPS: { id: BurdenGroup; label: string }[] = [
  { id: 'adicionales', label: 'Adicionales del convenio (asistencia y ropa)' },
  { id: 'dias_pagos', label: 'Feriados, vacaciones, enfermedad y lluvia' },
  { id: 'aguinaldo', label: 'Aguinaldo' },
  { id: 'fondo_cese', label: 'Fondo de Cese Laboral' },
  { id: 'aportes', label: 'Aportes, obra social y contribución UOCRA' },
  { id: 'art', label: 'Seguro de riesgos del trabajo (ART)' },
];

type ZoneRates = Record<LaborZone, [number, number, number, number]>;

export interface LaborScaleMonth {
  month: string;
  label: string;
  agreement: string;
  status: string;
  hourly: ZoneRates;
}

// Valores por hora (básico + adicional por zona) del Anexo I del acta UOCRA–CAMARCO–FAEC del 15/12/2026 (CAMARCO CI-091-26).
export const LABOR_SCALE: LaborScaleMonth[] = [
  {
    month: '2026-12', label: 'Diciembre 2026', agreement: 'acta del 15/12/2026', status: 'pendiente de homologación',
    hourly: { A: [7985, 6831, 6312, 5810], B: [8863, 7586, 6997, 6478], C: [12258, 11493, 11090, 10768], C_AUSTRAL: [15970, 13661, 12624, 11620] },
  },
  {
    month: '2027-01', label: 'Enero 2027', agreement: 'acta del 15/12/2026', status: 'pendiente de homologación',
    hourly: { A: [8128, 6954, 6426, 5914], B: [9023, 7722, 7123, 6595], C: [12479, 11700, 11290, 10962], C_AUSTRAL: [16257, 13907, 12852, 11829] },
  },
  {
    month: '2027-02', label: 'Febrero 2027', agreement: 'acta del 15/12/2026', status: 'pendiente de homologación',
    hourly: { A: [8275, 7079, 6541, 6021], B: [9185, 7861, 7251, 6714], C: [12703, 11910, 11493, 11160], C_AUSTRAL: [16550, 14157, 13083, 12042] },
  },
];

export interface BurdenParams {
  weeklyHours: number;
  workdaysPerYear: number;
  holidays: number;
  vacationPaidDays: number;
  vacationLostDays: number;
  sickDays: number;
  leaveDays: number;
  rainDays: number;
  rainPaidShare: number;
  attendance: number;
  attendanceCompliance: number;
  clothing: number;
  ceaseFundFirstYear: number;
  ceaseFundAfter: number;
  shareFirstYear: number;
  socialSecurity: number;
  healthInsurance: number;
  specialRegime: number;
  uocraContribution: number;
  artRate: number;
  artFixedMonthly: number;
  lifeInsuranceMonthly: number;
}

// Supuestos de la planilla «Costo de mano de obra UOCRA con cargas sociales» (Parámetros).
export const DEFAULT_PARAMS: BurdenParams = {
  weeklyHours: 44,
  workdaysPerYear: 261,
  holidays: 13,
  vacationPaidDays: 14,
  vacationLostDays: 10,
  sickDays: 4,
  leaveDays: 1,
  rainDays: 8,
  rainPaidShare: 0.5,
  attendance: 0.2,
  attendanceCompliance: 0.9,
  clothing: 0.0363,
  ceaseFundFirstYear: 0.12,
  ceaseFundAfter: 0.08,
  shareFirstYear: 1,
  socialSecurity: 0.18,
  healthInsurance: 0.06,
  specialRegime: 0.05,
  uocraContribution: 0.02,
  artRate: 0.05,
  artFixedMonthly: 1839,
  lifeInsuranceMonthly: 0,
};

export const ALL_GROUPS: Record<BurdenGroup, boolean> = {
  adicionales: true, dias_pagos: true, aguinaldo: true, fondo_cese: true, aportes: true, art: true,
};

export function effectiveGroups(mode: BurdenMode, chosen: Record<BurdenGroup, boolean>): Record<BurdenGroup, boolean> {
  if (mode === 'con') return { ...ALL_GROUPS };
  if (mode === 'sin') return { adicionales: false, dias_pagos: false, aguinaldo: false, fondo_cese: false, aportes: false, art: false };
  return { ...chosen };
}

export function hoursPerDay(p: BurdenParams = DEFAULT_PARAMS): number {
  return p.weeklyHours / 5;
}

export function workedHoursPerMonth(p: BurdenParams = DEFAULT_PARAMS): number {
  const workedDays = p.workdaysPerYear - p.holidays - p.vacationLostDays - p.sickDays - p.leaveDays - p.rainDays;
  return (workedDays * hoursPerDay(p)) / 12;
}

export interface HourBreakdown {
  salary: number;
  extras: number;
  bonusAndCease: number;
  contributions: number;
  total: number;
  surcharge: number;
}

export function hourCost(salary: number, groups: Record<BurdenGroup, boolean>, p: BurdenParams = DEFAULT_PARAMS): HourBreakdown {
  const on = (g: BurdenGroup) => (groups[g] ? 1 : 0);
  const workedDays = p.workdaysPerYear - p.holidays - p.vacationLostDays - p.sickDays - p.leaveDays - p.rainDays;
  const attendance = on('adicionales') * p.attendance * p.attendanceCompliance;
  const clothing = on('adicionales') * p.clothing;
  const paidNotWorked = on('dias_pagos') * (p.holidays + p.vacationPaidDays + p.sickDays + p.leaveDays) / workedDays;
  const rain = on('dias_pagos') * (p.rainDays * p.rainPaidShare) / workedDays;
  const accrued = 1 + attendance + paidNotWorked + rain;
  const bonus = on('aguinaldo') * accrued / 12;
  const ceaseRate = p.ceaseFundFirstYear * p.shareFirstYear + p.ceaseFundAfter * (1 - p.shareFirstYear);
  const ceaseFund = on('fondo_cese') * accrued * ceaseRate;
  // La indemnización por causas climáticas no integra la base de cargas (criterio CAMARCO).
  const taxable = 1 + attendance + paidNotWorked + bonus;
  const contributions = on('aportes') * (taxable * (p.socialSecurity + p.healthInsurance + p.specialRegime)
    + (1 + attendance + paidNotWorked) * p.uocraContribution);
  const art = on('art') * taxable * p.artRate;
  const fixedPerHour = (on('art') * p.artFixedMonthly + on('aportes') * p.lifeInsuranceMonthly) / workedHoursPerMonth(p);

  const extras = salary * (attendance + clothing + paidNotWorked + rain);
  const bonusAndCease = salary * (bonus + ceaseFund);
  const contrib = salary * (contributions + art) + fixedPerHour;
  const total = salary + extras + bonusAndCease + contrib;
  return { salary, extras, bonusAndCease, contributions: contrib, total, surcharge: salary > 0 ? total / salary - 1 : 0 };
}

export function salaryFor(month: string, zone: LaborZone, category: LaborCategory): number {
  const scale = LABOR_SCALE.find(s => s.month === month) ?? LABOR_SCALE[0];
  const idx = CATEGORIES.findIndex(c => c.id === category);
  return scale.hourly[zone][idx];
}

export function guessCategory(role: string): LaborCategory | null {
  const r = role.toLowerCase();
  if (r.includes('ayudante') || r.includes('peón') || r.includes('peon')) return 'ayudante';
  if (r.includes('medio')) return 'medio_oficial';
  if (r.includes('especializ')) return 'oficial_especializado';
  if (r.includes('oficial')) return 'oficial';
  return null;
}

export interface AppliedRecord {
  month: string;
  zone: LaborZone;
  mode: BurdenMode;
  surcharge: number;
  appliedAt: string;
}

export const settingsKey = (orgId: string) => `obraflow.laborBurden.org.${orgId}`;
export const mappingKey = (orgId: string) => `obraflow.laborMapping.${orgId}`;
export const appliedKey = (orgId: string) => `obraflow.laborApplied.${orgId}`;

export function readApplied(orgId: string): AppliedRecord | null {
  try {
    const raw = localStorage.getItem(appliedKey(orgId));
    return raw ? (JSON.parse(raw) as AppliedRecord) : null;
  } catch {
    return null;
  }
}
