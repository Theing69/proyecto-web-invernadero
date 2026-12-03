// src/hooks/useMqttGreenhouse.ts
import { useEffect } from 'react';
import { connectMqtt, disconnectMqtt } from '../services/mqttService';
import { useGreenhouseStore } from '../store/useGreenhouseStore';

export const useMqttGreenhouse = () => {
  const markDisconnected = useGreenhouseStore((s) => s.markDisconnected);
  const checkConnectionTimeout = useGreenhouseStore((s) => s.checkConnectionTimeout);
  const syncFromEsp32 = useGreenhouseStore((s) => s.syncFromEsp32);

  useEffect(() => {
    connectMqtt(markDisconnected, syncFromEsp32);

    const watchdog = window.setInterval(() => {
      checkConnectionTimeout();
    }, 2000);

    return () => {
      window.clearInterval(watchdog);
      disconnectMqtt();
    };
  }, [markDisconnected, checkConnectionTimeout, syncFromEsp32]);
};
