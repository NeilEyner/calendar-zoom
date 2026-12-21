"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, KeyRound, LogOut, Video } from "lucide-react";
import { formatDateEs } from "@/lib/text";
import type { PublicCalendarItem } from "@/lib/public-dto";

interface PublicResponse {
  from: string;
  to: string;
  today: string;
  items: PublicCalendarItem[];
}

export default function VistaPublicaPage() {
  const [data, setData] = useState<PublicResponse | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/public/calendar");
      if (res.status === 401 || res.status === 403) {
        setNeedsPin(true);
        setData(null);
        return;
      }
      if (res.ok) {
        const json: PublicResponse = await res.json();
        setData(json);
        setNeedsPin(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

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

  const grouped = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, PublicCalendarItem[]>();
    for (const item of data.items) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return Array.from(map.entries());
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Cargando calendario...
      </div>
    );
  }

  if (needsPin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="text-center space-y-1">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-bold">Vista del ayudante</h1>
            <p className="text-xs text-slate-500">
              Ingresa el PIN de acceso para ver el cronograma de clases.
            </p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN de acceso"
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center text-lg tracking-widest dark:border-slate-700 dark:bg-slate-950"
            />
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {error}
              </div>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Ingresar
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h1 className="text-lg font-bold">Cronograma académico (Solo lectura)</h1>
              <p className="text-xs text-slate-500">
                {data?.from} al {data?.to}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Salir</span>
          </button>
        </header>

        <div className="space-y-5">
          {grouped.map(([date, items]) => (
            <section key={date} className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 capitalize">
                {formatDateEs(date)} {date === data?.today ? "· HOY" : ""}
              </h2>
              <div className="grid gap-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {item.program}
                        </span>
                        {item.modality && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.modality}
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          MOD {item.moduleNumber ?? "—"} · SES {item.sessionNumber ?? "—"}/
                          {item.totalSessions}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.teacherName || "Docente por confirmar"}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono font-semibold">
                        {item.startTime}–{item.endTime}
                      </span>
                      {item.sessionDone && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Realizada
                        </span>
                      )}
                      {item.youtubeUploaded && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                          <Video className="h-3 w-3" /> YouTube
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
