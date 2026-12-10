// src/store/useGreenhouseStore.ts
// Lógica idéntica en App y Web. Lo específico de cada plataforma vive en src/config/platform.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AutoState,
  Esp32StatusPayload,
  OperationMode,
  TelemetryHistoryPoint,
  ThemeMode,
  WingFault,
  WingId,
  WingState,
} from '../types/iot.types';
import { publishMqttCommand } from '../services/mqttService';
import { AuditAction, logAction, scheduleBackupSensorEvent } from '../services/auditService';
import { persistStorage } from '../config/platform';

const ESP32_OFFLINE_TIMEOUT_MS = 6000; // sin telemetría en 6 s = ESP32 desconectado
const HISTORY_POINTS = 30;             // ~2.5 minutos en la gráfica en tiempo real
const HISTORY_INTERVAL_MS = 5000;
const MAX_TIMER_SECONDS = 86399;       // 23:59:59 (mismo límite que el firmware)

export const THRESHOLD_LIMITS = { min: 5, max: 99, minGap: 5 };

interface GreenhouseState {
  theme: ThemeMode;
  isConnected: boolean;        // ESP32 en línea (llega telemetría)
  brokerConnected: boolean;    // conexión de esta app con el broker MQTT
  brokerError: string | null;
  lastTelemetryAt: number;
  firmwareVersion: string | null;
  operationMode: OperationMode;
  autoEnabled: boolean;
  pumpActive: boolean;
  ambientTemp: number | null;
  ambientHumidity: number | null;
  dhtOk: boolean;
  dhtError: boolean;
  leftSensorErr: boolean;
  rightSensorErr: boolean;
  hasSyncedSensorState: boolean;
  sensorEventVersion: number;
  wings: Record<WingId, WingState>;
  history: TelemetryHistoryPoint[];
  lastChartUpdateMs: number;
  commandError: string | null;

  // Acciones
  toggleTheme: () => void;
  clearCommandError: () => void;
  setBrokerStatus: (connected: boolean, error?: string) => void;
  markDisconnected: () => void;
  checkConnectionTimeout: () => void;
  setOperationMode: (mode: OperationMode) => boolean;
  toggleAutoEnabled: () => boolean;
  togglePump: () => boolean;
  activateValveWithTimer: (
    wingId: WingId,
    hours: number,
    minutes: number,
    seconds: number
  ) => boolean;
  deactivateValve: (wingId: WingId) => boolean;
  updateWingThresholds: (wingId: WingId, min: number, max: number) => boolean;
  clearWingFault: (wingId: WingId) => boolean;
  syncFromEsp32: (payload: Esp32StatusPayload) => void;
}

const initialWing = (id: WingId, name: string): WingState => ({
  id,
  name,
  soilMoisture: 0,
  rawAdc: null,
  sensorOk: true,
  armed: false,
  valveOpen: false,
  minMoistureThreshold: 40,
  maxMoistureThreshold: 65,
  autoState: 'idle',
  fault: '',
  timerHours: 0,
  timerMinutes: 1,
  timerSeconds: 0,
  remainingSeconds: 0,
});

const toNum = (val: unknown, fallback: number): number => {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const toNullableNum = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

const AUTO_STATES: AutoState[] = ['idle', 'watering', 'soaking', 'fault'];
const toAutoState = (val: unknown, fallback: AutoState): AutoState =>
  AUTO_STATES.includes(val as AutoState) ? (val as AutoState) : fallback;

const toFault = (val: unknown): WingFault =>
  val === 'sensor' || val === 'no_response' ? val : '';

const timeLabel = (d: Date) =>
  [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((v) => v.toString().padStart(2, '0'))
    .join(':');

export const useGreenhouseStore = create<GreenhouseState>()(
  persist(
    (set, get) => {
      /**
       * Envía un comando al ESP32 y lo registra en la auditoría.
       * Devuelve false (y deja un mensaje en commandError) si no se pudo enviar.
       */
      const sendCommand = (
        payload: Record<string, unknown>,
        action: AuditAction,
        details: Record<string, unknown> = {}
      ): boolean => {
        const { isConnected, brokerConnected } = get();
        if (!brokerConnected) {
          set({ commandError: 'Sin conexión con el servidor MQTT. El comando no se envió.' });
          return false;
        }
        if (!isConnected) {
          set({ commandError: 'El ESP32 está fuera de línea. El comando no se envió.' });
          return false;
        }
        if (!publishMqttCommand(payload)) {
          set({ commandError: 'No se pudo enviar el comando. Revisa tu conexión e intenta de nuevo.' });
          return false;
        }
        set({ commandError: null });
        logAction(action, details);
        return true;
      };

      return {
        theme: 'dark',
        isConnected: false,
        brokerConnected: false,
        brokerError: null,
        lastTelemetryAt: 0,
        firmwareVersion: null,
        operationMode: 'MANUAL',
        autoEnabled: false,
        pumpActive: false,
        ambientTemp: null,
        ambientHumidity: null,
        dhtOk: true,
        dhtError: false,
        leftSensorErr: false,
        rightSensorErr: false,
        hasSyncedSensorState: false,
        sensorEventVersion: 0,
        wings: {
          left: initialWing('left', 'Ala Izquierda'),
          right: initialWing('right', 'Ala Derecha'),
        },
        history: [],
        lastChartUpdateMs: 0,
        commandError: null,

        toggleTheme: () =>
          set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),

        clearCommandError: () => set({ commandError: null }),

        setBrokerStatus: (connected, error) =>
          set({ brokerConnected: connected, brokerError: connected ? null : error ?? null }),

        markDisconnected: () => set({ isConnected: false, lastTelemetryAt: 0 }),

        checkConnectionTimeout: () => {
          const { isConnected, lastTelemetryAt } = get();
          if (isConnected && Date.now() - lastTelemetryAt > ESP32_OFFLINE_TIMEOUT_MS) {
            set({ isConnected: false });
          }
        },

        setOperationMode: (mode) => {
          const current = get().operationMode;
          if (mode === current) return true;
          const ok = sendCommand({ accion: 'modo', valor: mode }, 'MODE_CHANGE', {
            from: current,
            to: mode,
          });
          if (!ok) return false;
          set((state) => ({
            operationMode: mode,
            autoEnabled: false, // al entrar a AUTO siempre inicia desactivado
            pumpActive: false,
            wings: {
              left: { ...state.wings.left, armed: false, valveOpen: false, remainingSeconds: 0 },
              right: { ...state.wings.right, armed: false, valveOpen: false, remainingSeconds: 0 },
            },
          }));
          return true;
        },

        toggleAutoEnabled: () => {
          const state = get();
          if (state.operationMode !== 'AUTO') return false;
          const nextEnabled = !state.autoEnabled;
          const ok = sendCommand(
            { accion: 'auto_enable', valor: nextEnabled },
            nextEnabled ? 'AUTO_ENABLE' : 'AUTO_DISABLE'
          );
          if (!ok) return false;
          set((s) => ({
            autoEnabled: nextEnabled,
            pumpActive: nextEnabled ? s.pumpActive : false,
            wings: nextEnabled
              ? s.wings
              : {
                  left: { ...s.wings.left, valveOpen: false },
                  right: { ...s.wings.right, valveOpen: false },
                },
          }));
          return true;
        },

        activateValveWithTimer: (wingId, hours, minutes, seconds) => {
          if (get().operationMode !== 'MANUAL') return false;
          const totalSeconds = Math.min(hours * 3600 + minutes * 60 + seconds, MAX_TIMER_SECONDS);
          if (totalSeconds <= 0) return false;

          const ok = sendCommand(
            { accion: 'valve', wing: wingId, open: true, seconds: totalSeconds },
            'VALVE_ARM',
            { wing: wingId, seconds: totalSeconds }
          );
          if (!ok) return false;

          set((s) => ({
            wings: {
              ...s.wings,
              [wingId]: {
                ...s.wings[wingId],
                timerHours: hours,
                timerMinutes: minutes,
                timerSeconds: seconds,
                remainingSeconds: totalSeconds,
                armed: true,
              },
            },
          }));
          return true;
        },

        deactivateValve: (wingId) => {
          if (get().operationMode !== 'MANUAL') return false;
          const ok = sendCommand(
            { accion: 'valve', wing: wingId, open: false, seconds: 0 },
            'VALVE_CLOSE',
            { wing: wingId }
          );
          if (!ok) return false;

          set((s) => {
            const updatedWings = {
              ...s.wings,
              [wingId]: { ...s.wings[wingId], armed: false, valveOpen: false, remainingSeconds: 0 },
            };
            const anyArmed =
              (updatedWings.left.armed && updatedWings.left.remainingSeconds > 0) ||
              (updatedWings.right.armed && updatedWings.right.remainingSeconds > 0);
            return { wings: updatedWings, pumpActive: anyArmed ? s.pumpActive : false };
          });
          return true;
        },

        togglePump: () => {
          const state = get();
          if (state.operationMode !== 'MANUAL') return false;

          const anyArmed =
            (state.wings.left.armed && state.wings.left.remainingSeconds > 0) ||
            (state.wings.right.armed && state.wings.right.remainingSeconds > 0);
          const nextPump = !state.pumpActive;

          if (nextPump && !anyArmed) {
            set({ commandError: 'Configura al menos una electroválvula antes de encender la bomba.' });
            return false;
          }

          const ok = sendCommand({ accion: 'pump', valor: nextPump }, nextPump ? 'PUMP_ON' : 'PUMP_OFF');
          if (!ok) return false;
          set({ pumpActive: nextPump });
          return true;
        },

        updateWingThresholds: (wingId, min, max) => {
          const { min: lo, max: hi, minGap } = THRESHOLD_LIMITS;
          if (
            !Number.isInteger(min) ||
            !Number.isInteger(max) ||
            min < lo ||
            max > hi ||
            max - min < minGap
          ) {
            set({
              commandError: `Umbrales inválidos: mínimo ≥ ${lo}%, máximo ≤ ${hi}% y al menos ${minGap}% de diferencia.`,
            });
            return false;
          }
          const wing = get().wings[wingId];
          const ok = sendCommand(
            { accion: 'thresholds', wing: wingId, min, max },
            'THRESHOLDS_UPDATE',
            {
              wing: wingId,
              from: { min: wing.minMoistureThreshold, max: wing.maxMoistureThreshold },
              to: { min, max },
            }
          );
          if (!ok) return false;
          set((state) => ({
            wings: {
              ...state.wings,
              [wingId]: { ...state.wings[wingId], minMoistureThreshold: min, maxMoistureThreshold: max },
            },
          }));
          return true;
        },

        clearWingFault: (wingId) =>
          sendCommand({ accion: 'clear_faults', wing: wingId }, 'FAULT_RESET', {
            wing: wingId,
            fault: get().wings[wingId].fault,
          }),

        syncFromEsp32: (payload) => {
          const prev = get();
          const rawAmbientTemp = toNullableNum(payload?.ambientTemp);
          const rawAmbientHumidity = toNullableNum(payload?.ambientHumidity);

          const nextDhtError =
            typeof payload?.dhtError === 'boolean'
              ? payload.dhtError
              : typeof payload?.dhtOk === 'boolean'
              ? !payload.dhtOk
              : rawAmbientTemp === null;

          const nextLeftSensorErr =
            typeof payload?.leftSensorErr === 'boolean'
              ? payload.leftSensorErr
              : typeof payload?.leftSensorOk === 'boolean'
              ? !payload.leftSensorOk
              : false;

          const nextRightSensorErr =
            typeof payload?.rightSensorErr === 'boolean'
              ? payload.rightSensorErr
              : typeof payload?.rightSensorOk === 'boolean'
              ? !payload.rightSensorOk
              : false;

          const ambientTemp = nextDhtError ? null : rawAmbientTemp;
          const ambientHumidity = nextDhtError ? null : rawAmbientHumidity;
          const leftMoisture = nextLeftSensorErr
            ? 0
            : toNum(payload?.leftMoisture, prev.wings.left.soilMoisture);
          const rightMoisture = nextRightSensorErr
            ? 0
            : toNum(payload?.rightMoisture, prev.wings.right.soilMoisture);

          // Respaldo de registro de cambios de estado de sensores (flanco false->true o true->false)
          if (prev.hasSyncedSensorState) {
            const bumpVersion = () =>
              set((s) => ({ sensorEventVersion: s.sensorEventVersion + 1 }));

            if (nextDhtError !== prev.dhtError) {
              scheduleBackupSensorEvent('dht11', nextDhtError, {}, bumpVersion);
            }
            if (nextLeftSensorErr !== prev.leftSensorErr) {
              scheduleBackupSensorEvent(
                'soil_left',
                nextLeftSensorErr,
                payload?.leftRaw !== undefined ? { raw: payload.leftRaw } : {},
                bumpVersion
              );
            }
            if (nextRightSensorErr !== prev.rightSensorErr) {
              scheduleBackupSensorEvent(
                'soil_right',
                nextRightSensorErr,
                payload?.rightRaw !== undefined ? { raw: payload.rightRaw } : {},
                bumpVersion
              );
            }
          }

          set((state) => {
            const nowMs = Date.now();
            let nextHistory = state.history;
            let nextChartMs = state.lastChartUpdateMs;
            if (state.history.length === 0 || nowMs - state.lastChartUpdateMs >= HISTORY_INTERVAL_MS) {
              nextHistory = [
                ...state.history.slice(-(HISTORY_POINTS - 1)),
                {
                  timestamp: timeLabel(new Date()),
                  ambientTemp,
                  ambientHumidity,
                  leftMoisture: nextLeftSensorErr ? null : leftMoisture,
                  rightMoisture: nextRightSensorErr ? null : rightMoisture,
                },
              ];
              nextChartMs = nowMs;
            }

            const syncWing = (prefix: 'left' | 'right', w: WingState): WingState => {
              const p = payload as unknown as Record<string, unknown>;
              const valveOpen = Boolean(p[`${prefix}Valve`] ?? w.valveOpen);
              const sensorErr = prefix === 'left' ? nextLeftSensorErr : nextRightSensorErr;
              return {
                ...w,
                soilMoisture: prefix === 'left' ? leftMoisture : rightMoisture,
                rawAdc: toNullableNum(p[`${prefix}Raw`]),
                sensorOk: !sensorErr,
                // Firmware 1.x no envía "Armed": su "Valve" significaba "armada"
                armed: Boolean(p[`${prefix}Armed`] ?? valveOpen),
                valveOpen,
                remainingSeconds: toNum(p[`${prefix}Remaining`], w.remainingSeconds),
                minMoistureThreshold: toNum(p[`${prefix}Min`], w.minMoistureThreshold),
                maxMoistureThreshold: toNum(p[`${prefix}Max`], w.maxMoistureThreshold),
                autoState: toAutoState(p[`${prefix}AutoState`], w.autoState),
                fault: toFault(p[`${prefix}Fault`]),
              };
            };

            return {
              isConnected: true,
              lastTelemetryAt: nowMs,
              firmwareVersion: typeof payload?.fw === 'string' ? payload.fw : state.firmwareVersion,
              operationMode:
                payload?.modo === 'AUTO' || payload?.modo === 'MANUAL'
                  ? payload.modo
                  : state.operationMode,
              autoEnabled:
                typeof payload?.autoEnabled === 'boolean' ? payload.autoEnabled : state.autoEnabled,
              ambientTemp,
              ambientHumidity,
              dhtOk: !nextDhtError,
              dhtError: nextDhtError,
              leftSensorErr: nextLeftSensorErr,
              rightSensorErr: nextRightSensorErr,
              hasSyncedSensorState: true,
              pumpActive: Boolean(payload?.pump ?? state.pumpActive),
              history: nextHistory,
              lastChartUpdateMs: nextChartMs,
              wings: {
                left: syncWing('left', state.wings.left),
                right: syncWing('right', state.wings.right),
              },
            };
          });
        },
      };
    },
    {
      name: 'invernadero-preferencias',
      storage: persistStorage,
      partialize: (state) => ({ theme: state.theme }),
    }
  )
);
