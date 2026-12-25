# Asistente: pintura en $ 0 y costo estimado de menos

**Motivo:** hallazgos 3 y 4 de la Ronda 3 de pruebas y `claude/asistente-cobertura-apu.md`.

## Pintura
- El rubro 34 ofrecía 23 tareas (OF-PIN-128 a 150) que no están en el catálogo de producción.
- Cinco se resuelven con la tarea equivalente del catálogo (`CATALOG_EQUIVALENT` en `resolveSource.ts`).
- Las otras 18 se cargan con la migración `20261225100000_catalogo_pintura` (composición de la 063 archivada; 4 insumos nuevos). Rendimientos estimados.
- Una tarea que la plantilla propone siempre y no tiene análisis de precio deja de venir marcada. Lo que el usuario pide con una medida sigue entrando, con el aviso «Precio a completar».

## Costo estimado
- Jornada de 9 h (`MASTER_WORKDAY_HOURS`), la de los análisis de precio.
- Valor hora del oficio de la empresa por nombre; si no lo tiene, el que se le crea al cargar (mismas cargas y seguro que `useQuickBudgetApply`).
- Sin cambios en `ERPContext`, en presupuestos existentes ni en los análisis de las empresas.
