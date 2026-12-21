"use client";

import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Mail,
  MessageCircle,
  Pencil,
  Send,
  Star,
  User,
  Users,
  Video,
  X,
} from "lucide-react";

const LEGEND_ITEMS = [
  { icon: Copy, label: "Copiar título Zoom", color: "text-slate-700 dark:text-slate-200" },
  { icon: Link2, label: "Copiar enlace Zoom (ámbar = falta)", color: "text-amber-600" },
  { icon: MessageCircle, label: "WhatsApp (directo si es COR)", color: "text-emerald-600" },
  { icon: Send, label: "Enlace enviado al docente", color: "text-emerald-600" },
  { icon: Users, label: "Enlace enviado al grupo / A y B", color: "text-violet-600" },
  { icon: CheckCircle2, label: "Clase realizada", color: "text-indigo-600" },
  { icon: Video, label: "Video subido a YouTube", color: "text-rose-600" },
  { icon: CalendarPlus, label: "Agregar a Google Calendar", color: "text-slate-700 dark:text-slate-200" },
  { icon: Download, label: "Descargar archivo .ics", color: "text-slate-700 dark:text-slate-200" },
  { icon: Mail, label: "Abrir plantillas de mensaje", color: "text-slate-700 dark:text-slate-200" },
  { icon: Pencil, label: "Editar horario / cuenta / docente", color: "text-indigo-600" },
  { icon: AlertTriangle, label: "Rojo = choque · Naranja = colchón < 15m", color: "text-rose-600" },
  { icon: Star, label: "Programa destacado", color: "text-amber-400" },
  { icon: User, label: "Monografía (gestiona otra persona)", color: "text-slate-500" },
];

export function IconLegend({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold">Guía de íconos y colores</h2>
          <button
            type="button"
            aria-label="Cerrar leyenda"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid gap-2">
          {LEGEND_ITEMS.map(({ icon: Icon, label, color }) => (
            <div key={label} className="flex items-center gap-3 py-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <span className="text-sm text-slate-700 dark:text-slate-200">{label}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <span className="h-4 w-1.5 rounded-full bg-emerald-500" />
          <span className="h-4 w-1.5 rounded-full bg-amber-400" />
          <span className="h-4 w-1.5 rounded-full bg-orange-500" />
          <span className="h-4 w-1.5 rounded-full bg-rose-500" />
          <span className="text-xs text-slate-600 dark:text-slate-300">
            Barra izquierda = semáforo de avance / atención
          </span>
        </div>
      </div>
    </div>
  );
}
