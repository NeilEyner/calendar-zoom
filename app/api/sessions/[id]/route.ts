import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { monographs, programs, sessions } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { advance } from "@/lib/progression";

const patchSessionSchema = z.object({
  zoomAccountId: z.string().uuid().nullable().optional(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  moduleNumber: z.number().int().nullable().optional(),
  sessionNumber: z.number().int().nullable().optional(),
  teacherName: z.string().nullable().optional(),
  meetingTitle: z.string().nullable().optional(),
  zoomLink: z.string().nullable().optional(),
  linkSentTeacher: z.boolean().optional(),
  linkSentGroup: z.boolean().optional(),
  sessionDone: z.boolean().optional(),
  youtubeUploaded: z.boolean().optional(),
  youtubeUrl: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de sesión inválidos" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(sessions)
      .where(scoped(sessions, session.workspaceId, eq(sessions.id, id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });
    }

    const [updated] = await db
      .update(sessions)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(scoped(sessions, session.workspaceId, eq(sessions.id, id)))
      .returning();

    // Si se marca como realizada por primera vez, avanzar sesión (y módulo/docente si termina)
    let moduleChanged = false;
    let enteringMonograph = false;
    let nextModule: number | null = null;
    let nextSession: number | null = null;

    if (parsed.data.sessionDone === true && !existing.sessionDone) {
      const [prog] = await db
        .select()
        .from(programs)
        .where(scoped(programs, session.workspaceId, eq(programs.id, existing.programId)))
        .limit(1);

      if (prog) {
        const res = advance(
          {
            currentModule: prog.currentModule,
            currentSession: prog.currentSession,
            totalSessions: prog.totalSessions,
            totalModules: prog.totalModules,
          },
          1
        );
        moduleChanged = res.moduleChanged;
        enteringMonograph = Boolean(res.enteringMonograph);
        nextModule = res.currentModule;
        nextSession = res.currentSession;

        await db
          .update(programs)
          .set({
            currentModule: res.currentModule,
            currentSession: res.currentSession,
            ...(enteringMonograph
              ? {
                  status: "MONOGRAFIA" as const,
                  occupiesZoom: false,
                  managedByMe: false,
                  pendingTeacherUpdate: false,
                  teacherName: null,
                }
              : res.moduleChanged
                ? { pendingTeacherUpdate: true, teacherName: null }
                : {}),
            updatedAt: new Date(),
          })
          .where(scoped(programs, session.workspaceId, eq(programs.id, prog.id)));

        if (enteringMonograph) {
          await db
            .insert(monographs)
            .values({
              workspaceId: session.workspaceId,
              programId: prog.id,
              monoStatus: "SESION_MONOGRAFIA",
            })
            .onConflictDoUpdate({
              target: [monographs.programId],
              set: { monoStatus: "SESION_MONOGRAFIA", updatedAt: new Date() },
            });
        }
      }
    } else if (parsed.data.teacherName?.trim()) {
      await db
        .update(programs)
        .set({
          teacherName: parsed.data.teacherName.trim(),
          pendingTeacherUpdate: false,
          updatedAt: new Date(),
        })
        .where(scoped(programs, session.workspaceId, eq(programs.id, existing.programId)));
    }

    return NextResponse.json({
      ...updated,
      moduleChanged,
      enteringMonograph,
      nextModule,
      nextSession,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
