/**
 * Celda de texto para CSV: entre comillas, con las comillas internas duplicadas. Si empieza con un
 * carácter que Excel interpreta como fórmula, lleva un apóstrofo adelante. Un número negativo queda como está.
 */
export function csvText(value: unknown): string {
  const s = String(value ?? '');
  const isNumber = /^-?\d+([.,]\d+)?$/.test(s);
  const safe = !isNumber && /^(\s*[=+\-@]|[\t\r])/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
