import React, { useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudOff,
  Delete,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { CloudSyncState } from '../types/inugest';
import { BasicInstructionsModal } from './BasicInstructionsModal';

interface ProfileLockScreenProps {
  officeName: string;
  clerkPin: string;
  isDesktopClerkOnly: boolean;
  syncState: CloudSyncState;
  authError?: string | null;
  onClearAuthError?: () => void;
  onUnlockClerk: () => void;
  onUnlockAdminWithGoogle: () => void;
  onContinueExistingAdmin: () => void;
  onSwitchGoogleAccount: () => void;
}

export const ProfileLockScreen: React.FC<ProfileLockScreenProps> = ({
  officeName,
  clerkPin,
  isDesktopClerkOnly,
  syncState,
  authError,
  onClearAuthError,
  onUnlockClerk,
  onUnlockAdminWithGoogle,
  onContinueExistingAdmin,
  onSwitchGoogleAccount,
}) => {
  const [selectedProfile, setSelectedProfile] = useState<'clerk' | 'admin'>(
    'clerk'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);

  const effectiveProfile = isDesktopClerkOnly ? 'clerk' : selectedProfile;

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === clerkPin) {
      setPinError('');
      setPinInput('');
      onUnlockClerk();
    } else {
      setPinError('PIN incorreto. Tente novamente.');
    }
  };

  const handleDigit = (digit: string) => {
    if (pinInput.length >= 8) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError('');
    if (next === clerkPin && next.length === clerkPin.length) {
      setPinInput('');
      onUnlockClerk();
    }
  };

  const isExistingGoogleManager =
    Boolean(syncState.officeId) && syncState.role === 'manager';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <rect width="24" height="24" rx="5" fill="#1E3A8A" />
            <path
              d="M7 7.5H17M7 12H13.5M7 16.5H17"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="17" cy="12" r="1.4" fill="#F59E0B" />
          </svg>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
            InuGest
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-500 line-clamp-1">
            {officeName}
          </p>
        </div>

        {/* Profile Selector (Online / Web only; completely hidden in Windows .exe) */}
        {!isDesktopClerkOnly && (
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedProfile('clerk');
                setPinError('');
                onClearAuthError?.();
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                effectiveProfile === 'clerk'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="h-4 w-4" />
              <span>Funcionário</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedProfile('admin');
                setPinError('');
                onClearAuthError?.();
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                effectiveProfile === 'admin'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Admin</span>
            </button>
          </div>
        )}

        {/* Clerk PIN Login */}
        {effectiveProfile === 'clerk' ? (
          <form onSubmit={handlePinSubmit} className="mt-6 space-y-5">
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <KeyRound className="h-5 w-5" />
              </div>
              <h2 className="mt-2.5 font-display text-lg font-bold text-slate-900">
                Entrada do Funcionário (Balcão)
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Digite o PIN para abrir o caixa diário e o stock.
              </p>
              {clerkPin === '0000' && (
                <p className="mt-1.5 text-xs font-semibold text-blue-900">
                  PIN inicial de acesso: 0000
                </p>
              )}
            </div>

            {pinError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700">
                {pinError}
              </p>
            )}

            <div>
              <label htmlFor="clerk-pin-input" className="sr-only">
                PIN do Funcionário
              </label>
              <input
                id="clerk-pin-input"
                type="password"
                inputMode="numeric"
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.5em] text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            {/* Quick numeric keypad for fast touch/mouse entry */}
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 font-mono text-lg font-bold text-slate-800 hover:bg-slate-100 active:bg-slate-200"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPinInput('');
                  setPinError('');
                }}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-500 hover:bg-slate-50"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 font-mono text-lg font-bold text-slate-800 hover:bg-slate-100 active:bg-slate-200"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPinInput((p) => p.slice(0, -1))}
                className="flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                aria-label="Apagar dígito"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-3 text-base font-semibold text-white hover:bg-blue-800"
            >
              <LogIn className="h-5 w-5" />
              <span>Entrar no Balcão</span>
            </button>
          </form>
        ) : (
          /* Admin Google Account Login (Online Web/Phone only) */
          <div className="mt-6 space-y-5">
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-900">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-2.5 font-display text-lg font-bold text-slate-900">
                Painel do Admin / Gerente Principal
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Entre com a sua conta Google autorizada para ver lucros, gastos e relatórios em tempo real.
              </p>
            </div>

            {authError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-center text-xs font-semibold text-red-700 leading-relaxed">
                {authError}
              </p>
            )}

            {!syncState.isOnline && (
              <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                <CloudOff className="h-4 w-4 shrink-0" />
                <span>
                  Sem ligação à internet. O acesso de Admin requer ligação online com a conta Google.
                </span>
              </div>
            )}

            {isExistingGoogleManager ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-center">
                  <p className="text-xs font-semibold text-blue-900">
                    Sessão Google detetada
                  </p>
                  <p className="mt-1 truncate font-mono text-sm font-bold text-slate-900">
                    {syncState.userEmail}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onContinueExistingAdmin}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-3 text-base font-semibold text-white hover:bg-blue-800"
                >
                  <ShieldCheck className="h-5 w-5" />
                  <span>Abrir Painel do Admin</span>
                </button>

                <button
                  type="button"
                  onClick={onSwitchGoogleAccount}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Usar outra conta Google
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onUnlockAdminWithGoogle}
                disabled={!syncState.isOnline}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-blue-900 px-5 py-3 text-base font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Cloud className="h-5 w-5" />
                <span>Entrar com Conta Google</span>
              </button>
            )}
          </div>
        )}

        {/* Quiet offline/online status + instructions & Costatec, Lda copyright */}
        <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            {syncState.isOnline ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-green-700" />
                <span>
                  {syncState.officeId
                    ? `Nuvem ligada · ${syncState.pendingLocalCount} pendente(s)`
                    : 'Com internet (pronto a sincronizar)'}
                </span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5 text-amber-700" />
                <span>Modo Offline · Tudo fica guardado neste dispositivo</span>
              </>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 pt-1 text-center">
            <button
              type="button"
              onClick={() => setShowInstructions(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Instruções Básicas de Uso</span>
            </button>
            <p className="text-[11px] font-medium text-slate-400">
              © 2026 Costatec, Lda · Todos os direitos reservados
            </p>
          </div>
        </div>
      </div>

      {showInstructions && (
        <BasicInstructionsModal
          isClerkOnly={isDesktopClerkOnly}
          onClose={() => setShowInstructions(false)}
        />
      )}
    </div>
  );
};
