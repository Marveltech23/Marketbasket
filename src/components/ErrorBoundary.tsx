import React from 'react';
import { reportAndMaskError } from '../lib/errorHandler';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorId: string | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorId: null };
  }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const { errorId } = reportAndMaskError(
      'react.render_boundary',
      error,
      'An unexpected display issue occurred.',
      { componentStack: info.componentStack?.slice(0, 1500) }
    );
    this.setState({ errorId });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FCFAF6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-[#0f3e2e] font-display">
                Something went wrong
              </h1>
              <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                We encountered an unexpected issue loading this page. Please refresh to continue, or share the reference ID below with support.
              </p>
            </div>
            {this.state.errorId && (
              <p className="text-[11px] font-mono font-bold text-stone-700 bg-stone-100 border border-stone-200 rounded-lg py-2 px-3 inline-block">
                Reference ID: {this.state.errorId}
              </p>
            )}
            <div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-2.5 rounded-lg inline-flex items-center gap-2 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reload Page</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
