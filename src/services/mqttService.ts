// src/services/mqttService.ts
import Paho from 'paho-mqtt';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ENV, MQTT_CLIENT_PREFIX } from '../config/platform';
import { Esp32StatusPayload } from '../types/iot.types';

export interface MqttConnectionConfig {
  host: string;
  port: number;
  path: string;
  useSSL: boolean;
  username?: string;
  password?: string;
  deviceId: string;
}

export interface MqttHandlers {
  onTelemetry: (data: Esp32StatusPayload) => void;
  onEsp32Offline: () => void;
  onBrokerStatus: (connected: boolean, error?: string) => void;
}

const FALLBACK_CONFIG: MqttConnectionConfig = {
  host: ENV.mqttHost,
  port: ENV.mqttPort,
  path: ENV.mqttPath,
  useSSL: true,
  deviceId: ENV.deviceId,
};

const RETRY_DELAY_MS = 5000;

let client: Paho.Client | null = null;
let activeConfig: MqttConnectionConfig = FALLBACK_CONFIG;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let sessionId = 0; // invalida conexiones viejas tras disconnectMqtt()

const topics = (deviceId: string) => ({
  estado: `invernadero/${deviceId}/estado`,
  comando: `invernadero/${deviceId}/comando`,
  online: `invernadero/${deviceId}/online`,
});

/** Id del invernadero activo (también se usa para consultar el historial climático) */
export const getActiveDeviceId = (): string => activeConfig.deviceId;

/**
 * Pide las credenciales MQTT a la Edge Function `mqtt-config`.
 * Solo responde a usuarios autenticados y activos, así las credenciales del broker
 * no viajan dentro del código de la app/web.
 * Si la función no está desplegada (404) se usa la configuración de respaldo.
 */
async function resolveConfig(): Promise<MqttConnectionConfig> {
  try {
    const { data, error } = await supabase.functions.invoke('mqtt-config', { body: {} });
    if (!error && data?.host) {
      return {
        host: String(data.host),
        port: Number(data.port) || 8884,
        path: String(data.path || '/mqtt'),
        useSSL: data.useSSL !== false,
        username: data.username || undefined,
        password: data.password || undefined,
        deviceId: String(data.deviceId || ENV.deviceId),
      };
    }
    if (error instanceof FunctionsHttpError) {
      const status = (error.context as Response | undefined)?.status;
      if (status === 401 || status === 403) {
        throw new Error('Tu cuenta no tiene acceso al control del invernadero.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Tu cuenta')) throw err;
    console.warn('[MQTT] mqtt-config no disponible, usando configuración de respaldo.');
  }
  return FALLBACK_CONFIG;
}

export async function connectMqtt(handlers: MqttHandlers): Promise<void> {
  if (client) return;
  const mySession = ++sessionId;

  let config: MqttConnectionConfig;
  try {
    config = await resolveConfig();
  } catch (err) {
    handlers.onBrokerStatus(false, err instanceof Error ? err.message : String(err));
    return;
  }
  if (mySession !== sessionId) return; // se desconectó mientras resolvíamos

  activeConfig = config;
  const t = topics(config.deviceId);
  const clientId = `${MQTT_CLIENT_PREFIX}_${Math.random().toString(16).slice(2, 10)}`;
  const c = new Paho.Client(config.host, config.port, config.path, clientId);
  client = c;

  c.onConnectionLost = () => {
    if (mySession !== sessionId) return;
    handlers.onBrokerStatus(false, 'Conexión con el broker perdida. Reintentando...');
    handlers.onEsp32Offline();
  };

  // Se ejecuta en la conexión inicial y en cada reconexión automática
  // (paho-mqtt lo soporta, pero @types/paho-mqtt no lo declara)
  (c as unknown as { onConnected: (reconnect: boolean, uri: string) => void }).onConnected = () => {
    if (mySession !== sessionId) return;
    c.subscribe(t.estado, { qos: 0 });
    c.subscribe(t.online, { qos: 1 });
    handlers.onBrokerStatus(true);
  };

  c.onMessageArrived = (message: Paho.Message) => {
    if (mySession !== sessionId) return;
    if (message.destinationName === t.online) {
      if (message.payloadString.trim().toLowerCase() === 'offline') {
        handlers.onEsp32Offline();
      }
      return;
    }
    if (message.destinationName === t.estado) {
      try {
        handlers.onTelemetry(JSON.parse(message.payloadString) as Esp32StatusPayload);
      } catch (error) {
        console.warn('[MQTT] JSON inválido recibido:', error);
      }
    }
  };

  const tryConnect = () => {
    if (mySession !== sessionId) return;
    c.connect({
      useSSL: config.useSSL,
      reconnect: true,
      keepAliveInterval: 20,
      timeout: 8,
      ...(config.username ? { userName: config.username, password: config.password ?? '' } : {}),
      onFailure: (err) => {
        if (mySession !== sessionId) return;
        console.warn('[MQTT] Error de conexión:', err.errorMessage);
        handlers.onBrokerStatus(false, 'No se pudo conectar con el broker MQTT. Reintentando...');
        handlers.onEsp32Offline();
        retryTimer = setTimeout(tryConnect, RETRY_DELAY_MS);
      },
    });
  };

  tryConnect();
}

export function disconnectMqtt() {
  sessionId++;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (client) {
    try {
      if (client.isConnected()) client.disconnect();
    } catch {
      // ignorar
    }
  }
  client = null;
}

/** Publica un comando. Devuelve false si no hay conexión con el broker (nada se envió). */
export function publishMqttCommand(payload: Record<string, unknown>): boolean {
  if (!client || !client.isConnected()) return false;
  try {
    const msg = new Paho.Message(JSON.stringify(payload));
    msg.destinationName = topics(activeConfig.deviceId).comando;
    msg.qos = 1;
    client.send(msg);
    return true;
  } catch (err) {
    console.warn('[MQTT] Error al publicar:', err);
    return false;
  }
}
