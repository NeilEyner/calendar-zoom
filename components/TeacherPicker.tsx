"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { ChevronDown, UserCheck, UserPlus } from "lucide-react";
import type { TeacherDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

interface TeacherPickerProps {
  degree?: string | null;
  name: string;
  phone?: string | null;
  onChange: (next: { degree: string; name: string; phone: string }) => void;
  compact?: boolean;
  placeholder?: string;
}

export function TeacherPicker({
  degree = "",
  name,
  phone = "",
  onChange,
  compact = false,
  placeholder = "Seleccionar o escribir docente...",
}: TeacherPickerProps) {
  const { data: teachers = [], mutate } = useSWR<TeacherDto[]>("/api/teachers", fetcher);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newDegree, setNewDegree] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  const filtered = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter((t) =>
      `${t.degree ?? ""} ${t.name} ${t.phone ?? ""}`.toLowerCase().includes(q)
    );
  }, [teachers, name]);

  async function handleQuickCreate() {
    if (!newName.trim()) return;
    setSavingNew(true);
    try {
      const res = await fetch("/api/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          degree: newDegree.trim() || null,
          name: newName.trim(),
          phone: newPhone.trim() || null,
        }),
      });
      if (res.ok) {
        const created: TeacherDto = await res.json();
        await mutate();
        onChange({
          degree: created.degree ?? "",
          name: created.name,
          phone: created.phone ?? "",
        });
        setAdding(false);
        setOpen(false);
        setNewDegree("");
        setNewName("");
        setNewPhone("");
      }
    } finally {
      setSavingNew(false);
    }
  }

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <input
            value={name}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              onChange({ degree: degree ?? "", name: e.target.value, phone: phone ?? "" });
              setOpen(true);
            }}
            placeholder={placeholder}
            className={
              compact
                ? "h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs dark:border-slate-700 dark:bg-slate-900"
                : "h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-sm dark:border-slate-700 dark:bg-slate-950"
            }
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Mostrar lista de docentes"
            onMouseDown={(e) => {
              e.preventDefault();
              setOpen((v) => !v);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          title="Registrar nuevo docente en el directorio"
          onClick={() => setAdding((v) => !v)}
          className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400 cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Nuevo</span>
        </button>
      </div>

      {open && filtered.length > 0 && (
        <div className="absolute left-0 right-0 z-40 max-h-52 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {filtered.slice(0, 30).map((t) => (
            <button
              key={t.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange({
                  degree: t.degree ?? "",
                  name: t.name,
                  phone: t.phone ?? phone ?? "",
                });
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 truncate">
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="truncate">
                  {t.degree ? `${t.degree} ` : ""}
                  {t.name}
                </span>
              </span>
              {t.phone && (
                <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {t.phone}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {adding && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-2.5 dark:border-indigo-900 dark:bg-indigo-950/30 space-y-2">
          <p className="text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
            Registrar docente en directorio
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-4">
            <input
              value={newDegree}
              onChange={(e) => setNewDegree(e.target.value)}
              placeholder="Grado (M.Sc.)"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre completo *"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Teléfono"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-lg px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingNew || !newName.trim()}
              onClick={handleQuickCreate}
              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingNew ? "Guardando..." : "Guardar docente"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
