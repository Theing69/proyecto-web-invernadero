// src/App.tsx
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from './store/useAuthStore';
import { useGreenhouseStore } from './store/useGreenhouseStore';
import { PALETTES } from './theme/palette';
import { LoginScreen } from './screens/LoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { MapScreen } from './screens/MapScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { HamburgerMenu } from './components/HamburgerMenu';
import { useMqttGreenhouse } from './hooks/useMqttGreenhouse';

export default function App() {
  const { theme } = useGreenhouseStore();
  const { session, isInitialized, activeScreen, initializeAuth } = useAuthStore();
  const colors = PALETTES[theme];

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  // Conexión MQTT única mientras haya sesión: no se corta al cambiar de pantalla
  useMqttGreenhouse(Boolean(session));

  useEffect(() => {
    document.body.style.backgroundColor = colors.background;
    document.body.style.color = colors.textPrimary;
  }, [colors.background, colors.textPrimary]);

  if (!isInitialized) {
    return (
      <div
        className="min-h-screen w-full flex items-center justify-center"
        style={{ backgroundColor: colors.background }}
      >
        <Loader2
          size={36}
          className="animate-spin"
          style={{ color: colors.primary }}
          aria-label="Cargando aplicación"
        />
      </div>
    );
  }

  // Guardia de ruta: sin sesión activa redirige siempre al Login
  if (!session) {
    return <LoginScreen />;
  }

  return (
    <div
      className="min-h-screen w-full transition-colors duration-200"
      style={{ backgroundColor: colors.background, color: colors.textPrimary }}
    >
      {activeScreen === 'DASHBOARD' && <DashboardScreen />}
      {activeScreen === 'MAP' && <MapScreen />}
      {activeScreen === 'SETTINGS' && <SettingsScreen />}
      <HamburgerMenu />
    </div>
  );
}
