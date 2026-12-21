import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { notes } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");
    const refId = searchParams.get("refId");

    const conditions = [
      scope ? eq(notes.scope, scope as typeof notes.scope.enumValues[number]) : undefined,
      refId ? eq(notes.refId, refId) : undefined,
    ];

    const rows = await db
      .select()
      .from(notes)
      .where(scoped(notes, session.workspaceId, ...conditions))
      .orderBy(desc(notes.pinned), desc(notes.updatedAt));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createNoteSchema = z.object({
  scope: z.enum(["GLOBAL", "CUENTA", "PROGRAMA", "SESION"]).optional(),
  refId: z.string().uuid().nullable().optional(),
  title: z.string().max(150).nullable().optional(),
  body: z.string().min(1).max(10000),
  pinned: z.boolean().optional(),
  isPrivate: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Nota inválida" }, { status: 400 });
    }

    const [created] = await db
      .insert(notes)
      .values({
        workspaceId: session.workspaceId,
        scope: parsed.data.scope ?? "GLOBAL",
        refId: parsed.data.refId ?? null,
        title: parsed.data.title?.trim() || null,
        body: parsed.data.body,
        pinned: parsed.data.pinned ?? false,
        isPrivate: parsed.data.isPrivate ?? true,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchNoteSchema = createNoteSchema.partial().extend({
  id: z.string().uuid(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = patchNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const { id, ...rest } = parsed.data;
    const [updated] = await db
      .update(notes)
      .set({
        ...rest,
        updatedAt: new Date(),
      })
      .where(scoped(notes, session.workspaceId, eq(notes.id, id)))
      .returning();

    if (!updated) return NextResponse.json({ error: "Nota no encontrada" }, { status: 404 });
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
      .delete(notes)
      .where(scoped(notes, session.workspaceId, eq(notes.id, id)))
      .returning();

    if (!deleted) return NextResponse.json({ error: "Nota no encontrada" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
