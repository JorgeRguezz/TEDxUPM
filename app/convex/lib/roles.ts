import { v, type Infer } from "convex/values";

export const roleValidator = v.union(
  v.literal("attendee"),
  v.literal("speaker"),
  v.literal("staff"),
  v.literal("admin"),
);
export type Role = Infer<typeof roleValidator>;

const rank: Record<Role, number> = { attendee: 0, speaker: 0, staff: 1, admin: 2 };

export const atLeast = (role: Role, min: Role) => rank[role] >= rank[min];
