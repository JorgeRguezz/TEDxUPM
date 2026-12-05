// Validación de la ficha del directorio (WP-07) contra el contrato de src/data/directory.ts. Sin base de datos para probarla sola.
import { INTERESTS, SCHOOLS, type ProfileInput } from '../src/data/directory.js';
import { speakers } from '../src/data/final.js';
import type { Role } from './_roles.js';

// Texto recortado; vacío o lo que no es texto queda en null.
export const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
// Campo opcional: ausente o texto de como mucho `max` caracteres (sin contar espacios de los extremos).
const fits = (v: unknown, max: number) => v == null || (typeof v === 'string' && v.trim().length <= max);
// hasOwn y no `in`: 'constructor' o 'toString' no son escuelas.
const listed = (list: object, v: unknown) => typeof v === 'string' && Object.hasOwn(list, v);

// Devuelve el primer campo que no vale (la web lleva el foco a ese campo) o null si la ficha es válida.
export function profileError(input: Record<string, unknown>, role: Role): keyof ProfileInput | null {
  const { visible, school, affiliation, occupation, interests, talkSlug } = input;
  if (typeof visible !== 'boolean') return 'visible';
  if (!listed(SCHOOLS, school)) return 'school';
  if (school === 'other' ? !clean(affiliation) || !fits(affiliation, 100) : !fits(affiliation, 0)) return 'affiliation';
  if (!clean(occupation) || !fits(occupation, 100)) return 'occupation';
  if (!Array.isArray(interests) || interests.length < 1 || interests.length > 5 || new Set(interests).size !== interests.length
    || !interests.every(i => listed(INTERESTS, i))) return 'interests';
  if (!fits(input.company, 100)) return 'company';
  if (!fits(input.bio, 500)) return 'bio';
  if (!fits(input.roleLabel, 40)) return 'roleLabel';
  if (!fits(talkSlug, 100) || (clean(talkSlug) && (role !== 'speaker' || !speakers.some(s => s.slug === talkSlug)))) return 'talkSlug';
  return null;
}
