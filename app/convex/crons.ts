import { cronJobs } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";

// Resend keeps every sent email (recipient included); drop them after 72 h. `olderThan` is in ms.
const olderThan = 72 * 3600 * 1000;

// Crons can only call this component's functions, so schedule the Resend ones from here.
export const cleanupResend = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupOldEmails, { olderThan });
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupAbandonedEmails, { olderThan });
    return null;
  },
});

const crons = cronJobs();
crons.daily("cleanup resend emails", { hourUTC: 3, minuteUTC: 0 }, internal.crons.cleanupResend);
export default crons;
