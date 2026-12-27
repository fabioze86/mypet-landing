"use client";

import { loginCliente } from "@/lib/login-cliente";

export function Sair() {
  return (
    <button
      type="button"
      className="min-h-11 text-sm underline"
      onClick={async () => {
        await loginCliente.signOut();
        window.location.assign("/entrar");
      }}
    >
      Sair
    </button>
  );
}
