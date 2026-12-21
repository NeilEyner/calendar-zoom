"use client";

import { useState } from "react";
import useSWR from "swr";
import { Lock, Pin, Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import type { NoteDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function NotasPage() {
  const { data: notes = [], mutate } = useSWR<NoteDto[]>("/api/notes", fetcher);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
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
      setTitle("");
      setBody("");
      setPinned(false);
      mutate();
    }
  }

  async function togglePin(note: NoteDto) {
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: note.id, pinned: !note.pinned }),
    });
    mutate();
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta nota?")) return;
    await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
    mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notas rápidas y fijadas</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Códigos de acceso, directorio de trámites y apuntes privados (nunca visibles en vista pública).
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título (opcional)"
            className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            <span>Fijar arriba</span>
          </label>
        </div>

        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Escribe una nota rápida..."
          required
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Guardar nota</span>
          </button>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {notes.map((n) => (
          <article
            key={n.id}
            className={clsx(
              "rounded-2xl border p-4 space-y-2",
              n.pinned
                ? "border-amber-300 bg-amber-50/50 dark:border-amber-800/70 dark:bg-amber-950/20"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {n.isPrivate && (
                  <span title="Privada (solo admin)">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  </span>
                )}
                <h3 className="font-bold text-sm">{n.title || "Nota rápida"}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => togglePin(n)}
                  title={n.pinned ? "Desfijar" : "Fijar"}
                  className={clsx(
                    "rounded-lg p-1 cursor-pointer",
                    n.pinned ? "text-amber-600" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="rounded-lg p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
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
