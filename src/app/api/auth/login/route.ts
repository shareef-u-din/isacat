import { NextResponse } from "next/server";
import { loginSchema } from "@/features/auth/auth-schema";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";
import { authenticateDemoUser } from "@/services/auth-service";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400, headers: noStore },
    );
  }

  const credentials = loginSchema.safeParse(body);
  if (!credentials.success) {
    return NextResponse.json(
      { message: "Enter a valid email address and password." },
      { status: 400, headers: noStore },
    );
  }

  const user = await authenticateDemoUser(credentials.data);
  if (!user) {
    return NextResponse.json(
      { message: "Invalid email address or password." },
      { status: 401, headers: noStore },
    );
  }

  const token = await createSessionToken(user);
  const response = NextResponse.json({ user }, { headers: noStore });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
