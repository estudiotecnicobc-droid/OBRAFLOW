# QA — Protección de system_role

- [ ] Backup de producción hecho antes de aplicar la migración.
- [ ] Aplicar la migración en staging (o en producción con OK): sin errores; aplicarla dos veces tampoco da error.
- [ ] `select system_role, count(*) from profiles group by 1` → un solo master_admin (igual que antes).
- [ ] Registrar un usuario nuevo con empresa: se crea su perfil y su empresa como siempre.
- [ ] Aceptar una invitación con un usuario nuevo: entra a la empresa que lo invitó.
- [ ] Con la cuenta master_admin: el panel de administración y la edición del catálogo general siguen funcionando.
- [ ] Con un usuario común, desde la consola del navegador: `supabase.from('profiles').update({ system_role: 'master_admin' }).eq('id', <su id>)` devuelve error de permisos.
