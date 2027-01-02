import { NextResponse } from "next/server";
import { asc, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs, sessions, teachers } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";

export async function GET() {
  try {
    const session = await requireSession();
    const existing = await db
      .select()
      .from(teachers)
      .where(scoped(teachers, session.workspaceId))
      .orderBy(asc(teachers.name));

    const existingNames = new Set(existing.map((t) => t.name.trim().toUpperCase()));

    // Backfill automático desde programas y sesiones para que todos los docentes ya registrados aparezcan
    const [progTeachers, sessTeachers] = await Promise.all([
      db
        .select({
          degree: programs.teacherDegree,
          name: programs.teacherName,
          phone: programs.teacherPhone,
          contactPhone: programs.contactPhone,
        })
        .from(programs)
        .where(scoped(programs, session.workspaceId, isNotNull(programs.teacherName))),
      db
        .select({
          name: sessions.teacherName,
        })
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, isNotNull(sessions.teacherName))),
    ]);

    const toInsert: {
      workspaceId: string;
      degree: string | null;
      name: string;
      phone: string | null;
    }[] = [];

    for (const pt of progTeachers) {
      const name = pt.name?.trim();
      if (!name) continue;
      const key = name.toUpperCase();
      if (existingNames.has(key)) continue;
      existingNames.add(key);
      toInsert.push({
        workspaceId: session.workspaceId,
        degree: pt.degree?.trim() || null,
        name,
        phone: pt.phone?.trim() || pt.contactPhone?.trim() || null,
      });
    }

    for (const st of sessTeachers) {
      const name = st.name?.trim();
      if (!name) continue;
      const key = name.toUpperCase();
      if (existingNames.has(key)) continue;
      existingNames.add(key);
      toInsert.push({
        workspaceId: session.workspaceId,
        degree: null,
        name,
        phone: null,
      });
    }

    if (toInsert.length > 0) {
      await db
        .insert(teachers)
        .values(toInsert)
        .onConflictDoNothing({ target: [teachers.workspaceId, teachers.name] });

      const refreshed = await db
        .select()
        .from(teachers)
        .where(scoped(teachers, session.workspaceId))
        .orderBy(asc(teachers.name));
      return NextResponse.json(refreshed);
    }

    return NextResponse.json(existing);
  } catch (err) {
    return handleApiError(err);
  }
}

const upsertTeacherSchema = z.object({
  degree: z.string().max(40).nullable().optional(),
  name: z.string().min(2).max(200),
  phone: z.string().max(40).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = upsertTeacherSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de docente inválidos" }, { status: 400 });
    }

    const name = parsed.data.name.trim();
    const degree = parsed.data.degree?.trim() || null;
    const phone = parsed.data.phone?.trim() || null;
    const notes = parsed.data.notes?.trim() || null;

    const [saved] = await db
      .insert(teachers)
      .values({
        workspaceId: session.workspaceId,
        degree,
        name,
        phone,
        notes,
      })
      .onConflictDoUpdate({
        target: [teachers.workspaceId, teachers.name],
        set: {
          ...(degree !== null ? { degree } : {}),
          ...(phone !== null ? { phone } : {}),
          ...(notes !== null ? { notes } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
