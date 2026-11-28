---
id: WP-17
title: Newsletter y emails (Resend)
status: skeleton
size: S
depends_on: []
owner: null
external: false
tasks_done: 0
tasks_total: 4
issue: null
subtitle: Reconfigurar el alta y las bajas
---

# WP-17 — Newsletter y emails (Resend)

## Qué es

El formulario de novedades de la web (`api/subscribe.ts`) guarda emails en Upstash Redis, pero no está configurado de punta a punta: faltan la base de datos y las variables en Vercel, y no se envía ningún email. Este WP lo reconfigura:

- **Almacén:** provisionarlo en la UE.
- **Resend:** dominio verificado y la clave que también usará el login de WP-10 (enlaces mágicos).
- **Bajas:** enlace de baja en cada envío.
- **Comprobación:** confirmar que el alta funciona en producción.

## Por qué es raíz

Afecta a la web que ya está publicada y no necesita el backend nuevo.

## Fuera de alcance

- Contactos de compradores entre ediciones → WP-12
- Emails de cambios de horario → WP-15

## Estado

Esqueleto sin especificar.
