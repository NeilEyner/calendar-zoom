"use client";

import { useState } from "react";
import clsx from "clsx";

export type FlagValue = "VERDE" | "AMARILLO" | "NARANJA" | "ROJO" | null;

const FLAGS: { value: Exclude<FlagValue, null>; dot: string; label: string }[] = [
  { value: "VERDE", dot: "bg-emerald-500", label: "Verde" },
  { value: "AMARILLO", dot: "bg-amber-400", label: "Amarillo" },
  { value: "NARANJA", dot: "bg-orange-500", label: "Naranja" },
  { value: "ROJO", dot: "bg-rose-500", label: "Rojo" },
];

export function FlagDot({
  value,
  suggested,
  onChange,
}: {
  value?: FlagValue;
  suggested?: FlagValue;
  onChange?: (next: FlagValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = value ?? suggested ?? null;
  const current = FLAGS.find((f) => f.value === active);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        title={
          value
            ? `Marca manual: ${current?.label}`
            : suggested
              ? `Sugerencia: ${current?.label} (clic para cambiar)`
              : "Sin marca (clic para asignar)"
        }
        onClick={() => onChange && setOpen((o) => !o)}
        className={clsx(
          "flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-110",
          value
            ? "border-slate-300 dark:border-slate-600"
            : "border-dashed border-slate-300 dark:border-slate-600 opacity-75"
        )}
      >
        <span
          className={clsx(
            "h-3 w-3 rounded-full",
            current ? current.dot : "bg-slate-300 dark:bg-slate-700"
          )}
        />
      </button>

      {open && onChange && (
        <div
          className="absolute left-0 top-6 z-30 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          onMouseLeave={() => setOpen(false)}
        >
          {FLAGS.map((f) => (
            <button
              key={f.value}
              type="button"
              title={f.label}
              onClick={() => {
                onChange(f.value);
                setOpen(false);
              }}
              className={clsx(
                "h-5 w-5 rounded-full transition-transform hover:scale-110",
                f.dot,
                value === f.value && "ring-2 ring-slate-900 dark:ring-white ring-offset-1"
              )}
            />
          ))}
          {value && (
            <button
              type="button"
              title="Quitar marca manual"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className="px-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}
