# WP-09 + WP-10 · Base del backend, login por email y roles · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una app `app/` (Next.js + Convex) donde solo quien tiene entrada, invitación o está en `ADMIN_EMAILS` puede entrar con un enlace mágico por email, y cada función del backend comprueba el rol (`attendee | speaker | staff | admin`) y la ventana del evento.

**Architecture:** `app/` es un proyecto aparte de la web pública (que no se toca), con su propio `package.json`. El backend es Convex con tres componentes: `auth` (núcleo de `@convex-dev/auth` 2.x), `authEmail` (enlaces mágicos) y `resend` (envío). La elegibilidad se comprueba en el callback `onSignIn`. Los permisos son envoltorios `customQuery`/`customMutation` de `convex-helpers`, adaptados de HackSpain. Next.js solo aporta la sesión en cookies `httpOnly`, el `proxy.ts` y dos páginas mínimas sin diseño.

**Tech Stack:** Next.js 16.4 (App Router), React 19, TypeScript strict, Convex 1.51, `@convex-dev/auth` 2.1, `@convex-dev/resend`, `convex-helpers`, `vitest` + `convex-test` + `@edge-runtime/vm`.

**Spec:** `docs/superpowers/specs/2026-11-28-backend-design.md` (secciones Roles, Login, RGPD, Pruebas) · `docs/prds/WP-09-base-backend.md` · `docs/prds/WP-10-login-roles.md`

## Global Constraints

- Nombre público siempre «TEDxUniversidad Politecnica Madrid».
- No tocar la web pública (`src/`, `api/`, `vite.config.ts`, `vercel.json` raíz) ni `src/legacy/`.
- Rama `feature/backend`. Commit solo cuando una persona lo pida. **Nunca** `Co-Authored-By:` ni `Claude-Session:`.
- `npm install` y cualquier comando `vercel` requieren aprobación humana (`.claude/settings.json`).
- Nunca leer ni escribir `.env*`. Los secretos se configuran con `npx convex env set` o `vercel env`, y los ejecuta la persona.
- Convex en región UE.
- Ningún log con email, nombre ni token.
- Toda función pública de Convex pasa por un envoltorio de permisos, salvo las que exporta la librería de auth (`sendEmailMagicLink`, `signInWithEmailMagicLink`, `signOut`, `refreshSession`, `isAuthenticated`).
- Dependencias nuevas, solo las de "Tech Stack". Cualquier otra se justifica en el PR.
- Antes de cerrar: `npm run typecheck`, `npm test` y `npm run build` en `app/`, más `npm run typecheck` y `npm run build` en la raíz (la web pública sigue compilando).

## Review Focus

1. **Email ajeno a la lista:** una persona sin entrada ni invitación pide un enlace y lo abre. Se espera que el envío responda `success: true` (como a cualquiera) y que `signInWithEmailMagicLink` falle con `NOT_ELIGIBLE`, sin dejar ningún usuario en `users`. Test en Task 2.
2. **Mayúsculas y espacios en el email:** `  Ana@UPM.es ` en la invitación y `ana@upm.es` en el login son la misma persona. Test en Task 2.
3. **Invitación revocada con sesión abierta:** la siguiente llamada protegida falla con `REVOKED`. Test en Task 4.
4. **Un admin se quita su propio rol:** `setRole` lo rechaza con `SELF_ROLE_CHANGE`. Así nunca puede quedar el sistema sin admin, porque nadie puede degradar al último. Test en Task 4.
5. **Ventana del evento mal formada:** `startsAt >= endsAt` se rechaza, y sin ventana no hay restricción. Test en Task 3.

---

## Estructura de archivos

```
app/
  package.json, tsconfig.json, next.config.ts, vitest.config.ts, .gitignore
  convex/
    convex.config.ts      componentes auth, authEmail, resend + env tipado
    schema.ts             users, invitations, tickets, settings
    auth.config.ts        convexAuthProvider()
    auth.ts               setupConvexAuth + setupEmailMagicLink + exports
    users.ts              createUser, onSignIn (internal) · me (authedQuery) · setRole (adminMutation)
    invitations.ts        create, revoke, list (adminMutation/adminQuery)
    settings.ts           setEventWindow (adminMutation), eventWindow (authedQuery)
    lib/roles.ts          tipos de rol + atLeast()   (puro)
    lib/email.ts          normalizeEmail, isEmail     (puro)
    lib/eligibility.ts    resolveEligibility(ctx, email)
    lib/access.ts         getCurrentUser, requireRole, requireEventOpen
    lib/functions.ts      authedQuery/Mutation, staffQuery/Mutation, adminQuery/Mutation, eventMutation
    test/setup.ts         newTest(), signInAs(t, email)
    *.test.ts             junto a cada módulo
  src/
    proxy.ts
    lib/serverAuth.ts, lib/convexAuth.tsx
    app/layout.tsx, app/page.tsx, app/login/page.tsx, app/sign-in-with-link/page.tsx
    app/auth/signin/route.ts, app/auth/refresh/route.ts, app/auth/signout/route.ts
THIRD_PARTY_NOTICES.md (raíz)   aviso MIT de HackSpain por el código adaptado
```

---

### Task 1: Esqueleto `app/` con Convex y tests funcionando (WP-09)

**Files:**
- Create: `app/package.json`, `app/tsconfig.json`, `app/next.config.ts`, `app/vitest.config.ts`, `app/.gitignore`, `app/convex/convex.config.ts`, `app/convex/schema.ts`, `app/convex/lib/email.ts`, `app/convex/lib/roles.ts`
- Test: `app/convex/lib/email.test.ts`, `app/convex/lib/roles.test.ts`

**Interfaces:**
- Produces: `normalizeEmail(raw: string): string` (trim + minúsculas). `isEmail(value: string): boolean` (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/` y ≤ 254). `type Role = "attendee" | "speaker" | "staff" | "admin"`. `roleValidator`. `atLeast(role: Role, min: Role): boolean` con rangos `attendee=0, speaker=0, staff=1, admin=2`.
- Produces (schema):
  - `users { email?: string, name?: string, role: Role, status: "active" | "revoked", createdAt: number }` con índices `by_email`, `by_role`.
  - `invitations { email: string, role: Role, name?: string, status: "active" | "revoked", invitedBy: Id<"users"> | null, createdAt: number }` con índice `by_email`.
  - `tickets { email: string, status: "paid" | "refunded", createdAt: number }` con índice `by_email`. WP-05 añadirá campos.
  - `settings { key: "event", startsAt?: number, endsAt?: number }` con índice `by_key`.

- [ ] **Step 1: Pedir aprobación y crear el proyecto.** Desde `app/`: `npm init -y`, y luego `npm i next@16.4 react@19 react-dom@19 convex@1.51 @convex-dev/auth@2.1 @convex-dev/resend convex-helpers` y `npm i -D typescript @types/node @types/react @types/react-dom vitest convex-test @edge-runtime/vm`. Scripts: `dev` (`next dev --port 3000`), `build` (`next build`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `convex:dev` (`convex dev`).
- [ ] **Step 2: Configuración.** `tsconfig` strict con `allowImportingTsExtensions` (lo exigen los helpers de test de `@convex-dev/auth`) y alias `@/*` → `src/*`. `vitest.config.ts` con `environment: "edge-runtime"` y `server.deps.inline: ["convex-test", "@convex-dev/auth"]`. `convex.config.ts` como en la spec: `defineApp({ env: { RESEND_API_KEY: v.string(), SENDER_EMAIL: v.string(), SITE_URL: v.optional(v.string()), ADMIN_EMAILS: v.optional(v.string()), CAPACITY: v.optional(v.string()) } })` con `app.use(auth)`, `app.use(authEmail)` y `app.use(resend)`. El schema es el de Interfaces.
- [ ] **Step 3: Escribir los tests puros que fallan.**

```ts
test("normalizeEmail", () => expect(normalizeEmail("  Ana@UPM.es ")).toBe("ana@upm.es"));
test("isEmail", () => { expect(isEmail("a@b.es")).toBe(true); expect(isEmail("a@b")).toBe(false); expect(isEmail("a".repeat(250) + "@b.es")).toBe(false); });
test("atLeast", () => {
  expect(atLeast("admin", "staff")).toBe(true);
  expect(atLeast("staff", "admin")).toBe(false);
  expect(atLeast("speaker", "attendee")).toBe(true);
  expect(atLeast("speaker", "staff")).toBe(false);
});
```

- [ ] **Step 4:** `npm test` debe dar FAIL (módulos inexistentes).
- [ ] **Step 5: Implementar** `lib/email.ts` y `lib/roles.ts`.
- [ ] **Step 6:** `npm test` debe dar PASS, y `npm run typecheck` también.
- [ ] **Step 7: Paso humano. Crear el despliegue de desarrollo en la UE.** Hammad ejecuta `! cd app && npx convex dev --once --configure new` (elige región UE), y luego `npx convex env set SITE_URL http://localhost:3000`, `SENDER_EMAIL onboarding@resend.dev` (válido hasta que WP-17 verifique el dominio), `RESEND_API_KEY <clave de Resend>` y `ADMIN_EMAILS <su email>`. Se espera que `npx convex dev --once` despliegue sin errores.
- [ ] **Step 8: Commit** (si se ha pedido): `git add app && git commit -m "Add app/ skeleton with Convex and tests"`.

### Task 2: Login con enlace mágico y elegibilidad (WP-10)

**Files:**
- Create: `app/convex/auth.config.ts`, `app/convex/auth.ts`, `app/convex/users.ts`, `app/convex/lib/eligibility.ts`, `app/convex/test/setup.ts`
- Test: `app/convex/auth.test.ts`

**Interfaces:**
- Consumes: `normalizeEmail`, `Role` y el schema de Task 1.
- Produces:
  - `resolveEligibility(ctx: QueryCtx | MutationCtx, email: string): Promise<{ role: Role; name?: string } | null>`. Orden: el email está en `ADMIN_EMAILS` (separados por comas, normalizados) → `admin`; invitación `active` → su rol y nombre; ticket `paid` → `attendee`; si nada de lo anterior, `null`.
  - `internal.users.createUser`: inserta `{ role: "attendee", status: "active", createdAt }` y devuelve `Id<"users">`.
  - `internal.users.onSignIn({ method, userId })`: lee el email con `ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId })`. Si `resolveEligibility` da `null`, lanza `ConvexError({ code: "NOT_ELIGIBLE" })`. Si el usuario no tenía email (primer login), aplica `email`, `role` y `name` de la elegibilidad. Si ya lo tenía, conserva su rol, salvo que esté en `ADMIN_EMAILS`, en cuyo caso pasa a `admin`. Devuelve `null`.
  - `api.auth.{ sendEmailMagicLink, signInWithEmailMagicLink, signOut, refreshSession, isAuthenticated }` según la spec, con `url: \`${env.SITE_URL ?? "http://localhost:3000"}/sign-in-with-link\`` y `from: \`TEDxUniversidad Politecnica Madrid <${env.SENDER_EMAIL}>\``.
  - Test helper `newTest()`: `convexTest(schema, modules)` + `registerCore(t)` + `registerEmail(t)` + `registerResendStub(t)`.
  - Test helper `signInAs(t, email): Promise<TestConvexForDataModel>`. Hace `sendEmailMagicLink`, lee el `code` del enlace en `sentEmails(t).at(-1).html`, llama a `signInWithEmailMagicLink` y devuelve `t.withIdentity(sessionIdentity(tokens))`.

- [ ] **Step 1: Escribir los tests que fallan** en `auth.test.ts`:

```ts
test("sin entrada ni invitación: envío neutro y sin sesión ni usuario", async () => {
  const t = newTest();
  const sent = await t.mutation(api.auth.sendEmailMagicLink, { email: "nadie@x.es" });
  expect(sent.success).toBe(true);
  await expect(signInAs(t, "nadie@x.es")).rejects.toThrow(/NOT_ELIGIBLE/);
  expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(0);
});
test("invitación con mayúsculas y espacios: entra con su rol", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("invitations", { email: normalizeEmail("  Ana@UPM.es "), role: "speaker", status: "active", invitedBy: null, createdAt: 0 }));
  const ana = await signInAs(t, "ana@upm.es");
  expect(await ana.query(api.users.me, {})).toMatchObject({ email: "ana@upm.es", role: "speaker" });
});
test("ticket pagado: attendee", ...);          // tickets { status: "paid" } → role "attendee"
test("ticket reembolsado: NOT_ELIGIBLE", ...);  // tickets { status: "refunded" } → rechazo
test("ADMIN_EMAILS: admin", ...);               // vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es") → role "admin"
```

- [ ] **Step 2:** `npm test -- auth` debe dar FAIL.
- [ ] **Step 3: Implementar** `auth.config.ts` (`providers: [convexAuthProvider()]`), `auth.ts`, `lib/eligibility.ts` y `users.ts` (`createUser`, `onSignIn` y la consulta `me`, que en esta task puede leer el usuario con `getAuthUserId`; en Task 3 pasa a `authedQuery`), además de `test/setup.ts`.
- [ ] **Step 4:** `npm test` debe dar PASS, y `npm run typecheck` también.
- [ ] **Step 5: Commit** (si se ha pedido).

### Task 3: Envoltorios de permisos y ventana del evento (WP-10)

**Files:**
- Create: `app/convex/lib/access.ts`, `app/convex/lib/functions.ts`, `app/convex/settings.ts`
- Modify: `app/convex/users.ts` (`me` pasa a `authedQuery`)
- Test: `app/convex/access.test.ts`, `app/convex/settings.test.ts`

**Interfaces:**
- Consumes: `atLeast`, `signInAs` y `newTest`.
- Produces:
  - `getCurrentUser(ctx): Promise<Doc<"users">>`. Lanza `ConvexError({ code: "UNAUTHENTICATED" })` si no hay sesión y `ConvexError({ code: "REVOKED" })` si `status === "revoked"`.
  - `requireRole(ctx, min: Role): Promise<Doc<"users">>`. Lanza `ConvexError({ code: "FORBIDDEN" })`.
  - `requireEventOpen(ctx, user): Promise<void>`. Los admin pasan siempre. Sin ventana configurada no hay restricción. Fuera de `[startsAt, endsAt)` lanza `ConvexError({ code: "EVENT_CLOSED" })`.
  - `authedQuery`, `authedMutation`, `staffQuery`, `staffMutation`, `adminQuery`, `adminMutation` y `eventMutation` (con sesión y ventana abierta). Todos inyectan `ctx.user`. Patrón de `customFunctions.ts` de HackSpain (MIT): en la cabecera del archivo va el aviso de origen.
  - `api.settings.setEventWindow({ startsAt: number, endsAt: number })` (adminMutation): rechaza `startsAt >= endsAt` con `ConvexError({ code: "INVALID_WINDOW" })`. `api.settings.eventWindow({})` (authedQuery) devuelve `{ startsAt?: number, endsAt?: number }`.

- [ ] **Step 1: Escribir los tests que fallan.**

```ts
test("me sin sesión → UNAUTHENTICATED", async () => { await expect(newTest().query(api.users.me, {})).rejects.toThrow(/UNAUTHENTICATED/); });
test("setEventWindow: attendee y staff → FORBIDDEN, admin → ok", ...);
test("setEventWindow con startsAt >= endsAt → INVALID_WINDOW", ...);
test("requireEventOpen: sin ventana pasa; fuera de ventana EVENT_CLOSED para attendee y pasa para admin", ...);
// requireEventOpen se prueba con t.run sobre un usuario insertado y vi.setSystemTime para fijar la hora
```

- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Implementar** `access.ts`, `functions.ts` y `settings.ts`, y migrar `me`.
- [ ] **Step 4:** PASS + typecheck.
- [ ] **Step 5: Commit** (si se ha pedido).

### Task 4: Invitaciones, roles y revocación (WP-10)

**Files:**
- Create: `app/convex/invitations.ts`
- Modify: `app/convex/users.ts` (añadir `setRole`)
- Test: `app/convex/invitations.test.ts`

**Interfaces:**
- Consumes: los envoltorios de Task 3, `normalizeEmail`, `isEmail` y `resolveEligibility`.
- Produces:
  - `api.invitations.create({ email: string, role: Role, name?: string })` (adminMutation). Normaliza y valida el email (`INVALID_EMAIL`). Si ya hay una invitación activa con ese email, la actualiza y no la duplica. Si `CAPACITY` está definido y `tickets pagados + invitaciones activas >= CAPACITY` antes de crear una nueva, lanza `ConvexError({ code: "CAPACITY_REACHED" })`. Devuelve `Id<"invitations">`.
  - `api.invitations.revoke({ email })` (adminMutation): marca la invitación `revoked` y, si existe el usuario y no tiene ticket pagado, lo marca `status: "revoked"`.
  - `api.invitations.list({})` (adminQuery): devuelve `{ email, role, name?, status }[]`.
  - `api.users.setRole({ userId: Id<"users">, role: Role })` (adminMutation). Rechaza cambiar el rol propio (`SELF_ROLE_CHANGE`). Con eso basta para que siempre quede un admin.

- [ ] **Step 1: Escribir los tests que fallan.**

```ts
test("create: solo admin; email inválido → INVALID_EMAIL; repetido no duplica", ...);
test("CAPACITY=1 con un ticket pagado → CAPACITY_REACHED", ...);   // vi.stubEnv("CAPACITY", "1")
test("revoke con sesión abierta → la siguiente llamada da REVOKED", async () => {
  // admin invita a bea, bea entra con signInAs, admin revoca, bea.query(api.users.me) rechaza /REVOKED/
});
test("setRole: sobre sí mismo → SELF_ROLE_CHANGE; staff → FORBIDDEN; admin cambia attendee→staff", ...);
```

- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** PASS + typecheck.
- [ ] **Step 5: Commit** (si se ha pedido).

### Task 5: Sesión en Next.js y páginas mínimas de login (WP-10)

**Files:**
- Create: `app/src/lib/serverAuth.ts`, `app/src/lib/convexAuth.tsx`, `app/src/proxy.ts`, `app/src/app/layout.tsx`, `app/src/app/page.tsx`, `app/src/app/login/page.tsx`, `app/src/app/sign-in-with-link/page.tsx`, `app/src/app/auth/{signin,refresh,signout}/route.ts`

**Interfaces:**
- Consumes: `api.auth.*` y `api.users.me`.
- Produces:
  - `serverAuth.ts`: `setupConvexAuthServer({ convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!, refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, signIn: [api.auth.signInWithEmailMagicLink], cookieOptions: { secure: process.env.NODE_ENV === "production" } })`. Sus `convexProxyHandler`, `refreshHandler` y `signOutHandler` se montan en `/auth/signin`, `/auth/refresh` y `/auth/signout`.
  - `convexAuth.tsx`: `setupConvexAuthNextjs({ convexUrl, refreshSession: api.auth.refreshSession, isAuthenticated: api.auth.isAuthenticated })`.
  - `proxy.ts`: rutas públicas `/login`, `/sign-in-with-link` y `/auth/*`. Sin sesión, el resto redirige a `/login`. Con sesión, `/login` redirige a `/`. El matcher excluye `_next/static`, `_next/image` y `favicon.ico`.
  - Páginas sin estilos, solo HTML semántico accesible (label, `aria-live` para mensajes).
    - `/login`: un campo de email que llama a `useSendEmailMagicLink(api.auth)` y siempre muestra «Si tienes entrada, te hemos enviado un enlace. Ábrelo en este mismo navegador.».
    - `/sign-in-with-link`: `useSignInWithEmailMagicLink(api.auth, { emailCode })` con el `code` de la URL. Si termina bien, va a `/`. Si da error, muestra un mensaje (con `NOT_ELIGIBLE`: «Este email no tiene entrada ni invitación.») y un enlace a `/login`.
    - `/`: muestra «Hola, {name ?? email} · {role}» y un botón para salir.
  - Metadata: `title: "TEDxUniversidad Politecnica Madrid"` y `robots: { index: false }`.

- [ ] **Step 1: Implementar** los archivos. Antes, leer `app/node_modules/next/dist/docs/` para `proxy.ts` en 16.4, y `app/node_modules/@convex-dev/auth/src/ssr/nextjs/` para los nombres exactos.
- [ ] **Step 2:** `npm run typecheck && npm run build`. Se espera un build en verde.
- [ ] **Step 3: Paso manual con Hammad.** `npm run dev` + `npx convex dev`. Con su email en `ADMIN_EMAILS`: pedir el enlace, recibirlo, abrirlo en el mismo navegador, ver «Hola … · admin», comprobar que las cookies son `HttpOnly` (DevTools) y salir. Con un email sin invitación: ver el mismo mensaje de envío y el rechazo al abrir el enlace. Probar en escritorio (1440) y móvil (390).
- [ ] **Step 4: Commit** (si se ha pedido).

### Task 6: Documentación, avisos de licencia y revisión de seguridad

**Files:**
- Modify: `docs/architecture/SYSTEM.md` (sección backend), `docs/architecture/DECISIONS.md` (Convex + Next.js, auth 2.x con enlace mágico, pagos sin decidir), `docs/security/SECURITY_POLICY.md` (sesión, elegibilidad, secretos de Convex y Resend), `docs/prds/WP-09-*.md` y `WP-10-*.md` (`status: done`, solo cuando Hammad lo confirme)
- Create: `THIRD_PARTY_NOTICES.md` (HackSpain, MIT, archivos adaptados: `lib/functions.ts`, `lib/access.ts`)

- [ ] **Step 1:** Actualizar los documentos y regenerar el roadmap con `generate_map.py`.
- [ ] **Step 2:** `/security-review` sobre el diff de la rama. Corregir lo que salga y volver a pasar los tests.
- [ ] **Step 3:** Comprobación completa: en `app/`, `npm run typecheck && npm test && npm run build`. En la raíz, `npm run typecheck && npm run build`. Todo en verde.
- [ ] **Step 4:** Informe final según `CLAUDE.md`: qué cambió, archivos, comprobaciones y su resultado real, qué no se comprobó y riesgos.

## Fuera de este plan

- **Despliegue en Vercel** del segundo proyecto y Convex de producción: después de revisar el código, con aprobación (comandos `vercel`).
- **Dominio de Resend y textos de email:** WP-17. El texto del enlace mágico de la 2.x es fijo y está en inglés.
- **Pagos:** WP-05 rellenará `tickets`.
