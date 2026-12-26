# Test para redes (obraflow.net/test)

Página pública a la que llegan los anuncios y publicaciones. Parte de un problema, distingue el rol y las decisiones de la persona, le da un resultado con soluciones y la lleva al alta o a la demo.

## Decisiones
- Página propia (`pages/test-de-obra.html`), fuera de la aplicación: pesa unos 9 KB comprimidos contra 1,36 MB del bundle principal, y tiene su propia imagen y texto al compartir. `/test` se resuelve en `vercel.json`.
- Preguntas, puntajes y textos en `src/features/quiz/quiz.ts`. Cada situación suma 0 a 3 a su área y el problema elegido suma 2 y desempata; con 2 puntos o menos en total, «Trabajás ordenado».
- El resultado no pide datos. El contacto es opcional, después del resultado, con casilla sin marcar.
- **En obraflow.net el contacto está apagado** hasta completar la política de privacidad. Se enciende con `VITE_TEST_CONTACTO=1` en Vercel. En vistas previas y local se ve siempre.
- «Probarlo con mi obra» abre el alta directo (`/?registro=1`).

## Datos (`20261226100000_test_redes`)
- `quiz_responses`: rol, perfil, respuestas, utm y si tocó un enlace al sitio. Sin nombre, IP ni navegador.
- `quiz_contacts`: mail o WhatsApp y texto del consentimiento, aparte para poder borrarlo sin perder la estadística.
- `anon` solo ejecuta `save_quiz_response`, `mark_quiz_click` y `save_quiz_contact`; lee solo `master_admin`. Tope de 3.000 respuestas y 300 contactos por hora.
- Sin la migración el test funciona igual, pero no guarda nada.

## Pendiente
Pantalla en /admin, aviso cuando entra un contacto y plazo de conservación.
