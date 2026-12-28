# Fichas técnicas de tareas en la base maestra

## Objetivo
Cada APU frecuente del catálogo general muestra una ficha técnica: esquema propio, descripción, datos técnicos, notas de ejecución, fuente y tareas que comparten la misma ficha.

## Fuente
`scripts/fichas/`: 44 fichas por gremio (esquemas SVG dibujados para ObraFlow; los de construcción en seco con datos del Manual Técnico Durlock). `python3 scripts/fichas/build_migration.py` genera `supabase/migrations/068_fichas_tecnicas_apu.sql`. No editar la migración a mano.

## Datos (migración 068, idempotente)
- `master_tasks.technical_sheet jsonb` (nullable).
- La ficha se carga en 71 APU del catálogo general (`organization_id IS NULL`). Una ficha puede cubrir varios APU (p. ej. revoque grueso + fino interior); cada uno lista los demás en `relacionadas`.
- Los consumos y la mano de obra no van en la ficha: salen del APU.
- APU nuevos, solo donde no había equivalente, con la aclaración de en qué se distinguen de los parecidos:
  - OF-FUN-104 Zapata corrida de hormigón armado (≠ OF-FUN-002 ciclópeo, ≠ OF-FUN-004 viga de fundación).
  - OF-YES-104 Jaharro y enlucido de yeso sobre mampostería.
  - OF-IMP-003 Impermeabilización cementicia de piso de baño (≠ OF-IMP-001 balcones, ≠ OF-CAR-103 carpeta hidrófuga).
  - OF-SAN-128 Boca de agua fría y caliente (alternativa por boca a OF-SAN-001/002 por ml; usar una u otra).
- Insumo nuevo OF-M-ICB (impermeabilizante cementicio bicomponente, precio estimado a verificar).
- No toca APU de empresas: las copias toman la ficha del catálogo general por código.

## Interfaz
- `services/technicalSheetService.ts`: lee la ficha del APU; si no tiene, la del catálogo general con el mismo código. Sin la migración aplicada devuelve `null`.
- `TechnicalSheetSection` dentro de `APUTechnicalReportDrawer` (botón "Ver ficha técnica" de la base de tareas). El esquema se muestra con `<img>` (data URI), así que no ejecuta contenido aunque una empresa edite su copia.

## Detalles constructivos, tanda 1 (diciembre 2026)
- `scripts/detalles/build.py` genera los cortes, las vistas 3D (`public/catalogo/fichas/3d`), los datos de `fichas.json` y la migración `20261226120100_fichas_detalles_constructivos.sql`. No editar esos archivos a mano.
- Diez fichas con errores constructivos corregidos (CUB-MEM, CUB-CHA, CUB-TEJ, HA-LOS, HA-ZAP, HA-COL, HA-ENC, MAM-COM15, MAM-HUE12, MAM-CAP) y cinco nuevas: HA-EPS (OF-EST-208), HA-BAS (OF-FUN-005), MAM-POR (OF-MAM-107), MAM-COM30 (OF-MAM-102) y MAM-POR18, el encuentro del muro portante con la viga y el piso (OF-FUN-004).
- `technical_sheet.esquema3d`: ruta del SVG 3D. El servicio solo acepta archivos de `/catalogo/fichas/3d/`. Las fichas con 3D muestran el selector «Corte / 3D».
- `20261226120000_catalogo_detalles_constructivos.sql` suma OF-TAB-201, OF-CAR-204 y OF-CUB-213 con insumos existentes. Los rendimientos de las dos primeras son estimados, a validar.
- El corte y el 3D de la búsqueda de tareas salen de `public/`: cambian con el deploy. Los de «Ver ficha técnica» cambian al aplicar la migración.
- Asistente de inicio: las opciones de sistema constructivo muestran «Ver detalle». El vínculo opción → ficha está en `src/features/startWizard/optionDetail.ts`, con una nota cuando el detalle difiere de lo que carga el presupuesto. No cambia cálculos.

## Detalles de wood frame (diciembre 2026)
- `scripts/detalles/build_wood_frame.py` genera diez detalles en corte y 3D (WF-BAS, WF-PAN, WF-ESQ, WF-TAB, WF-VEN, WF-ENT, WF-TEC, WF-HUM, WF-BAN, WF-BPA), sus datos en `fichas.json` y la migración `20261226140000_fichas_wood_frame.sql`. No editar esos archivos a mano.
- Dos se ven hoy, en las tareas que ya existen: WF-PAN en OF-EST-228 y WF-ENT en OF-EST-211. Las otras ocho esperan las tareas del módulo wood frame.
- La migración va después de `20261226130000_corregir_apu_madera.sql`: el dibujo muestra los insumos que esa migración corrige.
- El Código de Edificación de CABA pide materiales incombustibles en estructura y muros (art. 3.9.9.1 inc. d): las diez fichas avisan, como primera nota, que el sistema no está aceptado ahí.
