import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/server";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { sendEmailMagicLink, signInWithEmailMagicLink } = setupEmailMagicLink(auth, {
  component: components.authEmail,
  emailSender: {
    kind: "resend",
    sendEmail: components.resend.lib.sendEmail,
    apiKey: env.RESEND_API_KEY,
    from: `TEDxUniversidad Politecnica Madrid <${env.SENDER_EMAIL}>`,
  },
  url: `${env.SITE_URL ?? "http://localhost:3000"}/sign-in-with-link`,
}).attachUserCallbacks({ createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });
