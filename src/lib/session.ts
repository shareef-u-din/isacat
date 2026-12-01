import { errors, jwtVerify, SignJWT } from "jose";
import { authUserSchema, type AuthUser } from "@/features/auth/auth-schema";

export const SESSION_COOKIE = "isacat_demo_session";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};

const SESSION_ISSUER = "isacat-demo";
const SESSION_AUDIENCE = "isacat-demo";

function getSessionKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || new TextEncoder().encode(secret).length < 32) {
    throw new Error(
      "SESSION_SECRET must contain at least 32 bytes. Run npm run setup:demo.",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: AuthUser): Promise<string> {
  return new SignJWT({ user: authUserSchema.parse(user) })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSessionKey());
}

export async function verifySessionToken(
  token: string | undefined,
): Promise<AuthUser | null> {
  if (!token) {
    return null;
  }

  const key = getSessionKey();
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      requiredClaims: ["exp", "iat", "iss", "aud"],
    });
    const user = authUserSchema.safeParse(payload.user);
    return user.success ? user.data : null;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      return null;
    }
    throw error;
  }
}
