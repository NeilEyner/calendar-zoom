"use client";

import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, Crosshair } from "lucide-react";
import clsx from "clsx";
import { addDays, laPazNow, mondayOf, toMin, type Issue, type Slot } from "@/lib/scheduling";
import { suggestFlag } from "@/lib/progression";
import { shortZoomName } from "@/lib/ui-format";
import { DayCard } from "./DayCard";
import { EditSheet } from "./EditSheet";
import type { PlatformServerDto, ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

interface DaysPayload {
  from: string;
  to: string;
  today: string;
  nowMinutes: number;
  minBuffer: number;
  programs: ProgramDto[];
  accounts: ZoomAccountDto[];
  platforms: PlatformServerDto[];
  sessions: SessionDto[];
  slots: Slot[];
  issues: Issue[];
}

const FLAG_BLOCK: Record<string, string> = {
  VERDE: "bg-emerald-500 text-white",
  AMARILLO: "bg-amber-400 text-slate-950",
  NARANJA: "bg-orange-500 text-white",
  ROJO: "bg-rose-500 text-white",
};

const DAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 07..22
const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

export function WeekGrid() {
  const initialNow = laPazNow();
  const [weekMonday, setWeekMonday] = useState(mondayOf(initialNow.date));
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [editingProgram, setEditingProgram] = useState<ProgramDto | null | undefined>(undefined);
  const touchStartX = useRef<number | null>(null);

  const { data, isLoading, mutate } = useSWR<DaysPayload>(
    `/api/days?from=${weekMonday}&n=7`,
    fetcher,
    { keepPreviousData: true }
  );

  const today = data?.today ?? initialNow.date;
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekMonday, i)), [weekMonday]);
  const programsMap = useMemo(() => new Map((data?.programs ?? []).map((p) => [p.id, p])), [data?.programs]);
  const accMap = useMemo(() => new Map((data?.accounts ?? []).map((a) => [a.id, a])), [data?.accounts]);
  const sessMap = useMemo(() => new Map((data?.sessions ?? []).map((s) => [`${s.programId}|${s.date}`, s])), [data?.sessions]);

  const overlapIds = useMemo(() => {
    const set = new Set<string>();
    for (const iss of data?.issues ?? []) {
      if (iss.type === "OVERLAP") {
        set.add(iss.a.id);
        set.add(iss.b.id);
      }
    }
    return set;
  }, [data?.issues]);

  const issueMap = useMemo(() => {
    const map = new Map<string, Issue["type"]>();
    for (const iss of data?.issues ?? []) {
      if (iss.type === "OVERLAP" || !map.has(iss.a.id)) map.set(iss.a.id, iss.type);
      if (iss.type === "OVERLAP" || !map.has(iss.b.id)) map.set(iss.b.id, iss.type);
    }
    return map;
  }, [data?.issues]);

  return (
    <div
      className="mx-auto max-w-[720px] lg:max-w-5xl px-2 pt-3 pb-24 space-y-3"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current !== null && !expandedDate) {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (dx > 60) setWeekMonday((w) => addDays(w, -7));
          else if (dx < -60) setWeekMonday((w) => addDays(w, 7));
        }
        touchStartX.current = null;
      }}
    >
      {/* Cabecera */}
      <header className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Semana anterior"
            onClick={() => setWeekMonday((w) => addDays(w, -7))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="font-mono text-sm font-bold">
            {weekMonday.slice(5)} → {addDays(weekMonday, 6).slice(5)}
          </span>
          <button
            type="button"
            aria-label="Semana siguiente"
            onClick={() => setWeekMonday((w) => addDays(w, 7))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {weekMonday !== mondayOf(today) && (
          <button
            type="button"
            aria-label="Semana actual"
            onClick={() => setWeekMonday(mondayOf(today))}
            className="flex h-11 items-center gap-1 rounded-2xl bg-indigo-600 px-3 text-xs font-bold text-white cursor-pointer"
          >
            <Crosshair className="h-4 w-4" />
            <span>HOY</span>
          </button>
        )}
      </header>

      {/* Grilla 7 columnas × horas */}
      {isLoading && !data ? (
        <div className="h-96 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Encabezado 7 días */}
          <div className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] border-b border-slate-200 dark:border-slate-800">
            <div />
            {days.map((d, i) => {
              const isToday = d === today;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setExpandedDate(d)}
                  className={clsx(
                    "py-2 text-center text-[11px] font-bold cursor-pointer transition-colors",
                    isToday
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  )}
                >
                  <div>{DAY_LABELS[i]}</div>
                  <div className="font-mono text-[10px] opacity-80">{d.slice(8)}</div>
                </button>
              );
            })}
          </div>

          {/* Filas de horas */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {HOURS.map((h) => (
              <div key={h} className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] min-h-[34px]">
                <div className="flex items-start justify-center pt-1 font-mono text-[10px] text-slate-400">
                  {String(h).padStart(2, "0")}
                </div>
                {days.map((d) => {
                  const hourSlots = (data?.slots ?? []).filter(
                    (s) =>
                      s.date === d &&
                      toMin(s.start) >= h * 60 &&
                      toMin(s.start) < (h + 1) * 60
                  );
                  return (
                    <div
                      key={d}
                      className={clsx(
                        "min-w-0 overflow-hidden border-l border-slate-100 p-0.5 space-y-0.5 dark:border-slate-800/70",
                        d === today && "bg-indigo-50/30 dark:bg-indigo-950/15"
                      )}
                    >
                      {hourSlots.map((sl) => {
                        const p = programsMap.get(sl.programId);
                        if (!p || p.status === "MONOGRAFIA") return null;
                        const acc = sl.accountId ? accMap.get(sl.accountId) : undefined;
                        const isOver = overlapIds.has(sl.id);
                        const flag =
                          p.flagColor ??
                          suggestFlag({
                            currentModule: p.currentModule,
                            currentSession: p.currentSession,
                            totalSessions: p.totalSessions,
                          });
                        const colorClass = isOver
                          ? "bg-rose-600 text-white ring-1 ring-rose-300"
                          : flag
                            ? FLAG_BLOCK[flag]
                            : "bg-indigo-500 text-white";

                        return (
                          <button
                            key={sl.id}
                            type="button"
                            title={`${p.code ?? ""} (${sl.start}-${sl.end})`}
                            onClick={() => setEditingProgram(p)}
                            className={clsx(
                              "w-full rounded px-1 py-0.5 text-left text-[9px] font-bold leading-tight cursor-pointer truncate",
                              colorClass
                            )}
                          >
                            <div className="truncate">{p.code ?? "?"}</div>
                            <div className="truncate font-mono text-[8px] opacity-85">
                              {shortZoomName(acc?.name)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Día expandido al tocar encabezado */}
      {expandedDate && data && (
        <DayCard
          date={expandedDate}
          today={today}
          nowMinutes={data.nowMinutes}
          items={(data.slots ?? [])
            .filter((s) => s.date === expandedDate)
            .map((sl) => ({
              program: programsMap.get(sl.programId)!,
              session: sessMap.get(`${sl.programId}|${expandedDate}`),
              slot: sl,
              issueType: issueMap.get(sl.id) ?? null,
            }))
            .filter((x) => Boolean(x.program) && x.program.status !== "MONOGRAFIA")
            .sort((a, b) => a.slot.start.localeCompare(b.slot.start))}
          accounts={data.accounts}
          platforms={data.platforms}
          programsMap={programsMap}
          expanded
          onExpand={() => {}}
          onCollapse={() => setExpandedDate(null)}
          onEditProgram={(p) => setEditingProgram(p)}
        />
      )}

      {/* Hoja de edición */}
      {editingProgram !== undefined && (
        <EditSheet
          program={editingProgram}
          allPrograms={data?.programs ?? []}
          accounts={data?.accounts ?? []}
          minBuffer={data?.minBuffer ?? 15}
          onClose={() => setEditingProgram(undefined)}
          onSaved={() => mutate()}
        />
      )}
    </div>
  );
}
