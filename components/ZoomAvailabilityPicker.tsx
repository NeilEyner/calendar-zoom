"use client";

import { useEffect, useState } from "react";
import { Ban, CheckCircle2, Clock, ClockAlert, Server } from "lucide-react";
import clsx from "clsx";
import type { AccountAvailabilityItem } from "@/lib/types";

interface ZoomAvailabilityPickerProps {
  value: string;
  onChange: (accountId: string) => void;
  daysOfWeek?: number[];
  dates?: string[];
  startTime: string;
  endTime: string;
  from?: string;
  to?: string;
  excludeProgramId?: string | null;
  sharedGroupKey?: string | null;
}

const STATUS_BADGE: Record<AccountAvailabilityItem["availability"], { label: string; cls: string }> = {
  libre: {
    label: "Libre",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  ocupada_por_clase: {
    label: "Clase",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  },
  ocupada_por_reunion_zoom: {
    label: "Reunión Zoom",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  reprogramada_entrante: {
    label: "Reprogramada",
    cls: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
  },
  inactiva_bloqueada: {
    label: "Inactiva/Bloq.",
    cls: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  },
};

export function ZoomAvailabilityPicker({
  value,
  onChange,
  daysOfWeek = [],
  dates = [],
  startTime,
  endTime,
  from,
  to,
  excludeProgramId,
  sharedGroupKey,
}: ZoomAvailabilityPickerProps) {
  const [items, setItems] = useState<AccountAvailabilityItem[]>([]);
  const [onlyFree, setOnlyFree] = useState(false);
  const [loading, setLoading] = useState(false);

  const daysKey = daysOfWeek.join(",");
  const datesKey = dates.join(",");

  useEffect(() => {
    if (!startTime || !endTime || (daysOfWeek.length === 0 && dates.length === 0)) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      startTime: startTime.slice(0, 5),
      endTime: endTime.slice(0, 5),
    });
    if (daysKey) params.set("days", daysKey);
    if (datesKey) params.set("dates", datesKey);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (excludeProgramId) params.set("excludeProgramId", excludeProgramId);
    if (sharedGroupKey) params.set("sharedGroupKey", sharedGroupKey);

    fetch(`/api/zoom-accounts/availability?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (!cancelled) setItems(data.items ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [daysKey, datesKey, startTime, endTime, from, to, excludeProgramId, sharedGroupKey, daysOfWeek.length, dates.length]);

  const visible = onlyFree ? items.filter((i) => i.availability === "libre") : items;

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Server className="h-3.5 w-3.5 text-indigo-500" />
          Disponibilidad de cuentas Zoom ({items.filter((i) => i.availability === "libre").length} libres)
        </span>
        <button
          type="button"
          onClick={() => setOnlyFree((v) => !v)}
          className={clsx(
            "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
            onlyFree
              ? "bg-indigo-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          )}
        >
          <Clock className="h-3 w-3" />
          <span>Solo disponibles</span>
        </button>
      </div>

      {loading && <p className="text-[11px] text-slate-400">Calculando disponibilidad...</p>}

      {!loading && visible.length === 0 && (
        <p className="text-[11px] text-slate-400">
          Selecciona días y horario para evaluar todas las cuentas Zoom.
        </p>
      )}

      <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
        {visible.map((item) => {
          const selected = value === item.accountId;
          const badge = STATUS_BADGE[item.availability];
          const Icon =
            item.availability === "libre"
              ? CheckCircle2
              : item.availability === "inactiva_bloqueada"
                ? Ban
                : ClockAlert;

          return (
            <button
              key={item.accountId}
              type="button"
              disabled={item.availability === "inactiva_bloqueada"}
              onClick={() => onChange(selected ? "" : item.accountId)}
              className={clsx(
                "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all cursor-pointer",
                selected
                  ? "border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700",
                item.availability === "inactiva_bloqueada" && "opacity-50 cursor-not-allowed"
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  className={clsx(
                    "h-3.5 w-3.5 shrink-0",
                    item.availability === "libre"
                      ? "text-emerald-600"
                      : item.availability === "inactiva_bloqueada"
                        ? "text-slate-400"
                        : "text-rose-600"
                  )}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-100">{item.name}</span>
                {item.conflicts.length > 0 && (
                  <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {item.conflicts[0].label} ({item.conflicts[0].date} {item.conflicts[0].start}-{item.conflicts[0].end})
                  </span>
                )}
              </div>
              <span className={clsx("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold", badge.cls)}>
                {badge.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
