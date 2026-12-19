# Beacon — Estado del Proyecto y Guía de Relevo (`PROGRESS.md`)

> **Última actualización:** 2026-12-19  
> **Versión:** `1.2.0` (`package.json` / `app.json`)  
> **Verificación actual:** `npm run typecheck` **0 errores** · `npm test` **20/20 suites (135 tests pasando)** · `npm run build:web` **OK**

Este documento resume todo lo construido hasta hoy, las decisiones de diseño y arquitectura ya tomadas, las reglas estrictas del repositorio y el estado real para continuar evolucionando la aplicación sin perder coherencia.

---

## 1. Identidad y sistema visual actual («Obsidiana + Piedra marfil»)

- **Estética principal**: Contraste arquitectónico entre **Obsidiana** (`#0E121A`) en cabeceras `HeroCard`, hoja `+` (`AddSheet`), `Toast`, medallones y botón flotante `+`, sobre un lienzo **Piedra marfil** (`#F8F7F4`) con tarjetas `#FFFFFF` y bordes hairline (`rgba(18, 17, 14, 0.08)`).
- **Acento sobrio**: **Obsidiana (`#11151E`) + plata fría (`#94A3B8` / `#E2E8F0`)** con tintes neutros (`#EFECE5`). Se eliminaron los colores pastel/arcoíris por categoría.
- **Colores semánticos estrictos**: `success` (`#136D42`), `warning` (`#B87A14`) y `danger` (`#B82A20`) se usan solo cuando representan éxito real (meta 100 % cumplida), aviso o acción destructiva.
- **Logo oficial («Faro Inferior»)**: Anillo de 7 tramos (4 encendidos) con destello radial centrado en el 4.º arco inferior (a las 6 en punto). Aplicado en `components/ui/BeaconMark.tsx`, `assets/icon.png`, `assets/adaptive-icon.png`, `assets/splash-icon.png`, `assets/favicon.png`, `docs/brand/beacon-logo.png` y `app.json`.
- **Tipografía y movimiento**: `Inter` (`@expo-google-fonts/inter`, pesos 400/500/600) con `tabular-nums` en todas las cifras; muelles centralizados en `constants/motion.ts` (`spring`, `springSnappy`, `springPop`, `springBar`) respetando `useReduceMotion()`.

---

## 2. Trabajo completado

### Arquitectura y máquinas de estado
- Refactorizadas 14 máquinas de estado implícitas a módulos puros tipados (`lib/machine.ts`, `*Machine.ts`, `docs/STATE_MACHINES.md`, `__tests__/stateMachines.test.ts`).
- Reglas de proyecto documentadas en `.cursorrules`.

### Transformación visual y coherencia UI
- Introducidos `HeroCard` (obsidiana con aura radial cobalto) y `BeaconRing` en `Hoy`, `Plan`, `Diario`, `Datos`, `Ajustes`, `Entreno`, `Comida`, `Sueño`, `Cuerpo`, `Nota`, `Tarea`, `Hábito`, `Rutina` y `Progreso de ejercicio`.
- Dock inferior flotante (`navigation/MainTabs.tsx`) con vidrio translúcido en web, FAB `+` en obsidiana, feedback de muelle, háptico `selection()` y punto activo.
- Hoja rápida `+` (`components/add/AddSheet.tsx`) rediseñada en obsidiana arquitectónica: cápsula unificada de agua (`+250`, `+500`, `+1 L`), tablero 2×2 espejo del `DayBoard` de `Hoy` y pastillas sobrias para Plan y Diario.
- `Sheet` y `SheetLayer` con `tone?: 'light' | 'dark'`, arrastre con resistencia elástica superior y atenuación en vivo del fondo (`scrim`).
- Esqueletos de carga (`SkeletonBlock`, `FormSkeleton`, `SessionSkeleton`, `HistorySkeleton`, `RoutineSkeleton`) sustituyendo todos los `ActivityIndicator` sueltos en pantallas y modales.
- `Toast` en obsidiana con indicador semántico y pastilla *«Deshacer»*; `ConfirmSheet` con medallón de aviso; `SwipeRow` con icono `Trash2` animado por progreso de arrastre; `CheckBox` y `CheckCircle` con muelle de celebración y háptico direccional único (corregido doble háptico).
- **Auditoría y pulido UX/UI Obsidiana + Cobalto (P0–P2 + pantallas de registro y modales)**:
  - Contraste WCAG AA en `Colors.heroSubtle` (`0.60`) y `Colors.heroMuted` (`0.72`), tokens `accentGlow` / `accentHero` unificados eliminando restos naranja/índigo legacy (`RestBar`, `DatosScreen`, `LogBodyScreen`, `LogMealScreen`, `SetRow`, `SettingsScreen`).
  - `Hoy`: pulso radial expansivo en `BeaconRing` al subir `doneCount`, aura dinámica por hora del día en `TodayHeader`, micro-feedback de meta cumplida en `DayBoard` (tinte sutil + check semántico + barra `success`) y botón explícito de envío en `TaskDraft`.
  - `Plan`: botón contextual `Hoy` (`isAnchorAtToday`) con punto cobalto al alejarse del periodo actual y holgura `tabClearance` en `MonthView`.
  - `Diario`: micro-barra de distribución emocional de últimos 30 días en `HeroCard` (`moodDistribution`), botón rápido «Limpiar» al filtrar y previsualización truncada a 4 líneas en `JournalRows`.
  - `Entreno`, `Datos`, `Ajustes` y modales: barra de progreso animada en `WorkoutDetailScreen` y `LogSleepScreen`, píldoras táctiles `accentSoft` en estados vacíos de `Datos`, banner de email pulsable en `Ajustes`, `HeroCard` unificado en `AddReflectionModal` y protección `maxFontSizeMultiplier` para 360 px Android/HyperOS.
- **Dirección Visual v2 (elegida por el usuario)**:
  - **Piedra marfil (`#F8F7F4`) + Obsidiana (`#0E121A`) + Tipografía `Inter`** (`@expo-google-fonts/inter`), **Medallón Obsidiana** en `DayBoard`, **Ánimo Obsidiana + Aura** en `MoodSection`, iconos de hábitos geométricos y cabeceras sin puntos medios de IA.
  - **Peso (`LogBodyScreen`)** centrado sin colapso lateral; **Entreno** sin temporizador de descanso (`RestBar` desactivado) y con borrado directo `X` en cada serie.
- **Nuevas capacidades de producto**:
  - **Espacio «Proyectos» estilo Notion (`features/projects/`)** en el dock principal (`Hoy · Plan · + · Proyectos · Datos`): Hub + Bandeja de entrada, interior con 4 vistas (`Resumen`, `Docs` con checklists interactivas y `#tags`, `Tareas` con estados, `Fuentes` con enlaces, Claude MCP y Webhook `?webhook=1`), migración SQL `20261127120000_projects_workspace.sql` (incluida en `supabase/setup.sql`), sync offline y backup JSON.
  - **Asistente IA opcional (`features/ai/GeminiSheet.tsx`, `supabase/functions/beacon-ai`)**: conectado vía Edge Function con el contexto de hoy y del proyecto activo.
  - **Puente bidireccional Proyectos ↔ Hoy/Plan (`projectTaskBridge.ts`)**: botón *«→ Hoy»* en tareas de proyecto que las agenda en `Hoy` con píldora del proyecto y sincroniza su estado en ambos sentidos.
  - **Escáner de etiquetas nutricionales (`features/nutrition/`, `supabase/functions/nutrition-scan`)**: cámara nativa / galería (`expo-image-picker`) + ajuste en vivo de gramos consumidos + parser local offline (incl. conversión kJ → kcal).
  - **Motor local de Sobrecarga Progresiva (`progressionEngine.ts`)**: sugiere objetivo de repeticiones o subida de carga por ejercicio en `ExerciseCard` y lo aplica en un toque a las series pendientes.
  - **Copia de seguridad completa y restauración JSON (`backupSnapshot.ts`, `exportService.ts`, `SettingsScreen.tsx`)**: incluye tablas hijas de entreno (`workout_exercises`, `workout_sets`, `workout_template_exercises`) en orden padre→hijo, importación/restauración validada (selector de archivo en web o portapapeles en móvil) con `ConfirmSheet`, y confirmación explícita antes de cargar datos de prueba.

### Funcionalidad, CRUD completo y valor de producto
- **Diario**: edición al tocar cualquier reflexión, nota o entrada de *Todo*; barra de búsqueda sin distinción de tildes y filtro por `#tag` (`features/journal/journalFilter.ts`).
- **Hábitos**: edición al tocar la fila (`AddHabitModal` con `habitId?`) e historial interactivo de los **últimos 7 días** dentro del `HeroCard` para rellenar días olvidados en un toque.
- **Tareas**: selector de fecha (`DateField`) + chips rápidos (`Hoy`, `Mañana`, `Sin fecha`), edición desde `Hoy` y `Plan` (Día y Lista), borrado deslizando con Deshacer en `Hoy`.
- **Datos**: motor local de **Patrones** (`features/insights/buildPatterns.ts`, 100 % en el dispositivo, sin IA externa) + gráficas interactivas `ColumnChart`, `LineChart` y `TrainingStrip` con inspección táctil y lectura viva en cabecera (también en `ExerciseProgressScreen`).
- **Entreno**: telemetría viva en `WorkoutDetailScreen` (series, volumen kg, PRs y barra de progreso), punto en vivo pulsante en `SessionTopBar` y `ActiveWorkoutCard`, `ExercisePicker` con chips numerados removibles y botón limpiar.
- **Nutrición**: objetivo opcional de proteína (`proteinG` en `services/preferencesModel.ts`) con barra proyectada en vivo en `LogMealScreen`, stepper en `Ajustes` y píldora rápida en `DayBoard`.
- **Plan (`WeekView`)**: envuelto en tarjeta cerámica hairline, con holgura real `tabClearance(insets.bottom)` para no tapar las horas nocturnas bajo el dock, fines de semana suavizados y pull-to-refresh.
- **Recordatorios inteligentes**: `services/reminderPlanner.ts` + `reconcileReminders` en `useTodayData.ts` omiten el aviso de hoy si ya cumpliste agua/hábitos/tareas antes de la hora, manteniendo una ventana de 7 días para los días siguientes, y muestran el estado en `Ajustes`.
- **Bienvenida y copia de seguridad**: flujo inicial de 3 pasos en `WelcomeSheet.tsx` (solo para usuarios realmente nuevos) y exportación completa en JSON (`services/exportService.ts` + `backupSnapshot.ts`) desde `Ajustes`.
- **Fiabilidad offline/sync**: `lib/supabase.ts` refleja borrados y ediciones remotos en `localStore` (evitando que un `select` vacío resucite filas borradas), `lib/syncState.ts` expone el estado real de conexión/pendientes en `Ajustes` con botón *«Sincronizar ahora»*, y se corrigieron los textos engañosos de error sin conexión.
- **Limpieza arquitectónica y rendimiento (v1.2.0)**:
  - Retirado código muerto y dependencias sobrantes: temporizador de descanso retirado (`RestBar`, `useRestTimer`, `restTimerMachine`, `formatRest`), `features/journal/` + `AddReflectionModal` + `journalService` + `TimelineItem` (sin acceso UI; `journal_entries` preservado en sync/backup/migraciones), `ScreenHeader`, `EmailCodeFlow` inactivo en `RootNavigator`, `@expo-google-fonts/outfit` y `date-fns` (migrado a `utils/dates.ts`).
  - **Bundle y arranque**: importación por subpath de los 3 pesos de `@expo-google-fonts/inter` (`400Regular`, `500Medium`, `600SemiBold`), bajando los assets de fuentes de **6,07 MB (18 `.ttf`) → 1,00 MB (3 `.ttf`, −83,5 %)** y el JS web de **3,25 MB → 3,02 MB (−7,1 %)**.
  - **Datos y memoria**: `services/localSync.ts` solo llama a `invalidateAll()` si realmente subió filas locales (elimina el doble fetch al arrancar); `lib/supabase.ts` + `lib/localStore.ts` cortocircuitan consultas locales vacías con `hasLocalRows()` y evitan reescribir `lifepp_local_db:__tables` cuando el índice no cambia.
  - **Consolidación y aislamiento de renders**: creados `hooks/useRefresh.ts`, `components/ui/SearchField.tsx` y `ProjectFormSheet.tsx`; descompuestas `ProjectDetailScreen.tsx`, `SettingsScreen.tsx` y `LogMealScreen.tsx` en secciones `memo` aisladas, y memoizadas `ProjectsScreen`, `WorkoutDetailScreen`, `PlanScreen` y `useTodayData`.

---

## 3. Suite de pruebas actual (20 suites · 135 tests)

| Suite | Qué cubre |
|---|---|
| `stateMachines.test.ts` | Transiciones de máquinas explícitas (`sheet`, `toast`, `plan`, `training`, `settings`, `emailCode`) |
| `dayBrief.test.ts` | Frase inteligente de `Hoy` |
| `patterns.test.ts` | Motor local de correlaciones y patrones de `Datos` |
| `reminders.test.ts` | Planificador inteligente de recordatorios y ventana de 7 días |
| `onboardingAndBackup.test.ts` | Elegibilidad de bienvenida, iconos de hábitos, merge y snapshot JSON, stepper de proteína |
| `syncState.test.ts` | Estados de conexión/local y textos de almacenamiento |
| `projectStats.test.ts` / `projectTaskBridge.test.ts` | Resúmenes, filtros y puente Proyectos ↔ Hoy |
| `aiModels.test.ts` / `nutritionScan.test.ts` / `progressionEngine.test.ts` | Modelos Gemini, escáner nutricional y sobrecarga progresiva |
| `calendarLayout.test.ts` / `planPeriods.test.ts` | Solapes y ventanas de calendario |
| `trainingMath.test.ts` / `trainingSession.test.ts` / `exerciseProgress.test.ts` | Volumen, PRs, 1RM Epley y reducer de sesión |
| `localStore.test.ts` / `localQuery.test.ts` | Motor de consultas local offline |
| `streak.test.ts` / `weeklySummary.test.ts` | Rachas y resumen semanal |

---

## 4. Restricciones innegociables para futuros agentes

1. **No tocar identificadores `lifepp`**: `com.pceba.lifepp`, slug `lifepp`, claves `lifepp_*`, Edge Function `lifepp-mcp`.
2. **Estilos**: solo `StyleSheet` + tokens de `constants/`. Sin NativeWind ni nuevas librerías de UI/animación salvo necesidad real aprobada.
3. **Idioma y tono**: español natural, corto, calmado y sin exclamaciones infantiles.
4. **IA siempre por Edge Function o en el dispositivo**: nunca poner claves de API en el cliente; `beacon-ai` y `nutrition-scan` corren en Supabase Edge Functions, mientras que `buildPatterns`, `dayBrief` y `progressionEngine` son 100 % locales.
5. **Verificación obligatoria tras cambios**: `npm run typecheck` y `npm test` (en Windows PowerShell 5.1 usar `; if ($?) { ... }` en lugar de `&&`).

---

## 5. Oportunidades UX/UI recomendadas para futuras fases

Siguiendo estrictamente la guía **Obsidiana + Porcelana + Azul Cobalto `#2448D8` / `#4C73FF`**:

1. **Modo Oscuro AMOLED opcional (`Claro / Oscuro / Sistema`)**: convertir `constants/colors.ts` en un proveedor de tema reactivo para que el usuario elija modo oscuro en `Ajustes` (por defecto sigue siendo claro).
2. **Capturas y documentación visual al día**: actualizar `docs/screenshots/*.png` y `docs/DESIGN.md` para reflejar el rediseño Obsidiana + Cobalto actual.
