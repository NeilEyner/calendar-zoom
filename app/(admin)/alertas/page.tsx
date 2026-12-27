"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Bell,
  BookOpen,
  CalendarOff,
  Check,
  CheckCircle2,
  Copy,
  Repeat,
  UserX,
} from "lucide-react";
import clsx from "clsx";
import { copyToClipboard } from "@/components/IconButton";

interface AlertsPayload {
  today: string;
  reschedules: {
    id: string;
    programId: string;
    label: string;
    shortLabel: string;
    officialLabel: string;
    teacherName: string | null;
    originalDate: string;
    newDate: string;
    newStartTime: string;
    newEndTime: string;
    zoomName: string | null;
    reason: string;
    currentModule: number | null;
    currentSession: number | null;
  }[];
  successfulSessions: {
    id: string;
    programId: string;
    date: string;
    startTime: string;
    endTime: string;
    label: string;
    shortLabel: string;
    officialLabel: string;
    moduleNumber: number | null;
    sessionNumber: number | null;
    teacherName: string | null;
    youtubeUploaded: boolean;
    zoomName: string | null;
  }[];
  missingTeacher: {
    id: string;
    label: string;
    shortLabel: string;
    officialLabel: string;
    schedule: string;
    currentModule: number;
    currentSession: number;
    lostSessions: number;
    pendingTeacherUpdate: boolean;
  }[];
  notStarted: {
    id: string;
    label: string;
    shortLabel: string;
    officialLabel: string;
    schedule: string;
    currentModule: number;
    currentSession: number;
    lostSessions: number;
  }[];
  upcomingMonographs: {
    id: string;
    label: string;
    shortLabel: string;
    officialLabel: string;
    status: string;
    monoStatus: string | null;
    dueDate: string | null;
    responsible: string | null;
    currentModule: number;
    currentSession: number;
    totalSessions: number;
    isIntermediate: boolean;
  }[];
}

type SectionKey = "missingTeacher" | "notStarted" | "reschedules" | "successful" | "monographs";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

function waBlock(title: string, lines: string[]) {
  const bar = "━━━━━━━━━━━━━━━━━━━━";
  return `${bar}\n  ${title}\n${bar}\n${lines.join("\n")}`;
}

export default function AlertasPage() {
  const { data, isLoading } = useSWR<AlertsPayload>("/api/alerts", fetcher);
  const [tab, setTab] = useState<SectionKey>("missingTeacher");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function doCopy(key: string, text: string) {
    if (!(await copyToClipboard(text))) return;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1400);
  }

  const missingLines = (data?.missingTeacher ?? []).map(
    (m) =>
      `${m.officialLabel}${m.schedule ? ` (${m.schedule})` : ""} - MOD${m.currentModule}${
        m.lostSessions > 0 ? ` - ${m.lostSessions} SESIONES PERDIDAS` : ""
      }`
  );

  const notStartedLines = (data?.notStarted ?? []).map(
    (n) =>
      `${n.officialLabel}${n.schedule ? ` (${n.schedule})` : ""} - MOD${n.currentModule} - ${n.lostSessions} SESIONES PERDIDAS`
  );

  const rescheduleLines = (data?.reschedules ?? []).map(
    (r) =>
      `${r.officialLabel} · ${r.originalDate} → ${r.newDate} (${r.newStartTime}-${r.newEndTime})${
        r.zoomName ? ` [${r.zoomName}]` : ""
      }${r.teacherName ? ` - ${r.teacherName}` : ""} · Motivo: ${r.reason}`
  );

  const successLines = (data?.successfulSessions ?? []).map(
    (s) =>
      `${s.date} · ${s.officialLabel} - MOD ${s.moduleNumber ?? "?"} - SESION ${s.sessionNumber ?? "?"}${
        s.teacherName ? ` - ${s.teacherName}` : ""
      }`
  );

  const monoLines = (data?.upcomingMonographs ?? []).map(
    (m) =>
      `${m.officialLabel}${m.isIntermediate ? " [INTERMEDIO]" : ""} · MOD ${m.currentModule} SES ${m.currentSession}/${m.totalSessions}${
        m.dueDate ? ` · Entrega: ${m.dueDate}` : ""
      }`
  );

  const tabs: { key: SectionKey; label: string; count: number; icon: typeof Bell; tone: string }[] = [
    {
      key: "missingTeacher",
      label: "Falta docente",
      count: data?.missingTeacher.length ?? 0,
      icon: UserX,
      tone: "text-rose-600",
    },
    {
      key: "notStarted",
      label: "Sin iniciar",
      count: data?.notStarted.length ?? 0,
      icon: CalendarOff,
      tone: "text-amber-600",
    },
    {
      key: "reschedules",
      label: "Reprogramaciones",
      count: data?.reschedules.length ?? 0,
      icon: Repeat,
      tone: "text-indigo-600",
    },
    {
      key: "successful",
      label: "Sesiones con éxito",
      count: data?.successfulSessions.length ?? 0,
      icon: CheckCircle2,
      tone: "text-emerald-600",
    },
    {
      key: "monographs",
      label: "Próx. monografía",
      count: data?.upcomingMonographs.length ?? 0,
      icon: BookOpen,
      tone: "text-violet-600",
    },
  ];

  return (
    <div className="mx-auto max-w-[720px] lg:max-w-5xl space-y-4 px-3 pt-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h1 className="text-xl font-extrabold tracking-tight">Resumen y Alertas WhatsApp</h1>
        </div>
      </div>

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={clsx(
                "flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all cursor-pointer",
                active
                  ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:bg-indigo-950/40"
                  : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
              )}
            >
              <div className="flex w-full items-center justify-between">
                <Icon className={clsx("h-4 w-4", t.tone)} />
                <span className="font-mono text-lg font-extrabold">{t.count}</span>
              </div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{t.label}</span>
            </button>
          );
        })}
      </div>

      {isLoading && !data ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : (
        <div className="space-y-3">
          {/* FALTA DOCENTE */}
          {tab === "missingTeacher" && (
            <SectionBlock
              title="PRESENTAR DOCENTE"
              emptyText="Todos los programas activos tienen docente asignado."
              count={missingLines.length}
              copied={copiedKey === "all-missing"}
              onCopyAll={() => doCopy("all-missing", waBlock("PRESENTAR DOCENTE", missingLines))}
            >
              {(data?.missingTeacher ?? []).map((m, idx) => (
                <AlertItemCard
                  key={m.id}
                  programId={m.id}
                  title={m.label}
                  subtitle={m.shortLabel}
                  meta={`${m.schedule || "Sin horario"} · MOD ${m.currentModule} · ${m.lostSessions} sesiones perdidas`}
                  badge={m.pendingTeacherUpdate ? "Cambio módulo" : "Sin docente"}
                  badgeTone="rose"
                  copied={copiedKey === `m-${m.id}`}
                  onCopy={() => doCopy(`m-${m.id}`, waBlock("PRESENTAR DOCENTE", [missingLines[idx]]))}
                />
              ))}
            </SectionBlock>
          )}

          {/* PROGRAMAS SIN INICIAR */}
          {tab === "notStarted" && (
            <SectionBlock
              title="PROGRAMAS SIN INICIAR"
              emptyText="No hay programas pendientes de inicio."
              count={notStartedLines.length}
              copied={copiedKey === "all-notstarted"}
              onCopyAll={() =>
                doCopy("all-notstarted", waBlock("PROGRAMAS SIN INICIAR", notStartedLines))
              }
            >
              {(data?.notStarted ?? []).map((n, idx) => (
                <AlertItemCard
                  key={n.id}
                  programId={n.id}
                  title={n.label}
                  subtitle={n.shortLabel}
                  meta={`${n.schedule || "Sin horario"} · MOD ${n.currentModule} · ${n.lostSessions} sesiones perdidas`}
                  badge={`${n.lostSessions} perdidas`}
                  badgeTone="amber"
                  copied={copiedKey === `n-${n.id}`}
                  onCopy={() =>
                    doCopy(`n-${n.id}`, waBlock("PROGRAMAS SIN INICIAR", [notStartedLines[idx]]))
                  }
                />
              ))}
            </SectionBlock>
          )}

          {/* REPROGRAMACIONES */}
          {tab === "reschedules" && (
            <SectionBlock
              title="REPROGRAMACIONES"
              emptyText="No hay reprogramaciones activas."
              count={rescheduleLines.length}
              copied={copiedKey === "all-resched"}
              onCopyAll={() => doCopy("all-resched", waBlock("REPROGRAMACIONES", rescheduleLines))}
            >
              {(data?.reschedules ?? []).map((r, idx) => (
                <AlertItemCard
                  key={r.id}
                  programId={r.programId}
                  title={r.label}
                  subtitle={r.shortLabel}
                  meta={`${r.originalDate} → ${r.newDate} (${r.newStartTime}-${r.newEndTime})${r.zoomName ? ` · ${r.zoomName}` : ""} · ${r.reason}`}
                  badge={r.newDate}
                  badgeTone="indigo"
                  copied={copiedKey === `r-${r.id}`}
                  onCopy={() =>
                    doCopy(`r-${r.id}`, waBlock("REPROGRAMACIONES", [rescheduleLines[idx]]))
                  }
                />
              ))}
            </SectionBlock>
          )}

          {/* SESIONES CON ÉXITO */}
          {tab === "successful" && (
            <SectionBlock
              title="SESIONES REALIZADAS"
              emptyText="Aún no hay sesiones realizadas en los últimos 45 días."
              count={successLines.length}
              copied={copiedKey === "all-success"}
              onCopyAll={() => doCopy("all-success", waBlock("SESIONES REALIZADAS", successLines))}
            >
              {(data?.successfulSessions ?? []).map((s, idx) => (
                <AlertItemCard
                  key={s.id}
                  programId={s.programId}
                  title={s.label}
                  subtitle={s.shortLabel}
                  meta={`${s.date} (${s.startTime}-${s.endTime}) · MOD ${s.moduleNumber ?? "?"} SES ${s.sessionNumber ?? "?"} · ${s.teacherName || "Sin docente"}`}
                  badge={s.youtubeUploaded ? "YouTube OK" : "Sin YouTube"}
                  badgeTone={s.youtubeUploaded ? "emerald" : "amber"}
                  copied={copiedKey === `s-${s.id}`}
                  onCopy={() =>
                    doCopy(`s-${s.id}`, waBlock("SESIONES REALIZADAS", [successLines[idx]]))
                  }
                />
              ))}
            </SectionBlock>
          )}

          {/* PRÓXIMOS A MONOGRAFÍA */}
          {tab === "monographs" && (
            <SectionBlock
              title="PRÓXIMOS A MONOGRAFÍA"
              emptyText="No hay programas próximos a monografía."
              count={monoLines.length}
              copied={copiedKey === "all-mono"}
              onCopyAll={() => doCopy("all-mono", waBlock("PRÓXIMOS A MONOGRAFÍA", monoLines))}
            >
              {(data?.upcomingMonographs ?? []).map((m, idx) => (
                <AlertItemCard
                  key={m.id}
                  programId={m.id}
                  title={m.label}
                  subtitle={m.shortLabel}
                  meta={`MOD ${m.currentModule} · SES ${m.currentSession}/${m.totalSessions}${m.dueDate ? ` · Entrega: ${m.dueDate}` : ""}${m.responsible ? ` · ${m.responsible}` : ""}`}
                  badge={m.isIntermediate ? "Intermedio" : m.dueDate ?? m.status}
                  badgeTone="violet"
                  copied={copiedKey === `mo-${m.id}`}
                  onCopy={() =>
                    doCopy(`mo-${m.id}`, waBlock("PRÓXIMOS A MONOGRAFÍA", [monoLines[idx]]))
                  }
                />
              ))}
            </SectionBlock>
          )}
        </div>
      )}
    </div>
  );
}

function SectionBlock({
  title,
  count,
  emptyText,
  copied,
  onCopyAll,
  children,
}: {
  title: string;
  count: number;
  emptyText: string;
  copied: boolean;
  onCopyAll: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-slate-500">
          {title} ({count})
        </span>
        {count > 0 && (
          <button
            type="button"
            onClick={onCopyAll}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
              copied
                ? "bg-emerald-600 text-white"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            )}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copiado para WhatsApp" : "Copiar todos para WhatsApp"}</span>
          </button>
        )}
      </div>

      {count === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">{emptyText}</p>
      ) : (
        <div className="space-y-2">{children}</div>
      )}
    </div>
  );
}

function AlertItemCard({
  programId,
  title,
  subtitle,
  meta,
  badge,
  badgeTone,
  copied,
  onCopy,
}: {
  programId: string;
  title: string;
  subtitle: string;
  meta: string;
  badge: string;
  badgeTone: "rose" | "amber" | "indigo" | "emerald" | "violet";
  copied: boolean;
  onCopy: () => void;
}) {
  const toneCls: Record<typeof badgeTone, string> = {
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-baseline gap-1.5">
          <Link
            href={`/programas/${programId}`}
            className="text-sm font-extrabold text-slate-900 hover:underline dark:text-white"
          >
            {title}
          </Link>
          {subtitle && title !== subtitle && (
            <span className="text-[11px] font-semibold text-slate-500">{subtitle}</span>
          )}
          <span className={clsx("rounded-lg px-2 py-0.5 text-[10px] font-bold", toneCls[badgeTone])}>
            {badge}
          </span>
        </div>
        <p className="text-slate-600 dark:text-slate-300">{meta}</p>
      </div>

      <button
        type="button"
        onClick={onCopy}
        className={clsx(
          "inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
          copied
            ? "bg-emerald-600 text-white"
            : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
        )}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        <span>{copied ? "Copiado" : "Copiar WA"}</span>
      </button>
    </div>
  );
}
