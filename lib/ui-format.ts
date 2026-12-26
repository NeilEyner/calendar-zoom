import { addDays, isoDow } from "./scheduling";
import { advance } from "./progression";
import type { ProgramDto } from "./types";

// Helpers visuales compactos para tarjetas y chips

export function shortZoomName(name?: string | null): string {
  if (!name) return "—";
  const clean = name.trim().toLowerCase();
  if (clean.startsWith("zoom.")) return `z.${clean.slice(5)}`;
  if (clean.startsWith("zoomd")) return `z.d${clean.slice(5)}`;
  if (clean.startsWith("zoom")) return `z${clean.slice(4)}`;
  return clean;
}

export function shortTime(t?: string | null): string {
  if (!t) return "";
  const [hh, mm] = t.slice(0, 5).split(":");
  const h = Number(hh);
  if (Number.isNaN(h)) return t.slice(0, 5);
  return mm === "00" ? `${h}` : `${h}:${mm}`;
}

export function format12h(t?: string | null): string {
  if (!t) return "";
  const [hh, mm] = t.slice(0, 5).split(":");
  const h24 = Number(hh);
  if (Number.isNaN(h24)) return t.slice(0, 5);
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function format12hRange(s?: string | null, e?: string | null): string {
  const a = format12h(s);
  const b = format12h(e);
  if (a && b) return `${a} - ${b}`;
  return a || b || "—";
}

export function shortTimeRange(s?: string | null, e?: string | null): string {
  return format12hRange(s, e);
}

export function shortDayHeader(date: string, today: string): { label: string; dayNum: string } {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = String(d);

  const [ty, tm, td] = today.split("-").map(Number);
  const tDt = new Date(Date.UTC(ty, tm - 1, td));
  const diffDays = Math.round((dt.getTime() - tDt.getTime()) / 86_400_000);

  if (diffDays === -1) return { label: "AYER", dayNum };
  if (diffDays === 0) return { label: "HOY", dayNum };
  if (diffDays === 1) return { label: "MAÑANA", dayNum };

  const wk = new Intl.DateTimeFormat("es-BO", { weekday: "short", timeZone: "UTC" })
    .format(dt)
    .replace(".", "")
    .toUpperCase();
  return { label: wk, dayNum };
}

export function vibrateShort() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(18);
    }
  } catch {}
}

export function formatShortRange(from: string, to: string): string {
  const [, fm, fd] = from.split("-").map(Number);
  const [, tm, td] = to.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  if (fm === tm) {
    return `${fd}–${td} ${months[fm - 1]}`;
  }
  return `${fd} ${months[fm - 1]} – ${td} ${months[tm - 1]}`;
}

/**
 * Proyecta módulo y sesión para fechas futuras (ej. próxima semana).
 * Si NO hay docente o está pendiente cambio de docente, espera y no avanza.
 */
export function projectSessionForDate(
  program: Pick<
    ProgramDto,
    "currentModule" | "currentSession" | "totalSessions" | "daysOfWeek" | "teacherName" | "pendingTeacherUpdate"
  > & { isCoordinator?: boolean },
  today: string,
  targetDate: string
): { moduleNumber: number | null; sessionNumber: number | null; waitingTeacher: boolean } {
  const hasTeacher = Boolean(program.teacherName && program.teacherName.trim().length > 0);
  const canContinue = hasTeacher || Boolean(program.isCoordinator);
  const waitingTeacher = !canContinue || program.pendingTeacherUpdate;

  if (targetDate <= today || waitingTeacher || program.daysOfWeek.length === 0) {
    return {
      moduleNumber: program.currentModule,
      sessionNumber: program.currentSession,
      waitingTeacher,
    };
  }

  let mod = program.currentModule;
  let ses = program.currentSession;
  let waiting = false;

  for (let d = addDays(today, 1); d <= targetDate; d = addDays(d, 1)) {
    if (!program.daysOfWeek.includes(isoDow(d))) continue;
    const next = advance(
      { currentModule: mod, currentSession: ses, totalSessions: program.totalSessions },
      1
    );
    mod = next.currentModule;
    ses = next.currentSession;
    if (next.moduleChanged) {
      // Al cambiar de módulo, espera asignación/confirmación del nuevo docente
      waiting = true;
      break;
    }
  }

  return { moduleNumber: mod, sessionNumber: ses, waitingTeacher: waiting };
}
