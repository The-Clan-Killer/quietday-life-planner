import React from 'react';
import { Download, RotateCcw, ShieldAlert } from 'lucide-react';
import { getRecoverySnapshot } from '../utils/recoverySnapshot';

interface ErrorBoundaryState {
  hasError: boolean;
  notice: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    notice: '',
  };

  public static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true, notice: '' };
  }

  public componentDidCatch(error: Error): void {
    // Keep internal error logging strictly in console without exposing stack traces in UI
    console.error('QuietDay encountered a rendering error:', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleExportBackup = (): void => {
    const snap = getRecoverySnapshot();
    if (snap.kind === 'locked') {
      this.setState({
        notice:
          'App Lock is active, so plaintext backup export is disabled while locked. Reload and unlock first to export.',
      });
      return;
    }
    if (snap.kind === 'unavailable') {
      this.setState({
        notice:
          'No in-memory snapshot was available right now. Your saved browser data is intact — reload QuietDay to try again.',
      });
      return;
    }
    try {
      const blob = new Blob([snap.json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = snap.filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.setState({ notice: 'Recovery backup downloaded.' });
    } catch {
      this.setState({
        notice: 'Could not download backup right now. Try reloading the app first.',
      });
    }
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen w-full flex items-center justify-center p-6"
        style={{ background: 'var(--bg, #f5f6f4)', color: 'var(--text, #16181d)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 sm:p-8 flex flex-col gap-5 shadow-sm"
          style={{
            background: 'var(--card, #ffffff)',
            borderColor: 'var(--border, rgba(15, 23, 42, 0.1))',
          }}
        >
          <div className="flex items-start gap-3.5">
            <div
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
              style={{
                background: 'var(--surface-2, #eef0ed)',
                color: 'var(--accent, #4f46e5)',
              }}
            >
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold tracking-tight">
                Something interrupted QuietDay
              </h1>
              <p
                className="text-sm leading-relaxed mt-1"
                style={{ color: 'var(--muted, #5c6470)' }}
              >
                Your saved habits, tasks, notes, and schedules remain stored locally on this device. You can safely download a JSON backup or reload the app.
              </p>
            </div>
          </div>

          {this.state.notice && (
            <p
              className="text-xs leading-relaxed rounded-xl border px-3 py-2.5"
              style={{
                background: 'var(--surface-2, #eef0ed)',
                borderColor: 'var(--border, rgba(15, 23, 42, 0.1))',
                color: 'var(--text, #16181d)',
              }}
            >
              {this.state.notice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="soft-btn-primary inline-flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reload app</span>
            </button>
            <button
              type="button"
              onClick={this.handleExportBackup}
              className="soft-btn-ghost border inline-flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0"
              style={{
                borderColor: 'var(--border, rgba(15, 23, 42, 0.12))',
                color: 'var(--text, #16181d)',
              }}
            >
              <Download className="h-4 w-4" />
              <span>Export JSON backup</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
