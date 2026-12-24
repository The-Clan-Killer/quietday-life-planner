export type RecoverySnapshotResult =
  | { kind: 'ready'; json: string; filename: string }
  | { kind: 'locked' }
  | { kind: 'unavailable' };

type SnapshotGetter = () => RecoverySnapshotResult;

let registeredGetter: SnapshotGetter | null = null;

export function registerRecoverySnapshotGetter(getter: SnapshotGetter | null): void {
  registeredGetter = getter;
}

export function getRecoverySnapshot(): RecoverySnapshotResult {
  if (!registeredGetter) return { kind: 'unavailable' };
  try {
    return registeredGetter();
  } catch {
    return { kind: 'unavailable' };
  }
}
