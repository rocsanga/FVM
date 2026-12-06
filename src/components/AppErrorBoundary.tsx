import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi không xác định trong quá trình hiển thị 3D.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Runtime error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
          <div className="max-w-lg rounded-2xl border border-rose-500/40 bg-slate-900/90 p-8 text-center shadow-2xl">
            <h1 className="mb-2 text-xl font-bold text-rose-400">
              Hệ thống FVM 3D gặp sự cố hiển thị
            </h1>
            <p className="mb-4 text-sm text-slate-300">
              Ứng dụng đã chặn lỗi runtime để tránh treo trình duyệt. Bạn có thể tải lại trang để khôi phục sa bàn 3D.
            </p>
            <div className="mb-6 rounded-lg border border-slate-700 bg-slate-950/80 p-3 text-left font-mono text-xs text-rose-300 break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500"
            >
              Tải lại ứng dụng FVM 3D
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
