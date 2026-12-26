import { NextResponse } from "next/server";
import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { programs, sessionReschedules, sessions, zoomAccounts, zoomMeetings } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { addDays, computeAccountsAvailability, laPazNow } from "@/lib/scheduling";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const today = laPazNow().date;
    const from = searchParams.get("from") || today;
    const to = searchParams.get("to") || addDays(from, 30);
    const startTime = searchParams.get("startTime") || "19:00";
    const endTime = searchParams.get("endTime") || "21:00";
    const daysParam = searchParams.get("days");
    const datesParam = searchParams.get("dates");
    const excludeProgramId = searchParams.get("excludeProgramId");
    const sharedGroupKey = searchParams.get("sharedGroupKey");

    const daysOfWeek = daysParam
      ? daysParam.split(",").map(Number).filter((n) => n >= 1 && n <= 7)
      : [];
    const dates = datesParam ? datesParam.split(",").filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];

    const [accRows, progRows, sessRows, reschedRows, meetingRows] = await Promise.all([
      db
        .select()
        .from(zoomAccounts)
        .where(scoped(zoomAccounts, session.workspaceId, isNull(zoomAccounts.archivedAt)))
        .orderBy(asc(zoomAccounts.sortOrder), asc(zoomAccounts.name)),
      db
        .select()
        .from(programs)
        .where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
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
            and(eq(sessionReschedules.status, "ACTIVA"), gte(sessionReschedules.newDate, from), lte(sessionReschedules.newDate, to))
          )
        ),
      db
        .select()
        .from(zoomMeetings)
        .where(
          scoped(
            zoomMeetings,
            session.workspaceId,
            and(eq(zoomMeetings.status, "ACTIVA"), gte(zoomMeetings.date, from), lte(zoomMeetings.date, to))
          )
        ),
    ]);

    const items = computeAccountsAvailability({
      accounts: accRows.map((a) => ({ id: a.id, name: a.name, status: a.status })),
      programs: progRows,
      sessions: sessRows,
      reschedules: reschedRows,
      meetings: meetingRows,
      from,
      to,
      daysOfWeek,
      dates,
      startTime,
      endTime,
      excludeProgramId,
      sharedGroupKey,
    });

    return NextResponse.json({ from, to, items });
  } catch (err) {
    return handleApiError(err);
  }
}
