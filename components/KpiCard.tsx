"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import clsx from "clsx";

interface KpiCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  href?: string;
  onClick?: () => void;
  tone?: "default" | "success" | "warning" | "danger";
  icon?: ReactNode;
  active?: boolean;
}

export function KpiCard({
  title,
  value,
  subtitle,
  href,
  onClick,
  tone = "default",
  icon,
  active,
}: KpiCardProps) {
  const toneClasses = {
    default: "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900",
    success: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    warning: "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30",
    danger: "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30",
  }[tone];

  const content = (
    <div
      className={clsx(
        "rounded-2xl border p-4 transition-all hover:shadow-md",
        toneClasses,
        active && "ring-2 ring-indigo-500"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="block w-full text-left cursor-pointer">
        {content}
      </button>
    );
  }
  return content;
}
