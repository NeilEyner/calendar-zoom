import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { folderMovements } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { recordAudit } from "@/lib/audit";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const programId = new URL(req.url).searchParams.get("programId");

    const rows = await db
      .select()
      .from(folderMovements)
      .where(
        scoped(
          folderMovements,
          session.workspaceId,
          programId ? eq(folderMovements.programId, programId) : undefined
        )
      )
      .orderBy(desc(folderMovements.occurredAt));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  programId: z.string().uuid(),
  milestone: z.enum(["APERTURA_ACTA", "RECEPCION_PARTICIPANTES", "RETIRO_CIERRE"]),
  responsible: z.string().min(1).max(150),
  destinationArea: z.string().max(150).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de movimiento de carpeta inválidos" }, { status: 400 });
    }

    const d = parsed.data;
    const [created] = await db
      .insert(folderMovements)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        milestone: d.milestone,
        responsible: d.responsible.trim(),
        destinationArea: d.destinationArea?.trim() || null,
        notes: d.notes?.trim() || null,
        recordedBy: session.role,
      })
      .returning();

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "folder_movements",
      recordId: created.id,
      action: "INSERT",
      afterData: created,
      userName: session.role,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
