export const ALL_CHANNEL_KINDS = ["mypetbrasil", "distribuidora", "ffa_fabrica", "azpetshop", "buzzpet"] as const;

export const CHANNELS = ALL_CHANNEL_KINDS;

export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  mypetbrasil: "My Pet Brasil",
  distribuidora: "Distribuidora",
  ffa_fabrica: "FFA Fábrica",
  azpetshop: "AZ Pet Shop",
  buzzpet: "Buzzpet",
};

export function isChannel(value: unknown): value is Channel {
  return typeof value === "string" && (CHANNELS as readonly string[]).includes(value);
}
