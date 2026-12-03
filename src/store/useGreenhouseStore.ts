// src/store/useGreenhouseStore.ts
import { create } from 'zustand';
import {
  OperationMode,
  TelemetryHistoryPoint,
  ThemeMode,
  WingId,
  WingState,
} from '../types/iot.types';
import { Esp32StatusPayload, publishMqttCommand } from '../services/mqttService';

const ESP32_OFFLINE_TIMEOUT_MS = 5000; // 5 segundos sin telemetría = Desconectado

interface GreenhouseState {
  theme: ThemeMode;
  isConnected: boolean;
  lastTelemetryAt: number;
  operationMode: OperationMode;
  autoEnabled: boolean;
  pumpActive: boolean;
  ambientTemp: number;
  wings: Record<WingId, WingState>;
  history: TelemetryHistoryPoint[];
  lastChartUpdateMs: number;

  // Acciones
  toggleTheme: () => void;
  markDisconnected: () => void;
  checkConnectionTimeout: () => void;
  setOperationMode: (mode: OperationMode) => void;
  toggleAutoEnabled: () => void;
  togglePump: () => void;
  activateValveWithTimer: (
    wingId: WingId,
    hours: number,
    minutes: number,
    seconds: number
  ) => void;
  resetWingTimer: (wingId: WingId) => void;
  deactivateValve: (wingId: WingId) => void;
  updateWingThresholds: (wingId: WingId, min: number, max: number) => void;
  syncFromEsp32: (payload: Esp32StatusPayload) => void;
}

export const useGreenhouseStore = create<GreenhouseState>((set, get) => ({
  theme: 'dark',
  isConnected: false,
  lastTelemetryAt: 0,
  operationMode: 'MANUAL',
  autoEnabled: false,
  pumpActive: false,
  ambientTemp: 0,
  wings: {
    left: {
      id: 'left',
      name: 'Ala Izquierda',
      soilMoisture: 0,
      temperature: 0,
      valveOpen: false,
      minMoistureThreshold: 40,
      maxMoistureThreshold: 65,
      timerHours: 0,
      timerMinutes: 1,
      timerSeconds: 0,
      remainingSeconds: 0,
    },
    right: {
      id: 'right',
      name: 'Ala Derecha',
      soilMoisture: 0,
      temperature: 0,
      valveOpen: false,
      minMoistureThreshold: 40,
      maxMoistureThreshold: 65,
      timerHours: 0,
      timerMinutes: 1,
      timerSeconds: 0,
      remainingSeconds: 0,
    },
  },
  history: [],
  lastChartUpdateMs: 0,

  toggleTheme: () =>
    set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),

  markDisconnected: () =>
    set({
      isConnected: false,
      lastTelemetryAt: 0,
    }),

  checkConnectionTimeout: () => {
    const { isConnected, lastTelemetryAt } = get();
    if (isConnected && Date.now() - lastTelemetryAt > ESP32_OFFLINE_TIMEOUT_MS) {
      set({ isConnected: false });
    }
  },

  setOperationMode: (mode) => {
    publishMqttCommand({ accion: 'modo', valor: mode });
    set((state) => ({
      operationMode: mode,
      autoEnabled: false, // Al entrar a AUTO siempre inicia desactivado hasta pulsar el botón
      pumpActive: false,
      wings: {
        left: { ...state.wings.left, valveOpen: false, remainingSeconds: 0 },
        right: { ...state.wings.right, valveOpen: false, remainingSeconds: 0 },
      },
    }));
  },

  toggleAutoEnabled: () => {
    const state = get();
    if (state.operationMode !== 'AUTO') return;

    const nextEnabled = !state.autoEnabled;
    publishMqttCommand({ accion: 'auto_enable', valor: nextEnabled });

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
  },

  activateValveWithTimer: (wingId, hours, minutes, seconds) => {
    const state = get();
    if (state.operationMode !== 'MANUAL') return;

    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    if (totalSeconds <= 0) return;

    publishMqttCommand({
      accion: 'valve',
      wing: wingId,
      open: true,
      seconds: totalSeconds,
    });

    set((s) => ({
      wings: {
        ...s.wings,
        [wingId]: {
          ...s.wings[wingId],
          timerHours: hours,
          timerMinutes: minutes,
          timerSeconds: seconds,
          remainingSeconds: totalSeconds,
          valveOpen: true,
        },
      },
    }));
  },

  resetWingTimer: (wingId) => {
    const state = get();
    if (state.operationMode !== 'MANUAL') return;
    const wing = state.wings[wingId];
    const totalConfigured =
      wing.timerHours * 3600 + wing.timerMinutes * 60 + wing.timerSeconds;

    publishMqttCommand({
      accion: 'valve',
      wing: wingId,
      open: totalConfigured > 0,
      seconds: totalConfigured,
    });

    set((s) => ({
      wings: {
        ...s.wings,
        [wingId]: {
          ...s.wings[wingId],
          remainingSeconds: totalConfigured,
          valveOpen: totalConfigured > 0,
        },
      },
    }));
  },

  deactivateValve: (wingId) => {
    const state = get();
    if (state.operationMode !== 'MANUAL') return;

    publishMqttCommand({
      accion: 'valve',
      wing: wingId,
      open: false,
      seconds: 0,
    });

    set((s) => {
      const updatedWings = {
        ...s.wings,
        [wingId]: {
          ...s.wings[wingId],
          valveOpen: false,
          remainingSeconds: 0,
        },
      };
      const anyActive =
        (updatedWings.left.valveOpen && updatedWings.left.remainingSeconds > 0) ||
        (updatedWings.right.valveOpen && updatedWings.right.remainingSeconds > 0);

      return {
        wings: updatedWings,
        pumpActive: anyActive ? s.pumpActive : false,
      };
    });
  },

  togglePump: () => {
    const state = get();
    if (state.operationMode !== 'MANUAL') return;

    const anyActiveValveWithTimer =
      (state.wings.left.valveOpen && state.wings.left.remainingSeconds > 0) ||
      (state.wings.right.valveOpen && state.wings.right.remainingSeconds > 0);

    const nextPump = anyActiveValveWithTimer ? !state.pumpActive : false;
    publishMqttCommand({ accion: 'pump', valor: nextPump });

    set({ pumpActive: nextPump });
  },

  updateWingThresholds: (wingId, min, max) => {
    publishMqttCommand({ accion: 'thresholds', wing: wingId, min, max });
    set((state) => ({
      wings: {
        ...state.wings,
        [wingId]: {
          ...state.wings[wingId],
          minMoistureThreshold: min,
          maxMoistureThreshold: max,
        },
      },
    }));
  },

  syncFromEsp32: (payload) =>
    set((state) => {
      const toNum = (val: unknown, fallback: number) => {
        const n = Number(val);
        return Number.isFinite(n) ? n : fallback;
      };

      const ambientTemp = toNum(payload?.ambientTemp, state.ambientTemp);
      const leftMoisture = toNum(payload?.leftMoisture, state.wings.left.soilMoisture);
      const rightMoisture = toNum(payload?.rightMoisture, state.wings.right.soilMoisture);
      const leftTemp = toNum(payload?.leftTemp, state.wings.left.temperature);
      const rightTemp = toNum(payload?.rightTemp, state.wings.right.temperature);

      const nowMs = Date.now();
      const shouldAppendHistory =
        state.history.length === 0 || nowMs - state.lastChartUpdateMs >= 5000;

      let nextHistory = state.history;
      let nextChartMs = state.lastChartUpdateMs;

      if (shouldAppendHistory) {
        const now = new Date();
        const timeLabel = `${now.getHours().toString().padStart(2, '0')}:${now
          .getMinutes()
          .toString()
          .padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

        nextHistory = [
          ...state.history.slice(-5),
          {
            timestamp: timeLabel,
            ambientTemp,
            leftMoisture,
            rightMoisture,
            leftTemp,
            rightTemp,
          },
        ];
        nextChartMs = nowMs;
      }

      return {
        isConnected: true,
        lastTelemetryAt: nowMs,
        operationMode:
          payload?.modo === 'AUTO' || payload?.modo === 'MANUAL'
            ? payload.modo
            : state.operationMode,
        autoEnabled:
          typeof payload?.autoEnabled === 'boolean'
            ? payload.autoEnabled
            : state.autoEnabled,
        ambientTemp,
        pumpActive: Boolean(payload?.pump ?? state.pumpActive),
        history: nextHistory,
        lastChartUpdateMs: nextChartMs,
        wings: {
          left: {
            ...state.wings.left,
            soilMoisture: leftMoisture,
            temperature: leftTemp,
            valveOpen: Boolean(payload?.leftValve ?? state.wings.left.valveOpen),
            remainingSeconds: toNum(payload?.leftRemaining, state.wings.left.remainingSeconds),
          },
          right: {
            ...state.wings.right,
            soilMoisture: rightMoisture,
            temperature: rightTemp,
            valveOpen: Boolean(payload?.rightValve ?? state.wings.right.valveOpen),
            remainingSeconds: toNum(payload?.rightRemaining, state.wings.right.remainingSeconds),
          },
        },
      };
    }),
}));
