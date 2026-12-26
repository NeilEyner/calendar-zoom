import { NextResponse } from "next/server";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs, sessionReschedules, sessions, zoomAccounts, zoomMeetings } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { computeAccountsAvailability } from "@/lib/scheduling";
import { recordAudit } from "@/lib/audit";

const rescheduleSchema = z.object({
  programId: z.string().uuid(),
  originalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  newStartTime: z.string().min(4),
  newEndTime: z.string().min(4),
  newZoomAccountId: z.string().uuid().nullable().optional(),
  reason: z.string().min(1).max(500),
  confirmOverlap: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = rescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de reprogramación inválidos" }, { status: 400 });
    }

    const d = parsed.data;
    const [prog] = await db
      .select()
      .from(programs)
      .where(scoped(programs, session.workspaceId, eq(programs.id, d.programId)))
      .limit(1);

    if (!prog) return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });

    const targetAccId = d.newZoomAccountId ?? prog.zoomAccountId;
    if (targetAccId && !d.confirmOverlap) {
      const [accRows, progRows, sessRows, reschedRows, meetingRows] = await Promise.all([
        db.select().from(zoomAccounts).where(scoped(zoomAccounts, session.workspaceId, eq(zoomAccounts.id, targetAccId))),
        db.select().from(programs).where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
        db.select().from(sessions).where(scoped(sessions, session.workspaceId, eq(sessions.date, d.newDate))),
        db.select().from(sessionReschedules).where(scoped(sessionReschedules, session.workspaceId, and(eq(sessionReschedules.status, "ACTIVA"), eq(sessionReschedules.newDate, d.newDate)))),
        db.select().from(zoomMeetings).where(scoped(zoomMeetings, session.workspaceId, and(eq(zoomMeetings.status, "ACTIVA"), eq(zoomMeetings.date, d.newDate)))),
      ]);

      const avail = computeAccountsAvailability({
        accounts: accRows.map((a) => ({ id: a.id, name: a.name, status: a.status })),
        programs: progRows,
        sessions: sessRows,
        reschedules: reschedRows,
        meetings: meetingRows,
        from: d.newDate,
        to: d.newDate,
        dates: [d.newDate],
        startTime: d.newStartTime,
        endTime: d.newEndTime,
        excludeProgramId: d.programId,
        sharedGroupKey: prog.sharedGroupKey,
      });

      const target = avail[0];
      if (target && target.availability !== "libre") {
        return NextResponse.json(
          { error: "Conflicto de horario en la cuenta Zoom destino", availability: target.availability, conflicts: target.conflicts },
          { status: 409 }
        );
      }
    }

    // Buscar si la fecha origen ya venía de una reprogramación activa previa (re-reprogramación)
    const [prevIncoming] = await db
      .select()
      .from(sessionReschedules)
      .where(
        scoped(
          sessionReschedules,
          session.workspaceId,
          and(
            eq(sessionReschedules.programId, d.programId),
            eq(sessionReschedules.newDate, d.originalDate),
            eq(sessionReschedules.status, "ACTIVA")
          )
        )
      )
      .limit(1);

    const effectiveOriginalDate = prevIncoming ? prevIncoming.originalDate : d.originalDate;

    // Anular reprogramación previa activa para la misma fecha origen o entrante
    if (prevIncoming) {
      await db
        .update(sessionReschedules)
        .set({ status: "ANULADA" })
        .where(scoped(sessionReschedules, session.workspaceId, eq(sessionReschedules.id, prevIncoming.id)));
    }
    await db
      .update(sessionReschedules)
      .set({ status: "ANULADA" })
      .where(
        scoped(
          sessionReschedules,
          session.workspaceId,
          and(
            eq(sessionReschedules.programId, d.programId),
            eq(sessionReschedules.originalDate, effectiveOriginalDate),
            eq(sessionReschedules.status, "ACTIVA")
          )
        )
      );

    // Upsert sesión en la fecha nueva marcada con su origen
    const [newSess] = await db
      .insert(sessions)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        zoomAccountId: targetAccId,
        date: d.newDate,
        startTime: d.newStartTime,
        endTime: d.newEndTime,
        moduleNumber: prog.currentModule,
        sessionNumber: prog.currentSession,
        teacherName: prog.teacherName,
        rescheduledFromDate: effectiveOriginalDate,
        rescheduledReason: d.reason.trim(),
      })
      .onConflictDoUpdate({
        target: [sessions.programId, sessions.date],
        set: {
          zoomAccountId: targetAccId,
          startTime: d.newStartTime,
          endTime: d.newEndTime,
          rescheduledFromDate: effectiveOriginalDate,
          rescheduledReason: d.reason.trim(),
          isCancelled: false,
          updatedAt: new Date(),
        },
      })
      .returning();

    const [created] = await db
      .insert(sessionReschedules)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        sessionId: newSess.id,
        originalDate: effectiveOriginalDate,
        newDate: d.newDate,
        newStartTime: d.newStartTime,
        newEndTime: d.newEndTime,
        newZoomAccountId: targetAccId,
        reason: d.reason.trim(),
        userName: session.role,
        status: "ACTIVA",
      })
      .returning();

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "session_reschedules",
      recordId: created.id,
      action: "INSERT",
      afterData: created,
      userName: session.role,
    });

    return NextResponse.json({ reschedule: created, session: newSess }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
