// src/screens/DashboardScreen.tsx
import React from 'react';
import { Menu, Sun, Moon, Thermometer, Droplets } from 'lucide-react';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { useAuthStore } from '../store/useAuthStore';
import { PALETTES } from '../theme/palette';
import { TelemetryChart } from '../components/TelemetryChart';
import { ControlPanel } from '../components/ControlPanel';
import { useMqttGreenhouse } from '../hooks/useMqttGreenhouse';

export const DashboardScreen: React.FC = () => {
  const {
    theme,
    isConnected,
    operationMode,
    autoEnabled,
    pumpActive,
    ambientTemp,
    wings,
    history,
    toggleTheme,
    setOperationMode,
    toggleAutoEnabled,
    togglePump,
    activateValveWithTimer,
    resetWingTimer,
    deactivateValve,
  } = useGreenhouseStore();

  const { setMenuOpen } = useAuthStore();

  // Conexión MQTT en tiempo real con el ESP32-S3
  useMqttGreenhouse();

  const colors = PALETTES[theme];

  const avgSoilMoisture =
    (wings.left.soilMoisture + wings.right.soilMoisture) / 2;

  return (
    <main className="w-full max-w-5xl mx-auto px-[18px] pt-5 pb-12">
      {/* Encabezado Estilo Editorial */}
      <header className="flex items-center justify-between mb-[22px] gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú principal y perfil de usuario"
          >
            <Menu size={22} color={colors.textPrimary} />
          </button>

          <div className="flex-1 min-w-0 pr-3">
            <p
              className="text-[11px] font-bold tracking-widest mb-1 m-0"
              style={{ color: colors.primary }}
            >
              MONITOREO AGRÍCOLA IOT
            </p>
            <h1
              className="text-[26px] font-bold tracking-tight leading-8 m-0 truncate"
              style={{ color: colors.textPrimary }}
            >
              Invernadero ITSN
            </h1>
            <div
              className="flex items-center mt-1.5 gap-[7px]"
              aria-label={
                isConnected
                  ? 'Estado del sistema: ESP32 en línea y MQTT activo'
                  : 'Estado del sistema: Sin conexión'
              }
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: isConnected ? colors.success : colors.danger,
                }}
              />
              <span
                className="text-[13px] leading-[18px]"
                style={{ color: colors.textSecondary }}
              >
                {isConnected ? 'ESP32 Online · Telemetría MQTT' : 'Sin conexión'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-opacity hover:opacity-80"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
          onClick={toggleTheme}
          aria-label={
            theme === 'dark'
              ? 'Cambiar a modo claro cálido'
              : 'Cambiar a modo oscuro cálido'
          }
          title={
            theme === 'dark'
              ? 'Cambiar a modo claro cálido'
              : 'Cambiar a modo oscuro cálido'
          }
        >
          {theme === 'dark' ? (
            <Sun size={22} color={colors.primary} />
          ) : (
            <Moon size={22} color={colors.primary} />
          )}
        </button>
      </header>

      {/* Resumen Rápido de KPIs Globales */}
      <section className="grid grid-cols-2 gap-3 mb-4" aria-label="Indicadores globales">
        <div
          className="p-4 rounded-2xl border"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
          aria-label={`Temperatura ambiental: ${ambientTemp.toFixed(
            1
          )} grados centígrados`}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-medium"
              style={{ color: colors.textSecondary }}
            >
              Temp. Ambiental
            </span>
            <Thermometer size={18} color={colors.chartTemp} />
          </div>
          <p
            className="text-[26px] font-bold mt-2 m-0 tabular-nums"
            style={{ color: colors.textPrimary }}
          >
            {ambientTemp.toFixed(1)}
            <span
              className="text-base font-medium"
              style={{ color: colors.textSecondary }}
            >
              {' '}
              °C
            </span>
          </p>
        </div>

        <div
          className="p-4 rounded-2xl border"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
          aria-label={`Humedad promedio del sustrato: ${avgSoilMoisture.toFixed(
            1
          )} por ciento`}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-medium"
              style={{ color: colors.textSecondary }}
            >
              Humedad Promedio
            </span>
            <Droplets size={18} color={colors.primary} />
          </div>
          <p
            className="text-[26px] font-bold mt-2 m-0 tabular-nums"
            style={{ color: colors.textPrimary }}
          >
            {avgSoilMoisture.toFixed(1)}
            <span
              className="text-base font-medium"
              style={{ color: colors.textSecondary }}
            >
              {' '}
              %
            </span>
          </p>
        </div>
      </section>

      {/* Gráfica Única con Selector de Ala y Métrica */}
      <TelemetryChart history={history} colors={colors} />

      {/* Panel de Control con Modales de Temporizador, Pausa y Reinicio */}
      <ControlPanel
        operationMode={operationMode}
        autoEnabled={autoEnabled}
        pumpActive={pumpActive}
        wings={wings}
        colors={colors}
        onChangeMode={setOperationMode}
        onToggleAutoEnabled={toggleAutoEnabled}
        onTogglePump={togglePump}
        onActivateValveWithTimer={activateValveWithTimer}
        onResetWingTimer={resetWingTimer}
        onDeactivateValve={deactivateValve}
      />
    </main>
  );
};
