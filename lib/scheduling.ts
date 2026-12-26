// lib/scheduling.ts — choques, colchón y "LIBRES AHORA". Sin dependencias de DB (testeable).
export const TZ = "America/La_Paz"; // UTC-4 todo el año (Bolivia no usa horario de verano)

export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
export const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : null); // "19:00:00" → "19:00"

export function laPazNow(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
export const isoDow = (date: string) => { const [y, m, d] = date.split("-").map(Number); const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); return w === 0 ? 7 : w; };
export const addDays = (date: string, n: number) => { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const mondayOf = (date: string) => addDays(date, 1 - isoDow(date));

export interface Slot {
  id: string; programId: string; accountId: string | null; date: string;
  start: string; end: string; label: string; sharedKey?: string | null;
  kind?: "ocupada_por_clase" | "reprogramada_entrante" | "ocupada_por_reunion_zoom";
}
export interface SchedProgram {
  id: string; code?: string | null; versionRaw?: string | null; zoomAccountId: string | null; daysOfWeek: number[];
  startTime?: string | null; endTime?: string | null; status: string; occupiesZoom: boolean; sharedGroupKey?: string | null;
}
export interface SchedSession {
  programId: string; date: string; zoomAccountId: string | null;
  startTime?: string | null; endTime?: string | null; isCancelled?: boolean;
}
export interface SchedReschedule {
  programId: string; originalDate: string; newDate: string;
  newStartTime: string; newEndTime: string; newZoomAccountId: string | null; status: string;
}
export interface SchedMeeting {
  id: string; zoomAccountId: string; title: string; date: string;
  startTime: string; endTime: string; status: string;
}

const LIVE = new Set(["ACTIVO", "POR_TERMINAR", "MONOGRAFIA"]); // MONOGRAFIA ocupa cuenta solo si occupiesZoom = true

/** Expande programas recurrentes a slots por fecha. Excluye sesiones canceladas y aplica reprogramaciones aisladas activas. */
export function expandPrograms(
  programs: SchedProgram[],
  from: string,
  to: string,
  sessions: SchedSession[] = [],
  reschedules: SchedReschedule[] = []
): Slot[] {
  const override = new Map(sessions.map((s) => [`${s.programId}|${s.date}`, s]));
  const activeRescheds = reschedules.filter((r) => r.status === "ACTIVA");
  const movedFrom = new Set(activeRescheds.map((r) => `${r.programId}|${r.originalDate}`));
  const progMap = new Map(programs.map((p) => [p.id, p]));
  const out: Slot[] = [];

  for (let d = from; d <= to; d = addDays(d, 1)) {
    const dow = isoDow(d);
    for (const p of programs) {
      if (!LIVE.has(p.status) || !p.occupiesZoom || !p.daysOfWeek.includes(dow)) continue;
      if (movedFrom.has(`${p.id}|${d}`)) continue;
      const o = override.get(`${p.id}|${d}`);
      if (o?.isCancelled) continue;
      const acc = o?.zoomAccountId ?? p.zoomAccountId;
      const st = hhmm(o?.startTime ?? p.startTime), en = hhmm(o?.endTime ?? p.endTime);
      if (!acc || !st || !en) continue;
      out.push({
        id: `${p.id}|${d}`, programId: p.id, accountId: acc, date: d, start: st, end: en,
        label: `${p.code ?? "?"} ${p.versionRaw ?? ""}`.trim(), sharedKey: p.sharedGroupKey, kind: "ocupada_por_clase",
      });
    }
  }

  for (const r of activeRescheds) {
    if (r.newDate < from || r.newDate > to) continue;
    const p = progMap.get(r.programId);
    if (!p || !LIVE.has(p.status) || !p.occupiesZoom) continue;
    const acc = r.newZoomAccountId ?? p.zoomAccountId;
    const st = hhmm(r.newStartTime), en = hhmm(r.newEndTime);
    if (!acc || !st || !en) continue;
    out.push({
      id: `${p.id}|${r.newDate}|resched`, programId: p.id, accountId: acc, date: r.newDate, start: st, end: en,
      label: `${p.code ?? "?"} ${p.versionRaw ?? ""} (Reprog.)`.trim(), sharedKey: p.sharedGroupKey, kind: "reprogramada_entrante",
    });
  }
  return out;
}

/** Convierte reuniones/trámites Zoom activos en slots que ocupan cuenta. */
export function expandMeetings(meetings: SchedMeeting[], from: string, to: string): Slot[] {
  return meetings
    .filter((m) => m.status === "ACTIVA" && m.date >= from && m.date <= to)
    .map((m) => ({
      id: `meeting|${m.id}`,
      programId: `meeting|${m.id}`,
      accountId: m.zoomAccountId,
      date: m.date,
      start: hhmm(m.startTime)!,
      end: hhmm(m.endTime)!,
      label: m.title,
      sharedKey: null,
      kind: "ocupada_por_reunion_zoom" as const,
    }));
}

export interface AvailabilityResult {
  accountId: string;
  name: string;
  accountStatus: "ACTIVA" | "INACTIVA" | "BLOQUEADA";
  availability: "libre" | "ocupada_por_clase" | "ocupada_por_reunion_zoom" | "reprogramada_entrante" | "inactiva_bloqueada";
  conflicts: { date: string; start: string; end: string; label: string; kind: "ocupada_por_clase" | "ocupada_por_reunion_zoom" | "reprogramada_entrante" | "inactiva_bloqueada" }[];
}

/** Evalúa TODAS las cuentas Zoom en un rango de fechas + días de semana + horario. */
export function computeAccountsAvailability(params: {
  accounts: { id: string; name: string; status?: "ACTIVA" | "INACTIVA" | "BLOQUEADA" }[];
  programs: SchedProgram[];
  sessions?: SchedSession[];
  reschedules?: SchedReschedule[];
  meetings?: SchedMeeting[];
  from: string;
  to: string;
  daysOfWeek?: number[];
  dates?: string[];
  startTime: string;
  endTime: string;
  excludeProgramId?: string | null;
  sharedGroupKey?: string | null;
}): AvailabilityResult[] {
  const { accounts, programs, sessions = [], reschedules = [], meetings = [], from, to, daysOfWeek = [], dates, startTime, endTime, excludeProgramId, sharedGroupKey } = params;
  const targetDates: string[] = dates && dates.length > 0 ? dates : [];
  if (targetDates.length === 0 && daysOfWeek.length > 0) {
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (daysOfWeek.includes(isoDow(d))) targetDates.push(d);
    }
  }
  const cStart = toMin(startTime.slice(0, 5)), cEnd = toMin(endTime.slice(0, 5));
  const allSlots = [
    ...expandPrograms(programs, from, to, sessions, reschedules).filter((s) => !excludeProgramId || s.programId !== excludeProgramId),
    ...expandMeetings(meetings, from, to),
  ];

  return accounts.map((acc) => {
    const accStatus = acc.status ?? "ACTIVA";
    if (accStatus !== "ACTIVA") {
      return { accountId: acc.id, name: acc.name, accountStatus: accStatus, availability: "inactiva_bloqueada", conflicts: [] };
    }
    const conflicts: AvailabilityResult["conflicts"] = [];
    for (const d of targetDates) {
      const daySlots = allSlots.filter((s) => s.accountId === acc.id && s.date === d);
      for (const s of daySlots) {
        if (sharedGroupKey && s.sharedKey === sharedGroupKey) continue;
        if (toMin(s.start) < cEnd && toMin(s.end) > cStart) {
          conflicts.push({ date: d, start: s.start, end: s.end, label: s.label, kind: s.kind ?? "ocupada_por_clase" });
        }
      }
    }
    const availability = conflicts.length === 0 ? "libre" : conflicts[0].kind;
    return { accountId: acc.id, name: acc.name, accountStatus: accStatus, availability, conflicts };
  });
}

export type Issue = { type: "OVERLAP" | "TIGHT"; a: Slot; b: Slot; gapMin: number };

/** OVERLAP = choque real (rojo). TIGHT = colchón menor a minBuffer (naranja), incluye 0 min. */
export function findIssues(slots: Slot[], minBuffer = 15): Issue[] {
  const groups = new Map<string, Slot[]>();
  for (const s of slots) if (s.accountId) { const k = `${s.accountId}|${s.date}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(s); }
  const issues: Issue[] = [];
  const shared = (a: Slot, b: Slot) => !!a.sharedKey && a.sharedKey === b.sharedKey;
  for (const list of groups.values()) {
    list.sort((x, y) => toMin(x.start) - toMin(y.start));
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (toMin(b.start) >= toMin(a.end)) break;
        if (!shared(a, b)) issues.push({ type: "OVERLAP", a, b, gapMin: toMin(b.start) - toMin(a.end) });
      }
      const a = list[i], b = list[i + 1];
      if (b && !shared(a, b)) {
        const gap = toMin(b.start) - toMin(a.end);
        if (gap >= 0 && gap < minBuffer) issues.push({ type: "TIGHT", a, b, gapMin: gap });
      }
    }
  }
  return issues;
}

/** ¿Chocaría un horario nuevo/editado? Úsalo al guardar un programa o sesión (validación en el formulario). */
export function checkCandidate(candidate: Slot, existing: Slot[], minBuffer = 15) {
  return findIssues([...existing.filter((s) => s.programId !== candidate.programId || s.date !== candidate.date), candidate], minBuffer)
    .filter((i) => i.a.id === candidate.id || i.b.id === candidate.id);
}

export interface FreeAccount { accountId: string; name: string; freeUntil: string | null; freeMinutes: number | null; }
/** Widget 🟢 LIBRES AHORA. freeUntil=null → libre el resto del día. Orden: más tiempo libre primero. */
export function freeNow(accounts: { id: string; name: string; status?: "ACTIVA" | "INACTIVA" | "BLOQUEADA" }[], slots: Slot[], now = laPazNow()) {
  const free: FreeAccount[] = [], busy: { accountId: string; name: string; label: string; until: string }[] = [];
  for (const acc of accounts) {
    if (acc.status && acc.status !== "ACTIVA") {
      busy.push({ accountId: acc.id, name: acc.name, label: acc.status === "BLOQUEADA" ? "Bloqueada" : "Inactiva", until: "—" });
      continue;
    }
    const today = slots.filter((s) => s.accountId === acc.id && s.date === now.date);
    const current = today.find((s) => toMin(s.start) <= now.minutes && now.minutes < toMin(s.end));
    if (current) { busy.push({ accountId: acc.id, name: acc.name, label: current.label, until: current.end }); continue; }
    const next = today.map((s) => toMin(s.start)).filter((m) => m > now.minutes).sort((a, b) => a - b)[0];
    free.push({ accountId: acc.id, name: acc.name, freeUntil: next === undefined ? null : fromMin(next), freeMinutes: next === undefined ? null : next - now.minutes });
  }
  free.sort((a, b) => (b.freeMinutes ?? 1e9) - (a.freeMinutes ?? 1e9));
  return { free, busy, at: now };
}

/** Matriz hora × cuenta (07:00–23:00) para una fecha. Celda = slot(s) que ocupan esa hora. */
export function buildMatrix(accounts: { id: string }[], slots: Slot[], date: string, fromHour = 7, toHour = 23) {
  const rows: { hour: number; cells: Record<string, Slot[]> }[] = [];
  for (let h = fromHour; h < toHour; h++) {
    const cells: Record<string, Slot[]> = {};
    for (const a of accounts) cells[a.id] = slots.filter((s) => s.date === date && s.accountId === a.id && toMin(s.start) < (h + 1) * 60 && toMin(s.end) > h * 60);
    rows.push({ hour: h, cells });
  }
  return rows;
}
