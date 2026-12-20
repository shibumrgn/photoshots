import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import {
  createEmailVerificationToken,
  DEFAULT_STORAGE_LIMIT_BYTES,
  EMAIL_VERIFICATION_MAX_AGE_MS,
  getDefaultUserName,
  hashEmailVerificationToken,
  hashInvitationToken,
  hashPassword,
  toPublicUser,
  validateCredentials,
} from "@/server/auth";
import { getInvitationsCollection, getUsersCollection } from "@/server/mongodb";
import { isDuplicateKeyError, jsonError, readJsonBody } from "@/server/api";
import { sendVerificationEmail } from "@/server/email";
import { hasEmailService } from "@/server/config";

export const runtime = "nodejs";

const getInviteToken = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return "";
  }

  const body = value as { inviteToken?: unknown };

  return typeof body.inviteToken === "string" ? body.inviteToken.trim() : "";
};

export const POST = async (request: NextRequest) => {
  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const credentials = validateCredentials(bodyResult.body);

  if (!credentials) {
    return jsonError("Enter a valid email and a password with at least 8 characters.", 400);
  }

  const inviteToken = getInviteToken(bodyResult.body);

  if (!inviteToken) {
    return jsonError("A valid invitation is required to create an account.", 403);
  }

  try {
    const users = await getUsersCollection();
    const invitations = await getInvitationsCollection();
    const now = new Date();
    const invitation = await invitations.findOne({
      email: credentials.email,
      tokenHash: hashInvitationToken(inviteToken),
      tokenExpiresAt: { $gt: now },
      acceptedAt: { $exists: false },
    });

    if (!invitation) {
      return jsonError("That invitation link is invalid or expired.", 403);
    }

    const userId = new ObjectId();
    const emailEnabled = hasEmailService();
    const verificationToken = emailEnabled ? createEmailVerificationToken() : "";

    await users.insertOne({
      _id: userId,
      name: getDefaultUserName(credentials.email),
      email: credentials.email,
      passwordHash: await hashPassword(credentials.password),
      role: "user",
      storageLimitBytes: DEFAULT_STORAGE_LIMIT_BYTES,
      ...(emailEnabled
        ? {
            emailVerificationTokenHash: hashEmailVerificationToken(verificationToken),
            emailVerificationTokenExpiresAt: new Date(now.getTime() + EMAIL_VERIFICATION_MAX_AGE_MS),
          }
        : { accessApprovedAt: now }),
      createdAt: now,
      updatedAt: now,
    });

    const user = toPublicUser({
      _id: userId,
      name: getDefaultUserName(credentials.email),
      email: credentials.email,
      role: "user",
      storageLimitBytes: DEFAULT_STORAGE_LIMIT_BYTES,
    });
    if (emailEnabled) {
      const verificationUrl = new URL(
        `/api/auth/verify-email?token=${encodeURIComponent(verificationToken)}`,
        request.nextUrl.origin
      ).toString();

      try {
        await sendVerificationEmail({
          email: credentials.email,
          verificationUrl,
        });
      } catch (error) {
        await users.deleteOne({ _id: userId });
        throw error;
      }
    }

    await invitations.updateOne(
      {
        _id: invitation._id,
        acceptedAt: { $exists: false },
      },
      {
        $set: {
          acceptedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json(
      {
        user,
        message: emailEnabled
          ? "Check your email to verify your account before logging in."
          : "Account created. You can log in now.",
      },
      { status: 201 }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return jsonError("An account already exists for this email.", 409);
    }

    console.error(error);
    return jsonError("Unable to create account.", 500);
  }
};
