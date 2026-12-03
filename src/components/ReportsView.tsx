import React from 'react';
import {
  FileDown,
  Printer,
  FileSpreadsheet,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import {
  CurrencyCode,
  MonthlyReportSummary,
  OfficeSettings,
} from '../types/inugest';
import {
  downloadTextFile,
  formatCurrency,
  formatDateBR,
  formatMonthLabel,
  getStockStatus,
} from '../utils/formatters';

interface ReportsViewProps {
  report: MonthlyReportSummary;
  settings: OfficeSettings;
  currency: CurrencyCode;
  availableMonths: string[];
  selectedMonth: string;
  onChangeMonth: (monthKey: string) => void;
  onExportMonthlyPDF: () => void;
  onExportInventoryPDF: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  report,
  settings,
  currency,
  availableMonths,
  selectedMonth,
  onChangeMonth,
  onExportMonthlyPDF,
  onExportInventoryPDF,
}) => {
  const handleExportCSV = () => {
    const header = [
      'Data',
      'Hora',
      'Tipo',
      'Descrição',
      'Categoria',
      'Forma de Pagamento',
      'Documento',
      'Responsável',
      'Valor (Kz)',
    ];
    const rows = report.monthCashEntries.map((e) => [
      formatDateBR(e.date),
      e.time,
      e.type === 'entrada' ? 'Entrada' : 'Saída',
      `"${e.description.replace(/"/g, '""')}"`,
      `"${e.category.replace(/"/g, '""')}"`,
      e.paymentMethod,
      e.documentRef || '',
      `"${e.officer.replace(/"/g, '""')}"`,
      (e.type === 'saida' ? -e.amount : e.amount).toFixed(2),
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    downloadTextFile(
      `InuGest_Caixa_${report.monthKey}.csv`,
      '\uFEFF' + csv,
      'text/csv;charset=utf-8;'
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <section className="no-print flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5">
            <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
            <label htmlFor="report-month" className="text-sm text-slate-500">
              Mês:
            </label>
            <select
              id="report-month"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="bg-transparent text-sm font-bold text-slate-900 focus:outline-none"
            >
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {formatMonthLabel(month)}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-slate-600">
            Relatório gerado automaticamente com {report.cashEntryCount} registos
            de caixa e {report.monthMovements.length} movimentos de estoque.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Excel (CSV)</span>
          </button>

          <button
            type="button"
            onClick={onExportInventoryPDF}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileDown className="h-4 w-4" />
            <span>Estoque PDF</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={onExportMonthlyPDF}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <FileDown className="h-4 w-4" />
            <span>Baixar Relatório Mensal (PDF)</span>
          </button>
        </div>
      </section>

      {/* Institutional A4 Document Preview */}
      <article className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
        {/* Document Header */}
        <header className="border-b border-slate-300 pb-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="font-display text-sm font-bold tracking-wide text-blue-900">
                InuGest · Prestação de Contas Mensal
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                Relatório Mensal — {report.monthLabel}
              </h2>
              <p className="mt-1.5 text-base text-slate-600">
                {settings.officeName}
              </p>
            </div>
            <div className="text-left text-sm text-slate-500 sm:text-right">
              <p className="font-medium text-slate-700">{settings.departmentCode}</p>
              <p>{settings.cityState}</p>
              <p className="mt-1 font-mono tabular-nums">
                Competência: {report.monthKey}
              </p>
            </div>
          </div>
        </header>

        {/* Section 1: Financial Summary */}
        <section className="mt-8">
          <h3 className="font-display text-base font-bold text-slate-900">
            01. Resumo Financeiro (Fluxo de Caixa em Kwanza)
          </h3>

          <div className="mt-4 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-5">
              <p className="text-sm text-slate-500">Total Entradas</p>
              <p className="mt-1.5 font-mono text-xl font-bold text-green-700 tabular-nums">
                {formatCurrency(report.totalCashIn, currency)}
              </p>
            </div>
            <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
              <p className="text-sm text-slate-500">Total Saídas</p>
              <p className="mt-1.5 font-mono text-xl font-bold text-red-700 tabular-nums">
                {formatCurrency(report.totalCashOut, currency)}
              </p>
            </div>
            <div className="p-5 sm:border-t sm:border-slate-200 lg:border-t-0">
              <p className="text-sm text-slate-500">Saldo Líquido</p>
              <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(report.netBalance, currency)}
              </p>
            </div>
            <div className="p-5 sm:border-t sm:border-l sm:border-slate-200 lg:border-t-0 lg:border-l-0">
              <p className="text-sm text-slate-500">Média por Dia</p>
              <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(report.dailyAverageIn, currency)}
              </p>
            </div>
          </div>

          {/* Service Category, Payment Method & Daily Table */}
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h4 className="text-sm font-bold text-slate-800">
                Entradas por Serviço / Categoria
              </h4>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Serviço / Categoria</th>
                      <th className="px-4 py-3 text-right">Qtd.</th>
                      <th className="px-4 py-3 text-right">Total (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.byCategory.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          Nenhuma entrada neste mês.
                        </td>
                      </tr>
                    ) : (
                      report.byCategory.map((item) => (
                        <tr key={item.category}>
                          <td className="px-4 py-3 text-slate-800">
                            {item.category}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                            {item.count}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(item.total, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800">
                Entradas por Forma de Pagamento
              </h4>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Forma</th>
                      <th className="px-4 py-3 text-right">Qtd.</th>
                      <th className="px-4 py-3 text-right">Total (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.byPaymentMethod.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          Nenhuma entrada neste mês.
                        </td>
                      </tr>
                    ) : (
                      report.byPaymentMethod.map((item) => (
                        <tr key={item.method}>
                          <td className="px-4 py-3 text-slate-800">
                            {item.method}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                            {item.count}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(item.total, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="text-sm font-bold text-slate-800">
              Fecho Diário Consolidado
            </h4>
            <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3 text-right">Registos</th>
                    <th className="px-4 py-3 text-right">Entradas</th>
                    <th className="px-4 py-3 text-right">Saídas</th>
                    <th className="px-4 py-3 text-right">Saldo do Dia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.dailySummaries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        Sem movimentação diária no período.
                      </td>
                    </tr>
                  ) : (
                    report.dailySummaries.map((d) => (
                      <tr key={d.date}>
                        <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                          {formatDateBR(d.date)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                          {d.entryCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-green-700 tabular-nums">
                          {formatCurrency(d.totalIn, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700 tabular-nums">
                          {formatCurrency(d.totalOut, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(d.net, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 2: Materials Exit & Stock */}
        <section className="mt-9 border-t border-slate-200 pt-7">
          <h3 className="font-display text-base font-bold text-slate-900">
            02. Saída de Materiais e Posição do Estoque
          </h3>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h4 className="text-sm font-bold text-slate-800">
                Materiais Mais Retirados
              </h4>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3 text-right">Qtd. Saída</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.topConsumedMaterials.length === 0 ? (
                      <tr>
                        <td
                          colSpan={2}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          Nenhuma saída de material registada.
                        </td>
                      </tr>
                    ) : (
                      report.topConsumedMaterials.map((mat) => (
                        <tr key={mat.materialName}>
                          <td className="px-4 py-3 text-slate-800">
                            {mat.materialName}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {mat.quantity} {mat.unit}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800">
                Consumo por Setor
              </h4>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Setor</th>
                      <th className="px-4 py-3 text-right">Saídas</th>
                      <th className="px-4 py-3 text-right">Unidades</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.consumptionBySector.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          Sem consumo por setor neste mês.
                        </td>
                      </tr>
                    ) : (
                      report.consumptionBySector.map((sec) => (
                        <tr key={sec.sector}>
                          <td className="px-4 py-3 text-slate-800">
                            {sec.sector}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                            {sec.events}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {sec.totalUnits}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Low Stock Alerts inside monthly report */}
          {report.lowStockItems.length > 0 && (
            <div className="mt-6">
              <h4 className="flex items-center gap-2 text-sm font-bold text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                <span>Materiais a Repor (Abaixo do Mínimo)</span>
              </h4>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Código</th>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3 text-right">Atual</th>
                      <th className="px-4 py-3 text-right">Mínimo</th>
                      <th className="px-4 py-3 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.lowStockItems.map((item) => {
                      const st = getStockStatus(item);
                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3 font-mono text-slate-500">
                            {item.code}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {item.name}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                            {item.minStock} {item.unit}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold ${
                              st.level === 'critical'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {st.label}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Signatures */}
        <footer className="mt-14 grid grid-cols-1 gap-8 border-t border-slate-200 pt-8 sm:grid-cols-2">
          <div className="text-center">
            <div className="mx-auto w-64 max-w-full border-b border-slate-400 pt-6" />
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {settings.operatorName}
            </p>
            <p className="text-xs text-slate-500">
              Responsável pelo Caixa e Estoque
            </p>
          </div>
          <div className="text-center">
            <div className="mx-auto w-64 max-w-full border-b border-slate-400 pt-6" />
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {settings.managerName}
            </p>
            <p className="text-xs text-slate-500">
              Direção / Gerência do Escritório Público
            </p>
          </div>
        </footer>
      </article>
    </div>
  );
};
