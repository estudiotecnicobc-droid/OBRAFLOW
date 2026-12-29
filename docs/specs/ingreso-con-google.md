# Ingreso y registro con Google

## Comportamiento
- Login muestra el botón oficial de Google en «Ingresar» y «Registrarse», arriba del formulario de email.
- Primer ingreso: la cuenta de Google no trae empresa, así que `CompleteSignup` pide solo el nombre de la empresa (el nombre viene cargado) y llama a `bootstrap_organization`.
- Con un enlace de invitación pasa directo a `InvitationAccept`, sin crear una empresa propia.
- Si ya existía una cuenta con ese email, Supabase vincula las dos y entra a la de siempre.
- Una cuenta con sesión y sin empresa (alta con email que quedó a medias) también llega a `CompleteSignup`; antes volvía a la landing.

## Decisiones
- Google Identity Services en ventana emergente + `signInWithIdToken` con nonce, en lugar de `signInWithOAuth`: no redirige y no depende de la lista de URLs de retorno de Supabase.
- `needsOrganization` usa una consulta que falla en voz alta (`hasOrganization`): un corte de red no lleva a crear una segunda empresa.
- Si el identificador de la empresa ya existe (`organizations_slug_key`), se reintenta con sufijo.
- Sin migraciones.

## Configuración
1. Google Cloud, cliente OAuth «Aplicación web»: proyecto «Gestion de Obras»; origen `https://obraflow.net` (el de la vista previa del PR se quita al publicar); URI de redirección `https://gbewodztwewgrhsoavmg.supabase.co/auth/v1/callback`; aplicación publicada (no «En prueba»).
2. Supabase › Authentication › Google: habilitar y cargar el Client ID. El Client Secret queda vacío: solo lo usa el ingreso por redirección.
3. Vercel: `VITE_GOOGLE_CLIENT_ID` (dato público) y volver a desplegar. Sin la variable, el botón no aparece.

## Riesgo conocido
El registro con email no exige confirmarlo. Alguien puede crear una cuenta con un email ajeno y conservar la contraseña; si el dueño entra después con Google, cae en esa misma cuenta. Se resuelve activando la confirmación de email, que requiere SMTP propio y adaptar `signUp`.

## Reversión
Quitar `VITE_GOOGLE_CLIENT_ID` y volver a desplegar.
