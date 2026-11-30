# Auth y cuenta (opción A) · estado

Spec: `docs/superpowers/specs/2026-11-30-auth-cuenta.md`. Rama `feature/auth-cuenta`.

## Hecho (2026-11-30)

- `api/auth.ts`: una función de Vercel (firma `fetch`, como `api/subscribe.ts`). `vercel.json` reescribe `/api/auth/*` a ella.
  - Better Auth 1.7 + plugin `emailOTP`: código de 6 cifras, 10 min, 3 intentos, guardado con hash. Neon con `@neondatabase/serverless` (Pool). Correo con Resend (texto ES + EN).
  - Rutas de Better Auth expuestas (solo estas): `get-session`, `sign-out`, `email-otp/send-verification-otp`, `sign-in/email-otp`. Resto → 404.
  - Rutas propias: `GET|PATCH|DELETE /api/auth/me` (datos, nombre, borrar cuenta) y `GET|POST|DELETE /api/auth/invitations` (solo admin).
  - Acceso: `ADMIN_EMAILS` > invitación activa. Sin acceso no se envía código ni se crea cuenta/sesión (hooks de base de datos). Rol recalculado en cada petición propia; si se pierde el acceso se borran las sesiones.
  - Seguridad: cookie httpOnly + SameSite=Lax + Secure (`__Secure-`) en preview/producción; `Origin` del mismo host en todo lo que no es GET; límite de Better Auth en base (3/min en envío y verificación, IP de `x-real-ip`); sin correos ni nombres en logs.
- `api/_roles.ts` (lógica pura: normalizar correo, resolver rol, validar invitación) + `api/_roles.test.ts` (vitest, 13 pruebas). El guion bajo evita que Vercel los publique como funciones.
- `db/schema.sql` (tablas de Better Auth generadas con su `getMigrations` + `invitations`, idempotente) y `npm run db:migrate` (`scripts/migrate.mjs`).
- Web: `/:lang/login/` y `/:lang/cuenta/` prerenderizadas (`src/components/Auth.tsx`), ES/EN, con aviso de privacidad desplegable junto al correo, región `role="status"` para mensajes, sección de invitaciones solo para admin. `/cuenta` sin sesión redirige a `/login`.
- `docs/security/SECURITY_POLICY.md` actualizado.

## Comprobado

- `npm run typecheck`, `npm run build` (8 páginas × ES/EN) y `npm test` (13/13) pasan.
- Prueba de humo local (no incluida en el repo) contra Postgres en memoria (PGlite) con el handler real: respuesta neutra al pedir código; cuenta creada solo para admin/invitado; código erróneo → 400; 3 fallos → `TOO_MANY_ATTEMPTS`; 4.º envío por IP en un minuto → 429; cookie `HttpOnly; SameSite=Lax` (y `Secure` con `VERCEL_ENV=preview`); origen ajeno o ausente → 403; autoinvitación/autorevocación → 400; revocar deja la sesión sin acceso; rutas no expuestas → 404; barra final admitida; borrar cuenta funciona.
- Páginas vistas a 1440 px (con API simulada). **No** se comprobó a 390 px (el navegador no cambió de tamaño) ni contra Neon/Resend/Vercel reales.

## Variables de entorno (solo nombres)

`DATABASE_URL` (la crea la integración de Neon), `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `SENDER_EMAIL`, `ADMIN_EMAILS` (separados por comas).

## Pasos para una persona

1. **Neon** (región UE, Frankfurt): `vercel integration add neon` desde la raíz del proyecto enlazado, o Dashboard de Vercel → proyecto de la web → Storage → Create Database → Neon → conectar a Production y Preview. Comprobar que aparece `DATABASE_URL` en Settings → Environment Variables.
2. **Resto de variables** (Production y Preview), con `vercel env add <NOMBRE> production` y `vercel env add <NOMBRE> preview` o desde el Dashboard:
   - `BETTER_AUTH_SECRET`: valor aleatorio largo (`openssl rand -base64 32`), distinto en Production y Preview.
   - `RESEND_API_KEY`: clave de Resend con permiso solo de envío.
   - `SENDER_EMAIL`: una dirección del dominio verificado, p. ej. `acceso@tedxuniversidadpolitecnicamadrid.es`.
   - `ADMIN_EMAILS`: correos de las personas admin.
3. **Migración** (una vez por base; se puede repetir): copiar la cadena de conexión de Neon y ejecutar `DATABASE_URL='<cadena>' npm run db:migrate`. Debe imprimir «Esquema aplicado.». Si Preview y Production usan ramas distintas de Neon, repetir con cada cadena.
4. **Probar en una preview**: `git push` de la rama (lo decide una persona) → abrir la URL de la preview → `/es/login/` → correo de `ADMIN_EMAILS` → llega el código → entrar → `/es/cuenta/` muestra rol «Administración». Invitar otro correo como Ponente, entrar con él en otra ventana, revocarlo y recargar su `/es/cuenta/` (debe volver a login). Probar un correo no invitado: mismo mensaje, sin correo. Si la preview tiene Deployment Protection, entrar primero con la cuenta de Vercel.

## Riesgos y pendientes

- Las importaciones entre archivos de `api/` usan extensión `.js` (`./_roles.js`, `../src/data/event.js`); confirmar en la primera preview que la función arranca.
- Pool global de Neon por instancia (marcado `ponytail:` en el código). Si aparecen errores de conexión, cerrar el pool por petición.
- El envío del correo se espera: quien tiene acceso tarda algo más en recibir respuesta (el cuerpo es idéntico). Mejorable con `waitUntil`.
- Al actualizar Better Auth, regenerar las tablas de `db/schema.sql`.
- Política de privacidad completa pendiente (hoy, aviso breve en `/login`).
- Título de la pestaña de login/cuenta compartido entre idiomas («Acceso», «Cuenta»), igual que el resto de páginas.
