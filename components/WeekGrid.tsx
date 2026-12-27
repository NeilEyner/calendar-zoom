"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { AlertTriangle, ChevronLeft, ChevronRight, Crosshair } from "lucide-react";
import clsx from "clsx";
import { addDays, laPazNow, mondayOf, toMin, type Issue, type Slot } from "@/lib/scheduling";
import { suggestFlag } from "@/lib/progression";
import { formatShortRange, shortZoomName } from "@/lib/ui-format";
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
  const [toast, setToast] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  }, []);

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

  // Agrupa una sola vez los bloques por día y hora (evita filtrar 112 veces por render)
  const slotsByCell = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of data?.slots ?? []) {
      const key = `${s.date}|${Math.floor(toMin(s.start) / 60)}`;
      const list = m.get(key);
      if (list) list.push(s);
      else m.set(key, [s]);
    }
    return m;
  }, [data?.slots]);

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

  const handleEnsureDate = useCallback(
    async (date: string) => {
      const res = await fetch("/api/sessions/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: date, to: date }),
      });
      if (res.ok) mutate();
    },
    [mutate]
  );

  const handleToggleSession = useCallback(
    async (
      program: ProgramDto,
      session: SessionDto | undefined,
      date: string,
      field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
    ) => {
      const nextVal = !(session?.[field] ?? false);
      const res =
        session && !session.id.startsWith("opt-")
          ? await fetch(`/api/sessions/${session.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ [field]: nextVal }),
            })
          : await fetch("/api/sessions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                programId: program.id,
                zoomAccountId: program.zoomAccountId,
                date,
                startTime: program.startTime,
                endTime: program.endTime,
                moduleNumber: program.currentModule,
                sessionNumber: program.currentSession,
                teacherName: program.teacherName,
                zoomLink: program.savedZoomLink,
                [field]: nextVal,
              }),
            });
      if (res.ok) mutate();
      else showToast("Error al guardar");
    },
    [mutate, showToast]
  );

  const handleSaveYoutubeUrl = useCallback(
    async (program: ProgramDto, session: SessionDto | undefined, date: string, url: string) => {
      const res = session
        ? await fetch(`/api/sessions/${session.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ youtubeUrl: url || null, youtubeUploaded: true }),
          })
        : await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              programId: program.id,
              zoomAccountId: program.zoomAccountId,
              date,
              youtubeUrl: url || null,
              youtubeUploaded: true,
            }),
          });
      if (res.ok) {
        showToast("URL guardada");
        mutate();
      } else {
        showToast("Error al guardar");
      }
    },
    [mutate, showToast]
  );

  const handleAdvance = useCallback(
    async (programId: string, delta: 1 | -1) => {
      const res = await fetch(`/api/programs/${programId}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta }),
      });
      if (res.ok) mutate();
      else showToast("No se pudo actualizar la sesión");
    },
    [mutate, showToast]
  );

  const handleSaveLink = useCallback(
    async (program: ProgramDto, session: SessionDto | undefined, _date: string, link: string) => {
      await fetch(`/api/programs/${program.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ savedZoomLink: link || null }),
      });
      if (session) {
        await fetch(`/api/sessions/${session.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zoomLink: link || null }),
        });
      }
      showToast("Enlace guardado");
      mutate();
    },
    [mutate, showToast]
  );

  const handleSavePhone = useCallback(
    async (program: ProgramDto, phone: string) => {
      await fetch(`/api/programs/${program.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: phone || null }),
      });
      showToast("Número guardado");
      mutate();
    },
    [mutate, showToast]
  );

  return (
    <div
      className="mx-auto max-w-[720px] lg:max-w-5xl px-2 pt-3 pb-24 space-y-3"
    >
      {/* Cabecera */}
      <header className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Semana anterior"
            onClick={() => setWeekMonday((w) => addDays(w, -7))}
            title="Semana anterior"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="font-mono text-sm font-bold">
            {formatShortRange(weekMonday, addDays(weekMonday, 6))}
          </span>
          <button
            type="button"
            aria-label="Semana siguiente"
            onClick={() => setWeekMonday((w) => addDays(w, 7))}
            title="Semana siguiente"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {weekMonday !== mondayOf(today) && (
          <button
            type="button"
            aria-label="Semana actual"
            onClick={() => setWeekMonday(mondayOf(today))}
            title="Ir a la semana actual"
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
          >
            <Crosshair className="h-5 w-5" />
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
                  aria-label={`Ver el día ${d}`}
                  title={`Ver el día ${d}`}
                  className={clsx(
                    "py-2 text-center text-xs font-bold cursor-pointer transition-colors",
                    isToday
                      ? "bg-indigo-600 text-white"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  )}
                >
                  <div>{DAY_LABELS[i]}</div>
                  <div className="font-mono text-[11px] opacity-80">{d.slice(8)}</div>
                </button>
              );
            })}
          </div>

          {/* Filas de horas */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {HOURS.map((h) => (
              <div key={h} className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] min-h-[42px]">
                <div
                  className={clsx(
                    "flex items-start justify-center pt-1 font-mono text-[10px]",
                    data && h === Math.floor(data.nowMinutes / 60)
                      ? "font-bold text-indigo-600 dark:text-indigo-400"
                      : "text-slate-400"
                  )}
                >
                  {String(h).padStart(2, "0")}
                </div>
                {days.map((d) => {
                  const hourSlots = slotsByCell.get(`${d}|${h}`) ?? [];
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
                            title={`${p.code ?? ""} ${sl.start}-${sl.end}${isOver ? " · Choque de horario" : ""}`}
                            aria-label={`Editar ${p.code ?? "programa"} ${sl.start} a ${sl.end}${isOver ? ", choque de horario" : ""}`}
                            onClick={() => setEditingProgram(p)}
                            className={clsx(
                              "relative w-full rounded-md px-1 py-1 text-left text-[10px] font-bold leading-tight cursor-pointer truncate",
                              colorClass
                            )}
                          >
                            {isOver && (
                              <AlertTriangle className="absolute right-0.5 top-0.5 h-3 w-3" aria-hidden />
                            )}
                            <div className="truncate pr-3">{p.code ?? "?"}</div>
                            <div className="truncate font-mono text-[9px] opacity-90">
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

      {/* Leyenda: color de la barra = semáforo de avance */}
      {!isLoading && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Avance del módulo
          </span>
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 text-rose-600" aria-hidden />
            Choque de horario
          </span>
          <span>Toca un día para verlo completo</span>
        </div>
      )}

      {/* Día expandido al tocar encabezado */}
      {expandedDate && data && (
        <DayCard
          date={expandedDate}
          today={today}
          nowMinutes={data.nowMinutes}
          items={(() => {
            const slotItems = (data.slots ?? [])
              .filter((s) => s.date === expandedDate)
              .map((sl) => ({
                program: programsMap.get(sl.programId)!,
                session: sessMap.get(`${sl.programId}|${expandedDate}`),
                slot: sl,
                issueType: issueMap.get(sl.id) ?? null,
              }))
              .filter((x) => Boolean(x.program) && x.program.status !== "MONOGRAFIA");

            const seen = new Set(slotItems.map((x) => x.program.id));
            const cancelledItems = (data.sessions ?? [])
              .filter((s) => s.date === expandedDate && s.isCancelled && !seen.has(s.programId))
              .map((s) => {
                const p = programsMap.get(s.programId)!;
                return {
                  program: p,
                  session: s,
                  slot: {
                    id: `${s.programId}|${expandedDate}|cancelled`,
                    programId: s.programId,
                    accountId: s.zoomAccountId ?? p?.zoomAccountId ?? null,
                    date: expandedDate,
                    start: (s.startTime ?? p?.startTime ?? "19:00").slice(0, 5),
                    end: (s.endTime ?? p?.endTime ?? "21:00").slice(0, 5),
                    label: p?.code ?? "?",
                    sharedKey: p?.sharedGroupKey,
                  },
                  issueType: null as Issue["type"] | null,
                };
              })
              .filter((x) => Boolean(x.program) && x.program.status !== "MONOGRAFIA");

            return [...slotItems, ...cancelledItems].sort((a, b) =>
              a.slot.start.localeCompare(b.slot.start)
            );
          })()}
          accounts={data.accounts}
          platforms={data.platforms}
          programsMap={programsMap}
          expanded
          onExpand={() => {}}
          onCollapse={() => setExpandedDate(null)}
          onEnsureDate={handleEnsureDate}
          onToggleSession={handleToggleSession}
          onSaveYoutubeUrl={handleSaveYoutubeUrl}
          onAdvance={handleAdvance}
          onEditProgram={(p) => setEditingProgram(p)}
          onSaveLink={handleSaveLink}
          onSavePhone={handleSavePhone}
          onToast={showToast}
          onRefresh={() => mutate()}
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

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg dark:bg-white dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
