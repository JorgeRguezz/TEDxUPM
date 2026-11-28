---
id: WP-08
title: Acreditaciones automatizadas
status: skeleton
size: M
depends_on: [WP-06, WP-07]
owner: null
external: false
tasks_done: 0
tasks_total: 4
issue: null
subtitle: Nombre, rol, escuela y QR
---

# WP-08 — Acreditaciones automatizadas

## Qué es

Una consulta `badges.list` (admin) devuelve nombre, rol, escuela y token del pase de cada entrada activa, y con ella se genera la plantilla imprimible de las acreditaciones. La referencia es la foto de badge y los datos de perfil de HackSpain. El código ya está disponible, así que deja de ser externo.

## Por qué depende de WP-06 y WP-07

Necesita el QR del pase (WP-06) y la escuela del perfil (WP-07).

## Fuera de alcance

- Impresión física y proveedor de imprenta

## Estado

Esqueleto sin especificar. Pasa por la fase "fill" antes de construir.
