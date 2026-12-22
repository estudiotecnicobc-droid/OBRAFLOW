# Catálogo ObraFlow: tres APU con el insumo equivocado

## Problema
La carga inicial usó dos veces el mismo código de insumo y el segundo pisó al primero. `OF-M-PPL` pasó de puerta placa a pintura para piletas, y `OF-M-CAN`, de canaleta a canilla. «Cajas de pase» apuntaba a `OF-M-CPA`, que es césped en panes. Se compararon todas las cargas del catálogo y no hay otros códigos pisados en uso.

## Solución
Migración `20261222130000_corregir_insumos_apu.sql`, idempotente y con reversión: crea tres insumos con código propio y los pone en su APU con la misma cantidad.

| Tarea | Insumo que tenía | Insumo correcto | Costo directo antes | Después |
|---|---|---|---|---|
| OF-ABE-004 Puerta placa con marco (u) | Pintura para piletas | Puerta placa con marco 80 cm, $ 216.200 | $ 171.471 | $ 362.671 |
| OF-CUB-016 Canaleta y bajada pluvial (ml) | Canilla de servicio | Canaleta de chapa galvanizada, $ 9.400 | $ 44.348 | $ 27.968 |
| OF-ELE-107 Cajas de pase (u) | Césped en panes | Caja de pase 10 x 10 cm, $ 5.000 | $ 9.000 | $ 8.000 |

## Copias de empresas
`clone_master_task_to_org` devuelve la copia existente, así que la corrección general no les llega. `20261222130100_corregir_insumos_apu_empresas.sql` corrige solo las copias idénticas al original: mismos nombre, unidad, rendimiento, insumos y cantidades, sin composición editada y con el insumo equivocado al precio de origen. El insumo anterior queda en el catálogo de la empresa, sin usar.

## Fuera de alcance
- Las copias que la empresa modificó.
- Los presupuestos cargados: guardan sus propios insumos y no cambian. El reporte de explosión de una obra que no es la abierta sí lee el catálogo de la empresa y va a mostrar el insumo correcto.
