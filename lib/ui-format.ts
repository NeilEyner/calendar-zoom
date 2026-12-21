// Helpers visuales compactos para tarjetas y chips

export function shortZoomName(name?: string | null): string {
  if (!name) return "—";
  const clean = name.trim().toLowerCase();
  // zoom13 -> z13, zoom.d2 -> z.d2, zoomd2 -> z.d2, zoom.g46 -> z.g46
  if (clean.startsWith("zoom.")) return `z.${clean.slice(5)}`;
  if (clean.startsWith("zoomd")) return `z.d${clean.slice(5)}`;
  if (clean.startsWith("zoom")) return `z${clean.slice(4)}`;
  return clean;
}

export function shortTime(t?: string | null): string {
  if (!t) return "";
  const [hh, mm] = t.slice(0, 5).split(":");
  const h = Number(hh);
  if (Number.isNaN(h)) return t.slice(0, 5);
  return mm === "00" ? `${h}` : `${h}:${mm}`;
}

export function shortTimeRange(s?: string | null, e?: string | null): string {
  const a = shortTime(s);
  const b = shortTime(e);
  if (a && b) return `${a}–${b}`;
  return a || b || "—";
}

export function shortDayHeader(date: string, today: string): { label: string; dayNum: string } {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = String(d);

  // Calcular diferencia en días respecto a today
  const [ty, tm, td] = today.split("-").map(Number);
  const tDt = new Date(Date.UTC(ty, tm - 1, td));
  const diffDays = Math.round((dt.getTime() - tDt.getTime()) / 86_400_000);

  if (diffDays === -1) return { label: "AYER", dayNum };
  if (diffDays === 0) return { label: "HOY", dayNum };
  if (diffDays === 1) return { label: "MAÑANA", dayNum };

  const wk = new Intl.DateTimeFormat("es-BO", { weekday: "short", timeZone: "UTC" })
    .format(dt)
    .replace(".", "")
    .toUpperCase();
  return { label: wk, dayNum };
}

export function vibrateShort() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(18);
    }
  } catch {}
}

export function formatShortRange(from: string, to: string): string {
  const [, fm, fd] = from.split("-").map(Number);
  const [, tm, td] = to.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  if (fm === tm) {
    return `${fd}–${td} ${months[fm - 1]}`;
  }
  return `${fd} ${months[fm - 1]} – ${td} ${months[tm - 1]}`;
}
