import { supabase } from './supabaseClient';

/** Copias simultáneas del Catálogo ObraFlow a la empresa. */
const CLONE_CONCURRENCY = 6;

export type CloneRpc = (masterTaskId: string, organizationId: string) => Promise<{ error: unknown }>;

const cloneRpc: CloneRpc = async (masterTaskId, organizationId) => {
  const { error } = await supabase.rpc('clone_master_task_to_org', {
    p_master_task_id: masterTaskId,
    p_organization_id: organizationId,
  });
  return { error };
};

/**
 * Copia a la empresa APU del Catálogo ObraFlow y devuelve los ids que no se pudieron copiar.
 *
 * La primera copia va sola, porque crea el catálogo privado de la empresa; las demás van en lotes
 * paralelos. Dos copias simultáneas pueden chocar al crear el mismo recurso de la empresa (por
 * ejemplo, el Ayudante de dos APU distintas): las que fallan se reintentan una por una, cuando el
 * recurso ya existe (QA obra P1: 4 de 13 tareas quedaban en $ 0).
 */
export async function cloneCatalogTasks(
  masterTaskIds: string[],
  organizationId: string,
  onAttempt?: () => void,
  rpc: CloneRpc = cloneRpc,
): Promise<Set<string>> {
  const ids = Array.from(new Set(masterTaskIds));
  const failed: string[] = [];
  const attempt = async (id: string) => {
    const { error } = await rpc(id, organizationId);
    if (error) failed.push(id);
    onAttempt?.();
  };

  if (ids.length > 0) await attempt(ids[0]);
  const rest = ids.slice(1);
  for (let i = 0; i < rest.length; i += CLONE_CONCURRENCY) {
    await Promise.all(rest.slice(i, i + CLONE_CONCURRENCY).map(attempt));
  }

  const stillFailed = new Set<string>();
  for (const id of failed) {
    const { error } = await rpc(id, organizationId);
    if (error) stillFailed.add(id);
  }
  return stillFailed;
}
