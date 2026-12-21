"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crosshair, KeyRound, LogOut } from "lucide-react";
import { addDays, laPazNow } from "@/lib/scheduling";
import { formatShortRange } from "@/lib/ui-format";
import { DayCard } from "@/components/DayCard";
import type { PublicCalendarItem } from "@/lib/public-dto";
import type { ProgramDto, SessionDto } from "@/lib/types";

interface PublicResponse {
  from: string;
  to: string;
  today: string;
  items: PublicCalendarItem[];
}

export default function VistaPublicaPage() {
  const initialNow = laPazNow();
  const [centerDate, setCenterDate] = useState(initialNow.date);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [data, setData] = useState<PublicResponse | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const touchStartX = useRef<number | null>(null);

  const fromDate = addDays(centerDate, -1);
  const toDate = addDays(centerDate, 1);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/public/calendar?from=${fromDate}&to=${toDate}`);
      if (res.status === 401 || res.status === 403) {
        setNeedsPin(true);
        setData(null);
        return;
      }
      if (res.ok) {
        setData(await res.json());
        setNeedsPin(false);
      }
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "PIN incorrecto");
      return;
    }
    setPin("");
    await loadCalendar();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setData(null);
    setNeedsPin(true);
  }

  const today = data?.today ?? initialNow.date;
  const dates = useMemo(() => [fromDate, centerDate, toDate], [fromDate, centerDate, toDate]);

  // Adaptar PublicCalendarItem a la estructura de DayCard (sin datos sensibles)
  const itemsByDate = useMemo(() => {
    const map = new Map<
      string,
      { program: ProgramDto; session?: SessionDto; slot: { id: string; programId: string; accountId: null; date: string; start: string; end: string; label: string }; issueType: null }[]
    >();
    for (const d of dates) map.set(d, []);

    for (const item of data?.items ?? []) {
      if (item.status === "MONOGRAFIA") continue;
      const list = map.get(item.date);
      if (!list) continue;
      const [code, ...rest] = item.program.split(" ");
      const prog: ProgramDto = {
        id: item.id,
        code: code ?? item.program,
        fullName: null,
        versionRaw: rest.join(" ") || null,
        versionNumber: null,
        modality: item.modality,
        currentModule: item.moduleNumber,
        currentSession: item.sessionNumber,
        totalSessions: item.totalSessions,
        teacherName: item.teacherName,
        pendingTeacherUpdate: false,
        zoomAccountId: null,
        daysOfWeek: [],
        startTime: item.startTime,
        endTime: item.endTime,
        status: item.status as ProgramDto["status"],
        priority: "NORMAL",
        isCoordinator: false,
        managedByMe: true,
        occupiesZoom: false,
        flagColor: null,
        flagNote: null,
        starred: false,
        contactPhone: null,
        platformServerId: null,
        platformPath: null,
        savedZoomLink: null,
        sharedGroupKey: null,
        sharedGroupNotes: null,
        generalNotes: null,
        archivedAt: null,
      };
      const sess: SessionDto = {
        id: item.id,
        programId: item.id,
        zoomAccountId: null,
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
        moduleNumber: item.moduleNumber,
        sessionNumber: item.sessionNumber,
        teacherName: item.teacherName,
        meetingTitle: null,
        zoomLink: null,
        linkSentTeacher: false,
        linkSentGroup: false,
        sessionDone: item.sessionDone,
        youtubeUploaded: item.youtubeUploaded,
        youtubeUrl: null,
        notes: null,
      };
      list.push({
        program: prog,
        session: sess,
        slot: {
          id: item.id,
          programId: item.id,
          accountId: null,
          date: item.date,
          start: item.startTime,
          end: item.endTime,
          label: item.program,
        },
        issueType: null,
      });
    }
    return map;
  }, [dates, data?.items]);

  if (needsPin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <KeyRound className="h-6 w-6" />
          </div>
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              required
              className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 text-center text-lg tracking-widest dark:border-slate-700 dark:bg-slate-950"
            />
            {error && <p className="text-center text-xs font-semibold text-rose-600">{error}</p>}
            <button
              type="submit"
              className="h-12 w-full rounded-2xl bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto flex min-h-screen max-w-[720px] flex-col gap-3 px-3 pt-3 pb-8"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current !== null && !expandedDate) {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (dx > 60) setCenterDate((d) => addDays(d, -1));
          else if (dx < -60) setCenterDate((d) => addDays(d, 1));
        }
        touchStartX.current = null;
      }}
    >
      <header className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Día anterior"
            onClick={() => setCenterDate((d) => addDays(d, -1))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="font-mono text-sm font-bold">{formatShortRange(fromDate, toDate)}</span>
          <button
            type="button"
            aria-label="Día siguiente"
            onClick={() => setCenterDate((d) => addDays(d, 1))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {centerDate !== today && (
            <button
              type="button"
              aria-label="Hoy"
              onClick={() => setCenterDate(today)}
              className="flex h-11 items-center gap-1 rounded-2xl bg-indigo-600 px-3 text-xs font-bold text-white cursor-pointer"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Salir"
            onClick={handleLogout}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {loading && !data ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          {dates.map((d) => (
            <DayCard
              key={d}
              date={d}
              today={today}
              nowMinutes={initialNow.minutes}
              items={itemsByDate.get(d) ?? []}
              accounts={[]}
              platforms={[]}
              programsMap={new Map()}
              expanded={expandedDate === d}
              readOnly
              onExpand={() => setExpandedDate(d)}
              onCollapse={() => setExpandedDate(null)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
