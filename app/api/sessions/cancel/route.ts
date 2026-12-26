import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sessions } from "@/db/schema";
import { handleApiError, requireSession } from "@/lib/workspace";
import { recordAudit } from "@/lib/audit";

const cancelSchema = z.object({
  programId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isCancelled: z.boolean().default(true),
  cancelReason: z.string().max(300).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const d = parsed.data;
    const [upserted] = await db
      .insert(sessions)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        date: d.date,
        isCancelled: d.isCancelled,
        cancelReason: d.cancelReason?.trim() || null,
      })
      .onConflictDoUpdate({
        target: [sessions.programId, sessions.date],
        set: {
          isCancelled: d.isCancelled,
          cancelReason: d.cancelReason?.trim() || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "sessions",
      recordId: upserted.id,
      action: "UPDATE",
      afterData: { isCancelled: d.isCancelled, cancelReason: d.cancelReason },
      userName: session.role,
    });

    return NextResponse.json(upserted);
  } catch (err) {
    return handleApiError(err);
  }
}
