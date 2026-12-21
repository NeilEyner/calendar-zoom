import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { platformServers, users, workspaces } from "@/db/schema";
import { PLATFORM_DOMAINS } from "@/db/seed-data";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(100).optional(),
  workspaceName: z.string().min(1).max(100).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de registro inválidos" }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      return NextResponse.json({ error: "Ya existe una cuenta con ese correo" }, { status: 409 });
    }

    // Regla multi-tenant: crear un usuario nuevo crea su propio workspace
    const [ws] = await db
      .insert(workspaces)
      .values({
        name: parsed.data.workspaceName?.trim() || "Mi workspace",
        settings: { myName: parsed.data.name?.trim() || "", reminderMinutes: 15, minBufferMin: 15 },
      })
      .returning();

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const [user] = await db
      .insert(users)
      .values({
        workspaceId: ws.id,
        email,
        name: parsed.data.name?.trim() || null,
        passwordHash,
        role: "ADMIN",
      })
      .returning();

    await db
      .insert(platformServers)
      .values(PLATFORM_DOMAINS.map((domain) => ({ workspaceId: ws.id, domain })));

    const token = await signSessionToken({
      sub: user.id,
      workspaceId: ws.id,
      role: user.role,
      email: user.email,
      name: user.name ?? undefined,
    });

    const res = NextResponse.json({ ok: true, workspaceId: ws.id }, { status: 201 });
    res.cookies.set({ ...sessionCookieOptions(undefined, req), value: token });
    return res;
  } catch (err) {
    console.error("[auth/register]", err);
    return NextResponse.json({ error: "Error al registrar cuenta" }, { status: 500 });
  }
}
