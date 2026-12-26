import { NextResponse } from "next/server";
import { asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { zoomMeetings } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { recordAudit } from "@/lib/audit";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const rows = await db
      .select()
      .from(zoomMeetings)
      .where(
        scoped(
          zoomMeetings,
          session.workspaceId,
          from ? gte(zoomMeetings.date, from) : undefined,
          to ? lte(zoomMeetings.date, to) : undefined
        )
      )
      .orderBy(asc(zoomMeetings.date), asc(zoomMeetings.startTime));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  zoomAccountId: z.string().uuid(),
  title: z.string().min(1).max(200),
  meetingType: z.enum(["REUNION", "TRAMITE", "DEFENSA", "BLOQUEO"]).default("REUNION"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  requester: z.string().max(120).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de reunión Zoom inválidos" }, { status: 400 });
    }

    const [created] = await db
      .insert(zoomMeetings)
      .values({
        workspaceId: session.workspaceId,
        zoomAccountId: parsed.data.zoomAccountId,
        title: parsed.data.title.trim(),
        meetingType: parsed.data.meetingType,
        date: parsed.data.date,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        requester: parsed.data.requester?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
      })
      .returning();

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "zoom_meetings",
      recordId: created.id,
      action: "INSERT",
      afterData: created,
      userName: session.role,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const schema = z.object({
      id: z.string().uuid(),
      status: z.enum(["ACTIVA", "CANCELADA"]).optional(),
      title: z.string().min(1).max(200).optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

    const { id, ...rest } = parsed.data;
    const [updated] = await db
      .update(zoomMeetings)
      .set({ ...rest, updatedAt: new Date() })
      .where(scoped(zoomMeetings, session.workspaceId, eq(zoomMeetings.id, id)))
      .returning();

    if (!updated) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireSession();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

    const [deleted] = await db
      .delete(zoomMeetings)
      .where(scoped(zoomMeetings, session.workspaceId, eq(zoomMeetings.id, id)))
      .returning();

    if (!deleted) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
