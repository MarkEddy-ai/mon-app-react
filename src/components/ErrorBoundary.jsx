import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorDetails: "" };
  }

  static getDerivedStateFromError(error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : "";
    return {
      hasError: true,
      errorDetails: import.meta.env.DEV ? [message, stack].filter(Boolean).join("\n") : "",
    };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV && errorInfo.componentStack) {
      this.setState((current) => ({
        errorDetails: [current.errorDetails, errorInfo.componentStack]
          .filter(Boolean)
          .join("\n\n"),
      }));
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          aria-labelledby="module-error-title"
          className="p-6 bg-slate-900 border border-red-800/80 rounded-2xl shadow-xl space-y-4 my-4"
        >
          <div className="flex items-center gap-3 text-red-400">
            <span aria-hidden="true" className="text-2xl">⚠️</span>
            <div>
              <h2 id="module-error-title" className="text-sm font-bold text-white">
                Ce module n’a pas pu être affiché
              </h2>
              <p className="text-xs text-red-300/80">
                Réessayez ou choisissez un autre onglet.
              </p>
            </div>
          </div>
          {import.meta.env.DEV && this.state.errorDetails && (
            <details
              open
              className="rounded border border-slate-700 bg-slate-950 p-3 text-xs text-slate-300"
            >
              <summary className="cursor-pointer font-semibold">
                Détails du crash (développement)
              </summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words">
                {this.state.errorDetails}
              </pre>
            </details>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorDetails: "" })}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-xs font-bold transition border border-slate-700"
          >
            Réessayer le module
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

