// lib/text.ts — títulos Zoom, versiones romano/arábigo, Google Calendar, WhatsApp, .ics, plantillas
import { addDays } from "./scheduling";

// ── Versiones ──
const ROMAN: [number, string][] = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
export function toRoman(n: number) { let r = ""; for (const [v, s] of ROMAN) while (n >= v) { r += s; n -= v; } return r; }
export function fromRoman(s: string) {
  let i = 0, n = 0; const u = s.toUpperCase();
  for (const [v, sym] of ROMAN) while (u.startsWith(sym, i)) { n += v; i += sym.length; }
  return i === u.length && n > 0 && toRoman(n) === u ? n : null;
}
/** Guarda el texto original (raw) y calcula el número para búsquedas. "XI" y "11" encuentran lo mismo. */
export function parseVersion(raw?: string | null) {
  const t = (raw ?? "").trim().toUpperCase(); if (!t) return { raw: null, number: null, roman: null };
  const n = /^\d+$/.test(t) ? Number(t) : fromRoman(t);
  return { raw: t, number: n, roman: n ? toRoman(n) : null };
}
export const versionSearchKeys = (raw?: string | null) => { const v = parseVersion(raw); return v.number ? [String(v.number), v.roman!] : v.raw ? [v.raw] : []; };

// ── Programa → textos ──
export interface TextProgram {
  code?: string | null; fullName?: string | null; versionRaw?: string | null; modality?: string | null;
  currentModule?: number | null; currentSession?: number | null; totalSessions?: number; teacherName?: string | null;
  isCoordinator?: boolean; contactPhone?: string | null; savedZoomLink?: string | null;
  whatsappGroupName?: string | null;
}
const clean = (s?: string | null) =>
  (s ?? "")
    .replace(/\[COR\]/gi, "")
    .replace(/(\+?591\s*)?\b\d{8}\b/g, "")
    .replace(/\s*[-–—]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** DEDEM XI  (programa abreviado) */
export const shortName = (p: TextProgram) => [clean(p.code), clean(p.versionRaw)].filter(Boolean).join(" ");
/** Nombre visible para ubicar el grupo en WhatsApp (prioriza whatsappGroupName, luego nombre oficial, luego sigla+versión) */
export function whatsappGroupDisplay(p: TextProgram) {
  const wa = (p.whatsappGroupName ?? "").trim();
  if (wa && wa.toUpperCase() !== "SIN_GRUPO_WA") return wa;
  if (clean(p.fullName)) return officialName(p);
  return shortName(p);
}
/** Formato exacto: Diplomado [CODIGO] - Versión [N] ([modalidad]) - MOD X - SESION Y - [DOCENTE] (omite lo vacío) */
export function buildMeetingTitle(p: TextProgram) {
  const code = clean(p.code);
  const v = parseVersion(p.versionRaw);
  const versionStr = v.number ? `Versión ${v.number}` : v.raw ? `Versión ${v.raw}` : "";
  const modStr = clean(p.modality) ? `(${clean(p.modality).toLowerCase()})` : "";
  const versionAndMod = [versionStr, modStr].filter(Boolean).join(" ");
  return [
    code ? `Diplomado ${code}` : "",
    versionAndMod,
    p.currentModule ? `MOD ${p.currentModule}` : "",
    p.currentSession ? `SESION ${p.currentSession}` : "",
    clean(p.teacherName),
  ]
    .filter(Boolean)
    .join(" - ");
}
/** Nombre oficial del grupo: "DIPLOMADO EN …, VERSIÓN XI - VIRTUAL" */
export function officialName(p: TextProgram) {
  const base = clean(p.fullName) || shortName(p);
  return [base, p.versionRaw ? `VERSIÓN ${clean(p.versionRaw)}` : ""].filter(Boolean).join(", ") + (p.modality ? ` - ${clean(p.modality)}` : "");
}
export const platformUrl = (domain?: string | null, path?: string | null) => (domain ? `https://${domain}/${(path ?? "").replace(/^\/|\/$/g, "")}${path ? "/" : ""}` : "");

// ── Fechas ──
const [Y, M, D] = [0, 1, 2];
const parts = (date: string, t: string) => { const d = date.split("-").map(Number); const [h, m] = t.split(":").map(Number); return { y: d[Y], mo: d[M], d: d[D], h, m }; };
export const formatDateEs = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))); };
export const formatTimeRange = (s?: string | null, e?: string | null) => (s && e ? `${s.slice(0, 5)} a ${e.slice(0, 5)}` : s ? s.slice(0, 5) : "");
export const greeting = (minutes: number) => (minutes < 12 * 60 ? "Buenos días" : minutes < 19 * 60 ? "Buenas tardes" : "Buenas noches");

// ── Google Calendar ──
const stamp = (date: string, t: string) => { const p = parts(date, t); return `${p.y}${String(p.mo).padStart(2, "0")}${String(p.d).padStart(2, "0")}T${String(p.h).padStart(2, "0")}${String(p.m).padStart(2, "0")}00`; };
export function googleCalendarUrl(o: { title: string; date: string; start: string; end: string; link?: string | null; details?: string }) {
  const q = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${stamp(o.date, o.start)}/${stamp(o.date, o.end)}`, ctz: "America/La_Paz",
    details: [o.details, o.link].filter(Boolean).join("\n") });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// ── WhatsApp ──
export const waNumber = (phone: string) => { const d = phone.replace(/\D/g, ""); return d.length === 8 ? `591${d}` : d; };
export const whatsappUrl = (phone: string | null | undefined, text: string) => (phone ? `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`);

// ── .ics (convertido a UTC: La Paz = UTC-4) ──
const utc = (date: string, t: string) => { const p = parts(date, t); return new Date(Date.UTC(p.y, p.mo - 1, p.d, p.h + 4, p.m)).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); };
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
export function buildIcs(events: { uid: string; title: string; date: string; start: string; end: string; link?: string | null; description?: string }[], alarmMin = 15) {
  const body = events.map((e) => [
    "BEGIN:VEVENT", `UID:${e.uid}@gestion-zoom`, `DTSTAMP:${utc(e.date, "00:00")}`, `DTSTART:${utc(e.date, e.start)}`, `DTEND:${utc(e.date, e.end)}`,
    `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc([e.description, e.link].filter(Boolean).join("\n"))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${alarmMin}M`, "END:VALARM", "END:VEVENT",
  ].join("\r\n")).join("\r\n");
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//gestion-zoom//ES\r\nCALSCALE:GREGORIAN\r\n${body}\r\nEND:VCALENDAR`;
}

// ── Plantillas ──
export const TEMPLATE_VARS = ["saludo","mi_nombre","programa_abreviado","programa","modulo","sesion","total_sesiones","docente","fecha","hora","enlace_zoom","plataforma"] as const;
export function renderTemplate(body: string, vars: Partial<Record<(typeof TEMPLATE_VARS)[number], string | number | null | undefined>>) {
  const missing = new Set<string>();
  const text = body.replace(/\{(\w+)\}/g, (_, k) => { const v = (vars as any)[k]; if (v === undefined || v === null || v === "") { missing.add(k); return `{${k}}`; } return String(v); });
  return { text, missing: [...missing] }; // la UI resalta {faltantes} antes de copiar
}
export const nextWeek = (date: string) => addDays(date, 7);
