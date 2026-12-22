"use client";

import { useState } from "react";
import useSWR from "swr";
import { Check, ClipboardPaste, Plus, StickyNote } from "lucide-react";
import clsx from "clsx";
import { IconButton, copyToClipboard, readFromClipboard } from "./IconButton";
import type { NoteDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

/**
 * Franja inferior de apuntes: un toque copia el texto completo del apunte.
 * Los apuntes fijados (pin) en /notas son los que aparecen aquí.
 */
export function QuickNotesDock({
  onNewProgram,
  onToast,
}: {
  onNewProgram?: () => void;
  onToast: (msg: string) => void;
}) {
  const { data: notes = [], mutate } = useSWR<NoteDto[]>("/api/notes", fetcher, {
    revalidateOnFocus: false,
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pinned = (notes ?? []).filter((n) => n.pinned);

  async function copyNote(n: NoteDto) {
    if (!(await copyToClipboard(n.body))) {
      onToast("No se pudo copiar");
      return;
    }
    setCopiedId(n.id);
    onToast(`Copiado: ${n.title || "apunte"}`);
    setTimeout(() => setCopiedId(null), 1200);
  }

  // Un toque: lo que tengas copiado se guarda como apunte fijado
  async function saveClipboardAsNote() {
    const text = await readFromClipboard();
    if (!text) {
      onToast("Copia primero un texto");
      return;
    }
    const firstLine = text.split("\n")[0].trim();
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "GLOBAL",
        title: firstLine.slice(0, 40) || "Apunte",
        body: text,
        pinned: true,
        isPrivate: true,
      }),
    });
    if (res.ok) {
      mutate();
      onToast("Guardado como apunte");
    } else {
      onToast("No se pudo guardar");
    }
  }

  return (
    <nav
      aria-label="Apuntes rápidos"
      className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200 bg-slate-100/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:bottom-24 lg:border-0 lg:bg-transparent lg:backdrop-blur-none lg:dark:bg-transparent"
    >
      <div className="mx-auto flex max-w-[720px] items-center gap-1.5 px-2 py-1.5 lg:max-w-6xl lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white/95 lg:shadow-lg lg:backdrop-blur dark:lg:border-slate-800 dark:lg:bg-slate-900/95">
        <IconButton
          icon={ClipboardPaste}
          tone="sky"
          active
          label="Guardar lo copiado como apunte"
          onClick={saveClipboardAsNote}
        />

        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {pinned.length === 0 ? (
            <span className="px-2 text-xs text-slate-500 dark:text-slate-400">
              Fija apuntes en Notas para copiarlos desde aquí
            </span>
          ) : (
            pinned.map((n) => {
              const copied = copiedId === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  title={`Copiar: ${n.title || "apunte"}`}
                  onClick={() => copyNote(n)}
                  className={clsx(
                    "inline-flex h-11 max-w-[11rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors",
                    copied
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:hover:bg-slate-700"
                  )}
                >
                  {copied && <Check className="h-4 w-4 shrink-0" />}
                  <span className="truncate">{n.title || "Apunte"}</span>
                </button>
              );
            })
          )}
        </div>

        <IconButton icon={StickyNote} tone="amber" label="Abrir Notas (editar apuntes)" href="/notas" internal />
        {onNewProgram && (
          <IconButton icon={Plus} tone="indigo" active label="Nuevo programa" onClick={onNewProgram} />
        )}
      </div>
    </nav>
  );
}
