import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { monographs, programs, sessionReschedules, sessions, zoomAccounts } from "@/db/schema";
import { handleApiError, requireSession, scoped } from "@/lib/workspace";
import { addDays, isoDow, laPazNow } from "@/lib/scheduling";
import { officialName, shortName, whatsappGroupDisplay } from "@/lib/text";

const DAY_NAMES: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

function formatDays(days: number[]) {
  return days.map((d) => DAY_NAMES[d] ?? String(d)).join(" - ");
}

function formatSchedule(days: number[], startTime?: string | null, endTime?: string | null) {
  const d = formatDays(days);
  const t = startTime && endTime ? `${startTime.slice(0, 5)} - ${endTime.slice(0, 5)}` : "";
  return [d, t].filter(Boolean).join(": ");
}

function siglaBadge(p: { code?: string | null; versionRaw?: string | null; modality?: string | null }) {
  const s = shortName(p);
  return [s, p.modality?.trim().toUpperCase()].filter(Boolean).join(" - ");
}

export async function GET() {
  try {
    const session = await requireSession();
    const today = laPazNow().date;
    const pastWindow = addDays(today, -45);

    const [progRows, sessRows, reschedRows, monoRows, accRows] = await Promise.all([
      db
        .select()
        .from(programs)
        .where(scoped(programs, session.workspaceId, isNull(programs.archivedAt))),
      db
        .select()
        .from(sessions)
        .where(scoped(sessions, session.workspaceId, gte(sessions.date, pastWindow)))
        .orderBy(desc(sessions.date)),
      db
        .select()
        .from(sessionReschedules)
        .where(
          scoped(
            sessionReschedules,
            session.workspaceId,
            and(eq(sessionReschedules.status, "ACTIVA"), gte(sessionReschedules.newDate, today))
          )
        )
        .orderBy(desc(sessionReschedules.newDate)),
      db.select().from(monographs).where(scoped(monographs, session.workspaceId)),
      db.select().from(zoomAccounts).where(scoped(zoomAccounts, session.workspaceId)),
    ]);

    const progMap = new Map(progRows.map((p) => [p.id, p]));
    const accMap = new Map(accRows.map((a) => [a.id, a]));
    const monoMap = new Map(monoRows.map((m) => [m.programId, m]));

    // Contar sesiones canceladas o pasadas no dictadas por programa (sesiones perdidas)
    const lostByProg = new Map<string, number>();
    for (const s of sessRows) {
      if (s.isCancelled || (s.date < today && !s.sessionDone)) {
        lostByProg.set(s.programId, (lostByProg.get(s.programId) ?? 0) + 1);
      }
    }

    // 1. Reprogramaciones activas
    const reschedules = reschedRows.map((r) => {
      const p = progMap.get(r.programId);
      const acc = r.newZoomAccountId ? accMap.get(r.newZoomAccountId) : undefined;
      return {
        id: r.id,
        programId: r.programId,
        siglaBadge: p ? siglaBadge(p) : "Programa",
        label: p ? whatsappGroupDisplay(p) : "Programa",
        shortLabel: p ? shortName(p) : "",
        officialLabel: p ? officialName(p) : "Programa",
        schedule: p ? formatSchedule(p.daysOfWeek, r.newStartTime, r.newEndTime) : `${r.newStartTime.slice(0, 5)} - ${r.newEndTime.slice(0, 5)}`,
        lostSessions: lostByProg.get(r.programId) ?? 0,
        teacherName: p?.teacherName ?? null,
        originalDate: r.originalDate,
        newDate: r.newDate,
        newStartTime: r.newStartTime.slice(0, 5),
        newEndTime: r.newEndTime.slice(0, 5),
        zoomName: acc?.name ?? null,
        reason: r.reason,
        currentModule: p?.currentModule ?? null,
        currentSession: p?.currentSession ?? null,
      };
    });

    // 2. Sesiones realizadas con éxito (solo hoy y activas, oculta días pasados)
    const successfulSessions = sessRows
      .filter((s) => s.sessionDone && !s.isCancelled && s.date >= today)
      .slice(0, 50)
      .map((s) => {
        const p = progMap.get(s.programId);
        const acc = s.zoomAccountId ? accMap.get(s.zoomAccountId) : undefined;
        return {
          id: s.id,
          programId: s.programId,
          date: s.date,
          startTime: s.startTime?.slice(0, 5) ?? p?.startTime?.slice(0, 5) ?? "",
          endTime: s.endTime?.slice(0, 5) ?? p?.endTime?.slice(0, 5) ?? "",
          siglaBadge: p ? siglaBadge(p) : "Programa",
          label: p ? whatsappGroupDisplay(p) : "Programa",
          shortLabel: p ? shortName(p) : "",
          officialLabel: p ? officialName(p) : "Programa",
          schedule: p ? formatSchedule(p.daysOfWeek, s.startTime ?? p.startTime, s.endTime ?? p.endTime) : "",
          lostSessions: lostByProg.get(s.programId) ?? 0,
          moduleNumber: s.moduleNumber ?? p?.currentModule ?? null,
          sessionNumber: s.sessionNumber ?? p?.currentSession ?? null,
          teacherName: s.teacherName ?? p?.teacherName ?? null,
          zoomName: acc?.name ?? null,
        };
      });

    // 3. Falta docente o está en última sesión (excluye programas con coordinador)
    const missingTeacher = progRows
      .filter(
        (p) =>
          ["ACTIVO", "POR_TERMINAR"].includes(p.status) &&
          !p.isCoordinator &&
          (!p.teacherName?.trim() ||
            p.pendingTeacherUpdate ||
            (p.currentSession != null && p.currentSession >= p.totalSessions))
      )
      .map((p) => {
        const schedule = formatSchedule(p.daysOfWeek, p.startTime, p.endTime);
        const lost = lostByProg.get(p.id) ?? 0;
        const isLastSession = p.currentSession != null && p.currentSession >= p.totalSessions;
        return {
          id: p.id,
          siglaBadge: siglaBadge(p),
          label: whatsappGroupDisplay(p),
          shortLabel: shortName(p),
          officialLabel: officialName(p),
          schedule,
          currentModule: p.currentModule ?? 1,
          currentSession: p.currentSession ?? 1,
          lostSessions: lost,
          pendingTeacherUpdate: p.pendingTeacherUpdate,
          isLastSession,
        };
      });

    // 4. Programas sin iniciar (MOD 1 SES <= 1 sin docente o con sesiones perdidas antes de arrancar)
    const notStarted = progRows
      .filter((p) => {
        if (p.status !== "ACTIVO") return false;
        const mod = p.currentModule ?? 1;
        const ses = p.currentSession ?? 1;
        const hasLost = (lostByProg.get(p.id) ?? 0) > 0;
        return (mod === 1 && ses <= 1 && !p.teacherName?.trim() && !p.isCoordinator) || (mod === 1 && ses <= 1 && hasLost);
      })
      .map((p) => {
        const schedule = formatSchedule(p.daysOfWeek, p.startTime, p.endTime);
        // Si tiene días programados en los últimos 30 días sin sesiones realizadas, estimar sesiones perdidas si no hay filas canceladas
        let lost = lostByProg.get(p.id) ?? 0;
        if (lost === 0 && p.daysOfWeek.length > 0) {
          let recentScheduled = 0;
          for (let d = addDays(today, -14); d < today; d = addDays(d, 1)) {
            if (p.daysOfWeek.includes(isoDow(d))) recentScheduled++;
          }
          lost = recentScheduled;
        }
        return {
          id: p.id,
          siglaBadge: siglaBadge(p),
          label: whatsappGroupDisplay(p),
          shortLabel: shortName(p),
          officialLabel: officialName(p),
          schedule,
          currentModule: p.currentModule ?? 1,
          currentSession: p.currentSession ?? 1,
          lostSessions: lost,
        };
      });

    // 5. Próximos a monografía (POR_TERMINAR o última/penúltima sesión, aún no en MONOGRAFIA)
    const upcomingMonographs = progRows
      .filter((p) => {
        if (p.status === "FINALIZADO" || p.status === "MONOGRAFIA") return false;
        const nearEnd =
          p.status === "POR_TERMINAR" ||
          (p.status === "ACTIVO" && (p.currentSession ?? 0) >= Math.max(1, p.totalSessions - 1));
        return nearEnd;
      })
      .map((p) => {
        const mono = monoMap.get(p.id);
        return {
          id: p.id,
          siglaBadge: siglaBadge(p),
          label: whatsappGroupDisplay(p),
          shortLabel: shortName(p),
          officialLabel: officialName(p),
          schedule: formatSchedule(p.daysOfWeek, p.startTime, p.endTime),
          lostSessions: lostByProg.get(p.id) ?? 0,
          status: p.status,
          monoStatus: mono?.monoStatus ?? null,
          dueDate: mono?.dueDate ?? null,
          responsible: mono?.responsible ?? null,
          currentModule: p.currentModule ?? 1,
          currentSession: p.currentSession ?? 1,
          totalSessions: p.totalSessions,
          isIntermediate: mono?.isIntermediate ?? false,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));

    // 6. Ya iniciaron monografía activas (oculta finalizados, pausados o carpetas ya cerradas/entregadas en el pasado)
    const startedMonographs = progRows
      .filter((p) => {
        if (p.status === "FINALIZADO" || p.status === "PAUSADO") return false;
        const mono = monoMap.get(p.id);
        if (mono?.monoStatus === "CARPETA_CIERRE_LISTA") return false;
        if (mono?.monoStatus === "ENTREGA_REGISTRADA" && mono.deliveredAt && mono.deliveredAt < today) {
          return false;
        }
        return p.status === "MONOGRAFIA" || Boolean(mono);
      })
      .map((p) => {
        const mono = monoMap.get(p.id);
        return {
          id: p.id,
          siglaBadge: siglaBadge(p),
          label: whatsappGroupDisplay(p),
          shortLabel: shortName(p),
          officialLabel: officialName(p),
          schedule: formatSchedule(p.daysOfWeek, p.startTime, p.endTime),
          lostSessions: lostByProg.get(p.id) ?? 0,
          status: p.status,
          monoStatus: mono?.monoStatus ?? "EN_CURSO",
          dueDate: mono?.dueDate ?? null,
          responsible: mono?.responsible ?? null,
          participantCount: mono?.participantCount ?? null,
          folderColorOrType: mono?.folderColorOrType ?? null,
          currentModule: p.currentModule ?? 1,
          currentSession: p.currentSession ?? 1,
          totalSessions: p.totalSessions,
          isIntermediate: mono?.isIntermediate ?? false,
        };
      })
      .sort((a, b) => {
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return a.label.localeCompare(b.label);
      });

    return NextResponse.json({
      today,
      reschedules,
      successfulSessions,
      missingTeacher,
      notStarted,
      upcomingMonographs,
      startedMonographs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
