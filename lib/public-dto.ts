import { expandPrograms, hhmm, type SchedProgram, type SchedSession } from "./scheduling";
import { shortName } from "./text";

export interface PublicCalendarItem {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  program: string;
  modality: string | null;
  moduleNumber: number | null;
  sessionNumber: number | null;
  totalSessions: number;
  teacherName: string | null;
  status: string;
  sessionDone: boolean;
  youtubeUploaded: boolean;
}

export interface PublicProgramSource extends SchedProgram {
  fullName?: string | null;
  modality?: string | null;
  currentModule?: number | null;
  currentSession?: number | null;
  totalSessions: number;
  teacherName?: string | null;
  managedByMe: boolean;
}

export interface PublicSessionSource extends SchedSession {
  moduleNumber?: number | null;
  sessionNumber?: number | null;
  teacherName?: string | null;
  sessionDone?: boolean;
  youtubeUploaded?: boolean;
}

/**
 * Construye el DTO explícito para la vista pública del ayudante.
 * Prohibido incluir cuentas Zoom, enlaces, correos, teléfonos o notas privadas.
 */
export function buildPublicCalendarDto(
  programs: PublicProgramSource[],
  sessions: PublicSessionSource[],
  from: string,
  to: string
): PublicCalendarItem[] {
  const progMap = new Map(programs.map((p) => [p.id, p]));
  const sessMap = new Map(sessions.map((s) => [`${s.programId}|${s.date}`, s]));

  // Expandir slots para el rango, incluyendo programas que no tienen cuenta Zoom asignada si tienen horario
  const normalized = programs.map((p) => ({
    ...p,
    zoomAccountId: p.zoomAccountId ?? "__public__",
    occupiesZoom: true,
  }));

  const slots = expandPrograms(normalized, from, to, sessions.map((s) => ({
    ...s,
    zoomAccountId: s.zoomAccountId ?? "__public__",
  })));

  return slots
    .map((sl) => {
      const p = progMap.get(sl.programId);
      const s = sessMap.get(`${sl.programId}|${sl.date}`);
      if (!p) return null;

      return {
        id: sl.id,
        date: sl.date,
        startTime: hhmm(s?.startTime ?? p.startTime) ?? sl.start,
        endTime: hhmm(s?.endTime ?? p.endTime) ?? sl.end,
        program: shortName({ code: p.code, versionRaw: p.versionRaw }),
        modality: p.modality ?? null,
        moduleNumber: s?.moduleNumber ?? p.currentModule ?? null,
        sessionNumber: s?.sessionNumber ?? p.currentSession ?? null,
        totalSessions: p.totalSessions,
        teacherName: s?.teacherName ?? p.teacherName ?? null,
        status: p.status,
        sessionDone: Boolean(s?.sessionDone),
        youtubeUploaded: Boolean(s?.youtubeUploaded),
      };
    })
    .filter((x): x is PublicCalendarItem => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}
