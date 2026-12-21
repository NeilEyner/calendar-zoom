import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/auth";

const PUBLIC_PATHS = [
  "/login",
  "/vista-publica",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/guest",
  "/api/auth/register",
  "/api/public",
  "/manifest.json",
  "/favicon.ico",
];

function isPublicPath(pathname: string) {
  if (pathname.startsWith("/_next") || pathname.startsWith("/icons")) return true;
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // El rol GUEST solo puede acceder a /vista-publica y /api/public/*
  if (session.role === "GUEST") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Acceso restringido" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/vista-publica", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
