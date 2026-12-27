import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error): void {
    console.error('[PP AI ErrorBoundary]', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#F5F6F8] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] p-6 text-center">
            <h1 className="text-lg font-bold text-[#111318]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#4B5563]">
              An unexpected error occurred. Reloading the page usually restores your session.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#111318] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
