// src/components/HamburgerMenu.tsx
import React, { useEffect } from 'react';
import {
  Sprout,
  X,
  ShieldCheck,
  UserCheck,
  LayoutDashboard,
  MapPin,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { PALETTES } from '../theme/palette';
import { ActiveScreen } from '../types/auth.types';

export const HamburgerMenu: React.FC = () => {
  const { theme } = useGreenhouseStore();
  const {
    profile,
    activeScreen,
    isMenuOpen,
    setMenuOpen,
    setActiveScreen,
    signOut,
  } = useAuthStore();

  const colors = PALETTES[theme];
  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen, setMenuOpen]);

  if (!isMenuOpen) return null;

  const handleNavigate = (screen: ActiveScreen) => {
    setActiveScreen(screen);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex"
      style={{ backgroundColor: 'rgba(18, 18, 17, 0.55)' }}
      role="presentation"
    >
      {/* Panel Lateral Izquierdo */}
      <aside
        className="w-[82%] max-w-[330px] h-full flex flex-col justify-between px-[18px] pt-[22px] pb-6 border-r shadow-xl"
        style={{
          backgroundColor: colors.surface,
          borderRightColor: colors.border,
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Cabecera del Drawer */}
          <div
            className="flex items-center justify-between pb-4 border-b"
            style={{ borderBottomColor: colors.border }}
          >
            <div className="flex items-center gap-2.5">
              <Sprout size={22} color={colors.primary} />
              <span
                className="text-[17px] font-bold"
                style={{ color: colors.textPrimary }}
              >
                Invernadero ITSN
              </span>
            </div>

            <button
              type="button"
              className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              }}
              onClick={() => setMenuOpen(false)}
              aria-label="Cerrar menú de navegación"
            >
              <X size={20} color={colors.textPrimary} />
            </button>
          </div>

          {/* Tarjeta de Usuario Activo y Badge de Rol */}
          <div
            className="mt-[18px] p-3.5 rounded-xl border flex flex-col gap-3"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
            aria-label={`Usuario activo: ${
              profile?.full_name || 'Usuario'
            }. Correo: ${profile?.email || ''}. Rol: ${
              isAdmin ? 'Administrador' : 'Operador'
            }.`}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: `${colors.primary}20`,
                  borderColor: colors.primary,
                }}
              >
                {isAdmin ? (
                  <ShieldCheck size={22} color={colors.primary} />
                ) : (
                  <UserCheck size={22} color={colors.primary} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className="text-[15px] font-bold truncate m-0"
                  style={{ color: colors.textPrimary }}
                >
                  {profile?.full_name || 'Usuario ITSN'}
                </p>
                <p
                  className="text-xs truncate mt-0.5 m-0"
                  style={{ color: colors.textSecondary }}
                >
                  {profile?.email || ''}
                </p>
              </div>
            </div>

            <div
              className="inline-flex items-center self-start px-2.5 py-1 rounded-full border gap-1.5"
              style={{
                backgroundColor: isAdmin
                  ? `${colors.primary}18`
                  : `${colors.success}18`,
                borderColor: isAdmin ? colors.primary : colors.success,
              }}
            >
              <span
                className="w-[7px] h-[7px] rounded-full"
                style={{
                  backgroundColor: isAdmin ? colors.primary : colors.success,
                }}
              />
              <span
                className="text-[11px] font-bold tracking-wide"
                style={{ color: isAdmin ? colors.primary : colors.success }}
              >
                {isAdmin ? 'ROL: ADMINISTRADOR ÚNICO' : 'ROL: OPERADOR'}
              </span>
            </div>
          </div>

          {/* Opciones de Navegación */}
          <nav className="flex-1 mt-[22px] flex flex-col gap-2" aria-label="Navegación principal">
            <span
              className="text-[11px] font-bold tracking-widest mb-1 px-1"
              style={{ color: colors.textSecondary }}
            >
              NAVEGACIÓN
            </span>

            <button
              type="button"
              className="min-h-12 flex items-center px-3.5 py-3 rounded-xl border gap-3 text-left transition-opacity hover:opacity-85"
              style={{
                backgroundColor:
                  activeScreen === 'DASHBOARD' ? `${colors.primary}18` : 'transparent',
                borderColor:
                  activeScreen === 'DASHBOARD' ? `${colors.primary}55` : 'transparent',
              }}
              onClick={() => handleNavigate('DASHBOARD')}
              aria-current={activeScreen === 'DASHBOARD' ? 'page' : undefined}
              aria-label="Ir al Panel de Monitoreo del Invernadero"
            >
              <LayoutDashboard
                size={21}
                color={
                  activeScreen === 'DASHBOARD' ? colors.primary : colors.textSecondary
                }
              />
              <span
                className="text-[15px]"
                style={{
                  color:
                    activeScreen === 'DASHBOARD'
                      ? colors.textPrimary
                      : colors.textSecondary,
                  fontWeight: activeScreen === 'DASHBOARD' ? 700 : 500,
                }}
              >
                Panel de Monitoreo
              </span>
            </button>

            <button
              type="button"
              className="min-h-12 flex items-center px-3.5 py-3 rounded-xl border gap-3 text-left transition-opacity hover:opacity-85"
              style={{
                backgroundColor:
                  activeScreen === 'MAP' ? `${colors.primary}18` : 'transparent',
                borderColor:
                  activeScreen === 'MAP' ? `${colors.primary}55` : 'transparent',
              }}
              onClick={() => handleNavigate('MAP')}
              aria-current={activeScreen === 'MAP' ? 'page' : undefined}
              aria-label="Ir a la Ubicación del Invernadero en el Mapa"
            >
              <MapPin
                size={21}
                color={
                  activeScreen === 'MAP' ? colors.primary : colors.textSecondary
                }
              />
              <span
                className="text-[15px]"
                style={{
                  color:
                    activeScreen === 'MAP'
                      ? colors.textPrimary
                      : colors.textSecondary,
                  fontWeight: activeScreen === 'MAP' ? 700 : 500,
                }}
              >
                Ubicación del Invernadero
              </span>
            </button>

            <button
              type="button"
              className="min-h-12 flex items-center px-3.5 py-3 rounded-xl border gap-3 text-left transition-opacity hover:opacity-85"
              style={{
                backgroundColor:
                  activeScreen === 'SETTINGS' ? `${colors.primary}18` : 'transparent',
                borderColor:
                  activeScreen === 'SETTINGS' ? `${colors.primary}55` : 'transparent',
              }}
              onClick={() => handleNavigate('SETTINGS')}
              aria-current={activeScreen === 'SETTINGS' ? 'page' : undefined}
              aria-label="Ir a Configuración y Gestión de Usuarios"
            >
              <Settings
                size={21}
                color={
                  activeScreen === 'SETTINGS' ? colors.primary : colors.textSecondary
                }
              />
              <span
                className="text-[15px]"
                style={{
                  color:
                    activeScreen === 'SETTINGS'
                      ? colors.textPrimary
                      : colors.textSecondary,
                  fontWeight: activeScreen === 'SETTINGS' ? 700 : 500,
                }}
              >
                Configuración
              </span>
            </button>
          </nav>
        </div>

        {/* Pie del Drawer: Botón Cerrar Sesión */}
        <div className="pt-4 border-t" style={{ borderTopColor: colors.border }}>
          <button
            type="button"
            className="w-full min-h-12 flex items-center justify-center rounded-xl border py-3 gap-2 transition-opacity hover:opacity-85"
            style={{
              backgroundColor: `${colors.danger}14`,
              borderColor: `${colors.danger}45`,
            }}
            onClick={signOut}
            aria-label="Cerrar sesión de la cuenta actual"
          >
            <LogOut size={20} color={colors.danger} />
            <span className="text-sm font-bold" style={{ color: colors.danger }}>
              Cerrar Sesión
            </span>
          </button>
        </div>
      </aside>

      {/* Área libre a la derecha para cerrar al hacer clic fuera */}
      <div
        className="flex-1"
        onClick={() => setMenuOpen(false)}
        aria-label="Cerrar menú tocando fuera"
      />
    </div>
  );
};
