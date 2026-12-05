# Seguridad y datos

La web utiliza datos personales para el acceso al evento y para el boletín. Este documento recoge los controles de ambos flujos y los criterios para futuras funciones, como entradas, pagos y el directorio de asistentes.

## Permisos para agentes

**Permitido**: leer el código, ejecutar `npm run dev|typecheck|build|preview`, `git status|diff|log`, crear o editar archivos del repo dentro de la tarea.

**Requiere aprobación humana**: `git push` (pregunta siempre), fusionar en `staging` o `main`, desplegar en Vercel, borrar ramas, añadir o actualizar dependencias, cambiar `vercel.json`, `.claude/` o el prerender, cualquier cosa con pagos, autenticación o datos personales.

**Prohibido**: leer, escribir o subir `.env*`; poner secretos en el código o en commits; `git push --force` y `rm -rf`; añadir coautores a commits; publicar logos de partners sin contrato o ponentes sin confirmar; registrar datos personales en logs.

Lo que se puede forzar está en `.claude/settings.json` (permisos) y `.claude/hooks/` (bloqueos). El resto depende de estas normas y de la revisión del PR.

## Secretos

- Solo en variables de entorno de Vercel (`vercel env`) o en `.env.local` (ignorado por git). Nunca en el repo.
- Si un secreto llega a un commit: se rota de inmediato. Borrarlo del historial no basta.

## Datos personales (RGPD)

Antes de lanzar cualquier formulario real:
- Política de privacidad publicada y enlazada junto al formulario.
- Pedir solo lo necesario (minimización). Decir para qué y cuánto tiempo se guarda.
- Proveedor con contrato de encargado de tratamiento y datos en la UE si es posible.
- Derecho de acceso y borrado con un proceso definido.
- El directorio de asistentes (WP-07) es opt-in y cada persona controla qué es visible.

### Lista de novedades (WP-17)

- La home envía `POST /api/subscribe/`. El mismo origen, el límite de 2 KB, la casilla de consentimiento y el campo trampa se comprueban en servidor. Neon guarda el correo normalizado, la fecha y la versión del consentimiento. El formulario enlaza la política de privacidad.
- Resend envía un enlace sin correo en la URL. La página `/{lang}/boletin/` exige pulsar el botón, que envía el token por POST a `/api/subscribe/confirm/`. El token es aleatorio, se guarda su SHA-256, caduca a las 48 horas y se consume una vez.
- Un alta confirmada no genera otro correo. Los intentos de envío para una dirección pendiente se reservan en Neon con un mínimo de 24 horas entre ellos, también si Resend falla. Un reenvío sustituye el token previo. La respuesta al alta válida es neutra y la API nunca registra direcciones ni tokens.
- Los registros anteriores a WP-17 quedan sin confirmar y no reciben correos automáticos. Seleccionar solo `confirmed_at is not null` para futuros boletines.
- Cada futuro envío debe incluir `/{lang}/boletin/?baja=<token>`. Se genera con `unsubscribeToken(unsubscribe_id, BETTER_AUTH_SECRET)`. El HMAC se puede volver a calcular con el identificador aleatorio del registro sin guardar otro secreto por suscriptor. La rotación de `BETTER_AUTH_SECRET` invalida los enlaces de baja ya enviados.
- El botón de baja envía `POST /api/subscribe/unsubscribe/` y elimina el registro. Para una solicitud manual verificada en el correo de contacto, normaliza el correo y ejecuta `delete from subscribers where email = $1` con el correo como parámetro, sin pegarlo en el SQL ni registrarlo.
- Antes de publicar, configurar en Vercel Firewall una regla de límite por IP para POST a `/api/subscribe` y sus subrutas, incluidas las variantes con barra final. Revisar el umbral con el equipo y validar en preview, junto con los rewrites de confirmación y baja.
- Vercel debe tener `DATABASE_URL`, `RESEND_API_KEY`, `SENDER_EMAIL` y `BETTER_AUTH_SECRET`. El origen de los enlaces es el dominio público del evento y, en preview, el host de despliegue que proporciona Vercel.

## Acceso y cuenta (`api/auth.ts`, Better Auth + Neon)

- Login con código de 6 cifras por correo (plugin `emailOTP`): caduca a los 10 min, 3 intentos, guardado con hash. La respuesta al pedir código es la misma tenga o no acceso; solo se envía a quien lo tiene.
- Sesión en cookie httpOnly, SameSite=Lax, `Secure` (prefijo `__Secure-`) en previews y producción. Dura 7 días.
- Elegibilidad: `ADMIN_EMAILS` > invitación activa (tabla `invitations`). Sin ninguna, no se crea cuenta ni sesión. El rol se recalcula en cada petición a `/api/auth/me` y `/api/auth/invitations`; si ya no hay acceso, se borran sus sesiones.
- Admin: invitar, revocar, listar. Nadie se cambia el rol ni se revoca a sí mismo. Borrar cuenta elimina usuario, sesiones e invitación.
- Solo se exponen 4 rutas de Better Auth (get-session, sign-out, enviar código, entrar con código); el resto responde 404. Todo POST/PATCH/DELETE exige `Origin` del mismo host.
- Límite de peticiones de Better Auth guardado en la base (IP de `x-real-ip`): 3 por minuto en envío y verificación de código.
- Correos y nombres nunca en logs. Secretos (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`) solo en Vercel.
- El aviso de `/login/` enlaza la política de `/{lang}/privacidad/`. Revisar sus campos pendientes con el equipo antes de publicarla.

## Pagos y entradas (futuro, WP-05/06)

- Nunca procesar tarjetas en nuestro código: pasarela externa (Stripe, Luma…).
- Webhooks verificados por firma e idempotentes.
- QR firmados y de un solo uso, para que no se puedan falsificar.
- Mínimo privilegio en las claves de API; claves de prueba fuera de producción.

## Incidentes

Si se sospecha una filtración: avisar al equipo, rotar credenciales, revisar qué datos se expusieron y, si son personales, valorar la notificación a la AEPD en 72h.
