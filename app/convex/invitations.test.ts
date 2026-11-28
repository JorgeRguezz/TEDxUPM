import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { newTest, signInAs } from "./test.setup";

afterEach(() => vi.unstubAllEnvs());

const setup = async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  return { t, admin: await signInAs(t, "jefa@upm.es") };
};
const active = (t: ReturnType<typeof newTest>) =>
  t.run((ctx) => ctx.db.query("invitations").collect());

test("create: solo admin; email inválido → INVALID_EMAIL; repetido no duplica", async () => {
  const { t, admin } = await setup();
  await t.run((ctx) => ctx.db.insert("invitations", { email: "s@x.es", role: "staff", status: "active", invitedBy: null, createdAt: 0 }));
  const staff = await signInAs(t, "s@x.es");
  await expect(staff.mutation(api.invitations.create, { email: "a@x.es", role: "staff" })).rejects.toThrow(/FORBIDDEN/);
  await expect(admin.mutation(api.invitations.create, { email: "nope", role: "staff" })).rejects.toThrow(/INVALID_EMAIL/);
  const id = await admin.mutation(api.invitations.create, { email: "  Bea@X.es ", role: "attendee" });
  expect(await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "staff", name: "Bea" })).toBe(id);
  const bea = (await active(t)).filter((i) => i.email === "bea@x.es");
  expect(bea).toHaveLength(1);
  expect(bea[0]).toMatchObject({ role: "staff", name: "Bea" });
  expect(await admin.query(api.invitations.list, {})).toContainEqual({ email: "bea@x.es", role: "staff", name: "Bea", status: "active" });
});

test("CAPACITY=1 con un ticket pagado → CAPACITY_REACHED", async () => {
  const { t, admin } = await setup();
  vi.stubEnv("CAPACITY", "1");
  await t.run((ctx) => ctx.db.insert("tickets", { email: "p@x.es", status: "paid", createdAt: 0 }));
  await expect(admin.mutation(api.invitations.create, { email: "n@x.es", role: "attendee" })).rejects.toThrow(/CAPACITY_REACHED/);
});

test("CAPACITY: actualizar una invitación activa no cuenta dos veces", async () => {
  const { admin } = await setup();
  vi.stubEnv("CAPACITY", "1");
  await admin.mutation(api.invitations.create, { email: "n@x.es", role: "attendee" });
  await admin.mutation(api.invitations.create, { email: "n@x.es", role: "staff" });
  await expect(admin.mutation(api.invitations.create, { email: "m@x.es", role: "staff" })).rejects.toThrow(/CAPACITY_REACHED/);
});

test("revoke con sesión abierta → la siguiente llamada da REVOKED", async () => {
  const { t, admin } = await setup();
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  const bea = await signInAs(t, "bea@x.es");
  await bea.query(api.users.me, {});
  await admin.mutation(api.invitations.revoke, { email: "BEA@x.es" });
  await expect(bea.query(api.users.me, {})).rejects.toThrow(/REVOKED/);
  expect((await active(t)).find((i) => i.email === "bea@x.es")?.status).toBe("revoked");
});

test("revoke no revoca al usuario con ticket pagado", async () => {
  const { t, admin } = await setup();
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  await t.run((ctx) => ctx.db.insert("tickets", { email: "bea@x.es", status: "paid", createdAt: 0 }));
  const bea = await signInAs(t, "bea@x.es");
  await admin.mutation(api.invitations.revoke, { email: "bea@x.es" });
  await bea.query(api.users.me, {});
  expect((await active(t)).find((i) => i.email === "bea@x.es")?.status).toBe("revoked");
});

test("revoke a staff con ticket pagado lo baja a attendee", async () => {
  const { t, admin } = await setup();
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "staff" });
  await t.run((ctx) => ctx.db.insert("tickets", { email: "bea@x.es", status: "paid", createdAt: 0 }));
  const bea = await signInAs(t, "bea@x.es");
  await admin.mutation(api.invitations.revoke, { email: "bea@x.es" });
  expect((await bea.query(api.users.me, {})).role).toBe("attendee");
  expect((await active(t)).find((i) => i.email === "bea@x.es")?.status).toBe("revoked");
});

test("revoke → re-invite → sign-in vuelve a funcionar", async () => {
  const { t, admin } = await setup();
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  await signInAs(t, "bea@x.es");
  await admin.mutation(api.invitations.revoke, { email: "bea@x.es" });
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "staff" });
  const bea = await signInAs(t, "bea@x.es");
  expect((await bea.query(api.users.me, {})).role).toBe("staff");
});

test("revoke de tu propio email → SELF_REVOKE", async () => {
  const { admin } = await setup();
  await expect(admin.mutation(api.invitations.revoke, { email: "Jefa@upm.es" })).rejects.toThrow(/SELF_REVOKE/);
});

test("create sobre usuario existente cambia su rol", async () => {
  const { t, admin } = await setup();
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  const bea = await signInAs(t, "bea@x.es");
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "staff" });
  expect((await bea.query(api.users.me, {})).role).toBe("staff");
});

test("create sobre tu propio email con otro rol → SELF_ROLE_CHANGE", async () => {
  const { admin } = await setup();
  await expect(admin.mutation(api.invitations.create, { email: "JEFA@upm.es", role: "attendee" })).rejects.toThrow(/SELF_ROLE_CHANGE/);
  expect((await admin.query(api.users.me, {})).role).toBe("admin");
});

test("create y revoke escriben auditLog con ids, sin email; list solo admin", async () => {
  const { t, admin } = await setup();
  const id = await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  await signInAs(t, "bea@x.es");
  const beaId = await t.run(async (ctx) => (await ctx.db.query("users").collect()).find((u) => u.email === "bea@x.es")!._id);
  await admin.mutation(api.invitations.revoke, { email: "bea@x.es" });
  const log = await admin.query(api.auditLog.list, {});
  expect(log.map((e) => [e.action, e.target])).toEqual([["revoke", beaId], ["invite", id]]);
  expect(JSON.stringify(log)).not.toMatch(/@/);
  await t.run((ctx) => ctx.db.insert("tickets", { email: "p@x.es", status: "paid", createdAt: 0 }));
  const p = await signInAs(t, "p@x.es");
  await expect(p.query(api.auditLog.list, {})).rejects.toThrow(/FORBIDDEN/);
});

test("revoke de un email de ADMIN_EMAILS → ENV_ADMIN", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es, otra@upm.es");
  const t = newTest();
  const admin = await signInAs(t, "jefa@upm.es");
  await expect(admin.mutation(api.invitations.revoke, { email: "Otra@upm.es" })).rejects.toThrow(/ENV_ADMIN/);
});
