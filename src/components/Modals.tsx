import React, { useMemo, useState } from 'react';
import {
  X,
  AlertCircle,
  Plus,
  Minus,
  Trash2,
  Check,
} from 'lucide-react';
import {
  CashEntry,
  CashEntryType,
  CurrencyCode,
  MaterialItem,
  MaterialUnit,
  MovementType,
  PaymentMethod,
  ServicePriceItem,
} from '../types/inugest';
import {
  CASH_CATEGORIES_IN,
  CASH_CATEGORIES_OUT,
  MATERIAL_CATEGORIES,
  OFFICE_SECTORS,
} from '../data/seedData';
import {
  formatCurrency,
  getCurrentTimeHHMM,
  getTodayISO,
} from '../utils/formatters';

/* -------------------------------------------------------------------------- */
/* 1. Unified Customer Service & Sale Modal (Caixa + Stock + Troco)           */
/* -------------------------------------------------------------------------- */

export interface StockDeductionDraft {
  materialId: string;
  quantity: number;
}

interface ServiceLineDraft {
  serviceId: string;
  name: string;
  category: string;
  unitLabel: string;
  unitPrice: number;
  quantity: number;
}

interface ServiceSaleModalProps {
  materials: MaterialItem[];
  servicePrices: ServicePriceItem[];
  defaultOfficer: string;
  currency: CurrencyCode;
  onClose: () => void;
  onComplete: (payload: {
    description: string;
    category: string;
    paymentMethod: PaymentMethod;
    amount: number;
    amountReceived?: number;
    changeAmount?: number;
    date: string;
    time: string;
    officer: string;
    documentRef: string;
    notes?: string;
    deductions: StockDeductionDraft[];
  }) => void;
}

const PAYMENT_BUTTONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'Dinheiro', label: 'Dinheiro' },
  { value: 'Multicaixa / TPA', label: 'Multicaixa / TPA' },
  { value: 'Transferência', label: 'Transferência' },
  { value: 'RUPE / Guia', label: 'RUPE / Guia' },
];

export const ServiceSaleModal: React.FC<ServiceSaleModalProps> = ({
  materials,
  servicePrices,
  defaultOfficer,
  currency,
  onClose,
  onComplete,
}) => {
  const [serviceLines, setServiceLines] = useState<ServiceLineDraft[]>([]);
  const [deductions, setDeductions] = useState<StockDeductionDraft[]>([]);
  const [manualCategory, setManualCategory] = useState<string | null>(null);
  const [manualDescription, setManualDescription] = useState<string | null>(
    null
  );
  const [manualAmountStr, setManualAmountStr] = useState<string | null>(null);

  const [receivedStr, setReceivedStr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Dinheiro');
  const [officer, setOfficer] = useState(defaultOfficer);
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [documentRef, setDocumentRef] = useState('');
  const [notes, setNotes] = useState('');

  const availableMaterials = useMemo(
    () => materials.filter((m) => m.quantity > 0),
    [materials]
  );
  const [pickerMaterialId, setPickerMaterialId] = useState(
    availableMaterials[0]?.id || ''
  );
  const [pickerQtyStr, setPickerQtyStr] = useState('1');
  const [showStockPicker, setShowStockPicker] = useState(false);
  const [error, setError] = useState('');

  const servicesSubtotal = useMemo(
    () =>
      serviceLines.reduce(
        (sum, line) => sum + line.unitPrice * line.quantity,
        0
      ),
    [serviceLines]
  );

  const productsSubtotal = useMemo(
    () =>
      deductions.reduce((sum, item) => {
        const mat = materials.find((m) => m.id === item.materialId);
        return sum + (mat ? mat.unitPrice * item.quantity : 0);
      }, 0),
    [deductions, materials]
  );

  const computedTotal = servicesSubtotal + productsSubtotal;

  const autoDescription = useMemo(() => {
    const srvParts = serviceLines.map(
      (l) => `${l.name} (${l.quantity} ${l.unitLabel})`
    );
    const prodParts = deductions.map((d) => {
      const mat = materials.find((m) => m.id === d.materialId);
      return mat ? `${mat.name} (${d.quantity} ${mat.unit})` : '';
    });
    return [...srvParts, ...prodParts].filter(Boolean).join(' + ');
  }, [serviceLines, deductions, materials]);

  const autoCategory = useMemo(() => {
    if (serviceLines.length > 0) return serviceLines[0].category;
    if (deductions.length > 0) return 'Venda de Material Escolar';
    return CASH_CATEGORIES_IN[0];
  }, [serviceLines, deductions]);

  const description =
    manualDescription !== null ? manualDescription : autoDescription;
  const category = manualCategory !== null ? manualCategory : autoCategory;
  const amountStr =
    manualAmountStr !== null
      ? manualAmountStr
      : computedTotal > 0
        ? String(computedTotal)
        : '';

  const handleClickService = (srv: ServicePriceItem) => {
    setManualAmountStr(null);
    setManualCategory(null);
    setServiceLines((prev) => {
      const exists = prev.find((l) => l.serviceId === srv.id);
      if (exists) {
        return prev.map((l) =>
          l.serviceId === srv.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          serviceId: srv.id,
          name: srv.name,
          category: srv.category,
          unitLabel: srv.unitLabel,
          unitPrice: srv.unitPrice,
          quantity: 1,
        },
      ];
    });
    setError('');
  };

  const handleUpdateServiceQty = (serviceId: string, nextQty: number) => {
    setManualAmountStr(null);
    if (Number.isNaN(nextQty) || nextQty < 1) return;
    setServiceLines((prev) =>
      prev.map((l) =>
        l.serviceId === serviceId ? { ...l, quantity: Math.floor(nextQty) } : l
      )
    );
  };

  const handleUpdateServicePrice = (serviceId: string, rawPrice: string) => {
    setManualAmountStr(null);
    const parsed = Number(rawPrice.replace(',', '.'));
    if (rawPrice.trim() === '') {
      setServiceLines((prev) =>
        prev.map((l) =>
          l.serviceId === serviceId ? { ...l, unitPrice: 0 } : l
        )
      );
      return;
    }
    if (Number.isNaN(parsed) || parsed < 0) return;
    setServiceLines((prev) =>
      prev.map((l) =>
        l.serviceId === serviceId ? { ...l, unitPrice: parsed } : l
      )
    );
  };

  const handleRemoveServiceLine = (serviceId: string) => {
    setManualAmountStr(null);
    setServiceLines((prev) => prev.filter((l) => l.serviceId !== serviceId));
  };

  const handleAddStockItem = () => {
    const mat = materials.find((m) => m.id === pickerMaterialId);
    const qty = Number(pickerQtyStr);
    if (!mat) return;
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('A quantidade a retirar do stock deve ser maior que zero.');
      return;
    }

    const alreadySelected =
      deductions.find((d) => d.materialId === mat.id)?.quantity || 0;
    if (alreadySelected + qty > mat.quantity) {
      setError(
        `Stock insuficiente para "${mat.name}". Disponível: ${mat.quantity} ${mat.unit}.`
      );
      return;
    }

    setManualAmountStr(null);
    setDeductions((prev) => {
      const exists = prev.find((d) => d.materialId === mat.id);
      if (exists) {
        return prev.map((d) =>
          d.materialId === mat.id ? { ...d, quantity: d.quantity + qty } : d
        );
      }
      return [...prev, { materialId: mat.id, quantity: qty }];
    });

    setPickerQtyStr('1');
    setError('');
  };

  const handleUpdateDeductionQty = (materialId: string, nextQty: number) => {
    const mat = materials.find((m) => m.id === materialId);
    if (!mat || Number.isNaN(nextQty) || nextQty < 1) return;
    if (nextQty > mat.quantity) {
      setError(
        `Stock insuficiente para "${mat.name}". Máximo disponível: ${mat.quantity} ${mat.unit}.`
      );
      return;
    }
    setManualAmountStr(null);
    setDeductions((prev) =>
      prev.map((d) =>
        d.materialId === materialId ? { ...d, quantity: Math.floor(nextQty) } : d
      )
    );
    setError('');
  };

  const handleRemoveDeduction = (materialId: string) => {
    setManualAmountStr(null);
    setDeductions((prev) => prev.filter((d) => d.materialId !== materialId));
  };

  const parsedTotal = Number(amountStr.replace(',', '.'));
  const parsedReceived = Number(receivedStr.replace(',', '.'));
  const hasTotal = !Number.isNaN(parsedTotal) && parsedTotal > 0;
  const hasReceived =
    receivedStr.trim() !== '' &&
    !Number.isNaN(parsedReceived) &&
    parsedReceived >= 0;
  const changeValue = hasTotal && hasReceived ? parsedReceived - parsedTotal : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Clique num serviço ou produto, ou escreva a descrição do pedido.');
      return;
    }
    if (!hasTotal) {
      setError('Digite o preço ou o valor total a pagar em Kwanzas.');
      return;
    }
    if (hasReceived && parsedReceived < parsedTotal) {
      setError(
        `O valor entregue pelo cliente (${formatCurrency(parsedReceived, currency)}) é menor que o total (${formatCurrency(parsedTotal, currency)}).`
      );
      return;
    }

    for (const d of deductions) {
      const mat = materials.find((m) => m.id === d.materialId);
      if (!mat || d.quantity > mat.quantity) {
        setError(
          `Quantidade acima do disponível para ${mat?.name || 'material selecionado'}.`
        );
        return;
      }
    }

    const changeNote =
      hasReceived && changeValue > 0
        ? `Recebido: ${formatCurrency(parsedReceived, currency)} · Troco: ${formatCurrency(changeValue, currency)}`
        : '';

    const combinedNotes = [notes.trim(), changeNote].filter(Boolean).join(' · ');

    onComplete({
      description: description.trim(),
      category,
      paymentMethod,
      amount: parsedTotal,
      amountReceived: hasReceived ? parsedReceived : undefined,
      changeAmount: hasReceived && changeValue > 0 ? changeValue : undefined,
      date,
      time,
      officer: officer.trim() || defaultOfficer,
      documentRef: documentRef.trim(),
      notes: combinedNotes || undefined,
      deductions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-sale-title"
        className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h2
              id="service-sale-title"
              className="font-display text-xl font-bold text-slate-900"
            >
              Atender Cliente (Serviço ou Venda)
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Clique no serviço ou produto, ajuste a quantidade e o total atualiza sozinho.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Passo 1: Escolher Serviço com Preço e Quantidade */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">
                1. Clique no serviço que o cliente pediu
              </p>
              <span className="text-xs text-slate-500">
                Preços editáveis no separador Stock e Preços
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {servicePrices.map((srv) => {
                const activeLine = serviceLines.find(
                  (l) => l.serviceId === srv.id
                );
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => handleClickService(srv)}
                    className={`flex flex-col justify-between rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      activeLine
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm font-semibold leading-snug">
                      {srv.name}
                    </span>
                    <span
                      className={`mt-1 font-mono text-xs tabular-nums ${
                        activeLine ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {srv.unitPrice > 0
                        ? `${formatCurrency(srv.unitPrice, currency)} / ${srv.unitLabel}`
                        : 'Definir preço'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Service Lines with Live Quantity x Unit Price */}
            {serviceLines.length > 0 && (
              <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                {serviceLines.map((line) => {
                  const lineTotal = line.unitPrice * line.quantity;
                  return (
                    <div
                      key={line.serviceId}
                      className="flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900">
                          {line.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>Preço unitário (Kz):</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={line.unitPrice === 0 ? '' : String(line.unitPrice)}
                            placeholder="0"
                            onChange={(e) =>
                              handleUpdateServicePrice(
                                line.serviceId,
                                e.target.value
                              )
                            }
                            aria-label={`Preço unitário de ${line.name}`}
                            className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                          />
                          <span>/ {line.unitLabel}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        {/* Quantity Stepper */}
                        <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateServiceQty(
                                line.serviceId,
                                line.quantity - 1
                              )
                            }
                            disabled={line.quantity <= 1}
                            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              handleUpdateServiceQty(
                                line.serviceId,
                                Number(e.target.value)
                              )
                            }
                            aria-label={`Quantidade de ${line.name}`}
                            className="w-14 border-x border-slate-200 py-1 text-center font-mono text-sm font-bold text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateServiceQty(
                                line.serviceId,
                                line.quantity + 1
                              )
                            }
                            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="min-w-[96px] text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {formatCurrency(lineTotal, currency)}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleRemoveServiceLine(line.serviceId)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                          title="Remover serviço"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-3">
              <label className="block text-xs font-semibold text-slate-500">
                Descrição do atendimento (preenchida automaticamente ou edite se precisar)
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setManualDescription(e.target.value)}
                placeholder="Ex: Impressão a Preto (10 pág) + 2 cadernos..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Passo 2: Saiu produto do stock? */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  2. Saiu algum produto do stock? (Cadernos, esferográficas, etc.)
                </p>
                <p className="text-xs text-slate-500">
                  Ao adicionar, o preço multiplica pela quantidade e desconta do stock.
                </p>
              </div>
              {!showStockPicker && availableMaterials.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowStockPicker(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Escolher Produto do Stock</span>
                </button>
              )}
            </div>

            {showStockPicker && availableMaterials.length > 0 && (
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-600">
                    Produto em Stock
                  </label>
                  <select
                    value={pickerMaterialId}
                    onChange={(e) => setPickerMaterialId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  >
                    {availableMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} — {formatCurrency(m.unitPrice, currency)} (Tem{' '}
                        {m.quantity} {m.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-28">
                  <label className="block text-xs font-semibold text-slate-600">
                    Quantidade
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={pickerQtyStr}
                    onChange={(e) => setPickerQtyStr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddStockItem}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            )}

            {deductions.length > 0 && (
              <div className="mt-3 space-y-2">
                <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {deductions.map((d) => {
                    const mat = materials.find((m) => m.id === d.materialId);
                    if (!mat) return null;
                    const lineTotal = mat.unitPrice * d.quantity;
                    return (
                      <li
                        key={d.materialId}
                        className="flex flex-col gap-2 px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">
                            {mat.name}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {formatCurrency(mat.unitPrice, currency)} / {mat.unit}{' '}
                            · Disponível: {mat.quantity}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateDeductionQty(
                                  d.materialId,
                                  d.quantity - 1
                                )
                              }
                              disabled={d.quantity <= 1}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={mat.quantity}
                              value={d.quantity}
                              onChange={(e) =>
                                handleUpdateDeductionQty(
                                  d.materialId,
                                  Number(e.target.value)
                                )
                              }
                              className="w-12 border-x border-slate-200 py-1 text-center font-mono text-xs font-bold text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateDeductionQty(
                                  d.materialId,
                                  d.quantity + 1
                                )
                              }
                              disabled={d.quantity >= mat.quantity}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="min-w-[88px] text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatCurrency(lineTotal, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDeduction(d.materialId)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                            title="Remover produto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {productsSubtotal > 0 && (
                  <p className="text-right font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    Total dos produtos: {formatCurrency(productsSubtotal, currency)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Passo 3: Valor a Pagar, Valor Entregue & Cálculo de Troco */}
          <div>
            <p className="text-sm font-bold text-slate-900">
              3. Pagamento e Troco (Kwanzas)
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Total a Pagar (Kz)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="Ex: 500"
                  value={amountStr}
                  onChange={(e) => setManualAmountStr(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-xl font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Valor que o Cliente Deu (opcional, para troco)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex: 1000"
                  value={receivedStr}
                  onChange={(e) => setReceivedStr(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-xl font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
            </div>

            {/* Live Troco Box */}
            {hasTotal && hasReceived && (
              <div
                className={`mt-3 flex items-center justify-between rounded-lg border px-4 py-3 ${
                  changeValue < 0
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : changeValue > 0
                      ? 'border-green-200 bg-green-50 text-green-800'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <span className="text-sm font-semibold">
                  {changeValue < 0
                    ? 'Valor insuficiente — Falta:'
                    : changeValue > 0
                      ? 'Troco a devolver ao cliente:'
                      : 'Valor exato (sem troco):'}
                </span>
                <span className="font-mono text-lg font-bold tabular-nums">
                  {formatCurrency(Math.abs(changeValue), currency)}
                </span>
              </div>
            )}

            <div className="mt-3">
              <label className="block text-xs font-semibold text-slate-600">
                Forma de Pagamento
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAYMENT_BUTTONS.map((pm) => (
                  <button
                    key={pm.value}
                    type="button"
                    onClick={() => setPaymentMethod(pm.value)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      paymentMethod === pm.value
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional extra details compact row */}
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Data
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Hora
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Nº Recibo (opcional)
              </label>
              <input
                type="text"
                value={documentRef}
                onChange={(e) => setDocumentRef(e.target.value)}
                placeholder="Ex: REC-01"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Funcionário
              </label>
              <input
                type="text"
                required
                value={officer}
                onChange={(e) => setOfficer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observação opcional (ex: nome do cliente ou detalhe do trabalho)..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 focus:border-blue-800 focus:outline-none"
            />
          </div>

          {/* Clear Summary Bar + Submit */}
          <div className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-600">
              {hasTotal ? (
                <>
                  Entra{' '}
                  <span className="font-mono font-bold text-green-700">
                    {formatCurrency(parsedTotal, currency)}
                  </span>{' '}
                  no caixa
                  {deductions.length > 0
                    ? ` e desconta ${deductions.length} produto(s) do stock.`
                    : '.'}
                </>
              ) : (
                'Clique num serviço ou digite o valor total em Kz.'
              )}
            </p>

            <div className="flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Check className="h-4 w-4" />
                <span>Concluir Atendimento</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Cash Entry Modal (Expenses like Taxi / Purchases, or Edit)              */
/* -------------------------------------------------------------------------- */

interface CashEntryModalProps {
  initialEntry: CashEntry | null;
  defaultOfficer: string;
  onClose: () => void;
  onSave: (
    entryData: Omit<CashEntry, 'id' | 'syncStatus' | 'createdAt'>,
    existingId?: string
  ) => void;
}

const EXPENSE_PRESETS = [
  {
    label: 'Táxi / Transporte',
    cat: 'Táxi / Transporte',
    desc: 'Táxi para deslocação / compras do escritório',
  },
  {
    label: 'Papel / Tinta',
    cat: 'Compra de Papel e Tintas',
    desc: 'Compra de papel A4 / tintas para impressora',
  },
  {
    label: 'Material Escolar',
    cat: 'Compra de Material Escolar',
    desc: 'Compra de material escolar para revenda',
  },
  {
    label: 'Água / Lanche',
    cat: 'Alimentação / Água',
    desc: 'Água / alimentação no trabalho',
  },
  {
    label: 'Energia / Internet',
    cat: 'Energia / Internet / Saldo',
    desc: 'Recarga de internet / energia',
  },
  {
    label: 'Manutenção',
    cat: 'Manutenção de Equipamentos',
    desc: 'Reparação / manutenção de impressora',
  },
];

export const CashEntryModal: React.FC<CashEntryModalProps> = ({
  initialEntry,
  defaultOfficer,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<CashEntryType>(
    initialEntry?.type || 'saida'
  );
  const [date, setDate] = useState(initialEntry?.date || getTodayISO());
  const [time, setTime] = useState(
    initialEntry?.time || getCurrentTimeHHMM()
  );
  const [description, setDescription] = useState(
    initialEntry?.description ||
      (initialEntry ? '' : EXPENSE_PRESETS[0].desc)
  );
  const [category, setCategory] = useState(
    initialEntry?.category ||
      (initialEntry?.type === 'entrada'
        ? CASH_CATEGORIES_IN[0]
        : CASH_CATEGORIES_OUT[0])
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialEntry?.paymentMethod || 'Dinheiro'
  );
  const [documentRef, setDocumentRef] = useState(
    initialEntry?.documentRef || ''
  );
  const [amountStr, setAmountStr] = useState(
    initialEntry ? String(initialEntry.amount) : ''
  );
  const [officer, setOfficer] = useState(
    initialEntry?.officer || defaultOfficer
  );
  const [notes, setNotes] = useState(initialEntry?.notes || '');
  const [error, setError] = useState('');

  const categories =
    type === 'entrada' ? CASH_CATEGORIES_IN : CASH_CATEGORIES_OUT;

  const handleTypeSwitch = (nextType: CashEntryType) => {
    setType(nextType);
    const nextList =
      nextType === 'entrada' ? CASH_CATEGORIES_IN : CASH_CATEGORIES_OUT;
    if (!nextList.includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(amountStr.replace(',', '.'));
    if (!description.trim()) {
      setError('Escreva o motivo da saída ou entrada.');
      return;
    }
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('Informe um valor em Kwanzas maior que zero.');
      return;
    }
    onSave(
      {
        date,
        time,
        type,
        description: description.trim(),
        category,
        paymentMethod,
        documentRef: documentRef.trim(),
        amount: parsed,
        officer: officer.trim() || defaultOfficer,
        notes: notes.trim() || undefined,
      },
      initialEntry?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cash-modal-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h2
              id="cash-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {initialEntry
                ? 'Editar Registo de Caixa'
                : 'Registar Despesa ou Saída de Caixa'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Anote táxi, compras de material, internet, água ou qualquer saída de dinheiro.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => handleTypeSwitch('saida')}
              className={`rounded-md py-2.5 text-sm font-semibold transition-colors ${
                type === 'saida'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saída / Despesa (Kz)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('entrada')}
              className={`rounded-md py-2.5 text-sm font-semibold transition-colors ${
                type === 'entrada'
                  ? 'bg-white text-green-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrada de Valor (Kz)
            </button>
          </div>

          {type === 'saida' && !initialEntry && (
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Tipo de despesa (clique para preencher):
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXPENSE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setCategory(preset.cat);
                      setDescription(preset.desc);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      category === preset.cat
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Valor Gasto / Recebido (Kz)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                autoFocus
                placeholder="Ex: 2000"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-lg font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                <option value="Dinheiro">Dinheiro (Numerário)</option>
                <option value="Multicaixa / TPA">Multicaixa / TPA</option>
                <option value="Transferência">Transferência</option>
                <option value="RUPE / Guia">RUPE / Guia</option>
                <option value="Depósito">Depósito</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Descrição
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Táxi para ir comprar resmas, água, internet..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Nº Factura / Recibo (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: FT-319"
                value={documentRef}
                onChange={(e) => setDocumentRef(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Data
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Hora
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Funcionário
              </label>
              <input
                type="text"
                required
                value={officer}
                onChange={(e) => setOfficer(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Nota adicional (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alguma observação importante..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`min-h-[44px] rounded-lg px-5 py-2.5 text-sm font-semibold text-white ${
                type === 'saida'
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-blue-900 hover:bg-blue-800'
              }`}
            >
              {initialEntry
                ? 'Guardar Alterações'
                : type === 'saida'
                  ? 'Registar Saída / Despesa'
                  : 'Guardar Entrada'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Material Movement Modal (Saída Interna or Reposição de Stock)           */
/* -------------------------------------------------------------------------- */

interface MaterialMovementModalProps {
  mode: MovementType;
  materials: MaterialItem[];
  preselectedMaterialId?: string;
  defaultOfficer: string;
  onClose: () => void;
  onSubmit: (payload: {
    materialId: string;
    type: MovementType;
    quantity: number;
    date: string;
    time: string;
    sector: string;
    responsible: string;
    notes?: string;
  }) => void;
}

export const MaterialMovementModal: React.FC<MaterialMovementModalProps> = ({
  mode,
  materials,
  preselectedMaterialId,
  defaultOfficer,
  onClose,
  onSubmit,
}) => {
  const availableList =
    mode === 'saida'
      ? materials.filter((m) => m.quantity > 0)
      : materials;

  const initialId =
    preselectedMaterialId &&
    availableList.some((m) => m.id === preselectedMaterialId)
      ? preselectedMaterialId
      : availableList[0]?.id || '';

  const [materialId, setMaterialId] = useState(initialId);
  const [quantityStr, setQuantityStr] = useState('1');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [sector, setSector] = useState(
    mode === 'saida' ? OFFICE_SECTORS[0] : 'Compra / Fornecedor'
  );
  const [responsible, setResponsible] = useState(defaultOfficer);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const selectedMaterial = materials.find((m) => m.id === materialId);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantityStr);
    if (!selectedMaterial) {
      setError('Escolha um produto da lista.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('Informe uma quantidade válida maior que zero.');
      return;
    }
    if (mode === 'saida' && qty > selectedMaterial.quantity) {
      setError(
        `Quantidade indisponível. Só existem ${selectedMaterial.quantity} ${selectedMaterial.unit} no stock.`
      );
      return;
    }

    onSubmit({
      materialId: selectedMaterial.id,
      type: mode,
      quantity: qty,
      date,
      time,
      sector: sector.trim() || OFFICE_SECTORS[0],
      responsible: responsible.trim() || defaultOfficer,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mov-modal-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="mov-modal-title"
            className="font-display text-lg font-bold text-slate-900"
          >
            {mode === 'saida'
              ? 'Tirar Material do Stock (Uso Interno)'
              : 'Adicionar Stock (Reposição)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-5 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {availableList.length === 0 ? (
            <p className="text-base text-slate-600">
              {mode === 'saida'
                ? 'Não há produtos disponíveis no stock neste momento.'
                : 'Registe pelo menos um produto no stock antes de fazer uma reposição.'}
            </p>
          ) : (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Qual produto?
                </label>
                <select
                  value={materialId}
                  onChange={(e) => {
                    setMaterialId(e.target.value);
                    setError('');
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                >
                  {availableList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — Disponível: {item.quantity} {item.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Quantidade ({selectedMaterial?.unit || 'un'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={
                      mode === 'saida' ? selectedMaterial?.quantity : undefined
                    }
                    required
                    value={quantityStr}
                    onChange={(e) => setQuantityStr(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-lg font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Hora
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    {mode === 'saida' ? 'Uso / Destino da Saída' : 'Origem / Factura'}
                  </label>
                  {mode === 'saida' ? (
                    <select
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                    >
                      {OFFICE_SECTORS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      placeholder="Ex: Compra direta / Factura 123"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Funcionário
                  </label>
                  <input
                    type="text"
                    required
                    value={responsible}
                    onChange={(e) => setResponsible(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Observação (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Abastecimento da impressora..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            {availableList.length > 0 && (
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {mode === 'saida' ? 'Confirmar Saída' : 'Confirmar Reposição'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Material Catalog Form Modal (Create / Edit Product with Unit Price)     */
/* -------------------------------------------------------------------------- */

interface MaterialFormModalProps {
  initialItem: MaterialItem | null;
  nextCodeSuggestion: string;
  onClose: () => void;
  onSave: (
    data: Omit<MaterialItem, 'id' | 'updatedAt' | 'syncStatus'>,
    existingId?: string
  ) => void;
}

export const MaterialFormModal: React.FC<MaterialFormModalProps> = ({
  initialItem,
  nextCodeSuggestion,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState(initialItem?.code || nextCodeSuggestion);
  const [name, setName] = useState(initialItem?.name || '');
  const [category, setCategory] = useState(
    initialItem?.category || MATERIAL_CATEGORIES[0]
  );
  const [unit, setUnit] = useState<MaterialUnit>(initialItem?.unit || 'un');
  const [unitPriceStr, setUnitPriceStr] = useState(
    initialItem ? String(initialItem.unitPrice) : '0'
  );
  const [quantityStr, setQuantityStr] = useState(
    initialItem ? String(initialItem.quantity) : '0'
  );
  const [minStockStr, setMinStockStr] = useState(
    initialItem ? String(initialItem.minStock) : '5'
  );
  const [location, setLocation] = useState(
    initialItem?.location || 'Prateleira A1'
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantityStr);
    const min = Number(minStockStr);
    const price = Number(unitPriceStr.replace(',', '.'));
    if (!name.trim()) {
      setError('Escreva o nome do produto ou material.');
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setError('O preço unitário em Kz deve ser zero ou maior.');
      return;
    }
    if (Number.isNaN(qty) || qty < 0 || Number.isNaN(min) || min < 0) {
      setError('As quantidades devem ser números iguais ou maiores que zero.');
      return;
    }
    onSave(
      {
        code: code.trim() || nextCodeSuggestion,
        name: name.trim(),
        category,
        unit,
        unitPrice: price,
        quantity: Math.floor(qty),
        minStock: Math.floor(min),
        location: location.trim() || 'Balcão',
      },
      initialItem?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mat-modal-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="mat-modal-title"
            className="font-display text-lg font-bold text-slate-900"
          >
            {initialItem
              ? 'Editar Produto do Stock'
              : 'Registar Novo Produto no Stock'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Código
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700">
                Nome do Produto / Material
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Caderno A4, Esferográfica, Resma..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Unidade
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as MaterialUnit)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                <option value="un">Unidade (un)</option>
                <option value="resma">Resma (resma)</option>
                <option value="cx">Caixa (cx)</option>
                <option value="pct">Pacote (pct)</option>
                <option value="frasco">Frasco (frasco)</option>
                <option value="rolo">Rolo (rolo)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Preço Unitário (Kz)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="Ex: 1500"
                value={unitPriceStr}
                onChange={(e) => setUnitPriceStr(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 font-mono text-base font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Onde fica guardado?
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Quantidade no Stock
              </label>
              <input
                type="number"
                min={0}
                required
                value={quantityStr}
                onChange={(e) => setQuantityStr(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 font-mono text-base font-bold text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Avisar quando faltar
              </label>
              <input
                type="number"
                min={0}
                required
                value={minStockStr}
                onChange={(e) => setMinStockStr(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 font-mono text-base text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              {initialItem ? 'Guardar Produto' : 'Guardar no Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};



