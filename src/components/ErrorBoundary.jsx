import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[SGPP ErrorBoundary caught error]:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-slate-900 border border-red-800/80 rounded-2xl shadow-xl space-y-4 my-4">
          <div className="flex items-center gap-3 text-red-400">
            <span className="text-2xl">⚠️</span>
            <div>
              <h2 className="text-sm font-bold text-white">Une erreur est survenue lors de l'affichage de ce module</h2>
              <p className="text-xs text-red-300/80">{this.state.error?.message || 'Erreur inattendue'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-xs font-bold transition border border-slate-700"
          >
            🔄 Recharger ce module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

