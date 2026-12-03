// src/screens/LoginScreen.tsx
import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Sprout,
  AlertCircle,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { PALETTES } from '../theme/palette';

export const LoginScreen: React.FC = () => {
  const { theme, toggleTheme } = useGreenhouseStore();
  const { signInWithPassword, isLoadingAuth, authError, clearAuthError } =
    useAuthStore();

  const colors = PALETTES[theme];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(
    null
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setLocalValidationError(null);

    if (!email.trim() || !password) {
      setLocalValidationError(
        'Por favor ingresa tu correo institucional y contraseña.'
      );
      return;
    }

    await signInWithPassword(email, password);
  };

  const displayedError = localValidationError || authError;

  return (
    <main
      className="min-h-screen w-full flex flex-col items-center justify-center p-5 transition-colors duration-200"
      style={{ backgroundColor: colors.background }}
    >
      {/* Barra superior minimalista con selector de tema */}
      <div className="w-full max-w-[420px] flex justify-end mb-3.5">
        <button
          type="button"
          className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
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
        >
          {theme === 'dark' ? (
            <Sun size={22} color={colors.primary} />
          ) : (
            <Moon size={22} color={colors.primary} />
          )}
        </button>
      </div>

      {/* Tarjeta Central */}
      <section
        className="w-full max-w-[420px] rounded-2xl border p-[26px] flex flex-col gap-[18px] shadow-sm"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        {/* Identidad del Proyecto */}
        <header className="flex flex-col items-center text-center mb-1">
          <div
            className="w-14 h-14 rounded-xl border flex items-center justify-center mb-3.5"
            style={{
              backgroundColor: `${colors.primary}18`,
              borderColor: `${colors.primary}45`,
            }}
          >
            <Sprout size={28} color={colors.primary} />
          </div>
          <p
            className="text-[11px] font-bold tracking-widest mb-1 m-0"
            style={{ color: colors.primary }}
          >
            SISTEMA DE MONITOREO Y CONTROL IOT
          </p>
          <h1
            className="text-[26px] font-bold leading-8 m-0"
            style={{ color: colors.textPrimary }}
          >
            Invernadero ITSN
          </h1>
          <p
            className="text-[13px] leading-5 mt-1.5 m-0"
            style={{ color: colors.textSecondary }}
          >
            Ingresa con tus credenciales asignadas por el Administrador del sistema.
          </p>
        </header>

        {/* Alerta de Error de Autenticación */}
        {displayedError && (
          <div
            className="flex items-center p-3 rounded-xl border gap-2.5"
            style={{
              backgroundColor: `${colors.danger}15`,
              borderColor: colors.danger,
            }}
            role="alert"
            aria-live="assertive"
          >
            <AlertCircle size={20} color={colors.danger} className="shrink-0" />
            <p
              className="flex-1 text-[13px] font-semibold leading-[18px] m-0"
              style={{ color: colors.danger }}
            >
              {displayedError}
            </p>
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-[18px]">
          {/* Campo: Correo Electrónico */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="login-email"
              className="text-[13px] font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Correo electrónico
            </label>
            <div
              className="min-h-12 flex items-center rounded-xl border px-3.5 gap-2.5 focus-within:ring-2"
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              }}
            >
              <Mail size={20} color={colors.textSecondary} className="shrink-0" />
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (displayedError) {
                    clearAuthError();
                    setLocalValidationError(null);
                  }
                }}
                placeholder="operador@itsn.edu.mx"
                autoComplete="email"
                autoCapitalize="none"
                disabled={isLoadingAuth}
                className="flex-1 bg-transparent border-0 outline-none text-[15px] py-3"
                style={{ color: colors.textPrimary }}
              />
            </div>
          </div>

          {/* Campo: Contraseña */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="login-password"
              className="text-[13px] font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Contraseña
            </label>
            <div
              className="min-h-12 flex items-center rounded-xl border pl-3.5 pr-1.5 gap-2.5 focus-within:ring-2"
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              }}
            >
              <Lock size={20} color={colors.textSecondary} className="shrink-0" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (displayedError) {
                    clearAuthError();
                    setLocalValidationError(null);
                  }
                }}
                placeholder="••••••••"
                autoComplete="current-password"
                disabled={isLoadingAuth}
                className="flex-1 bg-transparent border-0 outline-none text-[15px] py-3"
                style={{ color: colors.textPrimary }}
              />
              <button
                type="button"
                className="w-11 h-11 flex items-center justify-center rounded-lg transition-opacity hover:opacity-80"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
              >
                {showPassword ? (
                  <EyeOff size={20} color={colors.textSecondary} />
                ) : (
                  <Eye size={20} color={colors.textSecondary} />
                )}
              </button>
            </div>
          </div>

          {/* Botón Principal de Inicio de Sesión */}
          <button
            type="submit"
            disabled={isLoadingAuth}
            className="min-h-12 flex items-center justify-center rounded-xl py-3.5 mt-1 gap-2 font-bold text-[15px] text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: colors.primary,
              opacity: isLoadingAuth ? 0.7 : 1,
            }}
            aria-label="Iniciar sesión en Invernadero ITSN"
          >
            {isLoadingAuth ? (
              <Loader2 size={20} className="animate-spin" color="#FFFFFF" />
            ) : (
              <>
                <LogIn size={19} color="#FFFFFF" />
                <span>Iniciar Sesión</span>
              </>
            )}
          </button>
        </form>

        {/* Nota de Acceso Restringido */}
        <div
          className="flex items-center p-3 rounded-xl border gap-2.5 mt-1"
          style={{
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          }}
        >
          <ShieldAlert
            size={18}
            color={colors.textSecondary}
            className="shrink-0"
          />
          <p
            className="flex-1 text-xs leading-[17px] m-0"
            style={{ color: colors.textSecondary }}
          >
            Acceso privado sin registro público. Si requieres una cuenta,
            solicítala al Administrador del invernadero.
          </p>
        </div>
      </section>
    </main>
  );
};
