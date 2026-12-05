# QA — Panel de administración F1

Previo: migraciones `20261205100000` (protección de system_role) y `20261205100100` (funciones admin_*) aplicadas en staging, o en producción con backup y OK.

Con la cuenta master_admin:
- [ ] Mis proyectos muestra el botón «Administración»; abre obraflow.net/admin.
- [ ] Dentro de una obra, el menú lateral muestra «Administración» y abre el mismo panel.
- [ ] Entrar directo a obraflow.net/admin (con sesión) abre el panel; sin sesión pide login y después lo abre.
- [ ] Resumen: los números coinciden con una consulta manual en Supabase (usuarios, cuentas, obras sin las de ejemplo, pruebas vencidas).
- [ ] Usuarios: buscar por nombre, email y empresa (con y sin tildes); cada filtro cambia la lista y el contador; ordenar por cada columna; abrir y cerrar la ficha (también con Esc o clic afuera).
- [ ] Cuentas: búsqueda, filtros y orden; las obras de ejemplo aparecen aparte («+1 ej.»).
- [ ] Catálogo general: cambios de 90 días, APU del catálogo y materiales de referencia funcionan como en el panel anterior.
- [ ] Salud: aparecen los registros incompletos (sin perfil).
- [ ] La flecha «Volver» lleva al inicio; el botón Atrás del navegador vuelve y avanza entre panel e inicio.
- [ ] En celular (390 px) las pestañas se desplazan y las tablas tienen scroll horizontal.

Con un usuario común:
- [ ] No ve el botón ni el ítem «Administración».
- [ ] obraflow.net/admin lo lleva al inicio sin mostrar nada del panel.
- [ ] Desde la consola: `supabase.rpc('admin_overview')` devuelve error de permisos.
