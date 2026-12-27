"use client";

import { useState, type ComponentProps } from "react";
import { Campo } from "./ui";

/** O React limpa o formulário depois da ação; este campo guarda o que foi digitado. */
export function CampoMantido({ defaultValue, ...props }: ComponentProps<typeof Campo>) {
  const [valor, setValor] = useState(String(defaultValue ?? ""));
  return <Campo {...props} value={valor} onChange={(e) => setValor(e.target.value)} />;
}

/** O mesmo para um texto de várias linhas. */
export function AreaMantida({ defaultValue, ...props }: ComponentProps<"textarea">) {
  const [valor, setValor] = useState(String(defaultValue ?? ""));
  return <textarea {...props} value={valor} onChange={(e) => setValor(e.target.value)} />;
}
