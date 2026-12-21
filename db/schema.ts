// db/schema.ts — Drizzle + Neon PostgreSQL
// Todas las tablas de negocio llevan workspace_id (multi-tenant). Nunca consultes sin filtrarlo.
import {
  pgTable, pgEnum, uuid, text, integer, boolean, time, date, timestamp, jsonb,
  uniqueIndex, index,
} from "drizzle-orm/pg-core";

export const programStatus = pgEnum("program_status", ["ACTIVO", "MONOGRAFIA", "POR_TERMINAR", "PAUSADO", "FINALIZADO"]);
export const flagColor = pgEnum("flag_color", ["VERDE", "AMARILLO", "NARANJA", "ROJO"]);
export const priority = pgEnum("priority", ["NORMAL", "URGENTE"]);
export const userRole = pgEnum("user_role", ["ADMIN", "COORDINADOR"]);
export const noteScope = pgEnum("note_scope", ["GLOBAL", "CUENTA", "PROGRAMA", "SESION"]);
export const audience = pgEnum("audience", ["DOCENTE", "ESTUDIANTES", "INTERNO"]);
export const variant = pgEnum("variant", ["ABREVIADO", "COMPLETO"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const ws = () => uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" });
const stamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

// ───────── Workspaces y usuarios ─────────
export const workspaces = pgTable("workspaces", {
  id: id(),
  name: text("name").notNull(),
  guestPinHash: text("guest_pin_hash"),          // PIN del ayudante (bcrypt)
  guestEnabled: boolean("guest_enabled").notNull().default(true),
  settings: jsonb("settings").$type<{ myName?: string; reminderMinutes?: number; minBufferMin?: number }>().default({}),
  createdAt: stamps.createdAt,
});

export const users = pgTable("users", {
  id: id(),
  workspaceId: ws(),
  email: text("email").notNull().unique(),
  name: text("name"),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("ADMIN"),
  createdAt: stamps.createdAt,
});

// ───────── Cuentas Zoom ─────────
export const zoomAccounts = pgTable("zoom_accounts", {
  id: id(),
  workspaceId: ws(),
  name: text("name").notNull(),                  // zoom13, zoom.a10 ...
  email: text("email"),
  fixedLink: text("fixed_link"),                 // enlace fijo/recurrente (opcional)
  notes: text("notes"),                          // claves/PIN van AQUÍ o en notes (solo admin, nunca en vista pública)
  sortOrder: integer("sort_order").notNull().default(0),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...stamps,
}, (t) => [uniqueIndex("zoom_ws_name").on(t.workspaceId, t.name)]);

// ───────── Catálogo de servidores de plataforma (Moodle) ─────────
export const platformServers = pgTable("platform_servers", {
  id: id(),
  workspaceId: ws(),
  domain: text("domain").notNull(),              // upeaposgrado.org
  label: text("label"),
  active: boolean("active").notNull().default(true),
}, (t) => [uniqueIndex("plat_ws_domain").on(t.workspaceId, t.domain)]);

// ───────── Programas ─────────
export const programs = pgTable("programs", {
  id: id(),
  workspaceId: ws(),
  code: text("code"),                            // DEDEM, MIC, DDAGPL1178
  fullName: text("full_name"),                   // sin "VERSIÓN" ni modalidad; se arma al renderizar
  versionRaw: text("version_raw"),               // tal como se escribió: XI / 11 / CXLIX
  versionNumber: integer("version_number"),      // normalizado para búsquedas (11, 149)
  modality: text("modality"),                    // VIRTUAL | ESCOLARIZADO
  currentModule: integer("current_module"),
  currentSession: integer("current_session"),
  totalSessions: integer("total_sessions").notNull().default(4),
  teacherName: text("teacher_name"),
  pendingTeacherUpdate: boolean("pending_teacher_update").notNull().default(false),
  zoomAccountId: uuid("zoom_account_id").references(() => zoomAccounts.id, { onDelete: "set null" }),
  daysOfWeek: integer("days_of_week").array().notNull().default([]), // ISO: 1=Lun … 7=Dom
  startTime: time("start_time"),                 // "HH:MM:SS" → usar slice(0,5)
  endTime: time("end_time"),
  status: programStatus("status").notNull().default("ACTIVO"),
  priority: priority("priority").notNull().default("NORMAL"),   // "REALIZAR URGENTE"
  isCoordinator: boolean("is_coordinator").notNull().default(false), // [COR]
  managedByMe: boolean("managed_by_me").notNull().default(true),     // false = lo gestiona otra persona (monografías)
  occupiesZoom: boolean("occupies_zoom").notNull().default(true),    // cuenta para choques / "libres ahora"
  flagColor: flagColor("flag_color"),            // 🟢🟡🟠🔴 (marca manual)
  flagNote: text("flag_note"),
  starred: boolean("starred").notNull().default(false),              // el "*"
  contactPhone: text("contact_phone"),
  platformServerId: uuid("platform_server_id").references(() => platformServers.id, { onDelete: "set null" }),
  platformPath: text("platform_path"),           // programa5
  savedZoomLink: text("saved_zoom_link"),
  sharedGroupKey: text("shared_group_key"),      // A y B comparten la MISMA reunión → no es choque
  sharedGroupNotes: text("shared_group_notes"),
  generalNotes: text("general_notes"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...stamps,
}, (t) => [index("prog_ws_status").on(t.workspaceId, t.status), index("prog_ws_zoom").on(t.workspaceId, t.zoomAccountId)]);

// ───────── Sesiones (historial / instancias por fecha) ─────────
export const sessions = pgTable("sessions", {
  id: id(),
  workspaceId: ws(),
  programId: uuid("program_id").notNull().references(() => programs.id, { onDelete: "cascade" }),
  zoomAccountId: uuid("zoom_account_id").references(() => zoomAccounts.id, { onDelete: "set null" }),
  date: date("date", { mode: "string" }).notNull(),
  startTime: time("start_time"),
  endTime: time("end_time"),
  moduleNumber: integer("module_number"),
  sessionNumber: integer("session_number"),
  teacherName: text("teacher_name"),
  meetingTitle: text("meeting_title"),
  zoomLink: text("zoom_link"),
  linkSentTeacher: boolean("link_sent_teacher").notNull().default(false), // "--" parte 1
  linkSentGroup: boolean("link_sent_group").notNull().default(false),     // "--" parte 2
  sessionDone: boolean("session_done").notNull().default(false),
  youtubeUploaded: boolean("youtube_uploaded").notNull().default(false),
  youtubeUrl: text("youtube_url"),
  notes: text("notes"),
  ...stamps,
}, (t) => [uniqueIndex("sess_prog_date").on(t.programId, t.date), index("sess_ws_date").on(t.workspaceId, t.date)]);

// ───────── Notas ─────────
export const notes = pgTable("notes", {
  id: id(),
  workspaceId: ws(),
  scope: noteScope("scope").notNull().default("GLOBAL"),
  refId: uuid("ref_id"),                         // id de cuenta/programa/sesión según scope
  title: text("title"),
  body: text("body").notNull(),
  pinned: boolean("pinned").notNull().default(false),
  isPrivate: boolean("is_private").notNull().default(true), // true = jamás sale en vista pública
  ...stamps,
}, (t) => [index("notes_ws_scope").on(t.workspaceId, t.scope, t.refId)]);

// ───────── Plantillas de mensajes ─────────
export const messageTemplates = pgTable("message_templates", {
  id: id(),
  workspaceId: ws(),
  category: text("category").notNull(),          // INICIO_MODULO, CLASE_NO_INICIA, GRABACION, ACCESO_PLATAFORMA, ...
  name: text("name").notNull(),
  audience: audience("audience").notNull().default("ESTUDIANTES"),
  variant: variant("variant").notNull().default("COMPLETO"),
  programId: uuid("program_id").references(() => programs.id, { onDelete: "cascade" }), // null = para todos
  body: text("body").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  ...stamps,
});
