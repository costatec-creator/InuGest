import React from 'react';
import {
  BookOpen,
  Cloud,
  KeyRound,
  PlusCircle,
  Wallet,
  X,
} from 'lucide-react';

interface BasicInstructionsModalProps {
  isClerkOnly: boolean;
  onClose: () => void;
}

export const BasicInstructionsModal: React.FC<BasicInstructionsModalProps> = ({
  isClerkOnly,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="basic-instructions-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-blue-900" />
            <h2
              id="basic-instructions-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Instruções Básicas — InuGest
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar instruções"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm text-slate-700">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" />
            <div>
              <p className="font-bold text-slate-900">1. Acesso ao Balcão (PIN)</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Digite o PIN do funcionário para abrir o sistema (PIN inicial padrão:{' '}
                <span className="font-mono font-bold text-slate-900">0000</span>).
                Ao sair do computador, clique em <strong>Bloquear / Sair</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <PlusCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" />
            <div>
              <p className="font-bold text-slate-900">
                2. Atender Cliente, Troco e Stock
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Clique em <strong>Atender Cliente</strong>, escolha os serviços ou
                produtos, ajuste a quantidade e coloque o valor entregue pelo cliente
                para calcular o troco e descontar o stock automaticamente.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <p className="font-bold text-slate-900">
                3. Registar Saídas e Despesas
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Use <strong>Registar Despesa</strong> para anotar táxi, compras ou
                qualquer saída de caixa. Tudo o que entra e sai fica registado por
                data e hora.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
            <div>
              <p className="font-bold text-slate-900">
                4. Funciona Offline e Sincroniza
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isClerkOnly
                  ? 'Pode trabalhar normalmente sem internet. Em Definições, ligue a conta Google autorizada para enviar os dados para a nuvem quando houver ligação.'
                  : 'O balcão funciona offline com PIN e envia os registos automaticamente para a nuvem quando ligar à internet. Na versão online, o Admin entra com a conta Google autorizada para acompanhar lucros, relatórios e configurações.'}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            <p className="font-semibold text-slate-700">
              Copyright © 2026 Costatec, Lda
            </p>
            <p className="mt-0.5">Todos os direitos reservados.</p>
          </div>
        </div>

        <div className="border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
