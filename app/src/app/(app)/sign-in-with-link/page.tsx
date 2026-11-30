"use client";

import { useSignInWithEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { api } from "../../../../convex/_generated/api";

// El código de error de Convex llega en userError.cause (ConvexError) o en su mensaje.
const isNotEligible = (e: unknown) => {
  const cause = (e as { cause?: { data?: { code?: string }; message?: string } })?.cause;
  return cause?.data?.code === "NOT_ELIGIBLE" || /NOT_ELIGIBLE/.test(String(cause?.message ?? ""));
};

function SignInWithLink({ emailCode }: { emailCode: string }) {
  const router = useRouter();
  const state = useSignInWithEmailMagicLink(api.auth, { emailCode });
  useEffect(() => {
    if (state.status === "complete") router.replace("/cuenta/");
  }, [state.status, router]);

  return (
    <main>
      <p aria-live="polite">
        {state.status === "loading" && "Entrando…"}
        {state.status === "error" &&
          (isNotEligible(state.userError)
            ? "Este email no tiene entrada ni invitación."
            : "El enlace no es válido o ha caducado. Ábrelo en el mismo navegador donde lo pediste.")}
      </p>
      {state.status === "error" && <a href="/login">Volver a entrar</a>}
    </main>
  );
}

function Page() {
  const code = useSearchParams().get("code");
  if (!code) {
    return (
      <main>
        <p>Enlace incompleto.</p>
        <a href="/login">Volver a entrar</a>
      </main>
    );
  }
  return <SignInWithLink emailCode={code} />;
}

export default function SignInWithLinkPage() {
  return (
    <Suspense>
      <Page />
    </Suspense>
  );
}
