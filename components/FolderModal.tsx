"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { Download, FolderCheck, X } from "lucide-react";
import type { FolderMovementDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

const MILESTONE_LABELS: Record<FolderMovementDto["milestone"], string> = {
  APERTURA_ACTA: "Apertura de acta",
  RECEPCION_PARTICIPANTES: "Recepción de participantes",
  RETIRO_CIERRE: "Retiro / cierre de carpeta",
};

interface FolderModalProps {
  programId: string;
  programLabel: string;
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

export function FolderModal({ programId, programLabel, onClose, onSaved }: FolderModalProps) {
  const { data: movements = [], mutate } = useSWR<FolderMovementDto[]>(
    `/api/folder-movements?programId=${programId}`,
    fetcher
  );
  const [milestone, setMilestone] = useState<FolderMovementDto["milestone"]>("APERTURA_ACTA");
  const [responsible, setResponsible] = useState("");
  const [destinationArea, setDestinationArea] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!responsible.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/folder-movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId,
          milestone,
          responsible,
          destinationArea: destinationArea || null,
          notes: notes || null,
        }),
      });
      if (res.ok) {
        setResponsible("");
        setDestinationArea("");
        setNotes("");
        mutate();
        onSaved?.(`Registrado: ${MILESTONE_LABELS[milestone]}`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderCheck className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Carpeta y Actas
              </h3>
              <p className="text-xs text-slate-500">{programLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/programs/${programId}/export`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Tipo de movimiento</label>
            <select
              value={milestone}
              onChange={(e) => setMilestone(e.target.value as FolderMovementDto["milestone"])}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="APERTURA_ACTA">1. Apertura de acta (entrega de acta)</option>
              <option value="RECEPCION_PARTICIPANTES">2. Recepción de carpeta física</option>
              <option value="RETIRO_CIERRE">3. Retiro / salida / cierre de carpeta</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                {milestone === "RETIRO_CIERRE" ? "Quién retira la carpeta" : "Quién entrega"}
              </label>
              <input
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                placeholder="Nombre completo"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {milestone === "RETIRO_CIERRE" ? "Destino / Área" : "Observaciones"}
              </label>
              {milestone === "RETIRO_CIERRE" ? (
                <input
                  value={destinationArea}
                  onChange={(e) => setDestinationArea(e.target.value)}
                  placeholder="Ej. Archivo / Jefatura / Titulación"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              ) : (
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Detalles opcionales"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              )}
            </div>
          </div>

          {milestone === "RETIRO_CIERRE" && (
            <div>
              <label className="mb-1 block text-xs font-medium">Observaciones</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalles opcionales"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Registrar movimiento"}
            </button>
          </div>
        </form>

        <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500">Historial de movimientos ({movements.length})</p>
          {movements.length === 0 && (
            <p className="text-xs text-slate-400">Sin movimientos registrados aún.</p>
          )}
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {movements.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
              >
                <div>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {MILESTONE_LABELS[m.milestone]}
                  </span>
                  <span className="ml-2 font-medium">{m.responsible}</span>
                  {m.destinationArea && <span className="ml-2 text-slate-500">→ {m.destinationArea}</span>}
                  {m.notes && <span className="ml-2 text-slate-400">({m.notes})</span>}
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {new Date(m.occurredAt).toLocaleString("es-BO")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
