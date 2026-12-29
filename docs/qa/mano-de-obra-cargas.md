# QA — Mano de obra (Empresa) y personal de la obra

Regla: **en Empresa se define cuánto cuesta; en la Obra, quién trabaja.** Escala UOCRA CCT 76/75 (dic-2026 a feb-2027, acta del 15/12/2026) y supuestos fijos en `src/features/labor-cost/laborCost.ts`. Sin migraciones: «Usar estos valores en mis oficios» escribe en `labor_categories` (jornal, % de cargas y seguros en 0). La elección de mes, zona y cargas, la asignación oficio → categoría y el último valor aplicado se guardan en el navegador por empresa.

Valores esperados (Zona A, diciembre 2026, con cargas): Of. especializado $17.281 · Oficial $14.785 · Medio oficial $13.662 · Ayudante $12.577 por hora (+116 %). Sin cargas: $7.985 · $6.831 · $6.312 · $5.810.

1. Barra lateral, sección Empresa: «Mano de obra» (ya no «Personal y cuadrillas»). Abre en «Valores UOCRA y cargas» con los valores de arriba.
2. Pestaña «Oficios y cuadrillas»: la lista de siempre, con subpestañas «Oficios» y «Cuadrillas».
3. «Usar estos valores en mis oficios»: cada oficio con su categoría sugerida por el nombre («Oficial albañil» → Oficial, «Ayudante…» → Ayudante; los demás en «No cambiar»), valor tachado y nuevo. Confirmar: en «Oficios» cambian el jornal y el % de cargas, y «Seguros» queda en 0. Al volver, el aviso azul dice qué escala usan los oficios.
4. Con «Sin cargas sociales» y aplicar: % de cargas 0 en los oficios elegidos.
5. Empresa sin oficios: el diálogo ofrece «Crear los 4 oficios».
6. Presupuesto: ya no está la pestaña «Mano de obra». En «Análisis de costos» aparece arriba la línea de la mano de obra con «Ver o cambiar», que lleva a Empresa › Mano de obra. Los análisis recalculan con los jornales nuevos.
7. Obra › «Personal de la obra»: título «Personal de la obra», sin pestañas, sin «Eliminar proyecto»; solo oficios y cuadrillas asignados.
8. Obra › «Ajustes de la obra»: pestañas General y técnico, Financiero y Calendario (sin «Plantel de obra»).
9. Ayuda: novedad del 18-dic y artículo «Mano de obra: valores UOCRA, oficios y cuadrillas» con «Ir a esta pantalla».
10. Celular (375 px) en las dos pestañas de Mano de obra y en el diálogo (tabla con desplazamiento horizontal).
11. Arriba de «Oficios y cuadrillas» y del «Catálogo maestro» ya no están «Guardar cambios» (no guardaba nada: los cambios se guardan solos), «Auditoría BD» ni «Importar Excel»: Importar desde Excel, Importar JSON, Descargar plantilla JSON y Auditoría de la base están en el menú «Más».
12. Después de aplicar `20261218100200_oficios_por_defecto.sql`, las empresas que no tenían oficios reciben los 17 (las que ya tenían alguno no se tocan). Empresa nueva: al registrarse tiene 17 oficios — Oficial Especializado, Oficial, Medio oficial, Ayudante y Ayudante de hormigón con la escala UOCRA dic-2026 y +116 % de cargas; Pintor, Gasista matriculado, Electricista matriculado, Colocador de placa de yeso (durlero), Plomero sanitarista, Ayudante de gremio, Carpintero, Colocador de pisos y revestimientos, Herrero, Techista e impermeabilizador, Vidriero y Técnico en refrigeración con tarifa de gremio sin cargas. Al armar la obra de ejemplo no se duplican.
13. «Personal de la obra» se guarda solo: tocar + tres veces, pasar enseguida a Inicio y volver: sigue en 3. Recargar: sigue en 3. Sin conexión aparece «No se pudo guardar» con «Reintentar».
14. Tocar + y cambiar de obra enseguida: el cambio queda en la obra donde se hizo, no en la otra.
15. «Ajustes de la obra»: cambiar un dato y salir (menú, Cambiar o Cerrar sesión) pregunta «Tenés cambios sin guardar» con Seguir editando, Salir sin guardar y Guardar y salir. Sin cambios, no pregunta.
