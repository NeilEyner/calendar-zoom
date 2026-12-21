"use client";

import { useEffect, useRef } from "react";
import useSWR from "swr";
import { expandPrograms, laPazNow, toMin } from "@/lib/scheduling";
import { shortName } from "@/lib/text";
import type { ProgramDto, WorkspaceSettingsDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Audio bloqueado sin interacción previa
  }
}

export function ReminderProvider() {
  const notifiedRef = useRef<Set<string>>(new Set());
  const { data: settingsData } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher,
    { revalidateOnFocus: false }
  );
  const { data: programs } = useSWR<ProgramDto[]>("/api/programs", fetcher, {
    refreshInterval: 120_000,
  });

  useEffect(() => {
    if (!programs || programs.length === 0) return;

    const reminderMin = settingsData?.workspace?.settings?.reminderMinutes ?? 15;

    const check = () => {
      const now = laPazNow();
      const todaySlots = expandPrograms(programs, now.date, now.date);
      const progMap = new Map(programs.map((p) => [p.id, p]));

      for (const sl of todaySlots) {
        const diff = toMin(sl.start) - now.minutes;
        if (diff > 0 && diff <= reminderMin && !notifiedRef.current.has(sl.id)) {
          notifiedRef.current.add(sl.id);
          const p = progMap.get(sl.programId);
          const title = `Clase en ${diff} min: ${p ? shortName(p) : sl.label}`;
          const body = `Horario: ${sl.start}–${sl.end}${p?.teacherName ? ` · ${p.teacherName}` : ""}`;

          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification(title, { body });
          }
          if (localStorage.getItem("gz_beep") !== "off") {
            playBeep();
          }
        }
      }
    };

    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [programs, settingsData]);

  return null;
}
