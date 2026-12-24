import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  handleReset = () => {
    try {
      localStorage.removeItem('tracecare_workspace_v5');
      localStorage.removeItem('tracecare_workspace_v4');
      localStorage.removeItem('tracecare_medminds_demo_v3');
    } catch {
      // ignore
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">TraceCare Recovery</h1>
            <p className="text-xs text-slate-600 leading-relaxed">{this.state.message}</p>
            <button onClick={this.handleReset} className="tc-btn-primary w-full">
              <RotateCcw className="h-4 w-4" />
              Reset Workspace State &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
