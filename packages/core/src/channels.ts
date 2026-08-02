export const CHANNELS = ["mypetbrasil", "distribuidora", "azpetshop"] as const;

export type Channel = (typeof CHANNELS)[number];

export function isChannel(value: unknown): value is Channel {
  return typeof value === "string" && (CHANNELS as readonly string[]).includes(value);
}

const CHANNEL_DOMAINS: Partial<Record<Channel, string>> = {
  mypetbrasil: "mypetbrasil.com.br",
  distribuidora: "www.distribuidorapetshop.com.br",
};

export function channelDomain(channel: Channel): string {
  const domain = CHANNEL_DOMAINS[channel];
  if (!domain) {
    throw new Error(`Canal sem domínio mapeado: ${channel}`);
  }
  return domain;
}
