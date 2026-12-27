"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  MessageSquareText,
  Monitor,
  MoreHorizontal,
  Settings,
  X,
} from "lucide-react";
import clsx from "clsx";
import { IconLegend } from "./IconLegend";

const PRIMARY_ITEMS: Record<string, { href: string; label: string; icon: typeof Home }> = {
  home: { href: "/", label: "Hoy", icon: Home },
  week: { href: "/calendario", label: "Semana", icon: CalendarDays },
  monographs: { href: "/monografias", label: "Monografías", icon: BookOpen },
  alerts: { href: "/alertas", label: "Alertas", icon: Bell },
  messages: { href: "/mensajes", label: "Mensajes", icon: MessageSquareText },
};

const MORE_ITEMS = [
  { href: "/programas", label: "Programas", icon: GraduationCap },
  { href: "/notas", label: "Notas", icon: FileText },
  { href: "/cuentas", label: "Cuentas", icon: Monitor },
  { href: "/indicadores", label: "Indicadores", icon: BarChart3 },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

export function BottomBar({ order }: { order?: string[] }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);

  const keys =
    order && order.length >= 5
      ? order.filter((k) => PRIMARY_ITEMS[k])
      : ["home", "week", "monographs", "alerts", "messages"];

  return (
    <>
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 lg:bottom-4 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-[540px] lg:rounded-3xl lg:border lg:shadow-xl"
      >
        <div className="mx-auto flex h-16 max-w-[720px] items-center justify-around px-1">
          {keys.map((key) => {
            const item = PRIMARY_ITEMS[key];
            if (!item) return null;
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={clsx(
                  "flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400"
                    : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[9px] font-bold leading-none">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            aria-label="Más opciones"
            title="Más"
            onClick={() => setMoreOpen(true)}
            className={clsx(
              "flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer",
              MORE_ITEMS.some((m) => pathname.startsWith(m.href))
                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400"
                : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[9px] font-bold leading-none">Más</span>
          </button>
        </div>
      </nav>

      {/* Hoja Más */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full max-w-[720px] rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Más</span>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMoreOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pb-4">
              {MORE_ITEMS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  className={clsx(
                    "flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-xs font-medium transition-colors",
                    pathname.startsWith(href)
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                  )}
                >
                  <Icon className="h-6 w-6" />
                  <span>{label}</span>
                </Link>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setLegendOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
              >
                <HelpCircle className="h-6 w-6" />
                <span>Íconos</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <IconLegend open={legendOpen} onClose={() => setLegendOpen(false)} />
    </>
  );
}
