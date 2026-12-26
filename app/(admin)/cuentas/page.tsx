"use client";

import { useState } from "react";
import useSWR from "swr";
import { CalendarClock, Plus, Save, Trash2 } from "lucide-react";
import type { ZoomAccountDto, ZoomMeetingDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function CuentasPage() {
  const { data: accounts = [], mutate } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: meetings = [], mutate: mutateMeetings } = useSWR<ZoomMeetingDto[]>("/api/zoom-meetings", fetcher);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fixedLink, setFixedLink] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ZoomAccountDto>>({});

  // Reuniones / trámites Zoom
  const [mAccId, setMAccId] = useState("");
  const [mTitle, setMTitle] = useState("");
  const [mType, setMType] = useState<ZoomMeetingDto["meetingType"]>("REUNION");
  const [mDate, setMDate] = useState("");
  const [mStart, setMStart] = useState("15:00");
  const [mEnd, setMEnd] = useState("16:30");

  async function handleCreateMeeting(e: React.FormEvent) {
    e.preventDefault();
    if (!mAccId || !mTitle.trim() || !mDate) return;
    const res = await fetch("/api/zoom-meetings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoomAccountId: mAccId,
        title: mTitle,
        meetingType: mType,
        date: mDate,
        startTime: mStart,
        endTime: mEnd,
      }),
    });
    if (res.ok) {
      setMTitle("");
      mutateMeetings();
    }
  }

  async function handleDeleteMeeting(id: string) {
    await fetch(`/api/zoom-meetings?id=${id}`, { method: "DELETE" });
    mutateMeetings();
  }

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
                  <select
                    value={editForm.status ?? "ACTIVA"}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as ZoomAccountDto["status"] })}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="ACTIVA">Activa</option>
                    <option value="INACTIVA">Inactiva</option>
                    <option value="BLOQUEADA">Bloqueada</option>
                  </select>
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
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-white">{acc.name}</h3>
                        {acc.status !== "ACTIVA" && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {acc.status}
                          </span>
                        )}
                      </div>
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

      {/* Panel de reuniones y trámites Zoom (separado de clases, integrado a disponibilidad) */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold">Reuniones y Trámites Zoom</h2>
        </div>
        <form onSubmit={handleCreateMeeting} className="grid gap-2 sm:grid-cols-6">
          <select
            value={mAccId}
            onChange={(e) => setMAccId(e.target.value)}
            required
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Cuenta Zoom...</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <input
            value={mTitle}
            onChange={(e) => setMTitle(e.target.value)}
            placeholder="Título (Defensa / Trámite)"
            required
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
          />
          <select
            value={mType}
            onChange={(e) => setMType(e.target.value as ZoomMeetingDto["meetingType"])}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="REUNION">Reunión</option>
            <option value="TRAMITE">Trámite</option>
            <option value="DEFENSA">Defensa</option>
            <option value="BLOQUEO">Bloqueo</option>
          </select>
          <input
            type="date"
            value={mDate}
            onChange={(e) => setMDate(e.target.value)}
            required
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex gap-1">
            <input type="time" value={mStart} onChange={(e) => setMStart(e.target.value)} className="w-full rounded-xl border border-slate-200 px-1.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input type="time" value={mEnd} onChange={(e) => setMEnd(e.target.value)} className="w-full rounded-xl border border-slate-200 px-1.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <button type="submit" className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="space-y-1.5">
          {meetings.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
              <div>
                <span className="font-semibold">{m.title}</span>
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">{m.meetingType}</span>
                <span className="ml-2 text-slate-500">
                  {accounts.find((a) => a.id === m.zoomAccountId)?.name ?? "Zoom"} · {m.date} {m.startTime.slice(0, 5)}-{m.endTime.slice(0, 5)}
                </span>
              </div>
              <button type="button" onClick={() => handleDeleteMeeting(m.id)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
