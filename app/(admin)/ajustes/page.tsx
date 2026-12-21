"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Bell, LogOut, Moon, Plus, Save, Shield, Sun, Trash2 } from "lucide-react";
import type { PlatformServerDto, WorkspaceSettingsDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

export default function AjustesPage() {
  const { data, mutate } = useSWR<{
    workspace?: {
      id: string;
      name: string;
      guestEnabled: boolean;
      hasGuestPin: boolean;
      settings: WorkspaceSettingsDto;
    };
  }>("/api/settings", fetcher);

  const { data: platforms = [], mutate: mutatePlatforms } = useSWR<PlatformServerDto[]>(
    "/api/platforms",
    fetcher
  );

  const [wsName, setWsName] = useState("");
  const [myName, setMyName] = useState("");
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [minBufferMin, setMinBufferMin] = useState(15);
  const [guestEnabled, setGuestEnabled] = useState(true);
  const [guestPin, setGuestPin] = useState("");
  const [beepEnabled, setBeepEnabled] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("gz_beep") !== "off" : true
  );
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const [newDomain, setNewDomain] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const router = useRouter();
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false
  );

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("gz_theme", next ? "dark" : "light");
    } catch {}
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  useEffect(() => {
    if (data?.workspace) {
      setWsName(data.workspace.name);
      setGuestEnabled(data.workspace.guestEnabled);
      setMyName(data.workspace.settings?.myName ?? "");
      setReminderMinutes(data.workspace.settings?.reminderMinutes ?? 15);
      setMinBufferMin(data.workspace.settings?.minBufferMin ?? 15);
    }
  }, [data]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg("");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: wsName,
        guestEnabled,
        ...(guestPin.trim() ? { guestPin: guestPin.trim() } : {}),
        settings: {
          myName,
          reminderMinutes,
          minBufferMin,
        },
      }),
    });
    if (res.ok) {
      setGuestPin("");
      setSavedMsg("Ajustes guardados");
      mutate();
      setTimeout(() => setSavedMsg(""), 2500);
    }
  }

  async function requestNotifications() {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  }

  function toggleBeep(val: boolean) {
    setBeepEnabled(val);
    try {
      localStorage.setItem("gz_beep", val ? "on" : "off");
    } catch {}
  }

  async function addPlatform(e: React.FormEvent) {
    e.preventDefault();
    if (!newDomain.trim()) return;
    const res = await fetch("/api/platforms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: newDomain.trim() }),
    });
    if (res.ok) {
      setNewDomain("");
      mutatePlatforms();
    }
  }

  async function deletePlatform(id: string) {
    await fetch(`/api/platforms?id=${id}`, { method: "DELETE" });
    mutatePlatforms();
  }

  return (
    <div className="space-y-6 max-w-[720px] mx-auto px-3 pt-4 pb-24">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ajustes</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configura tu nombre para plantillas, colchón de choques, recordatorios y acceso de ayudante.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Cambiar tema"
            onClick={toggleTheme}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            type="button"
            aria-label="Cerrar sesión"
            onClick={handleLogout}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-400 cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Nombre del workspace</label>
            <input
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Tu nombre (para variable <code>{`{mi_nombre}`}</code>)
            </label>
            <input
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              placeholder="Ej. Lic. Neil..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Colchón mínimo entre clases (min)</label>
            <input
              type="number"
              min={0}
              max={120}
              value={minBufferMin}
              onChange={(e) => setMinBufferMin(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Recordatorio previo (min)</label>
            <input
              type="number"
              min={1}
              max={120}
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4 text-indigo-500" />
            <span>Vista pública del ayudante (/vista-publica)</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={guestEnabled}
                onChange={(e) => setGuestEnabled(e.target.checked)}
              />
              <span>Habilitar acceso con PIN</span>
            </label>
            <div>
              <input
                type="password"
                value={guestPin}
                onChange={(e) => setGuestPin(e.target.value)}
                placeholder={
                  data?.workspace?.hasGuestPin
                    ? "Nuevo PIN (dejar vacío para mantener)"
                    : "Definir PIN (mín. 4 dígitos)"
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {savedMsg && <span className="text-xs font-medium text-emerald-600">{savedMsg}</span>}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>Guardar ajustes</span>
          </button>
        </div>
      </form>

      {/* Recordatorios y PWA */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Bell className="h-4 w-4 text-indigo-500" />
          <span>Notificaciones del navegador y sonido</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <button
            type="button"
            onClick={requestNotifications}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            Permiso notificaciones ({notifStatus})
          </button>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={beepEnabled}
              onChange={(e) => toggleBeep(e.target.checked)}
            />
            <span>Reproducir beep al recordar</span>
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Los recordatorios corren mientras la pestaña esté abierta. En iPhone/iPad requiere usar{" "}
          <strong>Compartir → Agregar a pantalla de inicio</strong> (PWA).
        </p>
      </section>

      {/* Servidores de plataforma */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <h2 className="font-semibold text-sm">Servidores de plataforma (Moodle)</h2>
        <form onSubmit={addPlatform} className="flex gap-2">
          <input
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="upeaposgrado.org"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white dark:bg-slate-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar</span>
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {(platforms ?? []).map((pl) => (
            <div
              key={pl.id}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700"
            >
              <span>{pl.domain}</span>
              <button
                type="button"
                onClick={() => deletePlatform(pl.id)}
                className="text-rose-500 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
