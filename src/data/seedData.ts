import {
  CashEntry,
  DailyCashSummary,
  InuGestDatabase,
  MaterialItem,
  MaterialMovement,
  MonthlyReportSummary,
  OfficeSettings,
  ServicePriceItem,
} from '../types/inugest';
import { formatMonthLabel, getTodayISO } from '../utils/formatters';

const STORAGE_KEY = 'inugest_office_db_aoa_v5';

export const CASH_CATEGORIES_IN = [
  'Impressão a Preto',
  'Impressão a Cores',
  'Digitalização (Scan)',
  'Fotos Tipo Passe',
  'Venda de Material Escolar',
  'Criação de CV e Documentos',
  'Trabalhos Escolares e Digitação',
  'Encadernação e Plastificação',
  'Outros Serviços',
];

export const CASH_CATEGORIES_OUT = [
  'Táxi / Transporte',
  'Compra de Papel e Tintas',
  'Compra de Material Escolar',
  'Alimentação / Água',
  'Manutenção de Equipamentos',
  'Energia / Internet / Saldo',
  'Outras Despesas',
];

export const MATERIAL_CATEGORIES = [
  'Papel e Impressão',
  'Tintas e Toners',
  'Fotografia e Passe',
  'Material Escolar (Venda)',
  'Encadernação e Plastificação',
];

export const OFFICE_SECTORS = [
  'Balcão de Impressão e Cópias',
  'Venda ao Cliente (Balcão)',
  'Estúdio Foto Tipo Passe',
  'Digitação / CV e Trabalhos',
  'Encadernação e Plastificação',
];

export const DEFAULT_SERVICE_PRICES: ServicePriceItem[] = [
  {
    id: 'srv-1',
    name: 'Impressão a Preto',
    category: 'Impressão a Preto',
    unitLabel: 'pág',
    unitPrice: 20,
  },
  {
    id: 'srv-2',
    name: 'Impressão Preto c/ Fundo',
    category: 'Impressão a Preto',
    unitLabel: 'pág',
    unitPrice: 50,
  },
  {
    id: 'srv-3',
    name: 'Impressão a Cores',
    category: 'Impressão a Cores',
    unitLabel: 'pág',
    unitPrice: 100,
  },
  {
    id: 'srv-4',
    name: 'Foto Tipo Passe',
    category: 'Fotos Tipo Passe',
    unitLabel: 'un',
    unitPrice: 0,
  },
  {
    id: 'srv-5',
    name: 'Digitalização (Scan)',
    category: 'Digitalização (Scan)',
    unitLabel: 'pág',
    unitPrice: 0,
  },
  {
    id: 'srv-6',
    name: 'Criar CV / Documento',
    category: 'Criação de CV e Documentos',
    unitLabel: 'un',
    unitPrice: 0,
  },
  {
    id: 'srv-7',
    name: 'Trabalho Escolar',
    category: 'Trabalhos Escolares e Digitação',
    unitLabel: 'un',
    unitPrice: 0,
  },
  {
    id: 'srv-8',
    name: 'Encadernação / Plastificação',
    category: 'Encadernação e Plastificação',
    unitLabel: 'un',
    unitPrice: 0,
  },
];

export const DEFAULT_SETTINGS: OfficeSettings = {
  officeName: 'Escritório Público — Impressão, Documentos & Papelaria',
  departmentCode: 'Balcão Único / Serviços & Material Escolar',
  cityState: 'Luanda — Angola',
  managerName: 'Dr. Inocêncio Ferreira',
  operatorName: 'Ana Paula Ribeiro',
  currency: 'AOA',
  autoMonthlyReportDay: 1,
  v2SyncEndpoint: '',
  v2BranchId: 'UNIDADE-CENTRAL-01',
  clerkEmails: [],
  clerkPin: '0000',
};

function buildSeedDatabase(): InuGestDatabase {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);
  const [yStr, mStr] = currentMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const prevDate = new Date(year, month - 2, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const materials: MaterialItem[] = [
    {
      id: 'mat-1',
      code: 'MAT-001',
      name: 'Papel Sulfite A4 75g (Resma 500 fls)',
      category: 'Papel e Impressão',
      unit: 'resma',
      unitPrice: 7500,
      quantity: 24,
      minStock: 10,
      location: 'Prateleira A1',
      updatedAt: `${currentMonth}-02`,
      syncStatus: 'local',
    },
    {
      id: 'mat-2',
      code: 'MAT-002',
      name: 'Papel Fotográfico Brilhante (Tipo Passe)',
      category: 'Fotografia e Passe',
      unit: 'pct',
      unitPrice: 4500,
      quantity: 2,
      minStock: 4,
      location: 'Gaveta Balcão Foto',
      updatedAt: `${currentMonth}-02`,
      syncStatus: 'local',
    },
    {
      id: 'mat-3',
      code: 'MAT-003',
      name: 'Tinta Impressora Preto / Cores (Frasco)',
      category: 'Tintas e Toners',
      unit: 'frasco',
      unitPrice: 8500,
      quantity: 6,
      minStock: 4,
      location: 'Armário B1',
      updatedAt: `${currentMonth}-01`,
      syncStatus: 'local',
    },
    {
      id: 'mat-4',
      code: 'MAT-004',
      name: 'Caderno A4 Capa Dura (96 folhas)',
      category: 'Material Escolar (Venda)',
      unit: 'un',
      unitPrice: 1800,
      quantity: 38,
      minStock: 15,
      location: 'Vitrine Escolar',
      updatedAt: `${currentMonth}-01`,
      syncStatus: 'local',
    },
    {
      id: 'mat-5',
      code: 'MAT-005',
      name: 'Esferográfica Azul / Preta (Unidade)',
      category: 'Material Escolar (Venda)',
      unit: 'un',
      unitPrice: 250,
      quantity: 12,
      minStock: 20,
      location: 'Vitrine Escolar',
      updatedAt: `${currentMonth}-01`,
      syncStatus: 'local',
    },
    {
      id: 'mat-6',
      code: 'MAT-006',
      name: 'Kit Lápis, Borracha e Afiador Escolar',
      category: 'Material Escolar (Venda)',
      unit: 'pct',
      unitPrice: 900,
      quantity: 14,
      minStock: 5,
      location: 'Prateleira C2',
      updatedAt: `${prevMonth}-25`,
      syncStatus: 'local',
    },
    {
      id: 'mat-7',
      code: 'MAT-007',
      name: 'Capas e Espirais para Encadernação',
      category: 'Encadernação e Plastificação',
      unit: 'pct',
      unitPrice: 3500,
      quantity: 1,
      minStock: 3,
      location: 'Bancada Acabamento',
      updatedAt: `${currentMonth}-02`,
      syncStatus: 'local',
    },
    {
      id: 'mat-8',
      code: 'MAT-008',
      name: 'Película de Plastificação A4 (Mica)',
      category: 'Encadernação e Plastificação',
      unit: 'cx',
      unitPrice: 6000,
      quantity: 5,
      minStock: 2,
      location: 'Bancada Acabamento',
      updatedAt: `${prevMonth}-28`,
      syncStatus: 'local',
    },
  ];

  const movements: MaterialMovement[] = [
    {
      id: 'mov-1',
      materialId: 'mat-1',
      materialName: 'Papel Sulfite A4 75g (Resma 500 fls)',
      materialUnit: 'resma',
      type: 'saida',
      quantity: 3,
      balanceAfter: 24,
      date: today,
      time: '08:45',
      sector: 'Balcão de Impressão e Cópias',
      responsible: 'Ana Paula Ribeiro',
      notes: 'Abastecimento das impressoras do dia',
      syncStatus: 'local',
      createdAt: `${today}T08:45:00`,
    },
    {
      id: 'mov-2',
      materialId: 'mat-2',
      materialName: 'Papel Fotográfico Brilhante (Tipo Passe)',
      materialUnit: 'pct',
      type: 'saida',
      quantity: 1,
      balanceAfter: 2,
      date: today,
      time: '09:30',
      sector: 'Estúdio Foto Tipo Passe',
      responsible: 'Carlos Eduardo',
      notes: 'Pacote aberto para fotos de clientes',
      syncStatus: 'local',
      createdAt: `${today}T09:30:00`,
    },
    {
      id: 'mov-3',
      materialId: 'mat-4',
      materialName: 'Caderno A4 Capa Dura (96 folhas)',
      materialUnit: 'un',
      type: 'saida',
      quantity: 5,
      balanceAfter: 38,
      date: `${currentMonth}-01`,
      time: '14:10',
      sector: 'Venda ao Cliente (Balcão)',
      responsible: 'Ana Paula Ribeiro',
      notes: 'Venda de 5 cadernos A4',
      syncStatus: 'local',
      createdAt: `${currentMonth}-01T14:10:00`,
    },
    {
      id: 'mov-4',
      materialId: 'mat-7',
      materialName: 'Capas e Espirais para Encadernação',
      materialUnit: 'pct',
      type: 'saida',
      quantity: 2,
      balanceAfter: 1,
      date: `${currentMonth}-01`,
      time: '11:15',
      sector: 'Encadernação e Plastificação',
      responsible: 'Carlos Eduardo',
      notes: 'Encadernação de trabalhos escolares',
      syncStatus: 'local',
      createdAt: `${currentMonth}-01T11:15:00`,
    },
    {
      id: 'mov-5',
      materialId: 'mat-1',
      materialName: 'Papel Sulfite A4 75g (Resma 500 fls)',
      materialUnit: 'resma',
      type: 'entrada',
      quantity: 20,
      balanceAfter: 27,
      date: `${prevMonth}-26`,
      time: '11:30',
      sector: 'Compra / Fornecedor',
      responsible: 'Dr. Inocêncio Ferreira',
      notes: 'Reposição de caixas de papel A4',
      syncStatus: 'local',
      createdAt: `${prevMonth}-26T11:30:00`,
    },
  ];

  const cashEntries: CashEntry[] = [
    {
      id: 'cash-1',
      date: today,
      time: '09:10',
      type: 'entrada',
      description: 'Impressão a Preto (50 pág × 20,00 Kz)',
      category: 'Impressão a Preto',
      paymentMethod: 'Dinheiro',
      documentRef: 'BALC-01',
      amount: 1000,
      amountReceived: 2000,
      changeAmount: 1000,
      officer: 'Ana Paula Ribeiro',
      notes: 'Recebido: 2.000,00 Kz · Troco: 1.000,00 Kz',
      syncStatus: 'local',
      createdAt: `${today}T09:10:00`,
    },
    {
      id: 'cash-2',
      date: today,
      time: '09:45',
      type: 'entrada',
      description: 'Impressão Preto c/ Fundo (20 pág × 50,00 Kz)',
      category: 'Impressão a Preto',
      paymentMethod: 'Dinheiro',
      documentRef: 'BALC-02',
      amount: 1000,
      officer: 'Ana Paula Ribeiro',
      syncStatus: 'local',
      createdAt: `${today}T09:45:00`,
    },
    {
      id: 'cash-3',
      date: today,
      time: '10:15',
      type: 'entrada',
      description: 'Impressão a Cores (15 pág × 100,00 Kz)',
      category: 'Impressão a Cores',
      paymentMethod: 'Multicaixa / TPA',
      documentRef: 'TPA-408',
      amount: 1500,
      officer: 'Ana Paula Ribeiro',
      syncStatus: 'local',
      createdAt: `${today}T10:15:00`,
    },
    {
      id: 'cash-4',
      date: today,
      time: '10:40',
      type: 'entrada',
      description: 'Sessão de Fotos Tipo Passe (4 clientes)',
      category: 'Fotos Tipo Passe',
      paymentMethod: 'Multicaixa / TPA',
      documentRef: 'TPA-409',
      amount: 8000,
      officer: 'Carlos Eduardo',
      syncStatus: 'local',
      createdAt: `${today}T10:40:00`,
    },
    {
      id: 'cash-5',
      date: today,
      time: '13:15',
      type: 'entrada',
      description: 'Venda de 5 Cadernos A4 e 4 Esferográficas',
      category: 'Venda de Material Escolar',
      paymentMethod: 'Dinheiro',
      documentRef: 'VND-088',
      amount: 10000,
      officer: 'Ana Paula Ribeiro',
      syncStatus: 'local',
      createdAt: `${today}T13:15:00`,
    },
    {
      id: 'cash-6',
      date: today,
      time: '14:00',
      type: 'saida',
      description: 'Táxi ida e volta para comprar resmas e tinta',
      category: 'Táxi / Transporte',
      paymentMethod: 'Dinheiro',
      documentRef: 'DESP-01',
      amount: 3000,
      officer: 'Carlos Eduardo',
      notes: 'Saída de caixa para deslocação de compras',
      syncStatus: 'local',
      createdAt: `${today}T14:00:00`,
    },
    {
      id: 'cash-7',
      date: `${currentMonth}-01`,
      time: '09:40',
      type: 'entrada',
      description: 'Trabalho escolar digitado, formatado e encadernado',
      category: 'Trabalhos Escolares e Digitação',
      paymentMethod: 'Transferência',
      documentRef: 'TRF-219',
      amount: 14000,
      officer: 'Carlos Eduardo',
      syncStatus: 'local',
      createdAt: `${currentMonth}-01T09:40:00`,
    },
    {
      id: 'cash-8',
      date: `${currentMonth}-01`,
      time: '16:15',
      type: 'saida',
      description: 'Compra de frascos de tinta e capas de encadernação',
      category: 'Compra de Papel e Tintas',
      paymentMethod: 'Dinheiro',
      documentRef: 'FT-319',
      amount: 18500,
      officer: 'Dr. Inocêncio Ferreira',
      notes: 'Recibo guardado na pasta do caixa',
      syncStatus: 'local',
      createdAt: `${currentMonth}-01T16:15:00`,
    },
    {
      id: 'cash-9',
      date: `${prevMonth}-28`,
      time: '17:00',
      type: 'entrada',
      description: 'Resumo de impressões, fotos passe e material escolar',
      category: 'Impressão a Preto',
      paymentMethod: 'Multicaixa / TPA',
      documentRef: 'FECHO-28',
      amount: 48500,
      officer: 'Ana Paula Ribeiro',
      syncStatus: 'local',
      createdAt: `${prevMonth}-28T17:00:00`,
    },
  ];

  return {
    materials,
    movements,
    cashEntries,
    servicePrices: DEFAULT_SERVICE_PRICES,
    settings: DEFAULT_SETTINGS,
  };
}

export function loadDatabase(): InuGestDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<InuGestDatabase>;
    return {
      materials: Array.isArray(parsed.materials)
        ? parsed.materials.map((m) => ({
            ...m,
            unitPrice: typeof m.unitPrice === 'number' ? m.unitPrice : 0,
          }))
        : [],
      movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      cashEntries: Array.isArray(parsed.cashEntries) ? parsed.cashEntries : [],
      servicePrices:
        Array.isArray(parsed.servicePrices) && parsed.servicePrices.length > 0
          ? parsed.servicePrices
          : DEFAULT_SERVICE_PRICES,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        clerkEmails: Array.isArray(parsed.settings?.clerkEmails)
          ? parsed.settings.clerkEmails
          : [],
        clerkPin:
          typeof parsed.settings?.clerkPin === 'string' &&
          parsed.settings.clerkPin.trim().length >= 4
            ? parsed.settings.clerkPin.trim()
            : '0000',
      },
    };
  } catch {
    return buildSeedDatabase();
  }
}

export function saveDatabase(db: InuGestDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function resetToSeedDatabase(): InuGestDatabase {
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

export function createEmptyDatabase(currentSettings?: OfficeSettings): InuGestDatabase {
  const empty: InuGestDatabase = {
    materials: [],
    movements: [],
    cashEntries: [],
    servicePrices: DEFAULT_SERVICE_PRICES,
    settings: currentSettings || DEFAULT_SETTINGS,
  };
  saveDatabase(empty);
  return empty;
}

export function getAvailableMonths(db: InuGestDatabase, activeMonth: string): string[] {
  const months = new Set<string>([activeMonth]);
  db.cashEntries.forEach((e) => {
    if (e.date.length >= 7) months.add(e.date.slice(0, 7));
  });
  db.movements.forEach((m) => {
    if (m.date.length >= 7) months.add(m.date.slice(0, 7));
  });
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function computeMonthlyReport(
  db: InuGestDatabase,
  monthKey: string
): MonthlyReportSummary {
  const monthCashEntries = db.cashEntries
    .filter((entry) => entry.date.startsWith(monthKey))
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));

  const monthMovements = db.movements
    .filter((mov) => mov.date.startsWith(monthKey))
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));

  let totalCashIn = 0;
  let totalCashOut = 0;

  const paymentMap = new Map<string, { total: number; count: number }>();
  const categoryMap = new Map<string, { total: number; count: number }>();
  const dailyMap = new Map<string, DailyCashSummary>();

  monthCashEntries.forEach((entry) => {
    if (entry.type === 'entrada') {
      totalCashIn += entry.amount;
      const prevPay = paymentMap.get(entry.paymentMethod) || { total: 0, count: 0 };
      paymentMap.set(entry.paymentMethod, {
        total: prevPay.total + entry.amount,
        count: prevPay.count + 1,
      });

      const prevCat = categoryMap.get(entry.category) || { total: 0, count: 0 };
      categoryMap.set(entry.category, {
        total: prevCat.total + entry.amount,
        count: prevCat.count + 1,
      });
    } else {
      totalCashOut += entry.amount;
    }

    const dayRecord = dailyMap.get(entry.date) || {
      date: entry.date,
      totalIn: 0,
      totalOut: 0,
      net: 0,
      entryCount: 0,
    };
    if (entry.type === 'entrada') {
      dayRecord.totalIn += entry.amount;
    } else {
      dayRecord.totalOut += entry.amount;
    }
    dayRecord.net = dayRecord.totalIn - dayRecord.totalOut;
    dayRecord.entryCount += 1;
    dailyMap.set(entry.date, dayRecord);
  });

  const dailySummaries = Array.from(dailyMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const activeDaysCount = dailySummaries.length;
  const dailyAverageIn = activeDaysCount > 0 ? totalCashIn / activeDaysCount : 0;

  let totalMaterialExits = 0;
  let totalMaterialRestocks = 0;
  let materialExitEvents = 0;

  const materialConsumeMap = new Map<
    string,
    { materialName: string; unit: string; quantity: number }
  >();
  const sectorConsumeMap = new Map<
    string,
    { sector: string; totalUnits: number; events: number }
  >();

  monthMovements.forEach((mov) => {
    if (mov.type === 'saida') {
      totalMaterialExits += mov.quantity;
      materialExitEvents += 1;

      const prevMat = materialConsumeMap.get(mov.materialId) || {
        materialName: mov.materialName,
        unit: mov.materialUnit,
        quantity: 0,
      };
      materialConsumeMap.set(mov.materialId, {
        materialName: mov.materialName,
        unit: mov.materialUnit,
        quantity: prevMat.quantity + mov.quantity,
      });

      const prevSec = sectorConsumeMap.get(mov.sector) || {
        sector: mov.sector,
        totalUnits: 0,
        events: 0,
      };
      sectorConsumeMap.set(mov.sector, {
        sector: mov.sector,
        totalUnits: prevSec.totalUnits + mov.quantity,
        events: prevSec.events + 1,
      });
    } else {
      totalMaterialRestocks += mov.quantity;
    }
  });

  const lowStockItems = db.materials
    .filter((item) => item.quantity <= item.minStock)
    .sort((a, b) => a.quantity - b.quantity);

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    totalCashIn,
    totalCashOut,
    netBalance: totalCashIn - totalCashOut,
    cashEntryCount: monthCashEntries.length,
    activeDaysCount,
    dailyAverageIn,
    byPaymentMethod: Array.from(paymentMap.entries())
      .map(([method, data]) => ({ method, ...data }))
      .sort((a, b) => b.total - a.total),
    byCategory: Array.from(categoryMap.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.total - a.total),
    dailySummaries,
    totalMaterialExits,
    totalMaterialRestocks,
    materialExitEvents,
    topConsumedMaterials: Array.from(materialConsumeMap.values()).sort(
      (a, b) => b.quantity - a.quantity
    ),
    consumptionBySector: Array.from(sectorConsumeMap.values()).sort(
      (a, b) => b.totalUnits - a.totalUnits
    ),
    lowStockItems,
    monthCashEntries,
    monthMovements,
  };
}
