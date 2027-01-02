import { NextResponse } from "next/server";
import { asc, eq, gte, isNull, lt, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { monographs, platformServers, programs, sessionReschedules, sessions, workspaces, zoomAccounts, zoomMeetings } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { addDays, expandMeetings, expandPrograms, findIssues, freeNow, laPazNow } from "@/lib/scheduling";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const now = laPazNow();
    const from = searchParams.get("from") || addDays(now.date, -1);
    const n = Math.min(14, Math.max(1, Number(searchParams.get("n") || 3)));
    const to = addDays(from, n - 1);

    const [[ws], progRows, accRows, sessRows, reschedRows, meetingRows, prevPendingRows, platRows, monoRows] = await Promise.all([
      db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId)).limit(1),
      db
        .select()
        .from(programs)
        .where(scoped(programs, session.workspaceId, isNull(programs.archivedAt)))
        .orderBy(asc(programs.startTime), asc(programs.code)),
      db
        .select()
        .from(zoomAccounts)
        .where(scoped(zoomAccounts, session.workspaceId, isNull(zoomAccounts.archivedAt)))
        .orderBy(asc(zoomAccounts.sortOrder), asc(zoomAccounts.name)),
      db
        .select()
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to))),
      db
        .select()
        .from(sessionReschedules)
        .where(
          scoped(
            sessionReschedules,
            session.workspaceId,
            eq(sessionReschedules.status, "ACTIVA")
          )
        ),
      db
        .select()
        .from(zoomMeetings)
        .where(
          scoped(
            zoomMeetings,
            session.workspaceId,
            eq(zoomMeetings.status, "ACTIVA"),
            gte(zoomMeetings.date, from),
            lte(zoomMeetings.date, to)
          )
        ),
      // Videos pendientes de días anteriores al rango (últimos 30 días)
      db
        .select()
        .from(sessions)
        .where(
          scoped(
            sessions,
            session.workspaceId,
            lt(sessions.date, now.date),
            gte(sessions.date, addDays(now.date, -30)),
            eq(sessions.sessionDone, true),
            eq(sessions.youtubeUploaded, false)
          )
        ),
      db
        .select()
        .from(platformServers)
        .where(scoped(platformServers, session.workspaceId))
        .orderBy(asc(platformServers.domain)),
      db.select().from(monographs).where(scoped(monographs, session.workspaceId)),
    ]);

    const minBuffer = ws?.settings?.minBufferMin ?? 15;
    const slots = expandPrograms(progRows, from, to, sessRows, reschedRows);
    const allOccupancySlots = [...slots, ...expandMeetings(meetingRows, from, to)];
    const issues = findIssues(allOccupancySlots, minBuffer);
    const todayFree = freeNow(
      accRows.map((a) => ({ id: a.id, name: a.name, status: a.status })),
      allOccupancySlots.filter((s) => s.date === now.date),
      now
    );

    return NextResponse.json({
      from,
      to,
      today: now.date,
      nowMinutes: now.minutes,
      minBuffer,
      settings: ws?.settings ?? {},
      programs: progRows,
      accounts: accRows,
      platforms: platRows,
      monographs: monoRows,
      sessions: sessRows,
      slots,
      issues,
      todayFree,
      previousPendingVideos: prevPendingRows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
