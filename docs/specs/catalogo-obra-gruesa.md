# Catálogo ObraFlow: obra gruesa y buscador de tareas

## Problema
- Faltaban tareas de obra gruesa habituales (submuración, pilotes, tabiques, losas especiales, refuerzos, bloques, HCCA), y el usuario las tenía que inventar sin análisis de precio.
- El selector buscaba el texto exacto dentro del nombre: «muro hueco 18», «enchufe» o «HA» no encontraban nada.
- Había 9 tareas viejas con costos incorrectos y 15 repetidas con otro nombre.

## Solución
- Migración `20261222100000_catalogo_obra_gruesa.sql`: 23 insumos `OF-OG-…` y 70 APU (movimiento de suelos 8, fundaciones 12, estructura 28, mampostería 15, aislaciones en muros 7). Requiere `20261221100000_apu_steel_frame`. Idempotente, con reversión en `supabase/rollback/`.
- Las 9 tareas viejas (`T1033`, `HA_BASE`, `HA_COLUMNA`, `HA_VIGA`, `HA_LOSA`, `MAMP_LC15`, `MAMP_LH8`, `ELEC_BOCA_ILUM_CENTRO`, `AAC`) quedan inactivas en el catálogo general. No se borran.
- `src/features/catalog-search/taskSearch.ts`: palabras sueltas en cualquier orden, sin acentos, con plurales y sinónimos; mira nombre, descripción, rubro y código. Lo usan el selector del presupuesto y el Catálogo maestro.
- `REPEATED_TASKS` en `taskFamilies.ts`: las 15 repetidas no se ofrecen si está su equivalente. Siguen activas en la base porque las plantillas las usan.
- «Cajón hidrófugo» va antes de los muros en Generar plan, como la capa aisladora.
- No se modifican presupuestos ni catálogos de empresas.

## Criterios de los análisis
| Dato | Criterio |
|---|---|
| Jornada | 9 h; mano de obra UOCRA con cargas sociales del catálogo |
| Hormigón armado | Oficial: a × m² de encofrado + 0,04 h por kg de acero + 2,5 h por m³. Ayudante: 2 h más por m³. Despejado de los APU que ya estaban |
| Encofrado | Fenólico en 3 usos; 2 en hormigón visto y 4 en tabiques |
| Acero | Cuantía escrita en cada tarea; la diferencia se suma con `OF-EST-215` |
| Origen del rendimiento | `source_metadata.rendimiento`: «derivado» de otros APU o «estimado» |
| Precios | Fuente en `resources.pricing_notes`. Siete insumos sin fuente comercial, marcados «Estimado» |

Son valores de referencia. No reemplazan el cálculo estructural ni la cotización de trabajos especiales.

## Fuera de alcance
- Instalaciones, terminaciones y exteriores (tandas siguientes).
- Fichas técnicas con esquema para las tareas nuevas.
- `listGlobalUnitCosts` y `unitCost.ts` estiman con jornada de 8 h.
