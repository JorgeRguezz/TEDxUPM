"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "../../convex/_generated/api";

export default function Home() {
  const me = useQuery(api.users.me);
  const { signOut } = useAuthActions();
  const router = useRouter();
  if (me === null) {
    return (
      <main>
        <p aria-live="polite">No hay sesión activa.</p>
        <a href="/login">Entrar</a>
      </main>
    );
  }
  return (
    <main>
      <p aria-live="polite">{me ? `Hola, ${me.name ?? me.email} · ${me.role}` : "Cargando…"}</p>
      <button
        type="button"
        onClick={async () => {
          await signOut();
          router.replace("/login");
        }}
      >
        Salir
      </button>
    </main>
  );
}
