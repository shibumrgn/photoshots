import "server-only";
export type ConfigKey =
  | "MONGODB_URI" | "MONGODB_DATABASE" | "AUTH_JWT_SECRET"
  | "ORACLE_MEDIA_BUCKET_NAMESPACE" | "ORACLE_MEDIA_BUCKET_REGION"
  | "ORACLE_MEDIA_BUCKET_NAME" | "ORACLE_MEDIA_BUCKET_ENDPOINT"
  | "ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID" | "ORACLE_MEDIA_BUCKET_TOKEN"
  | "RESEND_API_KEY" | "RESEND_FROM_EMAIL"
  | "BACKGROUND_API_URL" | "BACKGROUND_SERVICE_SECRET" | "EVENT_JWT_PRIVATE_KEY" | "NEXT_PUBLIC_BACKGROUND_EVENTS_URL";

const requiredKeys: ConfigKey[] = [
  "MONGODB_URI", "AUTH_JWT_SECRET", "ORACLE_MEDIA_BUCKET_NAMESPACE",
  "ORACLE_MEDIA_BUCKET_REGION", "ORACLE_MEDIA_BUCKET_NAME",
  "ORACLE_MEDIA_BUCKET_ENDPOINT", "ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID",
  "ORACLE_MEDIA_BUCKET_TOKEN",
];

export const getConfigValue = (name: ConfigKey) => process.env[name]?.trim() ?? "";

export const getMissingConfiguration = () => {
  const missing = requiredKeys.filter((key) => !getConfigValue(key));
  if (!getConfigValue("MONGODB_DATABASE")) {
    try {
      if (!new URL(getConfigValue("MONGODB_URI")).pathname.slice(1)) missing.push("MONGODB_DATABASE");
    } catch {
      if (!missing.includes("MONGODB_URI")) missing.push("MONGODB_URI");
    }
  }
  if (Boolean(getConfigValue("RESEND_API_KEY")) !== Boolean(getConfigValue("RESEND_FROM_EMAIL"))) {
    missing.push(getConfigValue("RESEND_API_KEY") ? "RESEND_FROM_EMAIL" : "RESEND_API_KEY");
  }
  return [...new Set(missing)];
};

export const hasEmailService = () =>
  Boolean(getConfigValue("RESEND_API_KEY") && getConfigValue("RESEND_FROM_EMAIL"));

export const isConfigured = () => getMissingConfiguration().length === 0;
