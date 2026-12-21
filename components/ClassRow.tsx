"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Link2,
  Pencil,
  Phone,
  Send,
  Star,
  Video,
} from "lucide-react";
import clsx from "clsx";
import { suggestFlag } from "@/lib/progression";
import { officialName, platformUrl, shortName } from "@/lib/text";
import { projectSessionForDate, shortTimeRange, shortZoomName } from "@/lib/ui-format";
import { ActionIcons } from "./ActionIcons";
import { AlertBadge, IconButton, alertSeverity, readFromClipboard, type AlertKind } from "./IconButton";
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

  // Alertas: una sola lista, mismos colores e íconos en toda la app
  const alerts: AlertKind[] = [];
  if (issueType === "OVERLAP") alerts.push("overlap");
  else if (issueType) alerts.push("tight");
  if (missingTeacher) alerts.push("noTeacher");
  if (!readOnly && dayKind !== "past") {
    if (!zoomLink) alerts.push("noLink");
    else if (dayKind === "future" && !session?.linkSentTeacher) alerts.push("notSent");
  }
  const severity = alertSeverity(alerts);

  async function pasteYoutube() {
    const t = await readFromClipboard();
    if (t) setYtUrl(t);
    else onToast?.("Nada para pegar (o falta permiso)");
  }

  /* ------------------------------ COMPACTA ------------------------------ */
  if (compact) {
    return (
      <div
        className={clsx(
          "relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors",
          isPastTime && "opacity-50",
          isNextClass && "bg-indigo-50 ring-2 ring-indigo-400 dark:bg-indigo-950/60 dark:ring-indigo-600",
          !isNextClass && severity === "danger" && "bg-rose-50 ring-1 ring-rose-300 dark:bg-rose-950/30 dark:ring-rose-800",
          !isNextClass && severity === "warn" && "bg-amber-50/70 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:ring-amber-800",
          !isNextClass && severity === "none" && "bg-slate-50 dark:bg-slate-800/50"
        )}
      >
        <span className={clsx("h-7 w-1.5 shrink-0 rounded-full", barColor)} />

        <span className="w-11 shrink-0 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
          {shortTimeRange(start, end)}
        </span>

        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate font-bold text-slate-900 dark:text-white">{shortName(program)}</span>
          {program.starred && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
          {program.isCoordinator && (
            <span className="shrink-0 rounded bg-indigo-100 px-1 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              COR
            </span>
          )}
          {alerts.map((k) => (
            <AlertBadge key={k} kind={k} compact />
          ))}
        </div>

        <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          M{mod ?? "?"}·S{ses ?? "?"}
        </span>

        {!readOnly && (
          <span className="w-9 shrink-0 truncate text-right font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
            {shortZoomName(account?.name)}
          </span>
        )}

        {dayKind === "past" && !readOnly ? (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <IconButton
              icon={Video}
              size="sm"
              tone="rose"
              toggle
              active={Boolean(session?.youtubeUploaded)}
              label={session?.youtubeUploaded ? "Video subido (desmarcar)" : "Marcar video subido"}
              onClick={() => onToggleSession?.("youtubeUploaded")}
            />
            {onSaveYoutubeUrl && (
              <IconButton
                icon={Link2}
                size="sm"
                tone="emerald"
                toggle
                active={Boolean(session?.youtubeUrl)}
                label={session?.youtubeUrl ? "Editar enlace de YouTube" : "Pegar enlace de YouTube"}
                onClick={() => setYtInputOpen((v) => !v)}
              />
            )}
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-1" aria-label="Estado">
            {!readOnly && (
              <>
                <Link2
                  className={clsx("hidden h-3.5 w-3.5 sm:block", zoomLink ? "text-sky-600" : "text-amber-500")}
                  aria-label={zoomLink ? "Con enlace" : "Sin enlace"}
                />
                <Send
                  className={clsx(
                    "hidden h-3.5 w-3.5 sm:block",
                    session?.linkSentTeacher ? "text-emerald-600" : "text-slate-300 dark:text-slate-600"
                  )}
                  aria-label={session?.linkSentTeacher ? "Enviado a docente" : "Pendiente docente"}
                />
              </>
            )}
            <CheckCircle2
              className={clsx(
                "h-4 w-4",
                session?.sessionDone ? "text-indigo-600" : "text-slate-300 dark:text-slate-600"
              )}
              aria-label={session?.sessionDone ? "Realizada" : "Pendiente"}
            />
            <Video
              className={clsx(
                "h-4 w-4",
                session?.youtubeUploaded ? "text-rose-600" : "text-slate-300 dark:text-slate-600"
              )}
              aria-label={session?.youtubeUploaded ? "Video subido" : "Sin video"}
            />
          </div>
        )}

        {ytInputOpen && (
          <form
            className="absolute right-0 top-full z-20 mt-1 flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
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
              className="h-10 w-44 rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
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
        isPastTime && "opacity-60",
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
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-sm font-bold text-slate-600 dark:text-slate-300">
                {shortTimeRange(start, end)}
              </span>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {shortName(program)}
              </span>
              {program.starred && <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-label="Destacado" />}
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
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                M{mod ?? "?"}·S{ses ?? "?"}/{program.totalSessions}
              </span>
              {!readOnly && (
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {shortZoomName(account?.name)}
                </span>
              )}
              <span className="truncate">{teacher || "Sin docente"}</span>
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
            <span
              className={clsx(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold",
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
          </div>
        )}
      </div>
    </article>
  );
}
