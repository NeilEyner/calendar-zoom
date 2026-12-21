// db/seed-data.ts — datos importados de tu lista original (sin DB, para poder probarlos).
// Días ISO: 1=Lun 2=Mar 3=Mié 4=Jue 5=Vie 6=Sáb 7=Dom. Módulo/sesión = foto de las invitaciones Zoom (15–20 dic 2026).
export type Flag = "VERDE" | "AMARILLO" | "NARANJA" | "ROJO";
export interface SeedProgram {
  code: string; version?: string; modality?: string; fullName?: string; days: number[]; start?: string; end?: string;
  zoom?: string; total: number; status?: "ACTIVO" | "MONOGRAFIA" | "POR_TERMINAR"; cor?: boolean; phone?: string;
  flag?: Flag; star?: boolean; urgent?: boolean; module?: number; session?: number; teacher?: string;
  plat?: [string, string]; shared?: string; pendingTeacher?: boolean; note?: string; occupies?: boolean;
}

export const ZOOM_ACCOUNTS = ["zoom13","zoom15","zoom16","zoom17","zoom18","zoom.a9","zoom.a10","zoom.b5","zoom.b6","zoom.b7","zoom.b9","zoomd1","zoomd2","zoom.g40","zoom.g46","zoom.h4"]
  .map((name, i) => ({ name, email: `${name}@stisbolivia.com`, sortOrder: i }));

export const PLATFORM_DOMAINS = ["upeaposgrado.com","upeaposgrado.org","upeapostgrado.info","upeapostgrado.net","upeapostgrado.org","posgradoupea.net"];
const PG = "upeaposgrado.org", PT = "upeapostgrado.org", NET = "posgradoupea.net";
const V = "VIRTUAL", E = "ESCOLARIZADO";

export const PROGRAMS: SeedProgram[] = [
  // ── Martes a Jueves ──
  { code: "MIC", version: "XXXV", modality: V, fullName: "MAESTRÍA EN INVESTIGACIÓN CIENTÍFICA", days: [2,6], start: "19:00", end: "21:00", zoom: "zoom.a10", total: 8, module: 10, session: 4, teacher: "M.SC. DAYSI FATIMA MACHICADO APAZA", plat: [PT, "programa5"] },
  { code: "MDCDH", version: "V", modality: V, fullName: "MAESTRÍA EN DERECHO CONSTITUCIONAL Y DERECHOS HUMANOS", days: [2,7], start: "19:00", end: "21:00", zoom: "zoom16", total: 8, flag: "AMARILLO", module: 7, session: 3, teacher: "PH.D. DENIS PARI HUACARA", plat: [PT, "programa5"] },
  { code: "DDRDNR", version: "XXVI", modality: V, fullName: "DIPLOMADO EN DERECHOS REALES, DERECHO NOTARIAL Y REGISTRAL", days: [2,5], start: "20:00", end: "22:00", zoom: "zoom17", total: 8, star: true, module: 1, session: 8, teacher: "PH.D. JORGE ARIAS", plat: [PG, "programa8"] },
  { code: "DGERH", version: "VII", modality: V, fullName: "DIPLOMADO EN GESTIÓN ESTRATÉGICA DE RECURSOS HUMANOS", days: [2,5], start: "20:00", end: "22:00", zoom: "zoom13", total: 8, module: 1, session: 7, teacher: "M.SC. MEDRANO LLANO JORGE LUIS", plat: [PG, "programa8"] },
  { code: "DESC", version: "CXXIV", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN SUPERIOR POR COMPETENCIAS", days: [3], start: "19:00", end: "22:00", zoom: "zoom13", total: 4 },
  { code: "MIAMLDS", version: "VI", modality: V, fullName: "MAESTRÍA EN INTELIGENCIA ARTIFICIAL, MACHINE LEARNING Y DATA SCIENCE", days: [4,7], start: "19:00", end: "21:00", zoom: "zoom15", total: 8, flag: "VERDE", star: true, module: 10, session: 1, teacher: "PH.D. MARISOL TELLEZ RAMIREZ", plat: [PT, "programa5"] },
  { code: "MDCF", version: "VII", modality: V, fullName: "MAESTRÍA EN DERECHO CIVIL Y FAMILIAR", days: [4,6], start: "19:00", end: "21:00", zoom: "zoom.b9", total: 8, module: 7, session: 3, teacher: "M.SC. DAVID QUIROZ MAMANI", plat: [NET, "programa5"] },
  // ── Viernes ──
  { code: "DESC", version: "CV", modality: V, days: [5], start: "19:00", end: "22:00", total: 4, status: "MONOGRAFIA", note: "Monografía: la gestiona otra persona. Sin cuenta Zoom asignada en la lista." },
  { code: "DFEP", version: "XIV", modality: V, days: [5], start: "19:00", end: "21:00", total: 8, status: "MONOGRAFIA", note: "Monografía: la gestiona otra persona. Sin cuenta Zoom asignada." },
  { code: "DDFNA", version: "VI", modality: V, days: [5], start: "19:00", end: "22:00", total: 8, status: "MONOGRAFIA", note: "Monografía: la gestiona otra persona. Sin cuenta Zoom asignada." },
  { code: "DESC", version: "CXV A", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN SUPERIOR POR COMPETENCIAS", days: [5], start: "18:00", end: "22:00", zoom: "zoom.g46", total: 4, star: true, module: 4, session: 1, pendingTeacher: true, shared: "DESC-CXV-G46-VIE", plat: [PG, "programa2"],
    note: "Paralelo A y B comparten la MISMA reunión. Módulo 3 terminó el 11/12; el 18/12 el módulo 4 no inició. Tu lista dice 18–22 pero la plataforma dice 18–21: confirma." },
  { code: "DESC", version: "CXV B", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN SUPERIOR POR COMPETENCIAS", days: [5], start: "18:00", end: "22:00", zoom: "zoom.g46", total: 4, star: true, module: 4, session: 1, pendingTeacher: true, shared: "DESC-CXV-G46-VIE", plat: [PG, "programa2"], note: "Enviar el mismo enlace que DESC CXV A." },
  { code: "MACG", version: "I", modality: V, days: [5], start: "18:00", end: "20:00", zoom: "zoom16", total: 8, cor: true, phone: "73228814", module: 2 },
  { code: "DDRDNR", version: "XXIV", modality: V, fullName: "DIPLOMADO EN DERECHOS REALES, DERECHO NOTARIAL Y REGISTRAL", days: [5], start: "19:00", end: "22:00", zoom: "zoom15", total: 4, flag: "VERDE", module: 4, session: 2, teacher: "LIC. ROSMERY CORAZON QUISPE", plat: [PG, "programa3"] },
  { code: "MESC", version: "XXI", modality: V, fullName: "MAESTRÍA EN EDUCACIÓN SUPERIOR POR COMPETENCIAS", days: [5,7], start: "19:00", end: "22:00", zoom: "zoom.b6", total: 8, flag: "VERDE", star: true, module: 3, session: 1, teacher: "PH.D. ELIZABETH SALAZAR BALLESTEROS", plat: [PT, "programa5"] },
  { code: "DDFNA", version: "VIII", modality: V, fullName: "DIPLOMADO EN DERECHO DE FAMILIA, NIÑEZ Y ADOLESCENCIA", days: [5,7], start: "20:00", end: "22:00", zoom: "zoom.g40", total: 8, flag: "NARANJA", module: 4, session: 6, teacher: "M.SC. RODRIGO CARRILLO LIMACHI", plat: [PG, "programa1"] },
  // ── Sábado ──
  { code: "DDN", version: "III", modality: E, days: [6], start: "19:00", end: "22:00", zoom: "zoom.b7", total: 8, status: "POR_TERMINAR" },
  { code: "DIAAIC", version: "V", modality: V, days: [6], start: "18:00", end: "22:00", zoom: "zoomd1", total: 4, status: "MONOGRAFIA", urgent: true },
  { code: "DTA", version: "V", modality: V, days: [6], start: "19:00", end: "21:00", total: 8, status: "MONOGRAFIA", urgent: true, note: "Mismo programa que el DTA V del domingo (B5). En tu lista el sábado no trae cuenta: si usara zoom.b5 chocaría con DDFTCBTH I (19–22)." },
  { code: "DIPEIPS", version: "XI", modality: V, days: [6], start: "18:00", end: "22:00", zoom: "zoom17", total: 4, status: "MONOGRAFIA" },
  { code: "MDCNR", version: "I", modality: V, fullName: "MAESTRÍA EN DERECHO CIVIL, DERECHO NOTARIAL Y DERECHO REGISTRAL", days: [6], start: "08:00", end: "12:00", zoom: "zoom13", total: 4, cor: true, phone: "60599076", module: 11, session: 1,
    note: "⚠️ VERIFICAR NOMBRE: en tu texto original decía 'DOCTORADO … INMOBILIARIO' (nombre del DDCDNDRI). Asumí Maestría por la sigla MDCNR." },
  { code: "MLADCPCFL", version: "I", modality: V, fullName: "MAESTRÍA EN LITIGACIÓN APLICADA EN DERECHO CONSTITUCIONAL, PENAL, CIVIL, FAMILIAR Y LABORAL", days: [6], start: "08:00", end: "12:00", zoom: "zoom15", total: 4, cor: true, phone: "60599076", module: 3, session: 1 },
  { code: "DDCDNDRI", version: "I", modality: E, fullName: "DOCTORADO EN DERECHO CIVIL, DERECHO NOTARIAL Y DERECHO REGISTRAL INMOBILIARIO", days: [6], start: "08:00", end: "12:00", zoom: "zoom16", total: 4, cor: true, phone: "68032365",
    note: "El nombre pegado decía '- VIRTUAL' pero la sigla dice ESCOLARIZADO: confirma modalidad." },
  { code: "DCPCCFPF", version: "XIX", modality: V, fullName: "DIPLOMADO EN CÓDIGO PROCESAL CIVIL Y CÓDIGO DE LAS FAMILIAS Y DEL PROCESO FAMILIAR", days: [6], start: "14:00", end: "18:00", zoom: "zoomd2", total: 4, flag: "ROJO", module: 4, session: 4, teacher: "M.SC. ELIAS BENJAMIN VILLA CALLE", plat: [NET, "programa9"] },
  { code: "MAGE", version: "XXII", modality: V, fullName: "MAESTRÍA EN ADMINISTRACIÓN Y GESTIÓN EDUCATIVA", days: [6], start: "15:00", end: "18:30", zoom: "zoom.b6", total: 4, cor: true, phone: "75232944", flag: "AMARILLO" },
  { code: "DES", version: "CXLIX", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN SUPERIOR", days: [6], start: "15:00", end: "18:00", zoom: "zoom.b7", total: 4, flag: "AMARILLO", module: 1, session: 2, plat: [PG, "programa9"], note: "En la invitación Zoom aparece como 'Versión 149' (arábigo). Tu lista tenía 🟢 y la invitación 🟡." },
  { code: "DDAGPL1178", version: "XI", modality: V, days: [6], start: "18:00", end: "22:00", zoom: "zoom.g46", total: 4, flag: "VERDE", star: true },
  { code: "DCESI", version: "XIX", modality: E, fullName: "DOCTORADO EN CIENCIAS DE LA EDUCACIÓN E INVESTIGACIÓN", days: [6], start: "18:30", end: "22:00", zoom: "zoom.b6", total: 4, cor: true, phone: "75232944", flag: "AMARILLO" },
  { code: "DDFTCBTH", version: "I", modality: V, fullName: "DIPLOMADO EN DIDÁCTICA DE LA FORMACIÓN EN TEXTILES Y CONFECCIÓN PARA BACHILLERATO TÉCNICO HUMANÍSTICO (BTH)", days: [6], start: "19:00", end: "22:00", zoom: "zoom.b5", total: 4, flag: "VERDE", module: 1, session: 2, teacher: "M.SC. ALFREDO MORALES VILLCA", plat: [PG, "programa9"] },
  // ── Domingo ──
  { code: "DPF", version: "XIV", modality: V, days: [7], start: "16:00", end: "19:00", zoom: "zoom18", total: 4, status: "MONOGRAFIA" },
  { code: "DCPCCFPF", version: "XVIII", modality: V, days: [7], start: "19:00", end: "22:00", zoom: "zoom.a10", total: 4, status: "MONOGRAFIA" },
  { code: "DTA", version: "V", modality: V, days: [7], start: "19:00", end: "21:00", zoom: "zoom.b5", total: 8, status: "MONOGRAFIA" },
  { code: "DP", version: "XIII", modality: V, days: [7], start: "19:00", end: "22:00", zoom: "zoom13", total: 4, status: "MONOGRAFIA" },
  { code: "DSSCP", version: "IX", modality: V, days: [7], start: "16:00", end: "20:00", zoom: "zoom.g46", total: 4, status: "MONOGRAFIA" },
  { code: "DDN", version: "IX", modality: V, days: [7], start: "18:30", end: "22:00", zoom: "zoomd1", total: 3, status: "MONOGRAFIA", cor: true },
  { code: "MDCDPC", version: "IX", modality: V, fullName: "MAESTRÍA EN DERECHO CONSTITUCIONAL Y DERECHO PROCESAL CONSTITUCIONAL", days: [7], start: "14:00", end: "18:00", zoom: "zoom.g40", total: 4, module: 7, session: 3, teacher: "M.SC. JAVIER VILASECA VELASCO", plat: [NET, "programa5"] },
  { code: "DIAAIC", version: "VII", modality: V, fullName: "DIPLOMADO EN INTELIGENCIA ARTIFICIAL APLICADA A LA INVESTIGACIÓN CIENTÍFICA", days: [7], start: "16:00", end: "19:00", zoom: "zoom.b9", total: 4, flag: "AMARILLO", module: 3, session: 2, teacher: "M.SC. PASCUAL YANA CHEJO", plat: [PG, "programa5"] },
  { code: "DDLPL", version: "VI", modality: V, fullName: "DIPLOMADO EN DERECHO LABORAL Y PROCESAL LABORAL", days: [7], start: "17:00", end: "21:00", zoom: "zoom.h4", total: 4, module: 4, session: 3, teacher: "M.SC. MARCO ANTONIO HUANCA HUALLPA", plat: [PG, "programa1"] },
  { code: "DSSR", version: "VI", modality: V, days: [7], start: "18:00", end: "21:00", zoom: "zoom17", total: 4, status: "MONOGRAFIA", note: "Tu lista decía '6 - 9' sin AM/PM: asumí PM." },
  { code: "DVER", version: "II", modality: V, days: [7], start: "18:00", end: "22:00", zoom: "zoom.a9", total: 4, status: "MONOGRAFIA" },
  { code: "DEIP", version: "XV", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN INICIAL Y PARVULARIA", days: [7], start: "18:00", end: "21:00", zoom: "zoom.b7", total: 4, flag: "AMARILLO", module: 4, session: 2, teacher: "M.SC. MALDONADO BENAVIDES SILVIA ELIANA", plat: [PG, "programa1"] },
  { code: "DEEI", version: "VI", modality: V, fullName: "DIPLOMADO EN EDUCACIÓN ESPECIAL E INCLUSIVA", days: [7], start: "19:00", end: "22:00", zoom: "zoom.b9", total: 4, flag: "NARANJA", module: 4, session: 3, teacher: "M.SC. MAGOLI MARGARITA FLORES YUJR", plat: [PG, "programa1"] },
  { code: "DEDEM", version: "XI", modality: V, fullName: "DIPLOMADO EN ESTRATEGIAS DIDÁCTICAS PARA LA EDUCACIÓN MUSICAL", days: [7], start: "19:00", end: "22:00", zoom: "zoomd2", total: 4, flag: "NARANJA", module: 4, session: 3, teacher: "M.SC. ROLY RAUL LAZARO CARI", plat: [PG, "programa1"] },
];

/** Domingos marcados con "--" (enlace ya enviado al docente y al grupo), 20-dic-2026. */
export const LINK_SENT_20DIC = ["MDCDPC IX","DIAAIC VII","DDLPL VI","DEIP XV","DEEI VI","DEDEM XI","DDFNA VIII"];

// ── Plantillas de un clic. Variables: ver TEMPLATE_VARS en lib/text.ts ──
export const TEMPLATES = [
  { category: "INICIO_MODULO", name: "Coordinar inicio de módulo", audience: "DOCENTE", variant: "COMPLETO", body:
`{saludo}, estimado(a) docente {docente}. Le saluda {mi_nombre}, personal del área de Posgrado, con el propósito de coordinar el desarrollo de un nuevo módulo del:

{programa}

📌 Horario del programa: {fecha}, {hora}

De acuerdo con la planificación académica, el módulo cuenta con {total_sesiones} sesiones síncronas. Cada clase grabada debe cumplir con la duración establecida del horario, ya que esta información se reporta a Coordinación y Dirección.

Plataforma: {plataforma}` },
  { category: "INICIO_MODULO", name: "Inicio de módulo (corto)", audience: "DOCENTE", variant: "ABREVIADO", body: `{saludo} {docente}. Coordinamos {programa_abreviado} – MOD {modulo}, SESIÓN {sesion}: {fecha}, {hora}. ¿Confirma su disponibilidad?` },
  { category: "ENLACE_ZOOM", name: "Enlace al docente (corto)", audience: "DOCENTE", variant: "ABREVIADO", body: `{saludo} {docente}. Enlace para {programa_abreviado} – MOD {modulo} SESIÓN {sesion} ({fecha}, {hora}):\n{enlace_zoom}` },
  { category: "ENLACE_ZOOM", name: "Enlace al grupo (completo)", audience: "ESTUDIANTES", variant: "COMPLETO", body:
`📢 {programa}
MOD {modulo} – SESIÓN {sesion} · Docente: {docente}
🗓 {fecha} · 🕒 {hora}

🔗 Zoom: {enlace_zoom}
🌐 Plataforma: {plataforma}` },
  { category: "CLASE_NO_INICIA", name: "Módulo/clase no inicia hoy", audience: "ESTUDIANTES", variant: "COMPLETO", body:
`🚨 COMUNICADO IMPORTANTE 🚨

Estimados participantes de {programa_abreviado}: se les informa que el módulo no iniciará el día de hoy. Por lo tanto, pueden disponer de su tiempo.

Agradecemos su comprensión.` },
  { category: "GRABACION", name: "Grabación disponible", audience: "ESTUDIANTES", variant: "COMPLETO", body:
`🎥 AVISO IMPORTANTE – GRABACIÓN DISPONIBLE

Estimados participantes de {programa_abreviado}: ya se encuentra habilitada la grabación de la clase (MOD {modulo} – SESIÓN {sesion}) en la plataforma. Pueden visualizarla en línea o descargarla según su preferencia.

Posgrado – UPEA` },
  { category: "ACCESO_PLATAFORMA", name: "Acceso a la plataforma", audience: "ESTUDIANTES", variant: "COMPLETO", body:
`📢 COMUNICADO
{programa}

Los accesos a la plataforma virtual ya se encuentran habilitados.

🌐 Enlace directo: {plataforma}

🔐 Usuario: apellido paterno en minúsculas + guion medio (-) + número de carnet. Ejemplo: flores-12345678
🔑 Contraseña: fecha de nacimiento DDMMAAAA + Pos. Ejemplo: 12021996+Pos

Si presentan algún inconveniente, pueden acudir a la sesión "Manejo de la Plataforma Moodle – Posgrado UPEA" (enlace en la descripción del grupo) o escribirme por mensaje interno.` },
  { category: "TUTORIALES", name: "Tutoriales Zoom y Moodle", audience: "DOCENTE", variant: "COMPLETO", body:
`En caso de tener dificultades con Moodle o Zoom, le comparto dos grabaciones tutoriales:

▶️ Zoom para Docentes de Posgrado: Guía Básica Paso a Paso
https://youtu.be/5dDPipqZYlc

▶️ Guía para Docente: Manejo de Moodle Paso a Paso
https://youtu.be/NCPk_guJZ1Q

Cualquier consulta, estoy a su disposición.
Atentamente, {mi_nombre} – Soporte en Gestión de Plataforma Educativa de Posgrado – UPEA` },
  { category: "RECORDATORIO", name: "Recordatorio de clase hoy", audience: "ESTUDIANTES", variant: "ABREVIADO", body: `⏰ Hoy {fecha}, {hora}: {programa_abreviado} – MOD {modulo} SESIÓN {sesion}. Zoom: {enlace_zoom}` },
] as const;
