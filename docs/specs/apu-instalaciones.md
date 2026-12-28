# Catálogo ObraFlow: APU de instalaciones corregidos

## Problema
Al comparar los módulos de instalaciones con el catálogo aparecieron cantidades e insumos que no corresponden.
- **Cable:** las bocas y líneas llevaban menos de tres conductores (fase, neutro o retorno, y tierra) por metro de caño.
- **Desagüe de pileta de cocina:** caño de 50. La guía nacional de instalaciones sanitarias pide 0,060 m; en medida comercial, 63.
- **Gas por termofusión:** usaba accesorios de epoxi.
- **Tablero seccional:** no decía que alcanza para dos circuitos.

## Solución
| Tarea | Antes | Después | Materiales por unidad |
|---|---|---|---|
| OF-ELE-003 Extensión de circuito | 50 m de 2,5 mm² | 54 m | + $ 3.600 |
| OF-ELE-005 Bocas de tomacorriente | 14 m de 2,5 mm² | 18 m | + $ 3.600 |
| OF-ELE-006 Bocas de iluminación | 16 m de 1,5 mm² | 21 m | + $ 3.000 |
| OF-ELE-007 Bocas de toma, luz y llaves | 14 m de 2,5 mm² | 18 m | + $ 3.600 |
| OF-ELE-008 Bocas en tabique | 14 m de 2,5 mm² | 18 m | + $ 3.600 |
| OF-ELE-009 Toma para horno o anafe | 30 m de 4 mm² | 36 m | + $ 8.400 |
| OF-ELE-010 Tomas especiales | 30 m de 4 mm² | 36 m | + $ 8.400 |
| OF-SAN-004 Desagüe de pileta de cocina (ml) | PVC 50 | PVC 63 | + $ 1.050 |
| OF-SAN-202 Cocina completa | 3,15 m de PVC 50 | 3,15 m de PVC 63 | + $ 3.150 |
| OF-GAS-105 Gas por termofusión (ml) | Accesorios de epoxi, $ 5.000 | De termofusión, $ 3.700 | − $ 520 |

OF-ELE-004 cambia solo el texto. No cambian rendimientos ni mano de obra.

- `20261228100000`: catálogo general.
- `20261228100100`: copias de empresas que nadie modificó. No toca sus precios.

Las dos son idempotentes y tienen reversión.

## Fuera de alcance
Las tareas nuevas de instalaciones, los desagües en PP, los diámetros de gas por termofusión y el circuito de 2,5 mm² y 16 A para aire.
