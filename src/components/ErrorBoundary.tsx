// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { AlertTriangle, RefreshCw, Download } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
  esportando: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      esportando: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Errore imprevisto nell’applicazione',
      errorStack: error?.stack,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ForTerra ErrorBoundary:', error, info);
  }

  private handleBackupEmergenza = async () => {
    this.setState({ esportando: true });
    try {
      const { esportaBackupCompleto } = await import('../export/backup');
      await esportaBackupCompleto();
    } catch (err) {
      console.error('Errore durante backup di emergenza:', err);
      alert('Impossibile generare il backup automatico. Apri Strumenti Sviluppatore → IndexedDB per ispezionare ForTerraDB.');
    } finally {
      this.setState({ esportando: false });
    }
  };

  private handleRicarica = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F5F4EF] text-[#1C1917] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-[#D6D3C9] shadow-lg p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-stone-900">
                Si è verificato un errore imprevisto
              </h1>
              <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                I tuoi dati salvati in locale (IndexedDB) sono al sicuro. Puoi scaricare subito un backup completo in JSON prima di ricaricare la pagina.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={this.handleBackupEmergenza}
              disabled={this.state.esportando}
              className="flex-1 h-11 px-4 rounded-xl border border-[#244235] text-[#244235] hover:bg-[#E7EFEA] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{this.state.esportando ? 'Esportazione...' : 'Scarica Backup di Emergenza (JSON)'}</span>
            </button>
            <button
              type="button"
              onClick={this.handleRicarica}
              className="flex-1 h-11 px-4 rounded-xl bg-[#244235] hover:bg-[#1A3127] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Ricarica applicazione</span>
            </button>
          </div>

          <details className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-stone-700">
            <summary className="font-semibold cursor-pointer">Dettagli tecnici dell'errore</summary>
            <pre className="mt-2 text-[11px] text-rose-800 whitespace-pre-wrap break-words overflow-x-auto max-h-48">
              {this.state.errorMessage}
              {this.state.errorStack ? `\n\n${this.state.errorStack}` : ''}
            </pre>
          </details>
        </div>
      </div>
    );
  }
}
