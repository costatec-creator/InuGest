import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  FileDown,
  Copy,
  Check,
  Cloud,
  CloudOff,
  RefreshCw,
  AlertTriangle,
  Users,
  Wallet,
  Package,
  Lightbulb,
} from 'lucide-react';
import {
  CloudSyncState,
  CurrencyCode,
  InuGestDatabase,
  MonthlyReportSummary,
  ViewTab,
} from '../types/inugest';
import {
  formatCurrency,
  formatDateBR,
  formatMonthLabel,
  getStockStatus,
  getTodayISO,
} from '../utils/formatters';

interface AdminManagerViewProps {
  database: InuGestDatabase;
  report: MonthlyReportSummary;
  selectedMonth: string;
  currency: CurrencyCode;
  syncState: CloudSyncState;
  onConnectCloud: () => void;
  onSyncNow: () => void;
  onExportMonthlyPDF: () => void;
  onNavigate: (tab: ViewTab) => void;
}

type PeriodScope = 'today' | 'week' | 'month';

export const AdminManagerView: React.FC<AdminManagerViewProps> = ({
  database,
  report,
  selectedMonth,
  currency,
  syncState,
  onConnectCloud,
  onSyncNow,
  onExportMonthlyPDF,
  onNavigate,
}) => {
  const [scope, setScope] = useState<PeriodScope>('month');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const today = getTodayISO();

  const weekStartISO = useMemo(() => {
    const now = new Date(`${today}T12:00:00`);
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    now.setDate(now.getDate() - diff);
    return now.toISOString().slice(0, 10);
  }, [today]);

  const prevMonthKey = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [selectedMonth]);

  // Filter entries according to chosen period (Hoje / Esta Semana / Mês)
  const scopedEntries = useMemo(() => {
    if (scope === 'today') {
      return database.cashEntries.filter((e) => e.date === today);
    }
    if (scope === 'week') {
      return database.cashEntries.filter(
        (e) => e.date >= weekStartISO && e.date <= today
      );
    }
    return report.monthCashEntries;
  }, [database.cashEntries, report.monthCashEntries, scope, today, weekStartISO]);

  const analytics = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let cashInHand = 0;
    let digitalIn = 0;

    const serviceMap = new Map<string, { total: number; count: number }>();
    const expenseMap = new Map<string, { total: number; count: number }>();
    const officerMap = new Map<
      string,
      { totalIn: number; totalOut: number; count: number }
    >();
    const dayMap = new Map<string, number>();

    scopedEntries.forEach((entry) => {
      const off = officerMap.get(entry.officer) || {
        totalIn: 0,
        totalOut: 0,
        count: 0,
      };
      off.count += 1;

      if (entry.type === 'entrada') {
        totalIn += entry.amount;
        off.totalIn += entry.amount;
        if (entry.paymentMethod === 'Dinheiro') {
          cashInHand += entry.amount;
        } else {
          digitalIn += entry.amount;
        }

        const srv = serviceMap.get(entry.category) || { total: 0, count: 0 };
        serviceMap.set(entry.category, {
          total: srv.total + entry.amount,
          count: srv.count + 1,
        });

        dayMap.set(entry.date, (dayMap.get(entry.date) || 0) + entry.amount);
      } else {
        totalOut += entry.amount;
        off.totalOut += entry.amount;
        if (entry.paymentMethod === 'Dinheiro') {
          cashInHand -= entry.amount;
        } else {
          digitalIn -= entry.amount;
        }

        const exp = expenseMap.get(entry.category) || { total: 0, count: 0 };
        expenseMap.set(entry.category, {
          total: exp.total + entry.amount,
          count: exp.count + 1,
        });
      }

      officerMap.set(entry.officer, off);
    });

    const netProfit = totalIn - totalOut;
    const profitMargin = totalIn > 0 ? (netProfit / totalIn) * 100 : 0;
    const expenseRatio = totalIn > 0 ? (totalOut / totalIn) * 100 : 0;

    const servicesRanked = Array.from(serviceMap.entries())
      .map(([name, data]) => ({
        name,
        ...data,
        share: totalIn > 0 ? (data.total / totalIn) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const expensesRanked = Array.from(expenseMap.entries())
      .map(([name, data]) => ({
        name,
        ...data,
        share: totalOut > 0 ? (data.total / totalOut) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const officersRanked = Array.from(officerMap.entries())
      .map(([name, data]) => ({
        name,
        ...data,
        net: data.totalIn - data.totalOut,
      }))
      .sort((a, b) => b.totalIn - a.totalIn);

    const bestDayEntry = Array.from(dayMap.entries()).sort(
      (a, b) => b[1] - a[1]
    )[0];

    // Previous month net comparison (when scope is 'month')
    let prevIn = 0;
    let prevOut = 0;
    database.cashEntries
      .filter((e) => e.date.startsWith(prevMonthKey))
      .forEach((e) => {
        if (e.type === 'entrada') prevIn += e.amount;
        else prevOut += e.amount;
      });
    const prevNet = prevIn - prevOut;
    const netDeltaPct =
      prevNet > 0 ? ((netProfit - prevNet) / prevNet) * 100 : null;

    const recentExpenses = scopedEntries
      .filter((e) => e.type === 'saida')
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
      .slice(0, 6);

    return {
      totalIn,
      totalOut,
      netProfit,
      profitMargin,
      expenseRatio,
      cashInHand,
      digitalIn,
      servicesRanked,
      expensesRanked,
      officersRanked,
      bestDay: bestDayEntry
        ? { date: bestDayEntry[0], total: bestDayEntry[1] }
        : null,
      prevNet,
      netDeltaPct,
      recentExpenses,
    };
  }, [scopedEntries, database.cashEntries, prevMonthKey]);

  const stockValuation = useMemo(() => {
    let totalValue = 0;
    let totalUnits = 0;
    database.materials.forEach((m) => {
      totalValue += m.quantity * m.unitPrice;
      totalUnits += m.quantity;
    });
    const lowItems = database.materials
      .filter((m) => m.quantity <= m.minStock)
      .sort((a, b) => a.quantity - b.quantity);
    return { totalValue, totalUnits, lowItems };
  }, [database.materials]);

  // Intelligent manager summary highlights
  const smartInsights = useMemo(() => {
    const list: Array<{ title: string; detail: string; tone: 'good' | 'warn' | 'info' }> = [];

    if (analytics.servicesRanked.length > 0) {
      const top = analytics.servicesRanked[0];
      list.push({
        tone: 'good',
        title: `Serviço líder: ${top.name}`,
        detail: `Representa ${top.share.toFixed(0)}% das entradas (${formatCurrency(top.total, currency)} em ${top.count} atendimento(s)).`,
      });
    }

    if (analytics.totalOut > 0 && analytics.expensesRanked.length > 0) {
      const topExp = analytics.expensesRanked[0];
      list.push({
        tone: analytics.expenseRatio > 40 ? 'warn' : 'info',
        title: `Maior gasto: ${topExp.name}`,
        detail: `Consumiu ${formatCurrency(topExp.total, currency)} (${topExp.share.toFixed(0)}% das saídas). Gastos totais = ${analytics.expenseRatio.toFixed(0)}% da receita.`,
      });
    }

    if (analytics.bestDay) {
      list.push({
        tone: 'info',
        title: `Dia mais forte: ${formatDateBR(analytics.bestDay.date)}`,
        detail: `Entrou ${formatCurrency(analytics.bestDay.total, currency)} só nesse dia.`,
      });
    }

    if (stockValuation.lowItems.length > 0) {
      list.push({
        tone: 'warn',
        title: `${stockValuation.lowItems.length} produto(s) a precisar de compra`,
        detail: `Ex: ${stockValuation.lowItems.slice(0, 2).map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ')}.`,
      });
    } else {
      list.push({
        tone: 'good',
        title: 'Stock saudável',
        detail: `${stockValuation.totalUnits} unidades avaliadas em ${formatCurrency(stockValuation.totalValue, currency)}.`,
      });
    }

    return list;
  }, [analytics, stockValuation, currency]);

  const scopeLabel =
    scope === 'today'
      ? `Hoje (${formatDateBR(today)})`
      : scope === 'week'
        ? 'Esta Semana'
        : formatMonthLabel(selectedMonth);

  const handleCopyMobileSummary = async () => {
    const lines = [
      `InuGest — Resumo da Gerência (${scopeLabel})`,
      `Escritório: ${database.settings.officeName}`,
      `Entradas: ${formatCurrency(analytics.totalIn, currency)}`,
      `Despesas/Saídas: ${formatCurrency(analytics.totalOut, currency)}`,
      `Lucro Líquido: ${formatCurrency(analytics.netProfit, currency)} (${analytics.profitMargin.toFixed(1)}%)`,
      `Stock Valorizado: ${formatCurrency(stockValuation.totalValue, currency)}`,
      stockValuation.lowItems.length > 0
        ? `A Repor: ${stockValuation.lowItems.map((i) => `${i.name} (${i.quantity})`).join(', ')}`
        : 'Stock: Tudo em nível normal',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6 pb-20 lg:pb-4">
      {/* 1. Mobile & Desktop Top Control Strip */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Visão do Gerente Principal
            </h2>
            <span className="text-sm text-slate-400">·</span>
            {syncState.officeId ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                <Cloud className="h-4 w-4" />
                <span>
                  {syncState.isOnline
                    ? syncState.pendingLocalCount > 0
                      ? `A sincronizar (${syncState.pendingLocalCount})`
                      : `Ligado (${syncState.userEmail || 'Admin'})`
                    : `Offline (${syncState.pendingLocalCount} pendente(s))`}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
                <CloudOff className="h-4 w-4" />
                <span>Modo Local (sem conta ligada)</span>
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Controlo inteligente de lucros, despesas, equipa do balcão e stock — otimizado para telemóvel e PC.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setScope('today')}
              className={`rounded-md px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                scope === 'today'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setScope('week')}
              className={`rounded-md px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                scope === 'week'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semana
            </button>
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`rounded-md px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                scope === 'month'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {formatMonthLabel(selectedMonth)}
            </button>
          </div>

          {!syncState.officeId ? (
            <button
              type="button"
              onClick={onConnectCloud}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Cloud className="h-4 w-4" />
              <span>Entrar na Conta Admin (Google)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={!syncState.isOnline || syncState.isSyncing}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-4 w-4 ${syncState.isSyncing ? 'animate-spin' : ''}`}
              />
              <span>Atualizar</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Primary Financial Health Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-500">
              Lucro Líquido ({scopeLabel})
            </p>
            {analytics.netProfit >= 0 ? (
              <TrendingUp className="h-5 w-5 text-green-700" />
            ) : (
              <TrendingDown className="h-5 w-5 text-red-700" />
            )}
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${
              analytics.netProfit >= 0 ? 'text-green-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(analytics.netProfit, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            Margem: {analytics.profitMargin.toFixed(1)}%
            {scope === 'month' && analytics.netDeltaPct !== null && (
              <>
                {' '}
                ·{' '}
                <span
                  className={
                    analytics.netDeltaPct >= 0
                      ? 'font-semibold text-green-700'
                      : 'font-semibold text-red-700'
                  }
                >
                  {analytics.netDeltaPct >= 0 ? '+' : ''}
                  {analytics.netDeltaPct.toFixed(0)}% vs mês anterior
                </span>
              </>
            )}
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 sm:p-6 xl:border-l-0">
          <p className="text-sm font-medium text-slate-500">
            Total Faturado (Entradas)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {formatCurrency(analytics.totalIn, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            Dinheiro: {formatCurrency(analytics.cashInHand, currency)} · TPA/Transf:{' '}
            {formatCurrency(analytics.digitalIn, currency)}
          </p>
        </div>

        <div className="p-5 sm:border-t sm:border-slate-200 sm:p-6 xl:border-t-0">
          <p className="text-sm font-medium text-slate-500">
            Total de Gastos / Saídas
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-red-700 tabular-nums sm:text-3xl">
            {formatCurrency(analytics.totalOut, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            {analytics.expensesRanked.length} categoria(s) ·{' '}
            {analytics.expenseRatio.toFixed(1)}% das entradas
          </p>
        </div>

        <div className="p-5 sm:border-t sm:border-l sm:border-slate-200 sm:p-6 xl:border-t-0 xl:border-l-0">
          <p className="text-sm font-medium text-slate-500">
            Capital em Stock
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {formatCurrency(stockValuation.totalValue, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            {stockValuation.totalUnits} un em {database.materials.length} produtos
          </p>
        </div>
      </section>

      {/* 3. Smart Manager Insights + Mobile Export Actions */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Lightbulb className="h-5 w-5 text-blue-900 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Leitura Inteligente do Negócio
              </h3>
              <p className="text-sm text-slate-500">
                Resumo automático para decisão rápida no telemóvel
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyMobileSummary}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {copiedSummary ? (
                <Check className="h-4 w-4 text-green-700" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedSummary ? 'Resumo Copiado' : 'Copiar Resumo'}</span>
            </button>

            <button
              type="button"
              onClick={onExportMonthlyPDF}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              <span>Relatório PDF</span>
            </button>
          </div>
        </div>

        {smartInsights.length === 0 ? (
          <p className="pt-4 text-sm text-slate-500">
            Ainda sem movimentações em {scopeLabel} para gerar análise.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {smartInsights.map((ins, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50/80 p-4"
              >
                <p
                  className={`text-sm font-bold ${
                    ins.tone === 'warn'
                      ? 'text-amber-800'
                      : ins.tone === 'good'
                        ? 'text-green-800'
                        : 'text-blue-900'
                  }`}
                >
                  {ins.title}
                </p>
                <p className="mt-1 text-sm text-slate-600">{ins.detail}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Services Revenue Ranking & Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Services / Revenue */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Onde Entra Mais Dinheiro
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('cashflow')}
              className="text-sm font-semibold text-blue-900 hover:underline"
            >
              Ver tudo
            </button>
          </div>

          {analytics.servicesRanked.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Sem entradas registadas neste período.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {analytics.servicesRanked.map((srv) => (
                <div key={srv.name}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900 truncate">
                      {srv.name}{' '}
                      <span className="font-normal text-slate-500">
                        ({srv.count}x)
                      </span>
                    </span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(srv.total, currency)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-blue-900"
                        style={{ width: `${Math.max(4, Math.round(srv.share))}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {srv.share.toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Expenses Breakdown */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Para Onde Foi o Dinheiro (Gastos)
            </h3>
            <span className="font-mono text-sm font-bold text-red-700 tabular-nums">
              {formatCurrency(analytics.totalOut, currency)}
            </span>
          </div>

          {analytics.expensesRanked.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Nenhuma despesa registada em {scopeLabel}.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {analytics.expensesRanked.map((exp) => (
                <div key={exp.name}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900 truncate">
                      {exp.name}{' '}
                      <span className="font-normal text-slate-500">
                        ({exp.count}x)
                      </span>
                    </span>
                    <span className="font-mono font-bold text-red-700 tabular-nums shrink-0">
                      -{formatCurrency(exp.total, currency)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-red-600"
                        style={{ width: `${Math.max(4, Math.round(exp.share))}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {exp.share.toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}

              {analytics.recentExpenses.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-500">
                    Últimos gastos registados:
                  </p>
                  <ul className="mt-2 divide-y divide-slate-100 text-sm">
                    {analytics.recentExpenses.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">
                            {e.description}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateBR(e.date)} {e.time} · {e.officer}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-red-700 tabular-nums shrink-0">
                          -{formatCurrency(e.amount, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* 5. Clerk Accountability & Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Clerk Performance */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-slate-600" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                Movimento por Funcionário
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {scopeLabel}
            </span>
          </div>

          {analytics.officersRanked.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-slate-500">
              Sem movimentos por funcionário neste período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3">Funcionário</th>
                    <th className="px-4 py-3 text-right">Registos</th>
                    <th className="px-4 py-3 text-right">Entradas</th>
                    <th className="px-6 py-3 text-right">Saídas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.officersRanked.map((off) => (
                    <tr key={off.name}>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        {off.name}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-500 tabular-nums">
                        {off.count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-green-700 tabular-nums">
                        {formatCurrency(off.totalIn, currency)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-red-700 tabular-nums">
                        {formatCurrency(off.totalOut, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Stock & Restock Priority */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
            <div className="flex items-center gap-2.5">
              <Package className="h-5 w-5 text-slate-600" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                Stock Crítico / Compras Necessárias
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-sm font-semibold text-blue-900 hover:underline"
            >
              Gerir stock
            </button>
          </div>

          {stockValuation.lowItems.length === 0 ? (
            <div className="flex items-center gap-3 px-6 py-8 text-sm text-slate-600">
              <Wallet className="h-5 w-5 text-green-700 shrink-0" />
              <span>
                Nenhum produto abaixo do mínimo. Capital atual em stock:{' '}
                <strong className="font-mono text-slate-900">
                  {formatCurrency(stockValuation.totalValue, currency)}
                </strong>
                .
              </span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3">Produto</th>
                    <th className="px-4 py-3 text-right">Tem</th>
                    <th className="px-6 py-3 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockValuation.lowItems.map((item) => {
                    const st = getStockStatus(item);
                    return (
                      <tr key={item.id}>
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Mínimo: {item.minStock} {item.unit}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold ${
                              st.level === 'critical'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>{st.label}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
