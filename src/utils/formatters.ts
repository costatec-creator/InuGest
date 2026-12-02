import { CurrencyCode, MaterialItem } from '../types/inugest';

const CURRENCY_LOCALE_MAP: Record<CurrencyCode, { locale: string; symbol: string }> = {
  AOA: { locale: 'pt-PT', symbol: 'Kz' },
  BRL: { locale: 'pt-BR', symbol: 'R$' },
  EUR: { locale: 'pt-PT', symbol: '€' },
  USD: { locale: 'en-US', symbol: 'US$' },
};

export function formatCurrency(value: number, currency: CurrencyCode = 'AOA'): string {
  const cfg = CURRENCY_LOCALE_MAP[currency] || CURRENCY_LOCALE_MAP.AOA;
  if (currency === 'AOA') {
    const formatted = new Intl.NumberFormat('pt-PT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
    return `${formatted} Kz`;
  }
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES[monthIdx]} de ${yearStr}`;
}

export function getShortMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES[monthIdx].slice(0, 3)}/${yearStr}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export type StockStatusLevel = 'normal' | 'low' | 'critical';

export function getStockStatus(item: MaterialItem): {
  level: StockStatusLevel;
  label: string;
} {
  if (item.quantity <= 0 || item.quantity <= Math.max(1, Math.floor(item.minStock * 0.5))) {
    return { level: 'critical', label: 'Crítico' };
  }
  if (item.quantity <= item.minStock) {
    return { level: 'low', label: 'Estoque Baixo' };
  }
  return { level: 'normal', label: 'Normal' };
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
