// src/screens/SettingsScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  Menu,
  ArrowLeft,
  Sun,
  Moon,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { PALETTES } from '../theme/palette';
import { UserProfile } from '../types/auth.types';
import { DailyClimateSection } from '../components/DailyClimateSection';
import { ActivityLogSection } from '../components/ActivityLogSection';

export const SettingsScreen: React.FC = () => {
  const { theme, toggleTheme } = useGreenhouseStore();
  const {
    profile,
    usersList,
    isLoadingUsers,
    setMenuOpen,
    setActiveScreen,
    fetchAllProfiles,
    createOperatorAccount,
    updateUserAccount,
    deleteUserAccount,
  } = useAuthStore();

  const colors = PALETTES[theme];
  const isAdmin = profile?.role === 'admin';

  // Estado para Modal de Crear Usuario
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Estado para Modal de Editar Usuario
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  // Estado para Modal de Confirmación de Eliminación
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);

  // Estado de operación y retroalimentación
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    fetchAllProfiles();
  }, [fetchAllProfiles]);

  // Cierre de modales con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        if (showCreateModal) setShowCreateModal(false);
        if (editingUser) setEditingUser(null);
        if (deletingUser) setDeletingUser(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal, editingUser, deletingUser, isSubmitting]);

  const handleOpenCreateModal = () => {
    if (!isAdmin) return;
    setNewFullName('');
    setNewEmail('');
    setNewPassword('');
    setFeedbackMsg(null);
    setShowCreateModal(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!newFullName.trim() || !newEmail.trim() || newPassword.length < 8) {
      setFeedbackMsg({
        type: 'error',
        text: 'Completa todos los campos. La contraseña temporal requiere mínimo 8 caracteres.',
      });
      return;
    }

    setIsSubmitting(true);
    const result = await createOperatorAccount({
      email: newEmail,
      password: newPassword,
      fullName: newFullName,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedbackMsg({
        type: 'error',
        text: result.error || 'Error al crear usuario.',
      });
      return;
    }

    setShowCreateModal(false);
    setFeedbackMsg({
      type: 'success',
      text: 'Cuenta de Operador creada correctamente.',
    });
  };

  const handleOpenEditModal = (targetUser: UserProfile) => {
    if (!isAdmin) return;
    setEditingUser(targetUser);
    setEditFullName(targetUser.full_name);
    setEditIsActive(targetUser.is_active);
    setFeedbackMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingUser) return;
    if (!editFullName.trim()) {
      setFeedbackMsg({
        type: 'error',
        text: 'El nombre no puede estar vacío.',
      });
      return;
    }

    setIsSubmitting(true);
    const result = await updateUserAccount({
      userId: editingUser.id,
      fullName: editFullName,
      isActive: editIsActive,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedbackMsg({
        type: 'error',
        text: result.error || 'Error al actualizar.',
      });
      return;
    }

    setEditingUser(null);
    setFeedbackMsg({
      type: 'success',
      text: 'Datos del usuario actualizados correctamente.',
    });
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deletingUser) return;
    setIsSubmitting(true);
    const result = await deleteUserAccount(deletingUser.id);
    setIsSubmitting(false);

    if (!result.ok) {
      setDeletingUser(null);
      setFeedbackMsg({
        type: 'error',
        text: result.error || 'No se pudo eliminar.',
      });
      return;
    }

    setDeletingUser(null);
    setFeedbackMsg({
      type: 'success',
      text: 'La cuenta de usuario fue eliminada permanentemente.',
    });
  };

  return (
    <main className="w-full max-w-5xl mx-auto px-[18px] pt-5 pb-12 flex flex-col gap-4">
      {/* Cabecera Superior */}
      <header className="flex items-center justify-between mb-1.5 gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú de navegación"
          >
            <Menu size={22} color={colors.textPrimary} />
          </button>

          <div className="flex-1 min-w-0">
            <p
              className="text-[10px] font-bold tracking-widest m-0"
              style={{ color: colors.primary }}
            >
              ADMINISTRACIÓN Y ACCESO RBAC
            </p>
            <h1
              className="text-2xl font-bold leading-[30px] m-0"
              style={{ color: colors.textPrimary }}
            >
              Configuración
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={() => setActiveScreen('DASHBOARD')}
            aria-label="Volver al Panel de Monitoreo"
            title="Volver al Panel de Monitoreo"
          >
            <ArrowLeft size={21} color={colors.textPrimary} />
          </button>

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
      </header>

      {/* Banner de Restricción para Operadores (NO Admin) */}
      {!isAdmin && (
        <div
          className="flex items-center p-4 rounded-2xl border gap-3.5"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.warning,
          }}
          role="alert"
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${colors.warning}18` }}
          >
            <ShieldAlert size={24} color={colors.warning} />
          </div>
          <div className="flex-1">
            <h2
              className="text-[15px] font-bold m-0"
              style={{ color: colors.textPrimary }}
            >
              Modo de Solo Lectura (Rol: Operador)
            </h2>
            <p
              className="text-[13px] leading-[19px] mt-0.5 m-0"
              style={{ color: colors.textSecondary }}
            >
              Solo el Administrador del sistema puede gestionar cuentas de
              usuario y consultar el registro de actividad.
            </p>
          </div>
        </div>
      )}

      {/* Mensaje de confirmación o error de operación */}
      {feedbackMsg && (
        <div
          className="flex items-center p-3.5 rounded-xl border gap-2.5"
          style={{
            backgroundColor:
              feedbackMsg.type === 'success'
                ? `${colors.success}16`
                : `${colors.danger}16`,
            borderColor:
              feedbackMsg.type === 'success' ? colors.success : colors.danger,
          }}
          role="alert"
          aria-live="polite"
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 size={20} color={colors.success} className="shrink-0" />
          ) : (
            <AlertCircle size={20} color={colors.danger} className="shrink-0" />
          )}
          <p
            className="flex-1 text-[13px] font-semibold m-0"
            style={{
              color:
                feedbackMsg.type === 'success' ? colors.success : colors.danger,
            }}
          >
            {feedbackMsg.text}
          </p>
        </div>
      )}

      {/* Panel Principal de Gestión de Usuarios */}
      <section
        className="rounded-2xl border p-5 flex flex-col gap-[18px]"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex-1 min-w-[200px]">
            <h2
              className="text-lg font-bold m-0"
              style={{ color: colors.textPrimary }}
            >
              Cuentas de Usuario del Invernadero
            </h2>
            <p
              className="text-[13px] leading-[18px] mt-1 m-0"
              style={{ color: colors.textSecondary }}
            >
              1 Administrador único y operadores autorizados para control de
              riego.
            </p>
          </div>

          <button
            type="button"
            disabled={!isAdmin}
            onClick={handleOpenCreateModal}
            className="min-h-12 flex items-center justify-center px-4 py-3 rounded-xl border gap-2 font-bold text-sm transition-opacity hover:opacity-90"
            style={{
              backgroundColor: isAdmin ? colors.primary : colors.surfaceElevated,
              borderColor: isAdmin ? colors.primary : colors.border,
              opacity: isAdmin ? 1 : 0.55,
              color: isAdmin ? '#FFFFFF' : colors.textSecondary,
            }}
            aria-label={
              isAdmin
                ? 'Añadir nuevo usuario operador'
                : 'Añadir usuario bloqueado: requiere rol de Administrador'
            }
          >
            <UserPlus
              size={18}
              color={isAdmin ? '#FFFFFF' : colors.textSecondary}
            />
            <span>Añadir Usuario</span>
          </button>
        </div>

        {/* Lista de Usuarios */}
        {isLoadingUsers ? (
          <div className="py-7 flex flex-col items-center gap-2.5">
            <Loader2
              size={24}
              className="animate-spin"
              style={{ color: colors.primary }}
            />
            <p
              className="text-[13px] m-0"
              style={{ color: colors.textSecondary }}
            >
              Cargando directorio de usuarios...
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {usersList.map((u) => {
              const isRowAdmin = u.role === 'admin';
              const isSelf = u.id === profile?.id;

              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border gap-3 flex-wrap sm:flex-nowrap"
                  style={{
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  }}
                >
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span
                        className="text-[15px] font-bold"
                        style={{ color: colors.textPrimary }}
                      >
                        {u.full_name} {isSelf ? '(Tú)' : ''}
                      </span>

                      <span
                        className="px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-wider"
                        style={{
                          backgroundColor: isRowAdmin
                            ? `${colors.primary}20`
                            : `${colors.success}20`,
                          borderColor: isRowAdmin
                            ? colors.primary
                            : colors.success,
                          color: isRowAdmin ? colors.primary : colors.success,
                        }}
                      >
                        {isRowAdmin ? 'ADMIN ÚNICO' : 'OPERADOR'}
                      </span>

                      {!u.is_active && (
                        <span
                          className="px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-wider"
                          style={{
                            backgroundColor: `${colors.danger}20`,
                            borderColor: colors.danger,
                            color: colors.danger,
                          }}
                        >
                          SUSPENDIDO
                        </span>
                      )}
                    </div>

                    <p
                      className="text-[13px] m-0 truncate"
                      style={{ color: colors.textSecondary }}
                    >
                      {u.email}
                    </p>
                  </div>

                  {/* Botones de Acción por fila (Editar / Eliminar) */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => handleOpenEditModal(u)}
                      className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
                      style={{
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: isAdmin ? 1 : 0.45,
                      }}
                      aria-label={`Editar usuario ${u.full_name}`}
                      title={`Editar usuario ${u.full_name}`}
                    >
                      <Pencil
                        size={18}
                        color={isAdmin ? colors.textPrimary : colors.textSecondary}
                      />
                    </button>

                    <button
                      type="button"
                      disabled={!isAdmin || isRowAdmin || isSelf}
                      onClick={() => setDeletingUser(u)}
                      className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
                      style={{
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: isAdmin && !isRowAdmin && !isSelf ? 1 : 0.35,
                      }}
                      aria-label={
                        isRowAdmin || isSelf
                          ? `Eliminación protegida para el Administrador ${u.full_name}`
                          : `Eliminar usuario ${u.full_name}`
                      }
                      title={
                        isRowAdmin || isSelf
                          ? 'Eliminación protegida para el Administrador'
                          : `Eliminar usuario ${u.full_name}`
                      }
                    >
                      <Trash2
                        size={18}
                        color={
                          isAdmin && !isRowAdmin && !isSelf
                            ? colors.danger
                            : colors.textSecondary
                        }
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Historial climático diario (todos los usuarios) */}
      <DailyClimateSection colors={colors} />

      {/* Registro de actividad de usuarios (solo Administrador) */}
      {isAdmin && <ActivityLogSection colors={colors} />}

      {/* MODAL 1: AÑADIR NUEVO OPERADOR (SOLO ADMIN) */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => !isSubmitting && setShowCreateModal(false)}
        >
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-[400px] rounded-2xl border p-[22px] flex flex-col gap-3.5 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Añadir nuevo operador"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p
                className="text-[11px] font-bold tracking-widest m-0"
                style={{ color: colors.primary }}
              >
                NUEVA CUENTA DE OPERADOR
              </p>
              <h3
                className="text-[19px] font-bold mt-1 m-0"
                style={{ color: colors.textPrimary }}
              >
                Añadir Usuario al Invernadero
              </h3>
              <p
                className="text-[13px] leading-[19px] mt-1 m-0"
                style={{ color: colors.textSecondary }}
              >
                Se asignará automáticamente el rol de Operador para monitoreo y
                control de riego.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-full-name"
                className="text-[13px] font-semibold"
                style={{ color: colors.textPrimary }}
              >
                Nombre completo
              </label>
              <input
                id="new-full-name"
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Ej. Ing. Carlos Méndez"
                className="min-h-12 rounded-xl border px-3.5 text-[15px] outline-none"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-email"
                className="text-[13px] font-semibold"
                style={{ color: colors.textPrimary }}
              >
                Correo electrónico
              </label>
              <input
                id="new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="carlos.mendez@itsn.edu.mx"
                autoCapitalize="none"
                className="min-h-12 rounded-xl border px-3.5 text-[15px] outline-none"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-password"
                className="text-[13px] font-semibold"
                style={{ color: colors.textPrimary }}
              >
                Contraseña temporal (mín. 8 caracteres)
              </label>
              <div
                className="min-h-12 flex items-center rounded-xl border pl-3.5 pr-1.5"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                }}
              >
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Contraseña inicial"
                  className="flex-1 bg-transparent border-0 outline-none text-[15px] py-2.5"
                  style={{ color: colors.textPrimary }}
                />
                <button
                  type="button"
                  className="w-11 h-11 flex items-center justify-center rounded-lg"
                  onClick={() => setShowNewPassword((p) => !p)}
                  aria-label={
                    showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                >
                  {showNewPassword ? (
                    <EyeOff size={20} color={colors.textSecondary} />
                  ) : (
                    <Eye size={20} color={colors.textSecondary} />
                  )}
                </button>
              </div>
            </div>

            <div className="flex gap-3 mt-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowCreateModal(false)}
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center transition-opacity hover:opacity-90"
                style={{ backgroundColor: colors.primary }}
              >
                {isSubmitting ? (
                  <Loader2 size={18} className="animate-spin" color="#FFFFFF" />
                ) : (
                  'Crear Usuario'
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: EDITAR USUARIO EXISTENTE (SOLO ADMIN) */}
      {editingUser !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => !isSubmitting && setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-[400px] rounded-2xl border p-[22px] flex flex-col gap-3.5 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Modificar cuenta de usuario"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p
                className="text-[11px] font-bold tracking-widest m-0"
                style={{ color: colors.primary }}
              >
                MODIFICAR CUENTA
              </p>
              <h3
                className="text-[19px] font-bold mt-1 m-0 break-all"
                style={{ color: colors.textPrimary }}
              >
                {editingUser.email}
              </h3>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-full-name"
                className="text-[13px] font-semibold"
                style={{ color: colors.textPrimary }}
              >
                Nombre completo
              </label>
              <input
                id="edit-full-name"
                type="text"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="min-h-12 rounded-xl border px-3.5 text-[15px] outline-none"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              />
            </div>

            {/* Estado Activo / Suspendido (Bloqueado para el Admin único) */}
            {editingUser.role !== 'admin' && (
              <div className="flex flex-col gap-1.5">
                <span
                  className="text-[13px] font-semibold"
                  style={{ color: colors.textPrimary }}
                >
                  Estado de acceso al sistema
                </span>
                <div className="flex gap-2.5" role="radiogroup">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={editIsActive}
                    onClick={() => setEditIsActive(true)}
                    className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-colors"
                    style={{
                      backgroundColor: editIsActive
                        ? `${colors.success}20`
                        : colors.surfaceElevated,
                      borderColor: editIsActive ? colors.success : colors.border,
                      color: editIsActive
                        ? colors.success
                        : colors.textSecondary,
                    }}
                  >
                    Activo
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={!editIsActive}
                    onClick={() => setEditIsActive(false)}
                    className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-colors"
                    style={{
                      backgroundColor: !editIsActive
                        ? `${colors.danger}20`
                        : colors.surfaceElevated,
                      borderColor: !editIsActive ? colors.danger : colors.border,
                      color: !editIsActive
                        ? colors.danger
                        : colors.textSecondary,
                    }}
                  >
                    Suspendido
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setEditingUser(null)}
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center transition-opacity hover:opacity-90"
                style={{ backgroundColor: colors.primary }}
              >
                {isSubmitting ? (
                  <Loader2 size={18} className="animate-spin" color="#FFFFFF" />
                ) : (
                  'Guardar'
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: CONFIRMACIÓN DE ELIMINACIÓN DE SEGURIDAD */}
      {deletingUser !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => !isSubmitting && setDeletingUser(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-2xl border p-[22px] flex flex-col gap-3.5 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p
                className="text-[11px] font-bold tracking-widest m-0"
                style={{ color: colors.danger }}
              >
                CONFIRMACIÓN DE SEGURIDAD
              </p>
              <h3
                className="text-[19px] font-bold mt-1 m-0"
                style={{ color: colors.textPrimary }}
              >
                ¿Eliminar a {deletingUser.full_name}?
              </h3>
              <p
                className="text-[13px] leading-[19px] mt-1.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                Esta acción revocará de inmediato el acceso de{' '}
                {deletingUser.email} al Invernadero ITSN y no se puede deshacer.
              </p>
            </div>

            <div className="flex gap-3 mt-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeletingUser(null)}
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDelete}
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center transition-opacity hover:opacity-90"
                style={{ backgroundColor: colors.danger }}
              >
                {isSubmitting ? (
                  <Loader2 size={18} className="animate-spin" color="#FFFFFF" />
                ) : (
                  'Eliminar Cuenta'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
