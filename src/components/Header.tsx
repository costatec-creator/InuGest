import React from 'react';
import {
  Menu,
  PlusCircle,
  ArrowUpRight,
  Calendar,
  Cloud,
  CloudOff,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { CloudSyncState, ViewTab } from '../types/inugest';
import { formatMonthLabel } from '../utils/formatters';

interface HeaderProps {
  activeTab: ViewTab;
  selectedMonth: string;
  availableMonths: string[];
  syncState: CloudSyncState;
  effectiveRole: 'manager' | 'clerk';
  onChangeMonth: (monthKey: string) => void;
  onOpenMobileMenu: () => void;
  onOpenServiceSale: () => void;
  onOpenExpense: () => void;
  onConnectCloud: () => void;
  onSyncNow: () => void;
  onLockSession: () => void;
}

const TAB_TITLES: Record<ViewTab, string> = {
  dashboard: 'Início — Atendimento e Resumo',
  admin: 'Gerente Principal — Lucros e Análise',
  inventory: 'Stock — Produtos e Preços',
  cashflow: 'Caixa Diário (Kwanza)',
  reports: 'Relatório Mensal (PDF)',
  settings: 'Definições, Nuvem e Backup',
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  selectedMonth,
  availableMonths,
  syncState,
  effectiveRole,
  onChangeMonth,
  onOpenMobileMenu,
  onOpenServiceSale,
  onOpenExpense,
  onConnectCloud,
  onSyncNow,
  onLockSession,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 flex min-h-[4.25rem] flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-3.5 py-2.5 sm:h-20 sm:flex-nowrap sm:gap-3 sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden shrink-0"
          aria-label="Abrir menu"
        >
          <Menu className="h-6 w-6" />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden text-sm font-medium text-slate-400 sm:inline shrink-0">
            InuGest
          </span>
          <span className="hidden text-slate-300 sm:inline shrink-0" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg lg:text-xl">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {effectiveRole === 'manager' && (
          <span className="hidden items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-900 sm:inline-flex whitespace-nowrap shrink-0">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Admin</span>
          </span>
        )}

        {/* Cloud / Sync Status Trigger (visible across desktop, laptop, and tablet) */}
        <button
          type="button"
          onClick={syncState.officeId ? onSyncNow : onConnectCloud}
          title={
            syncState.officeId
              ? `${syncState.userEmail || 'Conta ligada'} — Sincronizar com a nuvem`
              : 'Ligar conta Google para sincronizar na nuvem'
          }
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:min-h-[42px] sm:gap-2 sm:px-3 whitespace-nowrap shrink-0"
        >
          {syncState.officeId && syncState.isOnline ? (
            <Cloud className="h-4 w-4 text-green-700 shrink-0" />
          ) : (
            <CloudOff className="h-4 w-4 text-slate-500 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {syncState.officeId
              ? syncState.isOnline
                ? syncState.isSyncing
                  ? 'A sincronizar...'
                  : 'Nuvem Ativa'
                : `Offline (${syncState.pendingLocalCount})`
              : 'Sincronizar'}
          </span>
        </button>

        <button
          type="button"
          onClick={onLockSession}
          title={
            effectiveRole === 'manager'
              ? 'Terminar sessão Admin'
              : 'Bloquear caixa / Sair para entrada de PIN'
          }
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-[42px] sm:px-3 whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="hidden md:inline">
            {effectiveRole === 'manager' ? 'Sair' : 'Bloquear'}
          </span>
        </button>

        {/* Month reference selector */}
        <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 lg:flex">
          <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
          <label htmlFor="month-select" className="sr-only">
            Mês de referência
          </label>
          <select
            id="month-select"
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            className="bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
          >
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {formatMonthLabel(month)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenExpense}
          className="hidden min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 whitespace-nowrap shrink-0 md:inline-flex xl:px-4"
          title="Registar táxi, compras ou outras despesas de caixa"
        >
          <ArrowUpRight className="h-4 w-4 text-red-700 shrink-0" />
          <span className="hidden xl:inline">Registar Despesa</span>
          <span className="xl:hidden">Despesa</span>
        </button>

        <button
          type="button"
          onClick={onOpenServiceSale}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-2 sm:px-4 sm:text-sm"
        >
          <PlusCircle className="h-4 w-4 text-blue-200 shrink-0" />
          <span className="hidden sm:inline">Atender Cliente</span>
          <span className="sm:hidden">Atender</span>
        </button>
      </div>
    </header>
  );
};
