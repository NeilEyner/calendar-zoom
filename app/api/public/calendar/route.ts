import { NextResponse } from "next/server";
import { eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { programs, sessions } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { addDays, laPazNow, mondayOf } from "@/lib/scheduling";
import { buildPublicCalendarDto } from "@/lib/public-dto";

export async function GET(req: Request) {
  try {
    const session = await requireSession({ allowGuest: true });
    const { searchParams } = new URL(req.url);
    const today = laPazNow().date;
    const from = searchParams.get("from") || mondayOf(today);
    const to = searchParams.get("to") || addDays(from, 13);

    // Selección explícita de columnas (prohibido select * y prohibido zoom_accounts / notes / teléfonos / enlaces)
    const [progRows, sessRows] = await Promise.all([
      db
        .select({
          id: programs.id,
          code: programs.code,
          versionRaw: programs.versionRaw,
          modality: programs.modality,
          currentModule: programs.currentModule,
          currentSession: programs.currentSession,
          totalSessions: programs.totalSessions,
          teacherName: programs.teacherName,
          zoomAccountId: programs.zoomAccountId,
          daysOfWeek: programs.daysOfWeek,
          startTime: programs.startTime,
          endTime: programs.endTime,
          status: programs.status,
          occupiesZoom: programs.occupiesZoom,
          sharedGroupKey: programs.sharedGroupKey,
          managedByMe: programs.managedByMe,
        })
        .from(programs)
        .where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
      db
        .select({
          programId: sessions.programId,
          date: sessions.date,
          zoomAccountId: sessions.zoomAccountId,
          startTime: sessions.startTime,
          endTime: sessions.endTime,
          moduleNumber: sessions.moduleNumber,
          sessionNumber: sessions.sessionNumber,
          teacherName: sessions.teacherName,
          sessionDone: sessions.sessionDone,
          youtubeUploaded: sessions.youtubeUploaded,
        })
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to))),
    ]);

    const items = buildPublicCalendarDto(progRows, sessRows, from, to);

    return NextResponse.json({
      from,
      to,
      today,
      items,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
