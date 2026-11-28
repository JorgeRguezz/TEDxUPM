# Endurecimiento F-02…F-08 + despliegue de `app/` · plan y traspaso

> **Para quien continúe (Claude, Cursor, otro agente):** lee primero `CLAUDE.md` (reglas: nunca `Co-Authored-By`/`Claude-Session`, nunca leer `.env*`, mínimo código, push/merge solo con visto bueno humano). Este archivo es el estado vivo: marca `[x]` al terminar cada paso y añade una línea en «Registro».

**Rama:** `fix/security-hardening` (sale de `origin/dev`). Flujo: PR → `dev` → `staging` → `main` (ver `docs/workflows/GIT_WORKFLOW.md`).
**Origen:** auditoría AppSec del 2026-11-28 (resumen en la sección F de abajo). Decisión de Hammad: hacer F-02 a F-08 y desplegar `app/` **sin migrar cuentas** (Convex y Resend actuales).
**Comprobación de cada tarea:** en `app/`: `npm run typecheck && npm test && npm run build`, y `npx convex dev --once`; en la raíz: `npm run typecheck && npm run build`.

## Hallazgos (de la auditoría)
- **F-02** Salir de `ADMIN_EMAILS` no quita admin; sesiones de 30 días.
- **F-03** El componente Resend guarda los emails enviados para siempre.
- **F-04** `/login` sin aviso de privacidad.
- **F-05** La elegibilidad solo se recalcula al entrar.
- **F-06** Sin cabeceras de seguridad (`app/next.config.ts`).
- **F-07** `setEventWindow` acepta NaN/Infinity.
- **F-08** Sin registro de acciones de admin.
- **Bug de la captura:** tras «Salir», `users.me` se ejecuta sin sesión y lanza `UNAUTHENTICATED` (overlay de Next en dev).

## Diseño (mínimo)
- **Una sola fuente de verdad del acceso:** `syncAccess(ctx, email)` en `app/convex/lib/eligibility.ts` recalcula `resolveEligibility` y aplica al usuario de ese email `{ role, status: "active" }` o `{ status: "revoked" }`; devuelve la elegibilidad. La usan `users.onSignIn` (siempre, no solo en el primer login), `invitations.create` (sustituye `applyToUser`) e `invitations.revoke` (sustituye su lógica propia; con entrada pagada queda `attendee`, sin nada queda `revoked`). WP-05 la llamará al cambiar un ticket.
- **`users.setRole` se elimina:** el rol lo da la invitación (`invitations.create` con otro rol). Así no hay dos fuentes que se pisen. Se borran sus tests; se mantienen `SELF_ROLE_CHANGE` (en `create`) y `SELF_REVOKE`.
- **Sesiones:** `setupConvexAuth({ component, sessionMaxLifetimeSeconds: 7*24*3600, refreshInactivityTimeoutSeconds: 24*3600 })`.
- **F-03:** `app/convex/crons.ts` diario: `components.resend.lib.cleanupOldEmails` con `olderThan: 72h` (en ms; comprobar unidad en `node_modules/@convex-dev/resend`) y `cleanupAbandonedEmails` igual.
- **F-07:** `Number.isFinite` en ambos extremos → `INVALID_WINDOW`.
- **F-08:** tabla `auditLog { actorId: Id<"users">, action: "invite" | "revoke" | "setEventWindow", target?: string, at: number }` (target = id de invitación/usuario, nunca email). Escriben `invitations.create`, `invitations.revoke`, `settings.setEventWindow`. Consulta `auditLog.list` (adminQuery, últimas 200).
- **F-04:** página pública `/privacidad` (texto de abajo, marcado «pendiente de revisión del equipo») y enlace junto al campo email de `/login`; añadir `/privacidad` a `isPublic` en `src/proxy.ts`.
- **F-06:** `next.config.ts`: `poweredByHeader: false` y `headers()` para `/:path*` con `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`. CSP de scripts con nonces: aplazada a WP-11 (`ponytail:` en el archivo).
- **Bug:** `src/app/page.tsx`: `const { isAuthenticated } = useConvexAuth(); useQuery(api.users.me, isAuthenticated ? {} : "skip")`.

### Texto de `/privacidad` (borrador, revisar con el equipo)
Responsable: equipo organizador de TEDxUniversidad Politecnica Madrid (contacto tedxupm@upm.es). Finalidad: darte acceso a la plataforma de asistentes. Datos: tu email (y el nombre si te invitamos). Encargados: Convex (base de datos, UE) y Resend (envío del enlace). Conservación: el registro de envío del email se borra a las 72 h; tu cuenta se conserva mientras exista la plataforma y puedes pedir su baja en cualquier momento. Derechos: acceso, rectificación, supresión y oposición escribiendo a tedxupm@upm.es; también puedes reclamar ante la AEPD.

## Tareas
- [x] **A. Convex** (F-02, F-03, F-05, F-07, F-08): `lib/eligibility.ts` (`syncAccess`), `users.ts`, `invitations.ts`, `settings.ts`, `auth.ts`, `crons.ts`, `auditLog.ts`, `schema.ts`. Tests (escribir primero): quitar de `ADMIN_EMAILS` y volver a entrar → rol de su invitación o `NOT_ELIGIBLE`; ticket pasado a `refunded` + `syncAccess` → `revoked`; revoke con ticket → `attendee`; `setEventWindow(NaN, 1)` → `INVALID_WINDOW`; `create`/`revoke` escriben `auditLog` sin email.
- [x] **B. Next.js** (F-04, F-06, bug): `next.config.ts`, `src/app/page.tsx`, `src/app/privacidad/page.tsx`, `src/app/login/page.tsx`, `src/proxy.ts`. Verificar con `npm run build` y `curl -sI localhost:3000/login` (cabeceras) con `npm run start`.
- [x] **C. Docs:** `docs/security/SECURITY_POLICY.md` (sesiones 7 d / 24 h, limpieza 72 h, auditLog, setRole eliminado) y `docs/architecture/SYSTEM.md`.
- [x] **D. Revisión:** code-reviewer por tarea + `security-auditor` final (protocolo completo).
- [ ] **E. Despliegue `app/`** (necesita a Hammad: cuentas y permisos):
  1. Convex producción: en el panel de Convex del proyecto, crear el despliegue *production* y una **Production Deploy Key**.
  2. Variables de producción: `npx convex env set --prod SITE_URL https://<url-de-la-app>` · `SENDER_EMAIL` · `RESEND_API_KEY` · `ADMIN_EMAILS` (y `CAPACITY` si aplica).
  3. Vercel: nuevo proyecto desde el mismo repo con **Root Directory `app`**, framework Next.js, Build Command `npx convex deploy --cmd 'npm run build'`, variable `CONVEX_DEPLOY_KEY` (Production). Rama de producción `main`.
  4. Tras el primer deploy, poner la URL real en `SITE_URL` (paso 2) y redeploy. Probar login en producción.

## Registro
- 2026-11-28 · Plan creado. Limpieza de ramas hecha (borradas en remoto `feature/partners`, `feature/colabora-empresas`; `feature/backend` ya no existía).
- 2026-11-28 · Tarea B hecha (cabeceras, /privacidad, fix users.me sin sesión). typecheck y build OK; curl confirma cabeceras y sin x-powered-by.
- 2026-11-28 · `02ff433` · Tarea A: `syncAccess` en cada login/create/revoke, `setRole` eliminado, sesiones 7 d / 24 h, cron diario Resend 72 h (vía `internalMutation`: los crons no aceptan funciones de componente), `INVALID_WINDOW` con NaN/Infinity, tabla `auditLog` + `auditLog.list`. 31 tests OK, typecheck/build OK, `convex dev --once` OK.
- 2026-11-28 · Revisión A+B: 1 Important — onSignIn lanza NOT_ELIGIBLE y deshace el revoked de syncAccess; admin quitado de ADMIN_EMAILS conserva sesión admin hasta 7 d. Arreglo decidido: getCurrentUser recalcula resolveEligibility en cada llamada (sin elegibilidad → REVOKED; rol efectivo = el de la elegibilidad). Cierra F-02 y F-05. Pendiente de aplicar junto con lo que diga la re-auditoría.
- 2026-11-28 · `adc2d13` · Fix de revisión: `getCurrentUser` recalcula la elegibilidad en cada llamada (sin ella → `REVOKED`; rol efectivo = el de la elegibilidad), `revoke` de un email de `ADMIN_EMAILS` → `ENV_ADMIN` y auditLog con el id del usuario, `SITE_URL` obligatoria. Tarea C: `SECURITY_POLICY.md` y `SYSTEM.md` al día. 35 tests, typecheck/build (app y raíz) y `convex dev --once` OK.
- 2026-11-28 · Ola de arreglos hecha (adc2d13 código, fd9f1cf docs): acceso recalculado en cada llamada, ENV_ADMIN, SITE_URL obligatoria. 35/35 tests. **Pendiente: re-revisión del rango 7d46d64..fd9f1cf** (si la sesión de Claude terminó sin resultado, repetirla con el agente `code-reviewer`). Luego PR `fix/security-hardening → dev → staging → main` y tarea E (despliegue).

## Para quien siga (Cursor / otro agente)
1. Si la re-revisión no está registrada arriba: revisar `git diff 7d46d64..fd9f1cf` (código en `app/convex`, docs) y corregir lo Critical/Important.
2. Desplegar según la tarea E. `SITE_URL` sin barra final. `CONVEX_DEPLOY_KEY` solo en Production de Vercel.
3. UI (Abril): las páginas de `app/src/app` son esqueletos sin estilo; la lógica de auth está en `app/convex` y en los hooks ya usados en `login/page.tsx` y `sign-in-with-link/page.tsx`. Diseño: `docs/design/DESIGN.md`. No tocar `app/convex` sin revisión.
4. Siguientes WP listos: WP-11 (feed), WP-17 (newsletter/Resend). WP-05 bloqueado por elegir pasarela.
- 2026-11-28 · Re-revisión 7d46d64..fd9f1cf: los 4 arreglos ADDRESSED, sin roturas nuevas. Rama lista para PR. Siguiente: push + PRs y tarea E.
