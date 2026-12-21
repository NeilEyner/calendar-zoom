"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import {
  AlignJustify,
  AlignLeft,
  Ban,
  Check,
  ClipboardPaste,
  Copy,
  Globe,
  Info,
  KeyRound,
  LayoutGrid,
  Link2,
  MessageCircle,
  Play,
  RotateCcw,
  Rocket,
  Search,
  Sparkles,
  UserRound,
  Users,
  Video,
  X,
  type LucideIcon,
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
import { IconButton, copyToClipboard, readFromClipboard } from "@/components/IconButton";
import type {
  PlatformServerDto,
  ProgramDto,
  TemplateDto,
  WorkspaceSettingsDto,
} from "@/lib/types";

const CAT_META: Record<string, { icon: LucideIcon; label: string }> = {
  INICIO_MODULO: { icon: Rocket, label: "Inicio de módulo" },
  CLASE_NO_INICIA: { icon: Ban, label: "Clase no inicia" },
  GRABACION: { icon: Video, label: "Grabación" },
  ACCESO_PLATAFORMA: { icon: KeyRound, label: "Acceso a plataforma" },
  TUTORIALES: { icon: Play, label: "Tutoriales" },
  ENLACE_ZOOM: { icon: Link2, label: "Enlace Zoom" },
  RECORDATORIO: { icon: Sparkles, label: "Recordatorio" },
};

// Nombre legible de cada dato que puede faltar
const VAR_LABEL: Record<string, string> = {
  docente: "Docente",
  enlace_zoom: "Enlace Zoom",
  hora: "Horario",
  programa: "Programa",
  programa_abreviado: "Programa",
  modulo: "Módulo",
  sesion: "Sesión",
  total_sesiones: "Total de sesiones",
  fecha: "Fecha",
  plataforma: "Plataforma",
  mi_nombre: "Tu nombre",
  saludo: "Saludo",
};

type Vars = Record<string, string | number | null | undefined>;

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

const isEmpty = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

/**
 * Arma el mensaje sin huecos: si una línea usa un dato que no existe,
 * la línea completa se omite. Así nunca queda "{docente}" ni "—" para llenar.
 */
function buildMessage(body: string, vars: Vars): { text: string; omitted: string[] } {
  const omitted = new Set<string>();
  const clean: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(vars)) clean[k] = isEmpty(v) ? "" : (v as string | number);

  const keep = body.split("\n").filter((line) => {
    const tokens = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    const missing = tokens.filter((t) => !(t in clean) || clean[t] === "");
    missing.forEach((t) => omitted.add(t));
    return missing.length === 0;
  });

  const joined = keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  let text = joined ? renderTemplate(joined, clean).text : "";

  // Red de seguridad: si la plantilla dejó algún {dato}, se quita esa línea
  if (/\{\w+\}/.test(text)) {
    text = text
      .split("\n")
      .filter((line) => {
        const left = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        left.forEach((t) => omitted.add(t));
        return left.length === 0;
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  return { text, omitted: [...omitted] };
}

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

  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [variant, setVariant] = useState<"COMPLETO" | "ABREVIADO">("COMPLETO");
  const [category, setCategory] = useState(initialCategory);
  const [progQuery, setProgQuery] = useState("");
  const [selectedProgramId, setSelectedProgramId] = useState(initialProgramId);
  const [selectedDomain, setSelectedDomain] = useState("");
  const [linkOverride, setLinkOverride] = useState("");
  const [draftText, setDraftText] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "ok" | "error">("idle");
  const [pasteError, setPasteError] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const allTemplates = useMemo(() => templates ?? [], [templates]);

  const categories = useMemo(
    () => Array.from(new Set(allTemplates.map((t) => t.category))),
    [allTemplates]
  );

  const visibleTemplates = useMemo(() => {
    const byVar = allTemplates.filter((t) => t.variant === variant);
    const list = byVar.length > 0 ? byVar : allTemplates;
    if (!category) return list;
    const byCat = list.filter((t) => t.category === category);
    return byCat.length > 0 ? byCat : list;
  }, [allTemplates, variant, category]);

  const activeTemplate = useMemo(
    () => visibleTemplates.find((t) => t.id === selectedTemplateId) ?? visibleTemplates[0],
    [visibleTemplates, selectedTemplateId]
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

  useEffect(() => {
    setLinkOverride("");
  }, [selectedProgramId]);

  const now = laPazNow();
  const domain =
    selectedDomain ||
    (platforms ?? []).find((pl) => pl.id === activeProgram?.platformServerId)?.domain ||
    (platforms ?? [])[0]?.domain ||
    "";

  const myName = settingsData?.workspace?.settings?.myName || "";

  const rendered = useMemo(() => {
    if (!activeTemplate) return { text: "", omitted: [] as string[] };

    // Sin programa = mensaje genérico: solo usa datos que valen para cualquier grupo
    const common: Vars = {
      saludo: greeting(now.minutes),
      mi_nombre: myName,
      fecha: formatDateEs(now.date),
      enlace_zoom: linkOverride || activeProgram?.savedZoomLink || "",
    };

    if (!activeProgram) {
      return buildMessage(activeTemplate.body, {
        ...common,
        plataforma: domain ? platformUrl(domain, "") : "",
      });
    }

    return buildMessage(activeTemplate.body, {
      ...common,
      programa_abreviado: shortName(activeProgram),
      programa: officialName(activeProgram),
      modulo: activeProgram.currentModule,
      sesion: activeProgram.currentSession,
      total_sesiones: activeProgram.totalSessions,
      docente: activeProgram.teacherName,
      hora:
        activeProgram.startTime && activeProgram.endTime
          ? formatTimeRange(activeProgram.startTime, activeProgram.endTime)
          : "",
      plataforma: domain ? platformUrl(domain, activeProgram.platformPath) : "",
    });
  }, [activeTemplate, activeProgram, myName, linkOverride, now.minutes, now.date, domain]);

  useEffect(() => {
    setDraftText(rendered.text);
    setCopyState("idle");
  }, [rendered.text]);

  const edited = draftText !== rendered.text;
  const omittedLabels = useMemo(() => {
    const seen = new Map<string, string>(); // etiqueta -> clave original
    for (const k of rendered.omitted) {
      const label = VAR_LABEL[k] ?? k.replace(/_/g, " ");
      if (!seen.has(label)) seen.set(label, k);
    }
    return [...seen.entries()];
  }, [rendered.omitted]);

  async function handleCopy() {
    if (!draftText.trim()) return;
    const ok = await copyToClipboard(draftText);
    if (ok) {
      vibrateShort();
      setCopyState("ok");
      setTimeout(() => setCopyState("idle"), 1600);
    } else {
      setCopyState("error");
      textareaRef.current?.select(); // el usuario puede copiar a mano
    }
  }

  async function pasteLink() {
    const t = await readFromClipboard();
    if (t) {
      setLinkOverride(t);
      setPasteError(false);
    } else {
      setPasteError(true);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-4 px-3 pb-28 pt-3 lg:max-w-5xl">
      {/* Encabezado + versión del mensaje */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <MessageCircle className="h-5 w-5" />
          </span>
          <h1 className="text-lg font-extrabold tracking-tight">Mensajes</h1>
        </div>

        <div
          role="group"
          aria-label="Versión del mensaje"
          className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          <IconButton
            icon={AlignJustify}
            size="sm"
            tone="indigo"
            toggle
            active={variant === "COMPLETO"}
            label="Mensaje completo"
            onClick={() => setVariant("COMPLETO")}
          />
          <IconButton
            icon={AlignLeft}
            size="sm"
            tone="amber"
            toggle
            active={variant === "ABREVIADO"}
            label="Mensaje corto"
            onClick={() => setVariant("ABREVIADO")}
          />
        </div>
      </div>

      <div className="space-y-4 lg:grid lg:grid-cols-5 lg:gap-4 lg:space-y-0">
        {/* ---------------- Columna izquierda: qué mensaje ---------------- */}
        <section className="space-y-3 lg:col-span-2" aria-label="Plantillas">
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Categorías">
              <IconButton
                icon={LayoutGrid}
                size="sm"
                tone="slate"
                toggle
                active={!category}
                label="Todas las categorías"
                onClick={() => setCategory("")}
              />
              {categories.map((c) => {
                const meta = CAT_META[c] ?? { icon: Sparkles, label: c.replace(/_/g, " ") };
                return (
                  <IconButton
                    key={c}
                    icon={meta.icon}
                    size="sm"
                    tone="indigo"
                    toggle
                    active={category === c}
                    label={meta.label}
                    onClick={() => setCategory(category === c ? "" : c)}
                  />
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {visibleTemplates.map((t) => {
              const meta = CAT_META[t.category] ?? { icon: Sparkles, label: t.category };
              const Icon = meta.icon;
              const active = activeTemplate?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedTemplateId(t.id)}
                  className={clsx(
                    "flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all cursor-pointer",
                    active
                      ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-100"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  )}
                >
                  <span
                    className={clsx(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      active
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">{t.name}</span>
                    <span className="block truncate text-[11px] opacity-70">{t.audience}</span>
                  </span>
                </button>
              );
            })}
            {visibleTemplates.length === 0 && (
              <p className="col-span-full rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400 dark:border-slate-700">
                No hay plantillas.
              </p>
            )}
          </div>
        </section>

        {/* ---------------- Columna derecha: a quién + vista previa ---------------- */}
        <div className="space-y-3 lg:col-span-3">
          {/* Destinatario */}
          <section
            aria-label="Destinatario"
            className="space-y-2.5 rounded-3xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  value={progQuery}
                  onChange={(e) => setProgQuery(e.target.value)}
                  placeholder="Buscar programa o docente"
                  aria-label="Buscar programa o docente"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-10 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                {progQuery && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda"
                    title="Limpiar búsqueda"
                    onClick={() => setProgQuery("")}
                    className="absolute right-1 top-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {(platforms ?? []).length > 1 && (
                <div className="flex shrink-0 items-center gap-1">
                  <Globe className="h-4 w-4 text-slate-400" aria-hidden />
                  <select
                    value={domain}
                    onChange={(e) => setSelectedDomain(e.target.value)}
                    aria-label="Servidor de la plataforma"
                    className="h-11 max-w-[9.5rem] rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(platforms ?? []).map((pl) => (
                      <option key={pl.id} value={pl.domain}>
                        {pl.domain}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Elegir destinatario">
              <button
                type="button"
                aria-pressed={!selectedProgramId}
                onClick={() => setSelectedProgramId("")}
                className={clsx(
                  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer",
                  !selectedProgramId
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                )}
              >
                <Users className="h-4 w-4" />
                <span>Cualquier grupo</span>
              </button>
              {filteredPrograms.slice(0, 14).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={selectedProgramId === p.id}
                  onClick={() => setSelectedProgramId(p.id)}
                  className={clsx(
                    "h-10 shrink-0 rounded-xl px-3 text-xs font-bold cursor-pointer",
                    selectedProgramId === p.id
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  {shortName(p)}
                </button>
              ))}
              {filteredPrograms.length === 0 && (
                <span className="px-2 py-2.5 text-xs text-slate-400">Sin resultados</span>
              )}
            </div>

            {activeProgram ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <UserRound className="h-3.5 w-3.5" />
                  {activeProgram.teacherName || "Sin docente"}
                </span>
                <span className="font-mono">
                  M{activeProgram.currentModule ?? "?"}·S{activeProgram.currentSession ?? "?"}
                </span>
              </p>
            ) : (
              <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
                Mensaje para cualquier grupo. Elige un programa para incluir docente, horario y enlace.
              </p>
            )}
          </section>

          {/* Vista previa */}
          <section
            aria-label="Vista previa del mensaje"
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            {omittedLabels.length > 0 && (
              <div
                role="status"
                className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-amber-50 p-2 text-xs dark:bg-amber-950/30"
              >
                <Info className="ml-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Datos omitidos" />
                {omittedLabels.map(([label, key]) => {
                  const chip =
                    "inline-flex h-8 items-center gap-1 rounded-lg bg-amber-100 px-2 font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200";
                  if (key === "enlace_zoom") {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={pasteLink}
                        title="Pegar el enlace de Zoom del portapapeles"
                        className={clsx(chip, "cursor-pointer ring-1 ring-amber-400 hover:bg-amber-200")}
                      >
                        <ClipboardPaste className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    );
                  }
                  if (key === "mi_nombre") {
                    return (
                      <Link
                        key={key}
                        href="/ajustes"
                        title="Configura tu nombre en Ajustes"
                        className={clsx(chip, "ring-1 ring-amber-400 hover:bg-amber-200")}
                      >
                        {label}
                      </Link>
                    );
                  }
                  return (
                    <span key={key} className={chip}>
                      {label}
                    </span>
                  );
                })}
                {pasteError && (
                  <span className="basis-full px-1 text-[11px] text-amber-800 dark:text-amber-300">
                    No se pudo leer el portapapeles. Permite el acceso o pega el enlace en el mensaje.
                  </span>
                )}
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={10}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              aria-label="Texto del mensaje"
              className="min-h-48 w-full resize-y rounded-2xl border border-slate-200 bg-emerald-50/40 p-3.5 text-[15px] leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
            />

            {copyState === "error" && (
              <p role="alert" className="px-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                No se pudo copiar automáticamente. El texto quedó seleccionado: cópialo manualmente.
              </p>
            )}

            {/* Acciones: siempre a la mano, por encima de la barra inferior */}
            <div className="sticky bottom-20 z-20 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-lg backdrop-blur lg:bottom-24 dark:border-slate-700 dark:bg-slate-900/95">
              {edited && (
                <IconButton
                  icon={RotateCcw}
                  label="Volver al texto original de la plantilla"
                  size="lg"
                  onClick={() => setDraftText(rendered.text)}
                />
              )}
              <IconButton
                icon={copyState === "ok" ? Check : Copy}
                label={copyState === "ok" ? "Copiado" : "Copiar mensaje"}
                tone={copyState === "ok" ? "emerald" : "indigo"}
                active
                size="lg"
                disabled={!draftText.trim()}
                className="flex-1"
                onClick={handleCopy}
              />
              <IconButton
                icon={MessageCircle}
                label="Enviar por WhatsApp"
                tone="emerald"
                active
                size="lg"
                disabled={!draftText.trim()}
                className="flex-1"
                href={whatsappUrl(activeProgram?.contactPhone, draftText)}
                external
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function MensajesPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-slate-400">Cargando…</div>}>
      <MensajesInner />
    </Suspense>
  );
}
