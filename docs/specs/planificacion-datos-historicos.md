# Spec — Planificación: línea base fija, avance con fecha y certificados en Supabase

**Fecha:** 14-dic-2026 · **Decisiones de Gonzalo:** planificación y control entran a la beta; la línea base es una foto fija; los certificados se guardan en Supabase. Diseño revisado por GPT y Gemini (14-dic).

## Alcance de esta migración (`20261214100000_planificacion_datos_historicos.sql`)
Solo base de datos, aditiva. La interfaz va en un PR aparte.

| Tabla | Qué guarda |
|---|---|
| `project_baselines` | Foto de la línea base: número correlativo por obra, total, inicio y fin, calendario y vínculos congelados, versión del motor. La vigente es la de mayor `number`. |
| `project_baseline_items` | Por ítem: descripción, rubro, unidad, cantidad, costo unitario y total, fechas, duración, rendimiento y cuadrillas al momento de fijar. |
| `progress_entries` | Mediciones de avance acumulado con fecha, por % o por cantidad. Append-only: una corrección es un registro nuevo que reemplaza a otro, con motivo. |
| `project_certificates` / `_items` | Certificado emitido con período (inicio y fin), contrato, adicionales, anterior, acumulado y del período; por renglón los mismos importes y %. |

## Reglas
- **Solo lectura desde el cliente.** Se escribe únicamente con `create_project_baseline`, `record_progress`, `issue_certificate`, `approve_certificate` y `void_certificate` (SECURITY DEFINER, `search_path` fijo, validan empresa y rol). Lectura por RLS para miembros de la empresa.
- **Roles:** fijar línea base, medir y emitir: owner/admin/editor. Aprobar y anular: owner/admin.
- **Inmutable:** triggers impiden UPDATE y DELETE (incluso al superusuario). Excepciones: la cascada al borrar la obra y, en certificados, las transiciones emitido → aprobado → anulado.
- **Claves compuestas** `(id, organization_id)`: un hijo no puede apuntar a un padre de otra empresa.
- **Línea base:** las fechas las calcula `services/scheduleEngine.ts` en el cliente. El servidor bloquea la obra y exige que los ítems y cantidades coincidan exactamente con el presupuesto actual (si no, `40001`: recalcular). También valida fechas e importes (`total = round(cantidad × unitario, 2)`).
- **Avance vigente a una fecha** (`progress_at`): última medición no reemplazada con `measured_on <= fecha`, por `measured_on` y luego `recorded_at`. Una carga retroactiva no pisa una medición posterior. `budget_items.progress` queda como caché del avance vigente a hoy.
- **Por cantidad:** % = cantidad / cantidad presupuestada, tope 100 %. Sin fechas futuras (hora de Buenos Aires).
- **Certificado:**
  - Contrato = ítems de la línea base vigente a sus precios congelados.
  - Adicionales = ítems actuales que no están en la línea base, al precio que manda el cliente (sin precio y con avance → error).
  - Anterior = último certificado no anulado. El importe del período puede ser negativo si una corrección bajó el avance.
  - Numeración correlativa con la obra bloqueada; idempotente por `idempotency_key`; el período no se superpone con el último vigente.
  - Solo se anula el último vigente, con motivo.

## Fuera de alcance (decidido)
- Órdenes de cambio formales (adicionales y economías aprobados): post-beta. Por ahora los adicionales se marcan `is_additional`.
- Control de revisión del cronograma (dos personas editando a la vez): requiere tocar `ERPContext`; se consulta aparte.
- Costos reales (AC/CPI): se ocultan hasta tener carga de gastos.

## Pendiente para PR de interfaz
Servicios `baselineService`, `progressService`, `certificateService` y cálculo `evm` puro; «Aprobar y pasar a obra» y «Fijar línea base» con el RPC; carga de avance con fecha e historial; certificados desde Supabase; importación opcional de los certificados guardados en el navegador; curva PV/EV real.

## Pruebas
`supabase/tests/planificacion/` (en CI): permisos por rol, aislamiento entre empresas, inserts directos rechazados, inmutabilidad, retroactivas, correcciones, idempotencia, superposición de períodos, adicionales, ajuste negativo, anulación y renumeración, cascada al borrar la obra.
