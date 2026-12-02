import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-700" />
            <h1 className="mt-4 font-display text-xl font-bold text-slate-900">
              Algo interrompeu esta página
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Os seus dados locais do caixa e stock estão guardados com segurança neste dispositivo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Recarregar InuGest</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
