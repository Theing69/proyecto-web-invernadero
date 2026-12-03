// src/services/mqttService.ts
import Paho from 'paho-mqtt';
import { OperationMode } from '../types/iot.types';

export const MQTT_CONFIG = {
  broker: 'broker.emqx.io',
  port: 8084, // Puerto WebSocket seguro (WSS) compatible con navegadores modernos
  path: '/mqtt',
  topicEstado: 'invernadero/diego_01/estado',
  topicComando: 'invernadero/diego_01/comando',
  topicOnline: 'invernadero/diego_01/online', // Tópico LWT del ESP32
};

export interface Esp32StatusPayload {
  modo: OperationMode;
  autoEnabled?: boolean;
  ambientTemp: number;
  ambientHumidity?: number;
  leftMoisture: number;
  rightMoisture: number;
  leftTemp: number;
  rightTemp: number;
  leftValve: boolean;
  rightValve: boolean;
  pump: boolean;
  leftRemaining: number;
  rightRemaining: number;
}

let client: Paho.Client | null = null;

export function connectMqtt(
  onEsp32Offline: () => void,
  onTelemetry: (data: Esp32StatusPayload) => void
) {
  if (client && client.isConnected()) return;

  const clientId = `web_itsn_${Math.random().toString(16).slice(2, 10)}`;
  client = new Paho.Client(
    MQTT_CONFIG.broker,
    MQTT_CONFIG.port,
    MQTT_CONFIG.path,
    clientId
  );

  client.onConnectionLost = () => {
    onEsp32Offline();
  };

  client.onMessageArrived = (message: Paho.Message) => {
    // Si el broker reporta que el ESP32 se desconectó (LWT), marcar offline de inmediato
    if (message.destinationName === MQTT_CONFIG.topicOnline) {
      if (message.payloadString.trim().toLowerCase() === 'offline') {
        onEsp32Offline();
      }
      return;
    }

    if (message.destinationName === MQTT_CONFIG.topicEstado) {
      try {
        const data: Esp32StatusPayload = JSON.parse(message.payloadString);
        onTelemetry(data);
      } catch (error) {
        console.warn('[MQTT] JSON inválido recibido:', error);
      }
    }
  };

  client.connect({
    useSSL: true,
    reconnect: true,
    onSuccess: () => {
      // NO marcamos isConnected=true aquí; esperamos un paquete real del ESP32
      client?.subscribe(MQTT_CONFIG.topicEstado);
      client?.subscribe(MQTT_CONFIG.topicOnline);
    },
    onFailure: (err) => {
      console.warn('[MQTT] Error de conexión:', err.errorMessage);
      onEsp32Offline();
    },
  });
}

export function disconnectMqtt() {
  if (client && client.isConnected()) {
    client.disconnect();
  }
  client = null;
}

export function publishMqttCommand(payload: Record<string, unknown>) {
  if (!client || !client.isConnected()) return;
  const msg = new Paho.Message(JSON.stringify(payload));
  msg.destinationName = MQTT_CONFIG.topicComando;
  client.send(msg);
}
