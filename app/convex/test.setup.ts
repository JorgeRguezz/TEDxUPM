/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { registerEmail, registerResendStub, sentEmails } from "@convex-dev/auth/components/email/test";
import { api } from "./_generated/api";
import schema from "./schema";

// auth.ts reads these when it loads; the dev deployment has the real ones.
process.env.RESEND_API_KEY ??= "re_test_key";
process.env.SENDER_EMAIL ??= "auth@example.com";
process.env.SITE_URL ??= "http://localhost:3000";
process.env.CONVEX_CLOUD_URL ??= "https://convex.test"; // token issuer

const modules = import.meta.glob("./**/*.ts");

export function newTest() {
  const t = convexTest(schema, modules);
  registerCore(t);
  registerEmail(t);
  registerResendStub(t);
  // The email component rate-limits by client IP, so requests need one.
  return t.withRequestMetadata({ ip: "127.0.0.1" });
}

type T = ReturnType<typeof newTest>;

export async function signInAs(t: T, email: string) {
  const sent = await t.mutation(api.auth.sendEmailMagicLink, { email });
  if (!sent.success) throw new Error(sent.userError.error);
  // `as never`: the accessor has runInComponent at runtime but not in its type.
  // The 2.x email is plain text with the link in it (no html).
  const link = (await sentEmails(t as never)).at(-1)?.text?.match(/https?:\/\/\S+/)?.[0];
  const emailCode = link && new URL(link).searchParams.get("code");
  if (!emailCode) throw new Error("No sign-in link in the email");
  const res = await t.mutation(api.auth.signInWithEmailMagicLink, { emailCode, browserSecret: sent.browserSecret });
  if (res.status !== "complete") throw new Error(res.userError.error);
  return t.withIdentity(sessionIdentity(res.tokens));
}
