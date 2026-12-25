"use client";

import { useClientConfig } from "../../theme";

export function ProductHighlights({ bullets }: { bullets: string[] }) {
  const { palette } = useClientConfig();
  if (bullets.length === 0) return null;
  return (
    <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, color: palette.gray800, fontSize: 15, lineHeight: 1.5 }}>
      {bullets.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}
