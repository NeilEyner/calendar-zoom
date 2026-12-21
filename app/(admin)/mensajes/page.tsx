"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import {
  Ban,
  Check,
  Copy,
  Globe,
  KeyRound,
  Link2,
  MessageCircle,
  Play,
  Rocket,
  Search,
  Sparkles,
  Video,
} from "lucide-react";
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

const CAT_META: Record<string, { icon: typeof Rocket; label: string }> = {
  INICIO_MODULO: { icon: Rocket, label: "Inicio módulo" },
  CLASE_NO_INICIA: { icon: Ban, label: "No inicia" },
  GRABACION: { icon: Video, label: "Grabación" },
  ACCESO_PLATAFORMA: { icon: KeyRound, label: "Acceso" },
  TUTORIALES: { icon: Play, label: "Tutoriales" },
  ENLACE_ZOOM: { icon: Link2, label: "Enlace Zoom" },
  RECORDATORIO: { icon: Sparkles, label: "Recordatorio" },
};

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

function MensajesInner() {
  const searchParams = useSearchParams();
  const initialProgramId = searchParams.get("programId") || "";
  const initialCategory = searchParams.get("category") || "";

  const { data: templates = [] } = useSWR<TemplateDto[]>("/api/templates", fetcher);
  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: platforms = [] } = useSWR<PlatformServerDto[]>("/api/platforms", fetcher);
  const { data: settingsData } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher
  );

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [variant, setVariant] = useState<"COMPLETO" | "ABREVIADO">("COMPLETO");
  const [progQuery, setProgQuery] = useState("");
  const [selectedProgramId, setSelectedProgramId] = useState<string>(initialProgramId);
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [draftText, setDraftText] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const visibleTemplates = useMemo(() => {
    const byVar = (templates ?? []).filter((t) => t.variant === variant);
    const list = byVar.length > 0 ? byVar : templates ?? [];
    if (initialCategory) {
      const catList = list.filter((t) => t.category === initialCategory);
      if (catList.length > 0) return catList;
    }
    return list;
  }, [templates, variant, initialCategory]);

  const activeTemplate = useMemo(
    () =>
      visibleTemplates.find((t) => t.id === selectedTemplateId) ??
      visibleTemplates[0] ??
      templates?.[0],
    [visibleTemplates, selectedTemplateId, templates]
  );

  const filteredPrograms = useMemo(() => {
    const q = progQuery.trim().toLowerCase();
    const list = (programs ?? []).filter((p) => p.status !== "MONOGRAFIA");
    if (!q) return list;
    return list.filter((p) =>
      `${p.code ?? ""} ${p.versionRaw ?? ""} ${p.teacherName ?? ""}`.toLowerCase().includes(q)
    );
  }, [programs, progQuery]);

  const activeProgram = useMemo(
    () => (selectedProgramId ? (programs ?? []).find((p) => p.id === selectedProgramId) : undefined),
    [programs, selectedProgramId]
  );

  const now = laPazNow();
  const domain =
    selectedDomain ||
    platforms?.find((pl) => pl.id === activeProgram?.platformServerId)?.domain ||
    platforms?.[0]?.domain ||
    "";

  const rendered = useMemo(() => {
    if (!activeTemplate) return { text: "", missing: [] as string[] };

    if (!activeProgram) {
      // Modo genérico para enviar a cualquier grupo
      return renderTemplate(activeTemplate.body, {
        saludo: greeting(now.minutes),
        mi_nombre: settingsData?.workspace?.settings?.myName || "Posgrado UPEA",
        programa_abreviado: "su programa",
        programa: "el programa de Posgrado",
        modulo: "actual",
        sesion: "de hoy",
        total_sesiones: "4",
        docente: "",
        fecha: formatDateEs(now.date),
        hora: "en su horario establecido",
        enlace_zoom: "",
        plataforma: platformUrl(domain, ""),
      });
    }

    return renderTemplate(activeTemplate.body, {
      saludo: greeting(now.minutes),
      mi_nombre: settingsData?.workspace?.settings?.myName || "",
      programa_abreviado: shortName(activeProgram),
      programa: officialName(activeProgram),
      modulo: activeProgram.currentModule ?? "",
      sesion: activeProgram.currentSession ?? "",
      total_sesiones: activeProgram.totalSessions ?? "",
      docente: activeProgram.teacherName ?? "",
      fecha: formatDateEs(now.date),
      hora: formatTimeRange(activeProgram.startTime, activeProgram.endTime),
      enlace_zoom: activeProgram.savedZoomLink ?? "",
      plataforma: platformUrl(domain, activeProgram.platformPath),
    });
  }, [activeTemplate, activeProgram, settingsData, now.minutes, now.date, domain]);

  useEffect(() => {
    setDraftText(rendered.text);
  }, [rendered.text]);

  async function handleCopy() {
    if (!draftText.trim()) return;
    await navigator.clipboard.writeText(draftText);
    vibrateShort();
    setCopied(true);
    setTimeout(() => setCopied(false), 700);
  }

  return (
    <div className="mx-auto max-w-[720px] lg:max-w-4xl space-y-4 px-3 pt-3 pb-24">
      {/* Encabezado rápido + Aa */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-emerald-600" />
          <h1 className="text-lg font-extrabold tracking-tight">Mensajes WhatsApp</h1>
        </div>
        <button
          type="button"
          aria-label="Cambiar completo/abreviado"
          title={variant === "COMPLETO" ? "Completo" : "Abreviado"}
          onClick={() => setVariant((v) => (v === "COMPLETO" ? "ABREVIADO" : "COMPLETO"))}
          className={clsx(
            "flex h-11 items-center gap-1.5 rounded-2xl px-3 font-mono text-xs font-bold cursor-pointer",
            variant === "ABREVIADO"
              ? "bg-amber-500 text-white"
              : "bg-white border border-slate-200 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          )}
        >
          <span>Aa</span>
          <span className="font-sans">{variant === "COMPLETO" ? "Completo" : "Corto"}</span>
        </button>
      </div>

      {/* Selector visual de plantillas */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {visibleTemplates.map((t) => {
          const meta = CAT_META[t.category] ?? { icon: Sparkles, label: t.category };
          const Icon = meta.icon;
          const active = activeTemplate?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTemplateId(t.id)}
              className={clsx(
                "flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all cursor-pointer",
                active
                  ? "border-indigo-500 bg-indigo-50 text-indigo-900 shadow-xs dark:bg-indigo-950/60 dark:text-indigo-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              )}
            >
              <div
                className={clsx(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">{t.name}</div>
                <div className="text-[10px] opacity-70">{t.audience}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Destinatario: Genérico (cualquier grupo) o Programa específico + Plataforma */}
      <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={progQuery}
              onChange={(e) => setProgQuery(e.target.value)}
              placeholder="Filtrar programa..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-slate-400" />
            <select
              value={domain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
            >
              {(platforms ?? []).map((pl) => (
                <option key={pl.id} value={pl.domain}>
                  {pl.domain}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedProgramId("")}
            className={clsx(
              "shrink-0 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer",
              !selectedProgramId
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            )}
          >
            Genérico (cualquier grupo)
          </button>
          {filteredPrograms.slice(0, 12).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProgramId(p.id)}
              className={clsx(
                "shrink-0 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer",
                selectedProgramId === p.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              )}
            >
              {shortName(p)}
            </button>
          ))}
        </div>
      </div>

      {/* Vista previa editable y clara para WhatsApp */}
      <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {rendered.missing.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <span className="font-semibold">Completar si aplica:</span>
            {rendered.missing.map((m) => (
              <span
                key={m}
                className="rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold dark:bg-amber-950"
              >
                {`{${m}}`}
              </span>
            ))}
          </div>
        )}

        <textarea
          rows={8}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-emerald-50/30 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
        />

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className={clsx(
              "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white cursor-pointer transition-colors",
              copied ? "bg-emerald-600" : "bg-indigo-600 hover:bg-indigo-700"
            )}
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            <span>{copied ? "Copiado" : "Copiar mensaje"}</span>
          </button>

          <a
            href={whatsappUrl(activeProgram?.contactPhone, draftText)}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-5 w-5" />
            <span>Enviar a WhatsApp</span>
          </a>
        </div>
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
