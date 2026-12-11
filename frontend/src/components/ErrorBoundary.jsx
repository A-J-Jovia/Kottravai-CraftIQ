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
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-6 text-gray-900">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-lg">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-gray-900">
              Something went wrong
            </h1>
            <p className="mt-1.5 text-sm text-gray-600">
              Your quote data is safely saved. Reload the page to continue cleanly.
            </p>
            {this.state.errorMessage && (
              <pre className="mt-3 max-h-24 overflow-auto rounded-lg border border-stone-200 bg-stone-50 p-2 text-left font-mono text-xs text-red-700">
                {this.state.errorMessage}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Kottravai CraftIQ
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
