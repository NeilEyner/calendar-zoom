// npx tsx scripts/check-conflicts.ts — prueba la lógica contra TU lista real (sin base de datos)
import { PROGRAMS, ZOOM_ACCOUNTS } from "../db/seed-data";
import { expandPrograms, findIssues, freeNow, mondayOf } from "../lib/scheduling";
import { advance, suggestFlag } from "../lib/progression";
import { buildMeetingTitle, googleCalendarUrl, whatsappUrl, renderTemplate } from "../lib/text";

const accId = (n: string) => n;
const progs = PROGRAMS.map((p, i) => ({ id: `p${i}`, code: p.code, versionRaw: p.version ?? null, zoomAccountId: p.zoom ? accId(p.zoom) : null,
  daysOfWeek: p.days, startTime: p.start ?? null, endTime: p.end ?? null, status: p.status ?? "ACTIVO", occupiesZoom: p.occupies ?? !!p.zoom, sharedGroupKey: p.shared ?? null }));
const from = mondayOf("2026-12-20");
const slots = expandPrograms(progs, from, "2026-12-27");
const issues = findIssues(slots, 15);
console.log(`Slots: ${slots.length} | choques reales: ${issues.filter((i) => i.type === "OVERLAP").length} | colchón < 15 min: ${issues.filter((i) => i.type === "TIGHT").length}`);
for (const i of issues) console.log(` ${i.type} ${i.a.date} ${i.a.accountId}: ${i.a.label} ${i.a.start}-${i.a.end}  ↔  ${i.b.label} ${i.b.start}-${i.b.end}  (hueco ${i.gapMin} min)`);
const f = freeNow(ZOOM_ACCOUNTS.map((a) => ({ id: a.name, name: a.name })), slots, { date: "2026-12-20", minutes: 20 * 60 + 15 });
console.log("Dom 20:15 libres:", f.free.map((x) => `${x.name}(${x.freeUntil ?? "todo el día"})`).join(", "));
console.log(buildMeetingTitle({ code: "DEDEM", versionRaw: "XI", modality: "VIRTUAL", currentModule: 4, currentSession: 3, teacherName: "M.Sc. Roly Raul Lazaro Cari" }));
console.log(advance({ currentModule: 3, currentSession: 4, totalSessions: 4 }, 1), advance({ currentModule: 4, currentSession: 1, totalSessions: 8 }, -1).currentSession, suggestFlag({ currentModule: 4, currentSession: 6, totalSessions: 8 }));
console.log(googleCalendarUrl({ title: "DEDEM XI", date: "2026-12-20", start: "19:00", end: "22:00", link: "https://zoom.us/j/1" }));
console.log(whatsappUrl("60599076", "Hola"));
console.log(renderTemplate("{saludo} {docente}, {fecha}", { saludo: "Buenas noches", docente: "" }));
