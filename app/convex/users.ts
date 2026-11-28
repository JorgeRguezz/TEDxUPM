import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, query } from "./_generated/server";
import { normalizeEmail } from "./lib/email";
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
    } else if (isAdminEmail(email) && user.role !== "admin") {
      await ctx.db.patch(userId, { role: "admin" });
    }
    return null;
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId && (await ctx.db.get(userId));
    if (!user) throw new ConvexError({ code: "UNAUTHENTICATED" });
    return { email: user.email, name: user.name, role: user.role };
  },
});
