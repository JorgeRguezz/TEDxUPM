import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { syncAccess } from "./lib/eligibility";
import { normalizeEmail } from "./lib/email";
import { newTest, signInAs } from "./test.setup";

afterEach(() => vi.unstubAllEnvs());

test("sin entrada ni invitación: envío neutro y sin sesión ni usuario", async () => {
  const t = newTest();
  const sent = await t.mutation(api.auth.sendEmailMagicLink, { email: "nadie@x.es" });
  expect(sent.success).toBe(true);
  await expect(signInAs(t, "nadie@x.es")).rejects.toThrow(/NOT_ELIGIBLE/);
  expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(0);
});

test("invitación con mayúsculas y espacios: entra con su rol", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("invitations", { email: normalizeEmail("  Ana@UPM.es "), role: "speaker", name: "Ana", status: "active", invitedBy: null, createdAt: 0 }));
  const ana = await signInAs(t, "ana@upm.es");
  expect(await ana.query(api.users.me, {})).toMatchObject({ email: "ana@upm.es", name: "Ana", role: "speaker" });
});

test("ticket pagado: attendee", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("tickets", { email: "luis@x.es", status: "paid", createdAt: 0 }));
  const luis = await signInAs(t, "luis@x.es");
  expect(await luis.query(api.users.me, {})).toMatchObject({ email: "luis@x.es", role: "attendee" });
});

test("ticket reembolsado: NOT_ELIGIBLE", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("tickets", { email: "eva@x.es", status: "refunded", createdAt: 0 }));
  await expect(signInAs(t, "eva@x.es")).rejects.toThrow(/NOT_ELIGIBLE/);
  expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(0);
});

test("ADMIN_EMAILS: admin", async () => {
  vi.stubEnv("ADMIN_EMAILS", "otra@upm.es, Jefa@UPM.es ");
  const t = newTest();
  const jefa = await signInAs(t, "jefa@upm.es");
  expect(await jefa.query(api.users.me, {})).toMatchObject({ email: "jefa@upm.es", role: "admin" });
});

test("segundo login conserva el rol; ADMIN_EMAILS lo sube a admin", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("tickets", { email: "pep@x.es", status: "paid", createdAt: 0 }));
  await signInAs(t, "pep@x.es");
  vi.stubEnv("ADMIN_EMAILS", "pep@x.es");
  const pep = await signInAs(t, "pep@x.es");
  expect(await pep.query(api.users.me, {})).toMatchObject({ role: "admin" });
  expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(1);
});

test("me sin sesión lanza", async () => {
  await expect(newTest().query(api.users.me, {})).rejects.toThrow(/UNAUTHENTICATED/);
});

test("email tecleado con mayúsculas se guarda normalizado", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("invitations", { email: "ana@upm.es", role: "speaker", status: "active", invitedBy: null, createdAt: 0 }));
  const ana = await signInAs(t, "Ana@UPM.es");
  expect((await ana.query(api.users.me, {})).email).toBe("ana@upm.es");
});

test("sale de ADMIN_EMAILS: al volver a entrar recibe el rol de su invitación, o NOT_ELIGIBLE sin ella", async () => {
  const t = newTest();
  await t.run((ctx) => ctx.db.insert("invitations", { email: "ana@upm.es", role: "staff", status: "active", invitedBy: null, createdAt: 0 }));
  vi.stubEnv("ADMIN_EMAILS", "ana@upm.es,pep@upm.es");
  await signInAs(t, "ana@upm.es");
  await signInAs(t, "pep@upm.es");
  vi.stubEnv("ADMIN_EMAILS", "");
  const ana = await signInAs(t, "ana@upm.es");
  expect(await ana.query(api.users.me, {})).toMatchObject({ role: "staff" });
  await expect(signInAs(t, "pep@upm.es")).rejects.toThrow(/NOT_ELIGIBLE/);
});

test("ticket pasado a refunded + syncAccess → revoked", async () => {
  const t = newTest();
  const ticket = await t.run((ctx) => ctx.db.insert("tickets", { email: "luis@x.es", status: "paid", createdAt: 0 }));
  const luis = await signInAs(t, "luis@x.es");
  await t.run(async (ctx) => {
    await ctx.db.patch(ticket, { status: "refunded" });
    expect(await syncAccess(ctx, "Luis@x.es")).toBeNull();
  });
  await expect(luis.query(api.users.me, {})).rejects.toThrow(/REVOKED/);
});
