# QA — Invitaciones con email obligatorio

Migración `20261218120000_invitaciones_email_obligatorio` · rollback en `supabase/rollback/20261218120000_revertir_invitaciones_email.sql`.

## Automático (CI, job «Aislamiento RLS» › Invitaciones)
- Invitación sin email o con email inválido → rechazada por la base.
- Otra cuenta con el enlace → `email_mismatch`, no queda como miembro.
- Cuenta del email invitado sin confirmar → `email_unconfirmed`.
- Destinatario (con otras mayúsculas) → acepta y queda con el rol de la invitación; segundo uso → `already_used`.
- Vencida → `expired`. Sin sesión → `not_authenticated`. `anon` no ejecuta ninguna de las dos funciones.
- Prueba de mutación: con la función anterior, el caso del intruso falla (entraba a la empresa).

## Manual (vista previa)
1. Empresa › Usuarios › Invitar: sin email el botón «Generar link» queda deshabilitado; con email aparece «Link para …».
2. Abrir el link con otra cuenta: aviso «Estás conectado como … y la invitación es para …», «Aceptar» deshabilitado, botón para cerrar sesión.
3. Cerrar sesión desde ese aviso: vuelve al login con la invitación; entrar con la cuenta invitada y aceptar.
