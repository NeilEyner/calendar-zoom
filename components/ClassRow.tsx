"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Link2,
  Pencil,
  Phone,
  Send,
  Star,
  UserX,
  Users,
  Video,
} from "lucide-react";
import clsx from "clsx";
import { suggestFlag } from "@/lib/progression";
import { officialName, platformUrl, shortName } from "@/lib/text";
import { projectSessionForDate, shortTimeRange, shortZoomName } from "@/lib/ui-format";
import { ActionIcons } from "./ActionIcons";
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
}: ClassRowProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [ytInputOpen, setYtInputOpen] = useState(false);
  const [ytUrl, setYtUrl] = useState(session?.youtubeUrl ?? "");

  const start = session?.startTime ?? program.startTime;
  const end = session?.endTime ?? program.endTime;

  const projected = projectSessionForDate(program, today, date);
  const mod = session?.moduleNumber ?? projected.moduleNumber;
  const ses = session?.sessionNumber ?? projected.sessionNumber;
  const teacher = session?.teacherName ?? program.teacherName;
  const missingTeacher = (!teacher?.trim() && !program.isCoordinator) || projected.waitingTeacher;
  const zoomLink = session?.zoomLink ?? program.savedZoomLink ?? account?.fixedLink ?? "";

  const effectiveFlag =
    program.flagColor ??
    suggestFlag({
      currentModule: mod ?? null,
      currentSession: ses ?? null,
      totalSessions: program.totalSessions,
    });
  const barColor = effectiveFlag ? FLAG_BAR[effectiveFlag] : "bg-slate-300 dark:bg-slate-700";

  const needsAttention =
    (dayKind === "future" && (!zoomLink || !session?.linkSentTeacher)) || missingTeacher;

  if (compact) {
    return (
      <div
        className={clsx(
          "relative flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-colors",
          isPastTime && "opacity-45",
          isNextClass && "bg-indigo-50 ring-1 ring-indigo-400 dark:bg-indigo-950/60 dark:ring-indigo-600",
          !isNextClass &&
            needsAttention &&
            "bg-amber-50/70 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:ring-amber-800",
          !isNextClass && !needsAttention && "bg-slate-50/80 dark:bg-slate-800/50"
        )}
      >
        <span className={clsx("h-6 w-1 shrink-0 rounded-full", barColor)} />

        <span className="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          {shortTimeRange(start, end)}
        </span>

        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate font-bold text-slate-900 dark:text-white">
            {shortName(program)}
          </span>
          {program.starred && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
          {program.isCoordinator && (
            <span className="shrink-0 rounded bg-indigo-100 px-1 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              COR
            </span>
          )}
          {missingTeacher && (
            <span title="Sin docente — esperar envío / confirmar">
              <UserX className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            </span>
          )}
          {issueType && (
            <span title={issueType === "OVERLAP" ? "Choque de horario" : "Colchón < 15 min"}>
              <AlertTriangle
                className={clsx(
                  "h-3.5 w-3.5 shrink-0",
                  issueType === "OVERLAP" ? "text-rose-600" : "text-orange-500"
                )}
              />
            </span>
          )}
        </div>

        <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
          M{mod ?? "?"}·S{ses ?? "?"}
        </span>

        {!readOnly && (
          <span className="w-8 shrink-0 truncate text-right font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
            {shortZoomName(account?.name)}
          </span>
        )}

        {/* Estados compactos */}
        {dayKind === "past" && !readOnly ? (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Marcar video subido"
              title="Marcar video subido"
              onClick={() => onToggleSession?.("youtubeUploaded")}
              className={clsx(
                "flex h-9 w-11 items-center justify-center rounded-xl transition-colors cursor-pointer",
                session?.youtubeUploaded
                  ? "bg-rose-600 text-white"
                  : "bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300"
              )}
            >
              <Video className="h-4 w-4" />
            </button>
            {onSaveYoutubeUrl && (
              <button
                type="button"
                aria-label="Pegar enlace YouTube"
                title="Pegar enlace YouTube"
                onClick={() => setYtInputOpen((v) => !v)}
                className={clsx(
                  "flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer",
                  session?.youtubeUrl
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                )}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-0.5">
            {!readOnly && (
              <>
                <Link2
                  className={clsx(
                    "hidden xs:block sm:block h-3 w-3",
                    zoomLink ? "text-emerald-600" : "text-slate-300 dark:text-slate-600"
                  )}
                  aria-label={zoomLink ? "Con enlace" : "Sin enlace"}
                />
                <Send
                  className={clsx(
                    "hidden sm:block h-3 w-3",
                    session?.linkSentTeacher
                      ? "text-emerald-600"
                      : "text-slate-300 dark:text-slate-600"
                  )}
                  aria-label={session?.linkSentTeacher ? "Enviado a docente" : "Pendiente docente"}
                />
              </>
            )}
            <CheckCircle2
              className={clsx(
                "h-3.5 w-3.5",
                session?.sessionDone ? "text-indigo-600" : "text-slate-300 dark:text-slate-600"
              )}
              aria-label={session?.sessionDone ? "Realizada" : "Pendiente"}
            />
            <Video
              className={clsx(
                "h-3.5 w-3.5",
                session?.youtubeUploaded ? "text-rose-600" : "text-slate-300 dark:text-slate-600"
              )}
              aria-label={session?.youtubeUploaded ? "Video subido" : "Sin video"}
            />
          </div>
        )}

        {ytInputOpen && (
          <div
            className="absolute right-0 top-11 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="url"
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              placeholder="URL YouTube"
              className="w-44 rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              aria-label="Guardar URL YouTube"
              onClick={() => {
                onSaveYoutubeUrl?.(ytUrl.trim());
                setYtInputOpen(false);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Vista expandida
  return (
    <article
      onClick={() => setDetailOpen((v) => !v)}
      className={clsx(
        "relative flex gap-3 rounded-2xl border p-3.5 transition-all cursor-pointer",
        isPastTime && "opacity-60",
        isNextClass
          ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
          : needsAttention
            ? "border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20"
            : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      <div className={clsx("w-1.5 shrink-0 rounded-full", barColor)} />

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-sm font-bold text-slate-600 dark:text-slate-300">
                {shortTimeRange(start, end)}
              </span>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {shortName(program)}
              </span>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold dark:bg-slate-800">
                M{mod ?? "?"}·S{ses ?? "?"}/{program.totalSessions}
              </span>
              {!readOnly && (
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  {shortZoomName(account?.name)}
                </span>
              )}
              {program.starred && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
              {program.isCoordinator && (
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  COR
                </span>
              )}
              {missingTeacher && (
                <span
                  title="Sin docente — esperar confirmación"
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                >
                  <UserX className="h-3 w-3" />
                  <span>Esperar</span>
                </span>
              )}
              {issueType && (
                <AlertTriangle
                  className={clsx(
                    "h-4 w-4",
                    issueType === "OVERLAP" ? "text-rose-600" : "text-orange-500"
                  )}
                />
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{teacher || "Sin docente"}</span>
              {!readOnly && program.contactPhone && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  <Phone className="h-3 w-3" />
                  {program.contactPhone}
                </span>
              )}
            </div>
          </div>

          {!readOnly && onEdit && (
            <button
              type="button"
              aria-label="Editar"
              title="Editar"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {!readOnly && onToggleSession && onAdvance && onEdit && onSaveLink && onSavePhone && onToast && (
          <ActionIcons
            program={program}
            session={session}
            account={account}
            date={date}
            projectedModule={mod}
            projectedSession={ses}
            onToggleSession={onToggleSession}
            onAdvance={onAdvance}
            onEdit={onEdit}
            onSaveLink={onSaveLink}
            onSavePhone={onSavePhone}
            onToast={onToast}
          />
        )}

        {readOnly && (
          <div className="flex items-center gap-3 text-xs">
            <span
              className={clsx(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
                session?.sessionDone
                  ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800"
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{session?.sessionDone ? "Realizada" : "Pendiente"}</span>
            </span>
            <span
              className={clsx(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
                session?.youtubeUploaded
                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800"
              )}
            >
              <Video className="h-3.5 w-3.5" />
              <span>{session?.youtubeUploaded ? "YouTube" : "Sin video"}</span>
            </span>
          </div>
        )}

        {detailOpen && !readOnly && (
          <div
            className="space-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300"
            onClick={(e) => e.stopPropagation()}
          >
            {program.fullName && <p className="font-medium">{officialName(program)}</p>}
            {platform && (
              <p>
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
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onToggleSession?.("linkSentTeacher")}
                className={clsx(
                  "inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                  session?.linkSentTeacher
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800"
                )}
              >
                <Send className="h-3.5 w-3.5" />
                <span>Docente</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleSession?.("linkSentGroup")}
                className={clsx(
                  "inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                  session?.linkSentGroup
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800"
                )}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Grupo</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
