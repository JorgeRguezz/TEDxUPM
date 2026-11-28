"use client";

export default function Error() {
  return (
    <main>
      <p aria-live="polite">No tienes acceso con esta sesión. Vuelve a entrar.</p>
      <a href="/login">Entrar</a>
    </main>
  );
}
