import { NextResponse } from "next/server";
import { asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { sessions } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const programId = searchParams.get("programId");

    const conditions = [
      from ? gte(sessions.date, from) : undefined,
      to ? lte(sessions.date, to) : undefined,
      programId ? eq(sessions.programId, programId) : undefined,
    ];

    const rows = await db
      .select()
      .from(sessions)
      .where(scoped(sessions, session.workspaceId, ...conditions))
      .orderBy(asc(sessions.date), asc(sessions.startTime));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSessionSchema = z.object({
  programId: z.string().uuid(),
  zoomAccountId: z.string().uuid().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de sesión inválidos" }, { status: 400 });
    }

    const d = parsed.data;
    const [upserted] = await db
      .insert(sessions)
      .values({
        workspaceId: session.workspaceId,
        programId: d.programId,
        zoomAccountId: d.zoomAccountId ?? null,
        date: d.date,
        startTime: d.startTime ?? null,
        endTime: d.endTime ?? null,
        moduleNumber: d.moduleNumber ?? null,
        sessionNumber: d.sessionNumber ?? null,
        teacherName: d.teacherName ?? null,
        meetingTitle: d.meetingTitle ?? null,
        zoomLink: d.zoomLink ?? null,
        linkSentTeacher: d.linkSentTeacher ?? false,
        linkSentGroup: d.linkSentGroup ?? false,
        sessionDone: d.sessionDone ?? false,
        youtubeUploaded: d.youtubeUploaded ?? false,
        youtubeUrl: d.youtubeUrl ?? null,
        notes: d.notes ?? null,
      })
      .onConflictDoUpdate({
        target: [sessions.programId, sessions.date],
        set: {
          zoomAccountId: d.zoomAccountId,
          startTime: d.startTime,
          endTime: d.endTime,
          moduleNumber: d.moduleNumber,
          sessionNumber: d.sessionNumber,
          teacherName: d.teacherName,
          meetingTitle: d.meetingTitle,
          zoomLink: d.zoomLink,
          linkSentTeacher: d.linkSentTeacher,
          linkSentGroup: d.linkSentGroup,
          sessionDone: d.sessionDone,
          youtubeUploaded: d.youtubeUploaded,
          youtubeUrl: d.youtubeUrl,
          notes: d.notes,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json(upserted, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
