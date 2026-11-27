# Beacon — Estado del Proyecto y Guía de Relevo (`PROGRESS.md`)

> **Última actualización:** 2026-11-27  
> **Versión:** `1.2.0` (`package.json` / `app.json`)  
> **Verificación actual:** `npm run typecheck` **0 errores** · `npm test` **16/16 suites (118 tests pasando)** · `npm run build:web` **OK**

Este documento resume todo lo construido hasta hoy, las decisiones de diseño y arquitectura ya tomadas, las reglas estrictas del repositorio y el terreno más fértil para que un **nuevo agente experto en UX/UI** continúe elevando la aplicación sin perder coherencia.

---

## 1. Identidad y sistema visual actual («Beacon Atelier»)

- **Estética principal**: Contraste arquitectónico entre **Obsidiana** (`#11151E`) en cabeceras `HeroCard`, hoja `+` (`AddSheet`), `Toast`, `RestBar` y botón flotante `+`, sobre un lienzo **Porcelana clara** (`#F2F4F8`) con tarjetas cerámicas `#FFFFFF` y bordes hairline (`rgba(15, 19, 26, 0.06)`).
- **Color único de marca**: **Azul Cobalto Beacon (`#2448D8` en claro · `#4C73FF` / `#93B4FF` sobre obsidiana · `#EBF0FF` tinte suave)**. Se eliminaron los colores pastel/arcoíris por categoría (agua, comida, sueño, entreno, ánimo comparten el mismo acento profesional).
- **Colores semánticos estrictos**: `success` (`#136D42`), `warning` (`#B87A14`) y `danger` (`#B82A20`) se usan solo cuando representan éxito real (meta 100 % cumplida), aviso o acción destructiva.
- **Logo oficial («Faro Inferior»)**: Anillo de 7 tramos (4 encendidos) con destello radial blanco-azul centrado en el 4.º arco inferior (a las 6 en punto). Aplicado en `components/ui/BeaconMark.tsx`, `assets/icon.png`, `assets/adaptive-icon.png`, `assets/splash-icon.png`, `assets/favicon.png`, `docs/brand/beacon-logo.png` y `app.json`.
- **Tipografía y movimiento**: `Outfit` con `tabular-nums` en todas las cifras; muelles centralizados en `constants/motion.ts` (`spring`, `springSnappy`, `springPop`, `springBar`) respetando `useReduceMotion()`.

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

---

## 3. Suite de pruebas actual (16 suites · 118 tests)

| Suite | Qué cubre |
|---|---|
| `stateMachines.test.ts` | Transiciones de máquinas explícitas (`sheet`, `toast`, `plan`, `training`, `settings`, `emailCode`) |
| `dayBrief.test.ts` | Frase inteligente de `Hoy` |
| `patterns.test.ts` | Motor local de correlaciones y patrones de `Datos` |
| `reminders.test.ts` | Planificador inteligente de recordatorios y ventana de 7 días |
| `onboardingAndBackup.test.ts` | Elegibilidad de bienvenida, iconos de hábitos, merge y snapshot JSON, stepper de proteína |
| `syncState.test.ts` | Estados de conexión/local y textos de almacenamiento |
| `journalFilter.test.ts` | Extracción de `#tag` y búsqueda sin tildes en `Diario` |
| `calendarLayout.test.ts` / `planPeriods.test.ts` | Solapes y ventanas de calendario |
| `trainingMath.test.ts` / `trainingSession.test.ts` / `exerciseProgress.test.ts` | Volumen, PRs, 1RM Epley y reducer de sesión |
| `localStore.test.ts` / `localQuery.test.ts` | Motor de consultas local offline |
| `streak.test.ts` / `weeklySummary.test.ts` | Rachas y resumen semanal |

---

## 4. Restricciones innegociables para futuros agentes

1. **No tocar identificadores `lifepp`**: `com.pceba.lifepp`, slug `lifepp`, claves `lifepp_*`, Edge Function `lifepp-mcp`.
2. **Estilos**: solo `StyleSheet` + tokens de `constants/`. Sin NativeWind ni nuevas librerías de UI/animación salvo necesidad real aprobada.
3. **Idioma y tono**: español natural, corto, calmado y sin exclamaciones infantiles.
4. **Cero APIs de IA desde la app**: resúmenes y patrones siempre en el dispositivo.
5. **Verificación obligatoria tras cambios**: `npm run typecheck` y `npm test` (en Windows PowerShell 5.1 usar `; if ($?) { ... }` en lugar de `&&`).

---

## 5. Oportunidades UX/UI recomendadas para el siguiente agente

Siguiendo estrictamente la guía **Obsidiana + Porcelana + Azul Cobalto `#2448D8` / `#4C73FF`**:

1. **Micro-feedback visual de metas cumplidas en `DayBoard` (`Hoy`)**: tinte cobalto/esmeralda ultra sutil (`3–4 %`) y micro-check en cada celda del 2×2 cuando alcanzas su objetivo, más un pulso radial expansivo breve en `BeaconRing` cada vez que sube `doneCount`.
2. **Aura dinámica por hora del día en `TodayHeader`**: variar ligeramente la temperatura/intensidad del brillo del `HeroCard` de `Hoy` (mañana, tarde, noche y 100 % completado) manteniendo siempre la elegancia obsidiana.
3. **Modo Oscuro AMOLED opcional (`Claro / Oscuro / Sistema`)**: convertir `constants/colors.ts` en un proveedor de tema reactivo para que el usuario elija modo oscuro en `Ajustes` (por defecto sigue siendo claro).
4. **Distribución emocional en `Diario`**: micro-barra segmentada discreta (4 px) dentro del `HeroCard` de `JournalScreen` mostrando el equilibrio de ánimos de los últimos 30 días.
5. **Ritmo tipográfico, densidad y accesibilidad en pantallas pequeñas (360 px Android/HyperOS)**: auditoría de espaciados, `maxFontSizeMultiplier`, contraste WCAG AA en etiquetas `heroSubtle` y estados vacíos de primera semana en `Datos`.
6. **Capturas y documentación visual al día**: actualizar `docs/screenshots/*.png` y `docs/DESIGN.md` para reflejar el rediseño Obsidiana + Cobalto actual.
