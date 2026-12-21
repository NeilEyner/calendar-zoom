"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { Download, Grid3X3, CalendarDays } from "lucide-react";
import clsx from "clsx";
import {
  addDays,
  expandPrograms,
  findIssues,
  laPazNow,
  mondayOf,
} from "@/lib/scheduling";
import { formatDateEs } from "@/lib/text";
import { ConflictBadge } from "@/components/ConflictBadge";
import { MatrixGrid } from "@/components/MatrixGrid";
import type { ProgramDto, SessionDto, WorkspaceSettingsDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

export default function CalendarioPage() {
  const today = laPazNow().date;
  const [startMonday, setStartMonday] = useState(mondayOf(today));
  const [view, setView] = useState<"2w" | "matrix">("2w");
  const [matrixDate, setMatrixDate] = useState(today);

  const endSunday = addDays(startMonday, 13);

  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: sessions = [] } = useSWR<SessionDto[]>(
    `/api/sessions?from=${startMonday}&to=${endSunday}`,
    fetcher
  );
  const { data: settingsData } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher
  );

  const minBuffer = settingsData?.workspace?.settings?.minBufferMin ?? 15;
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const slots = useMemo(
    () => expandPrograms(programs ?? [], startMonday, endSunday, sessions ?? []),
    [programs, startMonday, endSunday, sessions]
  );

  const issues = useMemo(() => findIssues(slots, minBuffer), [slots, minBuffer]);

  const issueIds = useMemo(() => {
    const overlap = new Set<string>();
    const tight = new Set<string>();
    for (const i of issues) {
      if (i.type === "OVERLAP") {
        overlap.add(i.a.id);
        overlap.add(i.b.id);
      } else {
        tight.add(i.a.id);
        tight.add(i.b.id);
      }
    }
    return { overlap, tight };
  }, [issues]);

  const days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 0; i < 14; i++) arr.push(addDays(startMonday, i));
    return arr;
  }, [startMonday]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calendario (2 semanas)</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {startMonday} al {endSunday} · {slots.length} sesiones ·{" "}
            {issues.filter((i) => i.type === "OVERLAP").length} choques ·{" "}
            {issues.filter((i) => i.type === "TIGHT").length} colchones &lt; {minBuffer} min
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStartMonday(addDays(startMonday, -7))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
          >
            ← Semana ant.
          </button>
          <button
            type="button"
            onClick={() => setStartMonday(mondayOf(today))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setStartMonday(addDays(startMonday, 7))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
          >
            Semana sig. →
          </button>

          <a
            href={`/api/calendar/ics?from=${startMonday}&to=${endSunday}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            <span>.ics</span>
          </a>
        </div>
      </div>

      {/* Selector de vista */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setView("2w")}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer",
              view === "2w"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 dark:text-slate-400"
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>2 semanas</span>
          </button>
          <button
            type="button"
            onClick={() => setView("matrix")}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer",
              view === "matrix"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 dark:text-slate-400"
            )}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>Matriz hora × cuenta</span>
          </button>
        </div>

        {view === "matrix" && (
          <input
            type="date"
            value={matrixDate}
            onChange={(e) => setMatrixDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        )}
      </div>

      {/* Alertas de choques / colchones */}
      {issues.length > 0 && (
        <div className="space-y-2">
          {issues.map((iss, idx) => (
            <ConflictBadge key={idx} issue={iss} />
          ))}
        </div>
      )}

      {view === "matrix" ? (
        <MatrixGrid
          accounts={accounts ?? []}
          slots={expandPrograms(programs ?? [], matrixDate, matrixDate, sessions ?? [])}
          date={matrixDate}
          minBuffer={minBuffer}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
          {days.map((d) => {
            const daySlots = slots
              .filter((s) => s.date === d)
              .sort((a, b) => a.start.localeCompare(b.start));
            const isToday = d === today;
            return (
              <div
                key={d}
                className={clsx(
                  "rounded-2xl border p-3 flex flex-col gap-2",
                  isToday
                    ? "border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20"
                    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                )}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setMatrixDate(d);
                      setView("matrix");
                    }}
                    className="text-left text-xs font-bold capitalize hover:underline cursor-pointer"
                  >
                    {formatDateEs(d)}
                  </button>
                  <span className="text-[10px] text-slate-400">{daySlots.length}</span>
                </div>

                {daySlots.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-2">Sin clases</p>
                ) : (
                  <div className="space-y-1.5">
                    {daySlots.map((sl) => {
                      const isOver = issueIds.overlap.has(sl.id);
                      const isTight = !isOver && issueIds.tight.has(sl.id);
                      const acc = sl.accountId ? accMap.get(sl.accountId) : undefined;
                      return (
                        <div
                          key={sl.id}
                          className={clsx(
                            "rounded-lg px-2 py-1.5 text-[11px] leading-tight",
                            isOver
                              ? "bg-rose-100 text-rose-900 ring-1 ring-rose-400 dark:bg-rose-950/70 dark:text-rose-200"
                              : isTight
                                ? "bg-amber-100 text-amber-900 ring-1 ring-amber-400 dark:bg-amber-950/70 dark:text-amber-200"
                                : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                          )}
                        >
                          <div className="font-semibold truncate">{sl.label}</div>
                          <div className="flex items-center justify-between text-[10px] opacity-80 mt-0.5">
                            <span>
                              {sl.start}–{sl.end}
                            </span>
                            <span>{acc?.name ?? ""}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
