import { describe, expect, it } from 'vitest';
import { invitationError, normalizeEmail, resolveRole } from './_roles.js';

describe('normalizeEmail', () => {
  it('quita espacios y pasa a minúsculas', () => expect(normalizeEmail('  Ana@UPM.es ')).toBe('ana@upm.es'));
  it('lo que no es texto queda vacío', () => expect(normalizeEmail(42)).toBe(''));
});

describe('resolveRole', () => {
  const admins = ' Jefa@upm.es , otro@upm.es';
  it('ADMIN_EMAILS manda sobre la invitación', () => expect(resolveRole('jefa@UPM.es', admins, 'attendee')).toBe('admin'));
  it('si no es admin, vale la invitación activa', () => expect(resolveRole('ana@upm.es', admins, 'speaker')).toBe('speaker'));
  it('sin admin ni invitación no hay acceso', () => expect(resolveRole('ana@upm.es', admins, null)).toBeNull());
  it('ADMIN_EMAILS vacía no da admin a nadie', () => expect(resolveRole('', '', null)).toBeNull());
});

describe('invitationError', () => {
  const self = 'Jefa@upm.es';
  it('acepta una invitación válida', () => expect(invitationError(self, { email: 'ana@upm.es', role: 'staff', name: 'Ana' }, 'invite')).toBeNull());
  it('rechaza correos no válidos', () => expect(invitationError(self, { email: 'ana', role: 'staff' }, 'invite')).toBe('INVALID_EMAIL'));
  it('rechaza roles desconocidos', () => expect(invitationError(self, { email: 'ana@upm.es', role: 'root' }, 'invite')).toBe('INVALID_ROLE'));
  it('rechaza nombres largos', () => expect(invitationError(self, { email: 'ana@upm.es', role: 'staff', name: 'x'.repeat(101) }, 'invite')).toBe('INVALID_NAME'));
  it('no deja cambiarse el rol a uno mismo', () => expect(invitationError(self, { email: 'jefa@upm.es', role: 'attendee' }, 'invite')).toBe('SELF'));
  it('no deja revocarse a uno mismo', () => expect(invitationError(self, { email: 'jefa@upm.es' }, 'revoke')).toBe('SELF'));
  it('deja revocar a otra persona', () => expect(invitationError(self, { email: 'ana@upm.es' }, 'revoke')).toBeNull());
});
