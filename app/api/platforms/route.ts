import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { platformServers } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET() {
  try {
    const session = await requireSession();
    const rows = await db
      .select()
      .from(platformServers)
      .where(scoped(platformServers, session.workspaceId))
      .orderBy(asc(platformServers.domain));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  domain: z.string().min(3).max(120),
  label: z.string().max(120).nullable().optional(),
  active: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dominio inválido" }, { status: 400 });
    }

    const [created] = await db
      .insert(platformServers)
      .values({
        workspaceId: session.workspaceId,
        domain: parsed.data.domain.trim().toLowerCase(),
        label: parsed.data.label?.trim() || null,
        active: parsed.data.active ?? true,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

    const [deleted] = await db
      .delete(platformServers)
      .where(scoped(platformServers, session.workspaceId, eq(platformServers.id, id)))
      .returning();

    if (!deleted) return NextResponse.json({ error: "Plataforma no encontrada" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
