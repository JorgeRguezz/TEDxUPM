"use client";

import { useSendEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";

export default function Login() {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [sent, setSent] = useState(false);
  return (
    <main>
      <h1>Entrar</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const email = String(new FormData(e.currentTarget).get("email"));
          // Mismo mensaje exista o no el email: no se revela quién tiene entrada.
          await sendMagicLink({ email });
          setSent(true);
        }}
      >
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <button type="submit" disabled={pending}>
          Enviar enlace
        </button>
      </form>
      <p aria-live="polite">
        {sent && "Si tienes entrada, te hemos enviado un enlace. Ábrelo en este mismo navegador."}
      </p>
    </main>
  );
}
