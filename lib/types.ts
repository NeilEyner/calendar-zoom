export type ZoomAccountStatus = "ACTIVA" | "INACTIVA" | "BLOQUEADA";

export interface ZoomAccountDto {
  id: string;
  name: string;
  email: string | null;
  fixedLink: string | null;
  notes: string | null;
  status?: ZoomAccountStatus;
  sortOrder: number;
}

export interface PlatformServerDto {
  id: string;
  domain: string;
  label: string | null;
  active: boolean;
}

export interface TeacherDto {
  id: string;
  degree: string | null;
  name: string;
  phone: string | null;
  notes: string | null;
}

export interface ModuleTeacherEntry {
  degree?: string | null;
  name?: string | null;
  phone?: string | null;
}

export interface ProgramLifecycle {
  assignedBy?: string | null;
  assignedAt?: string | null;
  nombramientoDone?: boolean;
  moodleListCount?: number | null;
  midwayAdditions?: number | null;
  moodleCreated?: boolean;
  waGroupReady?: boolean;
  accessSent?: boolean;
  filesReceived?: boolean;
  filesReceivedFrom?: string | null;
  filesReceivedAt?: string | null;
  hasIntermediate?: boolean;
  intermediateUntilModule?: number | null;
  closingFolderDone?: boolean;
  closingFolderTo?: string | null;
  closingFolderBy?: string | null;
  closingFolderAt?: string | null;
  filesDelivered?: boolean;
  filesDeliveredTo?: string | null;
  filesDeliveredHow?: string | null;
  filesDeliveredAt?: string | null;
  moduleTeachers?: Record<string, ModuleTeacherEntry> | null;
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
  totalModules?: number | null;
  durationType?: "3S" | "4S" | "8S" | "CUSTOM";
  teacherDegree?: string | null;
  teacherName: string | null;
  teacherPhone?: string | null;
  pendingTeacherUpdate: boolean;
  channelType?: "GRUPO_WA" | "PERSONAL_COR";
  whatsappGroupName?: string | null;
  coordinatorName?: string | null;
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
  lifecycle?: ProgramLifecycle | null;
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
  isCancelled?: boolean;
  cancelReason?: string | null;
  rescheduledFromDate?: string | null;
  rescheduledReason?: string | null;
  youtubeUploaded: boolean;
  youtubeUrl: string | null;
  notes: string | null;
}

export interface ZoomMeetingDto {
  id: string;
  zoomAccountId: string;
  title: string;
  meetingType: "REUNION" | "TRAMITE" | "DEFENSA" | "BLOQUEO";
  date: string;
  startTime: string;
  endTime: string;
  requester: string | null;
  status: "ACTIVA" | "CANCELADA";
  notes: string | null;
}

export interface SessionRescheduleDto {
  id: string;
  programId: string;
  sessionId: string | null;
  originalDate: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  newZoomAccountId: string | null;
  reason: string;
  userName: string;
  status: "ACTIVA" | "ANULADA";
  createdAt: string;
}

export interface FolderMovementDto {
  id: string;
  programId: string;
  milestone: "APERTURA_ACTA" | "RECEPCION_PARTICIPANTES" | "RETIRO_CIERRE";
  responsible: string;
  destinationArea: string | null;
  occurredAt: string;
  notes: string | null;
  recordedBy: string;
}

export interface MonographDto {
  id: string;
  programId: string;
  monoStatus:
    | "SESION_MONOGRAFIA"
    | "PENDIENTE"
    | "EN_CURSO"
    | "POR_TERMINAR"
    | "URGENTE"
    | "EN_ENTREGA"
    | "ENTREGA_REGISTRADA"
    | "REALIZAR_DOCUMENTACION"
    | "CARPETA_CIERRE_LISTA";
  registryNumber?: number | null;
  responsible?: string | null;
  participantCount?: number | null;
  folderColorOrType?: string | null;
  isIntermediate?: boolean;
  intermediateLabel?: string | null;
  dueDate: string | null;
  deliveredAt: string | null;
  notes: string | null;
}

export type AccountAvailabilityStatus =
  | "libre"
  | "ocupada_por_clase"
  | "ocupada_por_reunion_zoom"
  | "reprogramada_entrante"
  | "inactiva_bloqueada";

export interface AccountAvailabilityItem {
  accountId: string;
  name: string;
  accountStatus: ZoomAccountStatus;
  availability: AccountAvailabilityStatus;
  conflicts: {
    date: string;
    start: string;
    end: string;
    label: string;
    kind: AccountAvailabilityStatus;
  }[];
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
