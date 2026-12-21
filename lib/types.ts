export interface ZoomAccountDto {
  id: string;
  name: string;
  email: string | null;
  fixedLink: string | null;
  notes: string | null;
  sortOrder: number;
}

export interface PlatformServerDto {
  id: string;
  domain: string;
  label: string | null;
  active: boolean;
}

export interface ProgramDto {
  id: string;
  code: string | null;
  fullName: string | null;
  versionRaw: string | null;
  versionNumber: number | null;
  modality: string | null;
  currentModule: number | null;
  currentSession: number | null;
  totalSessions: number;
  teacherName: string | null;
  pendingTeacherUpdate: boolean;
  zoomAccountId: string | null;
  daysOfWeek: number[];
  startTime: string | null;
  endTime: string | null;
  status: "ACTIVO" | "MONOGRAFIA" | "POR_TERMINAR" | "PAUSADO" | "FINALIZADO";
  priority: "NORMAL" | "URGENTE";
  isCoordinator: boolean;
  managedByMe: boolean;
  occupiesZoom: boolean;
  flagColor: "VERDE" | "AMARILLO" | "NARANJA" | "ROJO" | null;
  flagNote: string | null;
  starred: boolean;
  contactPhone: string | null;
  platformServerId: string | null;
  platformPath: string | null;
  savedZoomLink: string | null;
  sharedGroupKey: string | null;
  sharedGroupNotes: string | null;
  generalNotes: string | null;
  archivedAt: string | null;
}

export interface SessionDto {
  id: string;
  programId: string;
  zoomAccountId: string | null;
  date: string;
  startTime: string | null;
  endTime: string | null;
  moduleNumber: number | null;
  sessionNumber: number | null;
  teacherName: string | null;
  meetingTitle: string | null;
  zoomLink: string | null;
  linkSentTeacher: boolean;
  linkSentGroup: boolean;
  sessionDone: boolean;
  youtubeUploaded: boolean;
  youtubeUrl: string | null;
  notes: string | null;
}

export interface NoteDto {
  id: string;
  scope: "GLOBAL" | "CUENTA" | "PROGRAMA" | "SESION";
  refId: string | null;
  title: string | null;
  body: string;
  pinned: boolean;
  isPrivate: boolean;
  updatedAt: string;
}

export interface TemplateDto {
  id: string;
  category: string;
  name: string;
  audience: "DOCENTE" | "ESTUDIANTES" | "INTERNO";
  variant: "ABREVIADO" | "COMPLETO";
  programId: string | null;
  body: string;
  sortOrder: number;
}

export interface WorkspaceSettingsDto {
  myName?: string;
  reminderMinutes?: number;
  minBufferMin?: number;
  bottomBarOrder?: string[];
}
