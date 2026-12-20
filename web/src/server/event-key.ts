const invalidKey = () => new Error("EVENT_JWT_PRIVATE_KEY must be a PKCS#8 PEM (BEGIN PRIVATE KEY)");

export const normalizeEventPrivateKey = (value: string): string => {
  const raw = value.replace(/\\n/g, "\n").trim();
  const match = raw.match(/^-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----$/);
  if (!match) throw invalidKey();
  const body = match[1].replace(/\s/g, "");
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body) || body.length % 4 !== 0) throw invalidKey();
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join("\n")}\n-----END PRIVATE KEY-----\n`;
};

export const isEventPrivateKeyPath = (value: string): boolean =>
  value.length <= 256 && !/\s/.test(value) && /\.pem$/i.test(value) &&
  !value.includes("-----") && !value.includes("\\n");
