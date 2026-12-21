"use client";

import { useState } from "react";
import { Radio, Clock } from "lucide-react";
import type { FreeAccount } from "@/lib/scheduling";

interface BusyAccount {
  accountId: string;
  name: string;
  label: string;
  until: string;
}

export function LibresAhora({
  free,
  busy,
  timeLabel,
}: {
  free: FreeAccount[];
  busy: BusyAccount[];
  timeLabel: string;
}) {
  const [showBusy, setShowBusy] = useState(false);

  return (
    <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-900 dark:text-emerald-200">
            Libres ahora ({free.length})
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
            <Clock className="h-3 w-3" /> {timeLabel} La Paz
          </span>
        </div>
        {busy.length > 0 && (
          <button
            type="button"
            onClick={() => setShowBusy((v) => !v)}
            className="text-xs font-medium text-emerald-800 underline-offset-2 hover:underline dark:text-emerald-300 cursor-pointer"
          >
            {showBusy ? "Ocultar ocupadas" : `Ver ocupadas (${busy.length})`}
          </button>
        )}
      </div>

      {free.length === 0 ? (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          Todas las cuentas Zoom están ocupadas en este momento.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {free.map((acc) => (
            <div
              key={acc.accountId}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs shadow-xs dark:border-emerald-800/70 dark:bg-slate-900"
            >
              <span className="font-semibold text-slate-900 dark:text-slate-100">{acc.name}</span>
              <span className="text-emerald-700 dark:text-emerald-400">
                {acc.freeUntil ? `hasta ${acc.freeUntil}` : "todo el día"}
              </span>
            </div>
          ))}
        </div>
      )}

      {showBusy && busy.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/50">
          {busy.map((b) => (
            <div
              key={b.accountId}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300"
            >
              <Radio className="h-3 w-3 text-rose-500" />
              <span className="font-medium">{b.name}:</span>
              <span>{b.label}</span>
              <span className="text-slate-400">(hasta {b.until})</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
