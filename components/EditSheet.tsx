"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Minus, Phone, Plus, X } from "lucide-react";
import clsx from "clsx";
import {
  addDays,
  checkCandidate,
  expandPrograms,
  laPazNow,
  mondayOf,
  type Issue,
} from "@/lib/scheduling";
import { shortZoomName } from "@/lib/ui-format";
import { TeacherPicker } from "./TeacherPicker";
import type { ProgramDto, ZoomAccountDto } from "@/lib/types";

const DAY_CHIPS = [
  { n: 1, label: "L" },
  { n: 2, label: "M" },
  { n: 3, label: "X" },
  { n: 4, label: "J" },
  { n: 5, label: "V" },
  { n: 6, label: "S" },
  { n: 7, label: "D" },
];

const TIME_PRESETS: [string, string][] = [
  ["08:00", "12:00"],
  ["14:00", "18:00"],
  ["18:00", "20:00"],
  ["18:30", "22:00"],
  ["19:00", "21:00"],
  ["19:00", "22:00"],
  ["20:00", "22:00"],
];

const FLAG_DOTS: { value: ProgramDto["flagColor"]; bg: string; label: string }[] = [
  { value: "VERDE", bg: "bg-emerald-500", label: "Verde" },
  { value: "AMARILLO", bg: "bg-amber-400", label: "Amarillo" },
  { value: "NARANJA", bg: "bg-orange-500", label: "Naranja" },
  { value: "ROJO", bg: "bg-rose-500", label: "Rojo" },
];

const STATUSES: ProgramDto["status"][] = [
  "ACTIVO",
  "POR_TERMINAR",
  "MONOGRAFIA",
  "PAUSADO",
  "FINALIZADO",
];

interface EditSheetProps {
  program: ProgramDto | null;
  allPrograms: ProgramDto[];
  accounts: ZoomAccountDto[];
  minBuffer?: number;
  onClose: () => void;
  onSaved: () => void;
}

export function EditSheet({
  program,
  allPrograms,
  accounts,
  minBuffer = 15,
  onClose,
  onSaved,
}: EditSheetProps) {
  const [code, setCode] = useState(program?.code ?? "");
  const [fullName, setFullName] = useState(program?.fullName ?? "");
  const [versionRaw, setVersionRaw] = useState(program?.versionRaw ?? "");
  const [modality, setModality] = useState(program?.modality ?? "VIRTUAL");
  const [whatsappGroupName, setWhatsappGroupName] = useState(program?.whatsappGroupName ?? "");
  const [teacherDegree, setTeacherDegree] = useState(program?.teacherDegree ?? "");
  const [teacherName, setTeacherName] = useState(program?.teacherName ?? "");
  const [teacherPhone, setTeacherPhone] = useState(program?.teacherPhone ?? "");
  const [pendingTeacherUpdate, setPendingTeacherUpdate] = useState<boolean>(
    program?.pendingTeacherUpdate ?? false
  );
  const [isCoordinator, setIsCoordinator] = useState<boolean>(program?.isCoordinator ?? false);
  const [coordinatorName, setCoordinatorName] = useState(program?.coordinatorName ?? "");
  const [contactPhone, setContactPhone] = useState(program?.contactPhone ?? "");
  const [zoomAccountId, setZoomAccountId] = useState<string | null>(program?.zoomAccountId ?? null);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(program?.daysOfWeek ?? [6]);
  const [startTime, setStartTime] = useState(program?.startTime?.slice(0, 5) ?? "19:00");
  const [endTime, setEndTime] = useState(program?.endTime?.slice(0, 5) ?? "21:00");
  const [currentModule, setCurrentModule] = useState<number>(program?.currentModule ?? 1);
  const [currentSession, setCurrentSession] = useState<number>(program?.currentSession ?? 1);
  const [totalSessions, setTotalSessions] = useState<number>(program?.totalSessions ?? 4);
  const [totalModules, setTotalModules] = useState<string>(
    program?.totalModules ? String(program.totalModules) : ""
  );
  const [flagColor, setFlagColor] = useState<ProgramDto["flagColor"]>(program?.flagColor ?? null);
  const [status, setStatus] = useState<ProgramDto["status"]>(program?.status ?? "ACTIVO");
  const [savedZoomLink, setSavedZoomLink] = useState(program?.savedZoomLink ?? "");
  const [generalNotes, setGeneralNotes] = useState(program?.generalNotes ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const rangeFrom = useMemo(() => mondayOf(laPazNow().date), []);
  const rangeTo = useMemo(() => addDays(rangeFrom, 13), [rangeFrom]);
  const existingSlots = useMemo(
    () => expandPrograms(allPrograms, rangeFrom, rangeTo),
    [allPrograms, rangeFrom, rangeTo]
  );

  // Disponibilidad por cuenta para el horario elegido
  const accountAvailability = useMemo(() => {
    const map = new Map<string, "free" | "tight" | "overlap">();
    for (const acc of accounts) {
      if (daysOfWeek.length === 0 || !startTime || !endTime) {
        map.set(acc.id, "free");
        continue;
      }
      const candidates = expandPrograms(
        [
          {
            id: program?.id ?? "candidate",
            code: code || "NUEVO",
            versionRaw,
            zoomAccountId: acc.id,
            daysOfWeek,
            startTime,
            endTime,
            status,
            occupiesZoom: true,
            sharedGroupKey: program?.sharedGroupKey,
          },
        ],
        rangeFrom,
        rangeTo
      );
      let worst: "free" | "tight" | "overlap" = "free";
      for (const c of candidates) {
        const iss = checkCandidate(c, existingSlots, minBuffer);
        if (iss.some((i) => i.type === "OVERLAP")) {
          worst = "overlap";
          break;
        }
        if (iss.length > 0) worst = "tight";
      }
      map.set(acc.id, worst);
    }
    return map;
  }, [accounts, daysOfWeek, startTime, endTime, program, code, versionRaw, status, rangeFrom, rangeTo, existingSlots, minBuffer]);

  // Conflictos en vivo para la cuenta seleccionada
  const liveIssues: Issue[] = useMemo(() => {
    if (!zoomAccountId || daysOfWeek.length === 0 || !startTime || !endTime) return [];
    const candidates = expandPrograms(
      [
        {
          id: program?.id ?? "candidate",
          code: code || "NUEVO",
          versionRaw,
          zoomAccountId,
          daysOfWeek,
          startTime,
          endTime,
          status,
          occupiesZoom: true,
          sharedGroupKey: program?.sharedGroupKey,
        },
      ],
      rangeFrom,
      rangeTo
    );
    const out: Issue[] = [];
    for (const c of candidates) {
      out.push(...checkCandidate(c, existingSlots, minBuffer));
    }
    return out;
  }, [zoomAccountId, daysOfWeek, startTime, endTime, program, code, versionRaw, status, rangeFrom, rangeTo, existingSlots, minBuffer]);

  function toggleDay(d: number) {
    setDaysOfWeek((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  }

  async function handleSave() {
    if (!code.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const parsedTotalMods = totalModules.trim() ? Math.max(1, Number(totalModules)) : null;
      const cleanTeacher = teacherName.trim() || null;
      const payload = {
        code: code.trim().toUpperCase(),
        fullName: fullName.trim() || null,
        versionRaw: versionRaw.trim() || null,
        modality: modality.trim().toUpperCase() || null,
        whatsappGroupName: whatsappGroupName.trim() || null,
        teacherDegree: teacherDegree.trim() || null,
        teacherName: cleanTeacher,
        teacherPhone: teacherPhone.trim() || null,
        pendingTeacherUpdate: cleanTeacher ? false : pendingTeacherUpdate,
        isCoordinator,
        coordinatorName: coordinatorName.trim() || null,
        contactPhone: contactPhone.trim() || null,
        zoomAccountId,
        daysOfWeek,
        startTime: startTime || null,
        endTime: endTime || null,
        currentModule,
        currentSession,
        totalSessions,
        totalModules: parsedTotalMods && !Number.isNaN(parsedTotalMods) ? parsedTotalMods : null,
        flagColor,
        status,
        savedZoomLink: savedZoomLink.trim() || null,
        generalNotes: generalNotes.trim() || null,
        occupiesZoom: status === "MONOGRAFIA" ? false : Boolean(zoomAccountId),
      };

      const res = program
        ? await fetch(`/api/programs/${program.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/programs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (res.ok) {
        onSaved();
        onClose();
      } else {
        const err = await res.json().catch(() => null);
        setErrorMsg(err?.error || "No se pudo guardar");
      }
    } finally {
      setSaving(false);
    }
  }

  const hasOverlap = liveIssues.some((i) => i.type === "OVERLAP");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={clsx(
          "w-full max-w-lg rounded-t-3xl sm:rounded-3xl border-2 bg-white p-5 shadow-2xl dark:bg-slate-900 max-h-[90vh] overflow-y-auto space-y-4",
          hasOverlap
            ? "border-rose-500"
            : liveIssues.length > 0
              ? "border-orange-400"
              : "border-slate-200 dark:border-slate-800"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera: Cancelar / Guardar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Cancelar"
            title="Cancelar"
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>

          <div className="min-w-0 flex-1 px-2 text-center">
            <span className="block truncate text-sm font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
              {program ? `${code} ${versionRaw}` : "Nuevo programa"}
            </span>
            {fullName && (
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                {fullName}
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label="Guardar"
            title="Guardar"
            disabled={saving || !code.trim()}
            onClick={handleSave}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            <Check className="h-6 w-6" />
          </button>
        </div>

        {/* Identificación del programa */}
        <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Sigla</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="DEDEM"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-bold uppercase dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Versión</label>
              <input
                value={versionRaw}
                onChange={(e) => setVersionRaw(e.target.value)}
                placeholder="XI"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-bold uppercase dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Modalidad</label>
              <select
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="VIRTUAL">VIRTUAL</option>
                <option value="ESCOLARIZADO">ESCOLARIZADO</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
              Nombre completo del programa
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="DIPLOMADO EN..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
              Nombre del grupo WhatsApp (exacto para título Zoom)
            </label>
            <input
              value={whatsappGroupName}
              onChange={(e) => setWhatsappGroupName(e.target.value)}
              placeholder="Nombre exacto del grupo WhatsApp"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 items-center pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isCoordinator}
                onChange={(e) => setIsCoordinator(e.target.checked)}
              />
              <span>Coordinación [COR]</span>
            </label>
            {isCoordinator && (
              <input
                value={coordinatorName}
                onChange={(e) => setCoordinatorName(e.target.value)}
                placeholder="Nombre coordinador"
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            )}
          </div>
        </div>

        {/* Días */}
        <div className="flex justify-between gap-1">
          {DAY_CHIPS.map((d) => (
            <button
              key={d.n}
              type="button"
              onClick={() => toggleDay(d.n)}
              className={clsx(
                "flex h-12 flex-1 items-center justify-center rounded-2xl text-sm font-bold transition-colors cursor-pointer",
                daysOfWeek.includes(d.n)
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Hora + presets rápidos */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">Mód.Tot</span>
            <input
              type="number"
              min={1}
              max={30}
              value={totalModules}
              onChange={(e) => setTotalModules(e.target.value)}
              placeholder="—"
              title="Total de módulos (para pasar automático a Monografía)"
              className="h-10 w-14 rounded-xl border border-slate-200 bg-slate-50 text-center font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="time"
              step={900}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="h-12 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="font-bold text-slate-400">–</span>
            <input
              type="time"
              step={900}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="h-12 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TIME_PRESETS.map(([s, e]) => (
              <button
                key={`${s}-${e}`}
                type="button"
                onClick={() => {
                  setStartTime(s);
                  setEndTime(e);
                }}
                className={clsx(
                  "rounded-xl px-2.5 py-1.5 font-mono text-xs font-semibold cursor-pointer",
                  startTime === s && endTime === e
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                {s.replace(":00", "")}–{e.replace(":00", "")}
              </button>
            ))}
          </div>
        </div>

        {/* Cuadrícula de cuentas Zoom (verde libre / rojo ocupado) */}
        <div className="grid grid-cols-4 gap-1.5">
          {accounts.map((acc) => {
            const avail = accountAvailability.get(acc.id) ?? "free";
            const selected = zoomAccountId === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setZoomAccountId(selected ? null : acc.id)}
                className={clsx(
                  "flex h-12 items-center justify-center rounded-xl font-mono text-xs font-bold transition-all cursor-pointer",
                  selected && "ring-2 ring-slate-900 dark:ring-white",
                  avail === "overlap"
                    ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                    : avail === "tight"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                )}
              >
                {shortZoomName(acc.name)}
              </button>
            );
          })}
        </div>

        {/* Alerta de conflicto en vivo */}
        {liveIssues.length > 0 && (
          <div
            className={clsx(
              "flex items-center gap-2 rounded-2xl p-3 text-xs font-semibold",
              hasOverlap
                ? "bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            )}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {hasOverlap ? "Choca" : "Colchón < 15m"} con{" "}
              {liveIssues[0].a.programId === (program?.id ?? "candidate")
                ? liveIssues[0].b.label
                : liveIssues[0].a.label}{" "}
              ({liveIssues[0].a.date})
            </span>
          </div>
        )}

        {/* Módulo / Sesión steppers + Semáforo */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">M</span>
            <button
              type="button"
              aria-label="Restar módulo"
              onClick={() => setCurrentModule((m) => Math.max(1, m - 1))}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-7 text-center font-mono text-base font-bold">{currentModule}</span>
            <button
              type="button"
              aria-label="Sumar módulo"
              onClick={() => setCurrentModule((m) => m + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">S</span>
            <button
              type="button"
              aria-label="Restar sesión"
              onClick={() => setCurrentSession((s) => Math.max(1, s - 1))}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-7 text-center font-mono text-base font-bold">{currentSession}</span>
            <button
              type="button"
              aria-label="Sumar sesión"
              onClick={() => setCurrentSession((s) => s + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">T</span>
            <button
              type="button"
              aria-label="Restar total sesiones"
              onClick={() => setTotalSessions((t) => Math.max(1, t - 1))}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-7 text-center font-mono text-base font-bold">{totalSessions}</span>
            <button
              type="button"
              aria-label="Sumar total sesiones"
              onClick={() => setTotalSessions((t) => Math.min(50, t + 1))}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">Mód.Tot</span>
            <input
              type="number"
              min={1}
              max={30}
              value={totalModules}
              onChange={(e) => setTotalModules(e.target.value)}
              placeholder="—"
              title="Total de módulos (para pasar automático a Monografía)"
              className="h-10 w-14 rounded-xl border border-slate-200 bg-slate-50 text-center font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex items-center gap-2">
            {FLAG_DOTS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-label={f.label}
                title={f.label}
                onClick={() => setFlagColor(flagColor === f.value ? null : f.value)}
                className={clsx(
                  "h-8 w-8 rounded-full transition-transform cursor-pointer",
                  f.bg,
                  flagColor === f.value && "ring-2 ring-slate-900 dark:ring-white ring-offset-2 scale-110"
                )}
              />
            ))}
          </div>
        </div>

        {/* Estado */}
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              className={clsx(
                "rounded-xl px-3 py-2 text-xs font-bold cursor-pointer",
                status === st
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Texto libre: Docente, Teléfono, Enlace, Notas */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Docente (seleccionar o escribir)</label>
              <TeacherPicker
                degree={teacherDegree}
                name={teacherName}
                phone={teacherPhone}
                onChange={(next) => {
                  setTeacherDegree(next.degree);
                  setTeacherName(next.name);
                  if (next.phone) {
                    setTeacherPhone(next.phone);
                    if (!contactPhone) setContactPhone(next.phone);
                  }
                  if (next.name.trim()) setPendingTeacherUpdate(false);
                }}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Teléfono docente / contacto</label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={teacherPhone || contactPhone}
                  onChange={(e) => {
                    setTeacherPhone(e.target.value);
                    setContactPhone(e.target.value);
                  }}
                  placeholder="Número teléfono"
                  className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pendingTeacherUpdate}
              onChange={(e) => setPendingTeacherUpdate(e.target.checked)}
            />
            <span>Marcar como pendiente de docente</span>
          </label>
          <input
            value={savedZoomLink}
            onChange={(e) => setSavedZoomLink(e.target.value)}
            placeholder="Enlace Zoom"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            rows={2}
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            placeholder="Notas"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errorMsg && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {errorMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
