import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Виникла непередбачена помилка.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F8F6] text-[#191816] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4DFD6] rounded-xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold">Щось пішло не так</h1>
            <p className="text-sm text-[#524C45]">
              Не вдалося завантажити сторінку або виконати операцію. Спробуйте оновити сторінку.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors cursor-pointer"
            >
              Оновити сторінку
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
