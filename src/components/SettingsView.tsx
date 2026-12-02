import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Monitor,
  RefreshCw,
  CheckCircle2,
  Cloud,
  LogOut,
  Plus,
  X,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import {
  CloudSyncState,
  CurrencyCode,
  InuGestDatabase,
  OfficeSettings,
} from '../types/inugest';
import { downloadTextFile } from '../utils/formatters';

interface SettingsViewProps {
  database: InuGestDatabase;
  syncState: CloudSyncState;
  effectiveRole: 'manager' | 'clerk';
  onSaveSettings: (next: OfficeSettings) => void;
  onImportDatabase: (db: InuGestDatabase) => void;
  onResetSeed: () => void;
  onClearAll: () => void;
  onConnectCloud: () => void;
  onDisconnectCloud: () => void;
  onSyncNow: () => void;
  onNotify: (message: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  database,
  syncState,
  effectiveRole,
  onSaveSettings,
  onImportDatabase,
  onResetSeed,
  onClearAll,
  onConnectCloud,
  onDisconnectCloud,
  onSyncNow,
  onNotify,
}) => {
  const [form, setForm] = useState<OfficeSettings>(database.settings);
  const [newClerkEmail, setNewClerkEmail] = useState('');
  const [clerkPinDraft, setClerkPinDraft] = useState(
    database.settings.clerkPin || '0000'
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(database.settings);
    setClerkPinDraft(database.settings.clerkPin || '0000');
  }, [database.settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    onNotify('Definições guardadas com sucesso.');
  };

  const handleAddClerkEmail = () => {
    const clean = newClerkEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      onNotify('Indique um email Google válido para o funcionário.');
      return;
    }
    const current = form.clerkEmails || [];
    if (current.includes(clean)) {
      setNewClerkEmail('');
      return;
    }
    if (current.length >= 10) {
      onNotify('Limite máximo de 10 contas de funcionário.');
      return;
    }
    const next = { ...form, clerkEmails: [...current, clean] };
    setForm(next);
    onSaveSettings(next);
    setNewClerkEmail('');
    onNotify(`Funcionário "${clean}" autorizado para sincronizar.`);
  };

  const handleRemoveClerkEmail = (email: string) => {
    const next = {
      ...form,
      clerkEmails: (form.clerkEmails || []).filter((e) => e !== email),
    };
    setForm(next);
    onSaveSettings(next);
    onNotify('Acesso removido.');
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify(database, null, 2);
    downloadTextFile(
      `InuGest_Backup_${new Date().toISOString().slice(0, 10)}.json`,
      payload,
      'application/json'
    );
    onNotify('Cópia de segurança exportada.');
  };

  const handleExportV2SyncPackage = () => {
    const syncPackage = {
      schemaVersion: 'inugest-v2-cloud',
      exportedAt: new Date().toISOString(),
      branchId: form.v2BranchId || 'UNIDADE-CENTRAL-01',
      officeName: form.officeName,
      pendingRecords: {
        materials: database.materials.filter((m) => m.syncStatus === 'local'),
        movements: database.movements.filter((m) => m.syncStatus === 'local'),
        cashEntries: database.cashEntries.filter((c) => c.syncStatus === 'local'),
      },
    };
    downloadTextFile(
      `InuGest_Pacote_Gerencia_${syncPackage.branchId}_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(syncPackage, null, 2),
      'application/json'
    );
    onNotify('Pacote pronto para envio à gerência.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<InuGestDatabase>;
        if (
          !Array.isArray(parsed.materials) ||
          !Array.isArray(parsed.movements) ||
          !Array.isArray(parsed.cashEntries)
        ) {
          onNotify('Ficheiro inválido: não é uma cópia do InuGest.');
          return;
        }
        onImportDatabase({
          materials: parsed.materials,
          movements: parsed.movements,
          cashEntries: parsed.cashEntries,
          servicePrices:
            Array.isArray(parsed.servicePrices) &&
            parsed.servicePrices.length > 0
              ? parsed.servicePrices
              : database.servicePrices,
          settings: {
            ...database.settings,
            ...(parsed.settings || {}),
            clerkEmails: Array.isArray(parsed.settings?.clerkEmails)
              ? parsed.settings.clerkEmails
              : database.settings.clerkEmails,
          },
        });
        onNotify('Dados restaurados com sucesso.');
      } catch {
        onNotify('Não foi possível ler o ficheiro selecionado.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const localPendingCount =
    database.cashEntries.filter((c) => c.syncStatus === 'local').length +
    database.movements.filter((m) => m.syncStatus === 'local').length +
    database.materials.filter((m) => m.syncStatus === 'local').length;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20 lg:pb-4">
      {effectiveRole === 'manager' && (
        <section className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-5">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-blue-900 shrink-0" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Painel de Configuração do Admin (Gerente Principal)
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Aqui define os dados do escritório, autoriza os emails dos funcionários no balcão e altera o PIN de entrada do programa Windows (.exe).
            </p>
          </div>
        </section>
      )}

      {/* 1. Real Cloud Sync & Clerk Access */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <Cloud className="mt-0.5 h-6 w-6 text-blue-900 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {effectiveRole === 'manager'
                  ? 'Sincronização Offline-First (Windows .exe ↔ Gerente no Telemóvel)'
                  : 'Sincronização e Cópia na Nuvem'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {effectiveRole === 'manager'
                  ? 'O funcionário trabalha normalmente mesmo sem internet. Assim que ligar à internet, os dados sobem automaticamente para o painel do Gerente.'
                  : 'Trabalhe normalmente mesmo sem internet. Quando ligar à internet, os registos do balcão são guardados na nuvem.'}
              </p>
            </div>
          </div>

          {syncState.officeId ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onSyncNow}
                disabled={!syncState.isOnline || syncState.isSyncing}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncState.isSyncing ? 'animate-spin' : ''}`}
                />
                <span>Sincronizar Agora</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectCloud}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                title="Desligar conta Google"
              >
                <LogOut className="h-4 w-4" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectCloud}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Cloud className="h-4 w-4" />
              <span>Entrar com Google para Sincronizar</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="text-xs font-medium text-slate-500">Conta Ligada</p>
            <p className="mt-1 truncate font-semibold text-slate-900">
              {syncState.userEmail || 'Nenhuma (Modo Local)'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Perfil:{' '}
              <strong className="text-slate-800">
                {!syncState.officeId
                  ? 'Offline'
                  : effectiveRole === 'manager'
                    ? 'Admin (Gerente)'
                    : 'Funcionário (Balcão)'}
              </strong>
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="text-xs font-medium text-slate-500">Estado da Ligação</p>
            <p
              className={`mt-1 font-semibold ${
                syncState.isOnline ? 'text-green-700' : 'text-amber-700'
              }`}
            >
              {syncState.isOnline ? 'Com Internet (Online)' : 'Sem Internet (Offline)'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {syncState.lastSyncedAt
                ? `Última sinc.: ${syncState.lastSyncedAt}`
                : 'Sincroniza ao ligar'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="text-xs font-medium text-slate-500">
              Fila Local por Enviar
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {localPendingCount} registo(s)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Guardados em segurança no dispositivo
            </p>
          </div>
        </div>

        {/* Clerk Email Allowlist & Admin PIN (Admin only) */}
        {effectiveRole === 'manager' && (
          <div className="mt-6 space-y-6 border-t border-slate-100 pt-5">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Contas Google dos Funcionários no Balcão (Opcional)
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Quando um funcionário entra com o seu próprio Gmail no computador do balcão, fica bloqueado no modo Funcionário e envia tudo automaticamente para o painel do Gerente.
              </p>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="email"
                  value={newClerkEmail}
                  onChange={(e) => setNewClerkEmail(e.target.value)}
                  placeholder="Ex: balcao.inugest@gmail.com"
                  className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddClerkEmail}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Autorizar Funcionário</span>
                </button>
              </div>

              {(form.clerkEmails || []).length > 0 && (
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50">
                  {(form.clerkEmails || []).map((email) => (
                    <li
                      key={email}
                      className="flex items-center justify-between px-3.5 py-2 text-sm"
                    >
                      <span className="font-mono text-slate-800">{email}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveClerkEmail(email)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        title="Remover acesso"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-slate-600" />
                <p className="text-sm font-bold text-slate-900">
                  PIN de Acesso do Funcionário (Balcão e Windows .exe)
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Os funcionários usam este PIN para entrar no programa do balcão. Ao guardar aqui com internet, o novo PIN sincroniza automaticamente com o computador do escritório.
              </p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  inputMode="numeric"
                  value={clerkPinDraft}
                  onChange={(e) => setClerkPinDraft(e.target.value)}
                  placeholder="4 a 12 dígitos (ex: 0000)"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm font-bold text-slate-900 focus:border-blue-800 focus:outline-none sm:w-52"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = clerkPinDraft.trim();
                    if (clean.length < 4 || clean.length > 12) {
                      onNotify('O PIN deve ter entre 4 e 12 dígitos.');
                      return;
                    }
                    const next = { ...form, clerkPin: clean };
                    setForm(next);
                    onSaveSettings(next);
                    onNotify('PIN do Funcionário atualizado e sincronizado.');
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  Guardar PIN do Funcionário
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Office Institutional Form (Editable by Admin, or operator name only for Clerk) */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {effectiveRole === 'manager'
              ? 'Dados do Escritório Público'
              : 'Nome do Operador no Balcão'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {effectiveRole === 'manager'
              ? 'Estes dados aparecem no cabeçalho e nas assinaturas dos relatórios mensais em PDF.'
              : 'Indique o seu nome para ficar registado nos atendimentos e despesas de hoje.'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {effectiveRole === 'manager' && (
            <>
              <div className="sm:col-span-2">
                <label
                  htmlFor="officeName"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Nome do Escritório / Repartição Pública
                </label>
                <input
                  id="officeName"
                  type="text"
                  required
                  value={form.officeName}
                  onChange={(e) => setForm({ ...form, officeName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="departmentCode"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Código da Unidade / Setor
                </label>
                <input
                  id="departmentCode"
                  type="text"
                  value={form.departmentCode}
                  onChange={(e) =>
                    setForm({ ...form, departmentCode: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="cityState"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Cidade / Província
                </label>
                <input
                  id="cityState"
                  type="text"
                  value={form.cityState}
                  onChange={(e) => setForm({ ...form, cityState: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
            </>
          )}

          <div className={effectiveRole === 'clerk' ? 'sm:col-span-2' : ''}>
            <label
              htmlFor="operatorName"
              className="block text-sm font-semibold text-slate-700"
            >
              Nome do Operador (Caixa e Estoque)
            </label>
            <input
              id="operatorName"
              type="text"
              required
              value={form.operatorName}
              onChange={(e) =>
                setForm({ ...form, operatorName: e.target.value })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          {effectiveRole === 'manager' && (
            <>
              <div>
                <label
                  htmlFor="managerName"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Direção / Gerência (Assinatura no PDF)
                </label>
                <input
                  id="managerName"
                  type="text"
                  required
                  value={form.managerName}
                  onChange={(e) =>
                    setForm({ ...form, managerName: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="currency"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Moeda Principal
                </label>
                <select
                  id="currency"
                  value={form.currency}
                  onChange={(e) =>
                    setForm({ ...form, currency: e.target.value as CurrencyCode })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-blue-800 focus:outline-none"
                >
                  <option value="AOA">Kwanza Angolano (Kz)</option>
                  <option value="BRL">Real Brasileiro (R$)</option>
                  <option value="EUR">Euro (€)</option>
                  <option value="USD">Dólar Americano (US$)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="v2BranchId"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Código da Unidade
                </label>
                <input
                  id="v2BranchId"
                  type="text"
                  value={form.v2BranchId}
                  onChange={(e) => setForm({ ...form, v2BranchId: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-4 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Save className="h-4 w-4" />
            <span>Guardar Alterações</span>
          </button>
        </div>
      </form>

      {/* 3. Windows .exe Desktop Packaging & GitHub Workflow (Admin only) */}
      {effectiveRole === 'manager' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3.5 border-b border-slate-100 pb-4">
            <Monitor className="mt-0.5 h-6 w-6 text-blue-900 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Instalável para Windows (.exe) — Apenas Funcionário
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                O ficheiro .exe gerado pelo GitHub Actions (.github/workflows/build-windows-exe.yml) abre diretamente no modo Funcionário com PIN, sem qualquer opção de Admin visível no balcão.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
            <p>
              Ao enviar este projeto para o GitHub, o workflow gera automaticamente o instalador{' '}
              <span className="font-mono font-medium text-slate-900">InuGest Setup .exe</span> na aba Actions. Também pode compilar localmente no Windows:
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
              npm install --save-dev electron electron-builder
              <br />
              ELECTRON_BUILD=true VITE_DESKTOP_CLERK_ONLY=true npm run build &amp;&amp; npx electron-builder --win nsis
            </div>
          </div>
        </section>
      )}

      {/* 4. Backup & Offline JSON Package */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Cópia de Segurança (Backup)
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Guarde uma cópia dos dados do escritório em pen drive ou pasta segura.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              <span>Exportar Backup</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              <span>Restaurar Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {effectiveRole === 'manager' && (
            <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-sm">
              {confirmReset ? (
                <span className="inline-flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSeed();
                      setConfirmReset(false);
                      onNotify('Dados de exemplo restaurados.');
                    }}
                    className="font-semibold text-blue-900 hover:underline"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-slate-500 hover:underline"
                  >
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Repor dados de exemplo</span>
                </button>
              )}

              {confirmClear ? (
                <span className="inline-flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                      onNotify('Todos os registos locais foram apagados.');
                    }}
                    className="font-semibold text-red-700 hover:underline"
                  >
                    Confirmar limpeza
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-slate-500 hover:underline"
                  >
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 text-red-700 hover:text-red-800"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Limpar tudo para começar do zero</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Manual File Sync Fallback */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Envio Manual por Ficheiro (Pen Drive)
              </h2>
              <CheckCircle2 className="h-4 w-4 text-green-700" />
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              Caso o posto esteja semanas sem internet, também pode exportar os registos pendentes num ficheiro JSON para enviar ao gerente.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportV2SyncPackage}
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            <span>Exportar Ficheiro Pendente ({localPendingCount})</span>
          </button>
        </section>
      </div>
    </div>
  );
};
