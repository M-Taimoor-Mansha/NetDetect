import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * React ErrorBoundary to prevent unhandled render or lazy-chunk errors from
 * crashing the entire NetDetect application.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('NetDetect ErrorBoundary caught error:', error, info.componentStack);
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="my-6 mx-auto max-w-2xl rounded-xl border border-nd-border bg-nd-surface p-6 text-center shadow-sm"
        >
          <h2 className="font-heading text-lg font-bold text-nd-text">
            {this.props.fallbackTitle ?? 'Something went wrong'}
          </h2>
          <p className="mt-2 text-sm text-nd-text-secondary">
            {this.props.fallbackDescription ??
              'This section encountered an unexpected error. You can retry loading it without affecting the rest of the page.'}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-4 inline-flex items-center rounded-lg bg-nd-forest px-4 py-2 text-xs font-semibold text-white hover:bg-nd-forest/90 transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
