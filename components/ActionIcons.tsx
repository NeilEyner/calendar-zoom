"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CalendarX,
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FolderCheck,
  Minus,
  Phone,
  Plus,
  Repeat,
  X,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
import { buildMeetingTitle, platformUrl, shortName } from "@/lib/text";
import { vibrateShort } from "@/lib/ui-format";
import { IconButton, copyToClipboard, readFromClipboard } from "./IconButton";
import type { PlatformServerDto, ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

interface ActionIconsProps {
  program: ProgramDto;
  session?: SessionDto;
  account?: ZoomAccountDto;
  platform?: PlatformServerDto;
  date: string;
  projectedModule?: number | null;
  projectedSession?: number | null;
  onToggleSession: (
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) => void;
  onAdvance: (delta: 1 | -1) => void;
  onEdit?: () => void;
  onSaveLink: (link: string) => void;
  onSavePhone: (phone: string) => void;
  onToast: (msg: string) => void;
}

function QuickField({
  icon: Icon,
  box,
  iconColor,
  placeholder,
  ariaLabel,
  value,
  onChange,
  onPaste,
  onSave,
  onCancel,
}: {
  icon: LucideIcon;
  box: string;
  iconColor: string;
  placeholder: string;
  ariaLabel: string;
  value: string;
  onChange: (v: string) => void;
  onPaste: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  function submit(e: FormEvent) {
    e.preventDefault();
    onSave();
  }
  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className={clsx("flex flex-wrap items-center gap-2 rounded-2xl border p-2.5", box)}
    >
      <div className="relative min-w-0 flex-1 basis-full">
        <Icon className={clsx("pointer-events-none absolute left-3 top-3.5 h-4 w-4", iconColor)} />
        <input
          type="tel"
          inputMode="tel"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoFocus
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <IconButton icon={ClipboardPaste} label="Pegar del portapapeles" tone="sky" onClick={onPaste} />
        <IconButton icon={X} label="Cancelar" onClick={onCancel} />
        <button
          type="submit"
          aria-label="Guardar"
          title="Guardar"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Check className="h-5 w-5" />
        </button>
      </div>
    </form>
  );
}

export function ActionIcons({
  program,
  session,
  platform,
  date,
  projectedModule,
  projectedSession,
  onAdvance,
  onSavePhone,
  onToast,
}: ActionIconsProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [reschedOpen, setReschedOpen] = useState(false);
  const [reschedDate, setReschedDate] = useState(date);
  const [reschedReason, setReschedReason] = useState("");
  const [busyOp, setBusyOp] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState(program.contactPhone ?? "");

  const start = (session?.startTime ?? program.startTime)?.slice(0, 5) ?? "";
  const end = (session?.endTime ?? program.endTime)?.slice(0, 5) ?? "";
  const mod = session?.moduleNumber ?? projectedModule ?? program.currentModule;
  const ses = session?.sessionNumber ?? projectedSession ?? program.currentSession;
  const teacher = session?.teacherName ?? program.teacherName;
  const sysUrl = platform ? platformUrl(platform.domain, program.platformPath) : "";

  const meetingTitle =
    session?.meetingTitle ||
    buildMeetingTitle({
      ...program,
      currentModule: mod,
      currentSession: ses,
      teacherName: teacher,
    });

  async function copyText(key: string, text: string, toastMsg: string) {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (!ok) {
      onToast("No se pudo copiar");
      return;
    }
    vibrateShort();
    setCopiedKey(key);
    onToast(toastMsg);
    setTimeout(() => setCopiedKey(null), 1200);
  }

  async function pasteInto(setter: (v: string) => void) {
    const t = await readFromClipboard();
    if (t) setter(t);
    else onToast("Nada para pegar (o falta permiso)");
  }

  async function handleToggleNotTaught() {
    if (busyOp) return;
    setBusyOp(true);
    try {
      const res = await fetch("/api/sessions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          date,
          isCancelled: !session?.isCancelled,
          cancelReason: session?.isCancelled ? null : "Marcado como no dictada",
        }),
      });
      if (res.ok) {
        vibrateShort();
        onToast(session?.isCancelled ? "Sesión reactivada" : "Marcada como No se dictó");
      }
    } finally {
      setBusyOp(false);
    }
  }

  async function handleQuickReschedule(e: FormEvent) {
    e.preventDefault();
    if (!reschedDate || !reschedReason.trim() || busyOp) return;
    setBusyOp(true);
    try {
      const res = await fetch("/api/sessions/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: program.id,
          originalDate: date,
          newDate: reschedDate,
          newStartTime: (start || "19:00").slice(0, 5),
          newEndTime: (end || "21:00").slice(0, 5),
          newZoomAccountId: session?.zoomAccountId ?? program.zoomAccountId,
          reason: reschedReason,
        }),
      });
      if (res.status === 409) {
        const err = await res.json();
        onToast(err.error || "Conflicto Zoom en fecha destino");
        return;
      }
      if (res.ok) {
        vibrateShort();
        setReschedOpen(false);
        setReschedReason("");
        onToast(`Reprogramada a ${reschedDate}`);
      }
    } finally {
      setBusyOp(false);
    }
  }

  async function handleCopyMissingTeacher() {
    const nextMod = (mod ?? 0) + 1;
    const msg = `ALERTA DOCENTE: ${shortName(program)} (${program.modality ?? "VIRTUAL"}) - MOD ${nextMod} requiere docente (grado, nombre y teléfono).`;
    await copyText("teacherAlert", msg, "Aviso de falta de docente copiado");
  }

  return (
    <div className="relative flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
      <div className="grid max-w-md grid-cols-8 gap-1.5">
        <IconButton
          icon={copiedKey === "title" ? Check : Copy}
          label="Copiar título Zoom"
          tone={copiedKey === "title" ? "emerald" : "slate"}
          active={copiedKey === "title"}
          className="w-full"
          onClick={() => copyText("title", meetingTitle, "Título Zoom copiado")}
        />
        <IconButton
          icon={Phone}
          label={program.contactPhone ? `Número (${program.contactPhone})` : "Agregar número"}
          tone={program.contactPhone ? "slate" : "amber"}
          attention={!program.contactPhone}
          active={phoneOpen}
          className="w-full"
          onClick={() => {
            setPhoneDraft(program.contactPhone ?? "");
            setPhoneOpen((v) => !v);
          }}
        />
        <IconButton
          icon={CalendarX}
          label={session?.isCancelled ? "No se dictó (reactivar)" : "No se dictó (no avanza)"}
          tone="rose"
          toggle
          active={Boolean(session?.isCancelled)}
          className="w-full"
          onClick={handleToggleNotTaught}
        />
        <IconButton
          icon={Repeat}
          label="Reprogramar sesión aislada"
          tone="indigo"
          active={reschedOpen}
          className="w-full"
          onClick={() => setReschedOpen((v) => !v)}
        />
        <IconButton
          icon={Minus}
          label="Retroceder sesión (-1)"
          className="w-full"
          onClick={() => onAdvance(-1)}
        />
        <IconButton
          icon={Plus}
          label="Avanzar sesión (+1)"
          tone="indigo"
          className="w-full"
          onClick={() => onAdvance(1)}
        />
        <IconButton
          icon={ExternalLink}
          label={sysUrl ? "Ir al sistema (plataforma)" : "Sin enlace de sistema"}
          tone={sysUrl ? "sky" : "slate"}
          href={sysUrl || `/programas/${program.id}`}
          external={Boolean(sysUrl)}
          internal={!sysUrl}
          className="w-full"
        />
        <IconButton
          icon={FolderCheck}
          label="Carpeta / Documento"
          tone="slate"
          href={`/programas/${program.id}`}
          internal
          className="w-full"
        />
      </div>

      {(!teacher?.trim() || (mod != null && ses != null && ses >= program.totalSessions)) && (
        <div className="flex items-center gap-2">
          <IconButton
            icon={AlertTriangle}
            label="Copiar aviso falta docente"
            tone="amber"
            onClick={handleCopyMissingTeacher}
          />
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
            {!teacher?.trim() ? "Falta docente" : "Última sesión: coordinar docente siguiente módulo"}
          </span>
        </div>
      )}

      {phoneOpen && (
        <QuickField
          icon={Phone}
          box="border-indigo-300 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/40"
          iconColor="text-indigo-700 dark:text-indigo-300"
          placeholder="Número del docente / coordinador (ej. 60599076)"
          ariaLabel="Número"
          value={phoneDraft}
          onChange={setPhoneDraft}
          onPaste={() => pasteInto(setPhoneDraft)}
          onSave={() => {
            onSavePhone(phoneDraft.trim());
            setPhoneOpen(false);
          }}
          onCancel={() => setPhoneOpen(false)}
        />
      )}

      {reschedOpen && (
        <form
          onSubmit={handleQuickReschedule}
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-2 dark:border-indigo-800 dark:bg-indigo-950/40"
        >
          <input
            type="date"
            value={reschedDate}
            onChange={(e) => setReschedDate(e.target.value)}
            required
            className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            value={reschedReason}
            onChange={(e) => setReschedReason(e.target.value)}
            placeholder="Motivo de reprogramación"
            required
            className="h-9 flex-1 min-w-[140px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            disabled={busyOp}
            className="h-9 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Mover
          </button>
        </form>
      )}
    </div>
  );
}
