// db/seed.ts — npx tsx db/seed.ts   (requiere DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_GUEST_PIN)
// Opcional: SEED_PC_CODE (el código del PC). NO lo escribí en el código: este repo suele terminar en GitHub.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import bcrypt from "bcryptjs";
import * as s from "./schema";
import { ZOOM_ACCOUNTS, PLATFORM_DOMAINS, PROGRAMS, TEMPLATES, LINK_SENT_20DIC } from "./seed-data";
import { parseVersion, buildMeetingTitle } from "../lib/text";

const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Falta ${k}`); return v; };
const db = drizzle(neon(need("DATABASE_URL")));

async function main() {
  const [w] = await db.insert(s.workspaces).values({
    name: "Mi workspace", guestPinHash: await bcrypt.hash(need("SEED_GUEST_PIN"), 10),
    settings: { myName: "", reminderMinutes: 15, minBufferMin: 15 },
  }).returning();
  await db.insert(s.users).values({ workspaceId: w.id, email: need("SEED_ADMIN_EMAIL"), passwordHash: await bcrypt.hash(need("SEED_ADMIN_PASSWORD"), 12), role: "ADMIN" });

  const acc = await db.insert(s.zoomAccounts).values(ZOOM_ACCOUNTS.map((a) => ({ ...a, workspaceId: w.id }))).returning();
  const accId = new Map(acc.map((a) => [a.name, a.id]));
  const plats = await db.insert(s.platformServers).values(PLATFORM_DOMAINS.map((domain) => ({ workspaceId: w.id, domain }))).returning();
  const platId = new Map(plats.map((p) => [p.domain, p.id]));

  const rows = PROGRAMS.map((p) => {
    const v = parseVersion(p.version);
    const mono = p.status === "MONOGRAFIA";
    return {
      workspaceId: w.id, code: p.code, fullName: p.fullName, versionRaw: v.raw, versionNumber: v.number, modality: p.modality,
      currentModule: p.module, currentSession: p.session, totalSessions: p.total, teacherName: p.teacher,
      pendingTeacherUpdate: !!p.pendingTeacher, zoomAccountId: p.zoom ? accId.get(p.zoom) : undefined,
      daysOfWeek: p.days, startTime: p.start, endTime: p.end, status: p.status ?? "ACTIVO",
      priority: p.urgent ? "URGENTE" as const : "NORMAL" as const, isCoordinator: !!p.cor, managedByMe: !mono,
      occupiesZoom: p.occupies ?? !!p.zoom, flagColor: p.flag, starred: !!p.star, contactPhone: p.phone,
      platformServerId: p.plat ? platId.get(p.plat[0]) : undefined, platformPath: p.plat?.[1],
      sharedGroupKey: p.shared, sharedGroupNotes: p.shared ? "Enviar el mismo enlace a DESC CXV A y DESC CXV B" : undefined, generalNotes: p.note,
    };
  });
  const progs = await db.insert(s.programs).values(rows).returning();

  // Sesiones del domingo 20-dic-2026 con la marca "--" (enlace enviado a docente y grupo)
  const toLog = progs.filter((p) => LINK_SENT_20DIC.includes(`${p.code} ${p.versionRaw}`));
  if (toLog.length) await db.insert(s.sessions).values(toLog.map((p) => ({
    workspaceId: w.id, programId: p.id, zoomAccountId: p.zoomAccountId, date: "2026-12-20", startTime: p.startTime, endTime: p.endTime,
    moduleNumber: p.currentModule, sessionNumber: p.currentSession, teacherName: p.teacherName,
    meetingTitle: buildMeetingTitle({ ...p, versionRaw: p.versionRaw }), linkSentTeacher: true, linkSentGroup: true,
  })));

  await db.insert(s.messageTemplates).values(TEMPLATES.map((t, i) => ({ ...t, workspaceId: w.id, sortOrder: i })));
  await db.insert(s.notes).values([
    { workspaceId: w.id, scope: "GLOBAL" as const, title: "Códigos de acceso (PC)", body: process.env.SEED_PC_CODE ?? "Pega aquí tu código (solo admin).", pinned: true, isPrivate: true },
    { workspaceId: w.id, scope: "GLOBAL" as const, title: "Directorio y trámites", isPrivate: true, body:
      "Carpeta → Dani\nNombramiento → Manuel\nLista de matriculados → Manuel o Wil\nActas, empastes y documentos → Abi o Yuli\nActa de notas → Wil\nKárdex, informes, nombramientos y matriculación en el sistema → pedir con autorización" },
  ]);
  console.log(`✔ ${acc.length} cuentas · ${progs.length} programas · ${TEMPLATES.length} plantillas`);
}
main().catch((e) => { console.error(e); process.exit(1); });
