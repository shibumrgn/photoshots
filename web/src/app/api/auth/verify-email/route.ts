import { NextRequest, NextResponse } from "next/server";
import { hashEmailVerificationToken } from "@/server/auth";
import { getUsersCollection } from "@/server/mongodb";

export const runtime = "nodejs";

const redirectToLogin = (request: NextRequest, params: Record<string, string>) => {
  const url = new URL("/login", request.nextUrl.origin);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  return NextResponse.redirect(url);
};

export const GET = async (request: NextRequest) => {
  const token = request.nextUrl.searchParams.get("token");

  if (!token) {
    return redirectToLogin(request, { verification: "invalid" });
  }

  try {
    const users = await getUsersCollection();
    const now = new Date();
    const result = await users.findOneAndUpdate(
      {
        emailVerificationTokenHash: hashEmailVerificationToken(token),
        emailVerificationTokenExpiresAt: { $gt: now },
        emailVerifiedAt: { $exists: false },
      },
      {
        $set: {
          emailVerifiedAt: now,
          updatedAt: now,
        },
        $unset: {
          emailVerificationTokenHash: "",
          emailVerificationTokenExpiresAt: "",
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      return redirectToLogin(request, { verification: "invalid" });
    }

    return redirectToLogin(request, { verified: "1" });
  } catch (error) {
    console.error(error);
    return redirectToLogin(request, { verification: "invalid" });
  }
};
