import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { normalizeEmail } from "./lib/email";
import { roleValidator } from "./lib/roles";
import { authedQuery } from "./lib/functions";
import { syncAccess } from "./lib/eligibility";

const method = v.object({ name: v.literal("emailMagicLink"), profile: v.object({}) });

export const createUser = internalMutation({
  args: { method },
  returns: v.id("users"),
  handler: (ctx) => ctx.db.insert("users", { role: "attendee", status: "active", createdAt: Date.now() }),
});

export const onSignIn = internalMutation({
  args: { method, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    // The component keeps the typed case; store and match the normalized form.
    const primary = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId });
    const email = primary && normalizeEmail(primary);
    const user = await ctx.db.get(userId);
    if (!email || !user) throw new ConvexError({ code: "NOT_ELIGIBLE" });
    if (!user.email) await ctx.db.patch(userId, { email });
    // Every sign-in re-applies eligibility (e.g. removed from ADMIN_EMAILS); throwing rolls the writes back.
    const eligibility = await syncAccess(ctx, email);
    if (!eligibility) throw new ConvexError({ code: "NOT_ELIGIBLE" });
    if (!user.email && eligibility.name) await ctx.db.patch(userId, { name: eligibility.name });
    return null;
  },
});

export const me = authedQuery({
  args: {},
  returns: v.object({ email: v.optional(v.string()), name: v.optional(v.string()), role: roleValidator }),
  handler: async (ctx) => ({ email: ctx.user.email, name: ctx.user.name, role: ctx.user.role }),
});
