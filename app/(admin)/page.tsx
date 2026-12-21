"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { CalendarCheck2, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { expandPrograms, freeNow, fromMin, laPazNow } from "@/lib/scheduling";
import { isGreenSession } from "@/lib/progression";
import { formatDateEs, shortName } from "@/lib/text";
import { LibresAhora } from "@/components/LibresAhora";
import { SessionCard } from "@/components/SessionCard";
import type { FlagValue } from "@/components/FlagDot";
import type { ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function HoyPage() {
  const now = laPazNow();
  const [selectedDate, setSelectedDate] = useState(now.date);
  const [onlyGreen, setOnlyGreen] = useState(false);
  const [ensuring, setEnsuring] = useState(false);
  const [moduleModal, setModuleModal] = useState<{
    program: ProgramDto;
    warning: string;
  } | null>(null);

  const { data: programs = [], mutate: mutatePrograms } = useSWR<ProgramDto[]>(
    "/api/programs",
    fetcher
  );
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: sessions = [], mutate: mutateSessions } = useSWR<SessionDto[]>(
    `/api/sessions?from=${selectedDate}&to=${selectedDate}`,
    fetcher
  );

  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const sessMap = useMemo(
    () => new Map(sessions.map((s) => [`${s.programId}|${s.date}`, s])),
    [sessions]
  );

  const daySlots = useMemo(
    () => expandPrograms(programs, selectedDate, selectedDate, sessions),
    [programs, selectedDate, sessions]
  );

  const freeInfo = useMemo(
    () => freeNow(accounts, daySlots, { date: selectedDate, minutes: now.minutes }),
    [accounts, daySlots, selectedDate, now.minutes]
  );

  const progMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const todayCards = useMemo(() => {
    const list = daySlots
      .map((sl) => ({
        slot: sl,
        program: progMap.get(sl.programId),
        session: sessMap.get(`${sl.programId}|${selectedDate}`),
      }))
      .filter((x): x is { slot: typeof x.slot; program: ProgramDto; session: SessionDto | undefined } =>
        Boolean(x.program)
      );

    // Incluir también programas sin cuenta Zoom pero con día coincidente (ej. monografías sin zoom)
    const inSlots = new Set(list.map((x) => x.program.id));
    const dow = (() => {
      const [y, m, d] = selectedDate.split("-").map(Number);
      const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      return w === 0 ? 7 : w;
    })();

    for (const p of programs) {
      if (inSlots.has(p.id)) continue;
      if (["ACTIVO", "POR_TERMINAR", "MONOGRAFIA"].includes(p.status) && p.daysOfWeek.includes(dow)) {
        list.push({
          slot: {
            id: `${p.id}|${selectedDate}`,
            programId: p.id,
            accountId: p.zoomAccountId,
            date: selectedDate,
            start: p.startTime?.slice(0, 5) ?? "19:00",
            end: p.endTime?.slice(0, 5) ?? "21:00",
            label: shortName(p),
          },
          program: p,
          session: sessMap.get(`${p.id}|${selectedDate}`),
        });
      }
    }

    list.sort((a, b) => a.slot.start.localeCompare(b.slot.start));

    if (onlyGreen) {
      return list.filter(
        ({ program, session }) =>
          program.flagColor === "VERDE" ||
          isGreenSession({
            currentModule: session?.moduleNumber ?? program.currentModule,
            currentSession: session?.sessionNumber ?? program.currentSession,
            totalSessions: program.totalSessions,
          })
      );
    }
    return list;
  }, [daySlots, progMap, sessMap, selectedDate, programs, onlyGreen]);

  async function handleFlagChange(programId: string, flagColor: FlagValue) {
    await fetch(`/api/programs/${programId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flagColor }),
    });
    mutatePrograms();
  }

  async function handleAdvance(programId: string, delta: 1 | -1) {
    const res = await fetch(`/api/programs/${programId}/advance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delta }),
    });
    if (!res.ok) return;
    const data = await res.json();
    mutatePrograms();
    if (data.moduleChanged && data.warning) {
      setModuleModal({ program: data.program, warning: data.warning });
    }
  }

  async function handleToggleSession(
    program: ProgramDto,
    session: SessionDto | undefined,
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) {
    if (session) {
      await fetch(`/api/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !session[field] }),
      });
    } else {
      const acc = program.zoomAccountId ? accMap.get(program.zoomAccountId) : undefined;
      await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          zoomAccountId: program.zoomAccountId,
          date: selectedDate,
          startTime: program.startTime,
          endTime: program.endTime,
          moduleNumber: program.currentModule,
          sessionNumber: program.currentSession,
          teacherName: program.teacherName,
          zoomLink: program.savedZoomLink || acc?.fixedLink || null,
          [field]: true,
        }),
      });
    }
    mutateSessions();
  }

  async function handleEnsureToday() {
    setEnsuring(true);
    try {
      await fetch("/api/sessions/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: selectedDate, to: selectedDate }),
      });
      await mutateSessions();
    } finally {
      setEnsuring(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight capitalize">
            {formatDateEs(selectedDate)}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {todayCards.length} sesiones programadas · Zona horaria America/La_Paz
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="button"
            onClick={() => setOnlyGreen((v) => !v)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              onlyGreen
                ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span>Solo 🟢 (S1 / S1–2)</span>
          </button>
          <button
            type="button"
            onClick={handleEnsureToday}
            disabled={ensuring}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>{ensuring ? "Preparando..." : "Registrar sesiones"}</span>
          </button>
        </div>
      </div>

      <LibresAhora
        free={freeInfo.free}
        busy={freeInfo.busy}
        timeLabel={fromMin(now.minutes)}
      />

      {todayCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
          No hay sesiones programadas para este filtro o fecha.
        </div>
      ) : (
        <div className="grid gap-4">
          {todayCards.map(({ program, session }) => (
            <SessionCard
              key={program.id}
              program={program}
              session={session}
              account={
                (session?.zoomAccountId ?? program.zoomAccountId)
                  ? accMap.get((session?.zoomAccountId ?? program.zoomAccountId)!)
                  : undefined
              }
              date={selectedDate}
              onFlagChange={handleFlagChange}
              onAdvance={handleAdvance}
              onToggleSession={handleToggleSession}
            />
          ))}
        </div>
      )}

      {/* Modal fin de módulo */}
      {moduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <Sparkles className="h-5 w-5" />
                <h3 className="font-bold text-base">Cambio de módulo</h3>
              </div>
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
              {moduleModal.warning}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cerrar
              </button>
              <Link
                href={`/mensajes?programId=${moduleModal.program.id}&category=INICIO_MODULO`}
                onClick={() => setModuleModal(null)}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Plantilla: coordinar inicio de módulo
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
