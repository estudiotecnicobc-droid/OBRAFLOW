# Asistente de inicio con presupuesto

## Problema
- La superficie del alta solo ajustaba 9 medidas (Estructura y Pintura de vivienda); los demás rubros quedaban con una vivienda de 70 m².
- El sistema constructivo solo cambiaba el orden del plan de trabajos.
- Las dos plantillas del alta cargaban tareas viejas con cantidad 1.

## Solución
- Un solo asistente (`components/QuickBudgetWizard.tsx`). Con `onCreate` es el alta de obra (datos → qué → medidas → revisión); sin él, el Presupuesto rápido dentro de una obra. `ProjectWizard` lo usa para crear.
- `src/features/startWizard/obraModel.ts`: cuatro tipos de obra (casa nueva, ampliación, reforma integral, local u oficina). `resolveObra` completa lo que el usuario no tocó; `obraRubros` calcula una sola geometría y la reparte en las medidas de las plantillas por rubro; `buildObraRows` arma las filas, sin repetidas.
- Las plantillas por rubro (`rubroTemplates.ts`, generadas) no se tocan.
- La carga corre en segundo plano (`StartBudgetSeeder`) con la misma tarjeta de la obra de ejemplo. No se modifica `ERPContext`.
- Las respuestas quedan en `localStorage` por obra, para que un rubro agregado después use la misma geometría. En otro navegador se parte de la superficie y el sistema guardados en la obra.

## Dibujos y ayuda para quien no es del rubro

- `ObraSketch.tsx`: la obra por fuera (a escala con frente, fondo, altura, plantas, sistema, techo y fundación) y por dentro (planta esquemática con los ambientes). Resalta en naranja el campo que se está cargando y cambia de vista sola según el campo. No es un plano y lo dice.
- `optionArt.tsx`: un esquema por opción, clave `campo` + `valor`. Una opción nueva en `obraModel.ts` necesita su esquema; lo controla `optionArt.test.ts`.
- `plainHelp.ts`: qué es cada opción y cada campo difícil, en una línea.

## Criterios de estimación
| Dato | Criterio |
|---|---|
| Referencia | Vivienda de 10 × 7 m, 70 m², 2 dormitorios, 1 baño: da las cantidades de obra gruesa de la obra de ejemplo |
| Planta | Rectangular, relación 10:7; perímetro editable |
| Columnas | Grilla con luces de hasta 4,2 m |
| Bases | 10 kN/m² por planta y 100 kPa de tensión admisible, lado mínimo 0,80 m |
| Muros interiores | 0,08 ml/m² + 3,2 ml por dormitorio + 4 ml por baño |
| Ventanas | 10,86 % de la superficie |
| Piso neto | 89 % de la superficie (94 % en locales) |
| Steel frame | Una línea portante interior cada 6 m de luz, con 30 % de vanos |

Son proporciones de anteproyecto. No reemplazan el cálculo estructural ni el estudio de suelos, y el asistente lo aclara.

## Steel frame
- Migración `20261221100000_apu_steel_frame.sql`: 10 insumos y 7 APU, con la fuente de cada precio en `pricing_notes`. Rendimientos de mano de obra estimados.
- El asistente ofrece steel frame solo si el catálogo tiene `OF-STF-101`. Sin la migración no aparece.

## Catálogos grandes
`masterTasksService.list` leía los insumos en una sola consulta, con tope de 1000 filas. Con unas 250 tareas copiadas, algunas quedaban sin insumos. Ahora pagina con `selectInChunks`.

## Fuera de alcance
- Wood frame y premoldeado (sin APU).
- Más de dos plantas, sótano, cochera y pileta.
