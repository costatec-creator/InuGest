import React from 'react';
import {
  FileDown,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  PackageMinus,
  PlusCircle,
  PackagePlus,
} from 'lucide-react';
import {
  CurrencyCode,
  MonthlyReportSummary,
  OfficeSettings,
  ViewTab,
} from '../types/inugest';
import {
  formatCurrency,
  formatDateBR,
  getStockStatus,
  getTodayISO,
} from '../utils/formatters';

interface DashboardViewProps {
  report: MonthlyReportSummary;
  settings: OfficeSettings;
  currency: CurrencyCode;
  onNavigate: (tab: ViewTab) => void;
  onExportMonthlyPDF: () => void;
  onOpenServiceSale: () => void;
  onOpenExpense: () => void;
  onOpenAddProduct: () => void;
  onOpenMaterialExit: (preselectId?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  report,
  currency,
  onNavigate,
  onExportMonthlyPDF,
  onOpenServiceSale,
  onOpenExpense,
  onOpenAddProduct,
  onOpenMaterialExit,
}) => {
  const today = getTodayISO();
  const todaySummary = report.dailySummaries.find((d) => d.date === today);
  const todayCashIn = todaySummary ? todaySummary.totalIn : 0;
  const todayExitsCount = report.monthMovements
    .filter((m) => m.date === today && m.type === 'saida')
    .reduce((sum, m) => sum + m.quantity, 0);

  const chartDays = [...report.dailySummaries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);
  const maxDailyIn = Math.max(
    1,
    ...chartDays.map((d) => Math.max(d.totalIn, d.totalOut))
  );

  return (
    <div className="space-y-8">
      {/* 1. Crystal-Clear Workflow Bar: Never wonder where to go */}
      <section
        aria-label="Fluxo principal de trabalho"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <button
          type="button"
          onClick={onOpenServiceSale}
          className="flex items-center justify-between rounded-xl border border-blue-900 bg-blue-900 p-6 text-left text-white transition-colors hover:bg-blue-800"
        >
          <div>
            <p className="text-xs font-semibold text-blue-200">
              Cliente chegou ao balcão?
            </p>
            <p className="mt-1 font-display text-lg font-bold">
              Atender Cliente
            </p>
            <p className="mt-1 text-sm text-blue-100">
              Entrada em Kz, cálculo de troco e baixa no stock
            </p>
          </div>
          <PlusCircle className="h-8 w-8 text-blue-200 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenExpense}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-colors hover:bg-slate-50"
        >
          <div>
            <p className="text-xs font-semibold text-slate-400">
              Saiu dinheiro do caixa?
            </p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900">
              Registar Despesa
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Táxi, compra de material, tintas, água ou internet
            </p>
          </div>
          <ArrowUpRight className="h-8 w-8 text-red-700 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenAddProduct}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-colors hover:bg-slate-50"
        >
          <div>
            <p className="text-xs font-semibold text-slate-400">
              Chegou mercadoria nova?
            </p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900">
              Registar no Stock
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Cadastrar produtos com preço unitário em Kz
            </p>
          </div>
          <PackagePlus className="h-8 w-8 text-slate-700 shrink-0" />
        </button>
      </section>

      {/* Top 4-column flat KPI strip with large readable figures */}
      <section
        aria-label="Indicadores do mês"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
      >
        <div className="p-5 sm:p-6">
          <p className="text-sm font-medium text-slate-500">
            Entrou Hoje no Caixa
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-green-700 tabular-nums sm:text-3xl">
            {formatCurrency(todayCashIn, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            No mês: {formatCurrency(report.totalCashIn, currency)}
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 sm:p-6 xl:border-l-0">
          <p className="text-sm font-medium text-slate-500">
            Saldo Líquido do Mês
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${
              report.netBalance >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatCurrency(report.netBalance, currency)}
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            Despesas: {formatCurrency(report.totalCashOut, currency)}
          </p>
        </div>

        <div className="p-5 sm:border-t sm:border-slate-200 sm:p-6 xl:border-t-0">
          <p className="text-sm font-medium text-slate-500">
            Saídas de Stock (Mês)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {report.totalMaterialExits} un
          </p>
          <p className="mt-2 text-sm text-slate-500 tabular-nums">
            Hoje: {todayExitsCount} un · {report.materialExitEvents} saídas
          </p>
        </div>

        <div className="p-5 sm:border-t sm:border-l sm:border-slate-200 sm:p-6 xl:border-t-0 xl:border-l-0">
          <p className="text-sm font-medium text-slate-500">
            Produtos a Acabar
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${
              report.lowStockItems.length > 0 ? 'text-amber-700' : 'text-green-700'
            }`}
          >
            {report.lowStockItems.length}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {report.lowStockItems.length > 0
              ? 'Precisam de reposição'
              : 'Tudo em quantidade normal'}
          </p>
        </div>
      </section>

      {/* Main 2-column grid: Daily Cash Flow Chart + Automatic Monthly Report Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Daily Cash Chart */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-7 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Movimento Diário de Caixa
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Dinheiro que entrou e saiu por dia em {report.monthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cashflow')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Ver caixa completo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {chartDays.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <p className="text-base font-semibold text-slate-700">
                Sem movimentos financeiros em {report.monthLabel}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Clique em "Atender Cliente" para registar o primeiro atendimento do mês.
              </p>
              <button
                type="button"
                onClick={onOpenServiceSale}
                className="mt-5 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Atender Primeiro Cliente
              </button>
            </div>
          ) : (
            <div className="pt-6">
              <div className="flex h-56 items-end gap-3">
                {chartDays.map((day) => {
                  const inHeight = Math.max(6, Math.round((day.totalIn / maxDailyIn) * 100));
                  const outHeight =
                    day.totalOut > 0
                      ? Math.max(6, Math.round((day.totalOut / maxDailyIn) * 100))
                      : 0;
                  return (
                    <div
                      key={day.date}
                      className="group flex flex-1 flex-col items-center gap-2"
                    >
                      <div className="flex h-44 w-full items-end justify-center gap-1.5">
                        <div
                          className="w-full max-w-[28px] rounded-t-md bg-blue-900 transition-opacity group-hover:opacity-85"
                          style={{ height: `${inHeight}%` }}
                          title={`${formatDateBR(day.date)} · Entradas: ${formatCurrency(day.totalIn, currency)}`}
                        />
                        {outHeight > 0 && (
                          <div
                            className="w-full max-w-[16px] rounded-t-md bg-red-600 transition-opacity group-hover:opacity-85"
                            style={{ height: `${outHeight}%` }}
                            title={`${formatDateBR(day.date)} · Saídas: ${formatCurrency(day.totalOut, currency)}`}
                          />
                        )}
                      </div>
                      <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                        {day.date.slice(8, 10)}/{day.date.slice(5, 7)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex items-center gap-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-xs bg-blue-900" />
                  <span>Entradas (Kz)</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-xs bg-red-600" />
                  <span>Saídas / Despesas (Kz)</span>
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Automatic Monthly Report Highlight */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Relatório do Mês
              </h2>
              <span className="text-sm font-semibold text-green-700">
                Automático
              </span>
            </div>

            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              O fecho de{' '}
              <span className="font-semibold text-slate-900">{report.monthLabel}</span>{' '}
              junta automaticamente todas as vendas, serviços e saídas de stock.
            </p>

            <dl className="mt-6 space-y-3.5 border-t border-slate-100 pt-5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Média por dia</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(report.dailyAverageIn, currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Serviço mais procurado</dt>
                <dd className="font-semibold text-slate-900 truncate max-w-[170px]">
                  {report.byCategory[0]?.category || 'Sem registos'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Pagamento principal</dt>
                <dd className="font-semibold text-slate-900">
                  {report.byPaymentMethod[0]?.method || 'Sem entradas'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-7 flex flex-col gap-3">
            <button
              type="button"
              onClick={onExportMonthlyPDF}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4 shrink-0" />
              <span>Exportar Relatório PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <span>Ver Relatório Completo</span>
            </button>
          </div>
        </section>
      </div>

      {/* Bottom 2-column grid: Critical Stock Watchlist & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Low Stock Alert List */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Produtos a Acabar no Stock
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Abaixo da quantidade mínima recomendada
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-sm font-semibold text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              Abrir stock
            </button>
          </div>

          {report.lowStockItems.length === 0 ? (
            <div className="flex items-center gap-3 px-6 py-10 text-base text-slate-600">
              <CheckCircle2 className="h-6 w-6 text-green-700 shrink-0" />
              <span>Todos os produtos estão em quantidade suficiente.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Produto</th>
                    <th className="px-4 py-3.5 text-right">Tem</th>
                    <th className="px-6 py-3.5 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.lowStockItems.map((item) => {
                    const status = getStockStatus(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4">
                          <p className="text-base font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.code} · {item.location}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                              status.level === 'critical'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>{status.label}</span>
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

        {/* Recent Ledger & Material Exits */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Últimos Atendimentos e Saídas
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                O que entrou no caixa e o que saiu do stock recentemente
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenMaterialExit()}
              className="text-sm font-semibold text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              Uso interno
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {[
              ...report.monthCashEntries.slice(0, 3).map((c) => ({
                id: c.id,
                kind: 'cash' as const,
                date: c.date,
                time: c.time,
                title: c.description,
                subtitle: `${c.category} · ${c.paymentMethod}`,
                isPositive: c.type === 'entrada',
                valueText: `${c.type === 'saida' ? '- ' : '+ '}${formatCurrency(c.amount, currency)}`,
              })),
              ...report.monthMovements.slice(0, 3).map((m) => ({
                id: m.id,
                kind: 'material' as const,
                date: m.date,
                time: m.time,
                title: m.materialName,
                subtitle: `${m.sector} · ${m.responsible}`,
                isPositive: m.type === 'entrada',
                valueText: `${m.type === 'saida' ? '-' : '+'}${m.quantity} ${m.materialUnit}`,
              })),
            ]
              .sort((a, b) =>
                `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
              )
              .slice(0, 5)
              .map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {row.kind === 'cash' ? (
                      row.isPositive ? (
                        <ArrowDownLeft className="h-5 w-5 text-green-700 shrink-0" />
                      ) : (
                        <ArrowUpRight className="h-5 w-5 text-red-700 shrink-0" />
                      )
                    ) : (
                      <PackageMinus className="h-5 w-5 text-slate-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {row.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {formatDateBR(row.date)} às {row.time} · {row.subtitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap shrink-0 ${
                      row.kind === 'cash'
                        ? row.isPositive
                          ? 'text-green-700'
                          : 'text-red-700'
                        : 'text-slate-800'
                    }`}
                  >
                    {row.valueText}
                  </span>
                </div>
              ))}

            {report.monthCashEntries.length === 0 &&
              report.monthMovements.length === 0 && (
                <div className="px-6 py-10 text-center text-base text-slate-500">
                  Nenhum registo encontrado para {report.monthLabel}.
                </div>
              )}
          </div>
        </section>
      </div>
    </div>
  );
};
