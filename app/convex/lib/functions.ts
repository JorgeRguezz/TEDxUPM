// Adapted from HackSpain (MIT): https://github.com/hackspain/hackspain26
import { customMutation, customQuery } from "convex-helpers/server/customFunctions";
import type { Doc } from "../_generated/dataModel";
import { mutation, query } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getCurrentUser, requireEventOpen, requireRole } from "./access";
import type { Role } from "./roles";

type Resolve = (ctx: QueryCtx | MutationCtx) => Promise<Doc<"users">>;

const q = (resolve: Resolve) =>
  customQuery(query, { args: {}, input: async (ctx) => ({ args: {}, ctx: { user: await resolve(ctx) } }) });
const m = (resolve: Resolve) =>
  customMutation(mutation, { args: {}, input: async (ctx) => ({ args: {}, ctx: { user: await resolve(ctx) } }) });

const min = (role: Role): Resolve => (ctx) => requireRole(ctx, role);

export const authedQuery = q(getCurrentUser);
export const authedMutation = m(getCurrentUser);
export const staffQuery = q(min("staff"));
export const staffMutation = m(min("staff"));
export const adminQuery = q(min("admin"));
export const adminMutation = m(min("admin"));
/** Session plus open event window (admins always pass). */
export const eventMutation = m(async (ctx) => {
  const user = await getCurrentUser(ctx);
  await requireEventOpen(ctx, user);
  return user;
});
