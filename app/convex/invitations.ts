import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { env } from "./_generated/server";
import { audit } from "./auditLog";
import { isAdminEmail, syncAccess } from "./lib/eligibility";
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
    // The invitation's role also applies to an existing account (and reactivates it).
    const applied = async (id: Id<"invitations">) => {
      await syncAccess(ctx, email);
      await audit(ctx, ctx.user._id, "invite", id);
      return id;
    };
    const existing = await byEmail(ctx, "invitations", email)
      .filter((q: any) => q.eq(q.field("status"), "active"))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { role: args.role, name: args.name });
      return applied(existing._id);
    }
    const max = capacity();
    if (max !== undefined) {
      // ponytail: full scans, fine at event scale; add counters if it grows.
      const invited = (await ctx.db.query("invitations").collect()).filter((i) => i.status === "active").length;
      const paid = (await ctx.db.query("tickets").collect()).filter((t) => t.status === "paid").length;
      if (invited + paid >= max) throw new ConvexError({ code: "CAPACITY_REACHED" });
    }
    return applied(
      await ctx.db.insert("invitations", {
        email,
        role: args.role,
        name: args.name,
        status: "active",
        invitedBy: ctx.user._id,
        createdAt: Date.now(),
      }),
    );
  },
});

export const revoke = adminMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (email === ctx.user.email) throw new ConvexError({ code: "SELF_REVOKE" });
    // ADMIN_EMAILS outranks invitations, so revoking would not take effect.
    if (isAdminEmail(email)) throw new ConvexError({ code: "ENV_ADMIN" });
    for (const inv of await byEmail(ctx, "invitations", email).collect()) {
      if (inv.status === "active") await ctx.db.patch(inv._id, { status: "revoked" });
    }
    // A paid ticket keeps them as attendee; otherwise the account is revoked.
    await syncAccess(ctx, email);
    await audit(ctx, ctx.user._id, "revoke", (await byEmail(ctx, "users", email).first())?._id);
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
