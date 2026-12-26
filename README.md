<p align="center">
  <img src="docs/brand/beacon-logo.png" width="96" alt="Logo de Beacon: anillo obsidiana de siete tramos con faro inferior luminoso">
</p>

<h1 align="center">Beacon</h1>

<p align="center">
  <a href="https://github.com/pceba/Beacon/actions/workflows/ci.yml"><img src="https://github.com/pceba/Beacon/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
</p>

<p align="center">
  Salud, hábitos, entreno, proyectos y tareas en un solo espacio sereno.<br>
  App personal para Android (HyperOS) y Web, con Claude por MCP y asistente IA opcional mediante Edge Functions.
</p>

<p align="center">
  <img src="docs/screenshots/v1.2/hoy.png" width="230" alt="Pantalla Hoy">
  <img src="docs/screenshots/v1.2/plan.png" width="230" alt="Pantalla Plan">
  <img src="docs/screenshots/v1.2/proyectos.png" width="230" alt="Pantalla Proyectos">
</p>
<p align="center">
  <img src="docs/screenshots/v1.2/datos.png" width="230" alt="Pantalla Datos">
  <img src="docs/screenshots/v1.2/anadir.png" width="230" alt="Hoja rápida Añadir">
  <img src="docs/screenshots/v1.2/ajustes.png" width="230" alt="Pantalla Ajustes">
</p>

> **Para agentes y colaboradores:** consulta [PROGRESS.md](PROGRESS.md) para ver el estado exacto del proyecto, el historial de mejoras, el sistema visual actual y las restricciones del repositorio.

---

## Qué hace

- **Hoy**: cabecera arquitectónica en obsidiana con `BeaconRing` vivo, resumen calculado en el dispositivo (`utils/dayBrief.ts`), tablero 2×2 (agua con suma `+250` y resta por pulsación larga + Deshacer, sueño, movimiento, comida con objetivo opcional de proteína), hábitos con racha, edición y relleno de los últimos 7 días, ánimo diario y tareas con borrado deslizando + Deshacer.
- **Bienvenida inicial**: flujo obsidiana de 3 pasos para usuarios nuevos (nombre, objetivos diarios y hábitos iniciales) sin interrumpir a usuarios con datos previos.
- **Plan**: calendario completo con vistas **Mes**, **Semana** (en tarjeta con horas y pull-to-refresh), **Día** y **Lista**. Permite crear y editar eventos (con hora de fin) y tareas (con selector de fecha, chips rápidos y prioridad).
- **Entreno**: rutinas editables, sesión en vivo con telemetría (series completadas, volumen en kg, récords PR), motor local de **Sobrecarga Progresiva** (`progressionEngine.ts`) que sugiere repeticiones/carga por ejercicio, borrado directo de series, selector de ejercicios con chips numerados, historial paginado y progreso de fuerza (`1RM estimado` y `peso máximo`) con gráfica interactiva.
- **Proyectos** (estilo Notion): nuevo espacio en el dock principal (`Hoy · Plan · + · Proyectos · Datos`) con Hub, Bandeja de entrada y 4 vistas por proyecto (**Resumen**, **Docs** con checklists interactivas y `#tags`, **Tareas** con estados y **Fuentes** con enlaces, Claude MCP y Webhook `?webhook=1`). Incluye puente bidireccional **Proyectos ↔ Hoy** para agendar tareas de proyecto en el día y sincronizar su estado.
- **Nutrición y escáner de etiquetas**: registro de comidas con objetivo opcional de proteína y escáner mediante cámara o galería (`expo-image-picker` + Edge Function `nutrition-scan`), ajuste en vivo de gramos consumidos y parser local offline (incl. conversión kJ → kcal).
- **Datos**: KPIs por periodo (**Semana**, **Mes**, **3 meses**), motor local de **Patrones** (correlaciones reales calculadas en el dispositivo), gráficas interactivas con inspección táctil en cabecera (**Sueño**, **Peso**, **Entrenos**) y matriz de hábitos.
- **Resumen semanal**: domingo y lunes en `Hoy`, comparando la semana frente a la anterior.
- **Hoja `+` (Añadir)**: panel rápido en obsidiana arquitectónica con cápsula de agua (`+250`, `+500`, `+1 L`), tablero 2×2 espejo de `Hoy` y accesos rápidos de Plan y Nota.
- **Recordatorios inteligentes**: avisos locales de agua, hábitos, tareas y resumen del domingo que omiten el aviso de hoy automáticamente si ya cumpliste el objetivo antes de la hora programada.
- **Copia de seguridad completa y restauración JSON**: funcionamiento sin conexión con respaldo local (`lib/localStore.ts`), sincronización automática con Supabase al volver la red, exportación **JSON** completa (incluye tablas hijas de entreno: `workout_exercises`, `workout_sets` y `workout_template_exercises`), **restauración validada desde JSON** (archivo en Web o portapapeles en móvil) con confirmación previa y confirmación antes de cargar datos de prueba.
- **Asistente IA con voz (Push-to-Talk) y Claude por MCP**: `GeminiSheet` conectado a la Edge Function `beacon-ai` con entrada/salida de voz Push-to-Talk (`voiceRecorder.ts`, `voiceSpeech.ts`), acciones directas sobre hábitos y entrenos (`executeAiActions.ts`), evaluaciones reproducibles (`scripts/eval-beacon-ai.mjs`) y servidor MCP remoto (`lifepp-mcp`) para hablar con Beacon desde `claude.ai`.

---

## Guía de estilo visual (Obsidiana + Piedra marfil)

| Elemento | Especificación |
|---|---|
| Superficies | Piedra marfil `#F8F7F4` (lienzo) + tarjeta blanca `#FFFFFF` con borde hairline `rgba(18, 17, 14, 0.08)` |
| Cabeceras y acentos clave | Obsidiana `#0E121A` (`HeroCard`, `AddSheet`, dock `+`, `Toast`) con acento `#11151E` y plata fría (`#94A3B8` / `#E2E8F0`) |
| Estados semánticos | Reservados únicamente a feedback real: `success` `#136D42`, `warning` `#B87A14`, `danger` `#B82A20` |
| Tipografía | `Inter` (Regular / Medium / SemiBold, importada por subpath) con números tabulares (`tabular-nums`) en métricas |
| Movimiento y hápticos | Reanimated 4 (`constants/motion.ts`), respetando `useReduceMotion`, + `lib/haptics.ts` |
| Logo | Anillo de 7 tramos (4 encendidos) con destello radial inferior (**Faro Inferior**) en `BeaconMark.tsx` y `assets/` |

---

## Tecnología

| Parte | Qué usa |
|---|---|
| App | Expo SDK 54, React Native 0.81, TypeScript, React Navigation 7, TanStack Query 5, Reanimated 4, Gesture Handler, `react-native-svg`, `expo-image-picker`, Lucide Icons |
| Estado | Máquinas de estado explícitas sin dependencias (`lib/machine.ts`, `*Machine.ts`, ver [docs/STATE_MACHINES.md](docs/STATE_MACHINES.md)) |
| Datos | Supabase (PostgreSQL con RLS `user_id = auth.uid()`, 7 migraciones consolidadas en `supabase/setup.sql`), sesión anónima y fallback local en `lib/localStore.ts` |
| Edge Functions | `lifepp-mcp` (servidor MCP remoto / webhook), `beacon-ai` (asistente IA) y `nutrition-scan` (escáner de etiquetas) |
| Builds | EAS Build (APK `preview`) y EAS Update (canal `preview`) |

---

## Estructura

```
App.tsx                        arranque, fuentes Inter, ErrorBoundary y proveedores
navigation/                    dock flotante (Hoy, Plan, +, Proyectos, Datos) y pila de modales
features/
  today/                       pantalla Hoy, tablero 2×2, hábitos, ánimo, tareas, WelcomeSheet
  plan/                        calendario (Mes, Semana, Día, Lista), eventos y máquina de navegación
  projects/                    Proyectos estilo Notion, Docs con checklists, puente Proyectos ↔ Hoy
  insights/                    Datos, KPIs, motor local de Patrones (buildPatterns.ts) y secciones
  training/                    entreno en vivo, rutinas, historial, sobrecarga progresiva y máquinas de sesión
  nutrition/                   escáner nutricional y parser local offline
  ai/                          GeminiSheet, voz Push-to-Talk, modelos y acciones de IA
screens/
  log/                         Comida, Sueño, Cuerpo/Peso y Progreso por ejercicio
  modals/                      Ajustes (con backup/restauración), Hábito, Nota y Tarea
components/
  add/                         hoja rápida Añadir en obsidiana (AddSheet.tsx)
  charts/                      ColumnChart, LineChart, Sparkline, HabitGrid, TrainingStrip
  ui/                          HeroCard, BeaconRing, BeaconMark, Card, Button, Sheet, Toast, SearchField…
constants/                     colors.ts, typography.ts, spacing.ts, motion.ts, habits.ts
services/                      servicios por tabla, preferencias, recordatorios, backup/restore JSON, sync, IA
lib/                           cliente Supabase con fallback local, syncState, machine, query, haptics, toast
utils/                         dayBrief, exerciseProgress, streak, weeklySummary, fechas y formato
__tests__/                     20 suites Jest (135 tests) sobre lógica pura, máquinas, backup y motor local
scripts/                       utilidades y suite de evaluación del asistente IA (eval-beacon-ai.mjs)
docs/                          DESIGN.md, STATE_MACHINES.md, DEPLOY.md, PERF.md, capturas y branding
supabase/                      schema.sql, setup.sql, 7 migraciones, seeds y Edge Functions
```

---

## Desarrollo local

```bash
npm ci
npm run web               # vista previa instantánea en el navegador (http://localhost:8081)
npx expo start            # Expo Go o dispositivo Android
npm run typecheck         # comprobación estricta de TypeScript (0 errores)
npm test                  # 20 suites Jest (135 tests)
npm run build:web         # export de producción web en dist/
```

El proyecto de Supabase (URL y clave publishable) está en `constants/supabase.ts`. Sin conexión, la app opera de forma transparente contra `lib/localStore.ts` y sincroniza al reconectar.

---

## Publicar en el móvil

```bash
# APK nuevo (cuando cambian dependencias nativas, el icono o la versión)
npx eas-cli build -p android --profile preview

# Solo JavaScript (textos, pantallas, lógica) sobre el APK instalado de la misma versión
npx eas-cli update --channel preview -m "Descripción del cambio"
```

El APK se instala **encima** del anterior, sin desinstalar, para conservar la sesión y los datos.

---

## Conectar Claude

1. En Beacon: **Ajustes → Claude → Crear enlace**.
2. En `claude.ai`: **Ajustes → Conectores → Añadir conector personalizado**, pegar el enlace y elegir «Sin inicio de sesión».
3. En un chat, activar el conector y pedir, por ejemplo: *«Mira mi día en Beacon»*.

Más detalle en [docs/DEPLOY.md](docs/DEPLOY.md).

---

## Restricciones críticas (no cambiar)

La app se llamó Capalot y después Lifepp. Estos identificadores internos deben mantenerse intactos:

- Paquete Android `com.pceba.lifepp` (cambiarlo rompería la instalación y sesión existente).
- Slug y proyecto Expo (`lifepp`).
- Claves de almacenamiento `lifepp_*` (contienen preferencias, recordatorios y base local).
- Edge Function `lifepp-mcp` (su URL vive en el enlace del conector de Claude).
- Ninguna clave de API de IA en el cliente: `beacon-ai` y `nutrition-scan` corren en Supabase Edge Functions, mientras que `buildPatterns`, `dayBrief` y `progressionEngine` se calculan 100 % en el dispositivo.

---

## Licencia

Este proyecto se distribuye bajo la licencia [MIT](LICENSE).
