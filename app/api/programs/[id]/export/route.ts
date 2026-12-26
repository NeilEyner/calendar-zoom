import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { folderMovements, monographs, programs, sessionReschedules, sessions, zoomAccounts } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { laPazNow } from "@/lib/scheduling";

function csvCell(v: unknown) {
  const s = String(v ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const today = laPazNow().date;

    const [[prog], sessRows, reschedRows, foldRows, [mono], accRows] = await Promise.all([
      db.select().from(programs).where(scoped(programs, session.workspaceId, eq(programs.id, id))).limit(1),
      db.select().from(sessions).where(scoped(sessions, session.workspaceId, eq(sessions.programId, id))).orderBy(asc(sessions.date)),
      db.select().from(sessionReschedules).where(scoped(sessionReschedules, session.workspaceId, eq(sessionReschedules.programId, id))).orderBy(desc(sessionReschedules.createdAt)),
      db.select().from(folderMovements).where(scoped(folderMovements, session.workspaceId, eq(folderMovements.programId, id))).orderBy(asc(folderMovements.occurredAt)),
      db.select().from(monographs).where(scoped(monographs, session.workspaceId, eq(monographs.programId, id))).limit(1),
      db.select().from(zoomAccounts).where(scoped(zoomAccounts, session.workspaceId)),
    ]);

    if (!prog) return NextResponse.json({ error: "Programa no encontrado" }, { status: 404 });

    const accMap = new Map(accRows.map((a) => [a.id, a.name]));
    const lines: string[] = [];

    lines.push(["SECCION", "FECHA", "HORA_INICIO", "HORA_FIN", "MODULO", "SESION", "ESTADO_EFECTIVO", "DOCENTE", "CUENTA_ZOOM", "DETALLE / MOTIVO"].map(csvCell).join(","));

    for (const s of sessRows) {
      const effectiveState = s.isCancelled
        ? "no_dictada"
        : s.rescheduledFromDate
          ? "reprogramada"
          : s.date <= today
            ? "dictada_asumida"
            : "programada";
      lines.push([
        "SESION",
        s.date,
        s.startTime?.slice(0, 5) ?? prog.startTime?.slice(0, 5) ?? "",
        s.endTime?.slice(0, 5) ?? prog.endTime?.slice(0, 5) ?? "",
        s.moduleNumber ?? "",
        s.sessionNumber ?? "",
        effectiveState,
        s.teacherName ?? prog.teacherName ?? "",
        s.zoomAccountId ? accMap.get(s.zoomAccountId) ?? "" : "",
        s.cancelReason ?? s.rescheduledReason ?? s.notes ?? "",
      ].map(csvCell).join(","));
    }

    for (const r of reschedRows) {
      lines.push([
        "REPROGRAMACION",
        `${r.originalDate} -> ${r.newDate}`,
        r.newStartTime.slice(0, 5),
        r.newEndTime.slice(0, 5),
        "",
        "",
        r.status,
        r.userName,
        r.newZoomAccountId ? accMap.get(r.newZoomAccountId) ?? "" : "",
        r.reason,
      ].map(csvCell).join(","));
    }

    for (const f of foldRows) {
      lines.push([
        "CARPETA_ACTA",
        f.occurredAt.toISOString().slice(0, 10),
        "",
        "",
        "",
        "",
        f.milestone,
        f.responsible,
        f.destinationArea ?? "",
        f.notes ?? "",
      ].map(csvCell).join(","));
    }

    if (mono) {
      lines.push([
        "MONOGRAFIA",
        mono.dueDate ?? "",
        "",
        "",
        "",
        "",
        mono.monoStatus,
        "",
        mono.deliveredAt ?? "",
        mono.notes ?? "",
      ].map(csvCell).join(","));
    }

    const csv = "\uFEFF" + lines.join("\r\n");
    const filename = `${(prog.code ?? "programa").replace(/[^a-zA-Z0-9_-]/g, "_")}_${prog.versionRaw ?? ""}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
