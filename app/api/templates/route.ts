import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { messageTemplates } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET() {
  try {
    const session = await requireSession();
    const rows = await db
      .select()
      .from(messageTemplates)
      .where(scoped(messageTemplates, session.workspaceId))
      .orderBy(asc(messageTemplates.sortOrder), asc(messageTemplates.name));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  category: z.string().min(1).max(60),
  name: z.string().min(1).max(120),
  audience: z.enum(["DOCENTE", "ESTUDIANTES", "INTERNO"]).optional(),
  variant: z.enum(["ABREVIADO", "COMPLETO"]).optional(),
  programId: z.string().uuid().nullable().optional(),
  body: z.string().min(1).max(5000),
  sortOrder: z.number().int().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Plantilla inválida" }, { status: 400 });
    }

    const [created] = await db
      .insert(messageTemplates)
      .values({
        workspaceId: session.workspaceId,
        category: parsed.data.category.trim().toUpperCase(),
        name: parsed.data.name.trim(),
        audience: parsed.data.audience ?? "ESTUDIANTES",
        variant: parsed.data.variant ?? "COMPLETO",
        programId: parsed.data.programId ?? null,
        body: parsed.data.body,
        sortOrder: parsed.data.sortOrder ?? 0,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = createSchema.partial().extend({
  id: z.string().uuid(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const { id, ...rest } = parsed.data;
    const [updated] = await db
      .update(messageTemplates)
      .set({
        ...rest,
        updatedAt: new Date(),
      })
      .where(scoped(messageTemplates, session.workspaceId, eq(messageTemplates.id, id)))
      .returning();

    if (!updated) return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    return NextResponse.json(updated);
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
      .delete(messageTemplates)
      .where(scoped(messageTemplates, session.workspaceId, eq(messageTemplates.id, id)))
      .returning();

    if (!deleted) return NextResponse.json({ error: "Plantilla no encontrada" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
