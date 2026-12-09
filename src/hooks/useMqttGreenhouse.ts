// src/hooks/useMqttGreenhouse.ts
// Se monta UNA sola vez a nivel de App (mientras hay sesión), así la conexión MQTT
// no se corta al cambiar de pantalla.
import { useEffect } from 'react';
import { connectMqtt, disconnectMqtt } from '../services/mqttService';
import { useGreenhouseStore } from '../store/useGreenhouseStore';

export const useMqttGreenhouse = (enabled: boolean) => {
  const markDisconnected = useGreenhouseStore((s) => s.markDisconnected);
  const checkConnectionTimeout = useGreenhouseStore((s) => s.checkConnectionTimeout);
  const syncFromEsp32 = useGreenhouseStore((s) => s.syncFromEsp32);
  const setBrokerStatus = useGreenhouseStore((s) => s.setBrokerStatus);

  useEffect(() => {
    if (!enabled) return;

    void connectMqtt({
      onTelemetry: syncFromEsp32,
      onEsp32Offline: markDisconnected,
      onBrokerStatus: setBrokerStatus,
    });

    const watchdog = setInterval(checkConnectionTimeout, 1000);

    return () => {
      clearInterval(watchdog);
      disconnectMqtt();
      markDisconnected();
      setBrokerStatus(false);
    };
  }, [enabled, markDisconnected, checkConnectionTimeout, syncFromEsp32, setBrokerStatus]);
};
