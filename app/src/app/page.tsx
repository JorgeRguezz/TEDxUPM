"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export default function Home() {
  const me = useQuery(api.users.me);
  const { signOut } = useAuthActions();
  return (
    <main>
      <p aria-live="polite">{me ? `Hola, ${me.name ?? me.email} · ${me.role}` : "Cargando…"}</p>
      <button type="button" onClick={() => void signOut()}>
        Salir
      </button>
    </main>
  );
}
