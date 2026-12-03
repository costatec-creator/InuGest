import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  PackageMinus,
  PackagePlus,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
  Check,
} from 'lucide-react';
import {
  CurrencyCode,
  MaterialItem,
  MaterialMovement,
  ServicePriceItem,
} from '../types/inugest';
import { CASH_CATEGORIES_IN } from '../data/seedData';
import {
  formatCurrency,
  formatDateBR,
  formatMonthLabel,
  getStockStatus,
  StockStatusLevel,
} from '../utils/formatters';

interface InventoryViewProps {
  materials: MaterialItem[];
  movements: MaterialMovement[];
  servicePrices: ServicePriceItem[];
  selectedMonth: string;
  currency: CurrencyCode;
  isManager: boolean;
  onAddMaterial: () => void;
  onEditMaterial: (item: MaterialItem) => void;
  onDeleteMaterial: (id: string) => void;
  onOpenMaterialExit: (preselectId?: string) => void;
  onOpenRestock: (preselectId?: string) => void;
  onSaveServicePrice: (item: ServicePriceItem) => void;
  onAddServicePrice: (item: Omit<ServicePriceItem, 'id'>) => void;
  onDeleteServicePrice: (id: string) => void;
  onExportInventoryPDF: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  materials,
  movements,
  servicePrices,
  selectedMonth,
  currency,
  isManager,
  onAddMaterial,
  onEditMaterial,
  onDeleteMaterial,
  onOpenMaterialExit,
  onOpenRestock,
  onSaveServicePrice,
  onAddServicePrice,
  onDeleteServicePrice,
  onExportInventoryPDF,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'catalog' | 'prices' | 'movements'
  >('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatusLevel>(
    'all'
  );
  const [movementTypeFilter, setMovementTypeFilter] = useState<
    'all' | 'saida' | 'entrada'
  >('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<
    string | null
  >(null);

  // Inline edits map for service prices
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState(
    CASH_CATEGORIES_IN[0]
  );
  const [newServiceUnit, setNewServiceUnit] = useState('pág');
  const [newServicePriceStr, setNewServicePriceStr] = useState('');

  const summaryStats = useMemo(() => {
    let normal = 0;
    let low = 0;
    let critical = 0;
    let totalUnits = 0;
    materials.forEach((item) => {
      totalUnits += item.quantity;
      const st = getStockStatus(item);
      if (st.level === 'normal') normal += 1;
      else if (st.level === 'low') low += 1;
      else critical += 1;
    });
    return {
      totalItems: materials.length,
      totalUnits,
      normal,
      low,
      critical,
    };
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return materials.filter((item) => {
      const status = getStockStatus(item);
      if (statusFilter !== 'all' && status.level !== statusFilter) return false;
      if (q) {
        const hay =
          `${item.code} ${item.name} ${item.category} ${item.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, searchTerm, statusFilter]);

  const filteredServices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return servicePrices;
    return servicePrices.filter((s) =>
      `${s.name} ${s.category} ${s.unitLabel}`.toLowerCase().includes(q)
    );
  }, [servicePrices, searchTerm]);

  const filteredMovements = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return movements
      .filter((m) => m.date.startsWith(selectedMonth))
      .filter((m) => {
        if (movementTypeFilter !== 'all' && m.type !== movementTypeFilter)
          return false;
        if (q) {
          const hay =
            `${m.materialName} ${m.sector} ${m.responsible} ${m.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
  }, [movements, selectedMonth, movementTypeFilter, searchTerm]);

  const handleSaveInlinePrice = (srv: ServicePriceItem) => {
    const raw = priceDrafts[srv.id];
    const parsed = raw !== undefined ? Number(raw.replace(',', '.')) : srv.unitPrice;
    if (Number.isNaN(parsed) || parsed < 0) return;
    onSaveServicePrice({ ...srv, unitPrice: parsed });
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[srv.id];
      return next;
    });
  };

  const handleCreateService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;
    const parsedPrice = Number(newServicePriceStr.replace(',', '.'));
    onAddServicePrice({
      name: newServiceName.trim(),
      category: newServiceCategory,
      unitLabel: newServiceUnit.trim() || 'un',
      unitPrice: !Number.isNaN(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0,
    });
    setNewServiceName('');
    setNewServicePriceStr('');
  };

  return (
    <div className="space-y-6">
      {/* Stock Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5 sm:p-6">
          <p className="text-sm font-medium text-slate-500">
            Produtos no Stock
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {summaryStats.totalItems}
          </p>
        </div>
        <div className="p-5 sm:border-l sm:border-slate-200 sm:p-6 lg:border-l-0">
          <p className="text-sm font-medium text-slate-500">
            Total em Estoque
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {summaryStats.totalUnits} un
          </p>
        </div>
        <div className="p-5 sm:border-t sm:border-slate-200 sm:p-6 lg:border-t-0">
          <p className="text-sm font-medium text-slate-500">Estoque Baixo</p>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-700 tabular-nums">
            {summaryStats.low}
          </p>
        </div>
        <div className="p-5 sm:border-t sm:border-l sm:border-slate-200 sm:p-6 lg:border-t-0 lg:border-l-0">
          <p className="text-sm font-medium text-slate-500">Nível Crítico</p>
          <p className="mt-2 font-mono text-3xl font-bold text-red-700 tabular-nums">
            {summaryStats.critical}
          </p>
        </div>
      </section>

      {/* Main Inventory & Prices Card */}
      <section className="rounded-xl border border-slate-200 bg-white">
        {/* Sub-navigation and Action Bar */}
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('catalog')}
                className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'catalog'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Materiais em Estoque
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('prices')}
                className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'prices'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Preçário dos Serviços
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('movements')}
                className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'movements'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Saídas e Entradas ({formatMonthLabel(selectedMonth)})
              </button>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  activeSubTab === 'catalog'
                    ? 'Pesquisar produto ou armário...'
                    : activeSubTab === 'prices'
                      ? 'Pesquisar serviço...'
                      : 'Pesquisar material ou setor...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
              />
            </div>

            {activeSubTab === 'catalog' && (
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | StockStatusLevel)
                }
                aria-label="Filtrar por situação do estoque"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-800 focus:outline-none sm:w-auto"
              >
                <option value="all">Todas situações</option>
                <option value="normal">Normal</option>
                <option value="low">Estoque Baixo</option>
                <option value="critical">Crítico</option>
              </select>
            )}

            {activeSubTab === 'movements' && (
              <select
                value={movementTypeFilter}
                onChange={(e) =>
                  setMovementTypeFilter(
                    e.target.value as 'all' | 'saida' | 'entrada'
                  )
                }
                aria-label="Filtrar por tipo de movimento"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-800 focus:outline-none sm:w-auto"
              >
                <option value="all">Saídas e entradas</option>
                <option value="saida">Apenas saídas</option>
                <option value="entrada">Apenas reposições</option>
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportInventoryPDF}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              <span>Lista em PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenRestock()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <PackagePlus className="h-4 w-4 text-green-700" />
              <span>Repor Estoque</span>
            </button>

            <button
              type="button"
              onClick={onAddMaterial}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Produto</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Catalog */}
        {activeSubTab === 'catalog' &&
          (filteredMaterials.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-base font-semibold text-slate-800">
                Nenhum produto encontrado
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Cadastre um novo produto ou limpe os filtros acima.
              </p>
              <button
                type="button"
                onClick={onAddMaterial}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                <span>Adicionar Produto</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Código</th>
                    <th className="px-4 py-3.5">Produto</th>
                    <th className="px-4 py-3.5 text-right">Preço (Kz)</th>
                    <th className="px-4 py-3.5 text-right">Disponível</th>
                    <th className="px-4 py-3.5 text-right">Mínimo</th>
                    <th className="px-4 py-3.5">Estado</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMaterials.map((item) => {
                    const status = getStockStatus(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4 font-mono text-sm text-slate-500 whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-base font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.category} · {item.location}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                          {formatCurrency(item.unitPrice, currency)}
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-base font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-sm text-slate-500 tabular-nums whitespace-nowrap">
                          {item.minStock} {item.unit}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                              status.level === 'critical'
                                ? 'text-red-700'
                                : status.level === 'low'
                                  ? 'text-amber-700'
                                  : 'text-green-700'
                            }`}
                          >
                            {status.level === 'normal' ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                            )}
                            <span>{status.label}</span>
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          {confirmDeleteId === item.id ? (
                            <span className="inline-flex items-center gap-3 text-sm">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMaterial(item.id);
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
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenMaterialExit(item.id)}
                                disabled={item.quantity <= 0}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                title="Dar saída deste material"
                              >
                                <PackageMinus className="h-4 w-4" />
                                <span>Saída</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenRestock(item.id)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-green-50 hover:text-green-700"
                                title="Repor quantidade"
                              >
                                <PackagePlus className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditMaterial(item)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                title="Editar material"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              {isManager && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                  title="Apagar material (Apenas Admin)"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {/* Tab 2: Service Prices */}
        {activeSubTab === 'prices' && (
          <div>
            <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
              <p className="text-sm text-slate-600">
                Defina o preço unitário em Kwanzas de cada serviço. Ao clicar no serviço durante o atendimento do cliente, este valor multiplica automaticamente pela quantidade.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Serviço</th>
                    <th className="px-4 py-3.5">Categoria</th>
                    <th className="px-4 py-3.5">Unidade</th>
                    <th className="px-4 py-3.5 text-right">Preço Atual</th>
                    <th className="px-4 py-3.5 text-right">Novo Preço (Kz)</th>
                    <th className="px-6 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredServices.map((srv) => {
                    const draft = priceDrafts[srv.id];
                    const isModified =
                      draft !== undefined &&
                      draft.trim() !== '' &&
                      Number(draft.replace(',', '.')) !== srv.unitPrice;
                    return (
                      <tr key={srv.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4 text-base font-semibold text-slate-900">
                          {srv.name}
                        </td>
                        <td className="px-4 py-4 text-sm text-slate-600">
                          {srv.category}
                        </td>
                        <td className="px-4 py-4 font-mono text-sm text-slate-500">
                          {srv.unitLabel}
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-base font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {srv.unitPrice > 0
                            ? formatCurrency(srv.unitPrice, currency)
                            : 'Por definir'}
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={
                              draft !== undefined ? draft : String(srv.unitPrice)
                            }
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [srv.id]: e.target.value,
                              }))
                            }
                            aria-label={`Preço de ${srv.name}`}
                            className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-right font-mono text-sm font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                          />
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          {confirmDeleteServiceId === srv.id ? (
                            <span className="inline-flex items-center gap-3 text-sm">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteServicePrice(srv.id);
                                  setConfirmDeleteServiceId(null);
                                }}
                                className="font-semibold text-red-700 hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteServiceId(null)}
                                className="text-slate-500 hover:underline"
                              >
                                Cancelar
                              </button>
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveInlinePrice(srv)}
                                disabled={!isModified}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isModified
                                    ? 'bg-blue-900 text-white hover:bg-blue-800'
                                    : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Guardar</span>
                              </button>
                              {isManager && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteServiceId(srv.id)}
                                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                  title="Remover serviço (Apenas Admin)"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Add New Service Row */}
            <form
              onSubmit={handleCreateService}
              className="border-t border-slate-200 bg-slate-50 p-5 sm:p-6"
            >
              <p className="text-sm font-bold text-slate-900">
                Adicionar Novo Serviço ao Preçário
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    required
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    placeholder="Ex: Cópia A3, Plastificação A4..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={newServiceCategory}
                    onChange={(e) => setNewServiceCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  >
                    {CASH_CATEGORIES_IN.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={newServiceUnit}
                    onChange={(e) => setNewServiceUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  >
                    <option value="pág">por pág</option>
                    <option value="un">por un</option>
                    <option value="doc">por doc</option>
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newServicePriceStr}
                    onChange={(e) => setNewServicePriceStr(e.target.value)}
                    placeholder="Kz"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Adicionar</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Tab 3: Movements */}
        {activeSubTab === 'movements' &&
          (filteredMovements.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-base font-semibold text-slate-800">
                Nenhuma movimentação em {formatMonthLabel(selectedMonth)}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Registe uma saída de material ou uma reposição para ver o histórico.
              </p>
              <button
                type="button"
                onClick={() => onOpenMaterialExit()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <PackageMinus className="h-4 w-4" />
                <span>Registar Saída de Material</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Data e Hora</th>
                    <th className="px-4 py-3.5">Movimento</th>
                    <th className="px-4 py-3.5">Material</th>
                    <th className="px-4 py-3.5">Setor</th>
                    <th className="px-4 py-3.5">Responsável</th>
                    <th className="px-4 py-3.5 text-right">Qtd.</th>
                    <th className="px-6 py-3.5 text-right">Saldo Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-mono text-sm text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateBR(mov.date)} · {mov.time}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                            mov.type === 'saida'
                              ? 'text-amber-700'
                              : 'text-green-700'
                          }`}
                        >
                          {mov.type === 'saida' ? (
                            <PackageMinus className="h-4 w-4" />
                          ) : (
                            <PackagePlus className="h-4 w-4" />
                          )}
                          <span>
                            {mov.type === 'saida' ? 'Saída' : 'Reposição'}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-base font-semibold text-slate-900">
                          {mov.materialName}
                        </p>
                        {mov.notes && (
                          <p className="text-xs text-slate-500">{mov.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 whitespace-nowrap">
                        {mov.sector}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                        {mov.responsible}
                      </td>
                      <td
                        className={`px-4 py-4 text-right font-mono text-base font-bold tabular-nums whitespace-nowrap ${
                          mov.type === 'saida'
                            ? 'text-slate-900'
                            : 'text-green-700'
                        }`}
                      >
                        {mov.type === 'saida' ? '-' : '+'}
                        {mov.quantity} {mov.materialUnit}
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-sm text-slate-500 tabular-nums whitespace-nowrap">
                        {mov.balanceAfter} {mov.materialUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
    </div>
  );
};
