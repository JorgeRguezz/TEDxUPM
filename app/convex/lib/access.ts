import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { resolveEligibility } from "./eligibility";
import { atLeast, type Role } from "./roles";

type Ctx = QueryCtx | MutationCtx;

export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users">> {
  const userId = await getAuthUserId(ctx);
  const user = userId && (await ctx.db.get(userId));
  if (!user) throw new ConvexError({ code: "UNAUTHENTICATED" });
  if (user.status === "revoked") throw new ConvexError({ code: "REVOKED" });
  // Access is recomputed on every call, so env/invitation/ticket changes apply to open sessions at once.
  const eligibility = user.email && (await resolveEligibility(ctx, user.email));
  if (!eligibility) throw new ConvexError({ code: "REVOKED" });
  return { ...user, role: eligibility.role };
}

export async function requireRole(ctx: Ctx, min: Role) {
  const user = await getCurrentUser(ctx);
  if (!atLeast(user.role, min)) throw new ConvexError({ code: "FORBIDDEN" });
  return user;
}

/** Admins always pass; no configured window means no restriction; the window is [startsAt, endsAt). */
export async function requireEventOpen(ctx: Ctx, user: Doc<"users">) {
  if (user.role === "admin") return;
  const w = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "event")).unique();
  const now = Date.now();
  if ((w?.startsAt !== undefined && now < w.startsAt) || (w?.endsAt !== undefined && now >= w.endsAt)) {
    throw new ConvexError({ code: "EVENT_CLOSED" });
  }
}
