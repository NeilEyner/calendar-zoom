import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { workspaces } from "@/db/schema";
import {
  checkPinRateLimit,
  clearPinFailures,
  recordPinFailure,
  sessionCookieOptions,
  signSessionToken,
} from "@/lib/auth";

const guestSchema = z.object({
  pin: z.string().min(1).max(32),
  workspaceId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const limit = checkPinRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Demasiados intentos. Intenta nuevamente en ${limit.retryAfterSec} segundos.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = guestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "PIN inválido" }, { status: 400 });
    }

    const rows = parsed.data.workspaceId
      ? await db.select().from(workspaces).where(eq(workspaces.id, parsed.data.workspaceId))
      : await db.select().from(workspaces);

    let matchedWorkspace: (typeof rows)[number] | null = null;
    for (const ws of rows) {
      if (!ws.guestEnabled || !ws.guestPinHash) continue;
      if (await bcrypt.compare(parsed.data.pin, ws.guestPinHash)) {
        matchedWorkspace = ws;
        break;
      }
    }

    if (!matchedWorkspace) {
      recordPinFailure(ip);
      return NextResponse.json({ error: "PIN incorrecto o acceso deshabilitado" }, { status: 401 });
    }

    clearPinFailures(ip);
    const token = await signSessionToken(
      {
        sub: `guest:${matchedWorkspace.id}`,
        workspaceId: matchedWorkspace.id,
        role: "GUEST",
        name: "Ayudante",
      },
      "2d"
    );

    const res = NextResponse.json({ ok: true, workspaceName: matchedWorkspace.name });
    res.cookies.set({ ...sessionCookieOptions(60 * 60 * 24 * 2, req), value: token });
    return res;
  } catch (err) {
    console.error("[auth/guest]", err);
    return NextResponse.json({ error: "Error al verificar PIN" }, { status: 500 });
  }
}
