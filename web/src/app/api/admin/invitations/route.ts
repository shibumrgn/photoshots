import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import {
  createInvitationToken,
  hashInvitationToken,
  INVITATION_MAX_AGE_MS,
  isValidEmail,
  getCurrentUser,
  normalizeEmail,
} from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import {
  getInvitationsCollection,
  getUsersCollection,
} from "@/server/mongodb";
import { sendInvitationEmail } from "@/server/email";
import { hasEmailService } from "@/server/config";

export const runtime = "nodejs";

const getInviteEmail = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return "";
  }

  const body = value as { email?: unknown };
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";

  return isValidEmail(email) ? email : "";
};

export const POST = async (request: NextRequest) => {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return jsonError("Not authenticated.", 401);
  }

  if (currentUser.role !== "admin") {
    return jsonError("Admin access is required.", 403);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const email = getInviteEmail(bodyResult.body);

  if (!email) {
    return jsonError("Enter a valid email address.", 400);
  }

  if (email === currentUser.email) {
    return jsonError("You already have access to Photoshots.", 400);
  }

  const users = await getUsersCollection();
  const existingUser = await users.findOne({ email });

  if (existingUser) {
    return jsonError("An account already exists for this email.", 409);
  }

  const invitations = await getInvitationsCollection();
  const now = new Date();
  const token = createInvitationToken();
  const tokenHash = hashInvitationToken(token);
  const tokenExpiresAt = new Date(now.getTime() + INVITATION_MAX_AGE_MS);
  const invitationId = new ObjectId();

  const previousInvite = await invitations.findOne({ email });

  await invitations.updateOne(
    { email },
    {
      $set: {
        tokenHash,
        tokenExpiresAt,
        invitedByUserId: new ObjectId(currentUser.id),
        invitedByEmail: currentUser.email,
        updatedAt: now,
      },
      $unset: {
        acceptedAt: "",
      },
      $setOnInsert: {
        _id: invitationId,
        email,
        createdAt: now,
      },
    },
    { upsert: true }
  );

  const invitationUrl = new URL("/register", request.nextUrl.origin);
  invitationUrl.searchParams.set("invite", token);
  invitationUrl.searchParams.set("email", email);

  if (!hasEmailService()) {
    return NextResponse.json(
      {
        invitation: {
          email,
          tokenExpiresAt: tokenExpiresAt.toISOString(),
          invitedByEmail: currentUser.email,
        },
        invitationUrl: invitationUrl.toString(),
        message: "Invitation link created. Share it directly with the intended user; it expires in 7 days.",
      },
      { status: previousInvite ? 200 : 201 }
    );
  }

  try {
    await sendInvitationEmail({
      email,
      invitationUrl: invitationUrl.toString(),
      invitedByEmail: currentUser.email,
    });
  } catch (error) {
    if (previousInvite) {
      await invitations.updateOne(
        { _id: previousInvite._id },
        {
          $set: {
            tokenHash: previousInvite.tokenHash,
            tokenExpiresAt: previousInvite.tokenExpiresAt,
            invitedByUserId: previousInvite.invitedByUserId,
            invitedByEmail: previousInvite.invitedByEmail,
            updatedAt: previousInvite.updatedAt,
            ...(previousInvite.acceptedAt
              ? { acceptedAt: previousInvite.acceptedAt }
              : {}),
          },
          ...(!previousInvite.acceptedAt ? { $unset: { acceptedAt: "" } } : {}),
        }
      );
    } else {
      await invitations.deleteOne({ email, tokenHash });
    }

    console.error(error);
    return jsonError("Unable to send invitation email.", 500);
  }

  return NextResponse.json(
    {
      invitation: {
        email,
        tokenExpiresAt: tokenExpiresAt.toISOString(),
        invitedByEmail: currentUser.email,
      },
      message: `Invitation sent to ${email}.`,
    },
    { status: previousInvite ? 200 : 201 }
  );
};
