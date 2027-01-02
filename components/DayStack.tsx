"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import useSWR, { preload } from "swr";
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Mail,
  Pencil,
  Rocket,
  Search,
  UserX,
  X,
} from "lucide-react";
import clsx from "clsx";
import { addDays, laPazNow, type Issue, type Slot } from "@/lib/scheduling";
import { shortName, versionSearchKeys, whatsappGroupDisplay } from "@/lib/text";
import { formatShortRange } from "@/lib/ui-format";
import { DayCard } from "./DayCard";
import { IconButton } from "./IconButton";
import { EditSheet } from "./EditSheet";
import { QuickNotesDock } from "./QuickNotesDock";
import type {
  MonographDto,
  PlatformServerDto,
  ProgramDto,
  SessionDto,
  WorkspaceSettingsDto,
  ZoomAccountDto,
} from "@/lib/types";

interface DaysPayload {
  from: string;
  to: string;
  today: string;
  nowMinutes: number;
  minBuffer: number;
  settings: WorkspaceSettingsDto;
  programs: ProgramDto[];
  accounts: ZoomAccountDto[];
  platforms: PlatformServerDto[];
  monographs?: MonographDto[];
  sessions: SessionDto[];
  slots: Slot[];
  issues: Issue[];
  todayFree: { free: { accountId: string; name: string }[] };
  previousPendingVideos: SessionDto[];
}

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

export function DayStack() {
  const initialNow = laPazNow();
  const [centerDate, setCenterDate] = useState(initialNow.date);
  const [nowMinutes, setNowMinutes] = useState(initialNow.minutes);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [monoOpen, setMonoOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ProgramDto | null | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);
  const [moduleBanner, setModuleBanner] = useState<{ programId: string; text: string } | null>(
    null
  );
  const [mod5Prompt, setMod5Prompt] = useState<{ programId: string; nextModule: number } | null>(
    null
  );
  const [mod5SessionDate, setMod5SessionDate] = useState(initialNow.date);
  const [deliveryPrompt, setDeliveryPrompt] = useState<{ programId: string; title: string } | null>(
    null
  );
  const [deliveryDate, setDeliveryDate] = useState(addDays(initialNow.date, 7));
  const [searchQuery, setSearchQuery] = useState("");

  const fromDate = centerDate;
  const toDate = addDays(centerDate, 1);

  const apiUrl = `/api/days?from=${fromDate}&n=2`;
  const { data, isLoading, mutate } = useSWR<DaysPayload>(apiUrl, fetcher, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  useEffect(() => {
    const id = setInterval(() => {
      setNowMinutes(laPazNow().minutes);
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    preload(`/api/days?from=${addDays(fromDate, -1)}&n=2`, fetcher);
    preload(`/api/days?from=${addDays(fromDate, 1)}&n=2`, fetcher);
  }, [fromDate]);

  useEffect(() => {
    if (expandedDate || editingProgram !== undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setCenterDate((d) => addDays(d, -1));
      if (e.key === "ArrowRight") setCenterDate((d) => addDays(d, 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expandedDate, editingProgram]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  }, []);

  const today = data?.today ?? initialNow.date;
  const dates = useMemo(() => [fromDate, toDate], [fromDate, toDate]);

  const programsMap = useMemo(
    () => new Map((data?.programs ?? []).map((p) => [p.id, p])),
    [data?.programs]
  );

  const sessionsMap = useMemo(
    () => new Map((data?.sessions ?? []).map((s) => [`${s.programId}|${s.date}`, s])),
    [data?.sessions]
  );

  const issueMap = useMemo(() => {
    const map = new Map<string, Issue["type"]>();
    for (const iss of data?.issues ?? []) {
      if (iss.type === "OVERLAP" || !map.has(iss.a.id)) map.set(iss.a.id, iss.type);
      if (iss.type === "OVERLAP" || !map.has(iss.b.id)) map.set(iss.b.id, iss.type);
    }
    return map;
  }, [data?.issues]);

  const accountsMap = useMemo(
    () => new Map((data?.accounts ?? []).map((a) => [a.id, a])),
    [data?.accounts]
  );

  const matchesSearch = useCallback(
    (p: ProgramDto, extra?: string | null) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      const accName = p.zoomAccountId ? accountsMap.get(p.zoomAccountId)?.name : "";
      const hay = [
        p.code,
        p.fullName,
        p.whatsappGroupName,
        p.versionRaw,
        p.teacherName,
        p.modality,
        accName,
        extra,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (hay.includes(q)) return true;
      const qKeys = versionSearchKeys(q).map((k) => k.toLowerCase());
      if (p.versionNumber && qKeys.includes(String(p.versionNumber))) return true;
      const pKeys = versionSearchKeys(p.versionRaw).map((k) => k.toLowerCase());
      return pKeys.some((k) => k.includes(q));
    },
    [searchQuery, accountsMap]
  );

  // Monografías separadas (no influyen en los días de sesiones Zoom)
  const monoMap = useMemo(
    () => new Map((data?.monographs ?? []).map((m) => [m.programId, m])),
    [data?.monographs]
  );

  const needTeacherPrograms = useMemo(() => {
    return (data?.programs ?? [])
      .filter(
        (p) =>
          ["ACTIVO", "POR_TERMINAR"].includes(p.status) &&
          !p.isCoordinator &&
          (!p.teacherName?.trim() || p.pendingTeacherUpdate) &&
          matchesSearch(p)
      )
      .sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));
  }, [data?.programs, matchesSearch]);

  const needMonoSessionPrograms = useMemo(() => {
    return (data?.programs ?? [])
      .filter((p) => {
        if (p.status !== "MONOGRAFIA") return false;
        const m = monoMap.get(p.id);
        return (!m || m.monoStatus === "SESION_MONOGRAFIA") && matchesSearch(p);
      })
      .sort((a, b) => (a.code ?? "").localeCompare(b.code ?? ""));
  }, [data?.programs, monoMap, matchesSearch]);

  const deliveringMonoPrograms = useMemo(() => {
    return (data?.programs ?? [])
      .filter((p) => {
        if (p.status !== "MONOGRAFIA") return false;
        const m = monoMap.get(p.id);
        if (!m) return false;
        return (
          !["SESION_MONOGRAFIA", "CARPETA_CIERRE_LISTA", "ENTREGA_REGISTRADA"].includes(
            m.monoStatus
          ) && matchesSearch(p, m.dueDate)
        );
      })
      .sort((a, b) => {
        const da = monoMap.get(a.id)?.dueDate ?? "9999-99-99";
        const db = monoMap.get(b.id)?.dueDate ?? "9999-99-99";
        return da.localeCompare(db);
      });
  }, [data?.programs, monoMap, matchesSearch]);

  const monografias = useMemo(() => {
    return (data?.programs ?? [])
      .filter((p) => p.status === "MONOGRAFIA" && matchesSearch(p))
      .sort((a, b) => {
        if (a.priority === "URGENTE" && b.priority !== "URGENTE") return -1;
        if (a.priority !== "URGENTE" && b.priority === "URGENTE") return 1;
        return (a.code ?? "").localeCompare(b.code ?? "");
      });
  }, [data?.programs, matchesSearch]);

  const itemsByDate = useMemo(() => {
    const map = new Map<
      string,
      { program: ProgramDto; session?: SessionDto; slot: Slot; issueType: Issue["type"] | null }[]
    >();
    for (const d of dates) map.set(d, []);

    const included = new Set<string>();
    for (const sl of data?.slots ?? []) {
      const p = programsMap.get(sl.programId);
      // Monografías desaparecen de los días de sesiones
      if (!p || p.status === "MONOGRAFIA") continue;
      const sess = sessionsMap.get(`${p.id}|${sl.date}`);
      if (!matchesSearch(p, sess?.teacherName)) continue;
      const list = map.get(sl.date);
      if (!list) continue;
      included.add(`${p.id}|${sl.date}`);
      list.push({
        program: p,
        session: sess,
        slot: sl,
        issueType: issueMap.get(sl.id) ?? null,
      });
    }

    // Mantener visibles las sesiones marcadas como "No se dictó" (isCancelled) para poder restablecerlas
    for (const s of data?.sessions ?? []) {
      if (!s.isCancelled) continue;
      if (included.has(`${s.programId}|${s.date}`)) continue;
      const p = programsMap.get(s.programId);
      if (!p || p.status === "MONOGRAFIA") continue;
      const list = map.get(s.date);
      if (!list) continue;
      const start = (s.startTime ?? p.startTime ?? "19:00").slice(0, 5);
      const end = (s.endTime ?? p.endTime ?? "21:00").slice(0, 5);
      list.push({
        program: p,
        session: s,
        slot: {
          id: `${p.id}|${s.date}|cancelled`,
          programId: p.id,
          accountId: s.zoomAccountId ?? p.zoomAccountId,
          date: s.date,
          start,
          end,
          label: shortName(p),
          sharedKey: p.sharedGroupKey,
        },
        issueType: null,
      });
    }

    for (const d of dates) {
      map.get(d)!.sort((a, b) => a.slot.start.localeCompare(b.slot.start));
    }

    return map;
  }, [dates, data?.slots, programsMap, sessionsMap, issueMap]);

  const handleEnsureDate = useCallback(
    async (date: string) => {
      const res = await fetch("/api/sessions/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: date, to: date }),
      });
      if (res.ok) mutate();
    },
    [mutate]
  );

  const handleToggleSession = useCallback(
    async (
      program: ProgramDto,
      session: SessionDto | undefined,
      date: string,
      field: "sessionDone" | "youtubeUploaded" | "linkSentTeacher" | "linkSentGroup"
    ) => {
      const prevData = data;
      const nextVal = !(session?.[field] ?? false);

      if (data) {
        const nextSessions = session
          ? data.sessions.map((s) => (s.id === session.id ? { ...s, [field]: nextVal } : s))
          : [
              ...data.sessions,
              {
                id: `opt-${program.id}-${date}`,
                programId: program.id,
                zoomAccountId: program.zoomAccountId,
                date,
                startTime: program.startTime,
                endTime: program.endTime,
                moduleNumber: program.currentModule,
                sessionNumber: program.currentSession,
                teacherName: program.teacherName,
                meetingTitle: null,
                zoomLink: program.savedZoomLink,
                linkSentTeacher: field === "linkSentTeacher" ? nextVal : false,
                linkSentGroup: field === "linkSentGroup" ? nextVal : false,
                sessionDone: field === "sessionDone" ? nextVal : false,
                youtubeUploaded: field === "youtubeUploaded" ? nextVal : false,
                youtubeUrl: null,
                notes: null,
              },
            ];
        const nextPrevVideos =
          field === "youtubeUploaded" && nextVal
            ? data.previousPendingVideos.filter((v) => v.id !== session?.id)
            : data.previousPendingVideos;

        mutate({ ...data, sessions: nextSessions, previousPendingVideos: nextPrevVideos }, false);
      }

      try {
        const res =
          session && !session.id.startsWith("opt-")
            ? await fetch(`/api/sessions/${session.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ [field]: nextVal }),
              })
            : await fetch("/api/sessions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  programId: program.id,
                  zoomAccountId: program.zoomAccountId,
                  date,
                  startTime: program.startTime,
                  endTime: program.endTime,
                  moduleNumber: program.currentModule,
                  sessionNumber: program.currentSession,
                  teacherName: program.teacherName,
                  zoomLink: program.savedZoomLink,
                  [field]: nextVal,
                }),
              });

        if (!res.ok) throw new Error("Error al guardar");
        const json = await res.json();
        if (json?.enteringMonograph) {
          showToast("¡Completó sus módulos! Pasó a Sesión de Monografía (sin cuentas Zoom)");
        } else if (json?.moduleChanged) {
          if ((json.nextModule ?? 0) >= 5 && !program.totalModules) {
            setMod5SessionDate(today);
            setMod5Prompt({ programId: program.id, nextModule: json.nextModule });
          } else {
            setModuleBanner({
              programId: program.id,
              text: `M${json.nextModule}·S${json.nextSession}`,
            });
          }
        }
        mutate();
      } catch {
        if (prevData) mutate(prevData, false);
        showToast("Error al sincronizar");
      }
    },
    [data, mutate, showToast]
  );

  const handleSaveYoutubeUrl = useCallback(
    async (program: ProgramDto, session: SessionDto | undefined, date: string, url: string) => {
      try {
        if (session) {
          await fetch(`/api/sessions/${session.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ youtubeUrl: url || null, youtubeUploaded: true }),
          });
        } else {
          await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              programId: program.id,
              zoomAccountId: program.zoomAccountId,
              date,
              youtubeUrl: url || null,
              youtubeUploaded: true,
            }),
          });
        }
        showToast("URL guardada");
        mutate();
      } catch {
        showToast("Error al guardar");
      }
    },
    [mutate, showToast]
  );

  const handleSaveLink = useCallback(
    async (program: ProgramDto, session: SessionDto | undefined, _date: string, link: string) => {
      await fetch(`/api/programs/${program.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ savedZoomLink: link || null }),
      });
      if (session) {
        await fetch(`/api/sessions/${session.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zoomLink: link || null }),
        });
      }
      showToast("Enlace guardado");
      mutate();
    },
    [mutate, showToast]
  );

  const handleSavePhone = useCallback(
    async (program: ProgramDto, phone: string) => {
      await fetch(`/api/programs/${program.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactPhone: phone || null }),
      });
      showToast("Número guardado");
      mutate();
    },
    [mutate, showToast]
  );

  const handleAdvance = useCallback(
    async (programId: string, delta: 1 | -1) => {
      const res = await fetch(`/api/programs/${programId}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta }),
      });
      if (!res.ok) return;
      const json = await res.json();
      mutate();
      if (json.enteringMonograph) {
        showToast("¡Completó sus módulos! Pasó a Sesión de Monografía (sin cuentas Zoom)");
      } else if (json.moduleChanged) {
        const prog = programsMap.get(programId);
        if ((json.currentModule ?? 0) >= 5 && !prog?.totalModules) {
          setMod5SessionDate(today);
          setMod5Prompt({ programId, nextModule: json.currentModule });
        } else {
          setModuleBanner({
            programId,
            text: `M${json.currentModule}·S${json.currentSession}`,
          });
        }
      }
    },
    [mutate, programsMap, showToast, today]
  );

  return (
    <div
      className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-[720px] lg:max-w-[1440px] flex-col gap-3 px-3 lg:px-6 pt-3 pb-44"
    >
      {/* Cabecera mínima + Buscador */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Día anterior"
            title="Día anterior (←)"
            onClick={() => setCenterDate((d) => addDays(d, -1))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="font-mono text-sm font-bold tracking-tight text-slate-700 dark:text-slate-200">
            {formatShortRange(fromDate, toDate)}
          </span>
          <button
            type="button"
            aria-label="Día siguiente"
            title="Día siguiente (→)"
            onClick={() => setCenterDate((d) => addDays(d, 1))}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar programa, sigla, docente, Zoom..."
            aria-label="Buscar en el calendario"
            className="h-10 w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-9 text-xs font-medium shadow-xs focus:border-indigo-400 focus:outline-none dark:border-slate-800 dark:bg-slate-900"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {centerDate !== today && (
          <button
            type="button"
            aria-label="Volver a Hoy"
            title="Volver a Hoy"
            onClick={() => setCenterDate(today)}
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
          >
            <Crosshair className="h-5 w-5" />
            <span>HOY</span>
          </button>
        )}
      </header>

      {/* Aviso de cambio de módulo */}
      {moduleBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-2 pl-3 text-sm font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Rocket className="h-5 w-5 shrink-0" aria-hidden />
            <span className="truncate">
              {programsMap.get(moduleBanner.programId)
                ? shortName(programsMap.get(moduleBanner.programId)!)
                : "Programa"}{" "}
              <span className="font-mono">{moduleBanner.text}</span>
            </span>
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconButton
              icon={Mail}
              label="Abrir plantilla de inicio de módulo"
              tone="amber"
              active
              href={`/mensajes?programId=${moduleBanner.programId}&category=INICIO_MODULO`}
              internal
            />
            <IconButton icon={X} label="Cerrar aviso" onClick={() => setModuleBanner(null)} />
          </div>
        </div>
      )}

      {/* 3 cuadros: vertical en móvil, 3 columnas en PC */}
      {isLoading && !data ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-44 lg:h-80 animate-pulse rounded-3xl border border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-900/70"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3 lg:items-start">
          {dates.map((d, i) => (
            <div
              key={d}
              className={clsx(
                i === 0 ? "order-1" : "order-2",
                "min-w-0 lg:order-none"
              )}
            >
            <DayCard
              date={d}
              today={today}
              nowMinutes={nowMinutes}
              items={itemsByDate.get(d) ?? []}
              accounts={data?.accounts ?? []}
              platforms={data?.platforms ?? []}
              previousPendingVideos={data?.previousPendingVideos ?? []}
              programsMap={programsMap}
              freeCount={d === today ? data?.todayFree?.free?.length : undefined}
              expanded={expandedDate === d}
              onExpand={() => setExpandedDate(d)}
              onCollapse={() => setExpandedDate(null)}
              onEnsureDate={handleEnsureDate}
              onToggleSession={handleToggleSession}
              onSaveYoutubeUrl={handleSaveYoutubeUrl}
              onAdvance={handleAdvance}
              onEditProgram={(p) => setEditingProgram(p)}
              onSaveLink={handleSaveLink}
              onSavePhone={handleSavePhone}
              onToast={showToast}
              onRefresh={() => mutate()}
            />
            </div>
          ))}

          {/* 3er cuadro (reemplaza Ayer): Pendientes divididos en 3 secciones */}
          <section className="order-3 min-w-0 lg:order-none rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                  Pendientes
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Docentes y flujo de monografías
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {needTeacherPrograms.length + needMonoSessionPrograms.length + deliveringMonoPrograms.length}
              </span>
            </div>

            {/* 1. Necesitan docente */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                  <UserX className="h-3.5 w-3.5" />
                  1. Necesitan docente
                </span>
                <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  {needTeacherPrograms.length}
                </span>
              </div>
              {needTeacherPrograms.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-2.5 py-2 text-[11px] text-slate-400 dark:bg-slate-950/60">
                  Todos con docente asignado
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                  {needTeacherPrograms.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/80 bg-rose-50/60 px-2.5 py-1.5 text-xs dark:border-rose-900/60 dark:bg-rose-950/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900 dark:text-white">
                          {whatsappGroupDisplay(p)}
                        </p>
                        <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {shortName(p)} · MOD {p.currentModule ?? "—"} SES {p.currentSession ?? "—"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingProgram(p)}
                        title="Asignar docente"
                        className="shrink-0 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Asignar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Necesitan sesión de monografía */}
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <BookOpen className="h-3.5 w-3.5" />
                  2. Sesión de monografía
                </span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {needMonoSessionPrograms.length}
                </span>
              </div>
              {needMonoSessionPrograms.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-2.5 py-2 text-[11px] text-slate-400 dark:bg-slate-950/60">
                  Ninguno pendiente de sesión
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                  {needMonoSessionPrograms.map((p) => {
                    const mono = monoMap.get(p.id);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-2.5 py-1.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 dark:text-white">
                            {whatsappGroupDisplay(p)}
                          </p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {shortName(p)}
                            {mono?.dueDate ? ` · Sesión: ${mono.dueDate}` : " · Sin cuentas Zoom"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDeliveryDate(addDays(today, 7));
                            setDeliveryPrompt({ programId: p.id, title: shortName(p) });
                          }}
                          title="Ya pasó la sesión, fijar entrega"
                          className="shrink-0 rounded-lg bg-amber-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-amber-700 cursor-pointer"
                        >
                          Fijar entrega
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Ya van a entregar monografía */}
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  3. Van a entregar monografía
                </span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {deliveringMonoPrograms.length}
                </span>
              </div>
              {deliveringMonoPrograms.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-2.5 py-2 text-[11px] text-slate-400 dark:bg-slate-950/60">
                  Sin entregas programadas
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                  {deliveringMonoPrograms.map((p) => {
                    const mono = monoMap.get(p.id);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-2.5 py-1.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 dark:text-white">
                            {whatsappGroupDisplay(p)}
                          </p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {shortName(p)} · {mono?.dueDate ? `Entrega: ${mono.dueDate}` : "Sin fecha"}
                          </p>
                        </div>
                        <Link
                          href="/monografias"
                          className="shrink-0 rounded-lg bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                        >
                          Ver
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sección dedicada: Monografías (papeleo, fuera de sesiones Zoom) */}
      {monografias.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMonoOpen((v) => !v)}
            className="flex w-full items-center justify-between px-1 py-1 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-slate-500" />
              <span className="text-sm font-extrabold tracking-tight">Monografías</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {monografias.length}
              </span>
            </div>
            {monoOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
          </button>

          {monoOpen && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {monografias.map((m) => (
                <div
                  key={m.id}
                  className={clsx(
                    "flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs",
                    m.priority === "URGENTE"
                      ? "border-rose-300 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/30"
                      : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {shortName(m)}
                      </span>
                      {m.priority === "URGENTE" && (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      )}
                    </div>
                    {m.generalNotes && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">{m.generalNotes}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Editar monografía"
                    onClick={() => setEditingProgram(m)}
                    title="Editar monografía"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800 hover:bg-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
                  >
                    <Pencil className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!expandedDate && editingProgram === undefined && (
        <QuickNotesDock onNewProgram={() => setEditingProgram(null)} onToast={showToast} />
      )}

      {mod5Prompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setMod5Prompt(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <span className="inline-block rounded-lg bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                Pasa a Módulo {mod5Prompt.nextModule}
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {programsMap.get(mod5Prompt.programId)
                  ? shortName(programsMap.get(mod5Prompt.programId)!)
                  : "Programa"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ¿Este programa tendrá docente en Módulo {mod5Prompt.nextModule} o inicia Sesión de Monografía?
              </p>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3 dark:bg-slate-950">
              <label className="block text-[11px] font-bold text-slate-500">
                Si es Monografía, fecha de sesión de monografía:
              </label>
              <input
                type="date"
                value={mod5SessionDate}
                onChange={(e) => setMod5SessionDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = programsMap.get(mod5Prompt.programId);
                  setMod5Prompt(null);
                  if (p) setEditingProgram(p);
                }}
                className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Tendrá docente (Mód {mod5Prompt.nextModule})
              </button>
              <button
                type="button"
                onClick={async () => {
                  const pid = mod5Prompt.programId;
                  await fetch(`/api/programs/${pid}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status: "MONOGRAFIA", pendingTeacherUpdate: false }),
                  });
                  await fetch("/api/monographs", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      programId: pid,
                      monoStatus: "SESION_MONOGRAFIA",
                      dueDate: mod5SessionDate || null,
                    }),
                  });
                  setMod5Prompt(null);
                  showToast("Marcado como Sesión de Monografía");
                  mutate();
                }}
                className="rounded-2xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Es Sesión de Monografía
              </button>
            </div>
          </div>
        </div>
      )}

      {deliveryPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeliveryPrompt(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <span className="inline-block rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Sesión de Monografía completada
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {deliveryPrompt.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ¿Cuándo se va a hacer la entrega de monografías?
              </p>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3 dark:bg-slate-950">
              <label className="block text-[11px] font-bold text-slate-500">
                Fecha de entrega de monografías:
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryPrompt(null)}
                className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const pid = deliveryPrompt.programId;
                  await fetch("/api/monographs", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      programId: pid,
                      monoStatus: "EN_ENTREGA",
                      dueDate: deliveryDate || null,
                    }),
                  });
                  setDeliveryPrompt(null);
                  showToast("Entrega de monografías programada");
                  mutate();
                }}
                className="rounded-2xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Guardar entrega
              </button>
            </div>
          </div>
        </div>
      )}

      {editingProgram !== undefined && (
        <EditSheet
          program={editingProgram}
          allPrograms={data?.programs ?? []}
          accounts={data?.accounts ?? []}
          minBuffer={data?.minBuffer ?? 15}
          onClose={() => setEditingProgram(undefined)}
          onSaved={() => {
            showToast("Guardado");
            mutate();
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg dark:bg-white dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
