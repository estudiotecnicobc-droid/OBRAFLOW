import { describe, expect, it } from 'vitest';
import XLSXStyle from 'xlsx-js-style';
import { csvText } from '../../utils/csv';
import { escapeHtml } from '../../utils/printDocument';

describe('exportaciones con texto del usuario', () => {
  it.each(['=1+1', '+54', '-2+3', '@SUM(A1)', ' =1+1', '\t=1'])('CSV: %j no se interpreta como fórmula', v => {
    expect(csvText(v)).toBe(`"'${v}"`);
  });

  it('CSV: el texto común queda igual y las comillas se duplican', () => {
    expect(csvText('Caño 1/2"')).toBe('"Caño 1/2"""');
    expect(csvText('Hormigón H-21')).toBe('"Hormigón H-21"');
    expect(csvText('-1250,50')).toBe('"-1250,50"');
    expect(csvText(undefined)).toBe('""');
  });

  it('Excel: un texto que empieza con = se guarda como texto, no como fórmula', () => {
    const ws = XLSXStyle.utils.aoa_to_sheet([['=1+1']]);
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'x');
    const back = XLSXStyle.read(XLSXStyle.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
    expect(back.Sheets.x.A1).toMatchObject({ t: 's', v: '=1+1' });
    expect(back.Sheets.x.A1.f).toBeUndefined();
  });

  it('impresión: el título no puede cerrar la etiqueta', () => {
    expect(escapeHtml('</title><script>x</script>')).toBe('&lt;/title&gt;&lt;script&gt;x&lt;/script&gt;');
  });
});
