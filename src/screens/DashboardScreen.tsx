// src/screens/DashboardScreen.tsx
import React from 'react';
import { Menu, Sun, Moon, Thermometer, Droplets, AlertCircle, X } from 'lucide-react';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { useAuthStore } from '../store/useAuthStore';
import { PALETTES } from '../theme/palette';
import { TelemetryChart } from '../components/TelemetryChart';
import { ControlPanel } from '../components/ControlPanel';

export const DashboardScreen: React.FC = () => {
  const {
    theme,
    isConnected,
    operationMode,
    autoEnabled,
    pumpActive,
    ambientTemp,
    ambientHumidity,
    dhtError,
    leftSensorErr,
    rightSensorErr,
    brokerConnected,
    brokerError,
    commandError,
    firmwareVersion,
    wings,
    history,
    toggleTheme,
    clearCommandError,
    setOperationMode,
    toggleAutoEnabled,
    togglePump,
    activateValveWithTimer,
    deactivateValve,
    updateWingThresholds,
    clearWingFault,
  } = useGreenhouseStore();

  const { setMenuOpen } = useAuthStore();

  const colors = PALETTES[theme];

  const bothSoilErr = leftSensorErr && rightSensorErr;
  const anySoilErr = leftSensorErr || rightSensorErr;
  const avgSoilMoisture: number | null = bothSoilErr
    ? null
    : leftSensorErr
    ? wings.right.soilMoisture
    : rightSensorErr
    ? wings.left.soilMoisture
    : (wings.left.soilMoisture + wings.right.soilMoisture) / 2;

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
                  : brokerConnected
                  ? 'Estado del sistema: servidor conectado, ESP32 fuera de línea'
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
                {isConnected
                  ? `ESP32 Online · Telemetría MQTT${firmwareVersion ? ` · fw ${firmwareVersion}` : ''}`
                  : brokerConnected
                  ? 'Servidor conectado · ESP32 fuera de línea'
                  : brokerError || 'Sin conexión'}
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
            backgroundColor: dhtError ? `${colors.danger}12` : colors.surface,
            borderColor: dhtError ? colors.danger : colors.border,
          }}
          aria-label={
            dhtError
              ? 'Sensor DHT11 desconectado o con fallo'
              : ambientTemp === null
              ? 'Temperatura ambiental sin lectura'
              : `Temperatura ambiental: ${ambientTemp.toFixed(1)} grados centígrados`
          }
        >
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-medium"
              style={{ color: dhtError ? colors.danger : colors.textSecondary }}
            >
              Temp. Ambiental
            </span>
            {dhtError ? (
              <AlertCircle size={18} color={colors.danger} />
            ) : (
              <Thermometer size={18} color={colors.chartTemp} />
            )}
          </div>
          {dhtError ? (
            <>
              <p
                className="text-sm font-bold mt-2.5 m-0 leading-snug"
                style={{ color: colors.danger }}
                role="alert"
              >
                Sensor desconectado / fallo
              </p>
              <p className="text-xs mt-1 m-0" style={{ color: colors.danger }}>
                DHT11 (Temp. y Humedad)
              </p>
            </>
          ) : (
            <>
              <p
                className="text-[26px] font-bold mt-2 m-0 tabular-nums"
                style={{ color: colors.textPrimary }}
              >
                {ambientTemp === null ? '—' : ambientTemp.toFixed(1)}
                <span
                  className="text-base font-medium"
                  style={{ color: colors.textSecondary }}
                >
                  {' '}
                  °C
                </span>
              </p>
              <p
                className="text-xs mt-1 m-0"
                style={{ color: colors.textSecondary }}
              >
                {`Humedad del aire: ${ambientHumidity === null ? '—' : `${ambientHumidity.toFixed(0)} %`}`}
              </p>
            </>
          )}
        </div>

        <div
          className="p-4 rounded-2xl border"
          style={{
            backgroundColor: bothSoilErr ? `${colors.danger}12` : colors.surface,
            borderColor: anySoilErr ? colors.danger : colors.border,
          }}
          aria-label={
            bothSoilErr
              ? 'Sensores de humedad de suelo desconectados o con fallo'
              : `Humedad promedio del sustrato: ${(avgSoilMoisture ?? 0).toFixed(1)} por ciento`
          }
        >
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-medium"
              style={{ color: bothSoilErr ? colors.danger : colors.textSecondary }}
            >
              Humedad Promedio
            </span>
            {anySoilErr ? (
              <AlertCircle size={18} color={colors.danger} />
            ) : (
              <Droplets size={18} color={colors.primary} />
            )}
          </div>
          {bothSoilErr ? (
            <>
              <p
                className="text-sm font-bold mt-2.5 m-0 leading-snug"
                style={{ color: colors.danger }}
                role="alert"
              >
                Sensor desconectado / fallo
              </p>
              <p className="text-xs mt-1 m-0" style={{ color: colors.danger }}>
                Ambas alas sin lectura válida
              </p>
            </>
          ) : (
            <>
              <p
                className="text-[26px] font-bold mt-2 m-0 tabular-nums"
                style={{ color: colors.textPrimary }}
              >
                {(avgSoilMoisture ?? 0).toFixed(1)}
                <span
                  className="text-base font-medium"
                  style={{ color: colors.textSecondary }}
                >
                  {' '}
                  %
                </span>
              </p>
              <p
                className="text-xs mt-1 m-0"
                style={{ color: anySoilErr ? colors.danger : colors.textSecondary }}
              >
                {leftSensorErr
                  ? 'Sensor desconectado / fallo (Ala Izq.)'
                  : rightSensorErr
                  ? 'Sensor desconectado / fallo (Ala Der.)'
                  : 'Sustrato · ambas alas'}
              </p>
            </>
          )}
        </div>
      </section>

      {/* Gráfica Única con Selector de Ala y Métrica */}
      <TelemetryChart history={history} colors={colors} />

      {/* Aviso cuando un comando no pudo enviarse al ESP32 */}
      {commandError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 border rounded-xl px-3.5 py-3 mb-4"
          style={{ backgroundColor: `${colors.danger}16`, borderColor: colors.danger }}
        >
          <AlertCircle size={20} color={colors.danger} className="shrink-0" />
          <p className="flex-1 text-[13px] font-semibold leading-[18px] m-0" style={{ color: colors.danger }}>
            {commandError}
          </p>
          <button
            type="button"
            onClick={clearCommandError}
            aria-label="Cerrar aviso"
            className="p-1 rounded hover:opacity-70"
          >
            <X size={18} color={colors.danger} />
          </button>
        </div>
      )}

      {/* Panel de Control con Modales de Temporizador, Umbrales y Fallas */}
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
        onDeactivateValve={deactivateValve}
        onUpdateThresholds={updateWingThresholds}
        onClearFault={clearWingFault}
      />
    </main>
  );
};
