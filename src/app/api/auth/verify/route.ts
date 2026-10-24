import { NextRequest, NextResponse } from "next/server";
import { cancelLoginChallenge, getLoginChallenge, getWebToken, publicChallenge, submitLoginAnswer } from "@/lib/login-challenges";
import { COOKIE_NAME } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const challengeId = String(body.challengeId || "");
    const value = String(body.value || "").trim();
    if (!value || value.length > 256) return NextResponse.json({ error: "Enter the value requested by Telegram." }, { status: 400 });
    const challenge = submitLoginAnswer(challengeId, value);
    return NextResponse.json(publicChallenge(challenge));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  const challenge = getLoginChallenge(id);
  if (!challenge) return NextResponse.json({ error: "This login attempt expired. Start again." }, { status: 404 });
  const token = challenge.phase === "complete" ? getWebToken(challenge) : undefined;
  const response = NextResponse.json(publicChallenge(challenge));
  if (token) {
    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
  }
  return response;
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  cancelLoginChallenge(id);
  return NextResponse.json({ ok: true });
}
