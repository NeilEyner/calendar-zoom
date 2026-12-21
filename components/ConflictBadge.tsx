"use client";

import { AlertTriangle, XOctagon } from "lucide-react";
import clsx from "clsx";
import type { Issue } from "@/lib/scheduling";

export function ConflictBadge({ issue }: { issue: Issue }) {
  const isOverlap = issue.type === "OVERLAP";
  return (
    <div
      className={clsx(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
        isOverlap
          ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
      )}
    >
      {isOverlap ? (
        <XOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      )}
      <div>
        <span className="font-semibold">{isOverlap ? "CHOQUE REAL" : "COLCHÓN AJUSTADO"}</span>{" "}
        <span className="opacity-90">
          ({issue.a.date} · {issue.a.label} {issue.a.start}-{issue.a.end} ↔ {issue.b.label}{" "}
          {issue.b.start}-{issue.b.end}, hueco {issue.gapMin} min)
        </span>
      </div>
    </div>
  );
}
