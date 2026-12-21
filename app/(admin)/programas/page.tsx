"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Plus, Search, Star, X } from "lucide-react";
import clsx from "clsx";
import { checkCandidate, expandPrograms, laPazNow, mondayOf, addDays, type Issue } from "@/lib/scheduling";
import { shortName } from "@/lib/text";
import { ConflictBadge } from "@/components/ConflictBadge";
import { FlagDot } from "@/components/FlagDot";
import type { ProgramDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));
const DAYS = [
  { n: 1, label: "Lun" },
  { n: 2, label: "Mar" },
  { n: 3, label: "Mié" },
  { n: 4, label: "Jue" },
  { n: 5, label: "Vie" },
  { n: 6, label: "Sáb" },
  { n: 7, label: "Dom" },
];

export default function ProgramasPage() {
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreate, setShowCreate] = useState(false);

  const { data: programs = [], mutate } = useSWR<ProgramDto[]>(
    `/api/programs${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
    fetcher
  );
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return programs;
    return programs.filter((p) => p.status === statusFilter);
  }, [programs, statusFilter]);

  // Estado formulario crear
  const [code, setCode] = useState("");
  const [versionRaw, setVersionRaw] = useState("");
  const [fullName, setFullName] = useState("");
  const [modality, setModality] = useState("VIRTUAL");
  const [teacherName, setTeacherName] = useState("");
  const [zoomAccountId, setZoomAccountId] = useState("");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([6]);
  const [startTime, setStartTime] = useState("19:00");
  const [endTime, setEndTime] = useState("21:00");
  const [totalSessions, setTotalSessions] = useState(4);
  const [pendingIssues, setPendingIssues] = useState<Issue[] | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleDay(d: number) {
    setDaysOfWeek((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  }

  async function submitCreate(force = false) {
    if (!force && zoomAccountId && daysOfWeek.length > 0 && startTime && endTime) {
      const from = mondayOf(laPazNow().date);
      const to = addDays(from, 13);
      const existing = expandPrograms(programs, from, to);
      const candidateSlots = expandPrograms(
        [
          {
            id: "new-candidate",
            code,
            versionRaw,
            zoomAccountId,
            daysOfWeek,
            startTime,
            endTime,
            status: "ACTIVO",
            occupiesZoom: true,
          },
        ],
        from,
        to
      );
      const found: Issue[] = [];
      for (const c of candidateSlots) {
        found.push(...checkCandidate(c, existing, 15));
      }
      if (found.length > 0) {
        setPendingIssues(found);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          versionRaw,
          fullName,
          modality,
          teacherName,
          zoomAccountId: zoomAccountId || null,
          daysOfWeek,
          startTime,
          endTime,
          totalSessions,
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setPendingIssues(null);
        setCode("");
        setVersionRaw("");
        setFullName("");
        setTeacherName("");
        mutate();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Programas</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} programas · Búsqueda inteligente romano/arábigo (ej. &quot;11&quot; o &quot;XI&quot;)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo programa</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar sigla, versión (XI / 11), docente..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="ALL">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="POR_TERMINAR">Por terminar</option>
          <option value="MONOGRAFIA">Monografía</option>
          <option value="PAUSADO">Pausado</option>
          <option value="FINALIZADO">Finalizado</option>
        </select>
      </div>

      <div className="grid gap-3">
        {filtered.map((p) => {
          const acc = p.zoomAccountId ? accMap.get(p.zoomAccountId) : undefined;
          const dayLabels = p.daysOfWeek
            .map((d) => DAYS.find((x) => x.n === d)?.label ?? d)
            .join(", ");
          return (
            <Link
              key={p.id}
              href={`/programas/${p.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-indigo-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
            >
              <div className="flex items-center gap-3">
                <FlagDot value={p.flagColor} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {shortName(p)}
                    </span>
                    {p.starred && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {p.status}
                    </span>
                    {p.pendingTeacherUpdate && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        Actualizar docente
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {p.teacherName || "Sin docente"} · MOD {p.currentModule ?? "—"} SES{" "}
                    {p.currentSession ?? "—"}/{p.totalSessions}
                  </p>
                </div>
              </div>

              <div className="text-right text-xs">
                <div className="font-medium text-slate-800 dark:text-slate-200">
                  {dayLabels || "Sin días"} ·{" "}
                  {p.startTime && p.endTime
                    ? `${p.startTime.slice(0, 5)}–${p.endTime.slice(0, 5)}`
                    : "Sin horario"}
                </div>
                <div className="text-indigo-600 dark:text-indigo-400">
                  {acc?.name ?? "Sin Zoom"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Modal crear programa */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Nuevo programa</h2>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setPendingIssues(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Sigla</label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="DEDEM"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Versión</label>
                <input
                  value={versionRaw}
                  onChange={(e) => setVersionRaw(e.target.value)}
                  placeholder="XI o 11"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Modalidad</label>
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="VIRTUAL">VIRTUAL</option>
                  <option value="ESCOLARIZADO">ESCOLARIZADO</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Nombre completo</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="DIPLOMADO EN..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Docente</label>
                <input
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Cuenta Zoom</label>
                <select
                  value={zoomAccountId}
                  onChange={(e) => setZoomAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Sin asignar</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Días</label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => (
                  <button
                    key={d.n}
                    type="button"
                    onClick={() => toggleDay(d.n)}
                    className={clsx(
                      "rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer",
                      daysOfWeek.includes(d.n)
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Inicio</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Fin</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Sesiones/mód</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={totalSessions}
                  onChange={(e) => setTotalSessions(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {pendingIssues && pendingIssues.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Se detectaron conflictos de horario con esta configuración:
                </p>
                {pendingIssues.slice(0, 4).map((iss, idx) => (
                  <ConflictBadge key={idx} issue={iss} />
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setPendingIssues(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              {pendingIssues ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitCreate(true)}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                >
                  Confirmar y guardar de todas formas
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || !code.trim()}
                  onClick={() => submitCreate(false)}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Guardando..." : "Guardar programa"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
