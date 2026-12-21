# Gestión Académica + Zoom — Plan para Antigravity

Lo que ya está hecho y probado (no reescribir, solo conectar):
`db/schema.ts` · `db/seed-data.ts` · `db/seed.ts` · `lib/scheduling.ts` · `lib/progression.ts` · `lib/text.ts` · `scripts/check-conflicts.ts`
La lógica no depende de la base de datos: `npx tsx scripts/check-conflicts.ts` la prueba contra la lista real.

## Stack y dependencias
```
npx create-next-app@latest gestion-zoom --ts --tailwind --app --eslint
npm i drizzle-orm @neondatabase/serverless bcryptjs jose zod swr clsx lucide-react
npm i -D drizzle-kit tsx @types/bcryptjs vitest
```
Variables (`.env.local` y Vercel): `DATABASE_URL`, `AUTH_SECRET` (32+ chars), y solo para el seed: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_GUEST_PIN`, `SEED_PC_CODE` (opcional).
`drizzle.config.ts`: dialect `postgresql`, schema `./db/schema.ts`. Crear tablas: `npx drizzle-kit push`. Cargar datos: `npx tsx db/seed.ts`.

## Estructura de carpetas
```
app/
  (admin)/                       # protegido: sesión ADMIN/COORDINADOR
    layout.tsx                   # nav inferior en móvil, lateral en PC, tema claro/oscuro
    page.tsx                     # Inicio/Hoy: LibresAhora + sesiones de hoy + botones 1 clic
    calendario/page.tsx          # 2 semanas + Matriz hora×cuenta (buildMatrix)
    programas/page.tsx, programas/[id]/page.tsx
    indicadores/page.tsx         # KPIs clicables
    monografias/page.tsx         # programas status=MONOGRAFIA, urgentes primero
    cuentas/page.tsx             # CRUD zoom_accounts
    notas/page.tsx               # bloc rápido + notas fijadas
    mensajes/page.tsx            # plantillas: elegir programa → render → copiar
    ajustes/page.tsx             # tu nombre ({mi_nombre}), colchón, PIN ayudante, plataformas
  vista-publica/page.tsx         # SOLO LECTURA (PIN ayudante) — ver "Seguridad"
  login/page.tsx
  api/
    auth/{login,logout,guest}/route.ts
    programs/route.ts, programs/[id]/route.ts, programs/[id]/advance/route.ts   # POST {delta:1|-1}
    sessions/route.ts, sessions/[id]/route.ts          # PATCH done/youtube/linkSent/notes
    sessions/ensure/route.ts                           # crea sesiones de un rango desde programas
    zoom-accounts/route.ts, notes/route.ts, templates/route.ts, platforms/route.ts
    calendar/ics/route.ts                              # buildIcs
    public/calendar/route.ts                           # DTO sin datos sensibles
components/ LibresAhora, SessionCard, CopyButton, ConflictBadge, FlagDot, MatrixGrid, KpiCard, TemplatePicker, ReminderProvider
lib/ auth.ts (jose + cookie httpOnly) · db.ts · workspace.ts · scheduling.ts · progression.ts · text.ts
db/ schema.ts · seed.ts · seed-data.ts
middleware.ts                    # protege (admin) y /api/*, deja pasar /login y /vista-publica
```

## Reglas que NO se negocian
1. **Aislamiento multi-tenant:** cada ruta llama `const { workspaceId } = await requireSession()` y *toda* query lleva `where(eq(t.workspaceId, workspaceId))`. Crear helper `scoped(table)`. Al crear un usuario nuevo = crear su `workspace` nuevo (sus propias cuentas, cursos y calendario).
2. **Vista del ayudante:** `/vista-publica` pide PIN → cookie con rol `GUEST`. Su API devuelve un DTO explícito (programa abreviado, módulo, sesión, docente, horario, `youtube_uploaded`). **Prohibido** `select *`: sin `zoom_accounts`, enlaces, correos, teléfonos, `notes`. Añadir test que verifique que el JSON público no contiene `zoom`, `phone`, `link`, `email`.
3. **Tiempo:** todo cálculo con `laPazNow()` (America/La_Paz). Los campos `time` de Postgres vuelven `"HH:MM:SS"` → usar `hhmm()`.
4. **Monografías** (`status=MONOGRAFIA`, `managed_by_me=false`): salen en su pestaña y en el calendario con estilo atenuado "lo gestiona otra persona". Cuentan para choques y para "Libres ahora" solo si `occupies_zoom=true` (en el seed lo es cuando tienen cuenta asignada, porque la cuenta de verdad está en uso).
5. **Mismo enlace, dos programas** (DESC CXV A/B): comparten `shared_group_key` → no es choque. Botón "Copiar para A y B".

## Pantallas clave (qué consumen)
- **Inicio/Hoy:** `expandPrograms(hoy..hoy)` + sesiones reales → `freeNow()` arriba (🟢 LIBRES AHORA: cuenta, "hasta HH:MM"); tarjetas por hora con: Copiar título (`buildMeetingTitle`), Copiar enlace, WhatsApp (`whatsappUrl`, si `is_coordinator` abre `wa.me/591…`), Google Calendar, ✅ Realizada, 📹 YouTube, `+1/-1` (`advance`), checks **"Enlace enviado: docente / grupo"** (los tus `--`).
- **Marca de color 🟢🟡🟠🔴:** punto de color editable en cada tarjeta. `suggestFlag()` sugiere según avance; tu color manual manda. Filtro rápido "Solo 🟢 (sesión 1 o 1–2 en 8S)" = `isGreenSession()`.
- **Al llegar a fin de módulo** (`advance().moduleChanged`): modal con `warning`, marcar `pending_teacher_update`, y botón "Plantilla: coordinar inicio de módulo".
- **Calendario:** 2 semanas desde `mondayOf(hoy)`; celdas rojas = OVERLAP, naranja = TIGHT. Matriz con `buildMatrix(cuentas, slots, fecha)`. Al guardar un programa/sesión: `checkCandidate()` y mostrar alerta antes de confirmar.
- **Mensajes:** `renderTemplate()` devuelve `missing`; la UI resalta `{variables}` vacías antes de copiar. Variante ABREVIADO/COMPLETO como interruptor. Plataforma = `platformUrl(dominio, ruta)` con selector de los 6 dominios.
- **Recordatorios:** `Notification` + beep opcional a los N min (ajuste, 10/15). Corre mientras la pestaña esté abierta; avisar que en iPhone requiere "Agregar a pantalla de inicio" (PWA). Añadir `manifest.json`.
- **Indicadores:** videos pendientes (`session_done && !youtube_uploaded`), programas sin `saved_zoom_link`, choques en 14 días, cuentas libres ahora, "módulo por iniciar" (`pending_teacher_update`).

## Orden de trabajo
1. Crear proyecto, `drizzle-kit push`, correr seed, `tsx scripts/check-conflicts.ts` (debe dar 0 choques y 4 colchones de 0 min en las 2 semanas).
2. Auth (login admin + PIN ayudante) y `requireSession`/`scoped`.
3. API de programas y cuentas + `advance`.
4. Vista Hoy + LibresAhora + botones de copiado.
5. Calendario 2 semanas + matriz + validación de choques en formularios.
6. Sesiones (done/YouTube/enlace enviado) + `sessions/ensure`.
7. Mensajes, Notas, Monografías, Indicadores.
8. Vista pública + test de fuga de datos.
9. Recordatorios/PWA, `.ics`, Google Calendar.
10. Deploy: repo privado en GitHub → importar en Vercel → agregar variables de entorno → `drizzle-kit push` contra Neon de producción → seed una sola vez.

## Seguridad (decisiones tomadas)
- Contraseñas de Zoom/PC: **no hay columna de contraseña**. Van en `notes` (`is_private=true`, nota fijada "Códigos de acceso"). Nunca salen por la vista pública. Si luego quieres, se cifran con AES-GCM usando `AUTH_SECRET`.
- Login con bcrypt y cookie httpOnly firmada (`jose`). Limitar intentos del PIN (5 por 10 min).
- Los datos viven en Neon; nada crítico en `localStorage` (solo preferencia de tema).
