<p align="center">
  <img src="docs/brand/beacon-logo.png" width="96" alt="Logo de Beacon: anillo obsidiana de siete tramos con faro inferior luminoso">
</p>

<h1 align="center">Beacon</h1>

<p align="center">
  Salud, hábitos, entreno, diario y tareas en un solo espacio sereno.<br>
  App personal para Android (HyperOS) y Web, con Claude conectado por MCP para registrar y planificar hablando.
</p>

<p align="center">
  <img src="docs/screenshots/hoy.png" width="200" alt="Pantalla Hoy">
  <img src="docs/screenshots/plan.png" width="200" alt="Pantalla Plan">
  <img src="docs/screenshots/datos.png" width="200" alt="Pantalla Datos">
  <img src="docs/screenshots/ajustes.png" width="200" alt="Pantalla Ajustes">
</p>

> **Para agentes y colaboradores:** consulta [PROGRESS.md](PROGRESS.md) para ver el estado exacto del proyecto, el historial de mejoras, el sistema visual actual y el plan de continuidad UX/UI.

---

## Qué hace

- **Hoy**: cabecera arquitectónica en obsidiana con `BeaconRing` vivo, resumen calculado en el dispositivo (`utils/dayBrief.ts`), tablero 2×2 (agua con suma `+250` y resta por pulsación larga + Deshacer, sueño, movimiento, comida con objetivo opcional de proteína), hábitos con racha y edición + relleno de los últimos 7 días, ánimo diario y tareas con borrado deslizando + Deshacer.
- **Bienvenida inicial**: flujo obsidiana de 3 pasos para usuarios nuevos (nombre, objetivos diarios y hábitos iniciales) sin interrumpir a usuarios con datos previos.
- **Plan**: calendario completo con vistas **Mes**, **Semana** (en tarjeta cerámica con horas y pull-to-refresh), **Día** y **Lista**. Permite crear y editar eventos (con hora de fin) y tareas (con selector de fecha, chips rápidos y prioridad).
- **Entreno**: rutinas editables, sesión en vivo con telemetría obsidiana (series completadas, volumen en kg, récords PR), barra de descanso flotante, selector de ejercicios con chips numerados, historial paginado y progreso de fuerza (`1RM estimado` y `peso máximo`) con gráfica interactiva.
- **Diario**: reflexiones (con estado de ánimo y etiquetas `#tag`), notas rápidas, vista unificada **Todo**, búsqueda sin distinción de tildes, filtrado por `#tag` y edición/borrado con Deshacer.
- **Datos**: KPIs por periodo (**Semana**, **Mes**, **3 meses**), motor local de **Patrones** (correlaciones reales calculadas en el dispositivo sin IA externa), gráficas interactivas con inspección táctil en cabecera (**Sueño**, **Peso**, **Entrenos**) y matriz de hábitos.
- **Resumen semanal**: domingo y lunes en `Hoy`, comparando la semana frente a la anterior.
- **Hoja `+` (Añadir)**: panel rápido en obsidiana arquitectónica con cápsula de agua (`+250`, `+500`, `+1 L`), tablero 2×2 espejo de `Hoy` y accesos rápidos de Plan y Diario.
- **Recordatorios inteligentes**: avisos locales de agua, hábitos, tareas y resumen del domingo que omiten el aviso de hoy automáticamente si ya cumpliste el objetivo antes de la hora programada.
- **Copia de seguridad y sincronización**: funcionamiento sin conexión con respaldo local, sincronización automática con Supabase al volver la red, estado de almacenamiento visible en `Ajustes` y exportación completa en **JSON** (descarga en Web, hoja de compartir en móvil o copiar al portapapeles).
- **Claude por MCP**: desde `claude.ai` puedes hablar con Beacon para leer tu día o registrar agua, comidas, sueño, peso, entrenos, tareas, eventos, notas y reflexiones.

---

## Guía de estilo visual (Beacon Atelier)

| Elemento | Especificación |
|---|---|
| Superficies | Porcelana clara `#F2F4F8` (lienzo) + cerámica blanca `#FFFFFF` con borde hairline `rgba(15, 19, 26, 0.06)` |
| Cabeceras y acentos clave | Obsidiana `#11151E` (`HeroCard`, `AddSheet`, dock `+`, `Toast`, `RestBar`) con aura radial cobalto `#4C73FF` |
| Color único de marca | **Azul Cobalto Beacon `#2448D8`** (`#EBF0FF` suave; `#93B4FF` sobre obsidiana). Sin colores pastel/arcoíris por categoría |
| Estados semánticos | Reservados únicamente a feedback real: `success` `#136D42`, `warning` `#B87A14`, `danger` `#B82A20` |
| Tipografía | `Outfit` (Regular / Medium / SemiBold) con números tabulares (`tabular-nums`) en métricas y temporizadores |
| Movimiento y hápticos | Reanimated 4 (`constants/motion.ts`), respetando `useReduceMotion`, + `lib/haptics.ts` |
| Logo | Anillo de 7 tramos (4 encendidos) con destello radial inferior (**Faro Inferior**) en `BeaconMark.tsx` y `assets/` |

---

## Tecnología

| Parte | Qué usa |
|---|---|
| App | Expo SDK 54, React Native 0.81, TypeScript, React Navigation 7, TanStack Query 5, Reanimated 4, Gesture Handler, `react-native-svg`, Lucide Icons |
| Estado | Máquinas de estado explícitas sin dependencias (`lib/machine.ts`, `*Machine.ts`, ver [docs/STATE_MACHINES.md](docs/STATE_MACHINES.md)) |
| Datos | Supabase (PostgreSQL con RLS `user_id = auth.uid()`), sesión anónima y fallback local en `lib/localStore.ts` |
| Claude | Servidor MCP remoto (Streamable HTTP) como Edge Function `lifepp-mcp` |
| Builds | EAS Build (APK `preview`) y EAS Update (canal `preview`) |

---

## Estructura

```
App.tsx                        arranque, fuentes Outfit, ErrorBoundary y proveedores
navigation/                    dock flotante (Hoy, Plan, +, Diario, Datos) y pila de modales
features/
  today/                       pantalla Hoy, tablero 2×2, hábitos, ánimo, tareas, WelcomeSheet
  plan/                        calendario (Mes, Semana, Día, Lista), eventos y máquina de navegación
  journal/                     Diario, búsqueda y filtrado por #tag (journalFilter.ts)
  insights/                    Datos, KPIs, motor local de Patrones (buildPatterns.ts) y secciones
  training/                    entreno en vivo, rutinas, historial, selector y máquinas de sesión/descanso
screens/
  log/                         Comida, Sueño, Cuerpo/Peso y Progreso por ejercicio
  modals/                      Ajustes, Hábito, Reflexión, Nota y Tarea (creación y edición)
components/
  add/                         hoja rápida Añadir en obsidiana (AddSheet.tsx)
  charts/                      ColumnChart, LineChart, Sparkline, HabitGrid, TrainingStrip
  ui/                          HeroCard, BeaconRing, BeaconMark, Card, Button, Sheet, Toast, Segmented…
constants/                     colors.ts, typography.ts, spacing.ts, motion.ts, habits.ts
services/                      servicios por tabla, preferencias, recordatorios inteligentes, export JSON, sync
lib/                           cliente Supabase con fallback local, syncState, machine, query, haptics, toast
utils/                         dayBrief, exerciseProgress, streak, weeklySummary, fechas y formato
__tests__/                     16 suites Jest (118 tests) sobre lógica pura, máquinas y motor local
docs/                          DESIGN.md, STATE_MACHINES.md, DEPLOY.md, PERF.md, mockups y capturas
supabase/                      esquema, migraciones, seeds y Edge Function lifepp-mcp
```

---

## Desarrollo local

```bash
npm ci
npm run web               # vista previa instantánea en el navegador (http://localhost:8081)
npx expo start            # Expo Go o dispositivo Android
npm run typecheck         # comprobación estricta de TypeScript (0 errores)
npm test                  # 16 suites Jest (118 tests)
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
- Sin llamadas a APIs externas de IA ni de nutrición desde la app; todo cálculo de resúmenes y patrones es 100 % local.
