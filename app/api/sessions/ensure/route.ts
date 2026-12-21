import { NextResponse } from "next/server";
import { gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs, sessions, zoomAccounts } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { expandPrograms } from "@/lib/scheduling";
import { buildMeetingTitle } from "@/lib/text";

const ensureSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = ensureSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Rango de fechas inválido (YYYY-MM-DD)" }, { status: 400 });
    }

    const { from, to } = parsed.data;
    const [progRows, sessRows, accRows] = await Promise.all([
      db.select().from(programs).where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
      db
        .select()
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to))),
      db.select().from(zoomAccounts).where(scoped(zoomAccounts, session.workspaceId)),
    ]);

    const progMap = new Map(progRows.map((p) => [p.id, p]));
    const accMap = new Map(accRows.map((a) => [a.id, a]));
    const existingSet = new Set(sessRows.map((s) => `${s.programId}|${s.date}`));

    const slots = expandPrograms(progRows, from, to, sessRows);
    const toInsert = slots
      .filter((sl) => !existingSet.has(`${sl.programId}|${sl.date}`))
      .map((sl) => {
        const p = progMap.get(sl.programId)!;
        const acc = sl.accountId ? accMap.get(sl.accountId) : undefined;
        return {
          workspaceId: session.workspaceId,
          programId: sl.programId,
          zoomAccountId: sl.accountId,
          date: sl.date,
          startTime: sl.start,
          endTime: sl.end,
          moduleNumber: p.currentModule,
          sessionNumber: p.currentSession,
          teacherName: p.teacherName,
          meetingTitle: buildMeetingTitle(p),
          zoomLink: p.savedZoomLink || acc?.fixedLink || null,
        };
      });

    if (toInsert.length > 0) {
      await db.insert(sessions).values(toInsert).onConflictDoNothing();
    }

    const updatedSessions = await db
      .select()
      .from(sessions)
      .where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to)));

    return NextResponse.json({ created: toInsert.length, sessions: updatedSessions });
  } catch (err) {
    return handleApiError(err);
  }
}
