"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Link2, Radio, Video } from "lucide-react";
import clsx from "clsx";
import { freeNow, toMin, type Issue, type Slot } from "@/lib/scheduling";
import { shortDayHeader, shortZoomName } from "@/lib/ui-format";
import { shortName } from "@/lib/text";
import { ClassRow } from "./ClassRow";
import type { PlatformServerDto, ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

interface DayItem {
  program: ProgramDto;
  session?: SessionDto;
  slot: Slot;
  issueType: Issue["type"] | null;
}

interface DayCardProps {
  date: string;
  today: string;
  nowMinutes: number;
  items: DayItem[];
  accounts: ZoomAccountDto[];
  platforms: PlatformServerDto[];
  previousPendingVideos?: SessionDto[];
  programsMap: Map<string, ProgramDto>;
  freeCount?: number;
  expanded: boolean;
  readOnly?: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onEnsureDate?: (date: string) => void;
  onToggleSession?: (
    program: ProgramDto,
    session: SessionDto | undefined,
    date: string,
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) => void;
  onSaveYoutubeUrl?: (program: ProgramDto, session: SessionDto | undefined, date: string, url: string) => void;
  onAdvance?: (programId: string, delta: 1 | -1) => void;
  onEditProgram?: (program: ProgramDto) => void;
  onSaveLink?: (program: ProgramDto, session: SessionDto | undefined, date: string, link: string) => void;
  onSavePhone?: (program: ProgramDto, phone: string) => void;
  onToast?: (msg: string) => void;
}


type StatTone = "neutral" | "ok" | "rose" | "amber";
const STAT_TONE: Record<StatTone, string> = {
  neutral: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  ok: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
};

function Stat({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: typeof Calendar;
  value: number;
  label: string;
  tone: StatTone;
}) {
  return (
    <span
      title={label}
      aria-label={`${label}: ${value}`}
      className={clsx(
        "inline-flex items-center gap-1 rounded-lg px-1.5 py-1 font-mono text-[11px] font-bold",
        STAT_TONE[tone]
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {value}
    </span>
  );
}

export function DayCard({
  date,
  today,
  nowMinutes,
  items,
  accounts,
  platforms,
  previousPendingVideos = [],
  programsMap,
  freeCount,
  expanded,
  readOnly = false,
  onExpand,
  onCollapse,
  onEnsureDate,
  onToggleSession,
  onSaveYoutubeUrl,
  onAdvance,
  onEditProgram,
  onSaveLink,
  onSavePhone,
  onToast,
}: DayCardProps) {
  const [gapsOpen, setGapsOpen] = useState(false);
  const [prevModalOpen, setPrevModalOpen] = useState(false);
  const nextRowRef = useRef<HTMLDivElement | null>(null);
  const touchStartY = useRef<number | null>(null);

  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const platMap = useMemo(() => new Map(platforms.map((p) => [p.id, p])), [platforms]);

  const dayKind: "past" | "today" | "future" =
    date < today ? "past" : date > today ? "future" : "today";

  const { label, dayNum } = shortDayHeader(date, today);

  const pendingVideosCount = items.filter((x) => !x.session?.youtubeUploaded).length;
  const missingLinksCount = items.filter((x) => {
    const acc = x.slot.accountId ? accMap.get(x.slot.accountId) : undefined;
    const link = x.session?.zoomLink ?? x.program.savedZoomLink ?? acc?.fixedLink;
    return !link || !x.session?.linkSentTeacher;
  }).length;

  // Videos: solo urgen en días pasados/hoy. Enlaces: urgen hoy y a futuro.
  const videoTone: StatTone =
    pendingVideosCount === 0 ? "ok" : dayKind === "future" ? "neutral" : "rose";
  const linkTone: StatTone =
    missingLinksCount === 0 ? "ok" : dayKind === "past" ? "neutral" : "amber";

  const nextIdx = useMemo(() => {
    if (dayKind !== "today") return -1;
    return items.findIndex((it) => toMin(it.slot.end) > nowMinutes);
  }, [dayKind, items, nowMinutes]);

  useEffect(() => {
    if (dayKind === "today" && nextRowRef.current) {
      nextRowRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [dayKind, expanded, nextIdx]);

  useEffect(() => {
    if (expanded && !readOnly && onEnsureDate) {
      onEnsureDate(date);
    }
  }, [expanded, date, readOnly, onEnsureDate]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCollapse();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, onCollapse]);

  const dayFree = useMemo(() => {
    if (!expanded || readOnly) return [];
    const refMin = dayKind === "today" ? nowMinutes : 7 * 60;
    return freeNow(
      accounts.map((a) => ({ id: a.id, name: a.name })),
      items.map((i) => i.slot),
      { date, minutes: refMin }
    ).free;
  }, [expanded, readOnly, dayKind, nowMinutes, accounts, items, date]);

  const MAX_PREVIEW = 7;
  const visibleCompact = items.slice(0, MAX_PREVIEW);
  const hiddenCount = Math.max(0, items.length - MAX_PREVIEW);

  if (expanded) {
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col bg-slate-50 dark:bg-slate-950"
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          if (touchStartY.current !== null) {
            const dy = e.changedTouches[0].clientY - touchStartY.current;
            if (dy > 90 && window.scrollY === 0) onCollapse();
          }
          touchStartY.current = null;
        }}
      >
        <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Volver a 3 días"
                title="Volver (Esc)"
                onClick={onCollapse}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <span className="text-lg font-extrabold tracking-tight">
                {label} · {dayNum}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Stat icon={Calendar} value={items.length} label="Clases" tone="neutral" />
              {!readOnly && (
                <>
                  <Stat icon={Video} value={pendingVideosCount} label="Videos pendientes" tone={videoTone} />
                  <Stat icon={Link2} value={missingLinksCount} label="Sin enlace o sin enviar" tone={linkTone} />
                </>
              )}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-3 pb-24 space-y-3">
            {!readOnly && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <button
                  type="button"
                  onClick={() => setGapsOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{dayFree.length} libres</span>
                  </span>
                  {gapsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {gapsOpen && (
                  <div className="flex flex-wrap gap-1.5 border-t border-emerald-200/70 px-3.5 py-2.5 text-xs dark:border-emerald-900/50">
                    {dayFree.map((f) => (
                      <span
                        key={f.accountId}
                        className="rounded-lg bg-white px-2 py-1 font-mono text-[11px] font-semibold text-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                      >
                        {shortZoomName(f.name)} {f.freeUntil ? `→ ${f.freeUntil}` : "todo"}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 p-10 text-slate-400 dark:border-slate-700">
                <Calendar className="h-8 w-8" aria-hidden />
                <span className="text-sm font-medium">Sin clases</span>
              </div>
            ) : (
              items.map((it, idx) => {
                const isPast = dayKind === "today" && toMin(it.slot.end) <= nowMinutes;
                const isNext = dayKind === "today" && idx === nextIdx;
                const showNowLine = dayKind === "today" && idx === nextIdx && idx > 0;
                return (
                  <div key={it.slot.id} ref={isNext ? nextRowRef : undefined} className="space-y-2">
                    {showNowLine && (
                      <div className="flex items-center gap-2 py-1">
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        <div className="h-0.5 flex-1 bg-rose-500/70" />
                      </div>
                    )}
                    <ClassRow
                      program={it.program}
                      session={it.session}
                      account={it.slot.accountId ? accMap.get(it.slot.accountId) : undefined}
                      platform={
                        it.program.platformServerId
                          ? platMap.get(it.program.platformServerId)
                          : undefined
                      }
                      date={date}
                      today={today}
                      dayKind={dayKind}
                      isPastTime={isPast}
                      isNextClass={isNext}
                      issueType={it.issueType}
                      readOnly={readOnly}
                      onToggleSession={(field) =>
                        onToggleSession?.(it.program, it.session, date, field)
                      }
                      onSaveYoutubeUrl={(url) =>
                        onSaveYoutubeUrl?.(it.program, it.session, date, url)
                      }
                      onAdvance={(delta) => onAdvance?.(it.program.id, delta)}
                      onEdit={() => onEditProgram?.(it.program)}
                      onSaveLink={(link) => onSaveLink?.(it.program, it.session, date, link)}
                      onSavePhone={(phone) => onSavePhone?.(it.program, phone)}
                      onToast={onToast}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      onClick={onExpand}
      className={clsx(
        "flex flex-col rounded-3xl border p-3 transition-shadow cursor-pointer active:scale-[0.995] lg:min-h-[340px]",
        dayKind === "today"
          ? "border-indigo-400 bg-white shadow-sm dark:border-indigo-600 dark:bg-slate-900"
          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span
            className={clsx(
              "text-sm font-extrabold tracking-tight",
              dayKind === "today"
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-slate-700 dark:text-slate-200"
            )}
          >
            {label} · {dayNum}
          </span>

          {dayKind === "past" && !readOnly && previousPendingVideos.length > 0 && (
            <button
              type="button"
              aria-label="Videos pendientes de días anteriores"
              title="Videos pendientes de días anteriores"
              onClick={(e) => {
                e.stopPropagation();
                setPrevModalOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300 cursor-pointer"
            >
              <Video className="h-3 w-3" /> +{previousPendingVideos.length}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Stat icon={Calendar} value={items.length} label="Clases" tone="neutral" />
          {!readOnly && (
            <>
              <Stat icon={Video} value={pendingVideosCount} label="Videos pendientes" tone={videoTone} />
              <Stat icon={Link2} value={missingLinksCount} label="Sin enlace o sin enviar" tone={linkTone} />
              {dayKind === "today" && freeCount !== undefined && (
                <Stat icon={Radio} value={freeCount} label="Cuentas libres ahora" tone="ok" />
              )}
            </>
          )}
        </div>
      </div>

      {prevModalOpen && (
        <div
          className="mb-2 space-y-1 rounded-2xl border border-rose-200 bg-rose-50/70 p-2 text-xs dark:border-rose-900 dark:bg-rose-950/30"
          onClick={(e) => e.stopPropagation()}
        >
          {previousPendingVideos.slice(0, 6).map((s) => {
            const p = programsMap.get(s.programId);
            return (
              <div key={s.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">
                  {s.date.slice(5)} · {p ? shortName(p) : "—"}
                </span>
                {p && (
                  <button
                    type="button"
                    aria-label="Marcar video subido"
                    onClick={() => onToggleSession?.(p, s, s.date, "youtubeUploaded")}
                    className="flex h-7 w-8 items-center justify-center rounded-lg bg-rose-600 text-white cursor-pointer"
                  >
                    <Video className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-1 overflow-y-auto max-h-[220px] lg:max-h-[400px]">
        {items.length === 0 ? (
          <div className="flex items-center justify-center gap-1.5 py-5 text-xs font-medium text-slate-400">
            <Calendar className="h-4 w-4" aria-hidden /> Sin clases
          </div>
        ) : (
          visibleCompact.map((it, idx) => {
            const isPast = dayKind === "today" && toMin(it.slot.end) <= nowMinutes;
            const isNext = dayKind === "today" && idx === nextIdx;
            const showNowLine = dayKind === "today" && idx === nextIdx && idx > 0;
            return (
              <div key={it.slot.id} ref={isNext ? nextRowRef : undefined} className="space-y-1">
                {showNowLine && (
                  <div className="flex items-center gap-1.5 px-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    <div className="h-px flex-1 bg-rose-500/80" />
                  </div>
                )}
                <ClassRow
                  program={it.program}
                  session={it.session}
                  account={it.slot.accountId ? accMap.get(it.slot.accountId) : undefined}
                  date={date}
                  today={today}
                  compact
                  dayKind={dayKind}
                  isPastTime={isPast}
                  isNextClass={isNext}
                  issueType={it.issueType}
                  readOnly={readOnly}
                  onToggleSession={(field) =>
                    onToggleSession?.(it.program, it.session, date, field)
                  }
                  onSaveYoutubeUrl={(url) =>
                    onSaveYoutubeUrl?.(it.program, it.session, date, url)
                  }
                />
              </div>
            );
          })
        )}

        {hiddenCount > 0 && (
          <div className="rounded-lg bg-indigo-50 py-1 text-center font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
            +{hiddenCount} más
          </div>
        )}
      </div>
    </section>
  );
}
