// src/config/platform.ts
// Único archivo con diferencias entre la Web (Vite) y la App (Expo).
// El resto de la lógica (store, servicios, tipos) es idéntica en ambos repositorios.
import { createJSONStorage, StateStorage } from 'zustand/middleware';

/** Origen que se guarda en el registro de auditoría */
export const CLIENT_SOURCE: 'app' | 'web' = 'web';

/** Prefijo del clientId MQTT */
export const MQTT_CLIENT_PREFIX = 'web_itsn';

/**
 * Configuración MQTT de respaldo, usada solo si la Edge Function `mqtt-config`
 * no está desplegada. En producción las credenciales llegan desde esa función
 * (únicamente a usuarios con sesión activa) y NO se empaquetan en la web.
 */
export const ENV = {
  mqttHost: import.meta.env.VITE_MQTT_HOST || 'broker.emqx.io',
  mqttPort: Number(import.meta.env.VITE_MQTT_PORT || 8084),
  mqttPath: import.meta.env.VITE_MQTT_PATH || '/mqtt',
  deviceId: import.meta.env.VITE_DEVICE_ID || 'diego_01',
};

/**
 * Almacenamiento persistente para preferencias (tema).
 * Solo escribe cuando el valor cambia: el store se actualiza con cada mensaje
 * de telemetría y no queremos escribir en disco cada segundo.
 */
let lastSaved: string | null = null;
const writeOnChange = (base: StateStorage): StateStorage => ({
  getItem: (name) => base.getItem(name),
  setItem: (name, value) => {
    if (value === lastSaved) return;
    lastSaved = value;
    return base.setItem(name, value);
  },
  removeItem: (name) => base.removeItem(name),
});

export const persistStorage = createJSONStorage(() => writeOnChange(window.localStorage));
