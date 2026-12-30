"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarX,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FolderCheck,
  Link2,
  MessageCircle,
  Minus,
  Pencil,
  Phone,
  Plus,
  Repeat,
  Send,
  Star,
  UserCheck,
  UserX,
  Video,
} from "lucide-react";
import clsx from "clsx";
import { suggestFlag } from "@/lib/progression";
import { buildMeetingTitle, officialName, platformUrl, shortName, whatsappGroupDisplay } from "@/lib/text";
import { projectSessionForDate, shortTimeRange, shortZoomName, vibrateShort } from "@/lib/ui-format";
import { ActionIcons } from "./ActionIcons";
import { RescheduleModal } from "./RescheduleModal";
import { FolderModal } from "./FolderModal";
import {
  AlertBadge,
  IconButton,
  alertSeverity,
  copyToClipboard,
  readFromClipboard,
  type AlertKind,
} from "./IconButton";
import type { Issue } from "@/lib/scheduling";
import type { PlatformServerDto, ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

const FLAG_BAR: Record<string, string> = {
  VERDE: "bg-emerald-500",
  AMARILLO: "bg-amber-400",
  NARANJA: "bg-orange-500",
  ROJO: "bg-rose-500",
};

interface ClassRowProps {
  program: ProgramDto;
  session?: SessionDto;
  account?: ZoomAccountDto;
  platform?: PlatformServerDto;
  date: string;
  today?: string;
  compact?: boolean;
  dayKind?: "past" | "today" | "future";
  isPastTime?: boolean;
  isNextClass?: boolean;
  issueType?: Issue["type"] | null;
  readOnly?: boolean;
  onToggleSession?: (
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) => void;
  onSaveYoutubeUrl?: (url: string) => void;
  onAdvance?: (delta: 1 | -1) => void;
  onEdit?: () => void;
  onSaveLink?: (link: string) => void;
  onSavePhone?: (phone: string) => void;
  onToast?: (msg: string) => void;
  onRefresh?: () => void;
}

export function ClassRow({
  program,
  session,
  account,
  platform,
  date,
  today = date,
  compact = false,
  dayKind = "today",
  isPastTime = false,
  isNextClass = false,
  issueType = null,
  readOnly = false,
  onToggleSession,
  onSaveYoutubeUrl,
  onAdvance,
  onEdit,
  onSaveLink,
  onSavePhone,
  onToast,
  onRefresh,
}: ClassRowProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [ytInputOpen, setYtInputOpen] = useState(false);
  const [ytUrl, setYtUrl] = useState(session?.youtubeUrl ?? "");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reschedOpen, setReschedOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [reschedDate, setReschedDate] = useState(date);
  const [reschedReason, setReschedReason] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  async function handleMarkNotTaught() {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/sessions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          date,
          isCancelled: !session?.isCancelled,
          cancelReason: session?.isCancelled ? null : "Marcado como no dictada desde calendario",
        }),
      });
      if (res.ok) {
        onToast?.(session?.isCancelled ? "Sesión reactivada" : "Marcada como No se dictó");
        onRefresh?.();
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reschedDate || !reschedReason.trim() || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/sessions/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          originalDate: date,
          newDate: reschedDate,
          newStartTime: (start ?? "19:00").slice(0, 5),
          newEndTime: (end ?? "21:00").slice(0, 5),
          newZoomAccountId: session?.zoomAccountId ?? program.zoomAccountId,
          reason: reschedReason,
        }),
      });
      if (res.status === 409) {
        const err = await res.json();
        onToast?.(err.error || "Conflicto Zoom en la fecha destino");
        return;
      }
      if (res.ok) {
        setReschedOpen(false);
        setReschedReason("");
        onToast?.(`Reprogramada a ${reschedDate}`);
        onRefresh?.();
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCopyMissingTeacherAlert() {
    const msg = `ALERTA DOCENTE: ${shortName(program)} (${program.modality ?? "VIRTUAL"}) - MOD ${(mod ?? 0) + 1} requiere asignación de docente (grado, nombre y teléfono).`;
    await copyToClipboard(msg);
    onToast?.("Aviso de falta de docente copiado");
  }

  const start = session?.startTime ?? program.startTime;
  const end = session?.endTime ?? program.endTime;

  const projected = projectSessionForDate(program, today, date);
  const isFuturePending = date > today && !session?.sessionDone;
  const mod = isFuturePending
    ? (projected.moduleNumber ?? session?.moduleNumber)
    : (session?.moduleNumber ?? projected.moduleNumber);
  const ses = isFuturePending
    ? (projected.sessionNumber ?? session?.sessionNumber)
    : (session?.sessionNumber ?? projected.sessionNumber);
  const teacher = session?.teacherName ?? program.teacherName;
  const isLastSession = !program.isCoordinator && ses != null && ses >= program.totalSessions;
  const missingTeacher = !program.isCoordinator && (!teacher?.trim() || projected.waitingTeacher || isLastSession);
  const zoomLink = session?.zoomLink ?? program.savedZoomLink ?? account?.fixedLink ?? "";

  const effectiveFlag =
    program.flagColor ??
    suggestFlag({
      currentModule: mod ?? null,
      currentSession: ses ?? null,
      totalSessions: program.totalSessions,
    });
  const barColor = effectiveFlag ? FLAG_BAR[effectiveFlag] : "bg-slate-300 dark:bg-slate-700";

  // Alertas: solo choques y falta de docente
  const alerts: AlertKind[] = [];
  if (issueType === "OVERLAP") alerts.push("overlap");
  else if (issueType) alerts.push("tight");
  if (missingTeacher) alerts.push("noTeacher");
  const severity = alertSeverity(alerts);

  async function pasteYoutube() {
    const t = await readFromClipboard();
    if (t) setYtUrl(t);
    else onToast?.("Nada para pegar (o falta permiso)");
  }

  /* ------------------------------ COMPACTA ------------------------------ */
  const meetingTitle =
    buildMeetingTitle({ ...program, currentModule: mod, currentSession: ses, teacherName: teacher }) ||
    session?.meetingTitle ||
    "";
  const waText = `${shortName(program)} — M${mod ?? "?"}·S${ses ?? "?"} (${(start ?? "").slice(0, 5)}–${(end ?? "").slice(0, 5)})${zoomLink ? `\n${zoomLink}` : ""}`;

  async function quickCopy(key: string, text: string, msg: string) {
    if (!text) return;
    if (!(await copyToClipboard(text))) {
      onToast?.("No se pudo copiar");
      return;
    }
    vibrateShort();
    setCopiedKey(key);
    onToast?.(msg);
    setTimeout(() => setCopiedKey(null), 1200);
  }

  // Sin enlace: un toque lee el portapapeles y lo guarda (sin abrir editores)
  async function pasteAndSaveLink() {
    const t = await readFromClipboard();
    if (!t) {
      onToast?.("Copia primero el enlace de Zoom");
      return;
    }
    onSaveLink?.(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    onToast?.("Enlace pegado y guardado");
  }

  const sysUrl = platform ? platformUrl(platform.domain, program.platformPath) : "";

  const waGroupLabel = whatsappGroupDisplay(program);
  const shortLabel = shortName(program);

  if (compact) {
    const showStrip = !readOnly && Boolean(onToast);
    return (
      <div
        className={clsx(
          "relative space-y-2.5 rounded-2xl px-3 py-2.5 text-xs transition-colors",
          session?.isCancelled && "opacity-60 ring-1 ring-rose-300 bg-rose-50/40 dark:bg-rose-950/20",
          !session?.isCancelled && isNextClass && "bg-indigo-50 ring-2 ring-indigo-400 dark:bg-indigo-950/60 dark:ring-indigo-600",
          !session?.isCancelled && !isNextClass && severity === "danger" && "bg-rose-50 ring-1 ring-rose-300 dark:bg-rose-950/30 dark:ring-rose-800",
          !session?.isCancelled && !isNextClass && severity === "warn" && "bg-amber-50/70 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:ring-amber-800",
          !session?.isCancelled && !isNextClass && severity === "none" && "bg-slate-50 dark:bg-slate-800/50"
        )}
      >
        {/* Bloque superior muy visual: Hora 12h GRANDE + Cuenta Zoom GRANDE + Programa GRANDE */}
        <div className="flex items-start gap-2.5">
          <span className={clsx("mt-0.5 h-10 w-1.5 shrink-0 rounded-full", barColor)} />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                {shortTimeRange(start, end)}
              </span>

              {!readOnly && (
                <span className="rounded-lg bg-indigo-600 px-2 py-0.5 font-mono text-xs font-extrabold uppercase text-white shadow-xs dark:bg-indigo-500">
                  {account?.name ?? "SIN ZOOM"}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className={clsx("truncate text-[15px] font-extrabold text-slate-900 dark:text-white", session?.isCancelled && "line-through")}>
                {waGroupLabel}
              </span>
              {waGroupLabel !== shortLabel && shortLabel && (
                <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {shortLabel}
                </span>
              )}
              {program.isCoordinator && (
                <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  COR
                </span>
              )}
              {session?.isCancelled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMarkNotTaught();
                  }}
                  className="shrink-0 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  No dictada · Restablecer
                </button>
              )}
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                MOD {mod ?? "—"} · SES {ses ?? "—"}
              </span>
              {isLastSession && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  Última · Conseguir docente
                </span>
              )}
              {missingTeacher ? (
                <UserX className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-label="Falta docente" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Docente asignado" />
              )}
              {alerts.map((k) => (
                <AlertBadge key={k} kind={k} compact />
              ))}
            </div>
          </div>
        </div>

        {/* Solo los botones requeridos: Copiar título, Teléfono, No se dictó, Reprogramar, Sistema, Carpeta */}
        {showStrip && (
          <div
            className="grid grid-cols-6 gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              icon={copiedKey === "title" ? Check : Copy}
              size="sm"
              tone={copiedKey === "title" ? "emerald" : "slate"}
              active={copiedKey === "title"}
              className="w-full"
              label="Copiar título Zoom"
              onClick={() => quickCopy("title", meetingTitle, "Título Zoom copiado")}
            />
            <IconButton
              icon={Phone}
              size="sm"
              tone={program.contactPhone ? "slate" : "amber"}
              attention={!program.contactPhone}
              className="w-full"
              label={program.contactPhone ? `Tel: ${program.contactPhone} (tocar para copiar)` : "Sin teléfono"}
              onClick={() =>
                program.contactPhone
                  ? quickCopy("phone", program.contactPhone, `Tel copiado: ${program.contactPhone}`)
                  : onEdit?.()
              }
            />
            <IconButton
              icon={CalendarX}
              size="sm"
              tone="rose"
              toggle
              active={Boolean(session?.isCancelled)}
              className="w-full"
              label={session?.isCancelled ? "No se dictó (reactivar)" : "No se dictó (no avanza)"}
              onClick={handleMarkNotTaught}
            />
            <IconButton
              icon={Repeat}
              size="sm"
              tone="indigo"
              active={reschedOpen}
              className="w-full"
              label="Reprogramar (fecha, hora y Zoom)"
              onClick={() => setReschedOpen(true)}
            />
            <IconButton
              icon={ExternalLink}
              size="sm"
              tone={sysUrl ? "sky" : "slate"}
              className="w-full"
              label={sysUrl ? `Ir al sistema (${sysUrl})` : "Sin enlace de plataforma"}
              href={sysUrl || undefined}
              external={Boolean(sysUrl)}
              onClick={sysUrl ? undefined : () => onToast?.("Este programa no tiene enlace de plataforma asignado")}
            />
            <IconButton
              icon={FolderCheck}
              size="sm"
              tone="slate"
              active={folderOpen}
              className="w-full"
              label="Carpeta / Acta (entrega, recepción, retiro)"
              onClick={() => setFolderOpen(true)}
            />
          </div>
        )}

        {reschedOpen && (
          <RescheduleModal
            programId={program.id}
            programLabel={shortName(program)}
            originalDate={date}
            defaultStart={(start ?? "19:00").slice(0, 5)}
            defaultEnd={(end ?? "21:00").slice(0, 5)}
            defaultZoomAccountId={session?.zoomAccountId ?? program.zoomAccountId}
            sharedGroupKey={program.sharedGroupKey}
            onClose={() => setReschedOpen(false)}
            onSuccess={(msg) => {
              onToast?.(msg);
              onRefresh?.();
            }}
          />
        )}

        {folderOpen && (
          <FolderModal
            programId={program.id}
            programLabel={shortName(program)}
            onClose={() => setFolderOpen(false)}
            onSaved={(msg) => onToast?.(msg)}
          />
        )}

        {ytInputOpen && (
          <form
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              onSaveYoutubeUrl?.(ytUrl.trim());
              setYtInputOpen(false);
            }}
          >
            <input
              type="text"
              inputMode="url"
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              placeholder="Enlace de YouTube"
              aria-label="Enlace de YouTube"
              autoFocus
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <IconButton icon={ClipboardPaste} size="sm" tone="sky" label="Pegar del portapapeles" onClick={pasteYoutube} />
            <button
              type="submit"
              aria-label="Guardar enlace de YouTube"
              title="Guardar"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Check className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    );
  }

  /* ------------------------------ EXPANDIDA ------------------------------ */
  return (
    <article
      className={clsx(
        "relative flex gap-3 rounded-2xl border p-3.5 transition-all",
        isNextClass
          ? "border-indigo-500 bg-indigo-50/60 shadow-sm dark:bg-indigo-950/30"
          : severity === "danger"
            ? "border-rose-300 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20"
            : severity === "warn"
              ? "border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20"
              : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      <div className={clsx("w-1.5 shrink-0 rounded-full", barColor)} />

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono text-base font-extrabold text-slate-900 dark:text-white">
                {shortTimeRange(start, end)}
              </span>
              {!readOnly && (
                <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 font-mono text-sm font-extrabold uppercase text-white shadow-xs dark:bg-indigo-500">
                  {account?.name ?? "SIN ZOOM"}
                </span>
              )}
              <span className={clsx("text-lg font-extrabold text-slate-900 dark:text-white", session?.isCancelled && "line-through")}>
                {waGroupLabel}
              </span>
              {waGroupLabel !== shortLabel && shortLabel && (
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {shortLabel}
                </span>
              )}
              {program.isCoordinator && (
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  COR
                </span>
              )}
              {isNextClass && (
                <span className="rounded-lg bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Próxima
                </span>
              )}
              {session?.isCancelled && (
                <button
                  type="button"
                  onClick={handleMarkNotTaught}
                  className="rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white hover:bg-rose-700 cursor-pointer"
                >
                  No dictada · Restablecer
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span>
                  MOD {mod ?? "—"} · SES {ses ?? "—"}/{program.totalSessions}
                </span>
                {!readOnly && onAdvance && (
                  <span className="ml-1 inline-flex items-center gap-0.5 border-l border-slate-300 pl-1 dark:border-slate-600">
                    <button
                      type="button"
                      aria-label="Retroceder sesión"
                      title="Retroceder sesión (-1)"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdvance(-1);
                      }}
                      className="flex h-5 w-5 items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Aumentar sesión"
                      title="Aumentar sesión (+1)"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdvance(1);
                      }}
                      className="flex h-5 w-5 items-center justify-center rounded text-indigo-600 hover:bg-indigo-100 dark:text-indigo-400 dark:hover:bg-indigo-950 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 truncate">
                {isLastSession && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  Última · Conseguir docente
                </span>
              )}
              {missingTeacher ? (
                  <UserX className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                )}
                <span>{teacher || "Sin docente"}</span>
              </span>
              {!readOnly && program.contactPhone && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  <Phone className="h-3 w-3" />
                  {program.contactPhone}
                </span>
              )}
            </div>
          </div>

          {!readOnly && (
            <div className="flex shrink-0 items-center gap-1">
              <IconButton
                icon={ChevronDown}
                size="sm"
                label={detailOpen ? "Ocultar detalle" : "Ver detalle"}
                active={detailOpen}
                className={clsx(detailOpen && "[&>svg]:rotate-180")}
                onClick={() => setDetailOpen((v) => !v)}
              />
              {onEdit && (
                <IconButton icon={Pencil} size="sm" tone="indigo" label="Editar programa" onClick={onEdit} />
              )}
            </div>
          )}
        </div>

        {alerts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Alertas">
            {alerts.map((k) => (
              <AlertBadge key={k} kind={k} />
            ))}
          </div>
        )}

        {!readOnly && onToggleSession && onAdvance && onSaveLink && onSavePhone && onToast && (
          <ActionIcons
            program={program}
            session={session}
            account={account}
            platform={platform}
            date={date}
            projectedModule={mod}
            projectedSession={ses}
            onToggleSession={onToggleSession}
            onAdvance={onAdvance}
            onEdit={onEdit}
            onSaveLink={onSaveLink}
            onSavePhone={onSavePhone}
            onToast={onToast}
            onRefresh={onRefresh}
          />
        )}

        {readOnly && (
          <div className="flex items-center gap-2 text-xs">
            <span
              className={clsx(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold",
                session?.sessionDone
                  ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800"
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{session?.sessionDone ? "Realizada" : "Pendiente"}</span>
            </span>
          </div>
        )}

        {detailOpen && !readOnly && (
          <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            {program.fullName && <p className="font-semibold">{officialName(program)}</p>}
            {platform && (
              <p className="break-all">
                <a
                  href={platformUrl(platform.domain, program.platformPath)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 underline dark:text-indigo-400"
                >
                  {platformUrl(platform.domain, program.platformPath)}
                </a>
              </p>
            )}
            {program.sharedGroupNotes && (
              <p className="text-violet-700 dark:text-violet-300">{program.sharedGroupNotes}</p>
            )}
            {program.generalNotes && <p className="whitespace-pre-wrap">{program.generalNotes}</p>}
            {session?.notes && <p className="italic">{session.notes}</p>}
            {!program.fullName && !platform && !program.generalNotes && !session?.notes && (
              <p className="text-slate-400">Sin notas ni detalles.</p>
            )}

            <div className="flex flex-wrap gap-1.5 pt-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={handleMarkNotTaught}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <CalendarX className="h-3.5 w-3.5 text-rose-500" />
                <span>{session?.isCancelled ? "Reactivar sesión" : "No se dictó"}</span>
              </button>
              <button
                type="button"
                onClick={() => setReschedOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Repeat className="h-3.5 w-3.5 text-indigo-500" />
                <span>Reprogramar</span>
              </button>
              {!program.isCoordinator && (
                <button
                  type="button"
                  onClick={handleCopyMissingTeacherAlert}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span>Aviso falta docente</span>
                </button>
              )}
              {platform && (
                <a
                  href={platformUrl(platform.domain, program.platformPath)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-indigo-500" />
                  <span>Plataforma</span>
                </a>
              )}
            </div>

            {reschedOpen && (
              <form onSubmit={handleRescheduleSubmit} className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
                <input
                  type="date"
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  required
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  value={reschedReason}
                  onChange={(e) => setReschedReason(e.target.value)}
                  placeholder="Motivo de reprogramación"
                  required
                  className="flex-1 min-w-[140px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={busyAction}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Mover
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
