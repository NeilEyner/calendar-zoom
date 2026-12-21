"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, Plus, Video, X } from "lucide-react";

export function QuickAdd({
  onNewProgram,
  onNewSession,
  onNewNote,
}: {
  onNewProgram?: () => void;
  onNewSession?: () => void;
  onNewNote?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <button
        type="button"
        aria-label="Agregar"
        title="Agregar clase, programa o nota"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 transition-transform active:scale-95 hover:bg-indigo-700 cursor-pointer sm:right-[max(1rem,calc(50%-340px))]"
      >
        {open ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <div
            className="fixed bottom-36 right-4 flex flex-col gap-2.5 sm:right-[max(1rem,calc(50%-340px))]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Nueva sesión puntual"
              title="Clase o sesión puntual"
              onClick={() => {
                setOpen(false);
                if (onNewSession) onNewSession();
                else router.push("/?add=session");
              }}
              className="flex h-14 items-center gap-3 rounded-2xl bg-white px-4 shadow-xl dark:bg-slate-900 cursor-pointer"
            >
              <Video className="h-6 w-6 text-indigo-600" />
              <span className="text-sm font-semibold">Clase</span>
            </button>

            <button
              type="button"
              aria-label="Nuevo programa"
              title="Programa nuevo"
              onClick={() => {
                setOpen(false);
                if (onNewProgram) onNewProgram();
                else router.push("/programas");
              }}
              className="flex h-14 items-center gap-3 rounded-2xl bg-white px-4 shadow-xl dark:bg-slate-900 cursor-pointer"
            >
              <BookOpen className="h-6 w-6 text-emerald-600" />
              <span className="text-sm font-semibold">Programa</span>
            </button>

            <button
              type="button"
              aria-label="Nueva nota rápida"
              title="Nota rápida"
              onClick={() => {
                setOpen(false);
                if (onNewNote) onNewNote();
                else router.push("/notas");
              }}
              className="flex h-14 items-center gap-3 rounded-2xl bg-white px-4 shadow-xl dark:bg-slate-900 cursor-pointer"
            >
              <FileText className="h-6 w-6 text-amber-600" />
              <span className="text-sm font-semibold">Nota</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
