import { NextResponse } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { programs } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { parseVersion, versionSearchKeys } from "@/lib/text";

const programInputSchema = z.object({
  code: z.string().max(40).nullable().optional(),
  fullName: z.string().max(300).nullable().optional(),
  versionRaw: z.string().max(30).nullable().optional(),
  modality: z.string().max(40).nullable().optional(),
  currentModule: z.number().int().min(1).nullable().optional(),
  currentSession: z.number().int().min(1).nullable().optional(),
  totalSessions: z.number().int().min(1).max(50).optional(),
  teacherName: z.string().max(200).nullable().optional(),
  pendingTeacherUpdate: z.boolean().optional(),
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
        teacherName: parsed.data.teacherName?.trim() || null,
        pendingTeacherUpdate: parsed.data.pendingTeacherUpdate ?? false,
        zoomAccountId: parsed.data.zoomAccountId ?? null,
        daysOfWeek: parsed.data.daysOfWeek ?? [],
        startTime: parsed.data.startTime || null,
        endTime: parsed.data.endTime || null,
        status: parsed.data.status ?? "ACTIVO",
        priority: parsed.data.priority ?? "NORMAL",
        isCoordinator: parsed.data.isCoordinator ?? false,
        managedByMe: parsed.data.managedByMe ?? !isMono,
        occupiesZoom: parsed.data.occupiesZoom ?? Boolean(parsed.data.zoomAccountId),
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

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
