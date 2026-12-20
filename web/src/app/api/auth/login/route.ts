import { NextRequest, NextResponse } from "next/server";
import {
  bootstrapAdminUser,
  createSessionToken,
  isBootstrapAdminEmail,
  sessionCookieOptions,
  SESSION_COOKIE_NAME,
  toPublicUser,
  validateCredentials,
  verifyPassword,
} from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getUsersCollection } from "@/server/mongodb";
import { clearLoginAttempts, recordLoginAttempt } from "@/server/login-limit";

export const runtime = "nodejs";

export const POST = async (request: NextRequest) => {
  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const credentials = validateCredentials(bodyResult.body);

  if (!credentials) {
    return jsonError("Invalid email or password.", 401);
  }

  try {
    if (!(await recordLoginAttempt(credentials.email))) {
      return jsonError("Too many login attempts. Try again in 15 minutes.", 429);
    }

    if (isBootstrapAdminEmail(credentials.email)) {
      await bootstrapAdminUser();
    }

    const users = await getUsersCollection();
    const userDocument = await users.findOne({ email: credentials.email });

    if (
      !userDocument ||
      !(await verifyPassword(credentials.password, userDocument.passwordHash))
    ) {
      return jsonError("Invalid email or password.", 401);
    }

    if (!userDocument.emailVerifiedAt && !userDocument.accessApprovedAt) {
      return jsonError("Verify your email before logging in.", 401);
    }

    await clearLoginAttempts(credentials.email);

    const user = toPublicUser(userDocument);
    const token = await createSessionToken(user);
    const response = NextResponse.json({ user });

    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions);

    return response;
  } catch (error) {
    console.error(error);
    return jsonError("Unable to log in.", 500);
  }
};
