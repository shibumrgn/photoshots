export const normalizeEventPublicKey = (value: string): string => {
  const raw = value.replace(/\\n/g, "\n").trim();
  const match = raw.match(/^-----BEGIN PUBLIC KEY-----([\s\S]*?)-----END PUBLIC KEY-----$/);
  if (!match) throw new Error("EVENT_JWT_PUBLIC_KEY must be an SPKI PEM (BEGIN PUBLIC KEY)");
  const body = match[1].replace(/\s/g, "");
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body) || body.length % 4 !== 0) {
    throw new Error("EVENT_JWT_PUBLIC_KEY must be a valid SPKI PEM");
  }
  return `-----BEGIN PUBLIC KEY-----\n${body.match(/.{1,64}/g)?.join("\n")}\n-----END PUBLIC KEY-----\n`;
};

export const isEventPublicKeyPath = (value: string): boolean =>
  value.length <= 256 && !/\s/.test(value) && /\.pem$/i.test(value) &&
  !value.includes("-----") && !value.includes("\\n");
