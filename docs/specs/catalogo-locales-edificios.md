# Catálogo ObraFlow: locales, edificios, exteriores y profesionales

## Problema
Los locales comerciales, los edificios y las obras exteriores usan tareas que no estaban en el catálogo. El usuario las inventaba sin análisis de precio.

## Solución
- Migración `20261222140000_catalogo_locales_edificios.sql`: 50 insumos `OF-LE-…` y 50 APU (preliminares 7, aberturas 7, carpintería de madera 4, herrería 7, equipamiento 6, terminaciones especiales 5, exteriores 10, profesionales 4). Requiere las tres migraciones anteriores del catálogo. Idempotente, con reversión en `supabase/rollback/`.
- «Quincho completo», «Muro perimetral», «Solárium» y «Revestimiento de pileta» salen de sumar los APU que ya estaban.
- `taskSearch.ts`: sinónimos de locales y edificios (container, blindex, plegable, guardarropa, letrero).
- `catalogMedia.ts`: las tareas nuevas que no corresponden a una ficha parecida quedan sin ficha.
- `autoPlan.ts`: la coordinación de gremios, los ensayos y la escalera provisoria se estiran a toda la obra; los cateos van con los trabajos previos. Ninguna tarea anterior cambia de etapa.
- No se modifican presupuestos ni catálogos de empresas.
- Dirección de obra, coordinación de gremios e informe técnico de patologías (`OF-DOC-201` a `203`, insumos `OF-LE-S10` a `S12`) se cargan ocultos (`is_active = false`): los honorarios no están validados. Se ofrecen 47 tareas. Para mostrarlos hay que cargar el valor y activar la tarea y su insumo.

## Criterios
| Dato | Criterio |
|---|---|
| Unidades | m², m³, ml y u. Lo que se paga por mes, por piso o por juego lo dice el nombre |
| Origen del rendimiento | `source_metadata.rendimiento`: «derivado» de otros APU (4) o «estimado» (46) |
| Precios | Fuente en `resources.pricing_notes`. De los 50 insumos, 40 no tienen fuente comercial y están marcados «Estimado» |
| Trabajo de empresa | Frente integral, escalera de incendio, tinglado y asfalto van como subcontrato |
| Profesionales | Dirección de obra, coordinación, informe y mensura son honorarios, sin mano de obra propia |

## Fuera de alcance
- Fichas técnicas con esquema para las tareas nuevas.
- Rellenar con fuente los precios estimados: depende de las listas de proveedores.
