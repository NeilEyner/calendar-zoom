import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "gz_session";

export type SessionRole = "ADMIN" | "COORDINADOR" | "GUEST";

export interface SessionPayload {
  sub: string;
  workspaceId: string;
  role: SessionRole;
  email?: string;
  name?: string;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET debe estar definido (mínimo 32 caracteres recomendado).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload, expiresIn = "14d"): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.workspaceId !== "string" ||
      (payload.role !== "ADMIN" && payload.role !== "COORDINADOR" && payload.role !== "GUEST")
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      workspaceId: payload.workspaceId,
      role: payload.role,
      email: typeof payload.email === "string" ? payload.email : undefined,
      name: typeof payload.name === "string" ? payload.name : undefined,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function isHttpsRequest(req?: Request): boolean {
  if (!req) return process.env.NODE_ENV === "production";
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function sessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 14, req?: Request) {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

// ── Rate limiter para intentos de PIN (5 intentos por 10 min) ──
const pinAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_PIN_ATTEMPTS = 5;
const PIN_WINDOW_MS = 10 * 60 * 1000;

export function checkPinRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = pinAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_PIN_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordPinFailure(key: string): void {
  const now = Date.now();
  const entry = pinAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    pinAttempts.set(key, { count: 1, resetAt: now + PIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearPinFailures(key: string): void {
  pinAttempts.delete(key);
}
