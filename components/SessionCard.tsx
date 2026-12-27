"use client";

import Link from "next/link";
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  Star,
  UserCheck,
  Users,
  Video,
  AlertTriangle,
} from "lucide-react";
import clsx from "clsx";
import { suggestFlag } from "@/lib/progression";
import { laPazNow } from "@/lib/scheduling";
import {
  buildMeetingTitle,
  formatDateEs,
  formatTimeRange,
  googleCalendarUrl,
  shortName,
  whatsappGroupDisplay,
  whatsappUrl,
} from "@/lib/text";
import { CopyButton } from "./CopyButton";
import { FlagDot, type FlagValue } from "./FlagDot";
import type { ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

export function SessionCard({
  program,
  session,
  account,
  date,
  onFlagChange,
  onAdvance,
  onToggleSession,
}: {
  program: ProgramDto;
  session?: SessionDto;
  account?: ZoomAccountDto;
  date: string;
  onFlagChange: (programId: string, flag: FlagValue) => void;
  onAdvance: (programId: string, delta: 1 | -1) => void;
  onToggleSession: (
    program: ProgramDto,
    session: SessionDto | undefined,
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) => void;
}) {
  const isFutureDate = date > laPazNow().date;
  const isMono = program.status === "MONOGRAFIA" && !program.managedByMe;
  const start = (session?.startTime ?? program.startTime)?.slice(0, 5) ?? "";
  const end = (session?.endTime ?? program.endTime)?.slice(0, 5) ?? "";
  const mod = session?.moduleNumber ?? program.currentModule;
  const ses = session?.sessionNumber ?? program.currentSession;
  const teacher = session?.teacherName ?? program.teacherName;
  const zoomLink = session?.zoomLink ?? program.savedZoomLink ?? account?.fixedLink ?? "";

  const meetingTitle =
    buildMeetingTitle({
      ...program,
      currentModule: mod,
      currentSession: ses,
      teacherName: teacher,
    }) ||
    session?.meetingTitle ||
    "";

  const suggested = suggestFlag({
    currentModule: mod ?? null,
    currentSession: ses ?? null,
    totalSessions: program.totalSessions,
  });

  const waMessage = `${shortName(program)} — MOD ${mod ?? "?"} SESIÓN ${ses ?? "?"} (${formatDateEs(date)}, ${formatTimeRange(start, end)})${zoomLink ? `\nEnlace Zoom: ${zoomLink}` : ""}`;
  const gcalUrl = googleCalendarUrl({
    title: meetingTitle || shortName(program),
    date,
    start: start || "19:00",
    end: end || "21:00",
    link: zoomLink || undefined,
    details: teacher ? `Docente: ${teacher}` : undefined,
  });

  return (
    <article
      className={clsx(
        "rounded-2xl border p-4 transition-all",
        isMono
          ? "border-dashed border-slate-300 bg-slate-100/70 opacity-75 dark:border-slate-700 dark:bg-slate-900/50"
          : "border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlagDot
            value={program.flagColor}
            suggested={suggested}
            onChange={(next) => onFlagChange(program.id, next)}
          />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/programas/${program.id}`}
                className="text-base font-bold text-slate-900 hover:underline dark:text-white"
              >
                {whatsappGroupDisplay(program)}
              </Link>
              {whatsappGroupDisplay(program) !== shortName(program) && shortName(program) && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {shortName(program)}
                </span>
              )}
              {program.modality && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {program.modality}
                </span>
              )}
              {program.starred && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
              {program.isCoordinator && (
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  [COR]
                </span>
              )}
              {program.priority === "URGENTE" && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  URGENTE
                </span>
              )}
              {isMono && (
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                  Monografía · lo gestiona otra persona
                </span>
              )}
              {program.sharedGroupKey && (
                <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                  Grupo compartido
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {teacher ? `Docente: ${teacher}` : "Sin docente asignado"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-right">
          <div>
            <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {start && end ? `${start} – ${end}` : "Sin horario"}
            </div>
            <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              {account?.name ?? "Sin cuenta Zoom"}
            </div>
          </div>
        </div>
      </div>

      {/* Alerta cambio de módulo / docente pendiente */}
      {program.pendingTeacherUpdate && !program.isCoordinator && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Módulo por iniciar / actualizar docente
          </span>
          <Link
            href={`/mensajes?programId=${program.id}&category=INICIO_MODULO`}
            className="font-semibold underline hover:no-underline"
          >
            Plantilla inicio
          </Link>
        </div>
      )}

      {/* Progreso +1 / -1 */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold dark:bg-slate-800">
            MOD {mod ?? "—"} · SESIÓN {ses ?? "—"}/{program.totalSessions}
          </span>
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onAdvance(program.id, -1)}
              title="Retroceder sesión (-1)"
              className="px-2 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAdvance(program.id, 1)}
              title="Avanzar sesión (+1)"
              className="border-l border-slate-200 px-2 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-0.5">
                +1 <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Toggles de sesión */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleSession(program, session, "linkSentTeacher")}
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
              session?.linkSentTeacher
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Docente</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSession(program, session, "linkSentGroup")}
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
              session?.linkSentGroup
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Grupo</span>
          </button>

          <button
            type="button"
            disabled={isFutureDate && !session?.sessionDone}
            title={
              isFutureDate && !session?.sessionDone
                ? "No puedes marcar como realizada una clase futura"
                : session?.sessionDone
                  ? "Restablecer (quitar realizada)"
                  : "Marcar como realizada"
            }
            onClick={() => onToggleSession(program, session, "sessionDone")}
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
              session?.sessionDone
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{session?.sessionDone && isFutureDate ? "Restablecer" : "Realizada"}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSession(program, session, "youtubeUploaded")}
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
              session?.youtubeUploaded
                ? "bg-rose-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <Video className="h-3.5 w-3.5" />
            <span>YouTube</span>
          </button>
        </div>
      </div>

      {/* Botones de 1 clic */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <CopyButton text={meetingTitle} label="Copiar título" />
        <CopyButton
          text={zoomLink}
          label={program.sharedGroupKey ? "Copiar para A y B" : "Copiar enlace"}
          disabled={!zoomLink}
        />
        <a
          href={whatsappUrl(program.isCoordinator ? program.contactPhone : null, waMessage)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>WhatsApp</span>
        </a>
        <a
          href={gcalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          <span>Google Calendar</span>
        </a>
        {zoomLink && (
          <a
            href={zoomLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Abrir Zoom</span>
          </a>
        )}
      </div>
    </article>
  );
}
