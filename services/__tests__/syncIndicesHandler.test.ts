import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler, { replaceSeries, supabaseConfig } from '../../api/sync-indices';

function mockRes() {
  const res: any = { statusCode: 0, body: null };
  res.status = (c: number) => { res.statusCode = c; return res; };
  res.json = (b: unknown) => { res.body = b; return res; };
  return res;
}

describe('api/sync-indices — escritura y frecuencia', () => {
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_claveDePrueba123';
    process.env.CRON_SECRET = 'cron';
  });
  afterEach(() => vi.unstubAllGlobals());

  it('replaceSeries hace upsert por (code, period) y nunca borra la serie', async () => {
    const calls: { url: string; init: any }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: any) => { calls.push({ url, init }); return new Response(''); }));
    await replaceSeries([
      { code: 'cac_general', period: '2026-10-01', value: 100 },
      { code: 'icc_general', period: '2026-10-01', value: 200 },
    ], 'prueba');
    expect(calls).toHaveLength(2);
    for (const c of calls) {
      expect(c.init.method).toBe('POST');
      expect(c.url).toContain('on_conflict=code,period');
      expect(c.init.headers.Prefer).toContain('resolution=merge-duplicates');
    }
    expect(calls.some(c => c.init.method === 'DELETE')).toBe(false);
  });

  it('un pedido manual no vuelve a descargar si hubo una actualización correcta hace poco', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url);
      if (url.endsWith('/auth/v1/user')) return new Response('{}', { status: 200 });
      if (url.includes('price_index_sync_runs')) return new Response(JSON.stringify([{ ran_at: '2026-12-02T10:00:00Z' }]));
      return new Response('', { status: 500 });
    }));
    const res = mockRes();
    await handler({ headers: { authorization: 'Bearer usuario' } }, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ ok: true, skipped: true });
    expect(urls.some(u => u.includes('ieric.org.ar'))).toBe(false);
  });

  it('el cron no se frena por la actualización reciente', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url);
      if (url.includes('ieric.org.ar')) return new Response('<html>sin planillas</html>');
      return new Response('[]');
    }));
    const res = mockRes();
    await handler({ headers: { authorization: 'Bearer cron' } }, res);
    expect(urls.some(u => u.includes('ieric.org.ar'))).toBe(true);
    expect(urls.some(u => u.includes('price_index_sync_runs?select'))).toBe(false);
    expect(res.statusCode).toBe(500); // la página de prueba no trae las planillas
  });

  it('avisa si faltan variables en el servidor, en lugar de fallar en silencio', async () => {
    delete process.env.CRON_SECRET;
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = mockRes();
    await handler({ headers: {} }, res);
    expect(res.statusCode).toBe(503);
    expect(err.mock.calls[0][0]).toContain('CRON_SECRET');
    expect(fetchMock).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it('limpia espacios, saltos de línea y comillas de las variables pegadas', () => {
    process.env.SUPABASE_URL = ' https://x.supabase.co/ \n';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '"sb_secret_claveDe\nPrueba123"\n';
    expect(supabaseConfig()).toEqual({ url: 'https://x.supabase.co', key: 'sb_secret_claveDePrueba123' });
  });

  it.each([
    ['oculta con puntos', 'sb_secret_abcde••••••••'],
    ['pública', 'sb_publishable_claveDePrueba123'],
    ['otro texto', 'cualquier-cosa'],
  ])('clave %s: avisa en el registro sin mostrarla y no descarga nada', async (_caso, clave) => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = clave;
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = mockRes();
    await handler({ headers: { authorization: 'Bearer cron' } }, res);
    expect(res.statusCode).toBe(500);
    const salida = JSON.stringify([err.mock.calls, res.body]);
    expect(salida).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(salida).not.toContain(clave);
    expect(fetchMock).not.toHaveBeenCalled();
    err.mockRestore();
  });
});
