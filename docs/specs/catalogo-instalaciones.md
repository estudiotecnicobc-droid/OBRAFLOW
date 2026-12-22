# Catálogo ObraFlow: instalaciones

## Problema
Faltaban tareas frecuentes de instalaciones: ambientes completos, montantes de edificio, accesibilidad, reparaciones y equipos. El usuario las inventaba sin análisis de precio.

## Solución
- Migración `20261222120000_catalogo_instalaciones.sql`: 80 insumos `OF-IN-…` y 61 APU (sanitaria 16, incendio 7, gas 4, eléctrica 14, electromecánicas 5, calefacción 4, aire 7, comunicaciones 4). Requiere `20261222100000_catalogo_obra_gruesa`. Idempotente, con reversión en `supabase/rollback/`.
- «Baño completo» y «Cocina completa» salen de sumar los APU que ya estaban y avisan que no se sumen además de sus partes.
- `taskSearch.ts`: sinónimos de instalaciones (grasera, sprinkler, discapacitados, zeppelin, pozo ciego, descarga a tierra).
- `catalogMedia.ts`: las tareas nuevas que no corresponden a una ficha parecida quedan sin ficha.
- `autoPlan.ts`: los equipos nuevos (cargador, montacargas, mingitorio, sirena) van en la etapa de terminaciones. Ninguna tarea anterior cambia de etapa.
- No se modifican presupuestos ni catálogos de empresas.

## Criterios
| Dato | Criterio |
|---|---|
| Jornada | 9 h; UOCRA con cargas sociales del catálogo y gremios con su valor hora |
| Origen del rendimiento | `source_metadata.rendimiento`: «derivado» de otros APU o «estimado» |
| Precios | Fuente en `resources.pricing_notes`. De los 80 insumos, 63 no tienen fuente comercial y están marcados «Estimado» |
| Trabajo de empresa | Ascensores, montacargas, plataformas y VRF van como subcontrato, con aviso de pedir cotización |
| Seguridad | Gas, incendio y pararrayos remiten a matriculado; los diámetros, secciones y calibres salen del proyecto |

## Fuera de alcance
- Locales, edificios y exteriores (tanda 4).
- Fichas técnicas con esquema para las tareas nuevas.
- Corregir insumos equivocados en APU anteriores (cajas de pase, canaleta pluvial, puerta placa): cambia costos y se decide aparte.
