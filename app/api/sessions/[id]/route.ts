import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { sessions } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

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

    const [updated] = await db
      .update(sessions)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(scoped(sessions, session.workspaceId, eq(sessions.id, id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
