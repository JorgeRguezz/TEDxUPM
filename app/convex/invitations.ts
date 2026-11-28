import { ConvexError, v } from "convex/values";
import { env } from "./_generated/server";
import { isEmail, normalizeEmail } from "./lib/email";
import { adminMutation, adminQuery } from "./lib/functions";
import { roleValidator } from "./lib/roles";

// CAPACITY unset or not a non-negative integer means no limit.
const capacity = () => {
  const n = Number(env.CAPACITY);
  return env.CAPACITY?.trim() && Number.isInteger(n) && n >= 0 ? n : undefined;
};

const byEmail = (ctx: { db: any }, table: "invitations" | "tickets" | "users", email: string) =>
  ctx.db.query(table).withIndex("by_email", (q: any) => q.eq("email", email));

export const create = adminMutation({
  args: { email: v.string(), role: roleValidator, name: v.optional(v.string()) },
  returns: v.id("invitations"),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (!isEmail(email)) throw new ConvexError({ code: "INVALID_EMAIL" });
    if (email === ctx.user.email && args.role !== ctx.user.role) throw new ConvexError({ code: "SELF_ROLE_CHANGE" });
    const existing = await byEmail(ctx, "invitations", email)
      .filter((q: any) => q.eq(q.field("status"), "active"))
      .first();
    // The invitation's role also applies to an existing account (and reactivates it).
    const user = await byEmail(ctx, "users", email).first();
    const applyToUser = () => user && ctx.db.patch(user._id, { role: args.role, status: "active" });
    if (existing) {
      await ctx.db.patch(existing._id, { role: args.role, name: args.name });
      await applyToUser();
      return existing._id;
    }
    const max = capacity();
    if (max !== undefined) {
      // ponytail: full scans, fine at event scale; add counters if it grows.
      const invited = (await ctx.db.query("invitations").collect()).filter((i) => i.status === "active").length;
      const paid = (await ctx.db.query("tickets").collect()).filter((t) => t.status === "paid").length;
      if (invited + paid >= max) throw new ConvexError({ code: "CAPACITY_REACHED" });
    }
    await applyToUser();
    return ctx.db.insert("invitations", {
      email,
      role: args.role,
      name: args.name,
      status: "active",
      invitedBy: ctx.user._id,
      createdAt: Date.now(),
    });
  },
});

export const revoke = adminMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (email === ctx.user.email) throw new ConvexError({ code: "SELF_REVOKE" });
    for (const inv of await byEmail(ctx, "invitations", email).collect()) {
      if (inv.status === "active") await ctx.db.patch(inv._id, { status: "revoked" });
    }
    const paid = await byEmail(ctx, "tickets", email).filter((q: any) => q.eq(q.field("status"), "paid")).first();
    const user = await byEmail(ctx, "users", email).first();
    if (user) await ctx.db.patch(user._id, paid ? { role: "attendee" } : { status: "revoked" });
    return null;
  },
});

export const list = adminQuery({
  args: {},
  returns: v.array(
    v.object({ email: v.string(), role: roleValidator, name: v.optional(v.string()), status: v.union(v.literal("active"), v.literal("revoked")) }),
  ),
  handler: async (ctx) =>
    (await ctx.db.query("invitations").collect()).map(({ email, role, name, status }) => ({ email, role, name, status })),
});
