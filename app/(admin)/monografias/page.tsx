"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  FolderCheck,
  GraduationCap,
  Minus,
  Pencil,
  Plus,
  User,
  Users,
  X,
} from "lucide-react";
import clsx from "clsx";
import { laPazNow } from "@/lib/scheduling";
import { officialName, shortName, whatsappGroupDisplay } from "@/lib/text";
import { EditSheet } from "@/components/EditSheet";
import { FolderModal } from "@/components/FolderModal";
import type { MonographDto, ProgramDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

const MONO_STATUSES: {
  key: MonographDto["monoStatus"];
  label: string;
  short: string;
  chip: string;
}[] = [
  {
    key: "PENDIENTE",
    label: "Pendiente",
    short: "Pendiente",
    chip: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  },
  {
    key: "EN_CURSO",
    label: "En curso",
    short: "En curso",
    chip: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200",
  },
  {
    key: "POR_TERMINAR",
    label: "Por terminar",
    short: "Por terminar",
    chip: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  {
    key: "URGENTE",
    label: "Urgente",
    short: "Urgente",
    chip: "bg-rose-600 text-white",
  },
  {
    key: "ENTREGA_REGISTRADA",
    label: "Entrega registrada",
    short: "Entregada",
    chip: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  {
    key: "CARPETA_CIERRE_LISTA",
    label: "Carpeta cierre lista",
    short: "Cierre listo",
    chip: "bg-emerald-600 text-white",
  },
];

const FOLDER_CHIPS = [
  "CARPETA AZUL GRANDE",
  "CARPETA AZUL",
  "CARPETA ROJA",
  "CARPETA VERDE",
  "CARPETA AMARILLA",
  "CARPETA MANILA",
  "ARCHIVADOR",
];

type FilterTab = "pending" | "urgent" | "intermediate" | "done" | "all";

function dueBadge(dueDate: string | null | undefined, today: string) {
  if (!dueDate) return { text: "Sin fecha", cls: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" };
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = dueDate.split("-").map(Number);
  const diff = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
  if (diff < 0) return { text: `${dueDate} (vencida ${Math.abs(diff)}d)`, cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" };
  if (diff === 0) return { text: `${dueDate} (HOY)`, cls: "bg-rose-600 text-white" };
  if (diff <= 5) return { text: `${dueDate} (en ${diff}d)`, cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" };
  return { text: dueDate, cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300" };
}

export default function MonografiasPage() {
  const today = laPazNow().date;
  const { data: programs = [], mutate } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: monoRows = [], mutate: mutateMonos } = useSWR<MonographDto[]>("/api/monographs", fetcher);

  const [tab, setTab] = useState<FilterTab>("pending");
  const [editingProgram, setEditingProgram] = useState<ProgramDto | null | undefined>(undefined);
  const [folderFor, setFolderFor] = useState<ProgramDto | null>(null);
  const [quickEdit, setQuickEdit] = useState<{
    program: ProgramDto;
    registryNumber: string;
    responsible: string;
    participantCount: number;
    folderColorOrType: string;
    dueDate: string;
    isIntermediate: boolean;
    intermediateLabel: string;
    notes: string;
  } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addProgId, setAddProgId] = useState("");
  const [addIntermediate, setAddIntermediate] = useState(false);

  const monoMap = useMemo(() => new Map(monoRows.map((m) => [m.programId, m])), [monoRows]);

  async function saveMonoPatch(
    programId: string,
    patch: Partial<Omit<MonographDto, "id" | "programId">>
  ) {
    await fetch("/api/monographs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ programId, ...patch }),
    });
    mutateMonos();
  }

  const allItems = useMemo(() => {
    // Incluye programas en estado MONOGRAFIA o cualquier programa que tenga registro en monographs (ej. intermedio de Maestría)
    return programs
      .filter((p) => p.status === "MONOGRAFIA" || monoMap.has(p.id))
      .map((p) => {
        const mono = monoMap.get(p.id);
        const status: MonographDto["monoStatus"] =
          mono?.monoStatus ?? (p.priority === "URGENTE" ? "URGENTE" : "EN_CURSO");
        return { program: p, mono, status };
      })
      .sort((a, b) => {
        const da = a.mono?.dueDate ?? "9999-12-31";
        const db = b.mono?.dueDate ?? "9999-12-31";
        if (da !== db) return da.localeCompare(db);
        if (a.status === "URGENTE" && b.status !== "URGENTE") return -1;
        if (a.status !== "URGENTE" && b.status === "URGENTE") return 1;
        return whatsappGroupDisplay(a.program).localeCompare(whatsappGroupDisplay(b.program));
      });
  }, [programs, monoMap]);

  const filtered = useMemo(() => {
    return allItems.filter((it) => {
      if (tab === "pending") return ["PENDIENTE", "EN_CURSO", "POR_TERMINAR", "URGENTE"].includes(it.status);
      if (tab === "urgent") return it.status === "URGENTE";
      if (tab === "intermediate") return Boolean(it.mono?.isIntermediate || it.program.lifecycle?.hasIntermediate);
      if (tab === "done") return ["ENTREGA_REGISTRADA", "CARPETA_CIERRE_LISTA"].includes(it.status);
      return true;
    });
  }, [allItems, tab]);

  const addablePrograms = useMemo(
    () => programs.filter((p) => p.status !== "MONOGRAFIA" && !monoMap.has(p.id) && p.status !== "FINALIZADO"),
    [programs, monoMap]
  );

  function openQuickEdit(p: ProgramDto, mono?: MonographDto) {
    setQuickEdit({
      program: p,
      registryNumber: mono?.registryNumber != null ? String(mono.registryNumber) : "",
      responsible: mono?.responsible ?? p.coordinatorName ?? "",
      participantCount: mono?.participantCount ?? p.lifecycle?.moodleListCount ?? 0,
      folderColorOrType: mono?.folderColorOrType ?? "",
      dueDate: mono?.dueDate ?? "",
      isIntermediate: Boolean(mono?.isIntermediate ?? p.lifecycle?.hasIntermediate),
      intermediateLabel:
        mono?.intermediateLabel ??
        (p.lifecycle?.intermediateUntilModule
          ? `Intermedio hasta Mód ${p.lifecycle.intermediateUntilModule}`
          : ""),
      notes: mono?.notes ?? p.generalNotes ?? "",
    });
  }

  return (
    <div className="mx-auto max-w-[720px] lg:max-w-5xl space-y-4 px-3 pt-4 pb-24">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h1 className="text-xl font-extrabold tracking-tight">Monografías y Cierres</h1>
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {filtered.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddProgId(addablePrograms[0]?.id ?? "");
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Agregar / Intermedio</span>
        </button>
      </div>

      {/* Pestañas de filtro */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["pending", "Pendientes"],
            ["urgent", "Urgentes"],
            ["intermediate", "Intermedios (Maestría)"],
            ["done", "Listas / Entregadas"],
            ["all", "Todas"],
          ] as [FilterTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={clsx(
              "rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
              tab === k
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tarjetas ordenadas por fecha de entrega */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500 dark:border-slate-700">
          No hay monografías en esta vista.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map(({ program: p, mono, status }) => {
            const due = dueBadge(mono?.dueDate, today);
            const waLabel = whatsappGroupDisplay(p);
            const short = shortName(p);
            const participants = mono?.participantCount ?? p.lifecycle?.moodleListCount;
            const isInter = Boolean(mono?.isIntermediate || p.lifecycle?.hasIntermediate);

            return (
              <article
                key={p.id}
                className={clsx(
                  "flex flex-col justify-between gap-3 rounded-3xl border p-4 shadow-xs transition-all",
                  status === "URGENTE"
                    ? "border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30"
                    : status === "CARPETA_CIERRE_LISTA"
                      ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                      : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                )}
              >
                <div className="space-y-2.5">
                  {/* Encabezado */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {mono?.registryNumber != null && (
                          <span className="rounded-lg bg-slate-900 px-2 py-0.5 font-mono text-xs font-extrabold text-white dark:bg-white dark:text-slate-900">
                            #{mono.registryNumber}
                          </span>
                        )}
                        {isInter && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                            <GraduationCap className="h-3 w-3" />
                            INTERMEDIO
                          </span>
                        )}
                        {status === "URGENTE" && (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <Link
                          href={`/programas/${p.id}`}
                          className="block text-sm font-extrabold leading-snug text-slate-900 hover:underline dark:text-white"
                        >
                          {officialName(p)}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {short && <span>{short}</span>}
                          {waLabel && waLabel !== short && <span>· {waLabel}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        title="Carpeta y actas"
                        aria-label="Carpeta y actas"
                        onClick={() => setFolderFor(p)}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <FolderCheck className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Editar datos de monografía"
                        aria-label="Editar datos de monografía"
                        onClick={() => openQuickEdit(p, mono)}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Badges de información clave */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className={clsx("inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono font-bold", due.cls)}>
                      <Calendar className="h-3.5 w-3.5" />
                      {due.text}
                    </span>

                    {mono?.responsible && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        {mono.responsible}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <button
                        type="button"
                        aria-label="Restar participante"
                        onClick={() =>
                          saveMonoPatch(p.id, {
                            participantCount: Math.max(0, (participants ?? 0) - 1),
                          })
                        }
                        className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span>{participants ?? "—"}</span>
                      <button
                        type="button"
                        aria-label="Sumar participante"
                        onClick={() =>
                          saveMonoPatch(p.id, {
                            participantCount: (participants ?? 0) + 1,
                          })
                        }
                        className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </span>

                    {mono?.folderColorOrType && (
                      <span className="rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
                        {mono.folderColorOrType}
                      </span>
                    )}
                  </div>

                  {(mono?.intermediateLabel || mono?.notes || p.generalNotes) && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {mono?.intermediateLabel ? `${mono.intermediateLabel} · ` : ""}
                      {mono?.notes || p.generalNotes}
                    </p>
                  )}
                </div>

                {/* Selector de estado en 1 clic */}
                <div className="flex flex-wrap gap-1 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  {MONO_STATUSES.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => saveMonoPatch(p.id, { monoStatus: st.key })}
                      className={clsx(
                        "rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer",
                        status === st.key
                          ? clsx(st.chip, "ring-2 ring-slate-900 dark:ring-white")
                          : "bg-slate-100/70 text-slate-500 hover:bg-slate-200 dark:bg-slate-800/60 dark:text-slate-400"
                      )}
                    >
                      {st.short}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal rápido con chips (sin escribir tanto) */}
      {quickEdit && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setQuickEdit(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[90vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">{whatsappGroupDisplay(quickEdit.program)}</h3>
                <p className="text-xs text-slate-500">{shortName(quickEdit.program)}</p>
              </div>
              <button
                type="button"
                onClick={() => setQuickEdit(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">N° Registro</label>
                <input
                  type="number"
                  value={quickEdit.registryNumber}
                  onChange={(e) => setQuickEdit({ ...quickEdit, registryNumber: e.target.value })}
                  placeholder="56"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Fecha entrega</label>
                <input
                  type="date"
                  value={quickEdit.dueDate}
                  onChange={(e) => setQuickEdit({ ...quickEdit, dueDate: e.target.value })}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Participantes</label>
                <input
                  type="number"
                  value={quickEdit.participantCount}
                  onChange={(e) =>
                    setQuickEdit({ ...quickEdit, participantCount: Number(e.target.value) || 0 })
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">Responsable</label>
              <input
                value={quickEdit.responsible}
                onChange={(e) => setQuickEdit({ ...quickEdit, responsible: e.target.value })}
                placeholder="Ej. BARBARA"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold text-slate-500">
                Carpeta física (1 clic o escribe)
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {FOLDER_CHIPS.map((fc) => (
                  <button
                    key={fc}
                    type="button"
                    onClick={() => setQuickEdit({ ...quickEdit, folderColorOrType: fc })}
                    className={clsx(
                      "rounded-xl px-2.5 py-1 text-[11px] font-bold cursor-pointer",
                      quickEdit.folderColorOrType === fc
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {fc}
                  </button>
                ))}
              </div>
              <input
                value={quickEdit.folderColorOrType}
                onChange={(e) => setQuickEdit({ ...quickEdit, folderColorOrType: e.target.value })}
                placeholder="CARPETA AZUL GRANDE..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-violet-50/70 p-3 dark:bg-violet-950/30">
              <label className="flex items-center gap-2 text-xs font-bold text-violet-900 dark:text-violet-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quickEdit.isIntermediate}
                  onChange={(e) => setQuickEdit({ ...quickEdit, isIntermediate: e.target.checked })}
                />
                <span>Maestría: Diplomado intermedio</span>
              </label>
              {quickEdit.isIntermediate && (
                <input
                  value={quickEdit.intermediateLabel}
                  onChange={(e) => setQuickEdit({ ...quickEdit, intermediateLabel: e.target.value })}
                  placeholder="Hasta Mód 6..."
                  className="w-36 rounded-lg border border-violet-200 bg-white px-2 py-1 text-xs dark:border-violet-800 dark:bg-slate-900"
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">Observaciones</label>
              <textarea
                rows={2}
                value={quickEdit.notes}
                onChange={(e) => setQuickEdit({ ...quickEdit, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  const p = quickEdit.program;
                  setQuickEdit(null);
                  setEditingProgram(p);
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Abrir ficha completa
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveMonoPatch(quickEdit.program.id, {
                    registryNumber: quickEdit.registryNumber ? Number(quickEdit.registryNumber) : null,
                    responsible: quickEdit.responsible || null,
                    participantCount: quickEdit.participantCount || null,
                    folderColorOrType: quickEdit.folderColorOrType || null,
                    dueDate: quickEdit.dueDate || null,
                    isIntermediate: quickEdit.isIntermediate,
                    intermediateLabel: quickEdit.intermediateLabel || null,
                    notes: quickEdit.notes || null,
                  });
                  setQuickEdit(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal agregar programa / intermedio */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Agregar a Monografías</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <select
              value={addProgId}
              onChange={(e) => setAddProgId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {addablePrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {whatsappGroupDisplay(p)} ({shortName(p)})
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={addIntermediate}
                onChange={(e) => setAddIntermediate(e.target.checked)}
              />
              <span>Es diplomado intermedio de Maestría</span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold dark:border-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!addProgId}
                onClick={async () => {
                  await saveMonoPatch(addProgId, {
                    monoStatus: "EN_CURSO",
                    isIntermediate: addIntermediate,
                  });
                  setAddOpen(false);
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {folderFor && (
        <FolderModal
          programId={folderFor.id}
          programLabel={whatsappGroupDisplay(folderFor)}
          onClose={() => setFolderFor(null)}
        />
      )}

      {editingProgram !== undefined && (
        <EditSheet
          program={editingProgram}
          allPrograms={programs}
          accounts={accounts}
          onClose={() => setEditingProgram(undefined)}
          onSaved={() => mutate()}
        />
      )}
    </div>
  );
}
