import { NextResponse } from "next/server";
import { eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { programs, sessions, workspaces } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { addDays, expandPrograms, laPazNow, mondayOf } from "@/lib/scheduling";
import { buildIcs, buildMeetingTitle } from "@/lib/text";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const today = laPazNow().date;
    const from = searchParams.get("from") || mondayOf(today);
    const to = searchParams.get("to") || addDays(from, 13);

    const [[ws], progRows, sessRows] = await Promise.all([
      db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId)).limit(1),
      db.select().from(programs).where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
      db
        .select()
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to))),
    ]);

    const progMap = new Map(progRows.map((p) => [p.id, p]));
    const sessMap = new Map(sessRows.map((s) => [`${s.programId}|${s.date}`, s]));
    const slots = expandPrograms(progRows, from, to, sessRows);

    const events = slots.map((sl) => {
      const p = progMap.get(sl.programId);
      const s = sessMap.get(`${sl.programId}|${sl.date}`);
      const title = s?.meetingTitle || (p ? buildMeetingTitle(p) : sl.label);
      return {
        uid: `${sl.programId}-${sl.date}`,
        title,
        date: sl.date,
        start: sl.start,
        end: sl.end,
        link: s?.zoomLink ?? p?.savedZoomLink ?? null,
        description: p?.teacherName ? `Docente: ${p.teacherName}` : undefined,
      };
    });

    const alarmMin = ws?.settings?.reminderMinutes ?? 15;
    const ics = buildIcs(events, alarmMin);

    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="gestion-zoom-${from}.ics"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
