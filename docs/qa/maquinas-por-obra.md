# QA — Máquinas por obra

Antes de aplicar `20261230120000`: la app no muestra nada nuevo y los totales son iguales. Después, con una empresa de prueba:

1. Obra existente con hormigón: el total del presupuesto es el mismo que antes. En «Máquinas de la obra» todo figura en «La alquilo».
2. Pasar el vibrador a «Es mía»: baja el costo, y baja lo mismo en Presupuesto y en Análisis de costos. En el desglose dice «(propio)».
3. «Del contratista»: queda en $ 0 y no aparece «Sin precio».
4. Destildar «Cobrar el desgaste de lo mío»: lo propio pasa a $ 0.
5. Reportes › Materiales: lo propio y lo del contratista no está en la lista de compras ni en el pedido de cotización.
6. «Mis máquinas»: marcar la hormigonera. Las obras anteriores no cambian. Una obra nueva la trae en «Es mía».
7. Pulidora de pisos: al marcarla pide el precio. Al cargarlo aparece el desgaste.
8. Recargar la página: todo queda guardado. Sin conexión, avisa y vuelve atrás.
9. Obra aprobada: avisa que cambiar algo modifica el costo.
10. Lector: no ve las pantallas. Otra empresa: no ve nada de la primera.
11. Celular (390 px): los tres botones entran y no hay desplazamiento horizontal.
12. Presupuesto › «Máquinas»: abre el panel. El precio de cada opción se ve sin desplazarse dentro del renglón. Al cerrar, el total ya cambió.
13. «Agregar máquina» › Amoladora, 5 días: aparece un ítem «Máquina: Amoladora grande» en el rubro 95 y el total sube lo que decía la pantalla. Agregarla otra vez suma los días al mismo ítem.
14. Andamio: pide cuerpos y meses. «Otra que no está en la lista»: pide nombre y precio por día.
15. «Cambiar» días y «Quitar». Recargar: todo queda igual.
16. Una máquina agregada en «Del contratista» queda en $ 0 y Salud no la marca «sin precio».
