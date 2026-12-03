// src/components/ControlPanel.tsx
import React, { useEffect, useState } from 'react';
import {
  SlidersHorizontal,
  Sprout,
  Hand,
  Power,
  PowerOff,
  StopCircle,
  PauseCircle,
  Waves,
  Droplet,
  Hourglass,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { OperationMode, ThemeColors, WingId, WingState } from '../types/iot.types';
import { AlarmWheelPicker } from './AlarmWheelPicker';

interface ControlPanelProps {
  operationMode: OperationMode;
  autoEnabled: boolean;
  pumpActive: boolean;
  wings: Record<WingId, WingState>;
  colors: ThemeColors;
  onChangeMode: (mode: OperationMode) => void;
  onToggleAutoEnabled: () => void;
  onTogglePump: () => void;
  onActivateValveWithTimer: (
    wingId: WingId,
    hours: number,
    minutes: number,
    seconds: number
  ) => void;
  onResetWingTimer: (wingId: WingId) => void;
  onDeactivateValve: (wingId: WingId) => void;
}

const formatCountdown = (totalSeconds: number): string => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs.toString().padStart(2, '0')}:${mins
    .toString()
    .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
  operationMode,
  autoEnabled,
  pumpActive,
  wings,
  colors,
  onChangeMode,
  onToggleAutoEnabled,
  onTogglePump,
  onActivateValveWithTimer,
  onResetWingTimer,
  onDeactivateValve,
}) => {
  const isManual = operationMode === 'MANUAL';

  const [timerModalWing, setTimerModalWing] = useState<WingId | null>(null);
  const [draftHours, setDraftHours] = useState<number>(0);
  const [draftMinutes, setDraftMinutes] = useState<number>(1);
  const [draftSeconds, setDraftSeconds] = useState<number>(0);
  const [zeroTimeError, setZeroTimeError] = useState<boolean>(false);

  const [showPumpWarningModal, setShowPumpWarningModal] = useState<boolean>(false);

  // Cierre de modales con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (timerModalWing !== null) setTimerModalWing(null);
        if (showPumpWarningModal) setShowPumpWarningModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [timerModalWing, showPumpWarningModal]);

  const anyValveActiveWithTimer =
    (wings.left.valveOpen && wings.left.remainingSeconds > 0) ||
    (wings.right.valveOpen && wings.right.remainingSeconds > 0);

  const handlePumpButtonPress = () => {
    if (!anyValveActiveWithTimer) {
      setShowPumpWarningModal(true);
      return;
    }
    onTogglePump();
  };

  const openTimerConfigModal = (wing: WingState) => {
    setDraftHours(wing.timerHours);
    setDraftMinutes(wing.timerMinutes);
    setDraftSeconds(wing.timerSeconds);
    setZeroTimeError(false);
    setTimerModalWing(wing.id);
  };

  const handleValveButtonPress = (wing: WingState) => {
    if (!isManual) return;

    if (wing.valveOpen) {
      onDeactivateValve(wing.id);
    } else {
      openTimerConfigModal(wing);
    }
  };

  const handleResetAndReconfigure = (wing: WingState) => {
    if (!isManual) return;
    onResetWingTimer(wing.id);
    openTimerConfigModal(wing);
  };

  const handleConfirmTimerModal = () => {
    if (!timerModalWing) return;
    const totalSecs = draftHours * 3600 + draftMinutes * 60 + draftSeconds;
    if (totalSecs <= 0) {
      setZeroTimeError(true);
      return;
    }
    onActivateValveWithTimer(timerModalWing, draftHours, draftMinutes, draftSeconds);
    setTimerModalWing(null);
  };

  const renderWingCard = (wing: WingState) => {
    const statusColor = wing.valveOpen ? colors.success : colors.textSecondary;
    const initialTotalSeconds =
      wing.timerHours * 3600 + wing.timerMinutes * 60 + wing.timerSeconds;
    const hasStartedCounting =
      wing.valveOpen && wing.remainingSeconds < initialTotalSeconds;

    return (
      <article
        key={wing.id}
        className="rounded-2xl p-[22px] border flex flex-col gap-4"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        {/* Cabecera del Ala */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              }}
            >
              <Droplet
                size={20}
                color={wing.valveOpen ? colors.primary : colors.textSecondary}
              />
            </div>
            <div>
              <h3
                className="text-base font-bold leading-snug m-0"
                style={{ color: colors.textPrimary }}
              >
                {wing.name}
              </h3>
              <p
                className="text-xs mt-0.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                Setpoint Auto: {wing.minMoistureThreshold}% – {wing.maxMoistureThreshold}%
              </p>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: wing.valveOpen
                ? `${colors.success}18`
                : colors.surfaceElevated,
              borderColor: wing.valveOpen ? `${colors.success}50` : colors.border,
            }}
            aria-label={`Estado de ${wing.name}: ${
              wing.valveOpen ? 'Válvula activa' : 'Válvula cerrada'
            }`}
          >
            <span
              className="w-[7px] h-[7px] rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <span
              className="text-[11px] font-bold tracking-wide"
              style={{ color: statusColor }}
            >
              {wing.valveOpen ? 'ACTIVA' : 'INACTIVA'}
            </span>
          </div>
        </div>

        {/* Métricas locales */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="p-3.5 rounded-xl border"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
            aria-label={`Humedad del suelo en ${wing.name}: ${wing.soilMoisture.toFixed(
              1
            )} por ciento`}
          >
            <p
              className="text-xs font-medium m-0"
              style={{ color: colors.textSecondary }}
            >
              Humedad del Sustrato
            </p>
            <p
              className="text-2xl font-bold mt-1.5 m-0 tabular-nums"
              style={{ color: colors.textPrimary }}
            >
              {wing.soilMoisture.toFixed(1)}
              <span
                className="text-sm font-semibold"
                style={{ color: colors.primary }}
              >
                {' '}
                %
              </span>
            </p>
          </div>

          <div
            className="p-3.5 rounded-xl border"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
            aria-label={`Temperatura local en ${wing.name}: ${wing.temperature.toFixed(
              1
            )} grados centígrados`}
          >
            <p
              className="text-xs font-medium m-0"
              style={{ color: colors.textSecondary }}
            >
              Temperatura Local
            </p>
            <p
              className="text-2xl font-bold mt-1.5 m-0 tabular-nums"
              style={{ color: colors.textPrimary }}
            >
              {wing.temperature.toFixed(1)}
              <span
                className="text-sm font-semibold"
                style={{ color: colors.chartTemp }}
              >
                {' '}
                °C
              </span>
            </p>
          </div>
        </div>

        {/* Estado del Temporizador y Botones */}
        <div
          className="pt-3.5 border-t flex flex-col gap-3 mt-auto"
          style={{ borderTopColor: colors.border }}
        >
          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <p
              className="text-[13px] leading-relaxed flex-1 m-0"
              style={{ color: colors.textSecondary }}
            >
              {!isManual
                ? autoEnabled
                  ? 'Riego automático activo — Regulado por histéresis en el ESP32.'
                  : 'Riego automático en espera — Actívalo arriba para habilitar las válvulas.'
                : !wing.valveOpen
                ? 'Configura un temporizador para habilitar el riego en esta ala.'
                : pumpActive
                ? 'Riego activo — El temporizador está descontando.'
                : hasStartedCounting
                ? 'Temporizador en pausa — Enciende la bomba para reanudar.'
                : 'Tiempo preparado — Enciende la bomba para iniciar el conteo.'}
            </p>

            {isManual && wing.valveOpen && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border shrink-0"
                style={{
                  backgroundColor: pumpActive
                    ? `${colors.success}15`
                    : `${colors.warning}15`,
                  borderColor: pumpActive ? colors.success : colors.warning,
                }}
                aria-label={`Tiempo restante: ${formatCountdown(
                  wing.remainingSeconds
                )}`}
              >
                {pumpActive ? (
                  <Hourglass size={15} color={colors.success} />
                ) : (
                  <PauseCircle size={15} color={colors.warning} />
                )}
                <span
                  className="text-[13px] font-bold tabular-nums"
                  style={{ color: pumpActive ? colors.success : colors.warning }}
                >
                  {formatCountdown(wing.remainingSeconds)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!isManual}
              onClick={() => handleValveButtonPress(wing)}
              className="flex-1 min-h-12 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-opacity hover:opacity-90"
              style={{
                backgroundColor: !isManual
                  ? colors.surfaceElevated
                  : wing.valveOpen
                  ? colors.danger
                  : colors.primary,
                border: !isManual ? `1px solid ${colors.border}` : '1px solid transparent',
                opacity: !isManual ? 0.6 : 1,
                color: !isManual ? colors.textSecondary : '#FFFFFF',
              }}
              aria-label={
                !isManual
                  ? `${wing.name} en modo automático`
                  : wing.valveOpen
                  ? `Apagar electroválvula de ${wing.name}`
                  : `Configurar y encender electroválvula de ${wing.name}`
              }
            >
              {wing.valveOpen ? (
                <PowerOff
                  size={18}
                  color={!isManual ? colors.textSecondary : '#FFFFFF'}
                />
              ) : (
                <Power
                  size={18}
                  color={!isManual ? colors.textSecondary : '#FFFFFF'}
                />
              )}
              <span>
                {!isManual
                  ? autoEnabled
                    ? 'Gestionado en Automático'
                    : 'Automático en Espera'
                  : wing.valveOpen
                  ? 'Apagar Válvula'
                  : 'Encender Electroválvula'}
              </span>
            </button>

            {isManual && wing.valveOpen && (
              <button
                type="button"
                onClick={() => handleResetAndReconfigure(wing)}
                className="min-h-12 flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl border font-semibold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
                aria-label={`Reiniciar y volver a configurar el tiempo de ${wing.name}`}
              >
                <RotateCcw size={17} color={colors.textPrimary} />
                <span>Reiniciar</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Selector Global de Modo: Automático vs Manual */}
      <section
        className="rounded-2xl p-[22px] border flex flex-col gap-4"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
          >
            <SlidersHorizontal size={20} color={colors.primary} />
          </div>
          <div className="flex-1">
            <h2
              className="text-base font-bold leading-snug m-0"
              style={{ color: colors.textPrimary }}
            >
              Régimen de Operación
            </h2>
            <p
              className="text-[13px] mt-0.5 m-0"
              style={{ color: colors.textSecondary }}
            >
              {operationMode === 'AUTO'
                ? 'Activa o desactiva el riego automático desde el botón inferior.'
                : 'Control directo por temporizador para cada electroválvula y bomba.'}
            </p>
          </div>
        </div>

        <div
          className="flex rounded-xl p-1 border gap-1"
          style={{
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          }}
          role="radiogroup"
          aria-label="Modo de operación"
        >
          <button
            type="button"
            role="radio"
            aria-checked={operationMode === 'AUTO'}
            aria-label="Modo Automático"
            onClick={() => onChangeMode('AUTO')}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 rounded-lg font-bold text-sm transition-colors"
            style={{
              backgroundColor:
                operationMode === 'AUTO' ? colors.primary : 'transparent',
              color:
                operationMode === 'AUTO' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            <Sprout
              size={17}
              color={operationMode === 'AUTO' ? '#FFFFFF' : colors.textSecondary}
            />
            <span>Automático</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={operationMode === 'MANUAL'}
            aria-label="Modo Manual"
            onClick={() => onChangeMode('MANUAL')}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 rounded-lg font-bold text-sm transition-colors"
            style={{
              backgroundColor:
                operationMode === 'MANUAL' ? colors.primary : 'transparent',
              color:
                operationMode === 'MANUAL' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            <Hand
              size={17}
              color={operationMode === 'MANUAL' ? '#FFFFFF' : colors.textSecondary}
            />
            <span>Manual</span>
          </button>
        </div>
      </section>

      {/* Control de Activación de Riego Automático (Exclusivo en Modo Automático) */}
      {!isManual && (
        <section
          className="rounded-2xl p-[22px] border flex flex-col gap-4"
          style={{
            backgroundColor: colors.surface,
            borderColor: autoEnabled ? colors.success : colors.border,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: autoEnabled
                  ? `${colors.success}18`
                  : colors.surfaceElevated,
                borderColor: autoEnabled ? `${colors.success}50` : colors.border,
              }}
            >
              <Sprout
                size={24}
                color={autoEnabled ? colors.success : colors.primary}
              />
            </div>
            <div className="flex-1">
              <h2
                className="text-base font-bold m-0"
                style={{ color: colors.textPrimary }}
              >
                Riego Automático
              </h2>
              <p
                className="text-[13px] mt-0.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                {autoEnabled
                  ? 'Activo — El ESP32 controla válvulas y bomba según humedad.'
                  : 'Desactivado — Presiona el botón para habilitar el riego automático.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAutoEnabled}
            className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl py-3 px-4 font-bold text-sm text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: autoEnabled ? colors.danger : colors.primary,
            }}
            aria-label={
              autoEnabled
                ? 'Desactivar riego automático'
                : 'Activar riego automático'
            }
          >
            {autoEnabled ? (
              <StopCircle size={19} color="#FFFFFF" />
            ) : (
              <Power size={19} color="#FFFFFF" />
            )}
            <span>
              {autoEnabled
                ? 'Desactivar Riego Automático'
                : 'Activar Riego Automático'}
            </span>
          </button>
        </section>
      )}

      {/* Bomba Principal (Exclusivo en Modo Manual) */}
      {isManual && (
        <section
          className="rounded-2xl p-[22px] border flex flex-col gap-4"
          style={{
            backgroundColor: colors.surface,
            borderColor: pumpActive ? colors.success : colors.border,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: pumpActive
                  ? `${colors.success}18`
                  : colors.surfaceElevated,
                borderColor: pumpActive ? `${colors.success}50` : colors.border,
              }}
            >
              <Waves
                size={24}
                color={pumpActive ? colors.success : colors.primary}
              />
            </div>
            <div className="flex-1">
              <h2
                className="text-base font-bold m-0"
                style={{ color: colors.textPrimary }}
              >
                Bomba Principal de Riego
              </h2>
              <p
                className="text-[13px] mt-0.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                {pumpActive
                  ? 'Impulsando caudal — Los temporizadores están en marcha.'
                  : anyValveActiveWithTimer
                  ? 'Bomba en pausa — Presiona para iniciar o reanudar el conteo.'
                  : 'Configura al menos una electroválvula antes de activar el caudal.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePumpButtonPress}
            className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl py-3 px-4 font-bold text-sm text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: pumpActive ? colors.danger : colors.primary,
            }}
            aria-label={
              pumpActive
                ? 'Apagar bomba y pausar contadores'
                : 'Encender bomba e iniciar contadores'
            }
          >
            {pumpActive ? (
              <PauseCircle size={19} color="#FFFFFF" />
            ) : (
              <Power size={19} color="#FFFFFF" />
            )}
            <span>
              {pumpActive
                ? 'Apagar Bomba (Pausar Contadores)'
                : 'Encender Bomba'}
            </span>
          </button>
        </section>
      )}

      {/* Tarjetas por Ala (Responsive: 1 columna en móvil, 2 en escritorio) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderWingCard(wings.left)}
        {renderWingCard(wings.right)}
      </div>

      {/* MODAL 1: Configurar Tiempo con Scroll (Horas, Minutos, Segundos) */}
      {timerModalWing !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => setTimerModalWing(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-2xl border p-[22px] flex flex-col gap-4 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Configurar temporizador de riego"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p
                className="text-[11px] font-bold tracking-widest m-0"
                style={{ color: colors.primary }}
              >
                TEMPORIZADOR DE RIEGO
              </p>
              <h3
                className="text-xl font-bold mt-1 m-0"
                style={{ color: colors.textPrimary }}
              >
                {wings[timerModalWing].name}
              </h3>
              <p
                className="text-[13px] leading-relaxed mt-1 m-0"
                style={{ color: colors.textSecondary }}
              >
                El conteo comenzará únicamente cuando enciendas la bomba principal.
              </p>
            </div>

            <AlarmWheelPicker
              hours={draftHours}
              minutes={draftMinutes}
              seconds={draftSeconds}
              colors={colors}
              onChange={(h, m, s) => {
                setDraftHours(h);
                setDraftMinutes(m);
                setDraftSeconds(s);
                if (h * 3600 + m * 60 + s > 0) setZeroTimeError(false);
              }}
            />

            {zeroTimeError && (
              <p
                className="text-[13px] font-semibold text-center m-0"
                style={{ color: colors.danger }}
                role="alert"
              >
                Selecciona una duración mayor a 00:00:00
              </p>
            )}

            <div className="flex gap-3 mt-1">
              <button
                type="button"
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
                onClick={() => setTimerModalWing(null)}
                aria-label="Cancelar configuración de tiempo"
              >
                Cancelar
              </button>

              <button
                type="button"
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: colors.primary }}
                onClick={handleConfirmTimerModal}
                aria-label="Confirmar tiempo seleccionado"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Ventana emergente cuando no hay válvulas configuradas */}
      {showPumpWarningModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => setShowPumpWarningModal(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-2xl border p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${colors.primary}18` }}
            >
              <AlertCircle size={28} color={colors.primary} />
            </div>

            <p
              className="text-[15px] font-semibold leading-relaxed m-0"
              style={{ color: colors.textPrimary }}
            >
              Debes configurar al menos una electroválvula antes de encender la bomba.
            </p>

            <button
              type="button"
              className="w-full min-h-12 rounded-xl font-bold text-sm text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: colors.primary }}
              onClick={() => setShowPumpWarningModal(false)}
              aria-label="Entendido, cerrar aviso"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
