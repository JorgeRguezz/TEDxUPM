# Auth y cuenta (opción A) · especificación

Decisión de Hammad (2026-11-30): backend dentro del proyecto y repo originales. Web Vite en la raíz + funciones de Vercel en `api/`. Sin apps ni proyectos Vercel aparte.

## Stack
- Funciones Vercel (Node) en `api/` con firma Web `fetch(request)` como `api/subscribe.ts`.
- Postgres Neon (Vercel Marketplace; variable `DATABASE_URL`). Acceso con el driver `@neondatabase/serverless`.
- Better Auth con su plugin de código por email (`emailOTP`): código de 6–8 dígitos, caduca a los 10 min, límite de intentos. Sesión en cookie httpOnly, Secure en producción, SameSite=Lax, mismo dominio.
- Resend (`RESEND_API_KEY`, `SENDER_EMAIL`, dominio tedxuniversidadpolitecnicamadrid.es ya verificado).

## Reglas
- Solo puede entrar quien está en `ADMIN_EMAILS` o tiene una invitación activa (tabla `invitations`). El envío del código responde igual exista o no la cuenta.
- Roles: attendee, speaker, staff, admin. El rol se recalcula en cada petición protegida (ADMIN_EMAILS > invitación activa).
- Emails normalizados (trim + minúsculas). Nunca datos personales en logs.
- Admin: invitar (email, rol, nombre opcional), revocar, listar. No puede quitarse el rol ni revocarse a sí mismo.
- Cuenta: ver y editar nombre; cerrar sesión; borrar cuenta (RGPD).

## Web
- Páginas `/:lang/login/` (pedir código, introducirlo) y `/:lang/cuenta/` (datos, salir, borrar), ES/EN, estilo de la web, accesibles. Añadirlas al prerender. `/cuenta` redirige a login sin sesión.
- Enlace «Política de privacidad» junto al email.

## Fuera de alcance
Pagos (WP-05), QR, directorio, feed: después.
