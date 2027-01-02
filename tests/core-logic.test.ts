import { describe, expect, it } from "vitest";
import { PROGRAMS, ZOOM_ACCOUNTS } from "@/db/seed-data";
import { computeAccountsAvailability, expandPrograms, findIssues, freeNow, mondayOf } from "@/lib/scheduling";
import { advance, isGreenSession, suggestFlag } from "@/lib/progression";
import { buildMeetingTitle, parseVersion, renderTemplate, whatsappUrl } from "@/lib/text";
import { projectSessionForDate } from "@/lib/ui-format";

describe("Lógica de agenda, progresión y textos", () => {
  it("el seed real tiene 0 choques reales y 4 colchones < 15 min en 2 semanas", () => {
    const progs = PROGRAMS.map((p, i) => ({
      id: `p${i}`,
      code: p.code,
      versionRaw: p.version ?? null,
      zoomAccountId: p.zoom ?? null,
      daysOfWeek: p.days,
      startTime: p.start ?? null,
      endTime: p.end ?? null,
      status: p.status ?? "ACTIVO",
      occupiesZoom: p.occupies ?? Boolean(p.zoom),
      sharedGroupKey: p.shared ?? null,
    }));

    const from = mondayOf("2026-12-20");
    const slots = expandPrograms(progs, from, "2026-12-27");
    const issues = findIssues(slots, 15);

    expect(issues.filter((i) => i.type === "OVERLAP")).toHaveLength(0);
    expect(issues.filter((i) => i.type === "TIGHT")).toHaveLength(4);

    const free = freeNow(
      ZOOM_ACCOUNTS.map((a) => ({ id: a.name, name: a.name })),
      slots,
      { date: "2026-12-20", minutes: 20 * 60 + 15 }
    );
    expect(free.free.map((x) => x.name)).toContain("zoom18");
  });

  it("advance y suggestFlag manejan cambio de módulo y semáforo", () => {
    const res = advance({ currentModule: 3, currentSession: 4, totalSessions: 4 }, 1);
    expect(res.currentModule).toBe(4);
    expect(res.currentSession).toBe(1);
    expect(res.moduleChanged).toBe(true);
    expect(res.warning).toBeTruthy();

    expect(suggestFlag({ currentModule: 4, currentSession: 6, totalSessions: 8 })).toBe("NARANJA");
    expect(isGreenSession({ currentModule: 1, currentSession: 2, totalSessions: 8 })).toBe(true);
    expect(isGreenSession({ currentModule: 1, currentSession: 2, totalSessions: 4 })).toBe(false);
  });

  it("parseVersion, buildMeetingTitle, whatsappUrl y renderTemplate funcionan correctamente", () => {
    expect(parseVersion("XI").number).toBe(11);
    expect(parseVersion("149").roman).toBe("CXLIX");
    expect(
      buildMeetingTitle({
        code: "DES",
        versionRaw: "CXLIX",
        modality: "VIRTUAL",
        whatsappGroupName: "Diplomado DES - Versión 149 (virtual)",
        currentModule: 1,
        currentSession: 3,
        teacherName: "M.Sc. MACHACA ZARATE SHIRLEY CANDY",
      })
    ).toBe("Diplomado DES - Versión 149 (virtual) - MOD 1 - SESION 3 - M.Sc. MACHACA ZARATE SHIRLEY CANDY");
    expect(
      buildMeetingTitle({
        code: "MIC",
        versionRaw: "XXXV",
        modality: "VIRTUAL",
        currentModule: 10,
        currentSession: 5,
        teacherName: "M.SC. DAYSI FATIMA MACHICADO APAZA - 71234567",
      })
    ).toBe("MIC XXXV VIRTUAL - MOD 10 - SESION 5 - M.SC. DAYSI FATIMA MACHICADO APAZA");
    expect(
      buildMeetingTitle({
        code: "DEDEM",
        versionRaw: "XII",
        modality: "VIRTUAL",
        isCoordinator: true,
        whatsappGroupName: "DEDEM XII [COR] - GRUPO EXACTO 71234567",
        currentModule: 2,
        currentSession: 1,
        teacherName: "DR. JUAN PEREZ",
      })
    ).toBe("DEDEM XII [COR] - GRUPO EXACTO 71234567 - MOD 2 - SESION 1 - DR. JUAN PEREZ");

    const monoRes = advance({ currentModule: 4, currentSession: 4, totalSessions: 4, totalModules: 4 }, 1);
    expect(monoRes.moduleChanged).toBe(true);
    expect(monoRes.enteringMonograph).toBe(true);
    expect(monoRes.currentModule).toBe(5);
    expect(whatsappUrl("60599076", "Hola")).toBe("https://wa.me/59160599076?text=Hola");
    expect(renderTemplate("{saludo} {docente}", { saludo: "Hola", docente: "" }).missing).toEqual(["docente"]);
  });

  it("projectSessionForDate avanza para la siguiente semana solo si hay docente", () => {
    const withTeacher = projectSessionForDate(
      {
        currentModule: 4,
        currentSession: 2,
        totalSessions: 4,
        daysOfWeek: [7], // Domingo
        teacherName: "M.SC. ROLY",
        pendingTeacherUpdate: false,
      },
      "2026-12-20",
      "2026-12-27"
    );
    expect(withTeacher.moduleNumber).toBe(4);
    expect(withTeacher.sessionNumber).toBe(3);
    expect(withTeacher.waitingTeacher).toBe(false);

    const withoutTeacher = projectSessionForDate(
      {
        currentModule: 4,
        currentSession: 2,
        totalSessions: 4,
        daysOfWeek: [7],
        teacherName: null,
        pendingTeacherUpdate: false,
        isCoordinator: false,
      },
      "2026-12-20",
      "2026-12-27"
    );
    expect(withoutTeacher.moduleNumber).toBe(4);
    expect(withoutTeacher.sessionNumber).toBe(2);
    expect(withoutTeacher.waitingTeacher).toBe(true);

    const coordinatorNoTeacher = projectSessionForDate(
      {
        currentModule: 3,
        currentSession: 1,
        totalSessions: 4,
        daysOfWeek: [7],
        teacherName: null,
        pendingTeacherUpdate: false,
        isCoordinator: true,
      },
      "2026-12-20",
      "2026-12-27"
    );
    expect(coordinatorNoTeacher.moduleNumber).toBe(3);
    expect(coordinatorNoTeacher.sessionNumber).toBe(2);
    expect(coordinatorNoTeacher.waitingTeacher).toBe(false);
  });

  it("computeAccountsAvailability detecta clases, reuniones, reprogramaciones aisladas, cuentas bloqueadas y sharedGroupKey", () => {
    const accounts = [
      { id: "a1", name: "ZOOM 15", status: "ACTIVA" as const },
      { id: "a2", name: "ZOOM 16", status: "ACTIVA" as const },
      { id: "a3", name: "ZOOM G46", status: "ACTIVA" as const },
      { id: "a4", name: "ZOOM 18", status: "BLOQUEADA" as const },
    ];
    const programs = [
      {
        id: "p1",
        code: "DESC",
        versionRaw: "CXV A",
        zoomAccountId: "a3",
        daysOfWeek: [5],
        startTime: "18:00",
        endTime: "22:00",
        status: "ACTIVO",
        occupiesZoom: true,
        sharedGroupKey: "DESC-CXV-G46",
      },
      {
        id: "p2",
        code: "MIAMLDS",
        versionRaw: "VI",
        zoomAccountId: "a1",
        daysOfWeek: [4],
        startTime: "19:00",
        endTime: "21:00",
        status: "ACTIVO",
        occupiesZoom: true,
      },
    ];
    const reschedules = [
      {
        programId: "p2",
        originalDate: "2026-12-24",
        newDate: "2026-12-28", // Lunes
        newStartTime: "19:00",
        newEndTime: "21:00",
        newZoomAccountId: "a2",
        status: "ACTIVA",
      },
    ];
    const meetings = [
      {
        id: "m1",
        zoomAccountId: "a1",
        title: "Defensa Monografía",
        date: "2026-12-28",
        startTime: "19:00",
        endTime: "20:30",
        status: "ACTIVA",
      },
    ];

    const res = computeAccountsAvailability({
      accounts,
      programs,
      reschedules,
      meetings,
      from: "2026-12-28",
      to: "2026-12-28",
      dates: ["2026-12-28"],
      startTime: "19:00",
      endTime: "21:00",
    });

    expect(res.find((r) => r.accountId === "a1")?.availability).toBe("ocupada_por_reunion_zoom");
    expect(res.find((r) => r.accountId === "a2")?.availability).toBe("reprogramada_entrante");
    expect(res.find((r) => r.accountId === "a3")?.availability).toBe("libre");
    expect(res.find((r) => r.accountId === "a4")?.availability).toBe("inactiva_bloqueada");

    // Paralelo B compartiendo sala con Paralelo A el viernes
    const sharedRes = computeAccountsAvailability({
      accounts,
      programs,
      from: "2026-12-25",
      to: "2026-12-25",
      dates: ["2026-12-25"],
      startTime: "18:00",
      endTime: "22:00",
      sharedGroupKey: "DESC-CXV-G46",
    });
    expect(sharedRes.find((r) => r.accountId === "a3")?.availability).toBe("libre");
  });
});
