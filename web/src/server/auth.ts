import { cookies } from "next/headers";
import { createHash, randomBytes } from "crypto";
import { ObjectId } from "mongodb";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { getUsersCollection, type UserDocument } from "./mongodb";
import { getConfigValue } from "./config";

export const SESSION_COOKIE_NAME = "photoshots_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const EMAIL_VERIFICATION_MAX_AGE_MS = 1000 * 60 * 60 * 24;
export const INVITATION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7;
export const DEFAULT_STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024;
const PASSWORD_MIN_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PublicUser = {
  id: string;
  name?: string;
  email: string;
  pinnedAlbumIds: string[];
  role: "user" | "admin";
  storageLimitBytes: number;
};

export type AuthCredentials = {
  email: string;
  password: string;
};

const getJwtSecret = () => {
  const secret = getConfigValue("AUTH_JWT_SECRET");

  if (!secret || secret.length < 32 || /^(replace|change|example|dummy)/i.test(secret)) {
    throw new Error("AUTH_JWT_SECRET must be a unique, randomly generated secret");
  }

  return new TextEncoder().encode(secret);
};

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const isValidEmail = (email: string) => EMAIL_PATTERN.test(email);

export const getDefaultUserName = (email: string) => {
  const localPart = email.split("@")[0]?.trim();

  return localPart || "Photoshots user";
};

export const normalizeUserName = (name: string) =>
  name.trim().replace(/\s+/g, " ");

export const validateCredentials = (
  value: unknown
): AuthCredentials | null => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const credentials = value as Partial<Record<keyof AuthCredentials, unknown>>;
  const email =
    typeof credentials.email === "string"
      ? normalizeEmail(credentials.email)
      : "";
  const password =
    typeof credentials.password === "string" ? credentials.password : "";

  if (!isValidEmail(email) || password.length < PASSWORD_MIN_LENGTH) {
    return null;
  }

  return { email, password };
};

export const toPublicUser = (
  user: Pick<
    UserDocument,
    "_id" | "email" | "name" | "pinnedAlbumIds" | "role" | "storageLimitBytes"
  >
) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  pinnedAlbumIds: user.pinnedAlbumIds?.map((id) => id.toString()) ?? [],
  role: user.role ?? "user",
  storageLimitBytes: user.storageLimitBytes ?? DEFAULT_STORAGE_LIMIT_BYTES,
});

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

export const verifyPassword = (password: string, passwordHash: string) =>
  bcrypt.compare(password, passwordHash);

export const isBootstrapAdminEmail = (email: string) => {
  const adminEmail = process.env.ADMIN_USER
    ? normalizeEmail(process.env.ADMIN_USER)
    : "";

  return Boolean(adminEmail && email === adminEmail);
};

export const bootstrapAdminUser = async () => {
  const adminEmail = process.env.ADMIN_USER
    ? normalizeEmail(process.env.ADMIN_USER)
    : "";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";

  if (!adminEmail && !adminPassword) {
    return;
  }

  if (!isValidEmail(adminEmail)) {
    throw new Error(
      "ADMIN_USER must be a valid email and ADMIN_PASSWORD must be at least 8 characters"
    );
  }

  const users = await getUsersCollection();
  if (await users.findOne({ email: adminEmail })) return;
  if (adminPassword.length < PASSWORD_MIN_LENGTH) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters for the first admin login");
  }
  const now = new Date();

  try {
    await users.insertOne({
      _id: new ObjectId(), name: "Admin", email: adminEmail, role: "admin",
      passwordHash: await hashPassword(adminPassword),
      storageLimitBytes: DEFAULT_STORAGE_LIMIT_BYTES,
      emailVerifiedAt: now, createdAt: now, updatedAt: now,
    });
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
  }
};

export const createEmailVerificationToken = () => randomBytes(32).toString("hex");

export const hashEmailVerificationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const createInvitationToken = () => randomBytes(32).toString("hex");

export const hashInvitationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const createSessionToken = async (user: PublicUser) => {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret());
};

export const verifySessionToken = async (token: string) => {
  const { payload } = await jwtVerify(token, getJwtSecret());

  if (!payload.sub || typeof payload.email !== "string") {
    return null;
  }

  return {
    id: payload.sub,
    email: payload.email,
  };
};

export const getCurrentUser = async (): Promise<PublicUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const sessionUser = await verifySessionToken(token);

    if (!sessionUser || !ObjectId.isValid(sessionUser.id)) {
      return null;
    }

    const users = await getUsersCollection();
    const user = await users.findOne({
      _id: new ObjectId(sessionUser.id),
      email: sessionUser.email,
      $or: [
        { emailVerifiedAt: { $exists: true } },
        { accessApprovedAt: { $exists: true } },
      ],
    });

    return user ? toPublicUser(user) : null;
  } catch {
    return null;
  }
};

export const sessionCookieOptions = {
  httpOnly: true,
  maxAge: SESSION_MAX_AGE_SECONDS,
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
