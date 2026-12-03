import React from 'react';
import {
  BookOpen,
  LayoutDashboard,
  TrendingUp,
  Wallet,
  Package,
  FileText,
  Settings,
  Cloud,
  CloudOff,
  ShieldCheck,
  LogOut,
  UserCheck,
  X,
  Calendar,
} from 'lucide-react';
import { CloudSyncState, OfficeSettings, ViewTab } from '../types/inugest';
import { formatMonthLabel } from '../utils/formatters';

interface SidebarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  settings: OfficeSettings;
  syncState: CloudSyncState;
  effectiveRole: 'manager' | 'clerk';
  lowStockCount: number;
  selectedMonth: string;
  availableMonths: string[];
  onChangeMonth: (monthKey: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLockSession: () => void;
  onOpenInstructions: () => void;
}

const NAV_ITEMS: Array<{
  id: ViewTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    label: 'Início',
    subtitle: 'Atender cliente e resumo',
    icon: LayoutDashboard,
  },
  {
    id: 'admin',
    label: 'Gerente Principal',
    subtitle: 'Lucros, gastos e análise',
    icon: TrendingUp,
  },
  {
    id: 'inventory',
    label: 'Stock (Produtos)',
    subtitle: 'Registar e controlar stock',
    icon: Package,
  },
  {
    id: 'cashflow',
    label: 'Caixa Diário',
    subtitle: 'Valores em Kz por dia',
    icon: Wallet,
  },
  {
    id: 'reports',
    label: 'Relatório Mensal',
    subtitle: 'PDF automático do mês',
    icon: FileText,
  },
  {
    id: 'settings',
    label: 'Definições',
    subtitle: 'Nuvem, equipa e backup',
    icon: Settings,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  settings,
  syncState,
  effectiveRole,
  lowStockCount,
  selectedMonth,
  availableMonths,
  onChangeMonth,
  mobileOpen,
  onCloseMobile,
  onLockSession,
  onOpenInstructions,
}) => {
  const handleSelect = (tab: ViewTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => item.id !== 'admin' || effectiveRole === 'manager'
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand lockup */}
        <div className="flex h-20 items-center justify-between border-b border-slate-200 px-6">
          <div className="flex items-center gap-3">
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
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
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              InuGest
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile/Tablet Month Switcher */}
        <div className="border-b border-slate-100 px-4 py-3 lg:hidden">
          <label
            htmlFor="sidebar-month-select"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
          >
            Mês de referência
          </label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
            <select
              id="sidebar-month-select"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
            >
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {formatMonthLabel(month)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1.5 px-4 py-5" aria-label="Navegação principal">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-4 py-3.5 text-left transition-colors ${
                  isActive
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive ? 'text-blue-200' : 'text-slate-400'
                    }`}
                  />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-tight whitespace-nowrap">
                      {item.label}
                    </span>
                    <span
                      className={`mt-0.5 block text-xs leading-tight truncate ${
                        isActive ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                </span>
                {item.id === 'inventory' && lowStockCount > 0 && (
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      isActive ? 'text-amber-200' : 'text-amber-700'
                    }`}
                    title={`${lowStockCount} produto(s) com stock baixo`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Profile & Sync Context */}
        <div className="border-t border-slate-200 px-5 py-5 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                {effectiveRole === 'manager' ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-blue-900" />
                    <span className="text-blue-900">Admin (Gerente)</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 text-slate-600" />
                    <span>Funcionário (Balcão)</span>
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onLockSession();
                onCloseMobile();
              }}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>
                {effectiveRole === 'manager' ? 'Terminar Sessão' : 'Bloquear / Sair'}
              </span>
            </button>
          </div>

          <div>
            <p className="truncate text-xs font-semibold text-slate-800" title={settings.officeName}>
              {settings.officeName}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-xs">
              {syncState.officeId && syncState.isOnline ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-green-700 shrink-0" />
                  <span className="truncate font-medium text-green-700">
                    {syncState.pendingLocalCount > 0
                      ? `A enviar ${syncState.pendingLocalCount} registo(s)`
                      : 'Nuvem sincronizada'}
                  </span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate text-slate-500">
                    {syncState.officeId
                      ? `Offline (${syncState.pendingLocalCount} local)`
                      : 'Modo offline local'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenInstructions();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Instruções</span>
            </button>
            <span className="text-[11px] font-medium text-slate-400">
              © 2026 Costatec, Lda
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
