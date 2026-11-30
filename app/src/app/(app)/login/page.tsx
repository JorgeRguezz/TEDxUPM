"use client";

import { useSendEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";

export default function Login() {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [result, setResult] = useState<"sent" | "failed" | null>(null);
  return (
    <main>
      <h1>Entrar</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const email = String(new FormData(e.currentTarget).get("email"));
          // Mismo mensaje exista o no el email: no se revela quién tiene entrada.
          const res = await sendMagicLink({ email });
          setResult(res.success ? "sent" : "failed");
        }}
      >
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <p>
          <Link href="/privacidad">Política de privacidad</Link>
        </p>
        <button type="submit" disabled={pending}>
          Enviar enlace
        </button>
      </form>
      <p aria-live="polite">
        {result === "sent" && "Si tienes entrada, te hemos enviado un enlace. Ábrelo en este mismo navegador."}
        {result === "failed" && "No se ha podido enviar el enlace. Inténtalo de nuevo en unos minutos."}
      </p>
    </main>
  );
}
