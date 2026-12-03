import React, { useState } from 'react';
import { CheckCircle2, Cloud, AlertCircle } from 'lucide-react';
import {
  extractGoogleTokens,
  signInWithGoogle,
  signOutFirebase,
} from '../firebase';

interface DesktopAuthBridgeViewProps {
  nonce: string;
}

export const DesktopAuthBridgeView: React.FC<DesktopAuthBridgeViewProps> = ({
  nonce,
}) => {
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>(
    'idle'
  );
  const [message, setMessage] = useState('');

  const handleBrowserGoogleSignIn = async () => {
    setStatus('working');
    setMessage('');
    try {
      const result = await signInWithGoogle();
      const { idToken, accessToken } = extractGoogleTokens(result);
      if (!idToken && !accessToken) {
        throw new Error('Não foi possível obter a credencial Google.');
      }

      const resp = await fetch('/__desktop-auth-callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nonce, idToken, accessToken }),
      });

      if (!resp.ok) {
        throw new Error('A sessão do programa expirou. Tente clicar em Sincronizar novamente no InuGest.');
      }

      await signOutFirebase().catch(() => {});
      setStatus('done');
      setMessage(result.user.email || 'Conta Google');
    } catch (err) {
      setStatus('error');
      setMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o login Google.'
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center">
        <svg
          width="44"
          height="44"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="mx-auto"
        >
          <rect width="24" height="24" rx="5" fill="#1E3A8A" />
          <path
            d="M7 7.5H17M7 12H13.5M7 16.5H17"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="17" cy="12" r="1.4" fill="#F59E0B" />
        </svg>

        <h1 className="mt-4 font-display text-xl font-bold text-slate-900">
          Ligar Sincronização Google — InuGest
        </h1>

        {status === 'done' ? (
          <div className="mt-5 space-y-3 rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-900">
            <CheckCircle2 className="mx-auto h-8 w-8 text-green-700" />
            <p className="font-bold">Conta ligada com sucesso ({message})!</p>
            <p className="text-xs leading-relaxed">
              Pode fechar esta aba do navegador e voltar para o programa InuGest no seu computador.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="text-sm text-slate-600 leading-relaxed">
              Clique abaixo para confirmar a conta Google autorizada do balcão e enviar os dados para o InuGest instalado no Windows.
            </p>

            {status === 'error' && message && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-left text-xs font-semibold text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleBrowserGoogleSignIn}
              disabled={status === 'working'}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-blue-900 px-5 py-3 text-base font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Cloud className="h-5 w-5" />
              <span>
                {status === 'working'
                  ? 'A ligar conta Google...'
                  : 'Continuar com Conta Google'}
              </span>
            </button>
          </div>
        )}

        <p className="mt-6 border-t border-slate-100 pt-4 text-[11px] font-medium text-slate-400">
          © 2026 Costatec, Lda · Todos os direitos reservados
        </p>
      </div>
    </div>
  );
};
