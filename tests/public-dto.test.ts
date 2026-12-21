import { describe, expect, it } from "vitest";
import { buildPublicCalendarDto } from "@/lib/public-dto";

describe("Public Calendar DTO (anti-fuga de datos)", () => {
  it("no contiene zoom, phone, link ni email en claves o valores", () => {
    const programs = [
      {
        id: "11111111-1111-1111-1111-111111111111",
        code: "DEDEM",
        fullName: "DIPLOMADO EN ESTRATEGIAS DIDÁCTICAS",
        versionRaw: "XI",
        modality: "VIRTUAL",
        currentModule: 4,
        currentSession: 3,
        totalSessions: 4,
        teacherName: "M.SC. ROLY RAUL LAZARO CARI",
        zoomAccountId: "22222222-2222-2222-2222-222222222222",
        daysOfWeek: [7],
        startTime: "19:00:00",
        endTime: "22:00:00",
        status: "ACTIVO",
        occupiesZoom: true,
        sharedGroupKey: null,
        managedByMe: true,
        // Campos sensibles simulados si alguien pasara objetos completos:
        contactPhone: "60599076",
        savedZoomLink: "https://us02web.zoom.us/j/999999",
        generalNotes: "Clave secreta zoom13@stisbolivia.com",
      },
    ];

    const sessions = [
      {
        programId: "11111111-1111-1111-1111-111111111111",
        date: "2026-12-20",
        zoomAccountId: "22222222-2222-2222-2222-222222222222",
        startTime: "19:00:00",
        endTime: "22:00:00",
        moduleNumber: 4,
        sessionNumber: 3,
        teacherName: "M.SC. ROLY RAUL LAZARO CARI",
        sessionDone: true,
        youtubeUploaded: false,
        zoomLink: "https://zoom.us/j/secret",
        notes: "Nota privada",
      },
    ];

    const dto = buildPublicCalendarDto(programs, sessions, "2026-12-20", "2026-12-20");
    expect(dto).toHaveLength(1);
    expect(dto[0]).toMatchObject({
      date: "2026-12-20",
      startTime: "19:00",
      endTime: "22:00",
      program: "DEDEM XI",
      moduleNumber: 4,
      sessionNumber: 3,
      sessionDone: true,
      youtubeUploaded: false,
    });

    const serialized = JSON.stringify(dto).toLowerCase();
    expect(serialized).not.toContain("zoom");
    expect(serialized).not.toContain("phone");
    expect(serialized).not.toContain("link");
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("60599076");
    expect(serialized).not.toContain("stisbolivia");
    expect(serialized).not.toContain("nota privada");
  });
});
