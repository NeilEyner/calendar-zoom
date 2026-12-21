"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Ban, Check, Copy, KeyRound, Link2, MessageCircle, Play, Rocket, Search, Video } from "lucide-react";
import clsx from "clsx";
import { laPazNow } from "@/lib/scheduling";
import {
  formatDateEs,
  formatTimeRange,
  greeting,
  officialName,
  platformUrl,
  renderTemplate,
  shortName,
  whatsappUrl,
} from "@/lib/text";
import { vibrateShort } from "@/lib/ui-format";
import type {
  PlatformServerDto,
  ProgramDto,
  TemplateDto,
  WorkspaceSettingsDto,
} from "@/lib/types";

const CAT_BUTTONS = [
  { key: "INICIO_MODULO", icon: Rocket, label: "Inicio" },
  { key: "CLASE_NO_INICIA", icon: Ban, label: "No inicia" },
  { key: "GRABACION", icon: Video, label: "Grabación" },
  { key: "ACCESO_PLATAFORMA", icon: KeyRound, label: "Acceso" },
  { key: "TUTORIALES", icon: Play, label: "Tutorial" },
  { key: "ENLACE_ZOOM", icon: Link2, label: "Enlace" },
];

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

function MensajesInner() {
  const searchParams = useSearchParams();
  const initialProgramId = searchParams.get("programId") || "";
  const initialCategory = searchParams.get("category") || "INICIO_MODULO";

  const { data: templates = [] } = useSWR<TemplateDto[]>("/api/templates", fetcher);
  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: platforms = [] } = useSWR<PlatformServerDto[]>("/api/platforms", fetcher);
  const { data: settingsData } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher
  );

  const [category, setCategory] = useState(initialCategory);
  const [variant, setVariant] = useState<"COMPLETO" | "ABREVIADO">("COMPLETO");
  const [progQuery, setProgQuery] = useState("");
  const [selectedProgramId, setSelectedProgramId] = useState(initialProgramId);
  const [copied, setCopied] = useState(false);

  const filteredPrograms = useMemo(() => {
    const q = progQuery.trim().toLowerCase();
    if (!q) return programs ?? [];
    return (programs ?? []).filter((p) =>
      `${p.code ?? ""} ${p.versionRaw ?? ""} ${p.teacherName ?? ""}`.toLowerCase().includes(q)
    );
  }, [programs, progQuery]);

  const activeProgram = useMemo(
    () =>
      (programs ?? []).find((p) => p.id === selectedProgramId) ??
      filteredPrograms[0] ??
      programs?.[0],
    [programs, selectedProgramId, filteredPrograms]
  );

  const activeTemplate = useMemo(() => {
    const list = (templates ?? []).filter((t) => t.category === category);
    return (
      list.find((t) => t.variant === variant) ??
      list[0] ??
      (templates ?? []).find((t) => t.variant === variant) ??
      templates?.[0]
    );
  }, [templates, category, variant]);

  const now = laPazNow();
  const domain =
    platforms?.find((pl) => pl.id === activeProgram?.platformServerId)?.domain ??
    platforms?.[0]?.domain ??
    "";

  const rendered = useMemo(() => {
    if (!activeTemplate) return { text: "", missing: [] as string[] };
    return renderTemplate(activeTemplate.body, {
      saludo: greeting(now.minutes),
      mi_nombre: settingsData?.workspace?.settings?.myName || "",
      programa_abreviado: activeProgram ? shortName(activeProgram) : "",
      programa: activeProgram ? officialName(activeProgram) : "",
      modulo: activeProgram?.currentModule ?? "",
      sesion: activeProgram?.currentSession ?? "",
      total_sesiones: activeProgram?.totalSessions ?? "",
      docente: activeProgram?.teacherName ?? "",
      fecha: formatDateEs(now.date),
      hora: activeProgram ? formatTimeRange(activeProgram.startTime, activeProgram.endTime) : "",
      enlace_zoom: activeProgram?.savedZoomLink ?? "",
      plataforma: platformUrl(domain, activeProgram?.platformPath),
    });
  }, [activeTemplate, activeProgram, settingsData, now.minutes, now.date, domain]);

  async function handleCopy() {
    if (!rendered.text) return;
    await navigator.clipboard.writeText(rendered.text);
    vibrateShort();
    setCopied(true);
    setTimeout(() => setCopied(false), 600);
  }

  const parts = rendered.text.split(/(\{\w+\})/g);

  return (
    <div className="mx-auto max-w-[720px] space-y-4 px-3 pt-3 pb-24">
      {/* Categorías como botones-ícono + Aa */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1">
          {CAT_BUTTONS.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.key}
                type="button"
                aria-label={c.label}
                title={c.label}
                onClick={() => setCategory(c.key)}
                className={clsx(
                  "flex h-12 min-w-12 shrink-0 items-center justify-center rounded-2xl px-3 transition-all cursor-pointer",
                  category === c.key
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-700 border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                )}
              >
                <Icon className="h-5 w-5" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Cambiar abreviado/completo"
          title={variant === "COMPLETO" ? "Completo (tocar para abreviar)" : "Abreviado"}
          onClick={() => setVariant((v) => (v === "COMPLETO" ? "ABREVIADO" : "COMPLETO"))}
          className={clsx(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-mono text-sm font-bold cursor-pointer",
            variant === "ABREVIADO"
              ? "bg-amber-500 text-white"
              : "bg-white border border-slate-200 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          )}
        >
          Aa
        </button>
      </div>

      {/* Buscador de programa por sigla */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
          <input
            value={progQuery}
            onChange={(e) => setProgQuery(e.target.value)}
            placeholder="Sigla (DEDEM, MIC...)"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-3 text-sm font-semibold dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {filteredPrograms.slice(0, 12).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProgramId(p.id)}
              className={clsx(
                "shrink-0 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer",
                activeProgram?.id === p.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-white border border-slate-200 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              {shortName(p)}
            </button>
          ))}
        </div>
      </div>

      {/* Texto armado */}
      <div className="whitespace-pre-wrap rounded-3xl border border-slate-200 bg-white p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-900">
        {parts.map((part, i) =>
          /^\{\w+\}$/.test(part) ? (
            <mark
              key={i}
              className="rounded bg-rose-100 px-1 py-0.5 font-mono text-xs font-bold text-rose-700 dark:bg-rose-900/60 dark:text-rose-200"
            >
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </div>

      {/* Acciones 1 toque */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar mensaje"
          className={clsx(
            "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white cursor-pointer transition-colors",
            copied ? "bg-emerald-600" : "bg-indigo-600 hover:bg-indigo-700"
          )}
        >
          {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          <span>{copied ? "✓" : "Copiar"}</span>
        </button>

        <a
          href={whatsappUrl(
            activeProgram?.isCoordinator ? activeProgram.contactPhone : null,
            rendered.text
          )}
          target="_blank"
          rel="noreferrer"
          aria-label="Enviar por WhatsApp"
          className="flex h-12 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-5 w-5" />
        </a>
      </div>
    </div>
  );
}

export default function MensajesPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-slate-400">...</div>}>
      <MensajesInner />
    </Suspense>
  );
}
