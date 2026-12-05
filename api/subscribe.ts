// Alta en la lista de novedades. Guarda el correo en Neon (tabla subscribers de db/schema.sql). Variable: DATABASE_URL.
// ponytail: sin límite de peticiones por IP ni doble confirmación; llegan con WP-17 (o Vercel Firewall si hay abuso).
import { Pool } from '@neondatabase/serverless';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const reply = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return reply(405);
    // Solo desde nuestras propias páginas (los navegadores siempre envían Origin en un POST con fetch).
    const origin = request.headers.get('origin');
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host) return reply(403);

    const raw = await request.text();
    if (raw.length > 2048) return reply(413);
    let data: { email?: unknown; consent?: unknown; website?: unknown };
    try { data = JSON.parse(raw); } catch { return reply(400); }

    if (data.website) return reply(200); // trampa para bots: se finge éxito y no se guarda
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (data.consent !== true || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400);

    // Un correo repetido no se duplica ni cambia su fecha de alta.
    const ok = await pool.query('insert into subscribers (email) values ($1) on conflict do nothing', [email]).then(() => true, () => false);
    return ok ? reply(200) : reply(503); // nunca se registra el correo en logs
  },
};
