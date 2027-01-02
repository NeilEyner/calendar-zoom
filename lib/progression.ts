// lib/progression.ts — avance/retroceso de sesiones y módulos (4S / 8S / 3S…)
import type { } from "./scheduling";

export interface Progress { currentModule: number | null; currentSession: number | null; totalSessions: number; totalModules?: number | null; }
export interface ProgressResult extends Progress { moduleChanged: boolean; enteringMonograph?: boolean; warning?: string; }

export function advance(p: Progress, delta: 1 | -1 = 1): ProgressResult {
  const total = Math.max(1, p.totalSessions);
  let mod = p.currentModule ?? 1, ses = p.currentSession ?? (delta === 1 ? 0 : 1);
  if (delta === 1) {
    if (ses < total) return { currentModule: mod, currentSession: ses + 1, totalSessions: total, moduleChanged: false };
    const nextMod = mod + 1;
    const enteringMonograph = Boolean(p.totalModules && nextMod > p.totalModules);
    return {
      currentModule: nextMod,
      currentSession: 1,
      totalSessions: total,
      moduleChanged: true,
      enteringMonograph,
      warning: enteringMonograph
        ? `Terminó el último módulo (${mod}/${p.totalModules}). Pasa automáticamente a Sesión de Monografía (sin cuentas Zoom).`
        : `Terminó el módulo ${mod}. Ahora MOD ${nextMod} – SESIÓN 1: actualiza el docente (cambia cada módulo) y coordina el inicio.`,
    };
  }
  if (ses > 1) return { currentModule: mod, currentSession: ses - 1, totalSessions: total, moduleChanged: false };
  if (mod > 1) return { currentModule: mod - 1, currentSession: total, totalSessions: total, moduleChanged: true,
    warning: `Retrocediste al MOD ${mod - 1} – SESIÓN ${total}. Revisa el docente.` };
  return { currentModule: 1, currentSession: 1, totalSessions: total, moduleChanged: false, warning: "Ya estás en MOD 1 – SESIÓN 1." };
}

/** Sugerencia de semáforo según avance (tu marca 🟢🟡🟠🔴). Es solo sugerencia: el color manual manda. */
export function suggestFlag(p: Progress): "VERDE" | "AMARILLO" | "NARANJA" | "ROJO" | null {
  if (!p.currentSession) return null;
  const s = p.currentSession, t = p.totalSessions;
  if (s >= t) return "ROJO";            // última sesión del módulo → hay que coordinar el siguiente docente
  if (t >= 8) return s <= 2 ? "VERDE" : s <= 5 ? "AMARILLO" : "NARANJA";
  return s <= 1 ? "VERDE" : s === 2 ? "AMARILLO" : "NARANJA";
}

/** ¿Es una sesión "verde" a vigilar? (sesión 1, o sesiones 1 y 2 en programas de 8S) */
export const isGreenSession = (p: Progress) => !!p.currentSession && (p.currentSession === 1 || (p.totalSessions >= 8 && p.currentSession === 2));
