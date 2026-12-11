import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error, info) {
    console.error('Kottravai UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#060A08] p-6 text-zinc-100">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0F1814] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-extrabold text-zinc-100">
              Something went wrong in the studio
            </h1>
            <p className="mt-1.5 text-xs text-zinc-400">
              Your quote data in MongoDB Atlas is safe. Reload the interface to continue cleanly.
            </p>
            {this.state.errorMessage && (
              <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-black/50 p-2 text-left font-mono text-[10px] text-amber-300">
                {this.state.errorMessage}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-obsidian-950 hover:bg-emerald-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload Kottravai CraftIQ
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
