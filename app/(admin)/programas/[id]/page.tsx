"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { ArrowLeft, Download, FolderCheck, Save, Sparkles, Trash2, Users, X } from "lucide-react";
import clsx from "clsx";
import { addDays, checkCandidate, expandPrograms, laPazNow, mondayOf, type Issue } from "@/lib/scheduling";
import { buildMeetingTitle, shortName } from "@/lib/text";
import { ConflictBadge } from "@/components/ConflictBadge";
import { CopyButton } from "@/components/CopyButton";
import { TeacherPicker } from "@/components/TeacherPicker";
import type { FolderMovementDto, ModuleTeacherEntry, PlatformServerDto, ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));
const DAYS = [
  { n: 1, label: "Lun" },
  { n: 2, label: "Mar" },
  { n: 3, label: "Mié" },
  { n: 4, label: "Jue" },
  { n: 5, label: "Vie" },
  { n: 6, label: "Sáb" },
  { n: 7, label: "Dom" },
];

export default function ProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const { data: program, mutate } = useSWR<ProgramDto>(`/api/programs/${id}`, fetcher);
  const { data: allPrograms = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: platforms = [] } = useSWR<PlatformServerDto[]>("/api/platforms", fetcher);
  const { data: sessions = [] } = useSWR<SessionDto[]>(`/api/sessions?programId=${id}`, fetcher);
  const { data: folderMovements = [], mutate: mutateFolders } = useSWR<FolderMovementDto[]>(
    `/api/folder-movements?programId=${id}`,
    fetcher
  );

  const [form, setForm] = useState<Partial<ProgramDto>>({});
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [moduleModal, setModuleModal] = useState<string | null>(null);

  const [fMilestone, setFMilestone] = useState<FolderMovementDto["milestone"]>("APERTURA_ACTA");
  const [fResponsible, setFResponsible] = useState("");
  const [fDest, setFDest] = useState("");
  const [fNotes, setFNotes] = useState("");

  async function handleAddFolderMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!fResponsible.trim()) return;
    const res = await fetch("/api/folder-movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        programId: id,
        milestone: fMilestone,
        responsible: fResponsible,
        destinationArea: fDest || null,
        notes: fNotes || null,
      }),
    });
    if (res.ok) {
      setFResponsible("");
      setFDest("");
      setFNotes("");
      mutateFolders();
    }
  }

  useEffect(() => {
    if (program) {
      setForm(program);
    }
  }, [program]);

  if (!program) {
    return <div className="p-8 text-sm text-slate-500">Cargando programa...</div>;
  }

  function toggleDay(d: number) {
    const cur = form.daysOfWeek ?? [];
    setForm((f) => ({
      ...f,
      daysOfWeek: cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort(),
    }));
  }

  async function handleSave(force = false) {
    const days = form.daysOfWeek ?? [];
    if (!force && form.zoomAccountId && days.length > 0 && form.startTime && form.endTime) {
      const from = mondayOf(laPazNow().date);
      const to = addDays(from, 13);
      const existing = expandPrograms(allPrograms ?? [], from, to);
      const candidates = expandPrograms(
        [
          {
            id,
            code: form.code,
            versionRaw: form.versionRaw,
            zoomAccountId: form.zoomAccountId,
            daysOfWeek: days,
            startTime: form.startTime,
            endTime: form.endTime,
            status: form.status ?? "ACTIVO",
            occupiesZoom: form.occupiesZoom ?? true,
            sharedGroupKey: form.sharedGroupKey,
          },
        ],
        from,
        to
      );
      const found: Issue[] = [];
      for (const c of candidates) {
        found.push(...checkCandidate(c, existing, 15));
      }
      if (found.length > 0) {
        setIssues(found);
        return;
      }
    }

    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch(`/api/programs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code,
          fullName: form.fullName,
          versionRaw: form.versionRaw,
          modality: form.modality,
          currentModule: form.currentModule,
          currentSession: form.currentSession,
          totalSessions: form.totalSessions,
          totalModules: form.totalModules ?? null,
          teacherDegree: form.teacherDegree,
          teacherName: form.teacherName,
          teacherPhone: form.teacherPhone,
          pendingTeacherUpdate: form.teacherName?.trim() ? false : form.pendingTeacherUpdate,
          whatsappGroupName: form.whatsappGroupName,
          coordinatorName: form.coordinatorName,
          zoomAccountId: form.zoomAccountId || null,
          daysOfWeek: form.daysOfWeek,
          startTime: form.startTime?.slice(0, 5) || null,
          endTime: form.endTime?.slice(0, 5) || null,
          status: form.status,
          priority: form.priority,
          isCoordinator: form.isCoordinator,
          managedByMe: form.managedByMe,
          occupiesZoom: form.occupiesZoom,
          flagColor: form.flagColor,
          starred: form.starred,
          contactPhone: form.contactPhone,
          platformServerId: form.platformServerId || null,
          platformPath: form.platformPath,
          savedZoomLink: form.savedZoomLink,
          sharedGroupKey: form.sharedGroupKey,
          generalNotes: form.generalNotes,
          lifecycle: form.lifecycle,
        }),
      });
      if (res.ok) {
        setIssues(null);
        setSavedMsg("Cambios guardados");
        mutate();
        setTimeout(() => setSavedMsg(""), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvance(delta: 1 | -1) {
    const res = await fetch(`/api/programs/${id}/advance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delta }),
    });
    if (res.ok) {
      const data = await res.json();
      mutate();
      if (data.moduleChanged && data.warning) {
        setModuleModal(data.warning);
      }
    }
  }

  async function handleArchive() {
    if (!confirm("¿Archivar este programa?")) return;
    await fetch(`/api/programs/${id}`, { method: "DELETE" });
    router.push("/programas");
  }

  const titlePreview = buildMeetingTitle(form);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/programas"
            className="rounded-xl border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{shortName(program)}</h1>
            <p className="text-xs text-slate-500">{program.fullName || "Sin nombre completo"}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={titlePreview} label="Copiar título Zoom" />
          <button
            type="button"
            onClick={handleArchive}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Archivar</span>
          </button>
        </div>
      </div>

      {issues && issues.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900 dark:bg-rose-950/20">
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
            Conflictos detectados al cambiar horario o cuenta:
          </p>
          {issues.map((iss, i) => (
            <ConflictBadge key={i} issue={iss} />
          ))}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
            >
              Guardar de todas formas
            </button>
            <button
              type="button"
              onClick={() => setIssues(null)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium">Sigla</label>
          <input
            value={form.code ?? ""}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Versión</label>
          <input
            value={form.versionRaw ?? ""}
            onChange={(e) => setForm({ ...form, versionRaw: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Modalidad</label>
          <select
            value={form.modality ?? ""}
            onChange={(e) => setForm({ ...form, modality: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="VIRTUAL">VIRTUAL</option>
            <option value="ESCOLARIZADO">ESCOLARIZADO</option>
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-1 block text-xs font-medium">Nombre completo</label>
          <input
            value={form.fullName ?? ""}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-1 block text-xs font-medium">Nombre del grupo WhatsApp</label>
          <input
            value={form.whatsappGroupName ?? ""}
            onChange={(e) => setForm({ ...form, whatsappGroupName: e.target.value })}
            placeholder="Ej. DIPLOMADO EN ..., VERSIÓN XI - VIRTUAL"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Docente actual (seleccionar o escribir)</label>
          <TeacherPicker
            compact
            degree={form.teacherDegree}
            name={form.teacherName ?? ""}
            phone={form.teacherPhone}
            onChange={(next) =>
              setForm({
                ...form,
                teacherDegree: next.degree || null,
                teacherName: next.name,
                teacherPhone: next.phone || form.teacherPhone || null,
                pendingTeacherUpdate: next.name.trim() ? false : form.pendingTeacherUpdate,
              })
            }
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Grado / Teléfono docente</label>
          <div className="flex items-center gap-2">
            <input
              value={form.teacherDegree ?? ""}
              onChange={(e) => setForm({ ...form, teacherDegree: e.target.value })}
              placeholder="Grado (M.Sc.)"
              className="w-28 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              value={form.teacherPhone ?? ""}
              onChange={(e) => setForm({ ...form, teacherPhone: e.target.value })}
              placeholder="Número docente"
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Nombre coordinador</label>
          <input
            value={form.coordinatorName ?? ""}
            onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })}
            placeholder="Coordinador (si aplica)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">
            Módulo / Total Módulos / Sesión / Total Sesiones
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="number"
              title="Módulo actual"
              value={form.currentModule ?? 1}
              onChange={(e) => setForm({ ...form, currentModule: Number(e.target.value) })}
              className="w-14 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-400">/</span>
            <input
              type="number"
              min={1}
              max={30}
              placeholder="Mód"
              title="Total de módulos (para pasar automático a Monografía)"
              value={form.totalModules ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  totalModules: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-14 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-400">·</span>
            <input
              type="number"
              title="Sesión actual"
              value={form.currentSession ?? 1}
              onChange={(e) => setForm({ ...form, currentSession: Number(e.target.value) })}
              className="w-14 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-400">/</span>
            <input
              type="number"
              title="Total sesiones por módulo"
              value={form.totalSessions ?? 4}
              onChange={(e) => setForm({ ...form, totalSessions: Number(e.target.value) })}
              className="w-14 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => handleAdvance(-1)}
              className="rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 cursor-pointer"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => handleAdvance(1)}
              className="rounded-lg bg-indigo-50 px-2 py-1.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 cursor-pointer"
            >
              +1
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Cuenta Zoom</label>
          <select
            value={form.zoomAccountId ?? ""}
            onChange={(e) => setForm({ ...form, zoomAccountId: e.target.value || null })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Sin cuenta</option>
            {(accounts ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Días</label>
          <div className="flex flex-wrap gap-1">
            {DAYS.map((d) => (
              <button
                key={d.n}
                type="button"
                onClick={() => toggleDay(d.n)}
                className={clsx(
                  "rounded-lg px-2 py-1 text-xs font-medium cursor-pointer",
                  (form.daysOfWeek ?? []).includes(d.n)
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Horario</label>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={form.startTime?.slice(0, 5) ?? ""}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <span>–</span>
            <input
              type="time"
              value={form.endTime?.slice(0, 5) ?? ""}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Estado / Prioridad</label>
          <div className="flex gap-2">
            <select
              value={form.status ?? "ACTIVO"}
              onChange={(e) => setForm({ ...form, status: e.target.value as ProgramDto["status"] })}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="ACTIVO">ACTIVO</option>
              <option value="POR_TERMINAR">POR_TERMINAR</option>
              <option value="MONOGRAFIA">MONOGRAFIA</option>
              <option value="PAUSADO">PAUSADO</option>
              <option value="FINALIZADO">FINALIZADO</option>
            </select>
            <select
              value={form.priority ?? "NORMAL"}
              onChange={(e) => setForm({ ...form, priority: e.target.value as ProgramDto["priority"] })}
              className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="NORMAL">NORMAL</option>
              <option value="URGENTE">URGENTE</option>
            </select>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium">Enlace Zoom guardado</label>
          <input
            value={form.savedZoomLink ?? ""}
            onChange={(e) => setForm({ ...form, savedZoomLink: e.target.value })}
            placeholder="https://us02web.zoom.us/j/..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Teléfono coordinador</label>
          <input
            value={form.contactPhone ?? ""}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Servidor Moodle</label>
          <select
            value={form.platformServerId ?? ""}
            onChange={(e) => setForm({ ...form, platformServerId: e.target.value || null })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Sin servidor</option>
            {(platforms ?? []).map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.domain}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Ruta plataforma</label>
          <input
            value={form.platformPath ?? ""}
            onChange={(e) => setForm({ ...form, platformPath: e.target.value })}
            placeholder="programa5"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Grupo compartido (sharedGroupKey)</label>
          <input
            value={form.sharedGroupKey ?? ""}
            onChange={(e) => setForm({ ...form, sharedGroupKey: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-4 pt-1 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.pendingTeacherUpdate)}
              onChange={(e) => setForm({ ...form, pendingTeacherUpdate: e.target.checked })}
            />
            <span>Pendiente actualizar docente</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.isCoordinator)}
              onChange={(e) => setForm({ ...form, isCoordinator: e.target.checked })}
            />
            <span>Es coordinador [COR]</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.occupiesZoom)}
              onChange={(e) => setForm({ ...form, occupiesZoom: e.target.checked })}
            />
            <span>Ocupa cuenta Zoom</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.starred)}
              onChange={(e) => setForm({ ...form, starred: e.target.checked })}
            />
            <span>Destacado (*)</span>
          </label>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-1 block text-xs font-medium">Notas generales</label>
          <textarea
            rows={3}
            value={form.generalNotes ?? ""}
            onChange={(e) => setForm({ ...form, generalNotes: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-end gap-3">
          {savedMsg && <span className="text-xs font-medium text-emerald-600">{savedMsg}</span>}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Guardando..." : "Guardar cambios"}</span>
          </button>
        </div>
      </div>

      {/* Docentes por módulo y números */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold">Docentes por módulo y números</h2>
              <p className="text-xs text-slate-500">
                Historial y asignación de docentes para cada módulo del programa ({form.totalModules ?? "sin total definido"} módulos).
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Guardar docentes</span>
          </button>
        </div>

        <div className="space-y-2">
          {(() => {
            const maxSessMod = (sessions ?? []).reduce(
              (acc, s) => Math.max(acc, s.moduleNumber ?? 0),
              0
            );
            const count = Math.max(
              form.totalModules ?? 0,
              form.currentModule ?? 1,
              maxSessMod,
              4
            );
            return Array.from({ length: count }, (_, idx) => idx + 1).map((modNum) => {
              const key = String(modNum);
              const savedEntry: ModuleTeacherEntry | undefined = form.lifecycle?.moduleTeachers?.[key];
              const sessTeacher = (sessions ?? []).find(
                (s) => s.moduleNumber === modNum && s.teacherName?.trim()
              )?.teacherName;
              const isCurrent = modNum === (form.currentModule ?? 1);
              const degreeVal =
                savedEntry?.degree ?? (isCurrent ? form.teacherDegree ?? "" : "");
              const nameVal =
                savedEntry?.name ??
                (isCurrent ? form.teacherName ?? "" : sessTeacher ?? "");
              const phoneVal =
                savedEntry?.phone ?? (isCurrent ? form.teacherPhone ?? "" : "");

              const updateModuleTeacher = (patch: ModuleTeacherEntry) => {
                const nextMap: Record<string, ModuleTeacherEntry> = {
                  ...(form.lifecycle?.moduleTeachers ?? {}),
                  [key]: {
                    degree: patch.degree !== undefined ? patch.degree : degreeVal,
                    name: patch.name !== undefined ? patch.name : nameVal,
                    phone: patch.phone !== undefined ? patch.phone : phoneVal,
                  },
                };
                setForm((prev) => ({
                  ...prev,
                  ...(isCurrent
                    ? {
                        teacherDegree: nextMap[key].degree || null,
                        teacherName: nextMap[key].name || null,
                        teacherPhone: nextMap[key].phone || null,
                        pendingTeacherUpdate: nextMap[key].name?.trim()
                          ? false
                          : prev.pendingTeacherUpdate,
                      }
                    : {}),
                  lifecycle: {
                    ...(prev.lifecycle ?? {}),
                    moduleTeachers: nextMap,
                  },
                }));
              };

              return (
                <div
                  key={modNum}
                  className={clsx(
                    "grid gap-2 rounded-xl border p-3 sm:grid-cols-12 sm:items-center",
                    isCurrent
                      ? "border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/20"
                      : "border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40"
                  )}
                >
                  <div className="sm:col-span-2 flex items-center gap-1.5">
                    <span className="font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      MÓD {modNum}
                    </span>
                    {isCurrent && (
                      <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        ACTUAL
                      </span>
                    )}
                  </div>
                  <div className="sm:col-span-6">
                    <TeacherPicker
                      compact
                      degree={degreeVal}
                      name={nameVal ?? ""}
                      phone={phoneVal}
                      placeholder={`Docente Módulo ${modNum}...`}
                      onChange={(next) =>
                        updateModuleTeacher({
                          degree: next.degree,
                          name: next.name,
                          phone: next.phone || phoneVal,
                        })
                      }
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      value={phoneVal ?? ""}
                      onChange={(e) => updateModuleTeacher({ phone: e.target.value })}
                      placeholder="Teléfono docente"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </section>

      {/* Ciclo completo del programa (asignación → Moodle/WA → files → intermedio/cierre) */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Ciclo del programa (Asignación, Files y Cierre)</h2>
            <p className="text-xs text-slate-500">
              Marca cada paso con un clic y registra quién entrega/recibe carpetas.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Guardar ciclo</span>
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {/* 1. Asignación y Moodle */}
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <p className="font-bold text-slate-700 dark:text-slate-200">1. Asignación, Nombramiento y Moodle</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={form.lifecycle?.assignedBy ?? ""}
                onChange={(e) =>
                  setForm({ ...form, lifecycle: { ...form.lifecycle, assignedBy: e.target.value } })
                }
                placeholder="Asignado por (atención)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={form.lifecycle?.assignedAt ?? ""}
                onChange={(e) =>
                  setForm({ ...form, lifecycle: { ...form.lifecycle, assignedAt: e.target.value } })
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={form.lifecycle?.moodleListCount ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: {
                      ...form.lifecycle,
                      moodleListCount: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                placeholder="Participantes Moodle"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                value={form.lifecycle?.midwayAdditions ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: {
                      ...form.lifecycle,
                      midwayAdditions: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                placeholder="Incorporaciones"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              {(
                [
                  ["nombramientoDone", "Nombramiento"],
                  ["moodleCreated", "Curso Moodle"],
                  ["waGroupReady", "Grupo WA"],
                  ["accessSent", "Accesos enviados"],
                ] as const
              ).map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-1.5 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.lifecycle?.[k])}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lifecycle: { ...form.lifecycle, [k]: e.target.checked },
                      })
                    }
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 2. Recepción de Files */}
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-700 dark:text-slate-200">2. Recepción de Carpeta de Files</p>
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.lifecycle?.filesReceived)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lifecycle: { ...form.lifecycle, filesReceived: e.target.checked },
                    })
                  }
                />
                <span>Recibida</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={form.lifecycle?.filesReceivedFrom ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, filesReceivedFrom: e.target.value },
                  })
                }
                placeholder="Quién entrega los files"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={form.lifecycle?.filesReceivedAt ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, filesReceivedAt: e.target.value },
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
              <label className="flex items-center gap-1.5 font-bold text-violet-700 dark:text-violet-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.lifecycle?.hasIntermediate)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lifecycle: { ...form.lifecycle, hasIntermediate: e.target.checked },
                    })
                  }
                />
                <span>Maestría: Diplomado intermedio</span>
              </label>
              {form.lifecycle?.hasIntermediate && (
                <input
                  type="number"
                  value={form.lifecycle?.intermediateUntilModule ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lifecycle: {
                        ...form.lifecycle,
                        intermediateUntilModule: e.target.value ? Number(e.target.value) : null,
                      },
                    })
                  }
                  placeholder="Hasta Mód #"
                  className="w-28 rounded-lg border border-violet-200 bg-white px-2 py-1 dark:border-violet-800 dark:bg-slate-900"
                />
              )}
            </div>
          </div>

          {/* 3. Carpeta de cierre */}
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-700 dark:text-slate-200">3. Carpeta de Cierre</p>
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.lifecycle?.closingFolderDone)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lifecycle: { ...form.lifecycle, closingFolderDone: e.target.checked },
                    })
                  }
                />
                <span>Entregada</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={form.lifecycle?.closingFolderTo ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, closingFolderTo: e.target.value },
                  })
                }
                placeholder="A quién se entrega"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                value={form.lifecycle?.closingFolderBy ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, closingFolderBy: e.target.value },
                  })
                }
                placeholder="Por quién"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={form.lifecycle?.closingFolderAt ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, closingFolderAt: e.target.value },
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {/* 4. Entrega final de carpeta de files */}
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-700 dark:text-slate-200">4. Entrega Final de Carpeta de Files</p>
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.lifecycle?.filesDelivered)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lifecycle: { ...form.lifecycle, filesDelivered: e.target.checked },
                    })
                  }
                />
                <span>Entregada</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={form.lifecycle?.filesDeliveredTo ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, filesDeliveredTo: e.target.value },
                  })
                }
                placeholder="A quién se entrega"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                value={form.lifecycle?.filesDeliveredHow ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, filesDeliveredHow: e.target.value },
                  })
                }
                placeholder="Cómo (acta/mano)"
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={form.lifecycle?.filesDeliveredAt ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lifecycle: { ...form.lifecycle, filesDeliveredAt: e.target.value },
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Historial de sesiones */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Historial de sesiones ({sessions?.length ?? 0})</h2>
        <div className="space-y-2">
          {(sessions ?? []).map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <span className="font-semibold">{s.date}</span> · MOD {s.moduleNumber ?? "?"} SES{" "}
                {s.sessionNumber ?? "?"} · {s.teacherName || "Sin docente"}
              </div>
              <div className="flex items-center gap-2">
                <span className={s.sessionDone ? "text-emerald-600 font-semibold" : "text-slate-400"}>
                  {s.sessionDone ? "✓ Realizada" : "Pendiente"}
                </span>
                <span className={s.youtubeUploaded ? "text-rose-600 font-semibold" : "text-slate-400"}>
                  {s.youtubeUploaded ? "YouTube OK" : "Sin YouTube"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trazabilidad física de carpetas y actas (3 hitos) + Exportación */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold">Trazabilidad física de carpetas y actas</h2>
          </div>
          <a
            href={`/api/programs/${id}/export`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Exportar CSV (Excel)</span>
          </a>
        </div>

        <form onSubmit={handleAddFolderMovement} className="grid gap-2 sm:grid-cols-4">
          <select
            value={fMilestone}
            onChange={(e) => setFMilestone(e.target.value as FolderMovementDto["milestone"])}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="APERTURA_ACTA">1. Apertura de acta</option>
            <option value="RECEPCION_PARTICIPANTES">2. Recepción participantes</option>
            <option value="RETIRO_CIERRE">3. Retiro / cierre carpeta</option>
          </select>
          <input
            value={fResponsible}
            onChange={(e) => setFResponsible(e.target.value)}
            placeholder="Quién entrega / retira"
            required
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            value={fDest}
            onChange={(e) => setFDest(e.target.value)}
            placeholder={fMilestone === "RETIRO_CIERRE" ? "Destino / área" : "Observaciones"}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            Registrar hito
          </button>
        </form>

        <div className="space-y-1.5">
          {folderMovements.map((fm) => (
            <div key={fm.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
              <div>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">{fm.milestone}</span>
                <span className="ml-2 font-medium">{fm.responsible}</span>
                {fm.destinationArea && <span className="ml-2 text-slate-500">→ {fm.destinationArea}</span>}
                {fm.notes && <span className="ml-2 text-slate-400">({fm.notes})</span>}
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {new Date(fm.occurredAt).toLocaleString("es-BO")}
              </span>
            </div>
          ))}
        </div>
      </section>

      {moduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-600">
                <Sparkles className="h-5 w-5" />
                <h3 className="font-bold">Cambio de módulo</h3>
              </div>
              <button type="button" onClick={() => setModuleModal(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm">{moduleModal}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
              <Link
                href={`/mensajes?programId=${id}&category=INICIO_MODULO`}
                className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
              >
                Plantilla: coordinar inicio de módulo
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
