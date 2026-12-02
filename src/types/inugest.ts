export type ViewTab =
  | 'dashboard'
  | 'admin'
  | 'inventory'
  | 'cashflow'
  | 'reports'
  | 'settings';

export type CurrencyCode = 'AOA' | 'BRL' | 'EUR' | 'USD';

export type CashEntryType = 'entrada' | 'saida';

export type PaymentMethod =
  | 'Dinheiro'
  | 'Multicaixa / TPA'
  | 'Transferência'
  | 'RUPE / Guia'
  | 'Depósito';

export interface CashEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type: CashEntryType;
  description: string;
  category: string;
  paymentMethod: PaymentMethod;
  documentRef: string;
  amount: number;
  amountReceived?: number;
  changeAmount?: number;
  officer: string;
  notes?: string;
  syncStatus: 'local' | 'synced';
  createdAt: string;
}

export type MaterialUnit = 'un' | 'resma' | 'cx' | 'pct' | 'frasco' | 'rolo';

export interface MaterialItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: MaterialUnit;
  unitPrice: number;
  quantity: number;
  minStock: number;
  location: string;
  updatedAt: string;
  syncStatus: 'local' | 'synced';
}

export interface ServicePriceItem {
  id: string;
  name: string;
  category: string;
  unitLabel: string;
  unitPrice: number;
}

export type MovementType = 'saida' | 'entrada';

export interface MaterialMovement {
  id: string;
  materialId: string;
  materialName: string;
  materialUnit: MaterialUnit;
  type: MovementType;
  quantity: number;
  balanceAfter: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  sector: string;
  responsible: string;
  notes?: string;
  syncStatus: 'local' | 'synced';
  createdAt: string;
}

export interface OfficeSettings {
  officeName: string;
  departmentCode: string;
  cityState: string;
  managerName: string;
  operatorName: string;
  currency: CurrencyCode;
  autoMonthlyReportDay: number;
  v2SyncEndpoint: string;
  v2BranchId: string;
  clerkEmails: string[];
  clerkPin?: string;
}

export interface CloudSyncState {
  officeId: string | null;
  role: 'manager' | 'clerk' | 'offline';
  userEmail: string | null;
  userName: string | null;
  isOnline: boolean;
  isSyncing: boolean;
  pendingLocalCount: number;
  lastSyncedAt: string | null;
  syncError: string | null;
}

export interface InuGestDatabase {
  materials: MaterialItem[];
  movements: MaterialMovement[];
  cashEntries: CashEntry[];
  servicePrices: ServicePriceItem[];
  settings: OfficeSettings;
}

export interface DailyCashSummary {
  date: string;
  totalIn: number;
  totalOut: number;
  net: number;
  entryCount: number;
}

export interface MonthlyReportSummary {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  totalCashIn: number;
  totalCashOut: number;
  netBalance: number;
  cashEntryCount: number;
  activeDaysCount: number;
  dailyAverageIn: number;
  byPaymentMethod: Array<{ method: string; total: number; count: number }>;
  byCategory: Array<{ category: string; total: number; count: number }>;
  dailySummaries: DailyCashSummary[];
  totalMaterialExits: number;
  totalMaterialRestocks: number;
  materialExitEvents: number;
  topConsumedMaterials: Array<{
    materialName: string;
    unit: string;
    quantity: number;
  }>;
  consumptionBySector: Array<{
    sector: string;
    totalUnits: number;
    events: number;
  }>;
  lowStockItems: MaterialItem[];
  monthCashEntries: CashEntry[];
  monthMovements: MaterialMovement[];
}
