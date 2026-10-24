import { NextRequest, NextResponse } from "next/server";
import { beginTelegramLogin, beginTelegramQrLogin, publicChallenge } from "@/lib/login-challenges";
import { errorResponse } from "@/lib/errors";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body.mode === "qr") {
      const challenge = await beginTelegramQrLogin();
      return NextResponse.json(publicChallenge(challenge), { status: 202 });
    }
    const phone = String(body.phone || "").trim();
    if (!/^\+?[0-9 ()-]{7,24}$/.test(phone)) return NextResponse.json({ error: "Enter a phone number with country code." }, { status: 400 });
    const challenge = await beginTelegramLogin(phone);
    return NextResponse.json(publicChallenge(challenge), { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
