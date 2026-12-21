"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { TemplatePicker } from "@/components/TemplatePicker";
import type {
  PlatformServerDto,
  ProgramDto,
  TemplateDto,
  WorkspaceSettingsDto,
} from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

function MensajesContent() {
  const searchParams = useSearchParams();
  const initialProgramId = searchParams.get("programId") || undefined;
  const initialCategory = searchParams.get("category") || undefined;

  const { data: templates = [], mutate: mutateTemplates } = useSWR<TemplateDto[]>(
    "/api/templates",
    fetcher
  );
  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: platforms = [] } = useSWR<PlatformServerDto[]>("/api/platforms", fetcher);
  const { data: settingsData } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher
  );

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("RECORDATORIO");
  const [variant, setVariant] = useState<"COMPLETO" | "ABREVIADO">("COMPLETO");
  const [body, setBody] = useState("");

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category, variant, body }),
    });
    if (res.ok) {
      setShowNew(false);
      setName("");
      setBody("");
      mutateTemplates();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mensajes y plantillas</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Elige un programa, revisa las variables resaltadas si falta algún dato, y copia o envía por WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva plantilla</span>
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreateTemplate}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre de la plantilla"
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Categoría (ej. INICIO_MODULO)"
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as "COMPLETO" | "ABREVIADO")}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="COMPLETO">COMPLETO</option>
              <option value="ABREVIADO">ABREVIADO</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Variables: {saludo}, {mi_nombre}, {programa_abreviado}, {programa}, {modulo}, {sesion}, {total_sesiones}, {docente}, {fecha}, {hora}, {enlace_zoom}, {plataforma}"
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
            >
              Guardar plantilla
            </button>
          </div>
        </form>
      )}

      <TemplatePicker
        templates={templates ?? []}
        programs={programs ?? []}
        platforms={platforms ?? []}
        myName={settingsData?.workspace?.settings?.myName}
        initialProgramId={initialProgramId}
        initialCategory={initialCategory}
      />
    </div>
  );
}

export default function MensajesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Cargando plantillas...</div>}>
      <MensajesContent />
    </Suspense>
  );
}
