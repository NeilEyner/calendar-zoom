"use client";

import { useState, type FormEvent } from "react";
import { Repeat, X } from "lucide-react";
import { ZoomAvailabilityPicker } from "./ZoomAvailabilityPicker";

interface RescheduleModalProps {
  programId: string;
  programLabel: string;
  originalDate: string;
  defaultStart: string;
  defaultEnd: string;
  defaultZoomAccountId: string | null;
  sharedGroupKey?: string | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function RescheduleModal({
  programId,
  programLabel,
  originalDate,
  defaultStart,
  defaultEnd,
  defaultZoomAccountId,
  sharedGroupKey,
  onClose,
  onSuccess,
}: RescheduleModalProps) {
  const [newDate, setNewDate] = useState(originalDate);
  const [startTime, setStartTime] = useState((defaultStart || "19:00").slice(0, 5));
  const [endTime, setEndTime] = useState((defaultEnd || "21:00").slice(0, 5));
  const [zoomAccountId, setZoomAccountId] = useState(defaultZoomAccountId ?? "");
  const [reason, setReason] = useState("");
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e?: FormEvent, confirmOverlap = false) {
    e?.preventDefault();
    if (!newDate || !startTime || !endTime || !reason.trim() || saving) return;
    setSaving(true);
    setConflictMsg(null);
    try {
      const res = await fetch("/api/sessions/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId,
          originalDate,
          newDate,
          newStartTime: startTime,
          newEndTime: endTime,
          newZoomAccountId: zoomAccountId || null,
          reason,
          confirmOverlap,
        }),
      });
      if (res.status === 409) {
        const err = await res.json();
        const first = err.conflicts?.[0];
        setConflictMsg(
          first
            ? `Conflicto Zoom (${err.availability}): ${first.label} (${first.start}-${first.end})`
            : err.error || "Conflicto de horario en la cuenta Zoom seleccionada"
        );
        return;
      }
      if (res.ok) {
        onSuccess(`Reprogramada a ${newDate} (${startTime}-${endTime})`);
        onClose();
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
            <Repeat className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Reprogramar sesión aislada
              </h3>
              <p className="text-xs text-slate-500">
                {programLabel} · Fecha original: {originalDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => submit(e, false)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Nueva fecha</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Hora inicio</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Hora fin</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <ZoomAvailabilityPicker
            value={zoomAccountId}
            onChange={setZoomAccountId}
            dates={newDate ? [newDate] : []}
            from={newDate}
            to={newDate}
            startTime={startTime}
            endTime={endTime}
            excludeProgramId={programId}
            sharedGroupKey={sharedGroupKey}
          />

          <div>
            <label className="mb-1 block text-xs font-medium">Motivo de reprogramación</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej. Feriado / solicitud docente / cruce de horario"
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {conflictMsg && (
            <p className="rounded-xl bg-rose-50 p-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {conflictMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            {conflictMsg ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => submit(undefined, true)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
              >
                Confirmar con solape
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Moviendo..." : "Guardar reprogramación"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
