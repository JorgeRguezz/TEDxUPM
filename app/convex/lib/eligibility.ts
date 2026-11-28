import { env, type MutationCtx, type QueryCtx } from "../_generated/server";
import { normalizeEmail } from "./email";
import type { Role } from "./roles";

export const isAdminEmail = (email: string) =>
  (env.ADMIN_EMAILS ?? "").split(",").map(normalizeEmail).includes(normalizeEmail(email));

export async function resolveEligibility(
  ctx: QueryCtx | MutationCtx,
  email: string,
): Promise<{ role: Role; name?: string } | null> {
  email = normalizeEmail(email);
  if (isAdminEmail(email)) return { role: "admin" };
  const invitation = await ctx.db
    .query("invitations")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("status"), "active"))
    .first();
  if (invitation) return { role: invitation.role, name: invitation.name };
  const ticket = await ctx.db
    .query("tickets")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("status"), "paid"))
    .first();
  return ticket ? { role: "attendee" } : null;
}

/** The one place eligibility reaches the user row: `{ role, active }` or `revoked`. Returns the eligibility. */
export async function syncAccess(ctx: MutationCtx, email: string) {
  email = normalizeEmail(email);
  const eligibility = await resolveEligibility(ctx, email);
  const user = await ctx.db.query("users").withIndex("by_email", (q) => q.eq("email", email)).first();
  if (user) await ctx.db.patch(user._id, eligibility ? { role: eligibility.role, status: "active" } : { status: "revoked" });
  return eligibility;
}
