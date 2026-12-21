"use client";

import { useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import { shortName } from "@/lib/text";
import type { ProgramDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));
const DAY_MAP: Record<number, string> = { 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 7: "Dom" };

export default function MonografiasPage() {
  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs?status=MONOGRAFIA", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const sorted = useMemo(() => {
    return [...programs].sort((a, b) => {
      if (a.priority === "URGENTE" && b.priority !== "URGENTE") return -1;
      if (a.priority !== "URGENTE" && b.priority === "URGENTE") return 1;
      return (a.startTime ?? "").localeCompare(b.startTime ?? "");
    });
  }, [programs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Monografías</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {sorted.length} programas en etapa de monografía (urgentes primero). Cuentan para choques solo si tienen cuenta Zoom asignada.
        </p>
      </div>

      <div className="grid gap-3">
        {sorted.map((p) => {
          const acc = p.zoomAccountId ? accMap.get(p.zoomAccountId) : undefined;
          return (
            <Link
              key={p.id}
              href={`/programas/${p.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-100/70 p-4 opacity-85 hover:opacity-100 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{shortName(p)}</span>
                  {p.priority === "URGENTE" && (
                    <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      REALIZAR URGENTE
                    </span>
                  )}
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Lo gestiona otra persona
                  </span>
                </div>
                {p.generalNotes && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.generalNotes}</p>
                )}
              </div>

              <div className="text-right text-xs">
                <div className="font-medium">
                  {p.daysOfWeek.map((d) => DAY_MAP[d]).join(", ")} ·{" "}
                  {p.startTime && p.endTime
                    ? `${p.startTime.slice(0, 5)}–${p.endTime.slice(0, 5)}`
                    : "Sin horario"}
                </div>
                <div className={p.occupiesZoom ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"}>
                  {acc ? `${acc.name} (ocupa Zoom)` : "Sin cuenta Zoom"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
