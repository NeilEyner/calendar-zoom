"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  CalendarX,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FolderCheck,
  Layers,
  Link2,
  Mail,
  MessageCircle,
  Minus,
  MoreHorizontal,
  Phone,
  Plus,
  Repeat,
  Send,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
import { buildMeetingTitle, googleCalendarUrl, shortName, whatsappUrl } from "@/lib/text";
import { vibrateShort } from "@/lib/ui-format";
import { IconButton, copyToClipboard, readFromClipboard } from "./IconButton";
import type { ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

interface ActionIconsProps {
  program: ProgramDto;
  session?: SessionDto;
  account?: ZoomAccountDto;
  date: string;
  projectedModule?: number | null;
  projectedSession?: number | null;
  onToggleSession: (
    field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
  ) => void;
  onAdvance: (delta: 1 | -1) => void;
  /** Se edita desde el lápiz de la fila; se conserva por compatibilidad. */
  onEdit?: () => void;
  onSaveLink: (link: string) => void;
  onSavePhone: (phone: string) => void;
  onToast: (msg: string) => void;
}

function normalizeLink(raw: string) {
  const v = raw.trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** Editor rápido: pegar del portapapeles, guardar o cancelar. Enter guarda, Esc cancela. */
function QuickField({
  icon: Icon,
  box,
  iconColor,
  type,
  inputMode,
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
  type: "text" | "tel";
  inputMode: "url" | "tel";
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
          type={type}
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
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
  account,
  date,
  projectedModule,
  projectedSession,
  onToggleSession,
  onAdvance,
  onSaveLink,
  onSavePhone,
  onToast,
}: ActionIconsProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [reschedOpen, setReschedOpen] = useState(false);
  const [reschedDate, setReschedDate] = useState(date);
  const [reschedReason, setReschedReason] = useState("");
  const [busyOp, setBusyOp] = useState(false);
  const [linkDraft, setLinkDraft] = useState(program.savedZoomLink ?? "");
  const [phoneDraft, setPhoneDraft] = useState(program.contactPhone ?? "");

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

  const start = (session?.startTime ?? program.startTime)?.slice(0, 5) ?? "";
  const end = (session?.endTime ?? program.endTime)?.slice(0, 5) ?? "";
  const mod = session?.moduleNumber ?? projectedModule ?? program.currentModule;
  const ses = session?.sessionNumber ?? projectedSession ?? program.currentSession;
  const teacher = session?.teacherName ?? program.teacherName;
  const zoomLink = session?.zoomLink ?? program.savedZoomLink ?? account?.fixedLink ?? "";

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

  function openLinkEditor() {
    setLinkDraft(zoomLink);
    setPasteOpen(true);
    setPhoneOpen(false);
    setMenuOpen(false);
  }

  function openPhoneEditor() {
    setPhoneDraft(program.contactPhone ?? "");
    setPhoneOpen((v) => !v);
    setPasteOpen(false);
  }

  async function pasteInto(setter: (v: string) => void) {
    const t = await readFromClipboard();
    if (t) setter(t);
    else onToast("Nada para pegar (o falta permiso)");
  }

  const waText = `${shortName(program)} — M${mod ?? "?"}·S${ses ?? "?"} (${start}–${end})${zoomLink ? `\n${zoomLink}` : ""}`;
  const gcal = googleCalendarUrl({
    title: meetingTitle || shortName(program),
    date,
    start: start || "19:00",
    end: end || "21:00",
    link: zoomLink || undefined,
    details: teacher ? `Docente: ${teacher}` : undefined,
  });

  return (
    <div className="relative flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
      {/* Fila principal: 4 acciones de envío | 2 estados | más */}
      <div className="grid max-w-md grid-cols-7 gap-1.5">
        <IconButton
          icon={copiedKey === "title" ? Check : Copy}
          label="Copiar título Zoom"
          tone={copiedKey === "title" ? "emerald" : "slate"}
          active={copiedKey === "title"}
          className="w-full"
          onClick={() => copyText("title", meetingTitle, "Título copiado")}
        />

        <IconButton
          icon={copiedKey === "link" ? Check : Link2}
          label={zoomLink ? "Copiar enlace Zoom (doble toque: editar)" : "Falta enlace: tocar para agregar"}
          tone={copiedKey === "link" ? "emerald" : zoomLink ? "sky" : "amber"}
          active={copiedKey === "link"}
          attention={!zoomLink}
          className="w-full"
          onClick={() => (zoomLink ? copyText("link", zoomLink, "Enlace copiado") : openLinkEditor())}
          onDoubleClick={openLinkEditor}
        />

        <IconButton
          icon={MessageCircle}
          label={program.contactPhone ? `WhatsApp (${program.contactPhone})` : "Abrir WhatsApp"}
          tone="emerald"
          href={whatsappUrl(program.contactPhone, waText)}
          external
          className="w-full"
        />

        <IconButton
          icon={Phone}
          label={program.contactPhone ? `Editar número (${program.contactPhone})` : "Falta número: tocar para agregar"}
          tone={program.contactPhone ? "slate" : "amber"}
          attention={!program.contactPhone}
          active={phoneOpen}
          className="w-full"
          onClick={openPhoneEditor}
        />

        <IconButton
          icon={CheckCircle2}
          label={session?.sessionDone ? "Clase realizada (tocar para desmarcar)" : "Marcar clase realizada"}
          tone="indigo"
          toggle
          active={Boolean(session?.sessionDone)}
          className="w-full"
          onClick={() => onToggleSession("sessionDone")}
        />

        <IconButton
          icon={Video}
          label={session?.youtubeUploaded ? "Video subido (tocar para desmarcar)" : "Marcar video subido a YouTube"}
          tone="rose"
          toggle
          active={Boolean(session?.youtubeUploaded)}
          className="w-full"
          onClick={() => onToggleSession("youtubeUploaded")}
        />

        <IconButton
          icon={MoreHorizontal}
          label="Más acciones"
          tone="slate"
          active={menuOpen}
          className="w-full"
          onClick={() => setMenuOpen((v) => !v)}
        />
      </div>

      {/* Fila operativa 1-clic: No se dictó, Reprogramar aislada, Falta docente, Carpeta/Acta */}
      <div className="grid max-w-md grid-cols-4 gap-1.5">
        <IconButton
          icon={CalendarX}
          label={session?.isCancelled ? "No se dictó (tocar para reactivar)" : "Marcar No se dictó"}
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
          icon={AlertTriangle}
          label="Copiar aviso falta de docente"
          tone="amber"
          className="w-full"
          onClick={handleCopyMissingTeacher}
        />
        <IconButton
          icon={FolderCheck}
          label="Carpeta / Acta y Exportar"
          tone="slate"
          href={`/programas/${program.id}`}
          internal
          className="w-full"
        />
      </div>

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

      {pasteOpen && (
        <QuickField
          icon={Link2}
          box="border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40"
          iconColor="text-amber-700 dark:text-amber-300"
          type="text"
          inputMode="url"
          placeholder="Pega el enlace de Zoom"
          ariaLabel="Enlace de Zoom"
          value={linkDraft}
          onChange={setLinkDraft}
          onPaste={() => pasteInto(setLinkDraft)}
          onSave={() => {
            onSaveLink(normalizeLink(linkDraft));
            setPasteOpen(false);
          }}
          onCancel={() => setPasteOpen(false)}
        />
      )}

      {phoneOpen && (
        <QuickField
          icon={Phone}
          box="border-indigo-300 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/40"
          iconColor="text-indigo-700 dark:text-indigo-300"
          type="tel"
          inputMode="tel"
          placeholder="Número del docente (ej. 60599076)"
          ariaLabel="Número del docente"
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

      {/* Menú secundario */}
      {menuOpen && (
        <div className="grid max-w-md grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
          <IconButton
            icon={Link2}
            label="Editar enlace Zoom"
            tone="sky"
            className="w-full"
            onClick={openLinkEditor}
          />
          <IconButton
            icon={Send}
            label={session?.linkSentTeacher ? "Enviado al docente (desmarcar)" : "Marcar enviado al docente"}
            tone="emerald"
            toggle
            active={Boolean(session?.linkSentTeacher)}
            className="w-full"
            onClick={() => onToggleSession("linkSentTeacher")}
          />
          <IconButton
            icon={Users}
            label={session?.linkSentGroup ? "Enviado al grupo (desmarcar)" : "Marcar enviado al grupo"}
            tone="violet"
            toggle
            active={Boolean(session?.linkSentGroup)}
            className="w-full"
            onClick={() => onToggleSession("linkSentGroup")}
          />
          <IconButton
            icon={Minus}
            label="Retroceder sesión (−1)"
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

          {program.sharedGroupKey && (
            <IconButton
              icon={Layers}
              label="Copiar enlace para grupos A y B"
              tone="violet"
              className="w-full"
              onClick={() => copyText("ab", zoomLink || meetingTitle, "Copiado para A y B")}
            />
          )}
          <IconButton
            icon={CalendarPlus}
            label="Agregar a Google Calendar"
            tone="sky"
            href={gcal}
            external
            className="w-full"
          />
          <IconButton
            icon={Download}
            label="Descargar archivo .ics"
            href={`/api/calendar/ics?from=${date}&to=${date}`}
            className="w-full"
          />
          <IconButton
            icon={Mail}
            label="Abrir plantillas de mensaje"
            tone="amber"
            href={`/mensajes?programId=${program.id}`}
            internal
            className="w-full"
          />
        </div>
      )}
    </div>
  );
}
