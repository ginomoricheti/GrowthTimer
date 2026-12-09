import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getErrorMessage } from '@/shared/utils/errors';
import dialog from '@/shared/ui/dialog.module.css';

type State = { error: unknown };

/** Last line of defence: a render error shows a message instead of a blank window. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error ?? new Error('Unknown error') };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Unhandled render error:', error, info.componentStack);
  }

  render() {
    if (this.state.error === null) return this.props.children;

    return (
      <div role="alert" className="flex h-screen flex-col items-center justify-center gap-4 bg-(--bg) p-8 text-center text-(color:--text)">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="max-w-md text-sm text-(color:--text-muted)">{getErrorMessage(this.state.error)}</p>
        <button
          className={`${dialog.btn} ${dialog.primary}`}
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
