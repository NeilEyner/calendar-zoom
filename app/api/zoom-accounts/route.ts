import { NextResponse } from "next/server";
import { asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { zoomAccounts } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET() {
  try {
    const session = await requireSession();
    const rows = await db
      .select()
      .from(zoomAccounts)
      .where(scoped(zoomAccounts, session.workspaceId, isNull(zoomAccounts.archivedAt)))
      .orderBy(asc(zoomAccounts.sortOrder), asc(zoomAccounts.name));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  name: z.string().min(1).max(60),
  email: z.string().email().nullable().optional().or(z.literal("")),
  fixedLink: z.string().max(500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  status: z.enum(["ACTIVA", "INACTIVA", "BLOQUEADA"]).optional(),
  sortOrder: z.number().int().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de cuenta Zoom inválidos" }, { status: 400 });
    }

    const [created] = await db
      .insert(zoomAccounts)
      .values({
        workspaceId: session.workspaceId,
        name: parsed.data.name.trim(),
        email: parsed.data.email?.trim() || null,
        fixedLink: parsed.data.fixedLink?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        status: parsed.data.status ?? "ACTIVA",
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
    const updates: Partial<typeof zoomAccounts.$inferInsert> = { updatedAt: new Date() };
    if (rest.name !== undefined) updates.name = rest.name.trim();
    if (rest.email !== undefined) updates.email = rest.email?.trim() || null;
    if (rest.fixedLink !== undefined) updates.fixedLink = rest.fixedLink?.trim() || null;
    if (rest.notes !== undefined) updates.notes = rest.notes?.trim() || null;
    if (rest.status !== undefined) updates.status = rest.status;
    if (rest.sortOrder !== undefined) updates.sortOrder = rest.sortOrder;

    const [updated] = await db
      .update(zoomAccounts)
      .set(updates)
      .where(scoped(zoomAccounts, session.workspaceId, eq(zoomAccounts.id, id)))
      .returning();

    if (!updated) return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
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
      .delete(zoomAccounts)
      .where(scoped(zoomAccounts, session.workspaceId, eq(zoomAccounts.id, id)))
      .returning();

    if (!deleted) return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
