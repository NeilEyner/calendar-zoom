// db/schema.ts — Drizzle + Neon PostgreSQL
// Todas las tablas de negocio llevan workspace_id (multi-tenant). Nunca consultes sin filtrarlo.
import {
  pgTable, pgEnum, uuid, text, integer, boolean, time, date, timestamp, jsonb,
  uniqueIndex, index,
} from "drizzle-orm/pg-core";

export const zoomAccountStatus = pgEnum("zoom_account_status", ["ACTIVA", "INACTIVA", "BLOQUEADA"]);
export const durationType = pgEnum("duration_type", ["3S", "4S", "8S", "CUSTOM"]);
export const channelType = pgEnum("channel_type", ["GRUPO_WA", "PERSONAL_COR"]);
export const zoomMeetingType = pgEnum("zoom_meeting_type", ["REUNION", "TRAMITE", "DEFENSA", "BLOQUEO"]);
export const zoomMeetingStatus = pgEnum("zoom_meeting_status", ["ACTIVA", "CANCELADA"]);
export const rescheduleStatus = pgEnum("reschedule_status", ["ACTIVA", "ANULADA"]);
export const folderMilestone = pgEnum("folder_milestone", ["APERTURA_ACTA", "RECEPCION_PARTICIPANTES", "RETIRO_CIERRE"]);
export const monographStatus = pgEnum("monograph_status", [
  "SESION_MONOGRAFIA",
  "PENDIENTE",
  "EN_CURSO",
  "POR_TERMINAR",
  "URGENTE",
  "EN_ENTREGA",
  "ENTREGA_REGISTRADA",
  "REALIZAR_DOCUMENTACION",
  "CARPETA_CIERRE_LISTA",
]);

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
  status: zoomAccountStatus("status").notNull().default("ACTIVA"),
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

// ───────── Directorio de docentes ─────────
export const teachers = pgTable("teachers", {
  id: id(),
  workspaceId: ws(),
  degree: text("degree"),                        // M.Sc., Dr., Ing., Lic.
  name: text("name").notNull(),
  phone: text("phone"),
  notes: text("notes"),
  ...stamps,
}, (t) => [uniqueIndex("teach_ws_name").on(t.workspaceId, t.name)]);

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
  totalModules: integer("total_modules"),
  durationType: durationType("duration_type").notNull().default("4S"),
  teacherDegree: text("teacher_degree"),
  teacherName: text("teacher_name"),
  teacherPhone: text("teacher_phone"),
  pendingTeacherUpdate: boolean("pending_teacher_update").notNull().default(false),
  channelType: channelType("channel_type").notNull().default("GRUPO_WA"),
  whatsappGroupName: text("whatsapp_group_name"), // en [COR] sin grupo usar "SIN_GRUPO_WA"
  coordinatorName: text("coordinator_name"),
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
  lifecycle: jsonb("lifecycle").$type<Record<string, unknown>>().default({}),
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
  isCancelled: boolean("is_cancelled").notNull().default(false),
  cancelReason: text("cancel_reason"),
  rescheduledFromDate: date("rescheduled_from_date", { mode: "string" }),
  rescheduledReason: text("rescheduled_reason"),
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

// ───────── Reuniones y trámites Zoom (bloquean disponibilidad) ─────────
export const zoomMeetings = pgTable("zoom_meetings", {
  id: id(),
  workspaceId: ws(),
  zoomAccountId: uuid("zoom_account_id").notNull().references(() => zoomAccounts.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  meetingType: zoomMeetingType("meeting_type").notNull().default("REUNION"),
  date: date("date", { mode: "string" }).notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  requester: text("requester"),
  status: zoomMeetingStatus("status").notNull().default("ACTIVA"),
  notes: text("notes"),
  ...stamps,
}, (t) => [index("zm_ws_date_acc").on(t.workspaceId, t.zoomAccountId, t.date)]);

// ───────── Reprogramaciones aisladas de sesión (con historial) ─────────
export const sessionReschedules = pgTable("session_reschedules", {
  id: id(),
  workspaceId: ws(),
  programId: uuid("program_id").notNull().references(() => programs.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "set null" }),
  originalDate: date("original_date", { mode: "string" }).notNull(),
  newDate: date("new_date", { mode: "string" }).notNull(),
  newStartTime: time("new_start_time").notNull(),
  newEndTime: time("new_end_time").notNull(),
  newZoomAccountId: uuid("new_zoom_account_id").references(() => zoomAccounts.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
  userName: text("user_name").notNull(),
  status: rescheduleStatus("status").notNull().default("ACTIVA"),
  createdAt: stamps.createdAt,
}, (t) => [
  index("resched_ws_orig").on(t.workspaceId, t.programId, t.originalDate),
  index("resched_ws_new").on(t.workspaceId, t.newZoomAccountId, t.newDate),
]);

// ───────── Trazabilidad física de carpetas y actas (3 hitos) ─────────
export const folderMovements = pgTable("folder_movements", {
  id: id(),
  workspaceId: ws(),
  programId: uuid("program_id").notNull().references(() => programs.id, { onDelete: "cascade" }),
  milestone: folderMilestone("milestone").notNull(),
  responsible: text("responsible").notNull(),
  destinationArea: text("destination_area"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  notes: text("notes"),
  recordedBy: text("recorded_by").notNull(),
  createdAt: stamps.createdAt,
}, (t) => [index("fold_ws_prog").on(t.workspaceId, t.programId, t.milestone)]);

// ───────── Control de monografías y cierre ─────────
export const monographs = pgTable("monographs", {
  id: id(),
  workspaceId: ws(),
  programId: uuid("program_id").notNull().references(() => programs.id, { onDelete: "cascade" }),
  monoStatus: monographStatus("mono_status").notNull().default("EN_CURSO"),
  registryNumber: integer("registry_number"),
  responsible: text("responsible"),
  participantCount: integer("participant_count"),
  folderColorOrType: text("folder_color_or_type"),
  isIntermediate: boolean("is_intermediate").notNull().default(false),
  intermediateLabel: text("intermediate_label"),
  dueDate: date("due_date", { mode: "string" }),
  deliveredAt: date("delivered_at", { mode: "string" }),
  notes: text("notes"),
  ...stamps,
}, (t) => [uniqueIndex("mono_prog_uniq").on(t.programId), index("mono_ws_status").on(t.workspaceId, t.monoStatus)]);

// ───────── Auditoría de cambios ─────────
export const auditLogs = pgTable("audit_logs", {
  id: id(),
  workspaceId: ws(),
  tableName: text("table_name").notNull(),
  recordId: uuid("record_id").notNull(),
  action: text("action").notNull(),
  beforeData: jsonb("before_data"),
  afterData: jsonb("after_data"),
  userName: text("user_name"),
  createdAt: stamps.createdAt,
}, (t) => [index("audit_ws_table").on(t.workspaceId, t.tableName, t.createdAt)]);
