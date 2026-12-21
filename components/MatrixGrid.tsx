"use client";

import clsx from "clsx";
import { buildMatrix, findIssues, type Slot } from "@/lib/scheduling";
import type { ZoomAccountDto } from "@/lib/types";

export function MatrixGrid({
  accounts,
  slots,
  date,
  minBuffer = 15,
}: {
  accounts: ZoomAccountDto[];
  slots: Slot[];
  date: string;
  minBuffer?: number;
}) {
  const rows = buildMatrix(accounts, slots, date, 7, 23);
  const dayIssues = findIssues(
    slots.filter((s) => s.date === date),
    minBuffer
  );

  const overlapIds = new Set<string>();
  const tightIds = new Set<string>();
  for (const iss of dayIssues) {
    if (iss.type === "OVERLAP") {
      overlapIds.add(iss.a.id);
      overlapIds.add(iss.b.id);
    } else {
      tightIds.add(iss.a.id);
      tightIds.add(iss.b.id);
    }
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
            <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600 dark:bg-slate-950 dark:text-slate-300">
              Hora
            </th>
            {accounts.map((acc) => (
              <th
                key={acc.id}
                className="min-w-[115px] px-2 py-2 text-left font-semibold text-slate-700 dark:text-slate-200"
              >
                {acc.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.hour} className="border-b border-slate-100 dark:border-slate-800/70">
              <td className="sticky left-0 z-10 bg-white px-3 py-1.5 font-mono text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                {String(r.hour).padStart(2, "0")}:00
              </td>
              {accounts.map((acc) => {
                const cellSlots = r.cells[acc.id] ?? [];
                return (
                  <td key={acc.id} className="p-1 align-top">
                    <div className="flex flex-col gap-1">
                      {cellSlots.map((sl) => {
                        const isOverlap = overlapIds.has(sl.id);
                        const isTight = !isOverlap && tightIds.has(sl.id);
                        return (
                          <div
                            key={sl.id}
                            title={`${sl.label} (${sl.start}-${sl.end})`}
                            className={clsx(
                              "rounded-md px-1.5 py-1 font-medium leading-tight",
                              isOverlap
                                ? "bg-rose-100 text-rose-900 ring-1 ring-rose-400 dark:bg-rose-950/80 dark:text-rose-200"
                                : isTight
                                  ? "bg-amber-100 text-amber-900 ring-1 ring-amber-400 dark:bg-amber-950/80 dark:text-amber-200"
                                  : sl.sharedKey
                                    ? "bg-violet-100 text-violet-900 dark:bg-violet-950/70 dark:text-violet-200"
                                    : "bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200"
                            )}
                          >
                            <div className="truncate">{sl.label}</div>
                            <div className="text-[10px] opacity-75">
                              {sl.start}-{sl.end}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
