// Acceso a la bitácora de obra en Supabase: entradas (solo lectura directa; se escribe con
// record_obra_log_entry) y fotos en el bucket privado obra-log.
import { supabase } from './supabaseClient';
import { PlanningHistoryUnavailable } from './planningHistoryService';
import type { DelayReason, ObraLogEntry, ObraLogKind } from './obraLog';

const BUCKET = 'obra-log';
const MAX_SIDE = 1600;

function fail(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || error.code === '42883') {
    throw new PlanningHistoryUnavailable(error.message);
  }
  throw new Error(error.message);
}

const fromRow = (r: any): ObraLogEntry => ({
  id: r.id,
  projectId: r.project_id,
  entryDate: r.entry_date,
  kind: r.kind,
  body: r.body,
  delayReason: r.delay_reason ?? null,
  lostDays: r.lost_days == null ? null : Number(r.lost_days),
  taskId: r.task_id ?? null,
  taskName: r.task_name ?? null,
  photoPaths: r.photo_paths ?? [],
  supersedesEntryId: r.supersedes_entry_id ?? null,
  correctionReason: r.correction_reason ?? null,
  createdBy: r.created_by ?? null,
  authorName: r.author_name ?? null,
  createdAt: r.created_at,
});

/** Achica la foto a 1600 px de lado mayor y la pasa a JPEG (≈ 300–600 KB). */
async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', 0.82));
}

const urlCache = new Map<string, { url: string; expires: number }>();

export interface NewObraLogEntry {
  projectId: string;
  entryDate: string;
  kind: ObraLogKind;
  body: string;
  delayReason?: DelayReason | null;
  lostDays?: number | null;
  taskId?: string | null;
  photoPaths?: string[];
  supersedes?: string | null;
  reason?: string | null;
}

export const obraLogService = {
  async list(projectId: string): Promise<ObraLogEntry[]> {
    const { data, error } = await supabase.from('obra_log_entries').select('*').eq('project_id', projectId)
      .order('entry_date', { ascending: false }).order('created_at', { ascending: false });
    fail(error);
    return (data || []).map(fromRow);
  },

  async record(input: NewObraLogEntry): Promise<string> {
    const { data, error } = await supabase.rpc('record_obra_log_entry', {
      p_project_id: input.projectId,
      p_entry_date: input.entryDate,
      p_kind: input.kind,
      p_body: input.body,
      p_delay_reason: input.kind === 'delay' ? input.delayReason ?? null : null,
      p_lost_days: input.kind === 'delay' && input.lostDays ? input.lostDays : null,
      p_task_id: input.taskId || null,
      p_photo_paths: input.photoPaths ?? [],
      p_supersedes: input.supersedes ?? null,
      p_reason: input.reason ?? null,
    });
    fail(error);
    return data as string;
  },

  /** Sube una foto achicada a <organización>/<obra>/<archivo>.jpg y devuelve su ruta. */
  async uploadPhoto(organizationId: string, projectId: string, file: File): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('El archivo tiene que ser una imagen.');
    const blob = await resize(file);
    const path = `${organizationId}/${projectId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
    return path;
  },

  /** Borra fotos subidas que no quedaron en ninguna entrada (por ejemplo, al cancelar). */
  async discardPhotos(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    await supabase.storage.from(BUCKET).remove(paths);
  },

  /** Direcciones firmadas (1 h) de las fotos, el bucket es privado. */
  async photoUrls(paths: string[]): Promise<Map<string, string>> {
    const now = Date.now();
    const out = new Map<string, string>();
    const missing: string[] = [];
    paths.forEach(p => {
      const c = urlCache.get(p);
      if (c && c.expires > now) out.set(p, c.url); else missing.push(p);
    });
    if (missing.length > 0) {
      const { data } = await supabase.storage.from(BUCKET).createSignedUrls(missing, 60 * 60);
      (data || []).forEach((d: { path: string | null; signedUrl: string | null }) => {
        if (!d.path || !d.signedUrl) return;
        urlCache.set(d.path, { url: d.signedUrl, expires: now + 55 * 60 * 1000 });
        out.set(d.path, d.signedUrl);
      });
    }
    return out;
  },
};
