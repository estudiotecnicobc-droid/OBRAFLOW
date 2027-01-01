import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PRIVACY_VERSION } from './privacyVersion';

it('la versión de la política coincide en la app, el texto y la base', () => {
  const texto = readFileSync('src/content/legal/privacidad.md', 'utf8');
  const sql = readFileSync('supabase/migrations/20270102100000_aceptacion_privacidad.sql', 'utf8');
  expect(texto).toContain(`**Versión:** ${PRIVACY_VERSION}`);
  expect(sql).toContain(`select '${PRIVACY_VERSION}'::text`);
});
