import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { normalizeEmail } from "./lib/email";
import { roleValidator } from "./lib/roles";
import { adminMutation, authedQuery } from "./lib/functions";
import { isAdminEmail, resolveEligibility } from "./lib/eligibility";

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
    const eligibility = email && (await resolveEligibility(ctx, email));
    if (!email || !eligibility) throw new ConvexError({ code: "NOT_ELIGIBLE" });
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError({ code: "NOT_ELIGIBLE" });
    if (!user.email) {
      await ctx.db.patch(userId, { email, role: eligibility.role, name: eligibility.name });
    } else if (user.status === "revoked") {
      await ctx.db.patch(userId, { status: "active", role: eligibility.role });
    } else if (isAdminEmail(email) && user.role !== "admin") {
      await ctx.db.patch(userId, { role: "admin" });
    }
    return null;
  },
});

export const me = authedQuery({
  args: {},
  returns: v.object({ email: v.optional(v.string()), name: v.optional(v.string()), role: roleValidator }),
  handler: async (ctx) => ({ email: ctx.user.email, name: ctx.user.name, role: ctx.user.role }),
});

export const setRole = adminMutation({
  args: { userId: v.id("users"), role: roleValidator },
  returns: v.null(),
  handler: async (ctx, { userId, role }) => {
    if (userId === ctx.user._id) throw new ConvexError({ code: "SELF_ROLE_CHANGE" });
    await ctx.db.patch(userId, { role });
    return null;
  },
});
