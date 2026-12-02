import React, { useMemo, useState } from 'react';
import {
  Search,
  FileDown,
  Plus,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import {
  CashEntry,
  CashEntryType,
  CurrencyCode,
  PaymentMethod,
} from '../types/inugest';
import {
  formatCurrency,
  formatDateBR,
  formatMonthLabel,
} from '../utils/formatters';

interface CashFlowViewProps {
  entries: CashEntry[];
  selectedMonth: string;
  currency: CurrencyCode;
  isManager: boolean;
  onAddEntry: () => void;
  onAddExpense: () => void;
  onEditEntry: (entry: CashEntry) => void;
  onDeleteEntry: (id: string) => void;
  onExportPDF: (filteredEntries: CashEntry[], periodLabel: string) => void;
}

const PAYMENT_OPTIONS: Array<'all' | PaymentMethod> = [
  'all',
  'Dinheiro',
  'Multicaixa / TPA',
  'Transferência',
  'RUPE / Guia',
  'Depósito',
];

export const CashFlowView: React.FC<CashFlowViewProps> = ({
  entries,
  selectedMonth,
  currency,
  isManager,
  onAddEntry,
  onAddExpense,
  onEditEntry,
  onDeleteEntry,
  onExportPDF,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CashEntryType>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [viewMode, setViewMode] = useState<'ledger' | 'daily'>('ledger');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const monthEntries = useMemo(() => {
    return entries
      .filter((entry) => entry.date.startsWith(selectedMonth))
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
  }, [entries, selectedMonth]);

  const filteredEntries = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return monthEntries.filter((entry) => {
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (paymentFilter !== 'all' && entry.paymentMethod !== paymentFilter) return false;
      if (dateFilter && entry.date !== dateFilter) return false;
      if (query) {
        const haystack =
          `${entry.description} ${entry.category} ${entry.documentRef} ${entry.officer}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [monthEntries, typeFilter, paymentFilter, dateFilter, searchTerm]);

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    filteredEntries.forEach((entry) => {
      if (entry.type === 'entrada') totalIn += entry.amount;
      else totalOut += entry.amount;
    });
    return {
      totalIn,
      totalOut,
      net: totalIn - totalOut,
    };
  }, [filteredEntries]);

  const dailyGrouped = useMemo(() => {
    const map = new Map<
      string,
      { date: string; totalIn: number; totalOut: number; count: number }
    >();
    filteredEntries.forEach((entry) => {
      const current = map.get(entry.date) || {
        date: entry.date,
        totalIn: 0,
        totalOut: 0,
        count: 0,
      };
      if (entry.type === 'entrada') current.totalIn += entry.amount;
      else current.totalOut += entry.amount;
      current.count += 1;
      map.set(entry.date, current);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredEntries]);

  const periodLabel = dateFilter
    ? formatDateBR(dateFilter)
    : formatMonthLabel(selectedMonth);

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        <div className="p-6">
          <p className="text-sm font-medium text-slate-500">
            Total de Entradas ({periodLabel})
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-green-700 tabular-nums sm:text-3xl">
            {formatCurrency(totals.totalIn, currency)}
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-slate-500">
            Total de Saídas ({periodLabel})
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums sm:text-3xl">
            {formatCurrency(totals.totalOut, currency)}
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-slate-500">
            Saldo em Caixa
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums sm:text-3xl ${
              totals.net >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatCurrency(totals.net, currency)}
          </p>
        </div>
      </section>

      {/* Toolbar & Filters */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative min-w-[240px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar descrição, recibo..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none sm:w-64"
              />
            </div>

            {/* Type Segmented Filter */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'entrada', label: 'Entradas' },
                  { id: 'saida', label: 'Saídas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Payment method filter */}
            <select
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as 'all' | PaymentMethod)
              }
              aria-label="Filtrar por forma de pagamento"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-800 focus:outline-none"
            >
              {PAYMENT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'Todos pagamentos' : opt}
                </option>
              ))}
            </select>

            {/* Specific Date Filter */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filtrar por dia específico"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-800 focus:outline-none"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-sm font-medium text-blue-900 hover:underline whitespace-nowrap"
                >
                  Ver mês todo
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                className={`rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  viewMode === 'ledger'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Lista
              </button>
              <button
                type="button"
                onClick={() => setViewMode('daily')}
                className={`rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  viewMode === 'daily'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Dia
              </button>
            </div>

            <button
              type="button"
              onClick={() => onExportPDF(filteredEntries, periodLabel)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-4 w-4" />
              <span>Exportar PDF</span>
            </button>

            <button
              type="button"
              onClick={onAddExpense}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowUpRight className="h-4 w-4 text-red-700" />
              <span>Registar Despesa</span>
            </button>

            <button
              type="button"
              onClick={onAddEntry}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Atender Cliente</span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        {viewMode === 'ledger' ? (
          filteredEntries.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-base font-semibold text-slate-800">
                Nenhum registo encontrado
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Adicione uma nova entrada em Kwanza ou limpe os filtros acima.
              </p>
              <button
                type="button"
                onClick={onAddEntry}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                <span>Registar Entrada de Valor</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Data e Hora</th>
                    <th className="px-4 py-3.5">Tipo</th>
                    <th className="px-4 py-3.5">Descrição</th>
                    <th className="px-4 py-3.5">Pagamento / Doc.</th>
                    <th className="px-4 py-3.5">Responsável</th>
                    <th className="px-4 py-3.5 text-right">Valor (Kz)</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-mono text-sm text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateBR(entry.date)} · {entry.time}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                            entry.type === 'entrada'
                              ? 'text-green-700'
                              : 'text-red-700'
                          }`}
                        >
                          {entry.type === 'entrada' ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                          <span>
                            {entry.type === 'entrada' ? 'Entrada' : 'Saída'}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-base font-semibold text-slate-900">
                          {entry.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          {entry.category}
                          {entry.notes ? ` · ${entry.notes}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 whitespace-nowrap">
                        <span>{entry.paymentMethod}</span>
                        {entry.documentRef && (
                          <span className="block font-mono text-xs text-slate-400">
                            {entry.documentRef}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                        {entry.officer}
                      </td>
                      <td
                        className={`px-4 py-4 text-right font-mono text-base font-bold tabular-nums whitespace-nowrap ${
                          entry.type === 'entrada'
                            ? 'text-green-700'
                            : 'text-red-700'
                        }`}
                      >
                        {entry.type === 'saida' ? '- ' : '+ '}
                        {formatCurrency(entry.amount, currency)}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        {confirmDeleteId === entry.id ? (
                          <span className="inline-flex items-center gap-3 text-sm">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEntry(entry.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold text-red-700 hover:underline"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:underline"
                            >
                              Cancelar
                            </button>
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditEntry(entry)}
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Editar registo"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {isManager && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                title="Apagar registo (Apenas Admin)"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : dailyGrouped.length === 0 ? (
          <div className="px-6 py-14 text-center text-base text-slate-500">
            Nenhum fecho diário disponível para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3.5">Data</th>
                  <th className="px-4 py-3.5 text-right">Registos</th>
                  <th className="px-4 py-3.5 text-right">Entradas (Kz)</th>
                  <th className="px-4 py-3.5 text-right">Saídas (Kz)</th>
                  <th className="px-6 py-3.5 text-right">Saldo do Dia (Kz)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dailyGrouped.map((day) => {
                  const net = day.totalIn - day.totalOut;
                  return (
                    <tr
                      key={day.date}
                      onClick={() => {
                        setDateFilter(day.date);
                        setViewMode('ledger');
                      }}
                      className="cursor-pointer hover:bg-slate-50"
                      title="Clique para abrir os registos deste dia"
                    >
                      <td className="px-6 py-4 font-mono text-base font-semibold text-blue-900 tabular-nums">
                        {formatDateBR(day.date)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm text-slate-600 tabular-nums">
                        {day.count}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-green-700 tabular-nums">
                        {formatCurrency(day.totalIn, currency)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-red-700 tabular-nums">
                        {formatCurrency(day.totalOut, currency)}
                      </td>
                      <td
                        className={`px-6 py-4 text-right font-mono text-base font-bold tabular-nums ${
                          net >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatCurrency(net, currency)}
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
  );
};
