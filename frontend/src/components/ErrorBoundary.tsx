import React from 'react';
import { Button } from './ui';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('MediStock UI ErrorBoundary caught:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-12 max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-6 text-slate-900 shadow-xs"
        >
          <h2 className="text-base font-semibold text-rose-800">Something went wrong in this module</h2>
          <p className="mt-1 text-xs text-rose-700">{this.state.errorMessage}</p>
          <div className="mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              Retry Module
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
