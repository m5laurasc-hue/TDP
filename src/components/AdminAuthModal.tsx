import { useState, type FormEvent } from 'react';
import { Lock, LogOut, Plus, Shield, X } from 'lucide-react';
import type { AdminAuthStatus } from '../types.ts';
import { changeAdminPassword, loginAdmin, logoutAdmin, setupAdminPassword } from '../lib/api.ts';

interface AdminAuthModalProps {
  authStatus: AdminAuthStatus;
  onClose: () => void;
  onAuthChange: (next: AdminAuthStatus) => void;
  onQuickCreate: (kind: 'team' | 'tournament' | 'match') => void;
  onNotify: (message: string, kind?: 'success' | 'error') => void;
}

export function AdminAuthModal({
  authStatus,
  onClose,
  onAuthChange,
  onQuickCreate,
  onNotify,
}: AdminAuthModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSetup(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.trim().length < 4) {
      setError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setLoading(true);
    try {
      const next = await setupAdminPassword(password.trim());
      onAuthChange(next);
      setPassword('');
      setConfirmPassword('');
      onNotify('Contraseña de administrador configurada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo configurar la contraseña.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Ingresá la contraseña de administrador.');
      return;
    }
    setLoading(true);
    try {
      const next = await loginAdmin(password.trim());
      onAuthChange(next);
      setPassword('');
      onNotify('Sesión de administrador iniciada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Contraseña incorrecta.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    try {
      await logoutAdmin();
      onAuthChange({ ...authStatus, authenticated: false });
      onNotify('Sesión de administrador cerrada.');
      onClose();
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword.trim().length < 4) {
      setError('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }
    setLoading(true);
    try {
      await changeAdminPassword(currentPassword.trim(), newPassword.trim());
      setCurrentPassword('');
      setNewPassword('');
      setShowChangePassword(false);
      onNotify('Contraseña actualizada correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1419]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Acceso de administrador"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#E2E6EA] overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E2E6EA] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {authStatus.authenticated ? (
              <Shield className="w-5 h-5 text-[#0B6B4F]" />
            ) : (
              <Lock className="w-5 h-5 text-[#0F1419]" />
            )}
            <h2 className="font-display text-2xl font-bold text-[#0F1419]">
              {authStatus.authenticated
                ? 'Panel de administrador'
                : !authStatus.configured
                  ? 'Configurar acceso admin'
                  : 'Acceso de administrador'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {authStatus.authenticated ? (
            <div className="space-y-6">
              <p className="text-sm text-[#525C66]">
                Sesión activa. Podés crear o editar equipos, torneos, grupos, cruces y anotar puntajes en tiempo real.
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickCreate('match');
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Registrar nuevo partido</span>
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickCreate('tournament');
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] text-[#0F1419] text-sm font-medium transition-colors cursor-pointer"
                >
                  <span>Crear nuevo torneo (grupos o cruces)</span>
                  <Plus className="w-4 h-4 text-[#0B6B4F]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickCreate('team');
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] rounded-lg bg-white border border-[#E2E6EA] hover:border-[#0B6B4F] text-[#0F1419] text-sm font-medium transition-colors cursor-pointer"
                >
                  <span>Agregar nuevo equipo</span>
                  <Plus className="w-4 h-4 text-[#0B6B4F]" />
                </button>
              </div>

              {authStatus.source === 'stored' && (
                <div className="pt-4 border-t border-[#E2E6EA]">
                  {!showChangePassword ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePassword(true);
                        setError('');
                      }}
                      className="text-sm font-medium text-[#525C66] hover:text-[#0F1419] cursor-pointer"
                    >
                      Cambiar contraseña de administrador
                    </button>
                  ) : (
                    <form onSubmit={handleChangePassword} className="space-y-3">
                      <div className="text-sm font-semibold text-[#0F1419]">
                        Cambiar contraseña
                      </div>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Contraseña actual"
                        autoComplete="current-password"
                        className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
                      />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nueva contraseña (mínimo 4 caracteres)"
                        autoComplete="new-password"
                        className="w-full px-3 py-2.5 bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F]"
                      />
                      {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={loading}
                          className="px-4 py-2 rounded-lg bg-[#0F1419] hover:bg-[#242D35] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Guardar contraseña
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowChangePassword(false);
                            setError('');
                          }}
                          className="px-3 py-2 rounded-lg text-xs font-medium text-[#525C66] hover:bg-[#F1F3F5] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-[#E2E6EA] flex justify-end">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          ) : !authStatus.configured ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <p className="text-sm text-[#525C66] leading-relaxed">
                Es la primera vez que se gestiona el torneo TDP. Creá tu contraseña de administrador para proteger la edición de equipos, partidos y torneos.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="admin-setup-pass" className="block text-xs font-semibold text-[#3E4C59]">
                  Nueva contraseña de administrador
                </label>
                <input
                  id="admin-setup-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  autoComplete="new-password"
                  autoFocus
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-[#0B6B4F]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-setup-confirm" className="block text-xs font-semibold text-[#3E4C59]">
                  Confirmar contraseña
                </label>
                <input
                  id="admin-setup-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repetí la contraseña"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-[#0B6B4F]/15"
                />
              </div>

              {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0B6B4F] hover:bg-[#08553E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Guardando...' : 'Crear contraseña y entrar'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <p className="text-sm text-[#525C66]">
                Ingresá la contraseña de administrador para gestionar equipos, cargar resultados y armar grupos o cruces.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="admin-login-pass" className="block text-xs font-semibold text-[#3E4C59]">
                  Contraseña
                </label>
                <input
                  id="admin-login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresá tu contraseña"
                  autoComplete="current-password"
                  autoFocus
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-[#E2E6EA] rounded-lg text-sm focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-[#0B6B4F]/15"
                />
              </div>

              {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F1419] hover:bg-[#242D35] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Verificando...' : 'Ingresar'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
