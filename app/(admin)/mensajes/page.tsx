"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  Check,
  ClipboardPaste,
  Copy,
  Lock,
  Pin,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import clsx from "clsx";
import { IconButton, copyToClipboard, readFromClipboard } from "@/components/IconButton";
import type { NoteDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

async function api(method: string, body?: unknown, query = "") {
  return fetch(`/api/notes${query}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/* ------------------------------------------------------------------ */
/* Tarjeta de apunte: se edita ahí mismo y se copia con un toque       */
/* ------------------------------------------------------------------ */
function NoteCard({
  note,
  onChanged,
  onToast,
}: {
  note: NoteDto;
  onChanged: () => void;
  onToast: (m: string) => void;
}) {
  const [title, setTitle] = useState(note.title ?? "");
  const [body, setBody] = useState(note.body);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const dirty = title !== (note.title ?? "") || body !== note.body;

  // Si el servidor trae una versión nueva y no estoy editando, la tomo
  useEffect(() => {
    setTitle(note.title ?? "");
    setBody(note.body);
  }, [note.title, note.body]);

  // El cuadro de texto crece solo (sin barra de desplazamiento interna)
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [body]);

  async function save() {
    if (!dirty || !body.trim()) return;
    const res = await api("PATCH", { id: note.id, title: title.trim() || null, body });
    if (res.ok) {
      onChanged();
      setSaved(true);
      setTimeout(() => setSaved(false), 1400);
    } else {
      onToast("No se pudo guardar");
    }
  }

  async function copy() {
    // Copia lo que ves ahora, aunque aún no se haya guardado
    if (await copyToClipboard(body)) {
      setCopied(true);
      onToast("Copiado");
      setTimeout(() => setCopied(false), 1400);
    } else {
      taRef.current?.select();
      onToast("Selecciona y copia a mano");
    }
  }

  async function togglePin() {
    await api("PATCH", { id: note.id, pinned: !note.pinned });
    onChanged();
  }

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    await api("DELETE", undefined, `?id=${note.id}`);
    onChanged();
  }

  return (
    <article
      className={clsx(
        "space-y-2 rounded-3xl border p-3",
        note.pinned
          ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25"
          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      <div className="flex items-center gap-2">
        {note.isPrivate && <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Privada" />}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={save}
          placeholder="Título"
          aria-label="Título del apunte"
          className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-base font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:focus:bg-slate-950"
        />
        <IconButton
          icon={copied ? Check : Copy}
          label="Copiar apunte"
          tone={copied ? "emerald" : "indigo"}
          active
          size="lg"
          onClick={copy}
        />
      </div>

      <textarea
        ref={taRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onBlur={save}
        aria-label="Texto del apunte"
        rows={3}
        className="block w-full resize-none rounded-2xl border border-transparent bg-white/70 p-3 text-[15px] leading-relaxed text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none dark:bg-slate-950/60 dark:text-slate-200 dark:focus:bg-slate-950"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <IconButton
            icon={Pin}
            size="sm"
            tone="amber"
            toggle
            active={note.pinned}
            label={note.pinned ? "Quitar de la franja inferior" : "Fijar en la franja inferior"}
            onClick={togglePin}
          />
          <IconButton
            icon={confirmDelete ? Check : Trash2}
            size="sm"
            tone="rose"
            active={confirmDelete}
            label={confirmDelete ? "Toca de nuevo para eliminar" : "Eliminar apunte"}
            onClick={remove}
          />
        </div>
        <span
          aria-live="polite"
          className={clsx(
            "text-xs font-semibold",
            dirty ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
          )}
        >
          {dirty ? "Sin guardar (se guarda al salir del cuadro)" : saved ? "Guardado" : ""}
        </span>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function NotasPage() {
  const { data: notes = [], mutate } = useSWR<NoteDto[]>("/api/notes", fetcher);
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState<"none" | "new" | "import">("none");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(true);
  const [bulk, setBulk] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  function showToast(m: string) {
    setToast(m);
    setTimeout(() => setToast(null), 1600);
  }

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    if (!query) return list;
    return list.filter((n) => `${n.title ?? ""} ${n.body}`.toLowerCase().includes(query));
  }, [notes, q]);

  async function createNote(t: string, b: string, pin: boolean) {
    const res = await api("POST", {
      scope: "GLOBAL",
      title: t.trim() || null,
      body: b,
      pinned: pin,
      isPrivate: true,
    });
    return res.ok;
  }

  async function handleCreate() {
    if (!body.trim()) return;
    if (await createNote(title, body, pinned)) {
      setPanel("none");
      setTitle("");
      setBody("");
      mutate();
      showToast("Apunte guardado");
    }
  }

  async function saveClipboard() {
    const text = await readFromClipboard();
    if (!text) {
      showToast("Copia primero un texto");
      return;
    }
    const first = text.split("\n")[0].trim().slice(0, 40);
    if (await createNote(first, text, true)) {
      mutate();
      showToast("Guardado desde el portapapeles");
    }
  }

  // Varios apuntes de una vez: se separan con una línea que diga ###
  // y cada bloque puede empezar con "# Título".
  const bulkItems = useMemo(
    () =>
      bulk
        .split(/^\s*###\s*$/m)
        .map((b) => b.trim())
        .filter(Boolean)
        .map((b) => {
          const lines = b.split("\n");
          const hasTitle = /^#\s+/.test(lines[0]);
          return {
            title: hasTitle ? lines[0].replace(/^#\s+/, "").trim() : lines[0].trim().slice(0, 40),
            body: (hasTitle ? lines.slice(1).join("\n") : b).trim(),
          };
        })
        .filter((x) => x.body),
    [bulk]
  );

  async function handleImport() {
    let ok = 0;
    for (const it of bulkItems) {
      if (await createNote(it.title, it.body, true)) ok++;
    }
    mutate();
    setBulk("");
    setPanel("none");
    showToast(`${ok} apuntes importados`);
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-3 px-3 pb-28 pt-3 lg:max-w-3xl">
      {/* Barra superior fija: buscar + acciones */}
      <div className="sticky top-0 z-20 -mx-3 flex items-center gap-1.5 bg-slate-50/95 px-3 py-2 backdrop-blur dark:bg-slate-950/95">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar apunte"
            aria-label="Buscar apunte"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <IconButton
          icon={ClipboardPaste}
          label="Guardar lo copiado como apunte"
          tone="sky"
          active
          onClick={saveClipboard}
        />
        <IconButton
          icon={Upload}
          label="Importar varios apuntes"
          tone="violet"
          active={panel === "import"}
          onClick={() => setPanel(panel === "import" ? "none" : "import")}
        />
        <IconButton
          icon={panel === "new" ? X : Plus}
          label={panel === "new" ? "Cerrar" : "Nuevo apunte"}
          tone="indigo"
          active
          onClick={() => setPanel(panel === "new" ? "none" : "new")}
        />
      </div>

      {panel === "new" && (
        <div className="space-y-2 rounded-3xl border border-indigo-300 bg-white p-3 dark:border-indigo-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título (aparece en la franja inferior)"
              aria-label="Título"
              autoFocus
              className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
            />
            <IconButton
              icon={Pin}
              tone="amber"
              toggle
              active={pinned}
              label={pinned ? "Se mostrará en la franja inferior" : "Fijar en la franja inferior"}
              onClick={() => setPinned((v) => !v)}
            />
          </div>
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Texto del apunte"
            aria-label="Texto del apunte"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex items-center justify-end gap-2">
            <IconButton
              icon={ClipboardPaste}
              tone="sky"
              label="Pegar del portapapeles"
              onClick={async () => {
                const t = await readFromClipboard();
                if (t) setBody(t);
                else showToast("Nada para pegar");
              }}
            />
            <IconButton icon={Check} tone="emerald" active size="lg" label="Guardar apunte" disabled={!body.trim()} onClick={handleCreate} />
          </div>
        </div>
      )}

      {panel === "import" && (
        <div className="space-y-2 rounded-3xl border border-violet-300 bg-white p-3 dark:border-violet-800 dark:bg-slate-900">
          <p className="px-1 text-xs text-slate-600 dark:text-slate-300">
            Pega varios apuntes juntos. Sepáralos con una línea que diga <b>###</b>. Si un bloque empieza con{" "}
            <b># Título</b>, ese será su nombre.
          </p>
          <textarea
            rows={8}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={"# Zoom docente\nTexto…\n###\n# Recordatorio\nTexto…"}
            aria-label="Apuntes a importar"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="px-1 text-xs font-semibold text-slate-500">{bulkItems.length} apuntes detectados</span>
            <div className="flex items-center gap-2">
              <IconButton
                icon={ClipboardPaste}
                tone="sky"
                label="Pegar del portapapeles"
                onClick={async () => {
                  const t = await readFromClipboard();
                  if (t) setBulk(t);
                  else showToast("Nada para pegar");
                }}
              />
              <IconButton
                icon={Check}
                tone="emerald"
                active
                size="lg"
                label={`Importar ${bulkItems.length} apuntes`}
                disabled={bulkItems.length === 0}
                onClick={handleImport}
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((n) => (
          <NoteCard key={n.id} note={n} onChanged={() => mutate()} onToast={showToast} />
        ))}
        {filtered.length === 0 && (
          <p className="rounded-3xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400 dark:border-slate-700">
            {q ? "Sin resultados" : "Aún no hay apuntes. Copia un texto y toca el botón de pegar."}
          </p>
        )}
      </div>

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
