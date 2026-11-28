import { ConvexError, v } from "convex/values";
import { audit } from "./auditLog";
import { adminMutation, authedQuery } from "./lib/functions";

const window = v.object({ startsAt: v.optional(v.number()), endsAt: v.optional(v.number()) });

export const eventWindow = authedQuery({
  args: {},
  returns: window,
  handler: async (ctx) => {
    const w = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "event")).unique();
    return { startsAt: w?.startsAt, endsAt: w?.endsAt };
  },
});

export const setEventWindow = adminMutation({
  args: { startsAt: v.number(), endsAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { startsAt, endsAt }) => {
    if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || startsAt >= endsAt) throw new ConvexError({ code: "INVALID_WINDOW" });
    const w = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "event")).unique();
    if (w) await ctx.db.patch(w._id, { startsAt, endsAt });
    else await ctx.db.insert("settings", { key: "event", startsAt, endsAt });
    await audit(ctx, ctx.user._id, "setEventWindow");
    return null;
  },
});
