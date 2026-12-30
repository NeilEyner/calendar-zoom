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
  monoStatus: z
    .enum([
      "SESION_MONOGRAFIA",
      "PENDIENTE",
      "EN_CURSO",
      "POR_TERMINAR",
      "URGENTE",
      "EN_ENTREGA",
      "ENTREGA_REGISTRADA",
      "REALIZAR_DOCUMENTACION",
      "CARPETA_CIERRE_LISTA",
    ])
    .optional(),
  registryNumber: z.number().int().min(0).nullable().optional(),
  responsible: z.string().max(120).nullable().optional(),
  participantCount: z.number().int().min(0).nullable().optional(),
  folderColorOrType: z.string().max(160).nullable().optional(),
  isIntermediate: z.boolean().optional(),
  intermediateLabel: z.string().max(160).nullable().optional(),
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
    const patchSet: Partial<typeof monographs.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.monoStatus !== undefined) patchSet.monoStatus = d.monoStatus;
    if (d.registryNumber !== undefined) patchSet.registryNumber = d.registryNumber;
    if (d.responsible !== undefined) patchSet.responsible = d.responsible?.trim() || null;
    if (d.participantCount !== undefined) patchSet.participantCount = d.participantCount;
    if (d.folderColorOrType !== undefined) patchSet.folderColorOrType = d.folderColorOrType?.trim() || null;
    if (d.isIntermediate !== undefined) patchSet.isIntermediate = d.isIntermediate;
    if (d.intermediateLabel !== undefined) patchSet.intermediateLabel = d.intermediateLabel?.trim() || null;
    if (d.dueDate !== undefined) patchSet.dueDate = d.dueDate ?? null;
    if (d.deliveredAt !== undefined) patchSet.deliveredAt = d.deliveredAt ?? null;
    if (d.notes !== undefined) patchSet.notes = d.notes?.trim() || null;

    const [upserted] = await db
      .insert(monographs)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        monoStatus: d.monoStatus ?? "EN_CURSO",
        registryNumber: d.registryNumber ?? null,
        responsible: d.responsible?.trim() || null,
        participantCount: d.participantCount ?? null,
        folderColorOrType: d.folderColorOrType?.trim() || null,
        isIntermediate: d.isIntermediate ?? false,
        intermediateLabel: d.intermediateLabel?.trim() || null,
        dueDate: d.dueDate ?? null,
        deliveredAt: d.deliveredAt ?? null,
        notes: d.notes?.trim() || null,
      })
      .onConflictDoUpdate({
        target: [monographs.programId],
        set: patchSet,
      })
      .returning();

    return NextResponse.json(upserted);
  } catch (err) {
    return handleApiError(err);
  }
}
