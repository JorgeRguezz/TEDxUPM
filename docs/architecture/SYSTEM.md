# Sistema

## Qué hay hoy

Sitio estático prerenderizado: una sola página («coming soon») en dos idiomas, sin analítica. Junto a él, en `app/`, hay un backend aparte (ver «Backend»); la web pública no depende de él.

```
index.html ──> src/main.tsx ──> App ──> ComingSoon(locale)
                    │                       └── data/event.ts, components/TedxMark, assets/wordmark.json
                    └── styles.css (reset Tailwind + globales + .cs-*)
```

## Build

`npm run build` hace tres pasos:

1. `vite build` → `dist/` (cliente).
2. `vite build --ssr src/entry-server.tsx --outDir .prerender` → función `render(path)`.
3. `node scripts/prerender.mjs` → escribe `dist/es/index.html`, `dist/en/index.html` y `dist/index.html` (español) con el HTML ya renderizado, título, descripción, canonical, hreflang, Open Graph y `noindex`.

En el navegador, `main.tsx` hidrata el HTML existente (`hydrateRoot`).

## Rutas

| URL | Contenido |
|---|---|
| `/`, `/es/` | Coming soon en español |
| `/en/` | Coming soon en inglés |
| `/es/partners/`, `/en/partners/` | Página para empresas |
| `/es/preview/`, `/en/preview/` | Web nueva (portada 3D, ponentes, programa, cómo llegar). Sin enlazar desde la home y con `noindex`; **no está protegida**: la ve quien tenga la URL. Pasa a ser la home el día del lanzamiento (`src/App.tsx`) |
| `/:lang/preview/ponentes/:slug/` | Ficha de cada ponente; las genera el prerender a partir de `speakers` en `src/data/final.ts` |

El idioma sale del primer segmento de la URL (`localeOf` en `src/data/event.ts`); la página, del segundo (`pageOf`), y el ponente, del cuarto (`slugOf`). El 3D de `/preview` (`src/components/final3d.ts`) se carga solo en el navegador, como `hall3d.ts`. El selector ES/EN son enlaces normales (recarga completa).

## Estado en el cliente

- Contador: `null` durante el prerender (el servidor no sabe la hora del visitante) y se actualiza cada segundo tras hidratar. Objetivo: `2027-02-26T09:00:00+01:00`.
- Tema claro/oscuro: sigue `prefers-color-scheme`; el botón guarda la elección en `localStorage` (`theme`) y un script en `index.html` la aplica antes de pintar.

## Despliegue

Vercel (`vercel.json`: framework vite, `cleanUrls`, `trailingSlash`). `main` es producción; cualquier otra rama subida genera un preview. Ver `docs/workflows/GIT_WORKFLOW.md`.

## Dependencias (web Vite)

Producción: `react`, `react-dom`, `@fontsource/inter` (pesos 400–700). Desarrollo: `vite`, `@vitejs/plugin-react`, `tailwindcss` + `@tailwindcss/vite`, `typescript`, tipos.

## Backend (`app/`)

Proyecto aparte, con su propio `package.json`: Next.js 16.4 + Convex 1.51 (despliegue de desarrollo en la UE). La web Vite de arriba no se toca. Aún no está desplegado (falta el proyecto de Vercel para `app/`).

- **Convex** (`app/convex/`): componentes `auth`, `authEmail` y `resend` (`convex.config.ts`). Roles `attendee | speaker | staff | admin`; funciones envueltas en `lib/functions.ts`, que usa `getCurrentUser` (en `lib/access.ts`): en cada llamada recalcula la elegibilidad (`ADMIN_EMAILS` > invitación activa > entrada pagada), rechaza con `REVOKED` a quien ya no la tenga y usa su rol como rol efectivo. `syncAccess` (`lib/eligibility.ts`) la guarda en la fila del usuario al entrar, invitar y revocar. Invitaciones (crear, revocar, listar; el rol solo cambia invitando de nuevo, no hay `setRole`), ventana del evento en `settings`, registro de acciones de admin en `auditLog` (solo ids) y cron diario (`crons.ts`) que borra a las 72 h los envíos guardados por Resend. El aforo (`CAPACITY`) cuenta entradas pagadas más invitaciones activas.
- **Login**: enlace mágico por correo (`@convex-dev/auth` 2.1, 10 min, un solo uso, mismo navegador). Sesión de 7 días como máximo, caduca tras 24 h sin uso. Elegibilidad también en `onSignIn`: `ADMIN_EMAILS`, invitación activa o entrada pagada; si no, `NOT_ELIGIBLE` y se deshace el alta.
- **Next.js** (`app/src/`): cookies httpOnly (`secure` en producción), rutas `/auth/signin|refresh|signout`, `proxy.ts` y páginas `/login`, `/sign-in-with-link`, `/privacidad` (borrador pendiente de aprobación del equipo) y `/`.
- **Pendiente**: la tabla `tickets` la rellena WP-05 (pasarela sin decidir); dominio de Resend y textos de correo en WP-17.

### Cómo se ejecuta

```
cd app
npx convex dev     # backend (una terminal)
npm run dev        # Next.js en :3000 (otra)
npm test           # vitest + convex-test
npm run typecheck && npm run build
```

Variables de Convex (solo nombres; los valores nunca van al repo): `RESEND_API_KEY`, `SENDER_EMAIL`, `SITE_URL` (obligatorias) y opcionales `ADMIN_EMAILS`, `CAPACITY`. En Vercel, `CONVEX_DEPLOY_KEY` va solo en el entorno *Production*, nunca en *Preview*.

## Lo que vendrá (no existe)

Pagos y entradas (WP-05), QR y check-in, directorio de asistentes, acreditaciones: ver `docs/prds/`.
