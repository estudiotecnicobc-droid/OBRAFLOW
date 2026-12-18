# QA — Presupuesto › Mano de obra (cargas sociales opcionales)

Primera versión solo de pantalla: escala UOCRA CCT 76/75 (dic-2026 a feb-2027, acta del 15/12/2026) y supuestos fijos en `src/features/labor-cost/laborCost.ts`. Sin migraciones. La elección de mes, zona y cargas se guarda en el navegador por obra.

Valores esperados (Zona A, diciembre 2026, con cargas): Of. especializado $17.281 · Oficial $14.785 · Medio oficial $13.662 · Ayudante $12.577 por hora. Sin cargas: $7.985 · $6.831 · $6.312 · $5.810.

1. Presupuesto → pestaña «Mano de obra» (sin número de paso). Se ven las cuatro tarjetas con los valores de arriba.
2. «Sin cargas sociales»: tarjetas con «Solo salario», aviso naranja con el texto de reclamos y ART; las casillas quedan grises y destildadas.
3. «Elegir cuáles»: se habilitan las casillas; destildar «Aportes…» baja la columna «Aportes y ART» y aparece el aviso corto.
4. Cambiar a enero y febrero 2027 y a Zona B/C/C Austral: cambian los salarios.
5. Recargar la página: se mantienen mes, zona y cargas de esa obra.
6. Composición: tocar cada categoría; la barra y la leyenda suman el total de la tarjeta.
7. «Ver cómo se calcula» abre y cierra los supuestos.
8. Celular (375 px): tarjetas en una columna, tabla con desplazamiento horizontal, selector de cargas que se acomoda.
9. Usuario sin rol admin ni project_manager: no ve Presupuesto (igual que hoy).
