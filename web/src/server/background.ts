import "server-only";
import { importPKCS8, SignJWT } from "jose";
import { DEFAULT_RAW_PROFILE, DEFAULT_STANDARD_PROFILE, type ProcessPhotoJobV1 } from "@photoshots/contracts";
import { getConfigValue } from "./config";
import { isEventPrivateKeyPath, normalizeEventPrivateKey } from "./event-key";

const required = (key: "BACKGROUND_API_URL" | "BACKGROUND_SERVICE_SECRET" | "EVENT_JWT_PRIVATE_KEY") => {
  const value = getConfigValue(key);
  if (!value) throw new Error(`${key} is required for background processing`);
  return value;
};

const validateBackgroundUrl = (value: string, key: string) => {
  const url = new URL(value);
  const local = process.env.NODE_ENV !== "production" && url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !local) throw new Error(`${key} must use HTTPS outside local development`);
  if (url.username || url.password) throw new Error(`${key} cannot contain URL credentials`);
  return url;
};

export const backgroundConfigured = () => {
  const api = getConfigValue("BACKGROUND_API_URL");
  const events = getConfigValue("NEXT_PUBLIC_BACKGROUND_EVENTS_URL");
  if (!api || !events || !getConfigValue("BACKGROUND_SERVICE_SECRET") || !getConfigValue("EVENT_JWT_PRIVATE_KEY")) return false;
  validateBackgroundUrl(api, "BACKGROUND_API_URL");
  validateBackgroundUrl(events, "NEXT_PUBLIC_BACKGROUND_EVENTS_URL");
  return true;
};

export const submitPhotoJob = async (mediaId: string, generation: number, profileId: typeof DEFAULT_RAW_PROFILE | typeof DEFAULT_STANDARD_PROFILE) => {
  const secret = required("BACKGROUND_SERVICE_SECRET");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("photoshots-web")
    .setAudience("photoshots-background-jobs")
    .setIssuedAt()
    .setExpirationTime("60s")
    .sign(new TextEncoder().encode(secret));
  const job: ProcessPhotoJobV1 = { schemaVersion: 1, mediaId, generation, profileId };
  const response = await fetch(new URL("/internal/jobs/process-photo", validateBackgroundUrl(required("BACKGROUND_API_URL"), "BACKGROUND_API_URL")), {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(job),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Background queue returned HTTP ${response.status}`);
};

export const createEventToken = async (userId: string) => {
  const raw = required("EVENT_JWT_PRIVATE_KEY");
  const source = isEventPrivateKeyPath(raw)
    ? await (await import("node:fs/promises")).readFile(raw, "utf8")
    : raw;
  const pem = normalizeEventPrivateKey(source);
  let key: Awaited<ReturnType<typeof importPKCS8>>;
  try {
    key = await importPKCS8(pem, "RS256");
  } catch {
    throw new Error("EVENT_JWT_PRIVATE_KEY must be a valid PKCS#8 PEM");
  }
  return new SignJWT({})
    .setProtectedHeader({ alg: "RS256" })
    .setSubject(userId)
    .setIssuer("photoshots-web")
    .setAudience("photoshots-events")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
};
