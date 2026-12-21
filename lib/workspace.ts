import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { NextResponse } from "next/server";
import { getSessionFromCookies, type SessionPayload } from "./auth";

export class UnauthorizedError extends Error {
  constructor(message = "No autorizado") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Acceso denegado") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Obtiene la sesión actual o lanza UnauthorizedError.
 * Por defecto requiere rol ADMIN o COORDINADOR (las rutas públicas usan requireGuestOrAdmin).
 */
export async function requireSession(options?: { allowGuest?: boolean }): Promise<SessionPayload> {
  const session = await getSessionFromCookies();
  if (!session) {
    throw new UnauthorizedError();
  }
  if (!options?.allowGuest && session.role === "GUEST") {
    throw new ForbiddenError("Solo administradores o coordinadores.");
  }
  return session;
}

/**
 * Helper multi-tenant obligatorio: todas las queries deben filtrar por workspaceId.
 */
export function scoped<T extends { workspaceId: PgColumn }>(
  table: T,
  workspaceId: string,
  ...extra: (SQL | undefined)[]
): SQL {
  const validExtra = extra.filter((x): x is SQL => Boolean(x));
  if (validExtra.length === 0) {
    return eq(table.workspaceId, workspaceId);
  }
  return and(eq(table.workspaceId, workspaceId), ...validExtra)!;
}

export function handleApiError(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  console.error("[API Error]", err);
  return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
}
