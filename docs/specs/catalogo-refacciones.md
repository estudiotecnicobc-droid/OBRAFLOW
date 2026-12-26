# Catálogo ObraFlow: refacciones y terminaciones

## Problema
Las refacciones combinan tareas chicas que no estaban en el catálogo (retiros, reparaciones puntuales, terminaciones menos comunes). El usuario las inventaba sin análisis de precio o cargaba cada capa por separado.

## Solución
- Migración `20261222110000_catalogo_refacciones.sql`: 25 insumos `OF-RT-…` y 63 APU (demoliciones 11, revoques 6, contrapisos 3, carpetas 3, pisos 12, cielorrasos 4, revestimientos 5, cubiertas 12, pintura 7). Requiere `20261222100000_catalogo_obra_gruesa`. Idempotente, con reversión en `supabase/rollback/`.
- Tareas completas que reúnen varias capas (revoque completo, techo de galería, cubierta con aislación): salen de sumar los APU que ya estaban y avisan que no se sumen además de sus partes.
- `taskSearch.ts`: sinónimos de refacción (goteras, cambiar, arreglar, roto, telgopor, quincho). Lo que la descripción dice que «No incluye» deja de contar como coincidencia.
- `catalogMedia.ts`: las tareas nuevas que no corresponden a una ficha parecida quedan sin ficha.
- No se modifican presupuestos ni catálogos de empresas.

## Criterios
| Dato | Criterio |
|---|---|
| Jornada | 9 h; UOCRA con cargas sociales del catálogo y gremios con su valor hora |
| Origen del rendimiento | `source_metadata.rendimiento`: «derivado» de otros APU o «estimado» |
| Precios | Fuente en `resources.pricing_notes`. Trece insumos sin fuente comercial, marcados «Estimado» |
| Escombros | Las demoliciones llegan hasta embolsar; bajada y volquete van aparte |
| Amianto | Vinílicos viejos, tanques y chapas de fibrocemento: remiten a empresa habilitada |

## Fuera de alcance
- Instalaciones (tanda 3) y locales, edificios y exteriores (tanda 4).
- Fichas técnicas con esquema para las tareas nuevas.
