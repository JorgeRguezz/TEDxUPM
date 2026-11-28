import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { adminQuery } from "./lib/functions";

export const auditAction = v.union(v.literal("invite"), v.literal("revoke"), v.literal("setEventWindow"));

/** `target` is a document id, never an email. */
export const audit = (ctx: MutationCtx, actorId: Id<"users">, action: typeof auditAction.type, target?: string) =>
  ctx.db.insert("auditLog", { actorId, action, target, at: Date.now() });

export const list = adminQuery({
  args: {},
  returns: v.array(v.object({ actorId: v.id("users"), action: auditAction, target: v.optional(v.string()), at: v.number() })),
  handler: async (ctx) =>
    (await ctx.db.query("auditLog").order("desc").take(200)).map(({ actorId, action, target, at }) => ({ actorId, action, target, at })),
});
