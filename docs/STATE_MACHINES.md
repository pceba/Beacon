# Beacon — Máquinas de estados explícitas

Todas las máquinas de estados de la app viven como módulos TypeScript puros (`*Machine.ts`) sobre las utilidades cero-dependencias de `lib/machine.ts` (`assertNever`, `MachineSpec`, `useMachine`, `useSubmission`).

## Convención (UX · DX · AX)

- **Estados como uniones discriminadas**: cada fase lleva exactamente los datos válidos en esa fase. Los estados imposibles son errores de compilación.
- **Transiciones exhaustivas**: cada máquina exporta una función pura `transition(state, event)` cerrada con `assertNever`.
- **Efectos fuera de la máquina**: temporizadores, animaciones, hápticos, almacenamiento y llamadas de red viven en el hook o componente que consume `useMachine`, nunca dentro de `transition`.
- **Pruebas unitarias rápidas**: toda nueva máquina debe añadir pruebas en `__tests__/stateMachines.test.ts`.

---

## Catálogo de máquinas

| Máquina | Archivo | Consumidor | Estados (`phase` / `step`) | Invariantes clave |
|---|---|---|---|---|
| **Sheet Lifecycle** | `components/ui/sheet/sheetLifecycleMachine.ts` | `components/ui/sheet/SheetLayer.tsx` | `unmounted` · `parked` · `measuring` · `open` · `closing` | No anima 4000 px si se cierra antes de `onLayout`; reabrir durante `closing` ignora callbacks obsoletos de cierre. |
| **Toast** | `components/ui/toastMachine.ts` | `components/ui/Toast.tsx` | `hidden` · `visible` · `dismissing` | ID monótono; avisos sin acción se ocultan al navegar; los de «Deshacer» sobreviven; `swipe` anima salida antes de desmontar. |
| **Email OTP** | `components/auth/emailCodeMachine.ts` | `components/auth/EmailCodeFlow.tsx` | `email (editing \| sending)` · `code (editing \| resending \| verifying)` | `requestId` invalida respuestas en vuelo al cerrar o volver atrás; permite «Cambiar email»; bloquea reenvío mientras está ocupado. |
| **Claude Connector** | `screens/modals/settingsMachine.ts` | `screens/modals/SettingsScreen.tsx` | `loading` · `disconnected (idle \| creating)` · `connected (idle \| creating \| revoking)` | Sin parpadeo inicial «Sin conectar»; impide crear y desconectar a la vez; el enlace solo existe en `connected`; una sola hoja modal (`SettingsSheet`). |
| **Workout Session Flow** | `features/training/sessionFlowMachine.ts` | `features/training/hooks/useSessionFlow.ts` + `SessionSheets.tsx` | `idle` · `workoutMenu` · `workoutMeta` · `exerciseMenu` · `exerciseNotes` · `setMenu` · `picker` · `confirmDiscard` · `unticked` · `confirmEmpty` · `finishing` · `discarding` · `summary` | Cada hoja lleva su `exerciseId`/`setId`/`count`/`summary` obligatorio; `finishing` y `discarding` bloquean menús y dobles envíos. |
| **Rest Timer** | `features/training/restTimerMachine.ts` | `features/training/hooks/useRestTimer.ts` + `RestBar.tsx` | `disabled` · `idle` · `running` · `finished` | `WorkoutDetailScreen` no repinta cada segundo; el intervalo de `RestBar` se detiene al entrar en `finished`; ajustar por debajo de `now` pasa a `finished`. |
| **Plan Navigation** | `features/plan/planNavigationMachine.ts` | `features/plan/PlanScreen.tsx` | `hydrating` · `ready` (+ `view`, `selected`, `monthIndex`, `weekIndex`, `addSheetOpen`) | `selected`, `monthIndex` y `weekIndex` se recalculan juntos en cada transición. |
| **Form Submission** | `lib/machine.ts` (`useSubmission`) | `AddHabitModal`, `AddTaskModal`, `AddNoteModal`, `AddReflectionModal`, `LogBodyScreen`, `LogMealScreen`, `LogSleepScreen` | `idle` · `submitting` | Guarda síncrona contra doble pulsación; ignora `setState` tras desmontar. |

## Máquinas locales de pantalla / micro-interacción

| Área | Archivo | Estados | Qué garantiza |
|---|---|---|---|
| **Inicio de entreno** | `features/training/screens/LogWorkoutScreen.tsx` | `StartDialog`: `closed \| routineMenu \| confirmDeleteRoutine \| confirmDiscardWorkout` | Cada hoja recibe su `routineId` o `workoutId` sin `null`. |
| **Editor de rutina** | `features/training/screens/RoutineEditorScreen.tsx` | `EditorPhase`: `loading \| loadError \| editing \| picking \| saving` | Si falla la carga muestra `InlineError` con reintento en lugar de abrir un formulario vacío que podría sobrescribir la rutina. |
| **Carga de sesión** | `features/training/hooks/useSession.ts` | `SessionLifecycle`: `loading \| ready \| error \| discarded` | Cancela cargas obsoletas y evita hacer `flush` al desmontar una sesión descartada. |
| **Detalle de evento** | `features/plan/EventDetailScreen.tsx` | `EventPhase`: `loading \| ready \| saving \| confirmingDelete \| deleting` | Impide guardar antes de cargar un evento existente o lanzar dobles borrados. |
| **Progreso de ejercicio** | `screens/log/ExerciseProgressScreen.tsx` | `LoadState`: `loading \| error \| empty \| ready` | Distingue error de red (`InlineError` con reintento) de historial vacío. |
| **Deslizar / Mantener** | `components/ui/SwipeRow.tsx`, `components/ui/Stepper.tsx` | `idle \| triggered` y `idle \| waiting \| repeating` | `SwipeRow` se rearma al cerrarse (funciona tras Deshacer o error); `Stepper` limpia temporizadores al desmontar y lee el valor más reciente en cada tick. |

---

## Diagramas principales

### Sesión de entreno (`sessionFlowMachine`)

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> workoutMenu: OPEN_WORKOUT_MENU
    idle --> exerciseMenu: OPEN_EXERCISE_MENU
    idle --> setMenu: OPEN_SET_MENU
    idle --> picker: OPEN_ADD_PICKER
    idle --> unticked: PROMPT_UNTICKED
    idle --> confirmEmpty: PROMPT_EMPTY
    idle --> finishing: START_FINISH

    workoutMenu --> workoutMeta: OPEN_WORKOUT_META
    workoutMenu --> confirmDiscard: OPEN_CONFIRM_DISCARD
    exerciseMenu --> exerciseNotes: OPEN_EXERCISE_NOTES
    exerciseMenu --> picker: OPEN_REPLACE_PICKER

    unticked --> finishing: START_FINISH
    unticked --> confirmEmpty: PROMPT_EMPTY
    unticked --> idle: CLOSE_SHEET

    confirmDiscard --> discarding: START_DISCARD
    confirmEmpty --> discarding: START_DISCARD
    discarding --> idle: DISCARD_DONE

    finishing --> summary: FINISH_OK
    finishing --> idle: FINISH_ERR
    summary --> idle: CLOSE_SHEET
```

### Ciclo de vida de hojas (`sheetLifecycleMachine`)

```mermaid
stateDiagram-v2
    [*] --> unmounted: keepMounted = false
    [*] --> parked: keepMounted = true
    unmounted --> measuring: SHOW
    parked --> measuring: SHOW (no medida)
    parked --> open: SHOW (medida)
    parked --> parked: MEASURED
    measuring --> open: MEASURED
    measuring --> unmounted: HIDE (!keepMounted)
    measuring --> parked: HIDE (keepMounted)
    open --> closing: HIDE
    closing --> open: SHOW
    closing --> unmounted: CLOSE_FINISHED (!keepMounted)
    closing --> parked: CLOSE_FINISHED (keepMounted)
```
