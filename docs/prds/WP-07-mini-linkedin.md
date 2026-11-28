---
id: WP-07
title: Directorio y grafo por escuela
status: skeleton
size: L
depends_on: [WP-05]
owner: null
external: false
tasks_done: 0
tasks_total: 7
issue: null
subtitle: Opt-in · escuela UPM + intereses
---

# WP-07 — Directorio y grafo por escuela

## Qué es

El perfil del asistente tiene escuela (lista cerrada de centros de la UPM), intereses (lista cerrada), ocupación, y opcionalmente empresa, bio y avatar. El directorio es opt-in y recíproco: para ver a los demás hay que estar dentro. Devuelve solo los campos públicos de quien ha dado su consentimiento. El grafo agrupa por escuela y conecta por intereses, adaptado de `connection-graph.tsx` de HackSpain. Diseño: `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué depende de WP-05

Los perfiles son de quienes tienen entrada o invitación.

## Fuera de alcance

- Mensajes privados, "conectar" e importación de LinkedIn: descartados
- Grafo en las pantallas de la sala → WP-14
- Borrado de cuenta → WP-12

## Estado

Esqueleto sin especificar. Pasa por la fase "fill" antes de construir.
