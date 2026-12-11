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
        <div className="flex min-h-screen items-center justify-center bg-cream-100 p-6 text-bark-900">
          <div className="w-full max-w-md rounded-2xl border border-terracotta-500/35 bg-white p-6 text-center shadow-lg">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-terracotta-50 text-terracotta-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-extrabold text-bark-900">
              Something went wrong in the studio
            </h1>
            <p className="mt-1.5 text-xs text-bark-700">
              Your quote data in MongoDB is safe. Reload the interface to continue cleanly.
            </p>
            {this.state.errorMessage && (
              <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-cream-50 p-2 text-left font-mono text-[10px] text-terracotta-800">
                {this.state.errorMessage}
              </pre>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-forest-800 px-4 py-2 text-xs font-bold text-cream-50 hover:bg-forest-900"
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
