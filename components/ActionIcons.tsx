"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Mail,
  MessageCircle,
  Minus,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import clsx from "clsx";
import { buildMeetingTitle, googleCalendarUrl, shortName, whatsappUrl } from "@/lib/text";
import { vibrateShort } from "@/lib/ui-format";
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
  onEdit: () => void;
  onSaveLink: (link: string) => void;
  onSavePhone: (phone: string) => void;
  onToast: (msg: string) => void;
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
  onEdit,
  onSaveLink,
  onSavePhone,
  onToast,
}: ActionIconsProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState(program.savedZoomLink ?? "");
  const [phoneDraft, setPhoneDraft] = useState(program.contactPhone ?? "");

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
    try {
      await navigator.clipboard.writeText(text);
      vibrateShort();
      setCopiedKey(key);
      onToast(toastMsg);
      setTimeout(() => setCopiedKey(null), 500);
    } catch {
      onToast("No se pudo copiar");
    }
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
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* 3 primeros siempre visibles: Copiar título, Copiar/Pegar enlace, WhatsApp + Teléfono */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Copiar título Zoom"
            title="Copiar título Zoom"
            onClick={() => copyText("title", meetingTitle, "Título copiado")}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              copiedKey === "title"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            )}
          >
            {copiedKey === "title" ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          </button>

          <button
            type="button"
            aria-label={zoomLink ? "Copiar enlace Zoom" : "Agregar enlace Zoom"}
            title={zoomLink ? "Copiar enlace Zoom (doble clic para editar)" : "Sin enlace — tocar para agregar"}
            onClick={() => {
              if (zoomLink) {
                copyText("link", zoomLink, "Enlace copiado");
              } else {
                setPasteOpen((v) => !v);
                setPhoneOpen(false);
              }
            }}
            onDoubleClick={() => {
              setLinkDraft(zoomLink);
              setPasteOpen(true);
              setPhoneOpen(false);
            }}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              copiedKey === "link"
                ? "bg-emerald-600 text-white"
                : zoomLink
                  ? "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  : "bg-amber-100 text-amber-800 ring-1 ring-amber-400 hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-300"
            )}
          >
            {copiedKey === "link" ? <Check className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
          </button>

          <a
            href={whatsappUrl(program.contactPhone, waText)}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir WhatsApp"
            title={program.contactPhone ? `WhatsApp (${program.contactPhone})` : "WhatsApp"}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300"
          >
            <MessageCircle className="h-5 w-5" />
          </a>

          <button
            type="button"
            aria-label={program.contactPhone ? "Editar número docente" : "Agregar número docente"}
            title={program.contactPhone ? `Tel: ${program.contactPhone}` : "Agregar número"}
            onClick={() => {
              setPhoneDraft(program.contactPhone ?? "");
              setPhoneOpen((v) => !v);
              setPasteOpen(false);
            }}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              program.contactPhone
                ? "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                : "bg-amber-100/70 text-amber-800 hover:bg-amber-200 dark:bg-amber-950/50 dark:text-amber-300"
            )}
          >
            <Phone className="h-5 w-5" />
          </button>
        </div>

        {/* Estados rápidos + Más */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Marcar clase realizada"
            title="Marcar clase realizada"
            onClick={() => onToggleSession("sessionDone")}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              session?.sessionDone
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <CheckCircle2 className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Marcar video subido a YouTube"
            title="Marcar video subido a YouTube"
            onClick={() => onToggleSession("youtubeUploaded")}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              session?.youtubeUploaded
                ? "bg-rose-600 text-white"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
            )}
          >
            <Video className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Más acciones"
            title="Más acciones"
            onClick={() => setMenuOpen((v) => !v)}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-2xl transition-colors cursor-pointer",
              menuOpen
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Editor rápido de enlace Zoom */}
      {pasteOpen && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-2 dark:border-amber-800 dark:bg-amber-950/40">
          <Link2 className="ml-1 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <input
            type="url"
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
            placeholder="https://us02web.zoom.us/j/..."
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            autoFocus
          />
          <button
            type="button"
            aria-label="Guardar enlace"
            title="Guardar enlace"
            onClick={() => {
              onSaveLink(linkDraft.trim());
              setPasteOpen(false);
            }}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white cursor-pointer"
          >
            <Check className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Editor rápido de número de teléfono */}
      {phoneOpen && (
        <div className="flex items-center gap-2 rounded-2xl border border-indigo-300 bg-indigo-50 p-2 dark:border-indigo-800 dark:bg-indigo-950/40">
          <Phone className="ml-1 h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-300" />
          <input
            type="tel"
            inputMode="tel"
            value={phoneDraft}
            onChange={(e) => setPhoneDraft(e.target.value)}
            placeholder="Ej. 60599076"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            autoFocus
          />
          <button
            type="button"
            aria-label="Guardar número"
            title="Guardar número"
            onClick={() => {
              onSavePhone(phoneDraft.trim());
              setPhoneOpen(false);
            }}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white cursor-pointer"
          >
            <Check className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Menú secundario bajo ⋯ */}
      {menuOpen && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            aria-label="Editar enlace Zoom"
            title="Editar enlace Zoom"
            onClick={() => {
              setLinkDraft(zoomLink);
              setPasteOpen(true);
              setPhoneOpen(false);
              setMenuOpen(false);
            }}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <Link2 className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Enlace enviado al docente"
            title="Enlace enviado al docente"
            onClick={() => onToggleSession("linkSentTeacher")}
            className={clsx(
              "flex h-12 w-12 items-center justify-center rounded-xl cursor-pointer",
              session?.linkSentTeacher
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <UserCheck className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Enlace enviado al grupo"
            title="Enlace enviado al grupo"
            onClick={() => onToggleSession("linkSentGroup")}
            className={clsx(
              "flex h-12 w-12 items-center justify-center rounded-xl cursor-pointer",
              session?.linkSentGroup
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <Users className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Retroceder sesión (-1)"
            title="Retroceder sesión (-1)"
            onClick={() => onAdvance(-1)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <Minus className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Avanzar sesión (+1)"
            title="Avanzar sesión (+1)"
            onClick={() => onAdvance(1)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>

          {program.sharedGroupKey && (
            <button
              type="button"
              aria-label="Copiar para A y B"
              title="Copiar enlace para A y B"
              onClick={() => copyText("ab", zoomLink || meetingTitle, "Copiado para A y B")}
              className="flex h-12 px-3 items-center gap-1 rounded-xl bg-violet-100 text-xs font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200 cursor-pointer"
            >
              <Users className="h-4 w-4" />
              <span>A/B</span>
            </button>
          )}

          <a
            href={gcal}
            target="_blank"
            rel="noreferrer"
            aria-label="Agregar a Google Calendar"
            title="Google Calendar"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200"
          >
            <CalendarPlus className="h-5 w-5" />
          </a>

          <a
            href={`/api/calendar/ics?from=${date}&to=${date}`}
            aria-label="Descargar .ics"
            title="Descargar .ics"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-5 w-5" />
          </a>

          <Link
            href={`/mensajes?programId=${program.id}`}
            aria-label="Abrir plantillas de mensaje"
            title="Plantillas de mensaje"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200"
          >
            <Mail className="h-5 w-5" />
          </Link>

          <button
            type="button"
            aria-label="Editar programa o sesión"
            title="Editar"
            onClick={() => {
              setMenuOpen(false);
              onEdit();
            }}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Pencil className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
