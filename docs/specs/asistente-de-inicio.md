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

## Imágenes y ayuda para quien no es del rubro

- `public/catalogo/asistente/*.webp`: 88 imágenes (600 × 400) generadas con IA (GPT y Gemini) a partir del pedido `claude/prompt-imagenes-asistente.md` del proyecto. Nombre: `<campo>-<valor>`, `medida-<nombre>`, `obra-<tipo>` y `trabajo-<plantilla>`.
- `optionImage.ts`: qué imagen le toca a cada opción, medida, tipo de obra y trabajo puntual. Una opción nueva en `obraModel.ts` necesita su imagen; lo controla `optionImage.test.ts`, que también avisa si sobra o falta un archivo.
- `plainHelp.ts`: qué es cada opción y cada campo difícil, en una línea.
- Son ilustrativas: no representan detalles constructivos ni conexiones reales.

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

## Reforma integral
- `reformTemplate.ts` suma las tareas propias de una reforma; `refurbish` devuelve también `quantities`, que corrige o pone en 0 las tareas de las plantillas a las que reemplazan. Nunca van las dos.
- Retiros: tabique según su material (OF-DEM-201, 202 o OF-DMT-017) y piso según el actual (OF-DEM-007, 205 o 206). El piso de los locales húmedos se toma siempre como de piezas. OF-DEM-006 y 008 solo si se rehace el contrapiso.
- Escombros, macizo por 1,5: tabique 0,15 m (placa de yeso, 0,03 m), piso 0,05 m (0,12 m con contrapiso), vano común 0,28 m³, vano portante 0,95 m³.
- Vano tapado: 1,60 m², revocado y pintado de los dos lados.
- Lo que compra el cliente (ventanas, revestimiento, split) o se aprovecha (caños y tablero eléctricos) reemplaza a la provisión.
- Las demás reparaciones van sin marcar, con cantidad 1, en «Mostrar también lo que no va».
- Las opciones nuevas reutilizan imágenes ya cargadas (`SAME` en `optionImage.ts`).

## Steel frame
- Migración `20261221100000_apu_steel_frame.sql`: 10 insumos y 7 APU, con la fuente de cada precio en `pricing_notes`. Rendimientos de mano de obra estimados.
- El asistente ofrece steel frame solo si el catálogo tiene `OF-STF-101`. Sin la migración no aparece.

## Catálogos grandes
`masterTasksService.list` leía los insumos en una sola consulta, con tope de 1000 filas. Con unas 250 tareas copiadas, algunas quedaban sin insumos. Ahora pagina con `selectInChunks`.

## Fuera de alcance
- Wood frame y premoldeado (sin APU).
- Más de dos plantas, sótano, cochera y pileta.
