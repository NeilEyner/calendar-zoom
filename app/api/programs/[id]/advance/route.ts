import { NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { monographs, programs, sessions } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { advance } from "@/lib/progression";
import { laPazNow } from "@/lib/scheduling";
import { buildMeetingTitle } from "@/lib/text";

const advanceSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]).default(1),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = advanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Delta inválido (1 o -1)" }, { status: 400 });
    }

    const [program] = await db
      .select()
      .from(programs)
      .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
      .limit(1);

    if (!program) {
      return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });
    }

    const res = advance(
      {
        currentModule: program.currentModule,
        currentSession: program.currentSession,
        totalSessions: program.totalSessions,
        totalModules: program.totalModules,
      },
      parsed.data.delta
    );

    const enteringMono = Boolean(res.enteringMonograph && parsed.data.delta === 1);

    const [updated] = await db
      .update(programs)
      .set({
        currentModule: res.currentModule,
        currentSession: res.currentSession,
        pendingTeacherUpdate: enteringMono
          ? false
          : res.moduleChanged && parsed.data.delta === 1
            ? true
            : program.pendingTeacherUpdate,
        ...(res.moduleChanged && parsed.data.delta === 1 ? { teacherName: null } : {}),
        ...(enteringMono
          ? { status: "MONOGRAFIA" as const, occupiesZoom: false, managedByMe: false }
          : {}),
        updatedAt: new Date(),
      })
      .where(scoped(programs, session.workspaceId, eq(programs.id, id)))
      .returning();

    if (enteringMono) {
      await db
        .insert(monographs)
        .values({
          workspaceId: session.workspaceId,
          programId: id,
          monoStatus: "SESION_MONOGRAFIA",
        })
        .onConflictDoUpdate({
          target: [monographs.programId],
          set: { monoStatus: "SESION_MONOGRAFIA", updatedAt: new Date() },
        });
    }

    // Sincronizar sesiones no realizadas desde hoy para que las tarjetas muestren el nuevo módulo/sesión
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

    return NextResponse.json({
      program: updated,
      ...res,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
