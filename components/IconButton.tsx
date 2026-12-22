"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentType, type MouseEvent } from "react";
import { AlertTriangle, Link2Off, Send, UserX, XOctagon } from "lucide-react";
import clsx from "clsx";

/* ------------------------------------------------------------------ */
/* Portapapeles (con respaldo para navegadores sin permiso)           */
/* ------------------------------------------------------------------ */

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export async function readFromClipboard(): Promise<string | null> {
  try {
    const t = await navigator.clipboard.readText();
    return t.trim() || null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* IconButton: solo ícono, color fijo por función                      */
/* ------------------------------------------------------------------ */

export type IconTone = "slate" | "sky" | "emerald" | "indigo" | "rose" | "violet" | "amber";

// Clases estáticas (Tailwind necesita verlas completas en el código)
const TONES: Record<IconTone, { tint: string; solid: string }> = {
  slate: {
    tint: "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
    solid: "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900",
  },
  sky: {
    tint: "bg-sky-100 text-sky-800 hover:bg-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/70",
    solid: "bg-sky-600 text-white hover:bg-sky-700",
  },
  emerald: {
    tint: "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70",
    solid: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
  indigo: {
    tint: "bg-indigo-100 text-indigo-800 hover:bg-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70",
    solid: "bg-indigo-600 text-white hover:bg-indigo-700",
  },
  rose: {
    tint: "bg-rose-100 text-rose-800 hover:bg-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/70",
    solid: "bg-rose-600 text-white hover:bg-rose-700",
  },
  violet: {
    tint: "bg-violet-100 text-violet-800 hover:bg-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:hover:bg-violet-900/70",
    solid: "bg-violet-600 text-white hover:bg-violet-700",
  },
  amber: {
    tint: "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/70",
    solid: "bg-amber-500 text-white hover:bg-amber-600",
  },
};

const MUTED =
  "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700";

const SIZES = {
  sm: { box: "h-9 rounded-xl", w: "w-9", icon: "h-4 w-4" },
  md: { box: "h-11 rounded-2xl", w: "w-11", icon: "h-5 w-5" },
  lg: { box: "h-14 min-w-14 rounded-2xl", w: "", icon: "h-6 w-6" },
} as const;

type IconType = ComponentType<{ className?: string }>;

interface IconButtonProps {
  icon: IconType;
  /** Nombre accesible. Aparece como etiqueta al mantener pulsado. */
  label: string;
  tone?: IconTone;
  /** Botón de estado (marcar/desmarcar): apagado = gris, encendido = color sólido. */
  toggle?: boolean;
  /** Estado encendido (para toggle) o resaltado fijo. */
  active?: boolean;
  /** Falta un dato: anillo ámbar para llamar la atención. */
  attention?: boolean;
  size?: keyof typeof SIZES;
  disabled?: boolean;
  className?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  onDoubleClick?: () => void;
  href?: string;
  /** Enlace interno de Next (sin recargar). */
  internal?: boolean;
  /** Abre en pestaña nueva. */
  external?: boolean;
}

export function IconButton({
  icon: Icon,
  label,
  tone = "slate",
  toggle = false,
  active = false,
  attention = false,
  size = "md",
  disabled,
  className,
  onClick,
  onDoubleClick,
  href,
  internal,
  external,
}: IconButtonProps) {
  const [tip, setTip] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    []
  );

  const t = TONES[tone];
  const s = SIZES[size];
  const color = toggle ? (active ? t.solid : MUTED) : active ? t.solid : t.tint;

  const cls = clsx(
    "relative inline-flex shrink-0 select-none items-center justify-center transition-colors cursor-pointer",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500",
    "disabled:cursor-not-allowed disabled:opacity-40",
    s.box,
    // "w-full" / "flex-1" en className reemplazan el ancho fijo (evita choque de clases)
    className?.split(" ").some((c) => c === "w-full" || c.startsWith("flex-")) ? "" : s.w,
    color,
    attention && "ring-2 ring-amber-400 dark:ring-amber-500",
    className
  );

  function startPress(e: React.PointerEvent) {
    if (e.pointerType === "mouse") return; // en PC basta con el title
    longPressed.current = false;
    timer.current = setTimeout(() => {
      longPressed.current = true;
      setTip(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setTip(false), 1600);
    }, 420);
  }

  function endPress() {
    if (timer.current) clearTimeout(timer.current);
  }

  function handleClick(e: MouseEvent<HTMLElement>) {
    if (longPressed.current) {
      // Fue una pulsación larga para ver la etiqueta: no ejecutar la acción
      e.preventDefault();
      longPressed.current = false;
      return;
    }
    onClick?.(e);
  }

  const tooltip = tip ? (
    <span
      role="tooltip"
      className="pointer-events-none absolute -top-9 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900"
    >
      {label}
    </span>
  ) : null;

  const common = {
    className: cls,
    title: label,
    "aria-label": label,
    onPointerDown: startPress,
    onPointerUp: endPress,
    onPointerLeave: endPress,
    onPointerCancel: endPress,
    onContextMenu: (e: MouseEvent) => {
      if (tip || longPressed.current) e.preventDefault();
    },
  };

  if (href && !disabled) {
    const inner = (
      <>
        <Icon className={s.icon} />
        {tooltip}
      </>
    );
    if (internal) {
      return (
        <Link href={href} {...common} onClick={handleClick}>
          {inner}
        </Link>
      );
    }
    return (
      <a
        href={href}
        {...common}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
        onClick={handleClick}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={toggle ? active : undefined}
      onDoubleClick={onDoubleClick}
      {...common}
      onClick={handleClick}
    >
      <Icon className={s.icon} />
      {tooltip}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* AlertBadge: insignia de color + ícono + 1-2 palabras                */
/* ------------------------------------------------------------------ */

export type AlertKind = "overlap" | "tight" | "noTeacher" | "noLink" | "notSent";

const ALERTS: Record<
  AlertKind,
  { icon: IconType; label: string; hint: string; cls: string }
> = {
  overlap: {
    icon: XOctagon,
    label: "Choque",
    hint: "Choque de horario en la misma cuenta Zoom",
    cls: "bg-rose-100 text-rose-800 ring-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:ring-rose-800",
  },
  tight: {
    icon: AlertTriangle,
    label: "Colchón",
    hint: "Colchón menor a 15 min entre clases",
    cls: "bg-orange-100 text-orange-800 ring-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:ring-orange-800",
  },
  noTeacher: {
    icon: UserX,
    label: "Sin docente",
    hint: "Falta docente: esperar o confirmar envío",
    cls: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800",
  },
  noLink: {
    icon: Link2Off,
    label: "Sin enlace",
    hint: "Falta el enlace de Zoom",
    cls: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800",
  },
  notSent: {
    icon: Send,
    label: "Sin enviar",
    hint: "El enlace aún no se envió al docente",
    cls: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800",
  },
};

export function AlertBadge({ kind, compact = false }: { kind: AlertKind; compact?: boolean }) {
  const a = ALERTS[kind];
  const Icon = a.icon;
  if (compact) {
    return (
      <span
        title={a.hint}
        aria-label={a.hint}
        role="img"
        className={clsx(
          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1",
          a.cls
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      title={a.hint}
      className={clsx(
        "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ring-1",
        a.cls
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      <span>{a.label}</span>
    </span>
  );
}

export function alertSeverity(kinds: AlertKind[]): "danger" | "warn" | "none" {
  if (kinds.includes("overlap")) return "danger";
  return kinds.length > 0 ? "warn" : "none";
}
