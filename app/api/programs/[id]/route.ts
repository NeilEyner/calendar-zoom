import { NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs, sessions, teachers } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { buildMeetingTitle, parseVersion } from "@/lib/text";
import { laPazNow } from "@/lib/scheduling";
import { recordAudit } from "@/lib/audit";

const patchProgramSchema = z.object({
  code: z.string().max(40).nullable().optional(),
  fullName: z.string().max(300).nullable().optional(),
  versionRaw: z.string().max(30).nullable().optional(),
  modality: z.string().max(40).nullable().optional(),
  currentModule: z.number().int().min(1).nullable().optional(),
  currentSession: z.number().int().min(1).nullable().optional(),
  totalSessions: z.number().int().min(1).max(50).optional(),
  totalModules: z.number().int().min(1).max(30).nullable().optional(),
  durationType: z.enum(["3S", "4S", "8S", "CUSTOM"]).optional(),
  teacherDegree: z.string().max(40).nullable().optional(),
  teacherName: z.string().max(200).nullable().optional(),
  teacherPhone: z.string().max(40).nullable().optional(),
  pendingTeacherUpdate: z.boolean().optional(),
  channelType: z.enum(["GRUPO_WA", "PERSONAL_COR"]).optional(),
  whatsappGroupName: z.string().max(200).nullable().optional(),
  coordinatorName: z.string().max(150).nullable().optional(),
  zoomAccountId: z.string().uuid().nullable().optional(),
  daysOfWeek: z.array(z.number().int().min(1).max(7)).optional(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  status: z.enum(["ACTIVO", "MONOGRAFIA", "POR_TERMINAR", "PAUSADO", "FINALIZADO"]).optional(),
  priority: z.enum(["NORMAL", "URGENTE"]).optional(),
  isCoordinator: z.boolean().optional(),
  managedByMe: z.boolean().optional(),
  occupiesZoom: z.boolean().optional(),
  flagColor: z.enum(["VERDE", "AMARILLO", "NARANJA", "ROJO"]).nullable().optional(),
  flagNote: z.string().max(300).nullable().optional(),
  starred: z.boolean().optional(),
  contactPhone: z.string().max(40).nullable().optional(),
  platformServerId: z.string().uuid().nullable().optional(),
  platformPath: z.string().max(120).nullable().optional(),
  savedZoomLink: z.string().max(500).nullable().optional(),
  sharedGroupKey: z.string().max(120).nullable().optional(),
  sharedGroupNotes: z.string().max(500).nullable().optional(),
  generalNotes: z.string().max(2000).nullable().optional(),
  lifecycle: z.record(z.string(), z.unknown()).optional(),
  archivedAt: z.string().datetime().nullable().optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const [program] = await db
      .select()
      .from(programs)
      .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
      .limit(1);

    if (!program) {
      return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });
    }
    return NextResponse.json(program);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchProgramSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    const updates: Partial<typeof programs.$inferInsert> = {
      updatedAt: new Date(),
    };

    const d = parsed.data;
    if (d.code !== undefined) updates.code = d.code?.trim().toUpperCase() || null;
    if (d.fullName !== undefined) updates.fullName = d.fullName?.trim() || null;
    if (d.versionRaw !== undefined) {
      const v = parseVersion(d.versionRaw);
      updates.versionRaw = v.raw;
      updates.versionNumber = v.number;
    }
    if (d.modality !== undefined) updates.modality = d.modality?.trim().toUpperCase() || null;
    if (d.currentModule !== undefined) updates.currentModule = d.currentModule;
    if (d.currentSession !== undefined) updates.currentSession = d.currentSession;
    if (d.totalSessions !== undefined) updates.totalSessions = d.totalSessions;
    if (d.totalModules !== undefined) updates.totalModules = d.totalModules;
    if (d.durationType !== undefined) updates.durationType = d.durationType;
    if (d.teacherDegree !== undefined) updates.teacherDegree = d.teacherDegree?.trim() || null;
    if (d.teacherName !== undefined) {
      const cleanTeacher = d.teacherName?.trim() || null;
      updates.teacherName = cleanTeacher;
      if (cleanTeacher && d.pendingTeacherUpdate === undefined) {
        updates.pendingTeacherUpdate = false;
      }
    }
    if (d.teacherPhone !== undefined) updates.teacherPhone = d.teacherPhone?.trim() || null;
    if (d.pendingTeacherUpdate !== undefined) updates.pendingTeacherUpdate = d.pendingTeacherUpdate;
    if (d.channelType !== undefined) updates.channelType = d.channelType;
    if (d.whatsappGroupName !== undefined) updates.whatsappGroupName = d.whatsappGroupName?.trim() || null;
    if (d.coordinatorName !== undefined) updates.coordinatorName = d.coordinatorName?.trim() || null;
    if (d.zoomAccountId !== undefined) updates.zoomAccountId = d.zoomAccountId;
    if (d.daysOfWeek !== undefined) updates.daysOfWeek = d.daysOfWeek;
    if (d.startTime !== undefined) updates.startTime = d.startTime || null;
    if (d.endTime !== undefined) updates.endTime = d.endTime || null;
    if (d.status !== undefined) updates.status = d.status;
    if (d.priority !== undefined) updates.priority = d.priority;
    if (d.isCoordinator !== undefined) updates.isCoordinator = d.isCoordinator;
    if (d.managedByMe !== undefined) updates.managedByMe = d.managedByMe;
    if (d.occupiesZoom !== undefined) updates.occupiesZoom = d.occupiesZoom;
    if (d.flagColor !== undefined) updates.flagColor = d.flagColor;
    if (d.flagNote !== undefined) updates.flagNote = d.flagNote?.trim() || null;
    if (d.starred !== undefined) updates.starred = d.starred;
    if (d.contactPhone !== undefined) updates.contactPhone = d.contactPhone?.trim() || null;
    if (d.platformServerId !== undefined) updates.platformServerId = d.platformServerId;
    if (d.platformPath !== undefined) updates.platformPath = d.platformPath?.trim() || null;
    if (d.savedZoomLink !== undefined) updates.savedZoomLink = d.savedZoomLink?.trim() || null;
    if (d.sharedGroupKey !== undefined) updates.sharedGroupKey = d.sharedGroupKey?.trim() || null;
    if (d.sharedGroupNotes !== undefined) updates.sharedGroupNotes = d.sharedGroupNotes?.trim() || null;
    if (d.generalNotes !== undefined) updates.generalNotes = d.generalNotes?.trim() || null;
    if (d.lifecycle !== undefined) updates.lifecycle = d.lifecycle;
    if (d.archivedAt !== undefined) updates.archivedAt = d.archivedAt ? new Date(d.archivedAt) : null;

    const [updated] = await db
      .update(programs)
      .set(updates)
      .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });
    }

    if (updated.teacherName?.trim()) {
      await db
        .insert(teachers)
        .values({
          workspaceId: session.workspaceId,
          degree: updated.teacherDegree ?? null,
          name: updated.teacherName.trim(),
          phone: updated.teacherPhone ?? updated.contactPhone ?? null,
        })
        .onConflictDoUpdate({
          target: [teachers.workspaceId, teachers.name],
          set: {
            ...(updated.teacherDegree ? { degree: updated.teacherDegree } : {}),
            ...(updated.teacherPhone || updated.contactPhone
              ? { phone: updated.teacherPhone ?? updated.contactPhone }
              : {}),
            updatedAt: new Date(),
          },
        });
    }

    // Si cambió módulo, sesión, docente o datos del título, sincronizar sesiones pendientes desde hoy
    if (
      d.currentModule !== undefined ||
      d.currentSession !== undefined ||
      d.teacherName !== undefined ||
      d.code !== undefined ||
      d.versionRaw !== undefined ||
      d.modality !== undefined ||
      d.whatsappGroupName !== undefined
    ) {
      const today = laPazNow().date;
      await db
        .update(sessions)
        .set({
          moduleNumber: updated.currentModule,
          sessionNumber: updated.currentSession,
          teacherName: updated.teacherName,
          meetingTitle: buildMeetingTitle(updated),
          updatedAt: new Date(),
        })
        .where(
          scoped(
            sessions,
            session.workspaceId,
            and(
              eq(sessions.programId, id),
              gte(sessions.date, today),
              eq(sessions.sessionDone, false)
            )
          )
        );
    }

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "programs",
      recordId: updated.id,
      action: "UPDATE",
      afterData: updates,
      userName: session.role,
    });
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const hard = searchParams.get("hard") === "1";

    if (hard) {
      const [deleted] = await db
        .delete(programs)
        .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
        .returning();
      if (!deleted) return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });
      return NextResponse.json({ ok: true, deletedId: id });
    }

    const [archived] = await db
      .update(programs)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
      .returning();
    if (!archived) return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });
    return NextResponse.json({ ok: true, archived });
  } catch (err) {
    return handleApiError(err);
  }
}
