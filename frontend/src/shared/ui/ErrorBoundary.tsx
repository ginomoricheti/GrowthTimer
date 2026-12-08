import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getErrorMessage } from '@/shared/utils/errors';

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
      <div role="alert" className="flex h-screen flex-col items-center justify-center gap-4 bg-[#1f1f1f] p-8 text-center text-white">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="max-w-md text-sm text-gray-300">{getErrorMessage(this.state.error)}</p>
        <button
          className="rounded bg-white! px-4 py-2 text-black! hover:bg-gray-300!"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
