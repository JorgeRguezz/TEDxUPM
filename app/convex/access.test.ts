import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { requireEventOpen } from "./lib/access";
import { newTest, signInAs } from "./test.setup";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const invite = (t: ReturnType<typeof newTest>, email: string, role: "staff" | "attendee") =>
  t.run((ctx) => ctx.db.insert("invitations", { email, role, status: "active", invitedBy: null, createdAt: 0 }));

test("me sin sesión → UNAUTHENTICATED", async () => {
  await expect(newTest().query(api.users.me, {})).rejects.toThrow(/UNAUTHENTICATED/);
});

test("usuario revocado → REVOKED", async () => {
  const t = newTest();
  await invite(t, "r@x.es", "attendee");
  const r = await signInAs(t, "r@x.es");
  await t.run(async (ctx) => {
    const u = (await ctx.db.query("users").collect())[0]!;
    await ctx.db.patch(u._id, { status: "revoked" });
  });
  await expect(r.query(api.users.me, {})).rejects.toThrow(/REVOKED/);
});

test("setEventWindow: attendee y staff → FORBIDDEN, admin → ok y eventWindow lo devuelve", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  await invite(t, "a@x.es", "attendee");
  await invite(t, "s@x.es", "staff");
  const a = await signInAs(t, "a@x.es");
  const s = await signInAs(t, "s@x.es");
  const admin = await signInAs(t, "jefa@upm.es");
  for (const u of [a, s]) await expect(u.mutation(api.settings.setEventWindow, { startsAt: 1, endsAt: 2 })).rejects.toThrow(/FORBIDDEN/);
  await admin.mutation(api.settings.setEventWindow, { startsAt: 10, endsAt: 20 });
  await admin.mutation(api.settings.setEventWindow, { startsAt: 11, endsAt: 21 }); // upsert
  expect(await a.query(api.settings.eventWindow, {})).toEqual({ startsAt: 11, endsAt: 21 });
  expect(await t.run((ctx) => ctx.db.query("settings").collect())).toHaveLength(1);
});

test("setEventWindow con startsAt >= endsAt → INVALID_WINDOW", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  const admin = await signInAs(t, "jefa@upm.es");
  await expect(admin.mutation(api.settings.setEventWindow, { startsAt: 5, endsAt: 5 })).rejects.toThrow(/INVALID_WINDOW/);
  await expect(admin.mutation(api.settings.setEventWindow, { startsAt: NaN, endsAt: 1 })).rejects.toThrow(/INVALID_WINDOW/);
  await expect(admin.mutation(api.settings.setEventWindow, { startsAt: 1, endsAt: Infinity })).rejects.toThrow(/INVALID_WINDOW/);
});

test("setEventWindow escribe auditLog", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const admin = await signInAs(newTest(), "jefa@upm.es");
  await admin.mutation(api.settings.setEventWindow, { startsAt: 1, endsAt: 2 });
  expect(await admin.query(api.auditLog.list, {})).toMatchObject([{ action: "setEventWindow" }]);
});

test("eventWindow sin configurar → {}", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  const admin = await signInAs(t, "jefa@upm.es");
  expect(await admin.query(api.settings.eventWindow, {})).toEqual({});
});

test("requireEventOpen: sin ventana pasa; fuera EVENT_CLOSED para attendee, admin pasa", async () => {
  vi.useFakeTimers(); // convex-test freezes Date.now per call, so set the time between calls
  const t = newTest();
  const ids = await t.run(async (ctx) => ({
    attendee: await ctx.db.insert("users", { role: "attendee", status: "active", createdAt: 0 }),
    admin: await ctx.db.insert("users", { role: "admin", status: "active", createdAt: 0 }),
  }));
  const check = (who: "attendee" | "admin", now: number) => {
    vi.setSystemTime(now);
    return t.run(async (ctx) => requireEventOpen(ctx, (await ctx.db.get(ids[who]))!));
  };
  const b = Date.now() + 60_000; // convex-test never goes back before its last commit, so only move forward
  await check("attendee", b); // no window configured
  await t.run((ctx) => ctx.db.insert("settings", { key: "event", startsAt: b + 100, endsAt: b + 2000 }));
  await expect(check("attendee", b)).rejects.toThrow(/EVENT_CLOSED/); // before start
  await check("admin", b);
  await check("attendee", b + 100); // startsAt inclusive
  await check("attendee", b + 1999);
  await expect(check("attendee", b + 2000)).rejects.toThrow(/EVENT_CLOSED/); // endsAt exclusive
  await check("admin", b + 5000);
});

test("sale de ADMIN_EMAILS con sesión abierta → REVOKED en la siguiente llamada", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  const jefa = await signInAs(t, "jefa@upm.es");
  vi.stubEnv("ADMIN_EMAILS", "");
  await expect(jefa.query(api.users.me, {})).rejects.toThrow(/REVOKED/);
});

test("rol cambiado por invitations.create se ve al instante en me", async () => {
  vi.stubEnv("ADMIN_EMAILS", "jefa@upm.es");
  const t = newTest();
  const admin = await signInAs(t, "jefa@upm.es");
  await admin.mutation(api.invitations.create, { email: "bea@x.es", role: "attendee" });
  const bea = await signInAs(t, "bea@x.es");
  await t.run(async (ctx) => {
    const inv = (await ctx.db.query("invitations").collect()).find((i) => i.email === "bea@x.es")!;
    await ctx.db.patch(inv._id, { role: "staff" }); // sin syncAccess: el rol efectivo sale de la elegibilidad
  });
  expect((await bea.query(api.users.me, {})).role).toBe("staff");
});

test("ticket pasado a refunded en la base de datos (sin syncAccess) → REVOKED", async () => {
  const t = newTest();
  const ticket = await t.run((ctx) => ctx.db.insert("tickets", { email: "luis@x.es", status: "paid", createdAt: 0 }));
  const luis = await signInAs(t, "luis@x.es");
  await t.run((ctx) => ctx.db.patch(ticket, { status: "refunded" }));
  await expect(luis.query(api.users.me, {})).rejects.toThrow(/REVOKED/);
});
