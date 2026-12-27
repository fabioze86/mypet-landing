"use client";

import { useState, type ComponentProps } from "react";
import { Campo } from "./ui";

/** O React limpa o formulário depois da ação; este campo guarda o que foi digitado. */
export function CampoMantido(props: ComponentProps<typeof Campo>) {
  const [valor, setValor] = useState("");
  return <Campo {...props} value={valor} onChange={(e) => setValor(e.target.value)} />;
}
