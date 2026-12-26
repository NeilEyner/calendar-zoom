import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { monographs } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const programId = new URL(req.url).searchParams.get("programId");

    const rows = await db
      .select()
      .from(monographs)
      .where(scoped(monographs, session.workspaceId, programId ? eq(monographs.programId, programId) : undefined));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const upsertSchema = z.object({
  programId: z.string().uuid(),
  monoStatus: z.enum(["EN_CURSO", "POR_TERMINAR", "URGENTE", "ENTREGA_REGISTRADA", "CARPETA_CIERRE_LISTA"]),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  deliveredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export async function PUT(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de monografía inválidos" }, { status: 400 });
    }

    const d = parsed.data;
    const [upserted] = await db
      .insert(monographs)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        monoStatus: d.monoStatus,
        dueDate: d.dueDate ?? null,
        deliveredAt: d.deliveredAt ?? null,
        notes: d.notes?.trim() || null,
      })
      .onConflictDoUpdate({
        target: [monographs.programId],
        set: {
          monoStatus: d.monoStatus,
          dueDate: d.dueDate ?? null,
          deliveredAt: d.deliveredAt ?? null,
          notes: d.notes?.trim() || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json(upserted);
  } catch (err) {
    return handleApiError(err);
  }
}
