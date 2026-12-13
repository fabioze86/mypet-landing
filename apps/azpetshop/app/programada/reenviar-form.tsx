// apps/azpetshop/app/programada/reenviar-form.tsx
"use client";

import { useState, useTransition } from "react";
import { clientConfig } from "@/client.config";
import { reenviarLink } from "./actions";

const { palette: P } = clientConfig;

export function ReenviarForm() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setMsg((await reenviarLink(email)).message));
      }}
      style={{ display: "grid", gap: 10 }}
    >
      <label style={{ display: "grid", gap: 4, fontWeight: 700, color: P.navy }}>
        E-mail usado na compra
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" style={{ padding: "10px 12px", border: `1.5px solid ${P.gray200}`, borderRadius: 10, fontSize: 15 }} />
      </label>
      <button type="submit" disabled={pending} style={{ padding: 12, borderRadius: 100, border: "none", background: P.pink, color: "#fff", fontWeight: 800 }}>
        {pending ? "Enviando…" : "Enviar meu link"}
      </button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
