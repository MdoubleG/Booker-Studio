import { Component, ErrorInfo, ReactNode } from 'react';
import { clearSavedGame } from '../game/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Booker ErrorBoundary]', error, info.componentStack);
  }

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#080607] text-[#f6f2f3] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-[#411c27] bg-[#140b0e] p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold tracking-wide">
            Broadcast Interrupted
          </h1>
          <p className="text-sm text-[#d8cdd0] leading-relaxed">
            Booker encountered an unexpected error. Your saved career is stored locally and can be reloaded safely.
          </p>
          <div className="rounded bg-[#0e070a] border border-[#2c131b] px-3 py-2 text-xs font-mono-num text-[#ff6b7e] break-words">
            {this.state.message}
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-md bg-[#d11932] text-white text-xs font-semibold hover:bg-[#e0223c] cursor-pointer"
            >
              Reload Game
            </button>
            <button
              type="button"
              onClick={() => {
                clearSavedGame();
                window.location.reload();
              }}
              className="px-4 py-2 rounded-md bg-[#1f1016] border border-[#411c27] text-xs text-[#d8cdd0] hover:border-[#d11932] cursor-pointer"
            >
              Clear Save &amp; Restart
            </button>
          </div>
        </div>
      </div>
    );
  }
}
