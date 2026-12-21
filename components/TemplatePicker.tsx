"use client";

import { useMemo, useState } from "react";
import { AlertCircle, MessageCircle } from "lucide-react";
import clsx from "clsx";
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
import { laPazNow } from "@/lib/scheduling";
import { CopyButton } from "./CopyButton";
import type { PlatformServerDto, ProgramDto, TemplateDto } from "@/lib/types";

export function TemplatePicker({
  templates,
  programs,
  platforms,
  myName,
  initialProgramId,
  initialCategory,
}: {
  templates: TemplateDto[];
  programs: ProgramDto[];
  platforms: PlatformServerDto[];
  myName?: string;
  initialProgramId?: string;
  initialCategory?: string;
}) {
  const [selectedProgramId, setSelectedProgramId] = useState(initialProgramId || programs[0]?.id || "");
  const [variant, setVariant] = useState<"COMPLETO" | "ABREVIADO">("COMPLETO");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || "");
  const [selectedDomain, setSelectedDomain] = useState("");
  const [customLink, setCustomLink] = useState("");

  const program = useMemo(
    () => programs.find((p) => p.id === selectedProgramId),
    [programs, selectedProgramId]
  );

  const filteredTemplates = useMemo(() => {
    const byVariant = templates.filter((t) => t.variant === variant);
    const list = byVariant.length > 0 ? byVariant : templates;
    if (!selectedCategory) return list;
    const byCat = list.filter((t) => t.category === selectedCategory);
    return byCat.length > 0 ? byCat : templates.filter((t) => t.category === selectedCategory);
  }, [templates, variant, selectedCategory]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const activeTemplate =
    filteredTemplates.find((t) => t.id === selectedTemplateId) ?? filteredTemplates[0];

  const categories = useMemo(
    () => Array.from(new Set(templates.map((t) => t.category))),
    [templates]
  );

  const now = laPazNow();
  const defaultDomain =
    selectedDomain ||
    platforms.find((pl) => pl.id === program?.platformServerId)?.domain ||
    platforms[0]?.domain ||
    "";

  const rendered = useMemo(() => {
    if (!activeTemplate) return { text: "", missing: [] as string[] };
    return renderTemplate(activeTemplate.body, {
      saludo: greeting(now.minutes),
      mi_nombre: myName || "",
      programa_abreviado: program ? shortName(program) : "",
      programa: program ? officialName(program) : "",
      modulo: program?.currentModule ?? "",
      sesion: program?.currentSession ?? "",
      total_sesiones: program?.totalSessions ?? "",
      docente: program?.teacherName ?? "",
      fecha: formatDateEs(now.date),
      hora: program ? formatTimeRange(program.startTime, program.endTime) : "",
      enlace_zoom: customLink || program?.savedZoomLink || "",
      plataforma: platformUrl(defaultDomain, program?.platformPath),
    });
  }, [activeTemplate, program, myName, now.minutes, now.date, customLink, defaultDomain]);

  // Resaltar {variables} faltantes en la vista previa
  const highlightedParts = useMemo(() => {
    return rendered.text.split(/(\{\w+\})/g);
  }, [rendered.text]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Programa
          </label>
          <select
            value={selectedProgramId}
            onChange={(e) => setSelectedProgramId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {shortName(p)} {p.teacherName ? `— ${p.teacherName}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Categoría
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Variante
          </label>
          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            {(["COMPLETO", "ABREVIADO"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVariant(v)}
                className={clsx(
                  "flex-1 rounded-lg py-1 text-xs font-medium transition-colors cursor-pointer",
                  variant === v
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                    : "text-slate-600 dark:text-slate-400"
                )}
              >
                {v === "COMPLETO" ? "Completo" : "Abreviado"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Servidor Plataforma
          </label>
          <select
            value={defaultDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {platforms.map((pl) => (
              <option key={pl.id} value={pl.domain}>
                {pl.domain}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Plantillas ({filteredTemplates.length})
          </div>
          <div className="space-y-1.5">
            {filteredTemplates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTemplateId(t.id)}
                className={clsx(
                  "w-full rounded-xl border px-3 py-2 text-left text-sm transition-colors cursor-pointer",
                  activeTemplate?.id === t.id
                    ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                    : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70"
                )}
              >
                <div className="font-medium">{t.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {t.audience} · {t.variant}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Enlace Zoom (opcional si ya está guardado en el programa)
            </label>
            <input
              type="text"
              value={customLink}
              onChange={(e) => setCustomLink(e.target.value)}
              placeholder={program?.savedZoomLink || "https://us02web.zoom.us/j/..."}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          {rendered.missing.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Faltan datos: <strong>{rendered.missing.map((m) => `{${m}}`).join(", ")}</strong>
              </span>
            </div>
          )}

          <div className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-900">
            {highlightedParts.map((part, i) =>
              /^\{\w+\}$/.test(part) ? (
                <mark
                  key={i}
                  className="rounded bg-rose-100 px-1 py-0.5 font-mono text-xs text-rose-700 dark:bg-rose-900/60 dark:text-rose-200"
                >
                  {part}
                </mark>
              ) : (
                <span key={i}>{part}</span>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={rendered.text} label="Copiar mensaje" size="md" />
            <a
              href={whatsappUrl(program?.isCoordinator ? program.contactPhone : null, rendered.text)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar por WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
