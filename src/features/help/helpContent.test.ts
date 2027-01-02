import { describe, expect, it } from 'vitest';
import { CHANGELOG, FAQ_CATEGORIES, FAQ_ITEMS, HELP_ARTICLES, HELP_SECTIONS, LATEST_CHANGELOG_DATE } from './helpContent';

// Pestañas que existen en el switch de App.tsx. Si se renombra una, este test avisa.
const VALID_TABS = new Set([
  'dashboard', 'management', 'subcontractors', 'budget', 'grid', 'measurements', 'computo', 'apu', 'planning',
  'reception', 'tools', 'admin', 'chandias', 'reports', 'admin_resources', 'admin_catalog', 'admin_apu',
  'company_labor', 'company_labor_uocra', 'company_team', 'settings', 'project_labor', 'project_equipment', 'company_equipment', 'reports_view', 'admin_indices', 'admin_system', 'documents', 'quality',
]);

const unique = (ids: string[]) => new Set(ids).size === ids.length;

describe('contenido de ayuda', () => {
  it('ids únicos', () => {
    expect(unique(HELP_ARTICLES.map(a => a.id))).toBe(true);
    expect(unique(FAQ_ITEMS.map(f => f.id))).toBe(true);
    expect(unique(CHANGELOG.map(c => c.id))).toBe(true);
  });

  it('cada artículo pertenece a una sección existente y no está vacío', () => {
    const sections = new Set(HELP_SECTIONS.map(s => s.id));
    for (const a of HELP_ARTICLES) {
      expect(sections.has(a.section), a.id).toBe(true);
      expect(a.blocks.length, a.id).toBeGreaterThan(0);
    }
  });

  it('las pestañas de «Ir a esta pantalla» existen', () => {
    for (const a of HELP_ARTICLES) if (a.tab) expect(VALID_TABS.has(a.tab), `${a.id} → ${a.tab}`).toBe(true);
  });

  it('las referencias a artículos existen', () => {
    const ids = new Set(HELP_ARTICLES.map(a => a.id));
    for (const f of FAQ_ITEMS) if (f.articleId) expect(ids.has(f.articleId), f.id).toBe(true);
    for (const c of CHANGELOG) if (c.articleId) expect(ids.has(c.articleId), c.id).toBe(true);
  });

  it('cada pregunta tiene una categoría existente', () => {
    const cats = new Set(FAQ_CATEGORIES.map(c => c.id));
    for (const f of FAQ_ITEMS) expect(cats.has(f.category), f.id).toBe(true);
  });

  it('novedades con fecha válida y de la más nueva a la más vieja', () => {
    for (const c of CHANGELOG) expect(c.date, c.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const dates = CHANGELOG.map(c => c.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(LATEST_CHANGELOG_DATE).toBe(dates[0]);
  });

  it('la negrita está bien cerrada', () => {
    const texts = [
      ...HELP_ARTICLES.flatMap(a => a.blocks.flatMap(b => ('text' in b ? [b.text] : b.items))),
      ...FAQ_ITEMS.map(f => f.answer),
      ...CHANGELOG.map(c => c.body),
    ];
    for (const t of texts) expect((t.match(/\*\*/g) ?? []).length % 2, t).toBe(0);
  });
});
