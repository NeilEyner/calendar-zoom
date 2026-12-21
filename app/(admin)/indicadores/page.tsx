"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { AlertTriangle, Link2Off, Radio, UserCheck, Video } from "lucide-react";
import { addDays, expandPrograms, findIssues, freeNow, laPazNow, mondayOf } from "@/lib/scheduling";
import { shortName } from "@/lib/text";
import { KpiCard } from "@/components/KpiCard";
import { ConflictBadge } from "@/components/ConflictBadge";
import type { ProgramDto, SessionDto, ZoomAccountDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));
type TabKey = "youtube" | "nolink" | "conflicts" | "free" | "teacher";

export default function IndicadoresPage() {
  const [tab, setTab] = useState<TabKey>("youtube");
  const now = laPazNow();
  const from = mondayOf(now.date);
  const to = addDays(from, 13);

  const { data: programs = [] } = useSWR<ProgramDto[]>("/api/programs", fetcher);
  const { data: accounts = [] } = useSWR<ZoomAccountDto[]>("/api/zoom-accounts", fetcher);
  const { data: sessions = [] } = useSWR<SessionDto[]>("/api/sessions", fetcher);

  const progMap = useMemo(() => new Map(programs.map((p) => [p.id, p])), [programs]);

  const pendingYoutube = useMemo(
    () => sessions.filter((s) => s.sessionDone && !s.youtubeUploaded),
    [sessions]
  );

  const withoutZoomLink = useMemo(
    () =>
      programs.filter(
        (p) =>
          ["ACTIVO", "POR_TERMINAR"].includes(p.status) &&
          p.managedByMe &&
          !p.savedZoomLink
      ),
    [programs]
  );

  const pendingTeacher = useMemo(
    () => programs.filter((p) => p.pendingTeacherUpdate),
    [programs]
  );

  const slots14d = useMemo(
    () => expandPrograms(programs, from, to, sessions),
    [programs, from, to, sessions]
  );

  const issues14d = useMemo(() => findIssues(slots14d, 15), [slots14d]);

  const freeInfo = useMemo(
    () =>
      freeNow(
        accounts,
        expandPrograms(programs, now.date, now.date, sessions),
        now
      ),
    [accounts, programs, now, sessions]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Indicadores</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Haz clic en cualquier indicador para ver el detalle y actuar.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          title="Videos pendientes"
          value={pendingYoutube.length}
          subtitle="Realizadas sin YouTube"
          tone={pendingYoutube.length > 0 ? "warning" : "success"}
          icon={<Video className="h-4 w-4" />}
          active={tab === "youtube"}
          onClick={() => setTab("youtube")}
        />
        <KpiCard
          title="Sin enlace Zoom"
          value={withoutZoomLink.length}
          subtitle="Programas activos sin link"
          tone={withoutZoomLink.length > 0 ? "warning" : "success"}
          icon={<Link2Off className="h-4 w-4" />}
          active={tab === "nolink"}
          onClick={() => setTab("nolink")}
        />
        <KpiCard
          title="Choques (14 días)"
          value={issues14d.filter((i) => i.type === "OVERLAP").length}
          subtitle={`${issues14d.filter((i) => i.type === "TIGHT").length} colchones < 15 min`}
          tone={
            issues14d.some((i) => i.type === "OVERLAP")
              ? "danger"
              : issues14d.length > 0
                ? "warning"
                : "success"
          }
          icon={<AlertTriangle className="h-4 w-4" />}
          active={tab === "conflicts"}
          onClick={() => setTab("conflicts")}
        />
        <KpiCard
          title="Cuentas libres"
          value={freeInfo.free.length}
          subtitle={`De ${accounts.length} cuentas totales`}
          tone="success"
          icon={<Radio className="h-4 w-4" />}
          active={tab === "free"}
          onClick={() => setTab("free")}
        />
        <KpiCard
          title="Módulo por iniciar"
          value={pendingTeacher.length}
          subtitle="Actualizar docente"
          tone={pendingTeacher.length > 0 ? "warning" : "default"}
          icon={<UserCheck className="h-4 w-4" />}
          active={tab === "teacher"}
          onClick={() => setTab("teacher")}
        />
      </div>

      {/* Detalle clicado */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        {tab === "youtube" && (
          <div className="space-y-3">
            <h2 className="font-bold">Sesiones realizadas pendientes de YouTube</h2>
            {pendingYoutube.length === 0 ? (
              <p className="text-sm text-slate-500">Todo al día.</p>
            ) : (
              pendingYoutube.map((s) => {
                const p = progMap.get(s.programId);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800"
                  >
                    <div>
                      <span className="font-semibold">{p ? shortName(p) : s.programId}</span> ·{" "}
                      {s.date} · MOD {s.moduleNumber ?? "?"} SES {s.sessionNumber ?? "?"}
                    </div>
                    {p && (
                      <Link href={`/programas/${p.id}`} className="text-xs font-medium text-indigo-600 hover:underline">
                        Abrir
                      </Link>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "nolink" && (
          <div className="space-y-3">
            <h2 className="font-bold">Programas activos sin enlace Zoom guardado</h2>
            {withoutZoomLink.length === 0 ? (
              <p className="text-sm text-slate-500">Todos tienen enlace guardado.</p>
            ) : (
              withoutZoomLink.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <span className="font-semibold">{shortName(p)}</span> ·{" "}
                    <span className="text-xs text-slate-500">{p.teacherName || "Sin docente"}</span>
                  </div>
                  <Link href={`/programas/${p.id}`} className="text-xs font-medium text-indigo-600 hover:underline">
                    Agregar enlace
                  </Link>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "conflicts" && (
          <div className="space-y-2">
            <h2 className="font-bold">Conflictos y colchones ajustados en los próximos 14 días</h2>
            {issues14d.length === 0 ? (
              <p className="text-sm text-slate-500">Sin conflictos en las próximas 2 semanas.</p>
            ) : (
              issues14d.map((iss, idx) => <ConflictBadge key={idx} issue={iss} />)
            )}
          </div>
        )}

        {tab === "free" && (
          <div className="space-y-2">
            <h2 className="font-bold">Cuentas Zoom libres en este momento</h2>
            <div className="flex flex-wrap gap-2">
              {freeInfo.free.map((acc) => (
                <div
                  key={acc.accountId}
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs dark:border-emerald-900 dark:bg-emerald-950/40"
                >
                  <strong>{acc.name}</strong> ·{" "}
                  {acc.freeUntil ? `hasta ${acc.freeUntil}` : "todo el día"}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "teacher" && (
          <div className="space-y-3">
            <h2 className="font-bold">Módulos por iniciar / pendiente actualizar docente</h2>
            {pendingTeacher.length === 0 ? (
              <p className="text-sm text-slate-500">Ninguno pendiente.</p>
            ) : (
              pendingTeacher.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <span className="font-semibold">{shortName(p)}</span> · MOD {p.currentModule ?? "?"}
                  </div>
                  <div className="flex gap-3 text-xs">
                    <Link
                      href={`/mensajes?programId=${p.id}&category=INICIO_MODULO`}
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      Plantilla inicio
                    </Link>
                    <Link href={`/programas/${p.id}`} className="font-medium text-slate-600 hover:underline dark:text-slate-300">
                      Editar docente
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
