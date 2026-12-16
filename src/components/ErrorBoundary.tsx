import React from 'react';
import { reportAndMaskError } from '../lib/errorHandler';
import { Button, StatePanel } from './ui';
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
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <StatePanel
              tone="error"
              icon={<AlertCircle className="w-5 h-5 text-status-danger" strokeWidth={1.75} />}
              title="Something went wrong"
              description="We encountered an unexpected issue loading this page. Please refresh to continue, or share the reference ID below with support."
              action={
                <div className="flex flex-col items-center gap-3 w-full">
                  {this.state.errorId && (
                    <p className="text-[12px] font-mono font-medium text-ink-secondary bg-surface border border-line rounded-control py-2 px-3">
                      Reference ID: {this.state.errorId}
                    </p>
                  )}
                  <Button onClick={() => window.location.reload()}>
                    <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
                    <span>Reload Page</span>
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
