"use client";

import { useState } from "react";
import useSWR from "swr";
import { Plus, Save, Trash2 } from "lucide-react";
import type { ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function CuentasPage() {
  const { data: accounts = [], mutate } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fixedLink, setFixedLink] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ZoomAccountDto>>({});

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/zoom-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email: email || null,
        fixedLink: fixedLink || null,
        notes: notes || null,
        sortOrder: accounts.length,
      }),
    });
    if (res.ok) {
      setName("");
      setEmail("");
      setFixedLink("");
      setNotes("");
      mutate();
    }
  }

  async function handleSaveEdit(id: string) {
    await fetch("/api/zoom-accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...editForm }),
    });
    setEditingId(null);
    mutate();
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta cuenta Zoom?")) return;
    await fetch(`/api/zoom-accounts?id=${id}`, { method: "DELETE" });
    mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cuentas Zoom</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {accounts.length} cuentas configuradas. Las notas privadas nunca salen en la vista pública.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (ej. zoom19)"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          required
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo (opcional)"
          type="email"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <input
          value={fixedLink}
          onChange={(e) => setFixedLink(e.target.value)}
          placeholder="Enlace fijo (opcional)"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Agregar cuenta</span>
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {accounts.map((acc) => {
          const isEditing = editingId === acc.id;
          return (
            <div
              key={acc.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2"
            >
              {isEditing ? (
                <div className="space-y-2">
                  <input
                    value={editForm.name ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={editForm.email ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    placeholder="Correo"
                    className="w-full rounded-lg border px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={editForm.fixedLink ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, fixedLink: e.target.value })}
                    placeholder="Enlace fijo"
                    className="w-full rounded-lg border px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <textarea
                    rows={2}
                    value={editForm.notes ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    placeholder="Notas / claves (solo admin)"
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border px-2.5 py-1 text-xs dark:border-slate-700 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(acc.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Guardar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white">{acc.name}</h3>
                      <p className="text-xs text-slate-500">{acc.email || "Sin correo"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(acc.id);
                          setEditForm(acc);
                        }}
                        className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(acc.id)}
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {acc.fixedLink && (
                    <p className="truncate text-xs text-indigo-600 dark:text-indigo-400">
                      {acc.fixedLink}
                    </p>
                  )}
                  {acc.notes && (
                    <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                      {acc.notes}
                    </p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
