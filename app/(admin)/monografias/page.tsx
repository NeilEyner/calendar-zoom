"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { AlertTriangle, BookOpen, Pencil } from "lucide-react";
import clsx from "clsx";
import { shortName } from "@/lib/text";
import { EditSheet } from "@/components/EditSheet";
import type { ProgramDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function MonografiasPage() {
  const { data: programs = [], mutate } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const [editing, setEditing] = useState<ProgramDto | null | undefined>(undefined);

  const monografias = useMemo(() => {
    return programs
      .filter((p) => p.status === "MONOGRAFIA")
      .sort((a, b) => {
        if (a.priority === "URGENTE" && b.priority !== "URGENTE") return -1;
        if (a.priority !== "URGENTE" && b.priority === "URGENTE") return 1;
        return (a.code ?? "").localeCompare(b.code ?? "");
      });
  }, [programs]);

  return (
    <div className="mx-auto max-w-[720px] lg:max-w-4xl space-y-4 px-3 pt-4 pb-24">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h1 className="text-xl font-extrabold tracking-tight">Monografías</h1>
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {monografias.length}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {monografias.map((p) => (
          <article
            key={p.id}
            className={clsx(
              "flex items-center justify-between gap-3 rounded-3xl border p-4",
              p.priority === "URGENTE"
                ? "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            )}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                  {shortName(p)}
                </span>
                {p.priority === "URGENTE" && (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </div>
              {p.generalNotes && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {p.generalNotes}
                </p>
              )}
            </div>

            <button
              type="button"
              aria-label="Editar monografía"
              onClick={() => setEditing(p)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Pencil className="h-5 w-5" />
            </button>
          </article>
        ))}
      </div>

      {editing !== undefined && (
        <EditSheet
          program={editing}
          allPrograms={programs}
          accounts={accounts}
          onClose={() => setEditing(undefined)}
          onSaved={() => mutate()}
        />
      )}
    </div>
  );
}
