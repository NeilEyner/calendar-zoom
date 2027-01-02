import { NextResponse } from "next/server";
import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs, sessionReschedules, sessions, teachers, zoomAccounts, zoomMeetings } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { parseVersion, versionSearchKeys } from "@/lib/text";
import { addDays, computeAccountsAvailability, laPazNow } from "@/lib/scheduling";
import { recordAudit } from "@/lib/audit";

const programInputSchema = z.object({
  code: z.string().max(40).nullable().optional(),
  fullName: z.string().max(300).nullable().optional(),
  versionRaw: z.string().max(30).nullable().optional(),
  modality: z.string().max(40).nullable().optional(),
  currentModule: z.number().int().min(1).nullable().optional(),
  currentSession: z.number().int().min(1).nullable().optional(),
  totalSessions: z.number().int().min(1).max(50).optional(),
  totalModules: z.number().int().min(1).max(30).nullable().optional(),
  durationType: z.enum(["3S", "4S", "8S", "CUSTOM"]).optional(),
  teacherDegree: z.string().max(40).nullable().optional(),
  teacherName: z.string().max(200).nullable().optional(),
  teacherPhone: z.string().max(40).nullable().optional(),
  pendingTeacherUpdate: z.boolean().optional(),
  channelType: z.enum(["GRUPO_WA", "PERSONAL_COR"]).optional(),
  whatsappGroupName: z.string().max(200).nullable().optional(),
  coordinatorName: z.string().max(150).nullable().optional(),
  confirmOverlap: z.boolean().optional(),
  zoomAccountId: z.string().uuid().nullable().optional(),
  daysOfWeek: z.array(z.number().int().min(1).max(7)).optional(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  status: z.enum(["ACTIVO", "MONOGRAFIA", "POR_TERMINAR", "PAUSADO", "FINALIZADO"]).optional(),
  priority: z.enum(["NORMAL", "URGENTE"]).optional(),
  isCoordinator: z.boolean().optional(),
  managedByMe: z.boolean().optional(),
  occupiesZoom: z.boolean().optional(),
  flagColor: z.enum(["VERDE", "AMARILLO", "NARANJA", "ROJO"]).nullable().optional(),
  flagNote: z.string().max(300).nullable().optional(),
  starred: z.boolean().optional(),
  contactPhone: z.string().max(40).nullable().optional(),
  platformServerId: z.string().uuid().nullable().optional(),
  platformPath: z.string().max(120).nullable().optional(),
  savedZoomLink: z.string().max(500).nullable().optional(),
  sharedGroupKey: z.string().max(120).nullable().optional(),
  sharedGroupNotes: z.string().max(500).nullable().optional(),
  generalNotes: z.string().max(2000).nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
    const status = searchParams.get("status");
    const includeArchived = searchParams.get("archived") === "1";

    const conditions = [includeArchived ? undefined : isNull(programs.archivedAt)];
    if (status) {
      conditions.push(eq(programs.status, status as typeof programs.status.enumValues[number]));
    }

    const rows = await db
      .select()
      .from(programs)
      .where(scoped(programs, session.workspaceId, ...conditions))
      .orderBy(asc(programs.startTime), asc(programs.code));

    if (!q) {
      return NextResponse.json(rows);
    }

    const qKeys = versionSearchKeys(q).map((k) => k.toLowerCase());
    const filtered = rows.filter((p) => {
      const hay = [p.code, p.fullName, p.versionRaw, p.teacherName, p.generalNotes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (hay.includes(q)) return true;
      if (p.versionNumber && qKeys.includes(String(p.versionNumber))) return true;
      const pKeys = versionSearchKeys(p.versionRaw).map((k) => k.toLowerCase());
      return pKeys.some((k) => k.includes(q));
    });

    return NextResponse.json(filtered);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = programInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de programa inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    const v = parseVersion(parsed.data.versionRaw);
    const isMono = parsed.data.status === "MONOGRAFIA";
    const occupiesZoom = parsed.data.occupiesZoom ?? (!isMono && Boolean(parsed.data.zoomAccountId));

    // Validación de disponibilidad Zoom en servidor (clases + reprogramaciones + reuniones)
    if (
      occupiesZoom &&
      parsed.data.zoomAccountId &&
      (parsed.data.daysOfWeek?.length ?? 0) > 0 &&
      parsed.data.startTime &&
      parsed.data.endTime &&
      !parsed.data.confirmOverlap
    ) {
      const from = laPazNow().date;
      const to = addDays(from, 30);
      const [accRows, progRows, sessRows, reschedRows, meetingRows] = await Promise.all([
        db.select().from(zoomAccounts).where(scoped(zoomAccounts, session.workspaceId, eq(zoomAccounts.id, parsed.data.zoomAccountId))),
        db.select().from(programs).where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
        db.select().from(sessions).where(scoped(sessions, session.workspaceId, gte(sessions.date, from), lte(sessions.date, to))),
        db.select().from(sessionReschedules).where(scoped(sessionReschedules, session.workspaceId, and(eq(sessionReschedules.status, "ACTIVA"), gte(sessionReschedules.newDate, from), lte(sessionReschedules.newDate, to)))),
        db.select().from(zoomMeetings).where(scoped(zoomMeetings, session.workspaceId, and(eq(zoomMeetings.status, "ACTIVA"), gte(zoomMeetings.date, from), lte(zoomMeetings.date, to)))),
      ]);
      const avail = computeAccountsAvailability({
        accounts: accRows.map((a) => ({ id: a.id, name: a.name, status: a.status })),
        programs: progRows,
        sessions: sessRows,
        reschedules: reschedRows,
        meetings: meetingRows,
        from,
        to,
        daysOfWeek: parsed.data.daysOfWeek ?? [],
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        sharedGroupKey: parsed.data.sharedGroupKey ?? null,
      });
      if (avail[0] && avail[0].availability !== "libre") {
        return NextResponse.json(
          { error: "Conflicto de horario Zoom", availability: avail[0].availability, conflicts: avail[0].conflicts },
          { status: 409 }
        );
      }
    }

    const isCor = parsed.data.isCoordinator ?? false;
    const channelType = parsed.data.channelType ?? (isCor ? "PERSONAL_COR" : "GRUPO_WA");
    const whatsappGroupName =
      channelType === "PERSONAL_COR"
        ? parsed.data.whatsappGroupName?.trim() || "SIN_GRUPO_WA"
        : parsed.data.whatsappGroupName?.trim() || null;

    const [created] = await db
      .insert(programs)
      .values({
        workspaceId: session.workspaceId,
        code: parsed.data.code?.trim().toUpperCase() || null,
        fullName: parsed.data.fullName?.trim() || null,
        versionRaw: v.raw,
        versionNumber: v.number,
        modality: parsed.data.modality?.trim().toUpperCase() || null,
        currentModule: parsed.data.currentModule ?? 1,
        currentSession: parsed.data.currentSession ?? 1,
        totalSessions: parsed.data.totalSessions ?? 4,
        totalModules: parsed.data.totalModules ?? null,
        durationType: parsed.data.durationType ?? (parsed.data.totalSessions === 8 ? "8S" : parsed.data.totalSessions === 3 ? "3S" : "4S"),
        teacherDegree: parsed.data.teacherDegree?.trim() || null,
        teacherName: parsed.data.teacherName?.trim() || null,
        teacherPhone: parsed.data.teacherPhone?.trim() || null,
        pendingTeacherUpdate: parsed.data.pendingTeacherUpdate ?? false,
        channelType,
        whatsappGroupName,
        coordinatorName: parsed.data.coordinatorName?.trim() || null,
        zoomAccountId: parsed.data.zoomAccountId ?? null,
        daysOfWeek: parsed.data.daysOfWeek ?? [],
        startTime: parsed.data.startTime || null,
        endTime: parsed.data.endTime || null,
        status: parsed.data.status ?? "ACTIVO",
        priority: parsed.data.priority ?? "NORMAL",
        isCoordinator: isCor,
        managedByMe: parsed.data.managedByMe ?? !isMono,
        occupiesZoom,
        flagColor: parsed.data.flagColor ?? null,
        flagNote: parsed.data.flagNote?.trim() || null,
        starred: parsed.data.starred ?? false,
        contactPhone: parsed.data.contactPhone?.trim() || null,
        platformServerId: parsed.data.platformServerId ?? null,
        platformPath: parsed.data.platformPath?.trim() || null,
        savedZoomLink: parsed.data.savedZoomLink?.trim() || null,
        sharedGroupKey: parsed.data.sharedGroupKey?.trim() || null,
        sharedGroupNotes: parsed.data.sharedGroupNotes?.trim() || null,
        generalNotes: parsed.data.generalNotes?.trim() || null,
      })
      .returning();

    if (created.teacherName?.trim()) {
      await db
        .insert(teachers)
        .values({
          workspaceId: session.workspaceId,
          degree: created.teacherDegree ?? null,
          name: created.teacherName.trim(),
          phone: created.teacherPhone ?? created.contactPhone ?? null,
        })
        .onConflictDoUpdate({
          target: [teachers.workspaceId, teachers.name],
          set: {
            ...(created.teacherDegree ? { degree: created.teacherDegree } : {}),
            ...(created.teacherPhone || created.contactPhone
              ? { phone: created.teacherPhone ?? created.contactPhone }
              : {}),
            updatedAt: new Date(),
          },
        });
    }

    await recordAudit({
      workspaceId: session.workspaceId,
      tableName: "programs",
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
