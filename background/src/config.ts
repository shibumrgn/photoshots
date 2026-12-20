import { readFileSync } from "node:fs";
import { isEventPublicKeyPath, normalizeEventPublicKey } from "./event-key";

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const pemValue = (name: string): string => {
  const value = required(name);
  const source = isEventPublicKeyPath(value) ? readFileSync(value, "utf8") : value;
  return normalizeEventPublicKey(source);
};

export const config = {
  port: Number(process.env.PORT ?? 4000),
  host: process.env.BACKGROUND_BIND_HOST?.trim() || "0.0.0.0",
  webOrigin: required("WEB_ORIGIN"),
  mongodbUri: required("MONGODB_URI"),
  mongodbDatabase: process.env.MONGODB_DATABASE?.trim() ||
    decodeURIComponent(new URL(required("MONGODB_URI")).pathname.slice(1)),
  redisUrl: required("REDIS_URL"),
  redisPrefix: process.env.REDIS_PREFIX?.trim() || "photoshots",
  serviceSecret: required("BACKGROUND_SERVICE_SECRET"),
  eventPublicKey: pemValue("EVENT_JWT_PUBLIC_KEY"),
  oracleBucket: required("ORACLE_MEDIA_BUCKET_NAME"),
  oracleEndpoint: required("ORACLE_MEDIA_BUCKET_ENDPOINT"),
  oracleRegion: required("ORACLE_MEDIA_BUCKET_REGION"),
  oracleAccessKey: required("ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID"),
  oracleSecretKey: required("ORACLE_MEDIA_BUCKET_TOKEN"),
  rawtherapeeCache: process.env.RAWTHERAPEE_CACHE_DIR?.trim() || ".rawtherapee",
  rawtherapeeCli: process.env.RAWTHERAPEE_CLI?.trim() || "",
};

if (!Number.isSafeInteger(config.port) || config.port < 1 || config.port > 65535) {
  throw new Error("PORT must be a valid TCP port");
}
if (!config.mongodbDatabase) throw new Error("MONGODB_DATABASE is required");
if (!/^[a-zA-Z0-9_-]{1,64}$/.test(config.redisPrefix)) {
  throw new Error("REDIS_PREFIX must be 1-64 letters, numbers, underscores, or hyphens");
}
if (config.serviceSecret.length < 32) throw new Error("BACKGROUND_SERVICE_SECRET must be at least 32 characters");
if (!config.webOrigin.startsWith("https://") && !config.webOrigin.startsWith("http://localhost:")) {
  throw new Error("WEB_ORIGIN must be HTTPS outside local development");
}
