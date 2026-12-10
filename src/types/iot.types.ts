// src/types/iot.types.ts
export type WingId = 'left' | 'right';
export type OperationMode = 'AUTO' | 'MANUAL';
export type ThemeMode = 'dark' | 'light';

/** Estado del ciclo automático de un ala, reportado por el ESP32 */
export type AutoState = 'idle' | 'watering' | 'soaking' | 'fault';

/** Falla detectada por el ESP32 en un ala ('' = sin falla) */
export type WingFault = '' | 'sensor' | 'no_response';

export interface WingState {
  id: WingId;
  name: string;
  soilMoisture: number;         // Humedad actual del sustrato (%)
  rawAdc: number | null;        // Lectura ADC cruda (útil para calibrar)
  sensorOk: boolean;            // false si el sensor parece dañado/desconectado
  armed: boolean;               // MANUAL: válvula preparada con temporizador
  valveOpen: boolean;           // Relé de la electroválvula energizado (agua fluyendo)
  minMoistureThreshold: number; // Setpoint mínimo para disparo en modo AUTO (%)
  maxMoistureThreshold: number; // Setpoint máximo para corte en modo AUTO (%)
  autoState: AutoState;
  fault: WingFault;
  timerHours: number;           // Horas seleccionadas (0 - 23)
  timerMinutes: number;         // Minutos seleccionados (0 - 59)
  timerSeconds: number;         // Segundos seleccionados (0 - 59)
  remainingSeconds: number;     // Cuenta regresiva activa en segundos
}

export interface TelemetryHistoryPoint {
  timestamp: string;
  ambientTemp: number | null;
  ambientHumidity: number | null;
  leftMoisture: number | null;
  rightMoisture: number | null;
}

/** Mensaje de estado publicado por el ESP32 en invernadero/<id>/estado (firmware 2.x) */
export interface Esp32StatusPayload {
  fw?: string;
  uptime?: number;
  rssi?: number;
  modo: OperationMode;
  autoEnabled?: boolean;
  pump: boolean;
  dhtOk?: boolean;
  dhtError?: boolean;
  ambientTemp: number | null;
  ambientHumidity?: number | null;
  leftMoisture: number;
  rightMoisture: number;
  leftRaw?: number;
  rightRaw?: number;
  leftSensorOk?: boolean;
  rightSensorOk?: boolean;
  leftSensorErr?: boolean;
  rightSensorErr?: boolean;
  leftArmed?: boolean;
  rightArmed?: boolean;
  leftValve: boolean;
  rightValve: boolean;
  leftRemaining: number;
  rightRemaining: number;
  leftMin?: number;
  leftMax?: number;
  rightMin?: number;
  rightMax?: number;
  leftAutoState?: AutoState;
  rightAutoState?: AutoState;
  leftFault?: WingFault;
  rightFault?: WingFault;
}

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  primary: string;
  success: string;
  warning: string;
  danger: string;
  chartTemp: string;
  chartMoistureLeft: string;
  chartMoistureRight: string;
}
