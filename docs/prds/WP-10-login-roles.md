---
id: WP-10
title: Login por email + roles y permisos
status: skeleton
size: M
depends_on: [WP-09]
owner: null
external: false
tasks_done: 0
tasks_total: 6
issue: null
subtitle: Enlace mágico (Convex Auth 2.x) · attendee, speaker, staff, admin
---

# WP-10 — Login por email + roles y permisos

## Qué es

Login sin contraseña con un enlace mágico por email (`@convex-dev/auth` 2.x + `@convex-dev/resend`). Solo obtiene sesión quien tiene entrada, invitación o está en `ADMIN_EMAILS` (se comprueba en `onSignIn`), y el envío responde igual exista o no la cuenta, sesión en cookies `httpOnly`, middleware de rutas y los envoltorios de permisos por rol (`authedQuery`, `staffMutation`, `adminMutation`…) junto con la ventana del evento. Primer admin por `ADMIN_EMAILS`. Los permisos se basan en `lib/customFunctions.ts` de HackSpain. El login no, porque HackSpain usaba la 0.0.x. Diseño: `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué depende de WP-09

Necesita el proyecto y el esquema.

## Fuera de alcance

- Alta de usuarios por compra o invitación → WP-05
- Borrado de cuenta → WP-12

## Estado

Esqueleto sin especificar. Pasa por la fase "fill" antes de construir.
