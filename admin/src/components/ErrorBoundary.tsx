import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render errors so a broken page does not blank the whole admin.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ui] unhandled render error', error, info.componentStack);
  }

  render(): React.ReactNode {
    const { error } = this.state;

    if (error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 dark:bg-gray-900">
          <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900 dark:bg-gray-900">
            <h1 className="text-lg font-semibold text-red-600 dark:text-red-400">
              Something broke
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              {error.message || 'An unexpected error occurred while rendering this page.'}
            </p>
            <button
              type="button"
              className="btn-primary mt-4"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
