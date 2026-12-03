import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import type { SessionUser, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "arena_dorada_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "arena-dorada-dev-fallback-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

export function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const [salt, keyHex] = storedHash.split(":");
    if (!salt || !keyHex) {
      resolve(false);
      return;
    }
    const keyBuffer = Buffer.from(keyHex, "hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else if (derivedKey.length !== keyBuffer.length) resolve(false);
      else resolve(crypto.timingSafeEqual(derivedKey, keyBuffer));
    });
  });
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.role !== "string") {
      return null;
    }
    return {
      id: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 días
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: decoded.id },
    select: { id: true, email: true, name: true, role: true },
  });

  if (!dbUser) return null;
  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as UserRole,
  };
}

export class RbacError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function checkRoleAccess(
  user: SessionUser | null,
  allowedRoles?: UserRole[]
): SessionUser {
  if (!user) {
    throw new RbacError("Debes iniciar sesión para realizar esta acción.", 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new RbacError(
      `Acceso denegado. Esta acción requiere rol ${allowedRoles
        .map((r) => (r === "ORGANIZER" ? "Organizador" : "Técnico"))
        .join(" o ")}.`,
      403
    );
  }
  return user;
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<SessionUser> {
  const user = await getSessionUser();
  return checkRoleAccess(user, allowedRoles);
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof RbacError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  return NextResponse.json(
    { error: "Error interno del servidor." },
    { status: 500 }
  );
}
