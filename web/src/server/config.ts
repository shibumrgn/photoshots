import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const configPath = join(process.cwd(), ".photoshots", "config.json");

export type SavedConfig = {
  MONGODB_URI: string;
  MONGODB_DATABASE: string;
  ORACLE_MEDIA_BUCKET_NAMESPACE: string;
  ORACLE_MEDIA_BUCKET_REGION: string;
  ORACLE_MEDIA_BUCKET_NAME: string;
  ORACLE_MEDIA_BUCKET_ENDPOINT: string;
  ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID: string;
  ORACLE_MEDIA_BUCKET_TOKEN: string;
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL: string;
  AUTH_JWT_SECRET: string;
};

const requiredKeys: (keyof SavedConfig)[] = [
  "MONGODB_URI", "ORACLE_MEDIA_BUCKET_NAMESPACE", "ORACLE_MEDIA_BUCKET_REGION",
  "ORACLE_MEDIA_BUCKET_NAME", "ORACLE_MEDIA_BUCKET_ENDPOINT",
  "ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID", "ORACLE_MEDIA_BUCKET_TOKEN",
  "AUTH_JWT_SECRET",
];

export const readSavedConfig = (): SavedConfig | null => {
  if (!existsSync(configPath)) return null;
  try {
    return JSON.parse(readFileSync(configPath, "utf8")) as SavedConfig;
  } catch {
    return null;
  }
};

export const getConfigValue = (name: keyof SavedConfig) =>
  readSavedConfig()?.[name] ?? process.env[name] ?? "";

export const hasEmailService = () =>
  Boolean(getConfigValue("RESEND_API_KEY") && getConfigValue("RESEND_FROM_EMAIL"));

export const isConfigured = () =>
  requiredKeys.every((key) => Boolean(readSavedConfig()?.[key]));
