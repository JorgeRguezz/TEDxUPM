// Directorio de participantes (WP-07). Contrato en src/data/directory.ts. Misma sesión que /api/auth (currentUser).
// vercel.json reescribe /api/directory/* a esta función. Nunca se devuelven ni se registran correos.
import { Pool } from '@neondatabase/serverless';
import { currentUser } from './auth.js';
import { clean, profileError } from './_directory.js';
import { resolveRole, type Role } from './_roles.js';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const query = async <T>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[];
const reply = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// Campos de la ficha con los nombres del contrato.
const FIELDS = 'school, affiliation, occupation, interests, company, bio, role_label as "roleLabel", talk_slug as "talkSlug"';

async function me(request: Request, user: { id: string; name: string; role: Role }) {
  if (request.method === 'GET') {
    const [profile] = await query(`select visible, ${FIELDS} from profiles where user_id = $1`, [user.id]);
    return reply(200, { profile: profile ?? null });
  }
  if (request.method !== 'PUT') return reply(405);
  const raw = await request.text();
  if (raw.length > 4096) return reply(413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return reply(400); }
  if (!data || typeof data !== 'object') return reply(400);
  const d = data as Record<string, unknown>;
  const error = profileError(d, user.role) ?? (d.visible === true && !user.name.trim() ? 'name' : null); // sin nombre no se aparece
  if (error) return reply(400, { error });
  const [profile] = await query(`insert into profiles (user_id, visible, school, affiliation, occupation, interests, company, bio, role_label, talk_slug)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    on conflict (user_id) do update set visible = excluded.visible, school = excluded.school, affiliation = excluded.affiliation,
      occupation = excluded.occupation, interests = excluded.interests, company = excluded.company, bio = excluded.bio,
      role_label = excluded.role_label, talk_slug = excluded.talk_slug, updated_at = now()
    returning visible, ${FIELDS}`,
  [user.id, d.visible, d.school, clean(d.affiliation), clean(d.occupation), d.interests, clean(d.company), clean(d.bio), clean(d.roleLabel), clean(d.talkSlug)]);
  return reply(200, { profile });
}

// Recíproco: solo ve el directorio quien aparece en él.
async function list(userId: string) {
  const [self] = await query<{ visible: boolean }>('select visible from profiles where user_id = $1', [userId]);
  if (!self?.visible) return reply(403, { error: 'NOT_VISIBLE' });
  // Quien ha perdido el acceso (invitación revocada o fuera de ADMIN_EMAILS) ya no puede entrar a retirarse: deja de aparecer.
  // El correo solo se lee para esa comprobación (misma regla que el login) y se quita antes de responder.
  // Los campos de FIELDS no existen en "user" ni en invitations: no hace falta el prefijo p.
  const rows = await query<{ email: string; access: Role | null }>(`select u.email, i.role as access, u.id, u.name, ${FIELDS}
    from profiles p join "user" u on u.id = p.user_id left join invitations i on i.email = u.email and i.revoked_at is null
    where p.visible order by u.name`);
  const people = rows.filter(r => resolveRole(r.email, process.env.ADMIN_EMAILS, r.access)).map(({ email, access, ...person }) => person);
  return reply(200, { people });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Solo desde nuestras propias páginas, como /api/auth.
    if (!['GET', 'HEAD'].includes(request.method)) {
      const origin = request.headers.get('origin');
      if (!origin || !URL.canParse(origin) || new URL(origin).host !== url.host) return reply(403);
    }
    const path = url.pathname.replace(/\/+$/, '');
    try {
      if (path !== '/api/directory' && path !== '/api/directory/me') return reply(404);
      const user = await currentUser(request);
      if (!user) return reply(401);
      if (path === '/api/directory/me') return await me(request, user);
      return request.method === 'GET' ? await list(user.id) : reply(405);
    } catch (e) {
      console.error('directory', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
