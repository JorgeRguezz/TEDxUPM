# Una sola app: web pública dentro de `app/` (Next.js) · plan

> Para quien ejecute (Claude, Cursor…): reglas en `CLAUDE.md`. **Avisar a Abril antes de empezar: no tocar `src/` hasta que termine la migración.** Marca `[x]` y añade línea en «Registro».

**Objetivo:** un único proyecto (Next.js en `app/`) servido en `tedxuniversidadpolitecnicamadrid.es`: `/es/`, `/en/`, `/es/partners/`, `/es/preview/`, `/es/preview/ponentes/:slug/` y `/login`, `/sign-in-with-link`, `/privacidad`, `/cuenta`. Se elimina Vite y el prerender.
**Por qué así:** la web ya es React y el enrutado es mínimo (`src/App.tsx` elige componente por ruta; cada componente recibe `locale`). Next genera esas páginas estáticas igual que `scripts/prerender.mjs`.

## Mapa de lo que se mueve
- [x] Hecho 2026-11-30 (todo menos la limpieza de la raíz, paso 6).
| Hoy (raíz, Vite) | Destino (`app/`) |
|---|---|
| `src/components/*`, `src/data/*`, `src/assets/*` | `app/src/site/components`, `app/src/site/data`, `app/src/site/assets` (copiar tal cual; `src/legacy/` NO) |
| `src/styles.css` | `app/src/site/styles.css`, importado solo en el layout de la web |
| `public/img/*` | `app/public/img/*` |
| `src/App.tsx` (rutas) | páginas App Router (abajo) |
| `scripts/prerender.mjs` (title, description, canonical, hreflang, og, noindex) | `generateMetadata` en cada página |
| `vercel.json` raíz (`trailingSlash`, `cleanUrls`, redirect `about|prototype`) | `app/next.config.ts`: `trailingSlash: true` + `redirects()` |
| `api/subscribe.ts` | `app/src/app/api/subscribe/route.ts` (mismo código, `export async function POST`) |

## Rutas nuevas (App Router)
- [x] Hecho 2026-11-30. `/` redirige a `/es/` con `redirects()` de `next.config.ts` (no hace falta `page.tsx`). La app está en el grupo `(app)` con su propio layout raíz; la web en `(site)/[lang]` con el suyo.
- `app/src/app/(site)/[lang]/layout.tsx` — `<html lang={lang}>`, importa `site/styles.css`; `generateStaticParams` → `es`, `en`.
- `(site)/[lang]/page.tsx` → `<ComingSoon locale>`
- `(site)/[lang]/partners/page.tsx` → `<Partners locale>`
- `(site)/[lang]/preview/page.tsx` → `<FinalHome locale>` + `robots: { index: false }`
- `(site)/[lang]/preview/ponentes/[slug]/page.tsx` → `<SpeakerPage>`; `generateStaticParams` desde `speakers` (con `slug`).
- `app/src/app/page.tsx` → `redirect('/es/')` (o detectar idioma).
- La página de la app que hoy está en `/` pasa a `app/src/app/(app)/cuenta/page.tsx`; login, sign-in-with-link, privacidad, error y auth/* siguen igual. Tras login, `router.replace("/cuenta/")`.
- Componentes con `useEffect`/three.js/`window`: añadir `"use client"` arriba (Site, FinalHome, ComingSoon si usa estado, SpeakerPage si aplica). `hall3d.ts`/`final3d.ts` siguen con `import()` dinámico.

## Proxy y cabeceras
- [x] Hecho 2026-11-30.
- `app/src/proxy.ts`: público por defecto; exigir sesión solo en `/cuenta` (y futuras rutas privadas). Redirigir `/login` → `/cuenta/` si hay sesión.
- `next.config.ts`: mantener las cabeceras de seguridad (aplican también a la web → cierra B3 de la auditoría).
- `noindex`: solo en `preview` mientras no se publique (cierra CR-2).

## Despliegue
1. PR a `dev` → `staging` → `main`; el proyecto Vercel de `app/` despliega.
2. Vercel → proyecto `tedxupm-app` → Domains → añadir `tedxuniversidadpolitecnicamadrid.es` (Vercel lo mueve desde el proyecto viejo de la web; si lo pide, quitarlo antes allí).
3. `npx convex env set --prod SITE_URL https://tedxuniversidadpolitecnicamadrid.es` y `vercel --prod`.
4. Comprobar `/es/`, `/en/`, `/es/partners/`, preview, una ficha de ponente, `/login`, boletín (`/api/subscribe`) y cabeceras.
5. Borrar el proyecto Vercel viejo de la web.
6. Limpieza (PR aparte): borrar de la raíz `src/` (salvo decidir qué hacer con `src/legacy/`), `scripts/prerender.mjs`, `vite.config.ts`, `index.html`, `api/`, `vercel.json`, `package.json`/lock raíz y `tsconfig.json` raíz; actualizar `CLAUDE.md`, `docs/architecture/SYSTEM.md`, `DECISIONS.md` (decisión fechada) y comandos de comprobación.

## Comprobación por paso
`cd app && npm run typecheck && npm test && npm run build` (las páginas de la web deben salir como `●`/SSG en la salida del build) y revisar en navegador 1440 y 390 que cada página se ve igual que antes (comparar con la web actual en producción).

## Riesgos
- Dependencias que cambian de sitio (no nuevas): `three`, `@types/three`, `@fontsource/inter`, y Tailwind v4 vía `@tailwindcss/postcss` (hoy `@tailwindcss/vite`; `styles.css` empieza con `@import "tailwindcss"`).
- Fuentes y `styles.css` se importan hoy en `src/main.tsx`: pasarlos al layout de la web, no al raíz, para no afectar a `/login`.
- `FinalHome.tsx`, `final3d.ts`, `hall3d.ts` usan `window`/`document` → `"use client"` en los componentes que los usan.
- `trailingSlash: true` también afecta a `/auth/signin|refresh|signout`: probar el login; si falla, excluir esas rutas.
- Nada usa `import.meta` ni imports `?url`/`?raw` (comprobado 2026-11-30).
- Diferencias de hidratación: lo que use `window` solo dentro de `useEffect` (ya es así según la revisión del 30/11).
- Variables del boletín (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) deben añadirse al proyecto de `app/` en Vercel.
- Mientras dure, nadie cambia `src/` de la raíz; los cambios de Abril van ya sobre `app/src/site/`.

## Registro
- 2026-11-30 · Plan escrito. Pendiente de visto bueno del equipo y aviso a Abril.
- 2026-11-30 · b020c2a · dependencias de la web en `app/` (three 0.170.0, @types/three, @fontsource/inter, tailwindcss + @tailwindcss/postcss 4.3.5) y `postcss.config.mjs`.
- 2026-11-30 · 68bbd3c · app privada al grupo `(app)`; su home pasa a `/cuenta`; tras el enlace mágico, `router.replace("/cuenta/")`.
- 2026-11-30 · b37b313 · proxy público por defecto (sesión solo en `/cuenta`, `/login` con sesión → `/cuenta/`); `trailingSlash`, `/` → `/es/` y `about|prototype` → `/:lang/` en `next.config.ts`; cabeceras de seguridad ya aplican a toda la web.
- 2026-11-30 · 57716ca · web en `app/src/site/` + rutas `(site)/[lang]` (SSG), metadatos en `site/meta.ts` (noindex solo en preview), `/api/subscribe` como route handler. HTML del body idéntico a Vite en /es/, /en/, /es/partners/, /es/preview/ y una ficha. `trailingSlash`: POST `/auth/*` y `/api/subscribe` reciben 308 que conserva método, cuerpo y query (comprobado con curl). Pendiente: Despliegue y paso 6.
- 2026-11-30 · Revisión de la migración: aprobada sin bloqueantes. Pendiente antes de main: permiso de ponentes (preview es pública, ya lo era), probar /api/subscribe (308 a /api/subscribe/) y login real en la preview de Vercel, y mirar móvil 390.
