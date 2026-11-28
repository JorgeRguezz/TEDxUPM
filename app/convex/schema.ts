import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { auditAction } from "./auditLog";
import { roleValidator } from "./lib/roles";

const status = v.union(v.literal("active"), v.literal("revoked"));

export default defineSchema({
  users: defineTable({
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: roleValidator,
    status,
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role"]),
  invitations: defineTable({
    email: v.string(),
    role: roleValidator,
    name: v.optional(v.string()),
    status,
    invitedBy: v.union(v.id("users"), v.null()),
    createdAt: v.number(),
  }).index("by_email", ["email"]),
  tickets: defineTable({
    email: v.string(),
    status: v.union(v.literal("paid"), v.literal("refunded")),
    createdAt: v.number(),
  }).index("by_email", ["email"]),
  settings: defineTable({
    key: v.literal("event"),
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
  }).index("by_key", ["key"]),
  auditLog: defineTable({
    actorId: v.id("users"),
    action: auditAction,
    target: v.optional(v.string()),
    at: v.number(),
  }),
});
