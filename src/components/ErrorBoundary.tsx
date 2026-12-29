import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MelaMitra ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF6EC] p-6 text-center text-[#171933]">
          <div className="max-w-md rounded-3xl border border-[#D4A037]/40 bg-white p-8 shadow-xl">
            <h1 className="font-display text-2xl text-[#E85D04]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#171933]/75">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 rounded-full bg-[#171933] px-6 py-2.5 text-xs font-bold text-[#F4D06F]"
            >
              Reload MelaMitra
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
