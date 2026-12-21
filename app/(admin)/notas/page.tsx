"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { Check, Lock, Pin, Plus, Search, Trash2, X } from "lucide-react";
import clsx from "clsx";
import type { NoteDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function NotasPage() {
  const { data: notes = [], mutate } = useSWR<NoteDto[]>("/api/notes", fetcher);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return notes;
    return notes.filter((n) =>
      `${n.title ?? ""} ${n.body}`.toLowerCase().includes(query)
    );
  }, [notes, q]);

  async function handleCreate() {
    if (!body.trim()) return;
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "GLOBAL",
        title: title.trim() || null,
        body,
        pinned,
        isPrivate: true,
      }),
    });
    if (res.ok) {
      setCreating(false);
      setTitle("");
      setBody("");
      setPinned(false);
      mutate();
    }
  }

  async function togglePin(n: NoteDto) {
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: n.id, pinned: !n.pinned }),
    });
    mutate();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
    mutate();
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-4 px-3 pt-3 pb-24">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar..."
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          />
        </div>

        <button
          type="button"
          aria-label="Nueva nota"
          title="Nueva nota"
          onClick={() => setCreating((v) => !v)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
        >
          {creating ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
        </button>
      </div>

      {creating && (
        <div className="space-y-3 rounded-3xl border border-indigo-300 bg-white p-4 dark:border-indigo-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título"
              className="h-12 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              aria-label="Fijar"
              onClick={() => setPinned((v) => !v)}
              className={clsx(
                "flex h-12 w-12 items-center justify-center rounded-2xl cursor-pointer",
                pinned ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800"
              )}
            >
              <Pin className="h-5 w-5" />
            </button>
          </div>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Nota..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex justify-end">
            <button
              type="button"
              aria-label="Guardar nota"
              onClick={handleCreate}
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Check className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((n) => (
          <article
            key={n.id}
            className={clsx(
              "rounded-3xl border p-4 space-y-2",
              n.pinned
                ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {n.isPrivate && <Lock className="h-4 w-4 shrink-0 text-slate-400" />}
                <h2 className="truncate text-base font-bold">{n.title || "Nota"}</h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Fijar nota"
                  onClick={() => togglePin(n)}
                  className={clsx(
                    "flex h-10 w-10 items-center justify-center rounded-xl cursor-pointer",
                    n.pinned ? "text-amber-600" : "text-slate-400"
                  )}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Eliminar nota"
                  onClick={() => handleDelete(n.id)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
              {n.body}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
