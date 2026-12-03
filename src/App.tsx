/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  CheckCircle2,
  FileText,
  LayoutDashboard,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  CashEntry,
  CloudSyncState,
  InuGestDatabase,
  MaterialItem,
  MaterialMovement,
  MovementType,
  OfficeSettings,
  PaymentMethod,
  ServicePriceItem,
  ViewTab,
} from './types/inugest';
import {
  computeMonthlyReport,
  createEmptyDatabase,
  getAvailableMonths,
  loadDatabase,
  resetToSeedDatabase,
  saveDatabase,
} from './data/seedData';
import {
  formatCurrency,
  getCurrentMonthKey,
  getTodayISO,
} from './utils/formatters';
import {
  exportCashFlowPDF,
  exportInventoryPDF,
  exportMonthlyReportPDF,
} from './utils/pdfReports';
import {
  auth,
  signInWithGoogle,
  signInWithGoogleCredential,
  signOutFirebase,
} from './firebase';
import {
  deleteCloudRecord,
  pushPendingLocalRecords,
  pushSingleServicePrice,
  resolveOrCreateOfficeWorkspace,
  subscribeToOfficeWorkspace,
  UnauthorizedWorkspaceError,
  updateCloudOfficeSettings,
} from './services/cloudSync';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { AdminManagerView } from './components/AdminManagerView';
import { CashFlowView } from './components/CashFlowView';
import { InventoryView } from './components/InventoryView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ProfileLockScreen } from './components/ProfileLockScreen';
import { BasicInstructionsModal } from './components/BasicInstructionsModal';
import { DesktopAuthBridgeView } from './components/DesktopAuthBridgeView';
import {
  CashEntryModal,
  MaterialFormModal,
  MaterialMovementModal,
  ServiceSaleModal,
  StockDeductionDraft,
} from './components/Modals';

const DIRTY_LOCAL_KEY = 'inugest_dirty_local_v1';

function mergeByPendingLocal<T extends { id: string; syncStatus: 'local' | 'synced' }>(
  remoteItems: T[],
  currentItems: T[]
): T[] {
  const localPending = currentItems.filter((item) => item.syncStatus === 'local');
  const pendingIds = new Set(localPending.map((item) => item.id));
  const merged = [
    ...localPending,
    ...remoteItems.filter((item) => !pendingIds.has(item.id)),
  ];
  return merged;
}

export default function App() {
  const desktopAuthNonce = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('desktopAuth') === '1' && params.get('nonce')) {
      return params.get('nonce');
    }
    return null;
  }, []);

  if (desktopAuthNonce) {
    return <DesktopAuthBridgeView nonce={desktopAuthNonce} />;
  }

  return <MainApp />;
}

function MainApp() {
  const [db, setDb] = useState<InuGestDatabase>(() => loadDatabase());
  const dbRef = useRef<InuGestDatabase>(db);
  dbRef.current = db;

  const [activeTab, setActiveTab] = useState<ViewTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthKey()
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Desktop Windows (.exe) runs strictly in Funcionário (Balcão) mode with zero Admin UI
  const isDesktopClerkOnly = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as Window & {
      inugestDesktop?: { isDesktop?: boolean };
    };
    return (
      Boolean(w.inugestDesktop?.isDesktop) ||
      import.meta.env.VITE_DESKTOP_CLERK_ONLY === 'true' ||
      /Electron/i.test(window.navigator?.userAgent || '')
    );
  }, []);

  // Locked on startup until the user chooses Funcionário (PIN) or Admin (Google online)
  const [sessionRole, setSessionRole] = useState<'clerk' | 'manager' | null>(
    null
  );
  const [lockAuthError, setLockAuthError] = useState<string | null>(null);
  const pendingAdminGoogleRef = useRef(false);

  // Firebase Auth & Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncState, setSyncState] = useState<CloudSyncState>({
    officeId: null,
    role: 'offline',
    userEmail: null,
    userName: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    pendingLocalCount: 0,
    lastSyncedAt: null,
    syncError: null,
  });

  const syncingRef = useRef(false);

  const effectiveRole: 'manager' | 'clerk' = useMemo(() => {
    if (
      isDesktopClerkOnly ||
      sessionRole === 'clerk' ||
      syncState.role === 'clerk'
    ) {
      return 'clerk';
    }
    if (sessionRole === 'manager' && syncState.role === 'manager') {
      return 'manager';
    }
    return 'clerk';
  }, [isDesktopClerkOnly, sessionRole, syncState.role]);

  useEffect(() => {
    if (effectiveRole === 'clerk' && activeTab === 'admin') {
      setActiveTab('dashboard');
    }
  }, [effectiveRole, activeTab]);

  // Modal States
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  const [cashModalState, setCashModalState] = useState<{
    open: boolean;
    editing: CashEntry | null;
  }>({ open: false, editing: null });

  const [movementModalState, setMovementModalState] = useState<{
    open: boolean;
    mode: MovementType;
    preselectId?: string;
  }>({ open: false, mode: 'saida' });

  const [materialModalState, setMaterialModalState] = useState<{
    open: boolean;
    editing: MaterialItem | null;
  }>({ open: false, editing: null });

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const pendingLocalCount = useMemo(
    () =>
      db.cashEntries.filter((c) => c.syncStatus === 'local').length +
      db.movements.filter((m) => m.syncStatus === 'local').length +
      db.materials.filter((m) => m.syncStatus === 'local').length,
    [db.cashEntries, db.movements, db.materials]
  );

  useEffect(() => {
    setSyncState((prev) => ({
      ...prev,
      isOnline,
      pendingLocalCount,
    }));
  }, [isOnline, pendingLocalCount]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const markDirtyLocal = () => {
    try {
      localStorage.setItem(DIRTY_LOCAL_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  const syncPendingToCloud = useCallback(
    async (
      targetOfficeId: string,
      user: User,
      syncPrices = false,
      silent = true
    ) => {
      if (!navigator.onLine || syncingRef.current) return;
      syncingRef.current = true;
      setSyncState((prev) => ({ ...prev, isSyncing: true, syncError: null }));
      try {
        const result = await pushPendingLocalRecords(
          targetOfficeId,
          user,
          dbRef.current,
          syncPrices
        );

        const cashSyncedSet = new Set(result.syncedCashIds);
        const matSyncedSet = new Set(result.syncedMaterialIds);
        const movSyncedSet = new Set(result.syncedMovementIds);

        if (
          cashSyncedSet.size > 0 ||
          matSyncedSet.size > 0 ||
          movSyncedSet.size > 0
        ) {
          setDb((prev) => ({
            ...prev,
            materials: prev.materials.map((m) =>
              matSyncedSet.has(m.id) ? { ...m, syncStatus: 'synced' } : m
            ),
            movements: prev.movements.map((m) =>
              movSyncedSet.has(m.id) ? { ...m, syncStatus: 'synced' } : m
            ),
            cashEntries: prev.cashEntries.map((c) =>
              cashSyncedSet.has(c.id) ? { ...c, syncStatus: 'synced' } : c
            ),
          }));
        }

        try {
          localStorage.setItem(DIRTY_LOCAL_KEY, 'false');
        } catch {
          // Ignore
        }

        const nowLabel = new Date().toLocaleTimeString('pt-PT', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setSyncState((prev) => ({
          ...prev,
          isSyncing: false,
          lastSyncedAt: nowLabel,
          syncError: null,
        }));

        if (!silent) {
          notify('Dados sincronizados com a nuvem.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro ao sincronizar';
        setSyncState((prev) => ({
          ...prev,
          isSyncing: false,
          syncError: msg,
        }));
      } finally {
        syncingRef.current = false;
      }
    },
    [notify]
  );

  // Firebase Auth & Live Cloud Listener
  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;
    let active = true;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }
      setAuthUser(user);

      if (!user) {
        setSyncState((prev) => ({
          ...prev,
          officeId: null,
          role: 'offline',
          userEmail: null,
          userName: null,
          isSyncing: false,
        }));
        return;
      }

      try {
        const resolved = await resolveOrCreateOfficeWorkspace(
          user,
          dbRef.current
        );
        if (!active) return;

        setSyncState((prev) => ({
          ...prev,
          officeId: resolved.officeId,
          role: resolved.role,
          userEmail: user.email || null,
          userName: user.displayName || null,
          syncError: null,
        }));

        if (pendingAdminGoogleRef.current) {
          pendingAdminGoogleRef.current = false;
          if (!isDesktopClerkOnly && resolved.role === 'manager') {
            setLockAuthError(null);
            setSessionRole('manager');
            setActiveTab('admin');
            notify('Painel do Admin aberto.');
          } else {
            // Do not bypass PIN or open Admin when a clerk Google email is used
            setSessionRole(null);
            const deniedMsg = isDesktopClerkOnly
              ? 'Esta versão permite apenas o perfil Funcionário.'
              : 'Acesso Admin negado. Esta conta Google pertence apenas ao perfil Funcionário (entre pela aba Funcionário com o PIN).';
            setLockAuthError(deniedMsg);
            notify('Acesso Admin negado para esta conta.');
          }
        }

        const hasLocalEdits =
          localStorage.getItem(DIRTY_LOCAL_KEY) === 'true';

        if (resolved.isNewWorkspace) {
          await syncPendingToCloud(resolved.officeId, user, true, true);
        } else if (hasLocalEdits) {
          await syncPendingToCloud(resolved.officeId, user, false, true);
        }

        unsubWorkspace = subscribeToOfficeWorkspace(
          resolved.officeId,
          dbRef.current.settings,
          (patch) => {
            setDb((prev) => ({
              ...prev,
              settings: patch.settings ? patch.settings : prev.settings,
              materials: patch.materials
                ? mergeByPendingLocal(patch.materials, prev.materials)
                : prev.materials,
              movements: patch.movements
                ? mergeByPendingLocal(patch.movements, prev.movements)
                : prev.movements,
              cashEntries: patch.cashEntries
                ? mergeByPendingLocal(patch.cashEntries, prev.cashEntries)
                : prev.cashEntries,
              servicePrices:
                patch.servicePrices && patch.servicePrices.length > 0
                  ? patch.servicePrices
                  : prev.servicePrices,
            }));
          }
        );
      } catch (err) {
        pendingAdminGoogleRef.current = false;
        if (err instanceof UnauthorizedWorkspaceError) {
          await signOutFirebase().catch(() => {});
          setLockAuthError(err.message);
          setSyncState((prev) => ({
            ...prev,
            officeId: null,
            role: 'offline',
            userEmail: null,
            userName: null,
            syncError: err.message,
          }));
          notify(err.message);
          return;
        }
        const msg =
          err instanceof Error ? err.message : 'Falha na ligação à nuvem';
        setLockAuthError(msg);
        setSyncState((prev) => ({ ...prev, syncError: msg }));
      }
    });

    return () => {
      active = false;
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
    };
  }, [syncPendingToCloud, isDesktopClerkOnly, notify]);

  // Auto-sync whenever online and there are local unsynced records
  useEffect(() => {
    if (
      !authUser ||
      !syncState.officeId ||
      !isOnline ||
      pendingLocalCount === 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (syncState.officeId && authUser) {
        syncPendingToCloud(syncState.officeId, authUser, false, true);
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    syncState.officeId,
    isOnline,
    pendingLocalCount,
    syncPendingToCloud,
  ]);

  // Listen for credentials relayed from system browser inside Electron desktop app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as Window & {
      inugestDesktop?: {
        onDesktopAuthCredential?: (
          cb: (payload: {
            idToken?: string | null;
            accessToken?: string | null;
          }) => void
        ) => () => void;
      };
    };
    const subscribe = w.inugestDesktop?.onDesktopAuthCredential;
    if (!subscribe) return;

    return subscribe(async ({ idToken, accessToken }) => {
      try {
        const cred = await signInWithGoogleCredential(idToken, accessToken);
        const email = cred.user.email || '';
        notify(`Conta Google ligada (${email}). Sincronização automática ativada.`);
      } catch {
        notify('Não foi possível validar o login Google no programa.');
      }
    });
  }, [notify]);

  const handleConnectCloud = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      notify('Sem ligação à internet. Ligue-se à internet para sincronizar.');
      return;
    }
    const w = window as Window & {
      inugestDesktop?: { startBrowserAuth?: () => Promise<unknown> };
    };
    if (w.inugestDesktop?.startBrowserAuth) {
      try {
        await w.inugestDesktop.startBrowserAuth();
        notify('A abrir o navegador do Windows para ligar a sua conta Google...');
        return;
      } catch {
        // Fall through to popup attempt
      }
    }
    try {
      const cred = await signInWithGoogle();
      const email = cred.user.email || '';
      notify(`Conta Google ligada (${email}). Sincronização automática ativada.`);
    } catch (err) {
      pendingAdminGoogleRef.current = false;
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        notify('Login Google cancelado.');
      } else {
        notify('Não foi possível concluir o login Google.');
      }
    }
  };

  const handleDisconnectCloud = async () => {
    try {
      await signOutFirebase();
      if (sessionRole === 'manager') {
        setSessionRole(null);
      }
      notify('Sessão Google encerrada. O sistema continua a funcionar offline.');
    } catch {
      notify('Erro ao sair da conta.');
    }
  };

  const handleUnlockClerk = () => {
    setLockAuthError(null);
    setSessionRole('clerk');
    setActiveTab('dashboard');
  };

  const handleUnlockAdminWithGoogle = async () => {
    if (isDesktopClerkOnly) return;
    setLockAuthError(null);
    pendingAdminGoogleRef.current = true;
    try {
      await signInWithGoogle();
    } catch {
      pendingAdminGoogleRef.current = false;
      notify('Não foi possível concluir o login Google.');
    }
  };

  const handleContinueExistingAdmin = () => {
    if (!isDesktopClerkOnly && syncState.role === 'manager') {
      setLockAuthError(null);
      setSessionRole('manager');
      setActiveTab('admin');
    }
  };

  const handleSwitchGoogleAccount = async () => {
    if (isDesktopClerkOnly) return;
    setLockAuthError(null);
    try {
      await signOutFirebase();
      pendingAdminGoogleRef.current = true;
      await signInWithGoogle();
    } catch {
      pendingAdminGoogleRef.current = false;
      notify('Não foi possível trocar a conta Google.');
    }
  };

  const handleLockSession = () => {
    setLockAuthError(null);
    setSessionRole(null);
    setMobileMenuOpen(false);
  };

  const handleManualSyncNow = () => {
    if (authUser && syncState.officeId) {
      syncPendingToCloud(syncState.officeId, authUser, false, false);
    } else {
      handleConnectCloud();
    }
  };

  const availableMonths = useMemo(
    () => getAvailableMonths(db, selectedMonth),
    [db, selectedMonth]
  );

  const monthlyReport = useMemo(
    () => computeMonthlyReport(db, selectedMonth),
    [db, selectedMonth]
  );

  const lowStockCount = useMemo(
    () => db.materials.filter((m) => m.quantity <= m.minStock).length,
    [db.materials]
  );

  // Unified customer service / sale flow: Cash + Stock deduction atomically
  const handleCompleteServiceSale = (payload: {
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
  }) => {
    const nowIso = new Date().toISOString();
    const cashId = `cash-${Date.now()}`;

    const newCashEntry: CashEntry = {
      id: cashId,
      date: payload.date,
      time: payload.time,
      type: 'entrada',
      description: payload.description,
      category: payload.category,
      paymentMethod: payload.paymentMethod,
      documentRef: payload.documentRef,
      amount: payload.amount,
      amountReceived: payload.amountReceived,
      changeAmount: payload.changeAmount,
      officer: payload.officer,
      notes: payload.notes,
      syncStatus: 'local',
      createdAt: nowIso,
    };

    const deductionMap = new Map<string, number>();
    payload.deductions.forEach((d) => {
      deductionMap.set(
        d.materialId,
        (deductionMap.get(d.materialId) || 0) + d.quantity
      );
    });

    const newMovements: MaterialMovement[] = [];
    const updatedMaterials = db.materials.map((mat) => {
      const qtyOut = deductionMap.get(mat.id);
      if (!qtyOut) return mat;
      const nextBalance = Math.max(0, mat.quantity - qtyOut);
      newMovements.push({
        id: `mov-${Date.now()}-${mat.id}`,
        materialId: mat.id,
        materialName: mat.name,
        materialUnit: mat.unit,
        type: 'saida',
        quantity: qtyOut,
        balanceAfter: nextBalance,
        date: payload.date,
        time: payload.time,
        sector: payload.category,
        responsible: payload.officer,
        notes: payload.description,
        syncStatus: 'local',
        createdAt: nowIso,
      });
      return {
        ...mat,
        quantity: nextBalance,
        updatedAt: payload.date,
        syncStatus: 'local' as const,
      };
    });

    markDirtyLocal();
    setDb((prev) => ({
      ...prev,
      materials: updatedMaterials,
      movements: [...newMovements, ...prev.movements],
      cashEntries: [newCashEntry, ...prev.cashEntries],
    }));

    setSelectedMonth(payload.date.slice(0, 7));
    setServiceModalOpen(false);

    const amountText = formatCurrency(payload.amount, db.settings.currency);
    if (newMovements.length > 0) {
      notify(
        `Atendimento guardado: +${amountText} no caixa e ${newMovements.length} item(ns) descontados do stock.`
      );
    } else {
      notify(`Atendimento guardado: +${amountText} no caixa.`);
    }
  };

  const handleSaveCashEntry = (
    data: Omit<CashEntry, 'id' | 'syncStatus' | 'createdAt'>,
    existingId?: string
  ) => {
    markDirtyLocal();
    if (existingId) {
      setDb((prev) => ({
        ...prev,
        cashEntries: prev.cashEntries.map((item) =>
          item.id === existingId
            ? { ...item, ...data, syncStatus: 'local' }
            : item
        ),
      }));
      notify('Registo de caixa atualizado.');
    } else {
      const newEntry: CashEntry = {
        ...data,
        id: `cash-${Date.now()}`,
        syncStatus: 'local',
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        cashEntries: [newEntry, ...prev.cashEntries],
      }));
      setSelectedMonth(data.date.slice(0, 7));
      notify('Movimento registado no caixa diário.');
    }
    setCashModalState({ open: false, editing: null });
  };

  const handleDeleteCashEntry = async (id: string) => {
    if (effectiveRole !== 'manager') {
      notify('Apenas o Admin pode apagar registos de caixa.');
      return;
    }
    setDb((prev) => ({
      ...prev,
      cashEntries: prev.cashEntries.filter((e) => e.id !== id),
    }));
    if (authUser && syncState.officeId && isOnline && syncState.role === 'manager') {
      try {
        await deleteCloudRecord(syncState.officeId, 'cashEntries', id);
      } catch {
        // Error already reported by handleFirestoreError
      }
    }
    notify('Registo apagado.');
  };

  const handleSubmitMovement = (payload: {
    materialId: string;
    type: MovementType;
    quantity: number;
    date: string;
    time: string;
    sector: string;
    responsible: string;
    notes?: string;
  }) => {
    const target = db.materials.find((m) => m.id === payload.materialId);
    if (!target) return;

    const nextQuantity =
      payload.type === 'saida'
        ? Math.max(0, target.quantity - payload.quantity)
        : target.quantity + payload.quantity;

    const movement: MaterialMovement = {
      id: `mov-${Date.now()}`,
      materialId: target.id,
      materialName: target.name,
      materialUnit: target.unit,
      type: payload.type,
      quantity: payload.quantity,
      balanceAfter: nextQuantity,
      date: payload.date,
      time: payload.time,
      sector: payload.sector,
      responsible: payload.responsible,
      notes: payload.notes,
      syncStatus: 'local',
      createdAt: new Date().toISOString(),
    };

    markDirtyLocal();
    setDb((prev) => ({
      ...prev,
      materials: prev.materials.map((m) =>
        m.id === target.id
          ? {
              ...m,
              quantity: nextQuantity,
              updatedAt: payload.date,
              syncStatus: 'local',
            }
          : m
      ),
      movements: [movement, ...prev.movements],
    }));

    setSelectedMonth(payload.date.slice(0, 7));
    setMovementModalState({ open: false, mode: 'saida' });
    notify(
      payload.type === 'saida'
        ? `Saída de ${payload.quantity} ${target.unit} registada no stock.`
        : `Reposição de ${payload.quantity} ${target.unit} adicionada ao stock.`
    );
  };

  const handleSaveMaterial = (
    data: Omit<MaterialItem, 'id' | 'updatedAt' | 'syncStatus'>,
    existingId?: string
  ) => {
    const today = getTodayISO();
    markDirtyLocal();
    if (existingId) {
      setDb((prev) => ({
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === existingId
            ? { ...m, ...data, updatedAt: today, syncStatus: 'local' }
            : m
        ),
      }));
      notify('Produto atualizado no stock.');
    } else {
      const created: MaterialItem = {
        ...data,
        id: `mat-${Date.now()}`,
        updatedAt: today,
        syncStatus: 'local',
      };
      setDb((prev) => ({
        ...prev,
        materials: [created, ...prev.materials],
      }));
      notify('Novo produto registado no stock.');
    }
    setMaterialModalState({ open: false, editing: null });
  };

  const handleDeleteMaterial = async (id: string) => {
    if (effectiveRole !== 'manager') {
      notify('Apenas o Admin pode apagar produtos do stock.');
      return;
    }
    setDb((prev) => ({
      ...prev,
      materials: prev.materials.filter((m) => m.id !== id),
    }));
    if (authUser && syncState.officeId && isOnline && syncState.role === 'manager') {
      try {
        await deleteCloudRecord(syncState.officeId, 'materials', id);
      } catch {
        // Handled by cloudSync
      }
    }
    notify('Produto removido do stock.');
  };

  const handleSaveServicePrice = async (updated: ServicePriceItem) => {
    setDb((prev) => ({
      ...prev,
      servicePrices: prev.servicePrices.map((s) =>
        s.id === updated.id ? updated : s
      ),
    }));
    if (authUser && syncState.officeId && isOnline) {
      try {
        await pushSingleServicePrice(syncState.officeId, authUser, updated);
      } catch {
        // Handled
      }
    }
    notify(`Preço de "${updated.name}" atualizado.`);
  };

  const handleAddServicePrice = async (item: Omit<ServicePriceItem, 'id'>) => {
    const created: ServicePriceItem = {
      ...item,
      id: `srv-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      servicePrices: [...prev.servicePrices, created],
    }));
    if (authUser && syncState.officeId && isOnline) {
      try {
        await pushSingleServicePrice(syncState.officeId, authUser, created);
      } catch {
        // Handled
      }
    }
    notify(`Serviço "${created.name}" adicionado ao preçário.`);
  };

  const handleDeleteServicePrice = async (id: string) => {
    if (effectiveRole !== 'manager') {
      notify('Apenas o Admin pode remover serviços do preçário.');
      return;
    }
    setDb((prev) => ({
      ...prev,
      servicePrices: prev.servicePrices.filter((s) => s.id !== id),
    }));
    if (authUser && syncState.officeId && isOnline && syncState.role === 'manager') {
      try {
        await deleteCloudRecord(syncState.officeId, 'servicePrices', id);
      } catch {
        // Handled
      }
    }
    notify('Serviço removido do preçário.');
  };

  const handleSaveSettings = async (next: OfficeSettings) => {
    setDb((prev) => ({ ...prev, settings: next }));
    if (
      authUser &&
      syncState.officeId &&
      isOnline &&
      (syncState.role === 'manager' || syncState.role === 'clerk')
    ) {
      try {
        await updateCloudOfficeSettings(
          syncState.officeId,
          syncState.role,
          next
        );
      } catch {
        notify('Alterações guardadas localmente, mas não foi possível atualizar a nuvem agora.');
      }
    }
  };

  const nextCodeSuggestion = `MAT-${String(db.materials.length + 1).padStart(3, '0')}`;

  if (sessionRole === null || (isDesktopClerkOnly && sessionRole !== 'clerk')) {
    return (
      <>
        <ProfileLockScreen
          officeName={db.settings.officeName}
          clerkPin={db.settings.clerkPin || '0000'}
          isDesktopClerkOnly={isDesktopClerkOnly}
          syncState={syncState}
          authError={lockAuthError}
          onClearAuthError={() => setLockAuthError(null)}
          onUnlockClerk={handleUnlockClerk}
          onUnlockAdminWithGoogle={handleUnlockAdminWithGoogle}
          onContinueExistingAdmin={handleContinueExistingAdmin}
          onSwitchGoogleAccount={handleSwitchGoogleAccount}
        />
        {toastMessage && (
          <div
            role="status"
            className="no-print fixed right-4 bottom-6 z-50 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-sm lg:right-6"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        settings={db.settings}
        syncState={syncState}
        effectiveRole={effectiveRole}
        lowStockCount={lowStockCount}
        selectedMonth={selectedMonth}
        availableMonths={availableMonths}
        onChangeMonth={setSelectedMonth}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLockSession={handleLockSession}
        onOpenInstructions={() => setInstructionsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeTab={activeTab}
          selectedMonth={selectedMonth}
          availableMonths={availableMonths}
          syncState={syncState}
          effectiveRole={effectiveRole}
          onChangeMonth={setSelectedMonth}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenServiceSale={() => setServiceModalOpen(true)}
          onOpenExpense={() =>
            setCashModalState({ open: true, editing: null })
          }
          onConnectCloud={handleConnectCloud}
          onSyncNow={handleManualSyncNow}
          onLockSession={handleLockSession}
        />

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-3.5 pt-5 pb-24 sm:px-6 sm:py-7 lg:px-10 lg:pb-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              report={monthlyReport}
              settings={db.settings}
              currency={db.settings.currency}
              onNavigate={setActiveTab}
              onExportMonthlyPDF={() => {
                exportMonthlyReportPDF(monthlyReport, db.settings);
                notify('Relatório mensal em PDF gerado.');
              }}
              onOpenServiceSale={() => setServiceModalOpen(true)}
              onOpenExpense={() =>
                setCashModalState({ open: true, editing: null })
              }
              onOpenAddProduct={() =>
                setMaterialModalState({ open: true, editing: null })
              }
              onOpenMaterialExit={(preselectId) =>
                setMovementModalState({
                  open: true,
                  mode: 'saida',
                  preselectId,
                })
              }
            />
          )}

          {activeTab === 'admin' && effectiveRole === 'manager' && (
            <AdminManagerView
              database={db}
              report={monthlyReport}
              selectedMonth={selectedMonth}
              currency={db.settings.currency}
              syncState={syncState}
              onConnectCloud={handleConnectCloud}
              onSyncNow={handleManualSyncNow}
              onExportMonthlyPDF={() => {
                exportMonthlyReportPDF(monthlyReport, db.settings);
                notify('Relatório mensal em PDF gerado.');
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'cashflow' && (
            <CashFlowView
              entries={db.cashEntries}
              selectedMonth={selectedMonth}
              currency={db.settings.currency}
              isManager={effectiveRole === 'manager'}
              onAddEntry={() => setServiceModalOpen(true)}
              onAddExpense={() =>
                setCashModalState({ open: true, editing: null })
              }
              onEditEntry={(entry) =>
                setCashModalState({ open: true, editing: entry })
              }
              onDeleteEntry={handleDeleteCashEntry}
              onExportPDF={(filtered, periodLabel) => {
                exportCashFlowPDF(filtered, periodLabel, db.settings);
                notify('Extrato de caixa em PDF gerado.');
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              materials={db.materials}
              movements={db.movements}
              servicePrices={db.servicePrices}
              selectedMonth={selectedMonth}
              currency={db.settings.currency}
              isManager={effectiveRole === 'manager'}
              onAddMaterial={() =>
                setMaterialModalState({ open: true, editing: null })
              }
              onEditMaterial={(item) =>
                setMaterialModalState({ open: true, editing: item })
              }
              onDeleteMaterial={handleDeleteMaterial}
              onOpenMaterialExit={(preselectId) =>
                setMovementModalState({
                  open: true,
                  mode: 'saida',
                  preselectId,
                })
              }
              onOpenRestock={(preselectId) =>
                setMovementModalState({
                  open: true,
                  mode: 'entrada',
                  preselectId,
                })
              }
              onSaveServicePrice={handleSaveServicePrice}
              onAddServicePrice={handleAddServicePrice}
              onDeleteServicePrice={handleDeleteServicePrice}
              onExportInventoryPDF={() => {
                exportInventoryPDF(db.materials, db.settings);
                notify('Lista do stock em PDF gerada.');
              }}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              report={monthlyReport}
              settings={db.settings}
              currency={db.settings.currency}
              availableMonths={availableMonths}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              onExportMonthlyPDF={() => {
                exportMonthlyReportPDF(monthlyReport, db.settings);
                notify('Relatório mensal em PDF gerado.');
              }}
              onExportInventoryPDF={() => {
                exportInventoryPDF(db.materials, db.settings);
                notify('Lista do stock em PDF gerada.');
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              database={db}
              syncState={syncState}
              effectiveRole={effectiveRole}
              onSaveSettings={handleSaveSettings}
              onImportDatabase={(nextDb) => {
                markDirtyLocal();
                setDb(nextDb);
              }}
              onResetSeed={() => setDb(resetToSeedDatabase())}
              onClearAll={() => {
                markDirtyLocal();
                setDb(createEmptyDatabase(db.settings));
              }}
              onConnectCloud={handleConnectCloud}
              onDisconnectCloud={handleDisconnectCloud}
              onSyncNow={handleManualSyncNow}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação rápida móvel"
        className={`no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white lg:hidden ${
          effectiveRole === 'manager' ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {(
          [
            { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
            ...(effectiveRole === 'manager'
              ? [{ id: 'admin', label: 'Gerente', icon: TrendingUp } as const]
              : []),
            { id: 'cashflow', label: 'Caixa', icon: Wallet },
            { id: 'inventory', label: 'Stock', icon: Package },
            { id: 'reports', label: 'PDF', icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold ${
                active ? 'text-blue-900' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Unified Service & Sale Modal */}
      {serviceModalOpen && (
        <ServiceSaleModal
          materials={db.materials}
          servicePrices={db.servicePrices}
          defaultOfficer={db.settings.operatorName}
          currency={db.settings.currency}
          onClose={() => setServiceModalOpen(false)}
          onComplete={handleCompleteServiceSale}
        />
      )}

      {/* Manual Cash Entry / Expense Edit Modal */}
      {cashModalState.open && (
        <CashEntryModal
          initialEntry={cashModalState.editing}
          defaultOfficer={db.settings.operatorName}
          onClose={() => setCashModalState({ open: false, editing: null })}
          onSave={handleSaveCashEntry}
        />
      )}

      {/* Material Internal Exit / Restock Modal */}
      {movementModalState.open && (
        <MaterialMovementModal
          mode={movementModalState.mode}
          materials={db.materials}
          preselectedMaterialId={movementModalState.preselectId}
          defaultOfficer={db.settings.operatorName}
          onClose={() =>
            setMovementModalState({ open: false, mode: 'saida' })
          }
          onSubmit={handleSubmitMovement}
        />
      )}

      {/* Product Registration Modal */}
      {materialModalState.open && (
        <MaterialFormModal
          initialItem={materialModalState.editing}
          nextCodeSuggestion={nextCodeSuggestion}
          onClose={() => setMaterialModalState({ open: false, editing: null })}
          onSave={handleSaveMaterial}
        />
      )}

      {/* Basic Instructions Modal */}
      {instructionsOpen && (
        <BasicInstructionsModal
          isClerkOnly={isDesktopClerkOnly || effectiveRole === 'clerk'}
          onClose={() => setInstructionsOpen(false)}
        />
      )}

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed right-4 bottom-20 z-50 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-sm lg:right-6 lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
