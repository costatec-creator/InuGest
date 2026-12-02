import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CashEntry,
  InuGestDatabase,
  MaterialItem,
  MaterialMovement,
  OfficeSettings,
  ServicePriceItem,
} from '../types/inugest';

export interface ResolvedWorkspace {
  officeId: string;
  role: 'manager' | 'clerk';
  settings: OfficeSettings;
  isNewWorkspace: boolean;
}

function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clamp(val: string, max: number, fallback = ''): string {
  const s = (val || fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function validDateOrToday(d: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(d)
    ? d
    : new Date().toISOString().slice(0, 10);
}

function validTimeOrNow(t: string): string {
  return /^\d{2}:\d{2}$/.test(t) ? t : '09:00';
}

const PRINCIPAL_ADMIN_EMAIL = 'ferreira.inoc1@gmail.com';

export class UnauthorizedWorkspaceError extends Error {
  readonly email: string;
  constructor(email: string) {
    super(
      `O email ${email || '(sem email)'} não tem permissão de Admin nem está na lista de funcionários autorizados.`
    );
    this.name = 'UnauthorizedWorkspaceError';
    this.email = email;
  }
}

export async function resolveOrCreateOfficeWorkspace(
  user: User,
  localDb: InuGestDatabase
): Promise<ResolvedWorkspace> {
  const officesRef = collection(db, 'offices');
  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const isPrincipalAdmin = normalizedEmail === PRINCIPAL_ADMIN_EMAIL;

  // 1. Check offices owned by this user
  try {
    const ownedSnap = await getDocs(
      query(officesRef, where('ownerUid', '==', user.uid))
    );
    if (!ownedSnap.empty) {
      const docSnap = ownedSnap.docs[0];
      const data = docSnap.data();
      return {
        officeId: docSnap.id,
        role: 'manager',
        settings: mapRemoteOfficeSettings(data, localDb.settings),
        isNewWorkspace: false,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'offices');
  }

  // 2. Check offices where this verified user email is listed as clerk
  if (normalizedEmail) {
    try {
      const clerkSnap = await getDocs(
        query(officesRef, where('clerkEmails', 'array-contains', normalizedEmail))
      );
      if (!clerkSnap.empty) {
        const docSnap = clerkSnap.docs[0];
        const data = docSnap.data();
        return {
          officeId: docSnap.id,
          role:
            data.ownerUid === user.uid || isPrincipalAdmin
              ? 'manager'
              : 'clerk',
          settings: mapRemoteOfficeSettings(data, localDb.settings),
          isNewWorkspace: false,
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'offices');
    }
  }

  // 2b. Bootstrapped principal admin fallback: join existing office if needed
  if (isPrincipalAdmin) {
    try {
      const allOfficesSnap = await getDocs(officesRef);
      if (!allOfficesSnap.empty) {
        const docSnap = allOfficesSnap.docs[0];
        return {
          officeId: docSnap.id,
          role: 'manager',
          settings: mapRemoteOfficeSettings(docSnap.data(), localDb.settings),
          isNewWorkspace: false,
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'offices');
    }
  }

  // 3. Only the principal Admin can create the initial office workspace
  if (!isPrincipalAdmin) {
    throw new UnauthorizedWorkspaceError(user.email || '');
  }

  const officeId = sanitizeId(`office-${user.uid.slice(0, 18)}`, 'office-main');
  const officeDocRef = doc(db, 'offices', officeId);
  const clerkEmails = (localDb.settings.clerkEmails || [])
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length >= 3 && e.length <= 150)
    .slice(0, 10);

  const safeClerkPin =
    localDb.settings.clerkPin && localDb.settings.clerkPin.trim().length >= 4
      ? localDb.settings.clerkPin.trim().slice(0, 12)
      : '0000';

  const payload = {
    officeName: clamp(
      localDb.settings.officeName,
      120,
      'Escritório Público InuGest'
    ),
    departmentCode: clamp(localDb.settings.departmentCode, 120, ''),
    cityState: clamp(localDb.settings.cityState, 100, ''),
    managerName: clamp(
      localDb.settings.managerName,
      100,
      user.displayName || 'Gerente Principal'
    ),
    operatorName: clamp(localDb.settings.operatorName, 100, 'Operador Balcão'),
    currency: localDb.settings.currency || 'AOA',
    autoMonthlyReportDay: Math.min(
      28,
      Math.max(1, Math.floor(localDb.settings.autoMonthlyReportDay || 1))
    ),
    v2BranchId: sanitizeId(
      localDb.settings.v2BranchId || 'UNIDADE-CENTRAL-01',
      'UNIDADE-CENTRAL-01'
    ),
    ownerUid: user.uid,
    ownerEmail: clamp(user.email || '', 150, 'user@example.com'),
    clerkEmails,
    clerkPin: safeClerkPin,
    serverCreatedAt: serverTimestamp(),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await setDoc(officeDocRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `offices/${officeId}`);
  }

  return {
    officeId,
    role: 'manager',
    settings: localDb.settings,
    isNewWorkspace: true,
  };
}

function mapRemoteOfficeSettings(
  data: Record<string, unknown>,
  fallback: OfficeSettings
): OfficeSettings {
  return {
    officeName:
      typeof data.officeName === 'string'
        ? data.officeName
        : fallback.officeName,
    departmentCode:
      typeof data.departmentCode === 'string'
        ? data.departmentCode
        : fallback.departmentCode,
    cityState:
      typeof data.cityState === 'string' ? data.cityState : fallback.cityState,
    managerName:
      typeof data.managerName === 'string'
        ? data.managerName
        : fallback.managerName,
    operatorName:
      typeof data.operatorName === 'string'
        ? data.operatorName
        : fallback.operatorName,
    currency:
      data.currency === 'AOA' ||
      data.currency === 'BRL' ||
      data.currency === 'EUR' ||
      data.currency === 'USD'
        ? data.currency
        : fallback.currency,
    autoMonthlyReportDay:
      typeof data.autoMonthlyReportDay === 'number'
        ? data.autoMonthlyReportDay
        : fallback.autoMonthlyReportDay,
    v2SyncEndpoint: fallback.v2SyncEndpoint,
    v2BranchId:
      typeof data.v2BranchId === 'string'
        ? data.v2BranchId
        : fallback.v2BranchId,
    clerkEmails: Array.isArray(data.clerkEmails)
      ? data.clerkEmails.filter((e): e is string => typeof e === 'string')
      : fallback.clerkEmails,
    clerkPin:
      typeof data.clerkPin === 'string' && data.clerkPin.trim().length >= 4
        ? data.clerkPin.trim()
        : fallback.clerkPin || '0000',
  };
}

export async function updateCloudOfficeSettings(
  officeId: string,
  role: 'manager' | 'clerk',
  next: OfficeSettings
): Promise<void> {
  const path = `offices/${officeId}`;
  const officeDocRef = doc(db, 'offices', officeId);
  try {
    if (role === 'manager') {
      const clerkEmails = (next.clerkEmails || [])
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length >= 3 && e.length <= 150)
        .slice(0, 10);

      const safeClerkPin =
        next.clerkPin && next.clerkPin.trim().length >= 4
          ? next.clerkPin.trim().slice(0, 12)
          : '0000';

      await updateDoc(officeDocRef, {
        officeName: clamp(next.officeName, 120, 'Escritório InuGest'),
        departmentCode: clamp(next.departmentCode, 120, ''),
        cityState: clamp(next.cityState, 100, ''),
        managerName: clamp(next.managerName, 100, 'Gerente Principal'),
        operatorName: clamp(next.operatorName, 100, 'Operador Balcão'),
        currency: next.currency,
        autoMonthlyReportDay: Math.min(
          28,
          Math.max(1, Math.floor(next.autoMonthlyReportDay || 1))
        ),
        v2BranchId: sanitizeId(
          next.v2BranchId || 'UNIDADE-CENTRAL-01',
          'UNIDADE-CENTRAL-01'
        ),
        clerkEmails,
        clerkPin: safeClerkPin,
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(officeDocRef, {
        operatorName: clamp(next.operatorName, 100, 'Operador Balcão'),
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushPendingLocalRecords(
  officeId: string,
  user: User,
  localDb: InuGestDatabase,
  syncPrices = false
): Promise<{
  syncedCashIds: string[];
  syncedMaterialIds: string[];
  syncedMovementIds: string[];
}> {
  const syncedCashIds: string[] = [];
  const syncedMaterialIds: string[] = [];
  const syncedMovementIds: string[] = [];

  // 1. Sync pending Materials
  const pendingMaterials = localDb.materials.filter(
    (m) => m.syncStatus === 'local'
  );
  for (const mat of pendingMaterials) {
    const safeId = sanitizeId(mat.id, `mat-${Date.now()}`);
    const path = `offices/${officeId}/materials/${safeId}`;
    const ref = doc(db, 'offices', officeId, 'materials', safeId);
    try {
      await setDoc(ref, {
        id: safeId,
        officeId,
        code: clamp(mat.code, 40, 'MAT'),
        name: clamp(mat.name, 140, 'Produto'),
        category: clamp(mat.category, 80, 'Outros'),
        unit: mat.unit,
        unitPrice: Math.max(0, Number(mat.unitPrice) || 0),
        quantity: Math.max(0, Number(mat.quantity) || 0),
        minStock: Math.max(0, Number(mat.minStock) || 0),
        location: clamp(mat.location, 100, 'Balcão'),
        updatedAt: validDateOrToday(mat.updatedAt),
        updatedByUid: user.uid,
        serverUpdatedAt: serverTimestamp(),
      });
      syncedMaterialIds.push(mat.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // 2. Sync pending Movements (create-only immutable audit log)
  const pendingMovements = localDb.movements.filter(
    (m) => m.syncStatus === 'local'
  );
  for (const mov of pendingMovements) {
    const safeId = sanitizeId(mov.id, `mov-${Date.now()}`);
    const path = `offices/${officeId}/movements/${safeId}`;
    const ref = doc(db, 'offices', officeId, 'movements', safeId);
    try {
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        const payload: Record<string, unknown> = {
          id: safeId,
          officeId,
          materialId: sanitizeId(mov.materialId, 'mat-0'),
          materialName: clamp(mov.materialName, 140, 'Material'),
          materialUnit: mov.materialUnit,
          type: mov.type,
          quantity: Math.max(1, Number(mov.quantity) || 1),
          balanceAfter: Math.max(0, Number(mov.balanceAfter) || 0),
          date: validDateOrToday(mov.date),
          time: validTimeOrNow(mov.time),
          sector: clamp(mov.sector, 100, 'Balcão'),
          responsible: clamp(mov.responsible, 100, 'Operador'),
          createdAt: clamp(mov.createdAt, 40, new Date().toISOString()),
          createdByUid: user.uid,
          serverCreatedAt: serverTimestamp(),
        };
        if (mov.notes && mov.notes.trim()) {
          payload.notes = clamp(mov.notes, 300);
        }
        await setDoc(ref, payload);
      }
      syncedMovementIds.push(mov.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  // 3. Sync pending Cash Entries
  const pendingCash = localDb.cashEntries.filter(
    (c) => c.syncStatus === 'local'
  );
  for (const entry of pendingCash) {
    const safeId = sanitizeId(entry.id, `cash-${Date.now()}`);
    const path = `offices/${officeId}/cashEntries/${safeId}`;
    const ref = doc(db, 'offices', officeId, 'cashEntries', safeId);
    try {
      const existingSnap = await getDoc(ref);
      const baseFields: Record<string, unknown> = {
        date: validDateOrToday(entry.date),
        time: validTimeOrNow(entry.time),
        type: entry.type,
        description: clamp(entry.description, 240, 'Movimento de caixa'),
        category: clamp(entry.category, 100, 'Outros Serviços'),
        paymentMethod: entry.paymentMethod,
        documentRef: clamp(entry.documentRef || '', 60, ''),
        amount: Math.max(1, Number(entry.amount) || 1),
        officer: clamp(entry.officer, 100, 'Operador'),
      };
      if (
        typeof entry.amountReceived === 'number' &&
        !Number.isNaN(entry.amountReceived) &&
        entry.amountReceived >= 0
      ) {
        baseFields.amountReceived = entry.amountReceived;
      }
      if (
        typeof entry.changeAmount === 'number' &&
        !Number.isNaN(entry.changeAmount) &&
        entry.changeAmount >= 0
      ) {
        baseFields.changeAmount = entry.changeAmount;
      }
      if (entry.notes && entry.notes.trim()) {
        baseFields.notes = clamp(entry.notes, 300);
      }

      if (existingSnap.exists()) {
        await updateDoc(ref, {
          ...baseFields,
          serverUpdatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: safeId,
          officeId,
          ...baseFields,
          createdAt: clamp(entry.createdAt, 40, new Date().toISOString()),
          createdByUid: user.uid,
          serverCreatedAt: serverTimestamp(),
          serverUpdatedAt: serverTimestamp(),
        });
      }
      syncedCashIds.push(entry.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // 4. Optionally sync Service Prices catalog
  if (syncPrices) {
    for (const srv of localDb.servicePrices) {
      const safeId = sanitizeId(srv.id, `srv-${Date.now()}`);
      const path = `offices/${officeId}/servicePrices/${safeId}`;
      const ref = doc(db, 'offices', officeId, 'servicePrices', safeId);
      try {
        await setDoc(ref, {
          id: safeId,
          officeId,
          name: clamp(srv.name, 120, 'Serviço'),
          category: clamp(srv.category, 100, 'Outros Serviços'),
          unitLabel: clamp(srv.unitLabel, 24, 'un'),
          unitPrice: Math.max(0, Number(srv.unitPrice) || 0),
          updatedByUid: user.uid,
          serverUpdatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  }

  return { syncedCashIds, syncedMaterialIds, syncedMovementIds };
}

export async function pushSingleServicePrice(
  officeId: string,
  user: User,
  srv: ServicePriceItem
): Promise<void> {
  const safeId = sanitizeId(srv.id, `srv-${Date.now()}`);
  const path = `offices/${officeId}/servicePrices/${safeId}`;
  try {
    await setDoc(doc(db, 'offices', officeId, 'servicePrices', safeId), {
      id: safeId,
      officeId,
      name: clamp(srv.name, 120, 'Serviço'),
      category: clamp(srv.category, 100, 'Outros Serviços'),
      unitLabel: clamp(srv.unitLabel, 24, 'un'),
      unitPrice: Math.max(0, Number(srv.unitPrice) || 0),
      updatedByUid: user.uid,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudRecord(
  officeId: string,
  subcollection: 'cashEntries' | 'materials' | 'servicePrices',
  id: string
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `offices/${officeId}/${subcollection}/${safeId}`;
  try {
    await deleteDoc(doc(db, 'offices', officeId, subcollection, safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface RemoteSnapshots {
  settings?: OfficeSettings;
  materials?: MaterialItem[];
  movements?: MaterialMovement[];
  cashEntries?: CashEntry[];
  servicePrices?: ServicePriceItem[];
}

export function subscribeToOfficeWorkspace(
  officeId: string,
  fallbackSettings: OfficeSettings,
  onUpdate: (patch: RemoteSnapshots) => void
): () => void {
  const unsubOffice = onSnapshot(
    doc(db, 'offices', officeId),
    (snap) => {
      if (snap.exists()) {
        onUpdate({
          settings: mapRemoteOfficeSettings(
            snap.data() as Record<string, unknown>,
            fallbackSettings
          ),
        });
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, `offices/${officeId}`)
  );

  const unsubMaterials = onSnapshot(
    collection(db, 'offices', officeId, 'materials'),
    (snap) => {
      const items: MaterialItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          code: String(data.code || ''),
          name: String(data.name || ''),
          category: String(data.category || ''),
          unit: (data.unit || 'un') as MaterialItem['unit'],
          unitPrice: Number(data.unitPrice) || 0,
          quantity: Number(data.quantity) || 0,
          minStock: Number(data.minStock) || 0,
          location: String(data.location || 'Balcão'),
          updatedAt: String(data.updatedAt || ''),
          syncStatus: 'synced',
        };
      });
      onUpdate({ materials: items });
    },
    (err) =>
      handleFirestoreError(
        err,
        OperationType.LIST,
        `offices/${officeId}/materials`
      )
  );

  const unsubMovements = onSnapshot(
    collection(db, 'offices', officeId, 'movements'),
    (snap) => {
      const items: MaterialMovement[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          materialId: String(data.materialId || ''),
          materialName: String(data.materialName || ''),
          materialUnit: (data.materialUnit || 'un') as MaterialMovement['materialUnit'],
          type: (data.type || 'saida') as MaterialMovement['type'],
          quantity: Number(data.quantity) || 0,
          balanceAfter: Number(data.balanceAfter) || 0,
          date: String(data.date || ''),
          time: String(data.time || ''),
          sector: String(data.sector || ''),
          responsible: String(data.responsible || ''),
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          syncStatus: 'synced',
          createdAt: String(data.createdAt || ''),
        };
      });
      onUpdate({ movements: items });
    },
    (err) =>
      handleFirestoreError(
        err,
        OperationType.LIST,
        `offices/${officeId}/movements`
      )
  );

  const unsubCash = onSnapshot(
    collection(db, 'offices', officeId, 'cashEntries'),
    (snap) => {
      const items: CashEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          date: String(data.date || ''),
          time: String(data.time || ''),
          type: (data.type || 'entrada') as CashEntry['type'],
          description: String(data.description || ''),
          category: String(data.category || ''),
          paymentMethod: (data.paymentMethod || 'Dinheiro') as CashEntry['paymentMethod'],
          documentRef: String(data.documentRef || ''),
          amount: Number(data.amount) || 0,
          amountReceived:
            typeof data.amountReceived === 'number'
              ? data.amountReceived
              : undefined,
          changeAmount:
            typeof data.changeAmount === 'number'
              ? data.changeAmount
              : undefined,
          officer: String(data.officer || ''),
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          syncStatus: 'synced',
          createdAt: String(data.createdAt || ''),
        };
      });
      onUpdate({ cashEntries: items });
    },
    (err) =>
      handleFirestoreError(
        err,
        OperationType.LIST,
        `offices/${officeId}/cashEntries`
      )
  );

  const unsubPrices = onSnapshot(
    collection(db, 'offices', officeId, 'servicePrices'),
    (snap) => {
      if (snap.empty) return;
      const items: ServicePriceItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          name: String(data.name || ''),
          category: String(data.category || ''),
          unitLabel: String(data.unitLabel || 'un'),
          unitPrice: Number(data.unitPrice) || 0,
        };
      });
      onUpdate({ servicePrices: items });
    },
    (err) =>
      handleFirestoreError(
        err,
        OperationType.LIST,
        `offices/${officeId}/servicePrices`
      )
  );

  return () => {
    unsubOffice();
    unsubMaterials();
    unsubMovements();
    unsubCash();
    unsubPrices();
  };
}
